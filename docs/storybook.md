# 공통 컴포넌트와 Storybook

여러 기능에서 함께 쓰는 컴포넌트는 `src/shared/components`에 두고 Storybook에서 확인합니다.

## 실행

```bash
pnpm storybook
```

브라우저에서 `http://localhost:6006`을 열면 됩니다. `pnpm dev`를 켜지 않아도 실행됩니다. 빌드는 `pnpm build-storybook`으로 확인합니다.

## 폴더 구조

컴포넌트마다 폴더를 만들고 스토리 파일을 함께 둡니다.

```text
src/shared/components/
└── button/
    ├── Button.tsx
    └── Button.stories.tsx
```

`QueryProvider.tsx`처럼 화면에 보이지 않는 컴포넌트는 스토리가 필요 없으므로 폴더를 만들지 않습니다.
한 기능에서만 쓰는 컴포넌트는 `src/features/기능이름`에 둡니다.

## 스토리 작성

컴포넌트의 상태마다 스토리를 하나씩 만듭니다. `args`에는 컴포넌트에 넘길 props를 적습니다.

```tsx
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Button } from "@/shared/components/button/Button";

const meta = {
  component: Button,
  args: { children: "문제 풀기" },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Disabled: Story = {
  args: { disabled: true },
};
```
