# 디자인 시스템 기반

Tailwind CSS v4를 사용하며, 디자인 토큰은 [`src/app/globals.css`](../src/app/globals.css)의 `@theme`에서 관리합니다.
v4에서는 `tailwind.config` 파일을 따로 두지 않습니다.

> 현재 토큰 값은 피그마 확정 전 임시 값입니다. 확정되면 이름은 유지하고 값만 바꿉니다.

## 토큰

| 종류   | 토큰                                  | 사용 예시                         |
| ------ | ------------------------------------- | --------------------------------- |
| 배경   | `background`, `surface`               | `bg-background`, `bg-surface`     |
| 글자색 | `foreground`, `muted`                 | `text-foreground`, `text-muted`   |
| 테두리 | `border`                              | `border border-border`            |
| 강조   | `primary`, `on-primary`               | `bg-primary text-on-primary`      |
| 오류   | `danger`                              | `text-danger`, `border-danger`    |
| 글자   | `title`, `heading`, `body`, `caption` | `text-title`, `text-body`         |
| 모서리 | `control`, `card`                     | `rounded-control`, `rounded-card` |
| 그림자 | `card`, `overlay`                     | `shadow-card`, `shadow-overlay`   |

`text-title` 같은 글자 토큰에는 크기, 줄 간격, 굵기가 함께 들어 있습니다.
간격은 Tailwind 기본 단위(`p-4`, `gap-2`)를 사용합니다.

## 사용 규칙

- 색상은 `bg-[#171717]`이나 `text-gray-500` 대신 토큰으로 작성합니다.
- 토큰 이름은 색상 값이 아니라 쓰임새로 짓습니다. (`blue-500`보다 `primary`)
- 라이트 모드만 지원하므로 `dark:`는 사용하지 않습니다.
- 글꼴은 Pretendard가 기본으로 적용되므로 따로 지정하지 않습니다.

## 클래스 합치기

조건부 클래스나 외부에서 받은 `className`은 `cn`으로 합칩니다. 겹치는 클래스는 뒤에 온 것이 적용됩니다.

```tsx
import { cn } from "@/shared/utils/cn";

<div className={cn("rounded-card p-4", isActive && "bg-surface", className)} />;
```

## 토큰 추가하기

1. `globals.css`의 `@theme`에 토큰을 추가합니다.
2. 글자, 모서리, 그림자 토큰이면 [`src/shared/utils/cn.ts`](../src/shared/utils/cn.ts)에도 이름을 등록합니다. 등록하지 않으면 `cn`이 클래스를 잘못 합칠 수 있습니다.
3. 위 표를 갱신합니다.
