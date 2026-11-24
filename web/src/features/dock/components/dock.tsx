"use client";

/** The main nav: two equal 64 px tiles on the glass dock, Home on blue and Data on green. */
import { ChartBar, House } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { DOCK_ITEMS } from "../constants";
import { GlassEffect, SPRING } from "@/features/shared/components/ui/glass-effect";

const ICONS = { Home: House, Data: ChartBar } as const;

export function Dock() {
  const pathname = usePathname();
  return (
    // Hidden while the home page shows its opening screen (data-intro="open" on the page).
    <nav aria-label="Main" className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 [body:has([data-intro=open])_&]:hidden">
      <GlassEffect spring className="rounded-[24px] p-3 hover:rounded-[32px] hover:p-4">
        <ul className="flex items-center justify-center gap-2">
          {DOCK_ITEMS.map((item) => {
            const Icon = ICONS[item.label];
            const current = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={current ? "page" : undefined}
                  title={item.label}
                  className={cn(
                    "grid size-16 place-items-center rounded-md text-white transition-transform duration-700 hover:scale-110 motion-reduce:transition-none",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                    item.tile,
                  )}
                  style={{ transitionTimingFunction: SPRING }}
                >
                  <Icon size={30} weight={current ? "fill" : "regular"} aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </GlassEffect>
    </nav>
  );
}
