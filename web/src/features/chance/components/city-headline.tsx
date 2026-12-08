"use client";

/**
 * The whole city first: how much Chicago made in parking tickets in the last 7 and 30 days, the
 * first line of the map's panel. The line switches between them on its own; the dollars spring to
 * each new value and the days melt. It holds still while the pointer or keyboard focus is on it,
 * stops for good once the days are tapped (a way to stop moving content, WCAG 2.2.2), and never
 * moves with reduced motion. Only the one sentence (Warner, 2026-12-07): the ticket count, the
 * hourly rate, the history line and "How does this work?" are gone, since the opening grid holds
 * all of that and its "i" opens the explainer.
 */
import { MorphingText } from "@/features/shared/components/ui/morphing-text";
import { AnimatedNumber } from "@/features/shared/components/ui/animated-number";
import type { CityRotation } from "../hooks/use-city-rotation";

type Props = { rotation: CityRotation };

export function CityHeadline({ rotation }: Props) {
  const { windows, index, labels, amounts } = rotation;
  if (windows.length === 0) return null;

  return (
    <section
      aria-label="Parking tickets across Chicago"
      onPointerEnter={(e) => e.pointerType === "mouse" && rotation.hold(true)}
      onPointerLeave={() => rotation.hold(false)}
      onFocus={() => rotation.hold(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && rotation.hold(false)}
    >
      <h1 className="text-title font-bold text-ink">
        {/* Read aloud in place of the moving parts; select-none keeps it out of a copied line. */}
        <span className="sr-only select-none">
          Chicago made {amounts[index]} in parking tickets {labels[index]}
        </span>
        <span aria-hidden>Chicago made </span>
        <span aria-hidden className="text-green-deep">
          $<AnimatedNumber value={windows[index].fines} />
        </span>
        {/* A fixed break, so the sentence never re-wraps while the numbers change. */}
        <br aria-hidden />
        <span aria-hidden>in parking tickets </span>
        <button
          type="button"
          onClick={rotation.pick}
          aria-label={`Show tickets ${labels[(index + 1) % labels.length].slice(0, -1)}`}
          className="pn-tap-text inline-grid justify-items-start rounded-sm focus-visible:outline-2 focus-visible:outline-blue"
        >
          {/* Every label, unseen, in the same cell: the button keeps the widest one's room, so the
              sentence breaks the same way for each and the box never changes size as the days
              change (Warner, 2026-12-07). */}
          {labels.map((label) => (
            <span key={label} aria-hidden className="invisible col-start-1 row-start-1 whitespace-nowrap">
              {label}
            </span>
          ))}
          <MorphingText texts={labels} index={index} className="col-start-1 row-start-1 text-blue-deep" />
        </button>
      </h1>
    </section>
  );
}
