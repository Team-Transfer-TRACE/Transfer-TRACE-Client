# 편입 TRACE 웹 클라이언트

편입 수험생의 기출 풀이와 학습 기록을 돕는 웹 서비스입니다. 🌰

## 로컬 실행

처음 세팅할 때만 환경변수 파일을 만듭니다. 이미 `.env.local`이 있다면 복사하지 말고, `.env.example`에서 빠진 값만 추가해 주세요.

```bash
cp .env.example .env.local
```

그다음 아래 명령어를 실행합니다.

```bash
pnpm install
pnpm dev
```

브라우저에서 `http://localhost:3000`을 열면 됩니다.

공통 컴포넌트는 Storybook에서 확인합니다. 작성 방법은 [`docs/storybook.md`](docs/storybook.md)에 있습니다.

```bash
pnpm storybook
```

## 폴더 구조

```text
src/
├── app/       # 페이지와 레이아웃
├── features/  # 기능별 코드
└── shared/    # 여러 기능에서 함께 쓰는 코드
```

폴더는 `kebab-case`, 컴포넌트 파일은 `PascalCase.tsx`,
훅과 유틸 파일은 `camelCase.ts`를 사용합니다.
