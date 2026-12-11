import type { ComponentProps, ElementType, MouseEventHandler, ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { cx } from "../../utils/cx";
import { eyebrowText, iconTileClass, toneStrongText, toneTile, type BlockTone } from "./block-utils";

/** Props for `StatCard`. */
export type StatCardProps = Omit<ComponentProps<"div">, "onClick"> & {
  /** KPI name. */
  label: ReactNode;
  /** Pre-formatted figure, e.g. "₦4.2bn" or "3.8%". Rendered with tabular figures. */
  value: ReactNode;
  /** Change versus comparison period, e.g. "+12.4%". */
  delta?: string;
  /** Direction of change. Inferred from the delta's sign when omitted. */
  deltaDirection?: "up" | "down" | "flat";
  /** Whether the change is good or bad (e.g. NPL up = negative). Inferred from direction when omitted. */
  deltaIntent?: "positive" | "negative" | "neutral";
  /** Context for the delta / value, e.g. "vs last quarter". */
  hint?: ReactNode;
  /** Icon in the tone tile. */
  icon?: ReactNode;
  /** Icon tile colour. Default `"brand"`. */
  tone?: BlockTone;
  /** Extra content under the figure (sparkline, progress bar). */
  children?: ReactNode;
  /** Makes the whole card a link (e.g. to the list behind the figure). */
  href?: string;
  /** Router link component used with `href`. Default `<a>`. */
  linkComponent?: ElementType;
  /** Makes the whole card a button (e.g. to open a drill-down). Ignored when `href` is set. */
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /**
   * `"bold"` (default): the figure tile (a quiet ink tint with a hairline border and ink figures), also inside a
   * `Card`. `"plain"`: the content-card tile.
   */
  variant?: "bold" | "plain";
};

function inferDirection(delta: string): "up" | "down" | "flat" {
  const trimmed = delta.trim();
  if (/^[-−–]/.test(trimmed)) return "down";
  if (/^\+/.test(trimmed)) return "up";
  if (/^0([.,]0+)?\s*%?$/.test(trimmed)) return "flat";
  return "up";
}

const intentPill = {
  positive: cx("bg-success-soft", toneStrongText.success),
  negative: cx("bg-danger-soft", toneStrongText.danger),
  neutral: "bg-neutral-100 text-neutral-700",
} as const;

const directionLabel = { up: "Increase", down: "Decrease", flat: "No change" } as const;

// Bold KPI tile: the figure-tile surface everywhere, flat when nested in a Card (data-cg-card).
// Class names stay literal so the Tailwind scanner of consuming apps finds them.
const bold = {
  root: "figure-tile shadow-sm in-[[data-cg-card]]:shadow-none",
  muted: "text-fg-muted",
  neutralIcon: "bg-fg/10 text-fg",
} as const;
const plain = { root: "tile text-fg shadow-sm", muted: "text-fg-muted", neutralIcon: toneTile.neutral } as const;

/** KPI tile with mono figure, delta and hint. */
export function StatCard({
  label,
  value,
  delta,
  deltaDirection,
  deltaIntent,
  hint,
  icon,
  tone = "brand",
  variant = "bold",
  className,
  children,
  href,
  linkComponent,
  onClick,
  ...props
}: StatCardProps) {
  const direction = deltaDirection ?? (delta ? inferDirection(delta) : "flat");
  const intent = deltaIntent ?? (direction === "up" ? "positive" : direction === "down" ? "negative" : "neutral");
  const DirectionIcon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;
  const look = variant === "bold" ? bold : plain;
  const interactive = href !== undefined || onClick !== undefined;
  const Link = linkComponent ?? "a";
  // A stretched link / button over the card keeps the card's block markup valid (no <p> inside <a> or <button>).
  const actionClass =
    "absolute inset-0 z-10 cursor-pointer rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
  const actionName = (
    <span className="sr-only">
      {label}: {value}
    </span>
  );

  return (
    <div
      className={cx(
        "squircle flex flex-col gap-3 rounded-3xl p-6",
        look.root,
        interactive && "relative transition-shadow duration-150 ease-bolt hover:shadow-md",
        className,
      )}
      {...props}
    >
      {href !== undefined ? (
        <Link href={href} className={actionClass}>
          {actionName}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={actionClass}>
          {actionName}
        </button>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <p className={cx(eyebrowText, "pt-1", look.muted)}>{label}</p>
        {icon ? (
          <span
            aria-hidden="true"
            className={cx(iconTileClass, "size-11 [&>svg]:size-5", tone === "neutral" ? look.neutralIcon : toneTile[tone])}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="font-mono text-[2rem] leading-none font-semibold tracking-tight tabular-nums sm:text-[2.25rem]">{value}</p>
      {delta || hint ? (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
          {delta ? (
            <span
              className={cx(
                "inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 font-mono font-medium tabular-nums",
                intentPill[intent],
              )}
            >
              <DirectionIcon aria-hidden="true" className="size-3.5" />
              <span className="sr-only">{directionLabel[direction]}: </span>
              {delta}
            </span>
          ) : null}
          {hint ? <span className={look.muted}>{hint}</span> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}
