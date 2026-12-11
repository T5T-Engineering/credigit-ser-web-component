import type { ComponentProps, ReactNode } from "react";

import { cx } from "../../utils/cx";
import { chartToneColor, clamp, trackColor, type ChartTone } from "./chart-utils";

/** Props for {@link ProgressBar}. */
export type ProgressBarProps = Omit<ComponentProps<"div">, "children"> & {
  /** Progress from 0 to 1 (clamped). Ignored when `indeterminate`. Default 0. */
  value?: number;
  /** Work of unknown length (e.g. an upload being virus-scanned): a sliding segment, no value announced. */
  indeterminate?: boolean;
  tone?: ChartTone;
  /** Visible label; also the accessible name. */
  label?: ReactNode;
  /** Accessible name when no visible label is given. Default "Progress". */
  ariaLabel?: string;
  showValue?: boolean;
  size?: "small" | "medium";
};

/** Linear progress / utilisation bar (e.g. limit utilisation, task completion), or an indeterminate busy bar. */
export function ProgressBar({
  value = 0,
  indeterminate = false,
  tone = "accent",
  label,
  ariaLabel = "Progress",
  showValue = false,
  size = "medium",
  className,
  ...props
}: ProgressBarProps) {
  const v = clamp(value, 0, 1);
  const pct = Math.round(v * 100);
  const withValue = showValue && !indeterminate;
  const hasHeader = label !== undefined || withValue;
  return (
    <div className={cx("w-full", className)} aria-busy={indeterminate || undefined} {...props}>
      {hasHeader && (
        <div className="mb-2 flex items-baseline justify-between gap-3">
          {label !== undefined && <span className="text-sm font-medium text-fg">{label}</span>}
          {withValue && <span className="ml-auto font-mono text-sm font-medium text-fg tabular-nums">{pct}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : pct}
        aria-label={typeof label === "string" ? label : ariaLabel}
        className={cx("w-full overflow-hidden rounded-full", size === "small" ? "h-2" : "h-3")}
        style={{ backgroundColor: trackColor }}
      >
        {indeterminate ? (
          <div data-indeterminate="" className="animate-progress-indeterminate h-full rounded-full" style={{ width: "40%", backgroundColor: chartToneColor[tone] }} />
        ) : (
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-bolt"
            style={{ width: `${pct}%`, minWidth: pct > 0 ? (size === "small" ? "0.5rem" : "0.75rem") : undefined, backgroundColor: chartToneColor[tone] }}
          />
        )}
      </div>
    </div>
  );
}
