#!/usr/bin/env bash
# 체크아웃한 dev 커밋을 main에 fast-forward로 반영하고 web-vX.Y.Z 태그와 GitHub Release를 만든다.
# 입력: BUMP(major|minor|patch), VERSION(직접 지정, 선택)
set -euo pipefail

TAG_PREFIX="web-v"

fail() {
  echo "::error::$1"
  exit 1
}

git fetch -q origin "+refs/heads/main:refs/remotes/origin/main" --tags

# ---------- 배포할 수 있는 상태인지 확인 ----------

[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ] \
  || fail "main이 이미 dev와 같아 배포할 변경이 없습니다."
git merge-base --is-ancestor origin/main HEAD \
  || fail "main에만 있는 커밋이 있어 반영할 수 없습니다. 그 커밋을 dev에 먼저 합쳐 주세요."

# ---------- 다음 버전 계산 ----------

latest=$(git tag -l "${TAG_PREFIX}*" --sort=-v:refname | grep -E "^${TAG_PREFIX}[0-9]+\.[0-9]+\.[0-9]+$" | sed -n 1p || true)
current=${latest#"$TAG_PREFIX"}
current=${current:-0.0.0} # 첫 배포

if [ -n "${VERSION:-}" ]; then
  [[ "$VERSION" =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] \
    || fail "버전은 1.0.0처럼 숫자 세 개로 입력해 주세요: $VERSION"
  next="$VERSION"
  [ "$next" != "$current" ] && [ "$(printf '%s\n' "$current" "$next" | sort -V | tail -n 1)" = "$next" ] \
    || fail "현재 버전($current)보다 높은 버전을 입력해 주세요: $VERSION"
else
  IFS=. read -r major minor patch <<< "$current"
  case "${BUMP:-}" in
    major) next="$((major + 1)).0.0" ;;
    minor) next="$major.$((minor + 1)).0" ;;
    patch) next="$major.$minor.$((patch + 1))" ;;
    *) fail "버전 단위는 major, minor, patch 중 하나여야 합니다." ;;
  esac
fi
tag="$TAG_PREFIX$next"

# ---------- 반영 ----------

# 둘 중 하나라도 거부되면 모두 취소해, 배포되지 않은 버전의 태그가 남지 않게 한다.
git tag "$tag"
pushed_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
git push --atomic origin "HEAD:refs/heads/main" "refs/tags/$tag"
# 배포 알림 작업(discord-deploy.sh)에서 사용한다.
printf 'tag=%s\nsha=%s\npushed_at=%s\n' "$tag" "$(git rev-parse HEAD)" "$pushed_at" >> "${GITHUB_OUTPUT:-/dev/null}"
echo "${latest:-첫 배포} → $tag ($(git rev-parse --short HEAD))"

# 이전 태그 이후에 머지된 PR 제목으로 릴리즈 노트를 만든다.
args=("$tag" --repo "$GITHUB_REPOSITORY" --verify-tag --generate-notes --title "$tag"
  --notes "배포일: $(TZ=Asia/Seoul date +%Y-%m-%d)")
[ -z "$latest" ] || args+=(--notes-start-tag "$latest")
# 여기서 실패해도 배포는 이미 끝났으므로, 다시 배포하지 않고 릴리즈만 만들도록 안내한다.
gh release create "${args[@]}" \
  || fail "배포는 됐지만 릴리즈를 만들지 못했습니다. Releases에서 $tag 태그로 직접 만들어 주세요."
