"use client";

/**
 * UI Stacks' Empty state (https://uistacks.dev/components/empty-state, a free component, MIT
 * license, Copyright (c) 2026 Meya Lab Studio; see LICENSE next to this file), for ParkNark's
 * searches (Warner's pick, 2026-12-05): a title, one line on what to do next, and the next step.
 * Variants for first use, no results and errors.
 *
 * Changes from the original:
 *  - framer-motion in place of motion/react (the same library under its older name);
 *  - ParkNark's type sizes, ink and gray text, and its buttons: blue for the main action and white
 *    with a thin line for the second, 4 px corners, 36 px tall with a mouse and 44 px on phones;
 *  - `meta` is plain gray text, not a pill (Warner, 2026-11-13: no pill tags);
 *  - a spinning circle (the search's own) in place of the AI dot loader while an action runs.
 */
import { useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CircleNotch } from "@phosphor-icons/react";

const noSubscribe = () => () => {};
/** Reduced motion, read only after hydration so the server and the first client render match. */
function useReduce() {
  const prefers = useReducedMotion();
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated && Boolean(prefers);
}

export type EmptyStateVariant = "first-use" | "no-results" | "error";

export interface EmptyStateAction {
  label: string;
  onClick?: () => void;
  /** Renders the action as a link. */
  href?: string;
  /** A 16 px glyph before the label. */
  icon?: ReactNode;
  /** Shows a spinner in place of the icon and ignores clicks, e.g. while Try again runs. */
  loading?: boolean;
}

export interface EmptyStateProps {
  /** First use invites the first action, no results offers a way out of the search, error offers Try again. */
  variant?: EmptyStateVariant;
  /** A short line above the title, e.g. "0 of 312 match". */
  meta?: ReactNode;
  title: ReactNode;
  /** One line that says why it is empty and what happens next. */
  description?: ReactNode;
  /** The main button (blue). */
  primaryAction?: EmptyStateAction;
  /** A quieter button next to it (white). */
  secondaryAction?: EmptyStateAction;
  /** Center for a panel or page; start for a column or a narrow sidebar. */
  align?: "center" | "start";
  /** Heading element for the title, to fit the page outline. */
  headingAs?: "h2" | "h3" | "h4";
  /** Extra content under the actions, such as a help link. */
  children?: ReactNode;
  className?: string;
}

const ease = [0.22, 1, 0.36, 1] as const;

function ActionButton({ action, kind, reduce }: { action: EmptyStateAction; kind: "primary" | "secondary"; reduce: boolean }) {
  const look = kind === "primary" ? "bg-blue text-white" : "bg-white text-ink shadow-line";
  const box = `inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-sm px-[15px] text-ctl font-semibold whitespace-nowrap aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue max-sm:min-h-11 ${look}`;
  const body = (
    <>
      {action.loading ? <CircleNotch size={16} weight="bold" aria-hidden className="motion-safe:animate-spin" /> : action.icon}
      {action.label}
    </>
  );
  const tap = reduce || action.loading ? undefined : { scale: 0.97 };
  if (action.href)
    return (
      <motion.a href={action.href} whileTap={tap} onClick={action.onClick} aria-busy={action.loading || undefined} className={box}>
        {body}
      </motion.a>
    );
  return (
    <motion.button type="button" whileTap={tap} onClick={() => !action.loading && action.onClick?.()} aria-busy={action.loading || undefined} className={box}>
      {body}
    </motion.button>
  );
}

/** A text-only empty state: no illustration, just a clear title, one line and the next step. */
export function EmptyState({
  variant = "first-use",
  meta,
  title,
  description,
  primaryAction,
  secondaryAction,
  align = "center",
  headingAs: Heading = "h3",
  children,
  className = "",
}: EmptyStateProps) {
  const reduce = useReduce();
  const center = align === "center";
  const error = variant === "error";
  const rise = (i: number) =>
    reduce
      ? // Same end values as the full motion: reduced motion is only known after hydration, so it can switch mid-entrance.
        { initial: { opacity: 0 }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { duration: 0.15 } }
      : { initial: { opacity: 0, y: 8, filter: "blur(4px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { duration: 0.42, ease, delay: i * 0.06 } };

  return (
    <div role={error ? "alert" : "status"} className={`flex w-full max-w-[400px] flex-col gap-1.5 ${center ? "items-center text-center" : "items-start text-left"} ${className}`}>
      <AnimatePresence initial={false} mode="popLayout">
        {meta && (
          <motion.span key={`meta-${variant}`} {...rise(0)} exit={{ opacity: 0 }} className="text-meta text-gray tabular-nums">
            {meta}
          </motion.span>
        )}
      </AnimatePresence>
      <motion.div {...rise(1)}>
        <Heading className="text-row font-semibold text-ink">{title}</Heading>
      </motion.div>
      {description && (
        <motion.p {...rise(2)} className="text-body text-pretty text-gray">
          {description}
        </motion.p>
      )}
      {(primaryAction || secondaryAction) && (
        <motion.div {...rise(3)} className={`flex flex-wrap items-center gap-2 pt-2 ${center ? "justify-center" : ""}`}>
          {primaryAction && <ActionButton action={primaryAction} kind="primary" reduce={reduce} />}
          {secondaryAction && <ActionButton action={secondaryAction} kind="secondary" reduce={reduce} />}
        </motion.div>
      )}
      {children && (
        <motion.div {...rise(4)} className={`pt-2 text-meta text-gray ${center ? "" : "self-stretch"}`}>
          {children}
        </motion.div>
      )}
    </div>
  );
}
