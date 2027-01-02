import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/shared/utils/cn";

type ButtonVariant = "green" | "black" | "grey" | "white" | "outline";
type ButtonSize = 56 | 52 | 48 | 40;

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  /** 버튼 높이(px) */
  size?: ButtonSize;
  /** 글자 오른쪽에 표시하는 20px 아이콘. 색상은 currentColor로 글자색을 따라간다. */
  icon?: ReactNode;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  green:
    "bg-button-green-bg text-button-green-text shadow-elevation-card hover:bg-button-green-bg-hover hover:shadow-none active:bg-button-green-bg-pressed active:shadow-none",
  black:
    "bg-button-black-bg text-button-black-text shadow-elevation-card hover:bg-button-black-bg-hover hover:shadow-none active:bg-button-black-bg-pressed active:shadow-none",
  grey: "bg-button-grey-bg text-button-grey-text hover:bg-button-grey-bg-hover active:bg-button-grey-bg-pressed",
  white:
    "border-button-white-border bg-button-white-bg text-button-white-text hover:border-button-white-border-hover hover:bg-button-white-bg-hover active:border-button-white-border-pressed active:bg-button-white-bg-pressed",
  outline:
    "border-button-outline-border bg-button-outline-bg text-button-outline-text hover:bg-button-outline-bg-hover active:border-button-outline-border-pressed active:bg-button-outline-bg-pressed active:text-button-outline-text-pressed",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  56: "h-14 px-6",
  52: "h-13 px-6",
  48: "h-12 px-6",
  40: "h-10 px-4",
};

export function Button({
  variant = "green",
  size = 56,
  icon,
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent typo-body-strong whitespace-nowrap",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
        VARIANT_STYLES[variant],
        "disabled:cursor-not-allowed disabled:border-transparent disabled:bg-button-disabled-bg disabled:text-button-disabled-text disabled:shadow-none",
        SIZE_STYLES[size],
        className,
      )}
      {...props}
    >
      {children}
      {icon && (
        <span
          aria-hidden
          className="inline-flex size-5 shrink-0 items-center justify-center"
        >
          {icon}
        </span>
      )}
    </button>
  );
}
