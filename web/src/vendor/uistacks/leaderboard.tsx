"use client";

/**
 * UI Stacks' Leaderboard (https://uistacks.dev/components/leaderboard, a free component, MIT
 * license, Copyright (c) 2026 Meya Lab Studio; see LICENSE next to this file), for ParkNark's
 * officer rankings (Warner's picks, 2026-12-05). Ranked rows; the top three wear medals; when the
 * order changes the rows glide to their new places while the rank numbers stay put.
 *
 * Changes from the original:
 *  - framer-motion in place of motion/react (the same library under its older name, already in the
 *    app), and Phosphor's icons in place of Lucide's;
 *  - the caller draws each row (`renderRow`) and ranks the rows (`rows` come in order): ParkNark's
 *    row is Ora's officer row, and its order follows the Data page's range and the rank switch, so
 *    the period pills, title, avatar, "you" row and its pinning are left out;
 *  - a row can sit in the list without a rank (`ranked: false`): no number, no medal, and the rows
 *    after it keep counting from the last ranked one;
 *  - the medal colors come from the caller (ParkNark's theme tokens), and the list never scrolls
 *    inside itself: the caller decides how many rows show;
 *  - ParkNark's tokens, type sizes and blue focus ring; each row's line is 48 px, over the 44 px tap rule;
 *  - `renderBelow` puts content under a row's line (an opened note); the list is a grid and the rank
 *    column a subgrid over it, so each rank stays on its row's line however tall the row grows.
 */
import { ArrowDown, ArrowUp, Minus } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "framer-motion";
import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type LeaderboardRow = {
  id: string;
  /** False for a row that sits in the order without a rank or medal. */
  ranked?: boolean;
  /** Places moved since the period before: 2 is up two, -1 down one, 0 the same. Left out, no arrow. */
  delta?: number;
};

type Props<T extends LeaderboardRow> = {
  /** In rank order. */
  rows: T[];
  /** One row's content, between the rank and the arrow. */
  renderRow: (row: T, rank: number | null) => ReactNode;
  /** Content under a row's line, such as a note it opens; nothing for most rows. */
  renderBelow?: (row: T) => ReactNode;
  /** Class names for the first, second and third medal (background and text color). */
  medals: [string, string, string];
  /** Shows the place-change arrow column. */
  deltas?: boolean;
  className?: string;
};

// The original's re-order spring: stiff and near-critically damped, so crossing rows overlap only briefly.
const glide = { type: "spring", stiffness: 600, damping: 46 } as const;

function RankBadge({ rank, medals }: { rank: number | null; medals: Props<LeaderboardRow>["medals"] }) {
  if (rank === null) return <span className="size-6 shrink-0" />;
  return (
    <span
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full text-meta leading-4 tabular-nums",
        rank <= 3 ? cn("font-semibold", medals[rank - 1]) : "text-gray",
      )}
    >
      {rank}
    </span>
  );
}

function Delta({ value }: { value?: number }) {
  if (value === undefined) return <span className="w-10 shrink-0" />;
  const Icon = value > 0 ? ArrowUp : value < 0 ? ArrowDown : Minus;
  const tone = value > 0 ? "text-green" : value < 0 ? "text-red" : "text-gray";
  return (
    <span className={cn("inline-flex w-10 shrink-0 items-center justify-end gap-0.5 text-meta font-medium tabular-nums", tone)}>
      <Icon size={14} weight="bold" aria-hidden />
      {value !== 0 && Math.abs(value)}
      <span className="sr-only">{value > 0 ? `, up ${value}` : value < 0 ? `, down ${-value}` : ", no change"}</span>
    </span>
  );
}

export function Leaderboard<T extends LeaderboardRow>({ rows, renderRow, renderBelow, medals, deltas = false, className }: Props<T>) {
  const reduce = useReducedMotion();
  let next = 0;
  const ranks = rows.map((row) => (row.ranked === false ? null : ++next));
  return (
    <ol className={cn("grid grid-cols-1", className)}>
      {rows.map((row, i) => (
        <motion.li
          key={row.id}
          layout={reduce ? false : "position"}
          transition={glide}
          className="col-start-1 flex flex-col"
          style={{ gridRow: i + 1 }}
        >
          {/* 48 px, or taller when a row's words wrap (the unknown-officer row on a 320 px phone). */}
          <div className="flex min-h-12 items-center gap-3">
            {/* The visible rank is the static column below, so ranks don't ride along while rows glide. */}
            <span className="size-6 shrink-0">{ranks[i] !== null && <span className="sr-only">Rank {ranks[i]}</span>}</span>
            {renderRow(row, ranks[i])}
            {deltas && <Delta value={row.delta} />}
          </div>
          {renderBelow?.(row)}
        </motion.li>
      ))}
      {rows.length > 0 && (
        <li aria-hidden className="pointer-events-none col-start-1 grid grid-rows-subgrid" style={{ gridRow: `1 / span ${rows.length}` }}>
          {ranks.map((rank, i) => (
            <span key={i} className="flex h-12 items-center">
              <RankBadge rank={rank} medals={medals} />
            </span>
          ))}
        </li>
      )}
    </ol>
  );
}
