# 디자인 시스템 기반

Tailwind CSS v4를 사용하며, 디자인 토큰은 [`src/shared/styles`](../src/shared/styles)에서 종류별로 관리합니다.
v4에서는 `tailwind.config` 파일을 따로 두지 않습니다.

| 파일             | 내용                         |
| ---------------- | ---------------------------- |
| `colors.css`     | 색상 팔레트, 색상 토큰       |
| `typography.css` | 글꼴, 타이포그래피(`typo-*`) |
| `tokens.css`     | 모서리, 그림자               |

[`src/app/globals.css`](../src/app/globals.css)는 위 파일을 불러오고 전역 스타일만 관리합니다.

> 피그마 [파운데이션](https://www.figma.com/design/fzyDrOjdnFC4kGUb6HXIDq/?node-id=1297-2505)의 이름과 값을 그대로 사용합니다.

## 토큰

| 종류         | 형식                    | 사용 예시                           |
| ------------ | ----------------------- | ----------------------------------- |
| 색상 토큰    | `쓰임-이름`             | `bg-bg-card`, `text-text-secondary` |
| 색상 팔레트  | `색상명-단계`           | `bg-blue-600`, `text-gray-800`      |
| 타이포그래피 | `typo-이름`             | `typo-title-1`, `typo-body`         |
| 모서리       | `rounded-이름`          | `rounded-md`, `rounded-full`        |
| 그림자       | `shadow-elevation-이름` | `shadow-elevation-card`             |

- `typo-*`에는 글자 크기, 굵기, 줄 간격이 함께 들어 있습니다.
- Tailwind 기본 색상, 글자 크기, 모서리, 그림자는 비워 두었습니다. `text-sm`, `shadow-md`처럼 토큰에 없는 값은 적용되지 않습니다.

### 색상

화면을 만들 때는 **색상 토큰을 먼저** 사용하고, 맞는 토큰이 없을 때만 팔레트를 사용합니다.

피그마 이름에서 `color/`를 빼고 `/`를 `-`로 바꾼 뒤, 앞에 `bg-`, `text-`, `border-`를 붙입니다.

| 피그마                          | 클래스                              |
| ------------------------------- | ----------------------------------- |
| `color/bg/card`                 | `bg-bg-card`                        |
| `color/text/secondary`          | `text-text-secondary`               |
| `color/border/default`          | `border-border-default`             |
| `color/status/wrong-text`       | `text-status-wrong-text`            |
| `color/button/green/bg-hover`   | `hover:bg-button-green-bg-hover`    |
| `color/button/green/bg-pressed` | `active:bg-button-green-bg-pressed` |
| `blue/600`                      | `bg-blue-600`                       |

| 토큰                                               | 쓰임                           |
| -------------------------------------------------- | ------------------------------ |
| `bg-*`                                             | 페이지, 카드 등의 배경         |
| `text-*`                                           | 글자                           |
| `border-*`                                         | 선, 선택·포커스·에러 테두리    |
| `icon-*`                                           | 아이콘                         |
| `action-primary`                                   | 강조                           |
| `selected-*`                                       | 선택한 항목                    |
| `answering-*`                                      | 문제 풀이 중 응답한 항목       |
| `status-correct`, `status-wrong`, `status-skipped` | 채점 결과 (정답, 오답, 미풀이) |
| `status-error-text`                                | 에러 문구                      |
| `progress-*`                                       | 진행 막대                      |
| `overlay-dim`                                      | 팝업 뒤 배경                   |
| `button-*`                                         | 버튼 종류와 상태별 색상        |

### 타이포그래피

| 클래스                | 크기 / 줄 간격 | 굵기     | 쓰임                            |
| --------------------- | -------------- | -------- | ------------------------------- |
| `typo-score`          | 48 / 52        | Bold     | 점수                            |
| `typo-display`        | 40 / 52        | Bold     | 홈 메인 카피                    |
| `typo-display-2`      | 40 / 52        | SemiBold | 홈 메인 카피                    |
| `typo-title-1`        | 30 / 52        | SemiBold | 화면 제목                       |
| `typo-title-2`        | 22 / 30        | Bold     | 섹션·카드 제목                  |
| `typo-title-3`        | 18 / 26        | Bold     | 작은 제목, 문항 번호            |
| `typo-body`           | 16 / 26        | Regular  | 본문, 문제 지문, 해설           |
| `typo-body-strong`    | 16 / 26        | Bold     | 강조 본문, 버튼                 |
| `typo-body-2`         | 18 / 26        | Regular  | 문제 선택지                     |
| `typo-input-text`     | 22 / 30        | Medium   | 검색창 안내 문구                |
| `typo-label`          | 15 / 22        | Medium   | 탭, 입력 라벨, 표 머리글        |
| `typo-caption`        | 14 / 20        | Regular  | 보조 설명, 안내 문구            |
| `typo-caption-medium` | 14 / 20        | Medium   | 문항 번호 칸, 내가 고른 답 표시 |
| `typo-micro`          | 12 / 16        | Medium   | 동그라미 안 번호                |
| `typo-table-number`   | 13 / 26        | Regular  | 표 안의 답 번호                 |

### 모서리

| 클래스         | 값            |
| -------------- | ------------- |
| `rounded-sm`   | 4px           |
| `rounded-md`   | 8px           |
| `rounded-lg`   | 12px          |
| `rounded-full` | 완전히 둥글게 |

### 그림자

| 클래스                      | 피그마            |
| --------------------------- | ----------------- |
| `shadow-elevation-card`     | `shadow/card`     |
| `shadow-elevation-floating` | `shadow/floating` |

### 간격과 레이아웃

간격은 Tailwind 기본 단위를 사용합니다. 피그마의 px 값을 4로 나눈 숫자입니다. (`space/24` → `gap-6`)

| 간격 | 클래스 예시 | 쓰임                                      |
| ---- | ----------- | ----------------------------------------- |
| 64px | `py-16`     | 헤더 아래, 화면 맨 아래                   |
| 48px | `gap-12`    | 큰 묶음 사이                              |
| 24px | `gap-6`     | 카드 사이, 카드 안쪽, 나란한 큰 버튼 사이 |
| 16px | `gap-4`     | 묶음 제목과 내용 사이                     |
| 12px | `gap-3`     | 선택지, 칩, 작은 버튼 사이                |
| 8px  | `gap-2`     | 번호 칸 사이                              |

- 화면 폭은 1440px, 내용 폭은 1020px(`max-w-255`)이며 내용은 가운데에 둡니다.
- 헤더 높이는 82px(`h-20.5`)입니다.
- 모서리는 카드에 `rounded-lg`, 버튼에 `rounded-md`를 사용합니다.

## 사용 규칙

- `bg-[#0070d6]` 같은 임의 값 대신 토큰을 사용합니다.
- 글자 크기는 `typo-*`로, 글자색은 `text-*`로 지정합니다.
- 라이트 모드만 지원하므로 `dark:`는 사용하지 않습니다.
- 글꼴은 Pretendard가 기본으로 적용되므로 따로 지정하지 않습니다.

## 클래스 합치기

조건부 클래스나 외부에서 받은 `className`은 `cn`으로 합칩니다. 겹치는 클래스는 뒤에 온 것이 적용됩니다.

```tsx
import { cn } from "@/shared/utils/cn";

<div className={cn("rounded-lg p-4", isActive && "bg-bg-muted", className)} />;
```

## 토큰 추가하기

- 색상: `colors.css`의 `@theme`
- 모서리, 그림자: `tokens.css`의 `@theme`
- 타이포그래피: `typography.css`의 `@utility typo-이름`

위 형식을 지키면 `cn.ts`는 수정하지 않아도 됩니다.
