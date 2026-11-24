"use client";

/** How long the user plans to stay: four quick picks, or any length in steps of 10 minutes. */
import { useState } from "react";
import { ChoiceGroup } from "@/features/shared/components/ui/choice-group";
import { stayText } from "../lib/format";

type Props = {
  quick: number[];
  min: number;
  step: number;
  stay: number;
  onChange: (stay: number) => void;
};

const OTHER = -1;

export function StayPicker({ quick, min, step, stay, onChange }: Props) {
  // "Other" stays open once chosen, and is open whenever the stay is not a quick pick (one
  // from a shared link, say).
  const [otherChosen, setOther] = useState(false);
  const other = otherChosen || !quick.includes(stay);
  const options = [
    ...quick.map((minutes) => ({
      value: minutes,
      label: minutes < 60 ? `${minutes} min` : stayText(minutes),
      short: minutes < 60 ? undefined : `${minutes / 60} hr`,
    })),
    { value: OTHER, label: "Other" },
  ];

  return (
    <div className="flex flex-col gap-1.5">
      <ChoiceGroup
        label="How long you will stay"
        options={options}
        value={other ? OTHER : stay}
        onChange={(value) => {
          if (value === OTHER) {
            setOther(true);
          } else {
            setOther(false);
            onChange(value);
          }
        }}
      />
      {other && (
        <label className="flex items-center gap-2 text-meta text-gray">
          Minutes
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={1440}
            step={step}
            defaultValue={stay}
            className="min-h-9 w-24 rounded-sm px-2 text-body text-ink shadow-line"
            onChange={(e) => {
              const value = Math.round(Number(e.target.value) / step) * step;
              if (value >= min && value <= 1440) onChange(value);
            }}
          />
          <span className="text-ink">{stayText(stay)}</span>
        </label>
      )}
    </div>
  );
}
