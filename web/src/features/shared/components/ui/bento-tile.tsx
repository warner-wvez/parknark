"use client";

/**
 * One tile of a bento grid: an icon, a value in large type, and a line under it, on the liquid
 * glass. A tile is a link (to the part of the app it describes) or a button. The grid layout is
 * adapted from 21st.dev's FeatureBento; the look is the app's own glass and Phosphor icons.
 */
import { ArrowUpRight, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { GlassEffect } from "./glass-effect";

type Props = {
  icon: Icon;
  value: string;
  label: string;
  /** Tells a screen reader where the tile goes, when the value and label alone do not. */
  action: string;
  className?: string;
  /** Holds the glass's bending filter still while the tiles move. */
  still?: boolean;
} & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

export function BentoTile({ icon: TileIcon, value, label, action, className, still, ...target }: Props) {
  const body = (
    <GlassEffect frost="text" still={still} className="h-full flex-col rounded-md font-normal" innerClassName="flex h-full flex-col">
      <span className="flex h-full flex-col justify-between gap-4 p-5 text-left">
        <span className="flex items-start justify-between gap-2">
          <span className="grid size-10 place-items-center rounded-md bg-blue text-white">
            <TileIcon size={20} weight="bold" aria-hidden />
          </span>
          <ArrowUpRight
            size={18}
            aria-hidden
            className="text-gray transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
          />
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-row font-bold text-ink sm:text-title">{value}</span>
          <span className="text-meta text-gray">{label}</span>
        </span>
      </span>
    </GlassEffect>
  );
  const classes = cn("group block h-full rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue", className);
  return target.href ? (
    <Link href={target.href} aria-label={`${value}: ${label}. ${action}`} className={classes}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={target.onClick} aria-label={`${value}: ${label}. ${action}`} className={classes}>
      {body}
    </button>
  );
}
