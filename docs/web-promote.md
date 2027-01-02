# 웹 운영 배포

Actions에서 버튼을 눌러 `dev`를 운영 환경에 배포합니다.
`dev`의 최신 커밋을 `main`에 그대로 반영하며, Vercel은 `main`이 바뀌면 자동으로 배포합니다.

## 배포 방법

1. `dev`의 미리보기 배포에서 화면이 정상인지 확인합니다.
2. **Actions → 웹 운영 배포 → Run workflow**를 누릅니다. 브랜치는 `dev`로 둡니다.
3. 버전 단위를 고르고 실행합니다.

| 단위    | 언제                    | 예시          |
| ------- | ----------------------- | ------------- |
| `minor` | 기능 추가               | 0.1.0 → 0.2.0 |
| `patch` | 버그 수정               | 0.1.0 → 0.1.1 |
| `major` | 정식 출시처럼 큰 변경   | 0.2.0 → 1.0.0 |
| 직접    | 원하는 버전이 있을 때만 | `1.0.0` 입력  |

실행이 끝나면 `web-v0.1.0` 같은 태그와, 머지된 PR 목록이 담긴 GitHub Release가 생깁니다.
첫 배포는 `minor`로 실행하면 `web-v0.1.0`이 됩니다.

- 워크플로 성공은 `main`에 반영됐다는 뜻입니다. 실제 배포가 끝났는지는 Vercel에서 확인합니다.
- `dev`에 머지된 내용이 모두 배포됩니다. 일부만 골라 배포할 수는 없습니다.
- `dev`에 들어온 코드는 이미 2명이 승인했으므로 배포할 때 다시 승인받지 않습니다.

## 문제가 생겼을 때

- **배포한 화면에 문제가 있으면** Vercel에서 이전 배포로 되돌린(Instant Rollback) 뒤, `dev`에서 고쳐 `patch`로 다시 배포합니다. 되돌린 동안에는 새 배포가 운영 주소에 자동으로 연결되지 않으므로, 다시 배포한 뒤 Vercel에서 그 배포를 직접 운영으로 승격합니다.
- **`main에만 있는 커밋이 있어` 오류**가 나면 `main`을 `dev`에 합치는 PR을 먼저 머지합니다. `main`에 직접 PR을 머지하면 이 오류가 생기므로, 급한 수정도 `dev`를 거칩니다.
- **푸시가 거부되면** 아무것도 반영되지 않습니다. 아래 브랜치 규칙의 예외 설정을 확인합니다.

## 초기 설정

`main`은 PR로만 바꿀 수 있습니다. 배포 워크플로만 예외로 두기 위해 전용 GitHub App을 사용합니다.
조직과 저장소 관리자가 한 번만 설정합니다.

### 1. GitHub App 만들기

1. 조직의 **Settings → Developer settings → GitHub Apps → New GitHub App**을 누릅니다.
2. 이름을 정하고 Homepage URL에는 저장소 주소를 넣습니다. **Webhook의 Active는 끕니다.**
3. **Repository permissions → Contents**만 `Read and write`로 바꿉니다.
4. **Only on this account**를 선택해 만듭니다.
5. Client ID를 복사하고, **Generate a private key**를 눌러 `.pem` 파일을 받습니다.
6. **Install App**에서 이 저장소에만 설치합니다.

### 2. Environment 등록

저장소의 **Settings → Environments**에서 `web-promote`를 만듭니다.

1. **Deployment branches and tags**를 `Selected branches and tags`로 바꾸고 `dev`만 추가합니다. 다른 브랜치의 워크플로가 키를 읽지 못하게 하는 설정이므로 꼭 필요합니다.
2. 아래 값을 이 Environment에 등록합니다. 저장소 전체 Secrets에는 넣지 않습니다.

| 종류     | 이름                      | 값                    |
| -------- | ------------------------- | --------------------- |
| Variable | `PROMOTE_APP_CLIENT_ID`   | App의 Client ID       |
| Secret   | `PROMOTE_APP_PRIVATE_KEY` | `.pem` 파일 내용 전체 |

등록한 뒤 내려받은 `.pem` 파일은 지웁니다.

### 3. 브랜치 규칙 나누기

저장소의 **Settings → Rules → Rulesets**에서 `main`과 `dev`의 규칙을 나눕니다. 함께 두면 App이 `dev`에도 직접 푸시할 수 있게 됩니다.

1. `main`에만 적용하는 규칙을 기존과 같은 내용으로 새로 만들고, **Bypass list**에 배포용 App을 `Always allow`로 추가합니다.
2. 새 규칙이 켜진 것을 확인한 뒤 기존 규칙의 대상에서 `main`을 뺍니다.
