# 디자인 시스템 기반

Tailwind CSS v4를 사용하며, 디자인 토큰은 [`src/app/globals.css`](../src/app/globals.css)에서 관리합니다.
v4에서는 `tailwind.config` 파일을 따로 두지 않습니다.

> 색상은 피그마 팔레트를 반영했습니다. 타이포그래피, 모서리, 그림자는 아직 임시 값입니다.

## 토큰

| 종류         | 형식                    | 사용 예시                                  |
| ------------ | ----------------------- | ------------------------------------------ |
| 색상         | `색상명-단계`           | `bg-blue-600`, `text-gray-800`             |
| 타이포그래피 | `typo-이름`             | `typo-title`, `typo-body`                  |
| 모서리       | `rounded-이름`          | `rounded-control`, `rounded-card`          |
| 그림자       | `shadow-elevation-단계` | `shadow-elevation-1`, `shadow-elevation-2` |

- 색상은 `white`, `gray`, `blue`, `pink`, `green`이 있으며 피그마 팔레트와 1:1로 맞춥니다. 피그마의 `blue/600`은 `blue-600`입니다.
- 피그마의 빨강은 디자인팀 요청에 따라 등록하지 않았습니다.
- Tailwind 기본 색상은 비워 두었으므로 `globals.css`에 없는 색상은 적용되지 않습니다.
- `typo-*`에는 글자 크기, 굵기, 줄 간격이 함께 들어 있습니다.
- 간격은 Tailwind 기본 단위(`p-4`, `gap-2`)를 사용합니다.

## 사용 규칙

- `bg-[#0070d6]` 같은 임의 값 대신 토큰을 사용합니다.
- 글자 크기는 `text-sm` 대신 `typo-*`를 사용합니다. `text-*`는 글자색에 사용합니다.
- 라이트 모드만 지원하므로 `dark:`는 사용하지 않습니다.
- 글꼴은 Pretendard가 기본으로 적용되므로 따로 지정하지 않습니다.

## 클래스 합치기

조건부 클래스나 외부에서 받은 `className`은 `cn`으로 합칩니다. 겹치는 클래스는 뒤에 온 것이 적용됩니다.

```tsx
import { cn } from "@/shared/utils/cn";

<div
  className={cn("rounded-card p-4", isActive && "bg-gray-100", className)}
/>;
```

## 토큰 추가하기

색상, 모서리, 그림자는 `globals.css`의 `@theme`에, 타이포그래피는 `@utility typo-이름`으로 추가합니다.
위 형식을 지키면 `cn.ts`는 수정하지 않아도 됩니다.
