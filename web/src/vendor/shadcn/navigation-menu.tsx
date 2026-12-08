"use client";

/**
 * shadcn/ui's Navigation Menu (https://ui.shadcn.com/docs/components/navigation-menu, MIT license,
 * Copyright (c) 2023 shadcn; see LICENSE next to this file), the component behind every Navigation
 * Menu on https://shadcnuikit.com/components/navigation-menu, Warner's pick (2026-12-07) for "Home"
 * and "Data" above the map's search bar. Taken from
 * https://ui.shadcn.com/r/styles/new-york-v4/navigation-menu.json, the file `npx shadcn add` installs.
 * ParkNark uses two plain top-level links styled with `navigationMenuTriggerStyle`, as the kit's
 * menus draw their "Pricing" link; the dropdown parts are kept but unused.
 *
 * Changes from the original:
 *  - `@radix-ui/react-navigation-menu` in place of the `radix-ui` bundle (the same primitive), and
 *    Phosphor's CaretDown in place of Lucide's ChevronDownIcon;
 *  - `navigationMenuTriggerStyle` is a plain function, not class-variance-authority's cva (it has no
 *    variants, so cva only returned this one string);
 *  - theme.css tokens in place of shadcn's, in the look of the app's range buttons (ChoiceGroup):
 *    white with the thin line, the app's hover tint and press (pn-tap), the current page
 *    (data-active) surface with blue-deep text, ParkNark's blue focus outline; the popover is white
 *    with shadow-raised, muted text is gray;
 *  - ParkNark's control size and corners: text-ctl, 4 px corners as the search bar, 36 px tall with
 *    a mouse and 44 px on phones and touch screens (Warner's pick, 2026-12-06);
 *  - the tw-animate-css classes on the content and viewport are left out (the app has no
 *    tw-animate-css, and ParkNark opens no panels).
 */
import { CaretDown } from "@phosphor-icons/react";
import * as NavigationMenuPrimitive from "@radix-ui/react-navigation-menu";
import * as React from "react";
import { cn } from "@/lib/cn";

function NavigationMenu({
  className,
  children,
  viewport = true,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Root> & {
  viewport?: boolean;
}) {
  return (
    <NavigationMenuPrimitive.Root
      data-slot="navigation-menu"
      data-viewport={viewport}
      className={cn("group/navigation-menu relative flex max-w-max flex-1 items-center justify-center", className)}
      {...props}
    >
      {children}
      {viewport && <NavigationMenuViewport />}
    </NavigationMenuPrimitive.Root>
  );
}

function NavigationMenuList({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.List>) {
  return (
    <NavigationMenuPrimitive.List
      data-slot="navigation-menu-list"
      className={cn("group flex flex-1 list-none items-center justify-center gap-1", className)}
      {...props}
    />
  );
}

function NavigationMenuItem({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Item>) {
  return <NavigationMenuPrimitive.Item data-slot="navigation-menu-item" className={cn("relative", className)} {...props} />;
}

const navigationMenuTriggerStyle = () =>
  "pn-tap group inline-flex h-9 w-max items-center justify-center rounded-sm bg-white px-4 py-2 text-ctl font-medium text-ink shadow-line outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue disabled:pointer-events-none disabled:opacity-50 max-sm:h-11 pointer-coarse:h-11 data-[state=open]:bg-surface data-[active]:bg-surface data-[active]:text-blue-deep data-[active]:shadow-none";

function NavigationMenuTrigger({ className, children, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Trigger>) {
  return (
    <NavigationMenuPrimitive.Trigger data-slot="navigation-menu-trigger" className={cn(navigationMenuTriggerStyle(), "group", className)} {...props}>
      {children}{" "}
      <CaretDown className="relative top-[1px] ml-1 size-3 transition duration-300 group-data-[state=open]:rotate-180" aria-hidden="true" />
    </NavigationMenuPrimitive.Trigger>
  );
}

function NavigationMenuContent({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Content>) {
  return (
    <NavigationMenuPrimitive.Content
      data-slot="navigation-menu-content"
      className={cn(
        "top-0 left-0 w-full p-2 pr-2.5 md:absolute md:w-auto",
        "group-data-[viewport=false]/navigation-menu:top-full group-data-[viewport=false]/navigation-menu:mt-1.5 group-data-[viewport=false]/navigation-menu:overflow-hidden group-data-[viewport=false]/navigation-menu:rounded-md group-data-[viewport=false]/navigation-menu:bg-white group-data-[viewport=false]/navigation-menu:text-ink group-data-[viewport=false]/navigation-menu:shadow-raised **:data-[slot=navigation-menu-link]:focus:outline-none",
        className,
      )}
      {...props}
    />
  );
}

function NavigationMenuViewport({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Viewport>) {
  return (
    <div className={cn("absolute top-full left-0 isolate z-50 flex justify-center")}>
      <NavigationMenuPrimitive.Viewport
        data-slot="navigation-menu-viewport"
        className={cn(
          "origin-top-center relative mt-1.5 h-[var(--radix-navigation-menu-viewport-height)] w-full overflow-hidden rounded-md bg-white text-ink shadow-raised md:w-[var(--radix-navigation-menu-viewport-width)]",
          className,
        )}
        {...props}
      />
    </div>
  );
}

function NavigationMenuLink({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Link>) {
  return (
    <NavigationMenuPrimitive.Link
      data-slot="navigation-menu-link"
      className={cn(
        "pn-tap flex flex-col gap-1 rounded-sm p-2 text-ctl outline-none focus-visible:outline-2 focus-visible:outline-blue data-[active=true]:bg-surface data-[active=true]:text-blue-deep [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-gray",
        className,
      )}
      {...props}
    />
  );
}

function NavigationMenuIndicator({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Indicator>) {
  return (
    <NavigationMenuPrimitive.Indicator
      data-slot="navigation-menu-indicator"
      className={cn("top-full z-[1] flex h-1.5 items-end justify-center overflow-hidden", className)}
      {...props}
    >
      <div className="relative top-[60%] h-2 w-2 rotate-45 rounded-tl-sm bg-line shadow-raised" />
    </NavigationMenuPrimitive.Indicator>
  );
}

export {
  NavigationMenu,
  NavigationMenuList,
  NavigationMenuItem,
  NavigationMenuContent,
  NavigationMenuTrigger,
  NavigationMenuLink,
  NavigationMenuIndicator,
  NavigationMenuViewport,
  navigationMenuTriggerStyle,
};
