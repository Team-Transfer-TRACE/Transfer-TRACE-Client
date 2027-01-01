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
`onClick` 같은 이벤트에 `fn()`을 넘기면 클릭했을 때 Actions 탭에 기록됩니다.

```tsx
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { Button } from "@/shared/components/button/Button";

const meta = {
  title: "Components/Button",
  component: Button,
  args: { children: "문제 풀기", disabled: false, onClick: fn() },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Disabled: Story = {
  args: { disabled: true },
};
```

## 스토리 분류

`title`은 `분류/이름`으로 적습니다. 폴더 구조와 관계없이 Storybook 왼쪽 메뉴에서 분류별로 묶여 보입니다.

| 분류         | 내용             | 예시                |
| ------------ | ---------------- | ------------------- |
| `Components` | 공통 컴포넌트    | `Components/Button` |
| `Tokens`     | 색상, 글자 크기  | `Tokens/Colors`     |
| `Icons`      | 아이콘           | `Icons/Icon`        |
| `Guides`     | 사용 방법과 규칙 | `Guides/Button`     |

## PR에서 확인

푸시하면 [Chromatic](https://www.chromatic.com)에 Storybook이 자동으로 올라갑니다. 브랜치를 내려받지 않아도 PR 댓글의 링크로 볼 수 있습니다.

- CI의 `웹 검증`에서 `pnpm build-storybook`으로 Storybook이 정상적으로 빌드되는지 확인합니다.
- 바뀐 화면은 Chromatic에서 확인합니다.
- 올라간 Storybook은 링크가 있으면 누구나 볼 수 있으니 공개하면 안 되는 내용은 스토리에 넣지 않습니다.
