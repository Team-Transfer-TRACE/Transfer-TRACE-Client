#!/usr/bin/env bash
# 리뷰 요청을 받고 12시간이 지나도록 리뷰하지 않은 PR을 모아 Discord 채널에 한 번에 알린다.
# 아직 리뷰하지 않은 사람만 멘션하고, 승인이 끝난 PR과 draft PR은 제외한다.
set -euo pipefail

if [ -z "${DISCORD_BOT_TOKEN:-}" ] || [ -z "${DISCORD_CHANNEL_ID:-}" ]; then
  echo "::notice::Discord 시크릿이 없어 알림을 건너뜁니다."
  exit 0
fi

WAIT_HOURS=12
MAX_PRS=8 # Discord 메시지 2000자 제한을 넘지 않는 개수
[ -n "${DISCORD_USER_MAP:-}" ] || DISCORD_USER_MAP='{}'

# shellcheck disable=SC2016 # $owner, $name은 셸이 아닌 GraphQL 변수다.
PRS=$(gh api graphql -f owner="${GITHUB_REPOSITORY%/*}" -f name="${GITHUB_REPOSITORY#*/}" -f query='
  query ($owner: String!, $name: String!) {
    repository(owner: $owner, name: $name) {
      pullRequests(states: OPEN, first: 100) {
        nodes {
          number title url isDraft reviewDecision createdAt
          reviewRequests(first: 20) { nodes { requestedReviewer { ... on User { login } } } }
          timelineItems(last: 100, itemTypes: [REVIEW_REQUESTED_EVENT, READY_FOR_REVIEW_EVENT]) {
            nodes {
              ... on ReviewRequestedEvent { createdAt requestedReviewer { ... on User { login } } }
              ... on ReadyForReviewEvent { createdAt }
            }
          }
        }
      }
    }
  }')

# 리뷰어마다 마지막으로 요청받은 시각(재요청, draft 해제 포함)부터 기다린 시간을 센다.
MESSAGE=$(jq -c --argjson map "$DISCORD_USER_MAP" --argjson now "${NOW:-$(date +%s)}" \
  --argjson hours "$WAIT_HOURS" --argjson max "$MAX_PRS" '
  [.data.repository.pullRequests.nodes[]
    | select((.isDraft | not) and .reviewDecision != "APPROVED")
    | . as $pr
    | [.reviewRequests.nodes[].requestedReviewer.login // empty
        | . as $login
        | ([$pr.createdAt, ($pr.timelineItems.nodes[]
            | select(has("requestedReviewer") | not), select(.requestedReviewer.login? == $login)
            | .createdAt)] | max | fromdateiso8601) as $since
        | {login: $login, since: $since}
        | select($now - .since >= $hours * 3600)] as $waiting
    | select($waiting | length > 0)
    | {number, url, title: (if (.title | length) > 50 then .title[:50] + "…" else .title end),
       since: ($waiting | map(.since) | min), reviewers: ($waiting | map(.login))}]
  | sort_by(.since)
  | if length == 0 then empty else
      (.[:$max]) as $shown
      | {content: (["⏰ **리뷰를 기다리는 PR \(length)개**"]
          + ($shown | map("- [#\(.number) \(.title)](<\(.url)>) · \((($now - .since) / 3600 | floor) | if . < 24 then "\(.)시간째" else "\(. / 24 | floor)일째" end) · "
              + (.reviewers | map(if $map[.] then "<@\($map[.])>" else "@\(.)" end) | join(", "))))
          + (if length > $max then ["- 외 \(length - $max)개"] else [] end) | join("\n")),
         allowed_mentions: {parse: [], users: ([$shown[].reviewers[] | $map[.] // empty] | unique)}}
    end' <<< "$PRS")

if [ -z "$MESSAGE" ]; then
  echo "리뷰를 기다리는 PR이 없습니다."
  exit 0
fi

RESP=$(curl -sS --max-time 20 -X POST "https://discord.com/api/v10/channels/$DISCORD_CHANNEL_ID/messages" \
  -H "Authorization: Bot $DISCORD_BOT_TOKEN" -H "Content-Type: application/json" --data "$MESSAGE")
[ -n "$(jq -r '.id // empty' <<< "$RESP")" ] || { echo "Discord post failed: $RESP"; exit 1; }
echo "리뷰 대기 알림을 보냈습니다."
