"use client";

/**
 * "Home" and "Data" side by side on tablets and computers (Warner's pick, 2026-12-07): shadcn's
 * Navigation Menu, the component behind https://shadcnuikit.com/components/navigation-menu, with
 * two plain top-level links as its menus draw "Pricing", in the look of the range buttons. It spans
 * its box (the search bar's width on the map's panel); the page you are on wears the chosen look.
 * Phones get the tab bar instead.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, navigationMenuTriggerStyle } from "@/vendor/shadcn/navigation-menu";
import { NAV_ITEMS } from "../constants";

export function SideNav({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <NavigationMenu viewport={false} aria-label="Main" className={cn("w-full max-w-none [&>div]:w-full", className)}>
      <NavigationMenuList className="grid w-full grid-cols-2 gap-1">
        {NAV_ITEMS.map((item) => {
          const current = pathname === item.href;
          return (
            <NavigationMenuItem key={item.href}>
              <NavigationMenuLink asChild active={current} className={cn(navigationMenuTriggerStyle(), "w-full")}>
                {/* Radix marks the current link: data-active for the look, aria-current="page" for screen readers. */}
                <Link href={item.href}>{item.label}</Link>
              </NavigationMenuLink>
            </NavigationMenuItem>
          );
        })}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
