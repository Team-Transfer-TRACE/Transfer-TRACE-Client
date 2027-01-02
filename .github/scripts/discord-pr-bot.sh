#!/usr/bin/env bash
# PR 이벤트를 Discord 채널로 알린다.
# - PR 이 열리면 부모 메시지 + 스레드를 만들고, 그 id 를 PR 숨김 댓글에 저장한다.
# - 이후 이벤트는 저장된 id 로 부모 메시지를 갱신하고 스레드에 답글을 남긴다.
# 사용자 입력(제목·본문·브랜치명)은 전부 이벤트 JSON 에서 jq 로 읽어 셸 인젝션을 막는다.
set -euo pipefail

# 시크릿이 없으면(등록 전, 포크·Dependabot PR) PR 체크를 실패시키지 않고 건너뛴다.
if [ -z "${DISCORD_BOT_TOKEN:-}" ] || [ -z "${DISCORD_CHANNEL_ID:-}" ]; then
  echo "::notice::Discord 시크릿이 없어 알림을 건너뜁니다."
  exit 0
fi

DISCORD_API="https://discord.com/api/v10"
REPO="$GITHUB_REPOSITORY"
REPO_NAME="${REPO#*/}"
AUTO_REVIEWER_COUNT=3 # auto-assign.yml의 REVIEWER_COUNT와 같게 유지한다.
WAIT_SECONDS="${WAIT_SECONDS:-5}"
SUMMARY_LINES=6 # 카드의 작업 요약 최대 줄 수
APPROVED_STATUS="🎉 승인 완료"
READY_STATUS="🚀 머지 가능"
CONFLICT_STATUS="⚠️ 충돌 해결 필요"
[ -n "${DISCORD_USER_MAP:-}" ] || DISCORD_USER_MAP='{}'

event() { jq -r "$1" "$GITHUB_EVENT_PATH"; }
# 자동 지정된 리뷰어·라벨은 이벤트 JSON에 없으므로 PR의 현재 값을 조회해 읽는다.
live() { jq -r "$1" <<< "$PR_JSON"; }

# CI 완료와 dev 업데이트에는 PR 정보가 번호만 있으므로, PR을 조회해 다른 이벤트와 같은 형태로 만든다.
# dev가 업데이트되면 discord-pr-check.yml이 열린 PR마다 UPDATED_PR_NUMBER를 넘겨 실행한다.
if [ -n "${UPDATED_PR_NUMBER:-}" ] || [ "$(event '.workflow_run != null')" = "true" ]; then
  PR_EVENT=$(mktemp)
  if [ -n "${UPDATED_PR_NUMBER:-}" ]; then
    gh api "repos/$REPO/pulls/$UPDATED_PR_NUMBER" | jq '{action: "base_updated", pull_request: .}' > "$PR_EVENT"
  else
    gh api "repos/$REPO/pulls/$(event '.workflow_run.pull_requests[0].number')" \
      | jq --argjson run "$(event '.workflow_run | tojson')" \
        '{action: "ci_completed", pull_request: ., workflow_run: $run}' > "$PR_EVENT"
  fi
  GITHUB_EVENT_PATH="$PR_EVENT"
fi

ACTION=$(event '.action')
PR_NUMBER=$(event '.pull_request.number')
PR_TITLE=$(event '.pull_request.title')
PR_URL=$(event '.pull_request.html_url')
PR_BODY=$(event '.pull_request.body // ""' | tr -d '\r')
AUTHOR=$(event '.pull_request.user.login')
HEAD_REF=$(event '.pull_request.head.ref')
BASE_REF=$(event '.pull_request.base.ref')
IS_DRAFT=$(event '.pull_request.draft')
# 리뷰 이벤트에는 merged 필드가 없어 merged_at으로 판단한다.
MERGED=$(event '.pull_request.merged_at != null')
STATE=$(event '.pull_request.state')

# ---------- helpers ----------

# Discord REST 호출: discord METHOD PATH [JSON]
# 카드를 한꺼번에 고치면 호출 제한에 걸리므로, 응답의 retry_after(초)만큼 기다렸다가 최대 5번 시도한다.
discord() {
  local resp wait attempt
  local args=(-sS --max-time 20 -X "$1" "$DISCORD_API$2" -H "Authorization: Bot $DISCORD_BOT_TOKEN")
  [ $# -ge 3 ] && args+=(-H "Content-Type: application/json" --data "$3")
  for attempt in {1..5}; do
    resp=$(curl "${args[@]}")
    wait=$(jq -r 'if type == "object" then .retry_after // empty else empty end' <<< "$resp")
    if [ -z "$wait" ] || [ "$attempt" -eq 5 ]; then break; fi
    # 같이 막힌 다른 실행과 겹치지 않게 1~3초를 더 기다린다.
    sleep "$(jq -n --argjson w "$wait" --argjson r "$((RANDOM % 3 + 1))" '[$w, 30] | min + $r')"
  done
  printf '%s\n' "$resp"
}

# github 로그인 → Discord 멘션(매핑 없으면 @로그인, 핑 안 감)
mention() {
  local id
  id=$(jq -r --arg l "$1" '.[$l] // empty' <<< "$DISCORD_USER_MAP")
  if [ -n "$id" ]; then echo "<@$id>"; else echo "@$1"; fi
}

# 스레드 이름: "[표시 ]PR #N 제목" (Discord 100자 제한 → 90자)
thread_name() {
  local name
  name=$(printf '%sPR #%s %s' "${1:+$1 }" "$PR_NUMBER" "$PR_TITLE")
  echo "${name:0:90}"
}

# 스레드 이름·보관 상태 변경: update_thread THREAD_ID NAME ARCHIVED(true|false)
# 알림 본체는 이미 나갔으므로 실패해도 경고만 남긴다.
update_thread() {
  local resp
  resp=$(discord PATCH "/channels/$1" "$(jq -n --arg n "$2" --argjson a "$3" '{name: $n, archived: $a, locked: false}')")
  [ -n "$(jq -r '.id // empty' <<< "$resp")" ] || echo "::warning::스레드 상태 변경 실패: $resp"
}

# 본문에 있는 링크를 <>로 감싸, 링크는 눌리게 두고 Discord의 미리보기 카드만 막는다.
no_embed() {
  sed -E -e 's#\]\((https?://[^)<>[:space:]]+)\)#](<\1>)#g' -e 's#(^|[^<`[])(https?://[^)<>[:space:]]+)#\1<\2>#g'
}

join_lines() { paste -sd ',' - | sed 's/,/, /g'; }

# 사람별 마지막 리뷰 상태를 {"로그인": "APPROVED"} 형태로 만든다.
# 승인이나 수정 요청 뒤에 남긴 단순 코멘트는 그 상태를 바꾸지 않는다.
review_states() {
  jq -c --arg a "$AUTHOR" '
    reduce (.[] | select(.user != null and .user.login != $a and .state != "PENDING")) as $r ({};
      if $r.state == "COMMENTED" and has($r.user.login) then . else .[$r.user.login] = $r.state end)
  ' <<< "$REVIEWS_JSON"
}

# GitHub은 리뷰를 남긴 사람을 requested_reviewers에서 빼므로, 리뷰한 사람을 합쳐 표시한다.
# 다시 요청받은 사람은 아직 리뷰하지 않은 것으로 본다.
reviewer_text() {
  local requested reviewed teams out="" login state mark
  requested=$(live '.requested_reviewers[]?.login')
  reviewed=$(jq -r --argjson p "$(live '[.requested_reviewers[]?.login]')" \
    'to_entries[] | select(.key as $k | $p | index($k) | not) | "\(.key) \(.value)"' <<< "$(review_states)")
  teams=$(live '.requested_teams[]?.name')
  while read -r login state; do
    [ -n "$login" ] || continue
    case "$state" in APPROVED) mark=" ✅" ;; CHANGES_REQUESTED) mark=" 🛠️" ;; COMMENTED) mark=" 💬" ;; *) mark="" ;; esac
    out+="$(mention "$login")$mark"$'\n'
  done <<< "$reviewed"
  while IFS= read -r l; do [ -z "$l" ] || out+="$(mention "$l")"$'\n'; done <<< "$requested"
  while IFS= read -r t; do [ -z "$t" ] || out+="@$t"$'\n'; done <<< "$teams"
  [ -n "$out" ] || { echo "없음"; return; }
  printf '%s' "$out" | join_lines
}

label_text() {
  local labels
  labels=$(live '[.labels[]?.name] | join(", ")')
  echo "${labels:-없음}"
}

# 본문의 close/fix/resolve #N → 이슈 상태와 링크
issue_text() {
  local nums out="" state emoji
  nums=$(grep -oiE '(close[sd]?|fix(e[sd])?|resolve[sd]?):?[[:space:]]+#[0-9]+' <<< "$PR_BODY" | grep -oE '[0-9]+' | sort -un || true)
  [ -z "$nums" ] && { echo "없음"; return; }
  while IFS= read -r n; do
    state=$(gh api "repos/$REPO/issues/$n" --jq '.state' 2>/dev/null || echo unknown)
    case "$state" in open) emoji="🟢" ;; closed) emoji="⚫" ;; *) emoji="❓" ;; esac
    # <> 로 감싸 Discord 링크 미리보기 카드를 막는다
    out+="$emoji [#$n](<https://github.com/$REPO/issues/$n>)"$'\n'
  done <<< "$nums"
  printf '%s' "$out"
}

# PR 템플릿의 "## What is this PR? 🔍" 섹션에서 첫 소제목(###)이나 구분선(---) 전까지를 "• ..." 목록으로 만든다.
# 카드에서는 핵심만 보이도록 표, 인용, 코드, 접은 글, 이미지를 빼고 최대 SUMMARY_LINES줄만 쓴다.
summary_text() {
  local text
  text=$(awk -v max="$SUMMARY_LINES" '
    in_c { if ($0 ~ /-->/) in_c = 0; next }
    /<!--/ { if ($0 !~ /-->/) in_c = 1; next }
    /^##[[:space:]]/ { if (in_s) exit; if ($0 ~ /What is this PR/) in_s = 1; next }
    !in_s { next }
    /^[[:space:]]*```/ { in_code = !in_code; next }
    in_code { next }
    /<details/ { in_d = 1 }
    in_d { if ($0 ~ /<\/details>/) in_d = 0; next }
    /^###+[[:space:]]/ || /^---/ { if (n) exit; next }
    /^[[:space:]]*[|>]/ { next }
    {
      s = $0
      gsub(/<br[[:space:]]*\/?>/, "", s)
      gsub(/<img[^>]*>/, "", s)
      gsub(/!\[[^]]*\]\([^)]*\)/, "", s)
      sub(/^[[:space:]]*[-*][[:space:]]+/, "", s)
      gsub(/^[[:space:]]+|[[:space:]]+$/, "", s)
      if (s == "") next
      if (n == max) { out = out "\n• …"; exit }
      out = out (n++ ? "\n" : "") "• " s
    }
    END { print (n ? out : "요약 없음") }
  ' <<< "$PR_BODY")
  if [ "${#text}" -gt 600 ]; then text="${text:0:600}…"; fi
  no_embed <<< "$text"
}

# Vercel 봇의 PR 댓글에 있는 미리보기 주소. 브랜치마다 고정이라 푸시해도 바뀌지 않는다.
# 아직 댓글이 없으면 비워 두고, CI 완료 같은 다음 이벤트에서 채운다.
preview_text() {
  local url
  url=$(jq -r 'select(.login == "vercel[bot]") | .body' <<< "$COMMENTS_JSON" \
    | grep -oE '\[Preview\]\(https://[a-z0-9.-]+\.vercel\.app' | sed -n '1s/^\[Preview\](//p' || true)
  [ -z "$url" ] || printf '\n**Preview**: [🔗 미리보기 열기](<%s>)' "$url"
}

build_message() {
  local status="$1" text
  text=$(cat <<EOF
[PR] [$REPO_NAME#$PR_NUMBER $PR_TITLE]($PR_URL)
$status

🔥 **연관 이슈**
$(issue_text)

📝 **작업 요약**
$(summary_text)

**Author**: $(mention "$AUTHOR")
**Branch**: \`$HEAD_REF\` → \`$BASE_REF\`$(preview_text)
**Reviewer**: $(reviewer_text)
**Label**: $(label_text)
EOF
)
  # Discord content 2000자 제한
  echo "${text:0:1900}"
}

# message_json 내용 [알림받을_GitHub_로그인]
# 로그인을 넘기면 그 사람에게만 알림이 가고, 나머지 멘션은 이름만 표시된다.
message_json() {
  if [ $# -ge 2 ]; then
    jq -n --arg c "$1" --arg l "$2" --argjson m "$DISCORD_USER_MAP" \
      '{content: $c, allowed_mentions: {parse: [], users: [$m[$l] // empty]}}'
  else
    jq -n --arg c "$1" '{content: $c, allowed_mentions: {parse: ["users"]}}'
  fi
}

# 제출된 리뷰의 본문(최대 300자), 코드 코멘트 수, 링크
review_detail() {
  local body count
  body=$(event '.review.body // ""' | tr -d '\r' | sed '/^[[:space:]]*$/d')
  if [ "${#body}" -gt 300 ]; then body="${body:0:300}…"; fi
  [ -z "$body" ] || no_embed <<< "$body" | sed 's/^/> /'
  count=$(gh api --paginate "repos/$REPO/pulls/$PR_NUMBER/reviews/$(event '.review.id')/comments" --jq '.[].id' | wc -l | tr -d ' ')
  if [ "$count" -gt 0 ]; then
    echo "[코드 코멘트 ${count}개 보기](<$(event '.review.html_url')>)"
  else
    echo "[리뷰 보기](<$(event '.review.html_url')>)"
  fi
}

# 기본 토큰으로 지정한 리뷰어는 review_requested 이벤트를 만들지 않아 나중에 알 수 없다.
# 자동 지정 워크플로가 있으면, 카드를 만들기 전에 리뷰어가 지정될 때까지 최대 60초 기다린다.
wait_for_reviewers() {
  [ -f .github/scripts/auto-assign.sh ] || return 0
  case "$ACTION" in opened | ready_for_review) ;; *) return 0 ;; esac
  for _ in {1..12}; do
    [ "$(live '.requested_reviewers | length')" -lt "$AUTO_REVIEWER_COUNT" ] || return 0
    sleep "$WAIT_SECONDS"
    PR_JSON=$(gh api "repos/$REPO/pulls/$PR_NUMBER")
  done
  echo "::warning::리뷰어 자동 지정을 기다렸지만 ${AUTO_REVIEWER_COUNT}명이 되지 않아 현재 상태로 알립니다."
}

# PR을 최신 base 브랜치와 합쳐 보고 CONFLICT(yes|no|unknown)와 CONFLICT_FILES를 채운다.
# GitHub의 mergeable은 base 브랜치가 바뀌어도 이전 결과를 그대로 줄 수 있어 사용하지 않는다.
check_conflict() {
  local dir out code=0
  CONFLICT="unknown"
  CONFLICT_FILES=""
  dir=$(mktemp -d)
  git init -q --bare "$dir"
  if ! git -C "$dir" fetch -q "${GITHUB_SERVER_URL:-https://github.com}/$REPO.git" \
    "+refs/heads/$(live '.base.ref'):refs/heads/base" "+refs/pull/$PR_NUMBER/head:refs/heads/pr"; then
    echo "::warning::브랜치를 가져오지 못해 충돌 여부를 확인하지 못했습니다."
    return 0
  fi
  out=$(git -C "$dir" -c core.quotePath=false merge-tree --write-tree --name-only --no-messages base pr) || code=$?
  case "$code" in
    0) CONFLICT="no" ;;
    1)
      CONFLICT="yes"
      # 첫 줄은 합친 결과의 id이고, 다음 줄부터 충돌한 파일이다.
      CONFLICT_FILES=$(jq -Rrs 'split("\n")[1:] | map(select(. != "")) |
        (.[:5] | map("`\(.)`") | join(", ")) + (if length > 5 then " 외 \(length - 5)개" else "" end)' <<< "$out")
      ;;
    *) echo "::warning::충돌 여부를 확인하지 못했습니다." ;;
  esac
}

# 실패한 CI의 작업과 단계 이름, 로그 링크
ci_failure_detail() {
  # shellcheck disable=SC2016 # $c, $step은 셸이 아닌 jq 변수다.
  gh api --paginate "repos/$REPO/actions/runs/$(event '.workflow_run.id')/jobs" --jq '
    .jobs[] | select(.conclusion == "failure" or .conclusion == "timed_out")
    | .conclusion as $c | (first(.steps[]? | select(.conclusion == $c) | .name) // "") as $step
    | "> " + .name + (if $step == "" then "" else " › " + ($step | ltrimstr("Run ")) end)'
  echo "[로그 보기](<$(event '.workflow_run.html_url')>)"
}

# 승인된 PR이 머지되려면 더 필요한 것을 나열한다. 없으면 빈 값이다.
# CI는 브랜치 규칙의 필수 항목이 아니어서 GitHub의 머지 가능 여부에 반영되지 않으므로 직접 확인한다.
merge_blockers() {
  local ci out=""
  case "$CONFLICT" in
    no) ;;
    yes) out+="충돌 해결"$'\n' ;;
    *) out+="충돌 여부 확인"$'\n' ;;
  esac
  ci=$(gh api "repos/$REPO/actions/workflows/ci.yml/runs?head_sha=$(live '.head.sha')&event=pull_request&per_page=1" \
    --jq '.workflow_runs[0].conclusion // ""')
  [ "$ci" = "success" ] || out+="CI 통과"$'\n'
  [ -z "$out" ] || printf '%s' "$out" | join_lines
}

PR_JSON=$(gh api "repos/$REPO/pulls/$PR_NUMBER")
REVIEWS_JSON=$(gh api --paginate "repos/$REPO/pulls/$PR_NUMBER/reviews" | jq -cs 'add // []')

# ---------- 저장된 Discord 메타데이터 조회 ----------

# 조회 실패를 "저장된 정보 없음"으로 오해하면 카드가 중복되므로, 조회와 파싱을 분리해 조회 실패 시 종료한다.
COMMENTS_JSON=$(gh api --paginate "repos/$REPO/issues/$PR_NUMBER/comments" --jq '.[] | {login: .user.login, body}')
BOT_COMMENTS=$(jq -r 'select(.login == "github-actions[bot]") | .body' <<< "$COMMENTS_JSON")
META=$(sed -nE 's/.*<!-- discord-pr-bot: (\{[^}]*\}) -->.*/\1/p' <<< "$BOT_COMMENTS" | tail -n 1)

# 닫힌 PR의 본문을 수정해도 상태 표시가 사라지지 않도록, 이벤트가 아닌 PR 상태로 판단한다.
STATUS=""
BLOCKERS=""
CONFLICT=""
[ "$STATE" = "closed" ] || check_conflict
if [ "$STATE" = "closed" ]; then
  if [ "$MERGED" = "true" ]; then STATUS="✅ 머지 완료"; else STATUS="🗑️ 머지 없이 종료됨"; fi
# 필요한 승인 수는 브랜치 규칙에 따라 GitHub이 판단한다.
elif [ "$(gh pr view "$PR_NUMBER" --repo "$REPO" --json reviewDecision --jq '.reviewDecision')" = "APPROVED" ]; then
  BLOCKERS=$(merge_blockers)
  if [ -z "$BLOCKERS" ]; then STATUS="$READY_STATUS"; else STATUS="$APPROVED_STATUS"; fi
fi

# 카드의 상태 표시. 충돌은 승인 상태와 따로 한 줄로 보여 준다.
CARD_STATUS="$STATUS"
if [ "$CONFLICT" = "yes" ]; then CARD_STATUS="${STATUS:+$STATUS$'\n'}$CONFLICT_STATUS"; fi

# ---------- 최초 알림: 부모 메시지 + 스레드 생성 ----------

if [ -z "$META" ]; then
  # 이벤트 순서가 바뀌거나 봇 도입 전에 열린 PR이어도, 열려 있으면 어떤 이벤트에서든 카드를 만든다.
  if [ "$STATE" != "open" ]; then
    echo "No Discord thread for this closed PR; skipping '$ACTION'."; exit 0
  fi
  if [ "$IS_DRAFT" = "true" ]; then
    echo "Draft PR; waiting for ready_for_review."; exit 0
  fi

  wait_for_reviewers
  INITIAL_REVIEWERS=$(live '[.requested_reviewers[]?.login]' | jq -c .)

  # 이전 실행이 Discord 생성 후 중간에 실패했다면(댓글 저장 실패 등) 채널에 카드가 남아 있다.
  # 새로 만들기 전에 최근 100개 메시지에서 이 PR 링크를 가진 봇 메시지를 찾아 재사용해, 재실행해도 중복이 생기지 않게 한다.
  BOT_ID=$(discord GET "/users/@me" | jq -r '.id // empty')
  MESSAGE_ID=$(discord GET "/channels/$DISCORD_CHANNEL_ID/messages?limit=100" \
    | jq -r --arg b "$BOT_ID" --arg u "]($PR_URL)" \
      '(if type == "array" then . else [] end) | [.[] | select(.author.id == $b and (.content | contains($u)))][0].id // empty')

  if [ -n "$MESSAGE_ID" ]; then
    echo "Reusing Discord message $MESSAGE_ID left by a previous run."
    discord PATCH "/channels/$DISCORD_CHANNEL_ID/messages/$MESSAGE_ID" "$(message_json "$(build_message "$CARD_STATUS")")" > /dev/null
  else
    RESP=$(discord POST "/channels/$DISCORD_CHANNEL_ID/messages" "$(message_json "$(build_message "$CARD_STATUS")")")
    MESSAGE_ID=$(jq -r '.id // empty' <<< "$RESP")
    [ -n "$MESSAGE_ID" ] || { echo "Discord post failed: $RESP"; exit 1; }
  fi

  # 메시지에서 만든 스레드는 id 가 메시지 id 와 같다. 이미 있으면 재사용하고, 없을 때만 만든다.
  THREAD_ID=$(discord GET "/channels/$MESSAGE_ID" | jq -r '.id // empty')
  if [ -z "$THREAD_ID" ]; then
    RESP=$(discord POST "/channels/$DISCORD_CHANNEL_ID/messages/$MESSAGE_ID/threads" \
      "$(jq -n --arg n "$(thread_name)" '{name: $n, auto_archive_duration: 10080}')")
    THREAD_ID=$(jq -r '.id // empty' <<< "$RESP")
    [ -n "$THREAD_ID" ] || { echo "Discord thread create failed: $RESP"; exit 1; }

    # 작성자 + 처음 지정된 리뷰어만 스레드 멤버로 추가해 사이드바에 노출(실패해도 무시).
    # 전원을 추가하면 "스레드에 추가했어요" 시스템 메시지가 인원수만큼 쌓인다.
    # 이후 지정되는 리뷰어는 스레드 멘션으로 자동 참여된다.
    jq -r --arg a "$AUTHOR" --argjson r "$INITIAL_REVIEWERS" \
      '([$a] + $r | unique)[] as $l | .[$l] // empty' <<< "$DISCORD_USER_MAP" | while read -r uid; do
      discord PUT "/channels/$THREAD_ID/thread-members/$uid" > /dev/null || true
    done
  fi

  # 메타데이터 댓글 저장 — 일시적인 오류에 대비해 최대 3번 시도한다.
  # 끝내 실패해도 재실행하면 위에서 기존 카드·스레드를 찾아 이 단계부터 이어간다.
  META=$(jq -nc --arg c "$DISCORD_CHANNEL_ID" --arg m "$MESSAGE_ID" --arg t "$THREAD_ID" \
    --argjson r "$INITIAL_REVIEWERS" '{channel_id: $c, message_id: $m, thread_id: $t, initial_reviewers: $r}')
  BODY=$(printf '%s\n<!-- discord-pr-bot: %s -->' \
    '🤖 Discord 알림 연동용 댓글입니다. 수정하거나 삭제하면 PR과 Discord 스레드 연동이 끊깁니다.' "$META")
  for attempt in 1 2 3; do
    gh api "repos/$REPO/issues/$PR_NUMBER/comments" -f body="$BODY" > /dev/null && break
    if [ "$attempt" -eq 3 ]; then
      echo "Saving metadata comment failed. Re-run this job to resume without duplicating the Discord thread."
      exit 1
    fi
    sleep $((attempt * 2))
  done

  echo "Posted Discord message $MESSAGE_ID with thread $THREAD_ID."
  exit 0
fi

# ---------- 이후 이벤트: 부모 메시지 갱신 + 스레드 답글 ----------

CHANNEL_ID=$(jq -r '.channel_id' <<< "$META")
MESSAGE_ID=$(jq -r '.message_id' <<< "$META")
THREAD_ID=$(jq -r '.thread_id' <<< "$META")

# 승인 완료, 머지 가능, 충돌 알림을 한 번씩만 보내기 위해, 카드를 갱신하기 전에 표시돼 있던 상태를 읽는다.
PREV_STATUS=""
PREV_CONFLICT=""
if [ "$STATE" = "open" ]; then
  CARD=$(discord GET "/channels/$CHANNEL_ID/messages/$MESSAGE_ID")
  [ -n "$(jq -r '.id // empty' <<< "$CARD")" ] || { echo "Discord read failed: $CARD"; exit 1; }
  # card_line 상태...: 카드에 있는 상태 줄을 찾는다.
  card_line() { jq -r '[(.content // "") | split("\n")[] | select(IN($ARGS.positional[]))][0] // ""' --args "$@" <<< "$CARD"; }
  PREV_STATUS=$(card_line "$APPROVED_STATUS" "$READY_STATUS")
  PREV_CONFLICT=$(card_line "$CONFLICT_STATUS")
  # 이번에 확인하지 못했다면 이전 표시를 그대로 둔다.
  if [ "$CONFLICT" = "unknown" ] && [ -n "$PREV_CONFLICT" ]; then
    CARD_STATUS="${STATUS:+$STATUS$'\n'}$CONFLICT_STATUS"
  fi
fi

RESP=$(discord PATCH "/channels/$CHANNEL_ID/messages/$MESSAGE_ID" "$(message_json "$(build_message "$CARD_STATUS")")")
[ -n "$(jq -r '.id // empty' <<< "$RESP")" ] || { echo "Discord update failed: $RESP"; exit 1; }

REPLY=""
NOTIFY=()
case "$ACTION" in
  review_requested)
    REVIEWER=$(event '.requested_reviewer.login // .requested_team.name // empty')
    # 이미 리뷰를 남긴 사람에게 다시 요청했다면 리뷰 반영 후 재요청이다
    REVIEW_COUNT=$(jq --arg r "$REVIEWER" '[.[] | select(.user.login == $r)] | length' <<< "$REVIEWS_JSON")
    if [ "$REVIEW_COUNT" -gt 0 ]; then
      REPLY="🔁 리뷰 재요청: $(mention "$REVIEWER")"
    # PR 을 열 때 지정된 리뷰어의 첫 요청은 GitHub 가 opened 와 함께 보내는 이벤트라,
    # 부모 메시지에 이미 표시돼 있으므로 답글을 생략한다
    elif jq -e --arg r "$REVIEWER" '.initial_reviewers | any(.[]; . == $r) | not' <<< "$META" > /dev/null; then
      REPLY="🙋 리뷰 요청: $(mention "${REVIEWER:-unknown}")"
    fi
    ;;
  review_request_removed)
    REVIEWER=$(event '.requested_reviewer.login // .requested_team.name // empty')
    REPLY="➖ 리뷰 요청 해제: $(mention "${REVIEWER:-unknown}")"
    ;;
  submitted)
    REVIEWER=$(event '.review.user.login')
    # 작성자가 리뷰 코멘트에 답글을 달아도 리뷰 이벤트가 오므로 알리지 않는다.
    if [ "$REVIEWER" != "$AUTHOR" ]; then
      NOTIFY=("$AUTHOR")
      case "$(event '.review.state | ascii_downcase')" in
        approved) REPLY="👍 승인: $(mention "$REVIEWER") → $(mention "$AUTHOR")" ;;
        changes_requested) REPLY="🛠️ 수정 요청: $(mention "$REVIEWER") → $(mention "$AUTHOR")" ;;
        *) REPLY="💬 리뷰 달림: $(mention "$REVIEWER") → $(mention "$AUTHOR")" ;;
      esac
      REPLY+=$'\n'"$(review_detail)"
      if [ -n "$STATUS" ] && [ "$STATE" = "open" ] && [ -z "$PREV_STATUS" ]; then
        REPLY+=$'\n\n'"$APPROVED_STATUS! 필요한 승인을 모두 받았습니다."
        [ -z "$BLOCKERS" ] || REPLY+=$'\n'"머지 전에 필요한 것: $BLOCKERS"
      fi
    fi
    ;;
  synchronize)
    SHA=$(event '.pull_request.head.sha')
    COMMIT_MSG=$(gh api "repos/$REPO/commits/$SHA" --jq '.commit.message' | head -n 1)
    REPLY="🔨 새 커밋 푸시 (총 $(event '.pull_request.commits')개)"$'\n'"> \`${SHA:0:7}\` $COMMIT_MSG"
    ;;
  ci_completed)
    # 그사이 새 커밋이 올라왔다면 지난 커밋의 결과이므로 알리지 않는다.
    if [ "$STATE" = "open" ] && [ "$(event '.workflow_run.head_sha')" = "$(live '.head.sha')" ]; then
      case "$(event '.workflow_run.conclusion')" in
        failure | timed_out | startup_failure)
          NOTIFY=("$AUTHOR")
          REPLY="❌ CI 실패: $(mention "$AUTHOR")"$'\n'"$(ci_failure_detail)"
          ;;
      esac
    fi
    ;;
  closed)
    if [ "$MERGED" = "true" ]; then REPLY="✅ \`$BASE_REF\` 에 머지되었습니다."; else REPLY="🗑️ PR이 머지 없이 닫혔습니다."; fi
    ;;
  reopened) REPLY="🔄 PR이 다시 열렸습니다." ;;
  ready_for_review) REPLY="👀 리뷰 준비가 완료되었습니다." ;;
esac

# 승인, 충돌, CI를 모두 통과한 순간에 알린다. 새 커밋을 푸시하면 CI가 끝난 뒤 다시 알린다.
if [ "$STATUS" = "$READY_STATUS" ] && [ "$PREV_STATUS" != "$READY_STATUS" ]; then
  if [ -n "$REPLY" ]; then REPLY+=$'\n'; else NOTIFY=("$AUTHOR"); fi
  REPLY+="$READY_STATUS! 충돌이 없고 CI도 통과했습니다. $(mention "$AUTHOR")"
fi

# 충돌이 새로 생겼을 때만 알린다. 해결하면 카드 표시가 사라지고, 다시 생기면 또 알린다.
if [ "$CONFLICT" = "yes" ] && [ -z "$PREV_CONFLICT" ]; then
  if [ -n "$REPLY" ]; then REPLY+=$'\n\n'; else NOTIFY=("$AUTHOR"); fi
  REPLY+="⚠️ \`$BASE_REF\` 브랜치와 충돌이 생겼습니다. $(mention "$AUTHOR")"$'\n'"> $CONFLICT_FILES"
fi

# 다시 열리면 보관을 풀고 이름의 ✅/🗑️ 표시를 뗀다(답글보다 먼저)
if [ "$ACTION" = "reopened" ]; then
  update_thread "$THREAD_ID" "$(thread_name)" false
fi

if [ -n "$REPLY" ]; then
  RESP=$(discord POST "/channels/$THREAD_ID/messages" "$(message_json "$REPLY" ${NOTIFY[@]+"${NOTIFY[@]}"})")
  [ -n "$(jq -r '.id // empty' <<< "$RESP")" ] || { echo "Discord thread reply failed: $RESP"; exit 1; }
fi

# 닫히면 이름에 결과 표시를 붙이고 보관해 사이드바에서 뺀다(답글 다음).
# 잠그지는 않아서 머지 후에도 글을 쓸 수 있고, 글을 쓰면 다시 열린다.
if [ "$ACTION" = "closed" ]; then
  if [ "$MERGED" = "true" ]; then PREFIX="✅"; else PREFIX="🗑️"; fi
  update_thread "$THREAD_ID" "$(thread_name "$PREFIX")" true
fi

echo "Handled '$ACTION' for PR #$PR_NUMBER."
