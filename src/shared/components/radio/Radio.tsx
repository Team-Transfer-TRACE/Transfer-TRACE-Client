import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/shared/utils/cn";

interface RadioProps extends Omit<ComponentProps<"input">, "type"> {
  children: ReactNode;
  /** 글자 오른쪽에 표시하는 배지 문구 (예: 추천) */
  badge?: string;
}

/** 같은 그룹의 Radio에는 같은 name을 지정한다. className은 바깥 label에 적용된다. */
export function Radio({ children, badge, className, ...props }: RadioProps) {
  return (
    <label
      className={cn(
        "inline-flex h-11 cursor-pointer items-center gap-2 whitespace-nowrap",
        className,
      )}
    >
      <input
        type="radio"
        className="peer grid size-4.5 shrink-0 cursor-pointer appearance-none place-content-center rounded-full border-2 border-gray-600 bg-gray-50 before:size-2 before:rounded-full checked:border-selected-border checked:before:bg-selected-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        {...props}
      />
      <span className="typo-body text-text-primary peer-checked:typo-body-strong">
        {children}
      </span>
      {badge && (
        <span className="inline-flex h-5.75 items-center rounded-sm bg-selected-bg px-1.5 typo-caption text-selected-text">
          {badge}
        </span>
      )}
    </label>
  );
}
