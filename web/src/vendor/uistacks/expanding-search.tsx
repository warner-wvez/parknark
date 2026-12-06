"use client";

/**
 * UI Stacks' Expanding search (https://uistacks.dev/components/expanding-search, a free component,
 * MIT license, Copyright (c) 2026 Meya Lab Studio; see LICENSE next to this file), in ParkNark's
 * look for the opening grid (Warner's pick, 2026-12-05). A search that waits as a round button and
 * opens into a field where it stands; the close button or Escape clears and folds it back.
 *
 * Changes from the original:
 *  - framer-motion in place of motion/react (the same library under its older name, already in the
 *    app), and Phosphor's bold icons in place of Lucide's, so the glyph matches the "i" and close
 *    buttons beside it;
 *  - folded, it is the opening grid's round button (white at 80%, the raised shadow, a blurred
 *    backdrop); open, a white pill with ParkNark's thin line, gray magnifier and ink text. It stays
 *    round while it grows and folds, the original's motion (Warner, 2026-12-05);
 *  - a second tap on the magnifier folds it again, as the close button does;
 *  - one size in px (the circle's width and height, and the open field's height) in place of sm
 *    and md, with the glyph and the close button sized from it;
 *  - the "/" keycap shows only with a mouse or trackpad; ParkNark's blue focus ring;
 *  - `panel`, drawn under the open field and inside the search, so tapping or tabbing into it (a
 *    list of places) keeps the search open; it fades out as the field folds, the way UI Stacks'
 *    Search input closes its list;
 *  - the field, surface and ghost looks are gone: ParkNark has one.
 */
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CircleNotch, MagnifyingGlass, X } from "@phosphor-icons/react";

export interface ExpandingSearchHandle {
  /** Opens the field and puts the caret in it. */
  focus: () => void;
  /** Opens or folds the field without moving focus (tours, demos). */
  setOpen: (open: boolean) => void;
  /** Replaces the text without moving focus (tours, demos). */
  setText: (text: string) => void;
}

export interface ExpandingSearchProps {
  value?: string;
  defaultValue?: string;
  /** Every keystroke. Closing the search clears the text. */
  onValueChange?: (value: string) => void;
  /** Enter in the field, with the trimmed query. */
  onSearch?: (query: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Width of the open field in px (280). It never grows past its container. */
  width?: number;
  /** The edge that stays put: start grows to the right, end grows to the left (a toolbar's right end). */
  side?: "start" | "end";
  /** The folded circle's width and height in px, and the open field's height. */
  size?: number;
  placeholder?: string;
  /** A key that opens it from anywhere on the page, shown as a keycap while the field is empty ("/"). False turns it off. */
  shortcut?: string | false;
  /** How many matches the query has. Shown in the field while there is text, and read out once typing pauses. */
  results?: number;
  /** Words for the count (No results, 1 result, 14 results). */
  resultsLabel?: (count: number) => string;
  /** Swaps the glyph for a spinner while results load. */
  loading?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
  /** Names the button and the field (Search). */
  "aria-label"?: string;
  className?: string;
  /** Drawn under the open field, as wide as the search: a list to pick from. */
  panel?: ReactNode;
  ref?: Ref<ExpandingSearchHandle>;
}

const noSubscribe = () => () => {};
/** Reduced motion, read only after hydration so the server and the first client render match. */
function useReduce() {
  const prefers = useReducedMotion();
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated && Boolean(prefers);
}

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;
const pop = { type: "spring", stiffness: 520, damping: 34 } as const;

/** The glyph for a circle of this size: the map search box's 18 px magnifier on a 44 px circle. */
export function glyphFor(size: number): number {
  return size >= 40 ? 18 : 16;
}

// Folded: the opening grid's round button. Open: a white pill with ParkNark's thin line and raised shadow.
const FOLDED = "bg-white/80 backdrop-blur-sm shadow-raised";
const OPEN = "bg-white shadow-[inset_0_0_0_1px_var(--color-line),var(--shadow-raised)]";

const plural = (n: number) => (n === 0 ? "No results" : `${n.toLocaleString("en-US")} ${n === 1 ? "result" : "results"}`);

/**
 * A search that waits as a round icon button and opens into a field where it stands: the circle stretches into the
 * search box (the glyph stays put when it grows to the right), the text fades in and takes the caret. The close button or
 * Escape clears the text and folds it back; leaving it empty folds it too.
 */
export function ExpandingSearch({
  value,
  defaultValue = "",
  onValueChange,
  onSearch,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  width = 280,
  side = "start",
  size = 44,
  placeholder = "Search",
  shortcut = "/",
  results,
  resultsLabel = plural,
  loading = false,
  disabled = false,
  name,
  id,
  "aria-label": ariaLabel = "Search",
  className = "",
  panel,
  ref,
}: ExpandingSearchProps) {
  const reduce = useReduce();
  const uid = useId();
  const inputId = id ?? `${uid}-input`;
  const glyph = glyphFor(size);
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const open = openProp ?? ownOpen;
  const [ownText, setOwnText] = useState(defaultValue);
  const text = value ?? ownText;
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Set when focus should land on the button once the field has folded (close button, Escape).
  const backToButton = useRef(false);

  const setOpen = (next: boolean) => {
    if (next === open) return;
    if (openProp === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const setText = (next: string) => {
    if (value === undefined) setOwnText(next);
    onValueChange?.(next);
  };
  // Opening focuses the field in the same event, so touch keyboards come up.
  const openAndFocus = () => {
    if (disabled) return;
    setOpen(true);
    input.current?.focus({ preventScroll: true });
  };
  // Close button and Escape: clear the query, fold, and hand focus back to the round button.
  const close = () => {
    if (text) setText("");
    backToButton.current = true;
    setOpen(false);
  };

  // Folding while focus is inside (close, Escape, or `open` turned off from outside) moves focus to the button.
  useEffect(() => {
    if (open) return;
    if (backToButton.current || root.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true });
    backToButton.current = false;
  }, [open]);

  useImperativeHandle(ref, () => ({
    focus: openAndFocus,
    setOpen,
    setText,
  }));

  // The shortcut opens it from anywhere, unless the person is typing somewhere else.
  const latest = useRef(openAndFocus);
  useEffect(() => {
    latest.current = openAndFocus;
  });
  useEffect(() => {
    if (!shortcut || disabled) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== shortcut || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
      if (!root.current?.getClientRects().length) return; // not on screen
      e.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shortcut, disabled]);

  // The count is read out once typing pauses, not on every key.
  const [said, setSaid] = useState("");
  const query = text.trim();
  const label = useRef(resultsLabel);
  useEffect(() => {
    label.current = resultsLabel;
  });
  useEffect(() => {
    if (!open || !query || results === undefined) {
      setSaid(""); // eslint-disable-line react-hooks/set-state-in-effect -- empties the live region so the next count is announced
      return;
    }
    setSaid("");
    // Only while focus is in the search: a query set from outside (a scripted demo, a saved filter) is not read out.
    const t = window.setTimeout(() => {
      if (root.current?.contains(document.activeElement)) setSaid(label.current(results));
    }, 600);
    return () => window.clearTimeout(t);
  }, [open, query, results]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // An IME is still composing (Enter picks a candidate, Escape drops it): the keys belong to it.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (query) onSearch?.(query);
    }
  };
  // Escape works from anywhere inside the open search: the field, the close button, or the panel.
  const onRootKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // An IME is still composing (Enter picks a candidate, Escape drops it): the keys belong to it.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key !== "Escape" || !open) return;
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  // An empty field folds when focus leaves the whole search (moving to the close button or the panel keeps it open).
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!open || text) return;
    if (root.current?.contains(e.relatedTarget as Node | null)) return;
    setOpen(false);
  };

  const glyphLeft = (size - glyph) / 2;
  const showKey = open && !text && Boolean(shortcut) && !disabled;
  const showCount = open && Boolean(query) && results !== undefined;

  return (
    <div ref={root} role="search" aria-busy={loading || undefined} onBlur={onBlur} onKeyDown={onRootKeyDown} className={`relative flex min-w-0 ${side === "end" ? "justify-end" : "justify-start"} ${className}`} style={{ height: size }}>
      <motion.div
        initial={false}
        animate={{ width: open ? width : size }}
        transition={reduce ? { duration: 0 } : spring}
        style={{ width: open ? width : size }}
        // The pill clips the field while it is narrow; its own focus ring (an outline) is not clipped.
        className={`relative h-full max-w-full shrink-0 overflow-hidden rounded-full transition-[background-color,box-shadow,scale] duration-200 ${
          reduce ? "" : "has-[>button:active]:scale-[0.94]"
        } has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue ${open ? OPEN : FOLDED} ${disabled ? "opacity-50" : ""}`}
      >
        {/* The glyph keeps its place: it rides the start edge, which only moves when the field grows to the left.
            Open, a second tap on it folds the search (a pointer shortcut; the close button and Escape do the same). Its tap
            area is the whole folded circle, so the tap stays 44 px on touch screens; the field's text starts past it. */}
        <span
          aria-hidden
          onMouseDown={open ? (e) => e.preventDefault() : undefined}
          onClick={open ? close : undefined}
          style={{ left: 0, top: 0, width: size, height: size }}
          className={`absolute z-[1] grid place-items-center transition-colors duration-200 ${open ? "cursor-pointer text-gray hover:text-ink" : "pointer-events-none text-ink"}`}
        >
          <AnimatePresence initial={false} mode="popLayout">
            {loading ? (
              <motion.span key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="flex">
                <CircleNotch size={glyph} weight="bold" className="motion-safe:animate-spin" />
              </motion.span>
            ) : (
              <motion.span key="search" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="flex">
                <MagnifyingGlass size={glyph} weight="bold" />
              </motion.span>
            )}
          </AnimatePresence>
        </span>

        {/* The field is always there, so opening can focus it in the same tap; folded, it is out of reach. */}
        <motion.div
          initial={false}
          animate={{ opacity: open ? 1 : 0 }}
          transition={reduce ? { duration: 0.1 } : { duration: open ? 0.18 : 0.08, delay: open ? 0.06 : 0 }}
          style={{ paddingLeft: Math.max(glyphLeft + glyph + 8, size) }}
          className={`absolute inset-0 flex items-center gap-2 ${open ? "" : "pointer-events-none"}`}
        >
          <input
            ref={input}
            id={inputId}
            name={name}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={text}
            placeholder={placeholder}
            aria-label={ariaLabel}
            aria-keyshortcuts={shortcut || undefined}
            aria-describedby={`${uid}-hint`}
            tabIndex={open ? 0 : -1}
            aria-hidden={open ? undefined : true}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => {
              if (!open) setOpen(true);
            }}
            className="h-full min-w-0 flex-1 bg-transparent text-row text-ink outline-none placeholder:text-gray disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
          />
          <AnimatePresence initial={false} mode="popLayout">
            {showKey && (
              <motion.kbd
                key="key"
                aria-hidden
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                transition={pop}
                className="inline-grid h-5 min-w-5 shrink-0 place-items-center rounded-sm bg-white px-1 font-sans text-meta leading-4 font-medium text-gray shadow-line pointer-coarse:hidden"
              >
                {shortcut}
              </motion.kbd>
            )}
            {showCount && (
              <motion.span
                key="count"
                aria-hidden
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                className="shrink-0 text-meta leading-4 whitespace-nowrap text-gray tabular-nums"
              >
                {resultsLabel(results ?? 0)}
              </motion.span>
            )}
          </AnimatePresence>
          {open && (
            <motion.button
              type="button"
              aria-label="Close search"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={pop}
              onMouseDown={(e) => e.preventDefault()}
              onClick={close}
              style={{ width: size, height: size }}
              className="grid shrink-0 place-items-center rounded-full text-gray outline-none transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-blue"
            >
              <X size={glyph - 2} weight="bold" aria-hidden />
            </motion.button>
          )}
        </motion.div>

        {!open && (
          <button
            ref={button}
            type="button"
            aria-label={ariaLabel}
            aria-keyshortcuts={shortcut || undefined}
            disabled={disabled}
            onClick={openAndFocus}
            className="absolute inset-0 rounded-full outline-none before:absolute before:inset-0 before:rounded-full before:bg-ink before:opacity-0 before:transition-opacity enabled:hover:before:opacity-[0.04] enabled:active:before:opacity-[0.08] disabled:cursor-not-allowed"
          />
        )}
      </motion.div>
      <AnimatePresence>
        {open && panel && (
          // A press on the panel keeps the caret in the field (so an empty search does not fold before the tap lands);
          // the tap itself still reaches the row.
          <motion.div
            key="panel"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }}
            transition={pop}
            onMouseDown={(e) => e.preventDefault()}
            className="absolute inset-x-0 z-10 origin-top"
            style={{ top: size + 8 }}
          >
            {panel}
          </motion.div>
        )}
      </AnimatePresence>
      <span id={`${uid}-hint`} className="sr-only">
        Escape closes the search.
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {said}
      </span>
    </div>
  );
}
