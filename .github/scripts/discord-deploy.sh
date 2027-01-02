#!/usr/bin/env bash
# 운영 배포가 끝날 때까지 기다렸다가 결과를 Discord 채널에 알린다.
# Vercel이 커밋에 남기는 상태(pending → success/failure)를 확인한다.
# 입력: TAG, SHA, PUSHED_AT(main에 반영하기 직전 시각), DEPLOYER(버튼을 누른 사람), SITE_URL(선택)
set -euo pipefail

if [ -z "${DISCORD_BOT_TOKEN:-}" ] || [ -z "${DISCORD_CHANNEL_ID:-}" ]; then
  echo "::notice::Discord 배포 알림 시크릿이 없어 알림을 건너뜁니다."
  exit 0
fi

WAIT_SECONDS="${WAIT_SECONDS:-10}"
MAX_CHECKS="${MAX_CHECKS:-90}" # 10초마다 확인해 약 15분
REPO_URL="https://github.com/$GITHUB_REPOSITORY"
[ -n "${DISCORD_USER_MAP:-}" ] || DISCORD_USER_MAP='{}'

# ---------- Vercel 배포 결과 대기 ----------

# dev와 main이 같은 커밋이라 dev 배포의 상태도 함께 있다.
# 배포마다 target_url이 다르므로, 첫 상태가 main 반영 뒤에 생긴 배포만 운영 배포로 본다.
deploy_status() {
  gh api "repos/$GITHUB_REPOSITORY/commits/$SHA/statuses?per_page=100" | jq -c --arg since "$PUSHED_AT" '
    [.[] | select(.context == "Vercel" or (.context | startswith("Vercel – ")))]
    | group_by(.target_url)
    | map(select((map(.created_at) | min) >= $since) | max_by(.id))
    | max_by(.id) // empty | {state, url: .target_url}'
}

STATE="timeout"
LOG_URL=""
for ((i = 0; i < MAX_CHECKS; i++)); do
  # 조회가 잠깐 실패해도 다음 차례에 다시 확인한다.
  status=$(deploy_status) || status=""
  if [ -n "$status" ]; then
    LOG_URL=$(jq -r '.url // ""' <<< "$status")
    case "$(jq -r '.state' <<< "$status")" in
      success) STATE="success" && break ;;
      failure | error) STATE="failure" && break ;;
    esac
  fi
  sleep "$WAIT_SECONDS"
done
echo "배포 결과: $STATE"

# ---------- 알림 ----------

# 링크는 <>로 감싸 Discord 미리보기 카드를 막는다.
links=()
case "$STATE" in
  success)
    title="✅ **운영 배포 완료!** \`$TAG\`"
    [ -z "${SITE_URL:-}" ] || links+=("[사이트 열기](<$SITE_URL>)")
    links+=("[릴리즈 노트](<$REPO_URL/releases/tag/$TAG>)")
    ;;
  failure)
    title="❌ **운영 배포 실패** \`$TAG\`"$'\n'"운영 사이트는 이전 버전 그대로입니다."
    links+=("[배포 로그](<$LOG_URL>)")
    ;;
  *)
    title="⚠️ **운영 배포 결과를 확인하지 못했습니다** \`$TAG\`"$'\n'"Vercel에서 직접 확인해 주세요."
    [ -z "$LOG_URL" ] || links+=("[배포 상태](<$LOG_URL>)")
    ;;
esac

MESSAGE=$(jq -n --arg title "$title" --arg login "$DEPLOYER" --argjson map "$DISCORD_USER_MAP" '
  ($map[$login] // "") as $id
  | {content: ($title + "\n배포자: " + (if $id == "" then "@" + $login else "<@\($id)>" end)
      + (if $ARGS.positional == [] then "" else "\n" + ($ARGS.positional | join(" · ")) end)),
     allowed_mentions: {parse: [], users: (if $id == "" then [] else [$id] end)}}' \
  --args ${links[@]+"${links[@]}"})

RESP=$(curl -sS --max-time 20 --retry 3 -X POST "https://discord.com/api/v10/channels/$DISCORD_CHANNEL_ID/messages" \
  -H "Authorization: Bot $DISCORD_BOT_TOKEN" -H "Content-Type: application/json" --data "$MESSAGE")
[ -n "$(jq -r '.id // empty' <<< "$RESP")" ] || {
  echo "::error::배포 알림을 보내지 못했습니다: $RESP"
  exit 1
}
