"use client";

/**
 * The phone's tab bar (Warner's pick, 2026-12-07: "as https://walzr.com/sf-parking/ does"). Walz's
 * bar, measured at 390 x 664: across the bottom of the screen, a thin line on top, 4 px above and
 * below and 32 px at the sides; two tabs spread evenly, each a 40 px icon over a 10 px label, the
 * current one blue and the other gray. Solid white, not glass (Warner, 2026-12-07), 60 px plus the
 * iPhone's home bar (--tab-bar-h); on the map page the sheet sits right on top of it. Here the
 * icons are the dock's (Phosphor's House and ChartBar, filled when current), the label is the
 * app's smallest size (11 px) and the colors are theme.css's blue and gray. It clears the iPhone's
 * home bar, and hides while the opening screen is up, as the dock did.
 */
import { ChartBar, House } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { NAV_ITEMS } from "../constants";

const ICONS = { Home: House, Data: ChartBar } as const;

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      data-tab-bar
      className="fixed inset-x-0 bottom-0 z-20 h-[var(--tab-bar-h)] border-t border-line bg-white px-8 pt-1 pb-[env(safe-area-inset-bottom)] sm:hidden [body:has([data-intro=open])_&]:hidden"
    >
      <ul className="flex justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item.label];
          const current = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center px-4 text-badge font-medium focus-visible:outline-2 focus-visible:outline-blue",
                  current ? "text-blue" : "text-gray",
                )}
              >
                <span aria-hidden className="-mb-1 grid size-10 place-items-center">
                  <Icon size={30} weight={current ? "fill" : "regular"} />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
