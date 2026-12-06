"use client";

/**
 * One tile of a bento grid, laid out the way React Bits' Magic Bento does it: a small label on
 * top, one visual filling the middle (the thing a person should see first: a figure, words, or a
 * chart), and a short title and line at the bottom. On the liquid glass, or on an animated colored
 * background. The whole tile is one link (to the part of the app it describes) or one button,
 * laid over the tile; a chart that can be read point by point (`interactive`) sits above it, so
 * pointing at the chart reads it and the rest of the tile still opens.
 * With `row`, a phone shows the tile as one row instead: the number, the sentence, an arrow
 * (Warner's pick for the opening screen, 2026-12-05).
 */
import { ArrowUpRight, CaretRight, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { BaseFade, TileBackground, type TileBackdrop } from "../backgrounds/tile-background";
import { GlassEffect } from "./glass-effect";

type Props = {
  icon: Icon;
  /** The small label on top: what the tile is about. */
  label: string;
  /** Fills the middle of the tile. */
  visual: ReactNode;
  title: string;
  detail?: string;
  /** Tells a screen reader where the tile goes. */
  action: string;
  /** The visual takes its own pointer and keyboard input (a chart read point by point). */
  interactive?: boolean;
  className?: string;
  /** Holds the glass's bending filter still while the tiles move. */
  still?: boolean;
  backdrop?: TileBackdrop;
  /** On phones, one row in place of the tile: the number, the sentence, and a second line. */
  row?: { big: string; sentence: string; detail?: string };
} & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

export function BentoTile({ icon: TileIcon, label, visual, title, detail, action, interactive = false, className, still, backdrop, row, ...target }: Props) {
  const ink = backdrop ? "text-white" : "text-ink";
  const muted = backdrop ? "text-white/85" : "text-gray";
  const name = [`${label}: ${title.replace(/\.$/, "")}.`, detail, action].filter(Boolean).join(" ");
  const cover = "absolute inset-0 z-[1] rounded-md focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white";
  // One link over whichever layout shows: the row on a phone (when there is one), else the tile.
  const link = target.href ? (
    <Link href={target.href} aria-label={name} className={cover} />
  ) : (
    <button type="button" onClick={target.onClick} aria-label={name} className={cover} />
  );
  return (
    <div className={cn("group relative h-full w-full overflow-hidden rounded-md", className)}>
      {backdrop && <TileBackground backdrop={backdrop} />}
      {backdrop && <BaseFade base={backdrop.base} />}
      <GlassEffect frost={backdrop ? "clear" : "text"} still={still} className="h-full flex-col rounded-md font-normal" innerClassName="flex h-full flex-col">
        {row && (
          <div className={cn("relative flex min-h-[72px] items-center gap-3.5 px-4 py-3 text-left sm:hidden", ink)}>
            {link}
            <span aria-hidden className="w-28 shrink-0 text-title leading-[1.05] font-bold tracking-tight text-balance">
              {row.big}
            </span>
            <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-meta leading-snug font-bold text-pretty">{row.sentence}</span>
              {row.detail && <span className={cn("text-meta", muted)}>{row.detail}</span>}
            </span>
            <CaretRight size={18} weight="bold" aria-hidden className={cn("shrink-0", muted)} />
          </div>
        )}
        <div className={cn("relative flex h-full flex-col gap-2 p-4 text-left sm:p-5", ink, row && "max-sm:hidden")}>
          {link}
          <p className={cn("flex items-center justify-between gap-2 text-meta font-semibold", muted)}>
            <span className="flex min-w-0 items-center gap-1.5">
              <TileIcon size={16} weight="bold" aria-hidden className="shrink-0" />
              <span className="truncate">{label}</span>
            </span>
            <ArrowUpRight
              size={18}
              aria-hidden
              className="shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            />
          </p>
          <div className={cn("relative min-h-0 flex-1", interactive && "z-[2]")} aria-hidden={interactive ? undefined : true}>
            {visual}
          </div>
          <p aria-hidden className="flex flex-col gap-0.5">
            {/* With no second line, the title takes the room the line would have used. */}
            <span className={cn("font-bold", detail ? "text-row" : "text-title")}>{title}</span>
            {detail && <span className={cn("text-meta", muted)}>{detail}</span>}
          </p>
        </div>
      </GlassEffect>
    </div>
  );
}
