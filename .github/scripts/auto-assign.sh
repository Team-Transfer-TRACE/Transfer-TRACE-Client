#!/usr/bin/env bash
# 이슈·PR의 담당자, 라벨, 리뷰어를 지정한다. 사람이 직접 지정한 값은 유지한다.
# 제목은 사용자 입력이므로 워크플로 식(${{ }})이 아닌 이벤트 JSON에서 읽는다.
set -euo pipefail

REPO="$GITHUB_REPOSITORY"
# 제목 접두사로 사용할 수 있는 라벨. 레포에 같은 이름의 라벨이 있어야 한다.
TYPE_LABELS=" feat fix refactor chore design docs style ci test perf "

event() { jq -r "$1" "$GITHUB_EVENT_PATH"; }

ACTION=$(event '.action')
NUMBER=$(event '(.pull_request // .issue).number')
AUTHOR=$(event '(.pull_request // .issue).user.login')
AUTHOR_TYPE=$(event '(.pull_request // .issue).user.type')
TITLE=$(event '(.pull_request // .issue).title')
IS_PR=$(event 'has("pull_request")')

# "[Feat] 제목" → feat. 등록되지 않은 접두사는 빈 값
type_label() {
  local type
  type=$(sed -nE 's/^[[:space:]]*\[([A-Za-z]+)\].*/\1/p' <<< "$1" | head -n 1 | tr '[:upper:]' '[:lower:]')
  if [ -n "$type" ] && [[ "$TYPE_LABELS" == *" $type "* ]]; then echo "$type"; fi
}

assign_author() {
  [ "$AUTHOR_TYPE" != "Bot" ] || return 0
  if [ "$(jq '.assignees | length' <<< "$ITEM")" -gt 0 ]; then
    echo "담당자가 이미 있어 유지합니다."
    return
  fi
  gh api "repos/$REPO/issues/$NUMBER/assignees" -f "assignees[]=$AUTHOR" > /dev/null
  echo "담당자: $AUTHOR"
}

apply_label() {
  local new old="" current
  new=$(type_label "$TITLE")
  if [ -z "$new" ]; then
    echo "제목에 등록된 접두사가 없어 라벨을 바꾸지 않습니다."
    return
  fi
  if [ "$ACTION" = "edited" ]; then old=$(type_label "$(event '.changes.title.from // ""')"); fi

  # 현재 붙어 있는 타입 라벨
  current=$(jq -r --arg t "$TYPE_LABELS" '.labels[].name | select(. as $n | $t | contains(" " + $n + " "))' <<< "$ITEM")
  if grep -qxF "$new" <<< "$current"; then return; fi

  if [ -n "$old" ] && grep -qxF "$old" <<< "$current"; then
    # 이전 제목에 맞춰 붙은 라벨이므로 새 라벨로 바꾼다.
    gh api "repos/$REPO/issues/$NUMBER/labels" -f "labels[]=$new" > /dev/null
    gh api -X DELETE "repos/$REPO/issues/$NUMBER/labels/$old" > /dev/null
    echo "라벨: $old → $new"
  elif [ -z "$current" ]; then
    gh api "repos/$REPO/issues/$NUMBER/labels" -f "labels[]=$new" > /dev/null
    echo "라벨: $new"
  else
    echo "직접 지정한 라벨이 있어 유지합니다."
  fi
}

# 담당자 라벨을 현재 담당자와 맞춘다. 담당자가 바뀌면 이전 담당자의 라벨은 뗀다.
sync_member_labels() {
  local item changes op label
  item=$(gh api "repos/$REPO/issues/$NUMBER")
  changes=$(jq -r --argjson m "$MEMBER_LABELS" '
    [.labels[].name] as $current
    | [.assignees[].login | $m[.] // empty] as $wanted
    | (($wanted - $current)[] | "add\t" + .),
      ([$m[]] - $wanted | .[] | select(. as $l | $current | index($l)) | "remove\t" + .)
  ' <<< "$item")
  [ -n "$changes" ] || return 0
  while IFS=$'\t' read -r op label; do
    if [ "$op" = "add" ]; then
      gh api "repos/$REPO/issues/$NUMBER/labels" -f "labels[]=$label" > /dev/null
      echo "담당자 라벨 추가: $label"
    else
      gh api -X DELETE "repos/$REPO/issues/$NUMBER/labels/$(jq -rn --arg l "$label" '$l | @uri')" > /dev/null
      echo "담당자 라벨 제거: $label"
    fi
  done <<< "$changes"
}

request_reviewers() {
  local requested reviewed existing need picked args=()
  if [ "$(event '.pull_request.draft')" = "true" ]; then
    echo "draft PR이므로 리뷰어는 리뷰 준비가 되면 지정합니다."
    return
  fi

  # 이미 지정됐거나 리뷰를 남긴 사람을 포함해 REVIEWER_COUNT명이 되도록 채운다.
  requested=$(gh api "repos/$REPO/pulls/$NUMBER/requested_reviewers" --jq '.users[].login')
  reviewed=$(gh api --paginate "repos/$REPO/pulls/$NUMBER/reviews" --jq '.[] | select(.user.type == "User") | .user.login')
  existing=$(printf '%s\n%s\n' "$requested" "$reviewed" | grep -vxF "$AUTHOR" | sed '/^$/d' | sort -u || true)
  need=$((REVIEWER_COUNT - $(grep -c . <<< "$existing" || true)))
  if [ "$need" -le 0 ]; then
    echo "리뷰어가 이미 충분해 유지합니다."
    return
  fi

  picked=$(jq -r 'keys[]' <<< "$MEMBER_LABELS" \
    | grep -vxF -e "$AUTHOR" -f <(printf '%s\n' "${existing:-$AUTHOR}") | sort -R | head -n "$need" || true)
  [ -n "$picked" ] || { echo "지정할 리뷰어가 없습니다."; return; }
  while IFS= read -r login; do args+=(-f "reviewers[]=$login"); done <<< "$picked"
  gh api "repos/$REPO/pulls/$NUMBER/requested_reviewers" "${args[@]}" > /dev/null
  echo "리뷰어: $(paste -sd ' ' - <<< "$picked")"
}

# 이벤트 발생 뒤에 바뀌었을 수 있으므로 담당자·라벨은 현재 값을 조회한다.
ITEM=$(gh api "repos/$REPO/issues/$NUMBER")

case "$ACTION" in
  opened)
    assign_author
    apply_label
    sync_member_labels
    ;;
  edited) apply_label ;;
  assigned | unassigned) sync_member_labels ;;
esac

if [ "$IS_PR" = "true" ]; then
  case "$ACTION" in opened | ready_for_review) request_reviewers ;; esac
fi
