import { cn } from "@/shared/utils/cn";

type ProgressBarSize = 16 | 8;

interface ProgressBarProps {
  /** 스크린 리더가 읽는 이름 (예: 논리 득점률) */
  label: string;
  value: number;
  max?: number;
  /** 막대 높이(px) */
  size?: ProgressBarSize;
  className?: string;
}

const TRACK_SIZE_STYLES: Record<ProgressBarSize, string> = {
  16: "h-4",
  8: "h-2",
};

export function ProgressBar({
  label,
  value,
  max = 100,
  size = 16,
  className,
}: ProgressBarProps) {
  const currentValue = Math.min(Math.max(value, 0), max);
  const percent = max > 0 ? (currentValue / max) * 100 : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={currentValue}
      className={cn(
        "w-full overflow-hidden rounded-full bg-progress-track",
        TRACK_SIZE_STYLES[size],
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full bg-progress-fill",
          size === 16 && "shadow-elevation-card",
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
