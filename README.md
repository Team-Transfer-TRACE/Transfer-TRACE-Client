# 편입 TRACE 웹 클라이언트

편입 수험생의 기출 풀이와 학습 기록을 돕는 웹 서비스입니다. 🌰

## 로컬 실행

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

브라우저에서 `http://localhost:3000`을 열면 됩니다.

## 폴더 구조

```text
src/
├── app/       # 페이지와 레이아웃
├── features/  # 기능별 코드
└── shared/    # 여러 기능에서 함께 쓰는 코드
```

폴더는 `kebab-case`, 컴포넌트 파일은 `PascalCase.tsx`,
훅과 유틸 파일은 `camelCase.ts`를 사용합니다.
