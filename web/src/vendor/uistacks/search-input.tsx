"use client";

/**
 * UI Stacks' Search input (https://uistacks.dev/components/search-input, a free component, MIT
 * license, Copyright (c) 2026 Meya Lab Studio; see LICENSE next to this file), for the search on the
 * map's panel (Warner's pick, 2026-12-05). ⌘K (Ctrl K) focuses it from anywhere; it has a clear
 * button and a spinner while results load; on focus a Recent list opens: the arrow keys move
 * through it, Enter picks, Delete or the × removes one, and Escape closes the list, then clears the text.
 *
 * Changes from the original:
 *  - framer-motion and Phosphor's icons in place of motion/react and Lucide;
 *  - ParkNark's search box: 44 px tall, white, 4 px corners, a thin line, a gray magnifier, ink
 *    text, ParkNark's blue focus ring; the keycap shows only with a mouse or trackpad;
 *  - the Recent list is the glass overlay layer (theme.css) and its rows and × are 44 px on phones;
 *  - Recent holds what the parent puts in it (the spots someone picked), so a typed search that
 *    finds nothing is not kept: `onRemoveRecent` in place of `onRecentChange`, and a pick from
 *    Recent goes to `onPickRecent`;
 *  - Recent shows while the field is empty; once typing starts, the parent's results take over.
 */
import { useEffect, useId, useImperativeHandle, useRef, useState, useSyncExternalStore, type KeyboardEvent, type Ref } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CircleNotch, Clock, MagnifyingGlass, X } from "@phosphor-icons/react";

const noSubscribe = () => () => {};
/** Reduced motion, read only after hydration so the server and the first client render match. */
function useReduce() {
  const prefers = useReducedMotion();
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return hydrated && Boolean(prefers);
}
/** Apple keyboards show ⌘; others show Ctrl. The server renders ⌘ and the client corrects it after hydration. */
function useIsMac() {
  return useSyncExternalStore(
    noSubscribe,
    () => /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent),
    () => true,
  );
}

export interface SearchInputHandle {
  focus: () => void;
  /** Opens or closes the Recent list without moving focus (for a scripted tour). */
  setOpen: (open: boolean) => void;
  /** Highlights a Recent row by index (-1 for none), as the arrow keys do. */
  setActive: (index: number) => void;
}

export interface SearchInputProps {
  value: string;
  /** Every keystroke. */
  onValueChange: (value: string) => void;
  /** Enter in the field, with the trimmed text. */
  onSearch?: (query: string) => void;
  /** Recent picks, newest first. */
  recent?: string[];
  /** A pick from Recent. */
  onPickRecent?: (item: string) => void;
  /** Delete or the × on a Recent row. */
  onRemoveRecent?: (item: string) => void;
  /** How many Recent rows show (5). */
  maxRecent?: number;
  /** Swaps the search glyph for a spinner while results load. */
  loading?: boolean;
  /** The letter that focuses the field with ⌘ or Ctrl (k). False turns the shortcut and its keycap off. */
  shortcut?: string | false;
  placeholder?: string;
  disabled?: boolean;
  /** The list's heading. */
  recentLabel?: string;
  /** Imperative focus / setOpen / setActive. */
  ref?: Ref<SearchInputHandle>;
  name?: string;
  id?: string;
  /** Names the field (Search). */
  "aria-label"?: string;
  /** The id of the results list the field controls. */
  resultsId?: string;
  className?: string;
}

const spring = { type: "spring", stiffness: 520, damping: 34 } as const;

export function SearchInput({
  value: query,
  onValueChange,
  onSearch,
  recent = [],
  onPickRecent,
  onRemoveRecent,
  maxRecent = 5,
  loading = false,
  shortcut = "k",
  placeholder = "Search",
  disabled = false,
  recentLabel = "Recent",
  ref,
  name,
  id,
  "aria-label": ariaLabel = "Search",
  resultsId,
  className = "",
}: SearchInputProps) {
  const uid = useId();
  const inputId = id ?? `${uid}-input`;
  const listId = `${uid}-list`;
  const reduce = useReduce();
  const mac = useIsMac();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpenRaw] = useState(false);
  const [active, setActive] = useState(-1);
  const [focused, setFocused] = useState(false);
  const [said, setSaid] = useState("");

  const rows = query.trim() ? [] : recent.slice(0, maxRecent);
  const showList = open && rows.length > 0 && !disabled;
  const hot = active >= 0 && active < rows.length ? active : -1;

  const setOpen = (next: boolean) => {
    setOpenRaw(next);
    if (!next) setActive(-1);
  };

  const pick = (item: string) => {
    onPickRecent?.(item);
    setOpen(false);
  };
  const remove = (item: string) => {
    const i = rows.indexOf(item);
    onRemoveRecent?.(item);
    setSaid(`Removed ${item} from ${recentLabel.toLowerCase()}`);
    // the highlight stays on the row that slides into its place
    if (hot >= 0) setActive(Math.min(i, rows.length - 2));
    input.current?.focus();
  };
  const clear = () => {
    onValueChange("");
    setActive(-1);
    setOpenRaw(true);
    input.current?.focus();
  };

  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    setOpen,
    setActive: (i: number) => {
      setOpenRaw(true);
      setActive(i);
    },
  }));

  // ⌘K / Ctrl K focuses the field from anywhere on the page.
  useEffect(() => {
    if (!shortcut || disabled) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === shortcut.toLowerCase()) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpenRaw(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut, disabled]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // An IME is still composing (Enter picks a candidate, Escape drops it): the keys belong to it.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const k = e.key;
    if ((k === "ArrowDown" || k === "ArrowUp") && rows.length > 0) {
      e.preventDefault();
      if (!showList) {
        setOpenRaw(true);
        setActive(k === "ArrowUp" ? rows.length - 1 : 0);
        return;
      }
      const n = rows.length;
      setActive(hot < 0 ? (k === "ArrowDown" ? 0 : n - 1) : (hot + (k === "ArrowDown" ? 1 : -1) + n) % n);
    } else if (k === "Enter") {
      e.preventDefault();
      if (showList && hot >= 0) pick(rows[hot]);
      else if (query.trim()) onSearch?.(query.trim());
    } else if (k === "Escape") {
      // first Escape closes the list, the next clears the text, the next leaves the field
      if (showList) {
        e.preventDefault();
        setOpen(false);
      } else if (query) {
        e.preventDefault();
        onValueChange("");
      } else input.current?.blur();
    } else if (k === "Delete" && showList && hot >= 0) {
      // Delete removes the highlighted recent pick
      e.preventDefault();
      remove(rows[hot]);
    } else if (k === "Tab") setOpen(false);
  };

  const pop = reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 };
  const showKbd = Boolean(shortcut) && !query && !focused && !disabled;
  const keyName = shortcut ? shortcut.toUpperCase() : "";

  return (
    <div role="search" className={`relative w-full ${className}`}>
      <div
        onMouseDown={(e) => {
          if (disabled || e.target === input.current || (e.target as HTMLElement).closest("button")) return;
          e.preventDefault();
          input.current?.focus();
        }}
        className={`flex min-h-11 items-center gap-2 rounded-sm bg-white pr-1 pl-3 shadow-line transition-[background-color,box-shadow] duration-150 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-blue ${
          disabled ? "cursor-not-allowed opacity-50" : "cursor-text"
        }`}
      >
        <span aria-hidden className="relative grid shrink-0 place-items-center text-gray">
          <AnimatePresence initial={false} mode="popLayout">
            {loading ? (
              <motion.span key="loading" initial={pop} animate={{ opacity: 1, scale: 1 }} exit={pop} transition={spring} className="flex">
                <CircleNotch size={18} weight="bold" className="motion-safe:animate-spin" />
              </motion.span>
            ) : (
              <motion.span key="search" initial={pop} animate={{ opacity: 1, scale: 1 }} exit={pop} transition={spring} className="flex">
                <MagnifyingGlass size={18} />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <input
          ref={input}
          id={inputId}
          name={name}
          type="text"
          role="combobox"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label={ariaLabel}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={showList ? listId : resultsId}
          aria-activedescendant={showList && hot >= 0 ? `${uid}-option-${hot}` : undefined}
          aria-keyshortcuts={shortcut ? `${mac ? "Meta" : "Control"}+${keyName}` : undefined}
          aria-busy={loading || undefined}
          disabled={disabled}
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            onValueChange(e.target.value);
            setActive(-1);
            setOpenRaw(true);
          }}
          onFocus={() => {
            setFocused(true);
            setOpenRaw(true);
          }}
          onBlur={() => {
            setFocused(false);
            setOpen(false);
          }}
          onClick={() => setOpenRaw(true)}
          onKeyDown={onKeyDown}
          className="h-11 min-w-0 flex-1 bg-transparent text-row text-ink outline-none placeholder:text-gray disabled:cursor-not-allowed"
        />
        <AnimatePresence initial={false} mode="popLayout">
          {query && !disabled ? (
            <motion.button
              key="clear"
              type="button"
              tabIndex={-1}
              aria-label="Clear search"
              initial={pop}
              animate={{ opacity: 1, scale: 1 }}
              exit={pop}
              transition={spring}
              onMouseDown={(e) => e.preventDefault()}
              onClick={clear}
              className="grid size-9 shrink-0 place-items-center rounded-full text-gray transition-colors hover:text-ink max-sm:size-11 pointer-coarse:size-11"
            >
              <X size={16} weight="bold" />
            </motion.button>
          ) : showKbd ? (
            <motion.kbd
              key="kbd"
              aria-hidden
              initial={pop}
              animate={{ opacity: 1, scale: 1 }}
              exit={pop}
              transition={spring}
              className="pointer-events-none mr-2 inline-flex h-5 shrink-0 items-center gap-0.5 rounded-sm bg-white px-1.5 font-sans text-meta leading-4 font-medium text-gray shadow-line pointer-coarse:hidden"
            >
              {mac ? <span className="leading-4">⌘</span> : <span>Ctrl</span>}
              <span>{keyName}</span>
            </motion.kbd>
          ) : null}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showList && (
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }}
            transition={spring}
            // keeps focus in the field while the pointer picks a search
            onMouseDown={(e) => e.preventDefault()}
            className="pn-glass-overlay absolute inset-x-0 top-[calc(100%+6px)] z-30 origin-top rounded-md p-1.5"
          >
            <div id={`${uid}-heading`} className="px-2.5 pt-1.5 pb-1 text-meta font-semibold text-gray">
              {recentLabel}
            </div>
            <ul role="listbox" id={listId} aria-labelledby={`${uid}-heading`} className="flex flex-col gap-0.5">
              <AnimatePresence initial={false}>
                {rows.map((r, i) => (
                  <motion.li
                    key={r}
                    id={`${uid}-option-${i}`}
                    role="option"
                    aria-selected={i === hot}
                    layout={reduce ? false : "position"}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: -8, transition: { duration: 0.14 } }}
                    transition={spring}
                    onPointerMove={() => i !== hot && setActive(i)}
                    onClick={() => pick(r)}
                    className={`group/row flex min-h-9 cursor-pointer items-center gap-2.5 rounded-sm pr-0 pl-2.5 transition-colors max-sm:min-h-11 pointer-coarse:min-h-11 ${i === hot ? "bg-ink/5" : ""}`}
                  >
                    <Clock aria-hidden size={16} className="shrink-0 text-gray" />
                    <span className="min-w-0 flex-1 truncate text-body text-ink">{r}</span>
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`Remove ${r}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(r);
                      }}
                      className={`grid size-9 shrink-0 place-items-center rounded-full text-gray transition-[opacity,color] hover:text-ink max-sm:size-11 pointer-coarse:size-11 [@media(hover:none)]:opacity-100 ${
                        i === hot ? "opacity-100" : "opacity-0 group-hover/row:opacity-100"
                      }`}
                    >
                      <X size={16} weight="bold" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <p className="sr-only">Use the arrow keys to move, Enter to pick, and Delete to remove one.</p>
          </motion.div>
        )}
      </AnimatePresence>
      <span aria-live="polite" className="sr-only">
        {said}
      </span>
    </div>
  );
}
