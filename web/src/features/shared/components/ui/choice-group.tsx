"use client";

/** One row of equal-width options where exactly one is chosen, as radio buttons a keyboard can move through. */
import { cn } from "@/lib/cn";

/** `short` stands in for `label` on screens under 360 px, where five labels do not fit. */
type Option<T> = { value: T; label: string; short?: string };

type Props<T> = {
  label: string;
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
};

export function ChoiceGroup<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1">
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={chosen}
            onClick={() => onChange(option.value)}
            className={cn(
              // 36 px with a mouse; 44 px on any touch screen, iPads too (Warner's pick, 2026-12-06).
              "pn-tap min-h-9 rounded-sm px-1 text-ctl font-medium whitespace-nowrap text-ink max-sm:min-h-11 pointer-coarse:min-h-11 max-[359px]:px-0.5",
              "focus-visible:outline-2 focus-visible:outline-blue focus-visible:outline-offset-1",
              chosen ? "bg-surface text-blue-deep" : "bg-white shadow-line",
            )}
          >
            {option.short ? (
              <>
                <span className="max-[359px]:hidden">{option.label}</span>
                <span className="hidden max-[359px]:inline">{option.short}</span>
              </>
            ) : (
              option.label
            )}
          </button>
        );
      })}
    </div>
  );
}
