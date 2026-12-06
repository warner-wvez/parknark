/**
 * Nearby blocks, quietest first, each with a dot: green when at least `same_points` lower than
 * the user's block, yellow within that, red at least that much higher. The line between "about
 * the same" and different is the app's own accuracy bar. Tapping a block opens its card.
 */
import { Disclosure } from "@/features/shared/components/ui/disclosure";
import { cn } from "@/lib/cn";
import { addressLabel, percentText } from "../lib/format";
import type { NearbyBlock } from "../types";

const WALK_METERS_PER_MINUTE = 80;

export type Shade = "green" | "yellow" | "red";

export function shadeOf(estimate: number, here: number, samePoints: number): Shade {
  const points = 100 * (estimate - here);
  if (points <= -samePoints) return "green";
  if (points >= samePoints) return "red";
  return "yellow";
}

const DOT: Record<Shade, string> = { green: "bg-green", yellow: "bg-yellow", red: "bg-red" };

type Props = {
  nearby: NearbyBlock[];
  here: number;
  samePoints: number;
  onPick: (block: NearbyBlock) => void;
  onToggle: (open: boolean) => void;
};

function differenceText(estimate: number, here: number, samePoints: number): string {
  const points = Math.round(100 * (estimate - here));
  if (Math.abs(100 * (estimate - here)) < samePoints) return "about the same as yours";
  return points < 0 ? `${-points} points lower than yours` : `${points} points higher than yours`;
}

export function NearbyRow({ nearby, here, samePoints, onPick, onToggle }: Props) {
  const ranked = nearby.filter((b): b is NearbyBlock & { estimate: number } => b.estimate !== null);
  if (ranked.length === 0) return null;
  const best = ranked[0];
  const shade = shadeOf(best.estimate, here, samePoints);
  const summary =
    shade === "green"
      ? `Quieter nearby: ${addressLabel(best.block)}, ${percentText(best.estimate)}`
      : shade === "yellow"
        ? "Blocks nearby are about the same"
        : "Your block is the quietest nearby";

  return (
    <Disclosure summary={summary} onToggle={onToggle}>
      <p className="text-meta text-gray">
        Blocks within a few minutes&rsquo; walk, quietest first, for the same time and stay. Green: at least {samePoints}{" "}
        points lower than yours. Yellow: within {samePoints}. Red: at least {samePoints} higher.
      </p>
      <ul className="flex flex-col">
        {ranked.map((b) => {
          const s = shadeOf(b.estimate, here, samePoints);
          return (
            <li key={b.block}>
              <button
                type="button"
                onClick={() => onPick(b)}
                className="pn-tap-band flex min-h-11 w-full items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-blue"
              >
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full shadow-dot", DOT[s])} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body text-ink">
                    {addressLabel(b.block)}: {percentText(b.estimate)}
                  </span>
                  <span className="text-meta text-gray">
                    {differenceText(b.estimate, here, samePoints)}, {Math.max(1, Math.round(b.meters / WALK_METERS_PER_MINUTE))} min walk
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Disclosure>
  );
}
