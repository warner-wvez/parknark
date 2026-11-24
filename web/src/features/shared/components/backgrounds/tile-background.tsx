"use client";

/**
 * An animated background for a bento tile, from one of three React Bits shaders, in the colors
 * the tile asks for. Each shader loads only when a tile needs it (Color Bends brings three.js,
 * which the map page never waits on), draws at 1x behind the frosted glass, stops when off
 * screen, and holds still with reduced motion.
 */
import { useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";

const ColorBends = dynamic(() => import("./color-bends"), { ssr: false });
const MoltenMetal = dynamic(() => import("./molten-metal"), { ssr: false });
const GradientWaves = dynamic(() => import("./gradient-waves"), { ssr: false });

/**
 * `base` is the tile's dark shade of its own hue (Notion's 800): the color under the shader, and
 * the fade under the words that keeps white text readable.
 */
export type TileBackdrop = { base: string } & (
  | { kind: "bends"; colors: readonly string[] }
  | { kind: "molten"; colors: readonly [string, string]; core: string }
  | { kind: "waves"; horizon: string; wave: string; crest: string }
);

export function TileBackground({ backdrop }: { backdrop: TileBackdrop }) {
  const still = useReducedMotion() ?? false;
  return (
    <span className="pointer-events-none absolute inset-0 block" style={{ backgroundColor: backdrop.base }} aria-hidden>
      {backdrop.kind === "bends" && <ColorBends colors={[...backdrop.colors]} speed={still ? 0 : 0.2} />}
      {backdrop.kind === "molten" && (
        <MoltenMetal
          colors={[...backdrop.colors]}
          coreColor={backdrop.core}
          backgroundColor={backdrop.base}
          speed={still ? 0 : 0.35}
          dpr={1}
          mouseInteraction={false}
        />
      )}
      {backdrop.kind === "waves" && (
        <GradientWaves
          horizonColor={backdrop.horizon}
          waveColor={backdrop.wave}
          crestColor={backdrop.crest}
          backgroundColor={backdrop.base}
          speed={still ? 0 : 0.4}
          dpr={1}
          mouseInteraction={false}
        />
      )}
    </span>
  );
}

/** The fade from the tile's base color, under the words, up to clear. */
export function BaseFade({ base }: { base: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 block"
      style={{ background: `linear-gradient(to top, ${base}f2 0%, ${base}d9 50%, ${base}00 92%)` }}
    />
  );
}
