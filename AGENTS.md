# 편입 TRACE 웹 클라이언트 작업 가이드

코딩 에이전트와 팀원이 함께 보는 문서입니다. 편입 수험생의 기출 풀이와 학습 기록을 돕는 웹 서비스를 만듭니다.

## 꼭 지킬 것

- 작업할 이슈를 먼저 정하고, 최신 `dev`에서 브랜치를 만들어 작업합니다. 같은 내용의 이슈가 있으면 새로 만들지 않고 그 이슈를 사용합니다.
- `dev`와 `main`에 직접 푸시하지 않습니다. 모든 변경은 PR로 올립니다. `main` 반영은 배포 워크플로로만 합니다.
- 이슈에 적힌 범위만 작업합니다. 관련 없는 리팩터링이나 파일 정리는 별도 이슈로 나눕니다.
- 아래 기술스택에 없는 라이브러리는 팀과 상의한 뒤 추가합니다.
- 토큰, 비밀번호, `.env` 파일을 커밋하거나 이슈·PR에 적지 않습니다.
- 에이전트는 사용자가 요청할 때만 이슈 생성, 커밋, 푸시, PR 생성을 합니다. PR은 머지하지 않습니다.
- 커밋, 이슈, PR에 AI 도구 사용 표시를 남기지 않습니다. (`Generated with Claude Code`, `Co-Authored-By: Claude` 등)

## 기술스택

| 영역          | 사용                                                   |
| ------------- | ------------------------------------------------------ |
| 프레임워크    | Next.js 16 (App Router), React 19, TypeScript          |
| 패키지 매니저 | pnpm (`package.json`의 `packageManager` 버전)          |
| 스타일        | Tailwind CSS v4                                        |
| UI 컴포넌트   | 직접 제작 (shadcn/ui, Radix UI 등은 사용하지 않음)     |
| 아이콘        | SVG 직접 제작 (Lucide, React Icons 등은 사용하지 않음) |
| 서버 데이터   | TanStack Query                                         |
| 전역 상태     | Zustand (모달, 필터 같은 화면 상태만)                  |
| HTTP 요청     | ky                                                     |
| 검증          | Zod (React Hook Form은 사용하지 않음)                  |
| API 코드 생성 | Orval                                                  |
| 컴포넌트 문서 | Storybook                                              |
| 에러 모니터링 | Sentry                                                 |
| 린트·포맷     | ESLint, Prettier                                       |
| 테스트        | Playwright E2E                                         |
| 배포          | Vercel                                                 |

표에 있어도 아직 설치되지 않은 것이 있습니다. `package.json`을 먼저 확인하고, 없으면 해당 도구를 도입하는 이슈가 있는지 봅니다.

## 폴더 구조

```text
src/
├── app/       # 페이지와 레이아웃
├── features/  # 기능별 코드 (예: features/login)
└── shared/    # 여러 기능에서 함께 쓰는 코드
    ├── api/  assets/  components/  constants/
    └── hooks/  styles/  types/  utils/
```

- 한 기능에서만 쓰는 코드는 `features/기능이름`에 두고, 여러 기능에서 쓰게 되면 `shared`로 옮깁니다.
- 공통 컴포넌트는 `shared/components/button/`처럼 폴더를 만들고 스토리 파일과 함께 둡니다. 자세한 방법은 [`docs/storybook.md`](docs/storybook.md)를 봅니다.
- `src` 안의 파일은 `@/`로 불러옵니다. (예: `@/shared/utils/formatDate`)

## 코드 컨벤션

| 대상                      | 규칙                      | 예시                                 |
| ------------------------- | ------------------------- | ------------------------------------ |
| 폴더                      | `kebab-case`              | `wish-card/`                         |
| 컴포넌트 파일             | `PascalCase.tsx`          | `WishCard.tsx`                       |
| 훅·유틸 파일              | `camelCase.ts`            | `useAuth.ts`                         |
| 컴포넌트                  | `function` + named export | `export function WishCard() {}`      |
| 훅                        | `function` + named export | `export function useAuth() {}`       |
| 유틸 함수                 | 화살표 함수               | `const formatDate = () => {}`        |
| 객체·Props 타입           | `interface`               | `interface WishCardProps {}`         |
| 유니온·튜플 등 그 외 타입 | `type`                    | `type Status = "correct" \| "wrong"` |
| 타입 이름                 | 끝에 `T`를 붙이지 않음    | `User`                               |
| 받는 이벤트 props         | `on-`                     | `onClick`                            |
| 내부 이벤트 함수          | `handle-`, 화살표 함수    | `handleClick`                        |
| API 함수                  | HTTP 메서드로 시작        | `getUser`, `postWish`                |

`page.tsx`, `layout.tsx`처럼 Next.js가 정한 파일은 이름을 그대로 쓰고, 컴포넌트를 default export로 내보냅니다. Next.js가 요구하는 방식이기 때문입니다.

```tsx
interface WishCardProps {
  title: string;
  onSelect: () => void;
}

export function WishCard({ title, onSelect }: WishCardProps) {
  const handleClick = () => {
    onSelect();
  };

  return <button onClick={handleClick}>{title}</button>;
}
```

### 스타일

- 라이트 모드만 지원합니다. `dark:`는 사용하지 않습니다.
- 색상과 글자 크기는 임의 값 대신 디자인 토큰을 사용합니다. 토큰은 `src/shared/styles`에서 관리합니다.
- 클래스를 상수로 분리할 때는 문자열을 `cn()`으로 감쌉니다. 그래야 클래스 정렬과 린트가 적용됩니다. (예: `primary: cn("bg-blue-600 text-white")`)

### 데이터와 에러

- 서버에서 받은 데이터는 TanStack Query로 관리하고 Zustand에 복사하지 않습니다.
- API 응답은 백엔드 형식을 그대로 사용합니다.
- 사용자에게 보여 줄 에러 문구는 서버의 에러 코드에 맞춰 프론트에서 관리합니다. 서버 메시지를 화면에 그대로 띄우지 않습니다.
- ErrorBoundary와 Suspense는 필요한 페이지에만 적용합니다.
- API가 준비되지 않았다면 목 데이터 파일을 사용합니다.

## 협업 규칙

### 작업 순서

1. 기존 이슈가 있는지 확인하고, 없을 때만 템플릿에 맞춰 이슈를 만듭니다. 제목은 `[Feat]`, `[Fix]`, `[Refactor]`, `[Chore]` 중 하나로 시작합니다.
2. 최신 `dev`에서 브랜치를 만듭니다.
3. 작업하고 아래 검사를 실행합니다.
4. `dev`로 PR을 올리고 2명의 승인을 받아 머지합니다.

| 대상    | 형식                          | 예시                            |
| ------- | ----------------------------- | ------------------------------- |
| 브랜치  | `타입/이슈번호-설명`          | `feat/1-login-page`             |
| 커밋    | `타입: 한글 설명 (#이슈번호)` | `feat: 로그인 페이지 구현 (#1)` |
| PR 제목 | `[타입] 설명`                 | `[Feat] 로그인 페이지 구현`     |

- `main`은 배포용, `dev`는 개발용 브랜치입니다.
- 운영 배포는 Actions의 `웹 운영 배포`로 합니다. 방법은 [`docs/web-promote.md`](docs/web-promote.md)를 봅니다. 에이전트는 이 워크플로를 실행하지 않습니다.
- PR은 Merge commit으로 머지합니다.

### PR과 리뷰

- PR 템플릿의 제목과 순서를 유지하고, 본문에 `Closes #이슈번호`를 적습니다.
- UI가 바뀌면 스크린샷을 첨부합니다.
- 테스트 체크리스트에는 실제로 확인한 항목만 체크합니다.
- 리뷰 의견에는 중요도를 `P1`~`P5`로 표시합니다. `P1`은 꼭 반영하고, `P5`는 반영하지 않아도 됩니다.

## 실행과 검사

```bash
pnpm install
pnpm dev
```

PR을 올리기 전에 린트, 포맷, 타입, 빌드를 확인합니다.

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm build
```

`package.json`에 없는 명령은 건너뛰고, 실행하지 못한 검사는 PR에 적습니다.

## 문서 관리

규칙이나 기술스택이 바뀌면 같은 PR에서 이 문서도 수정합니다.
아래 `BEGIN:nextjs`와 `END:nextjs` 사이는 Next.js가 자동으로 관리하므로 직접 수정하지 않습니다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
