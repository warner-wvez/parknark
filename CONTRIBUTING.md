# Contributing

This is a personal project, so the audience for this file is mostly future me.

## Running it

Python runs through uv only. The Mac's system python3 is not used for this project.

```bash
uv run pytest -q                       # all tests
uv run python -m parknark all          # download, build, check, publish to out/
uv run python -m parknark download     # download only
```

`all` takes about 30 seconds. The first run downloads about 29 MB from Ora's site; later runs
fetch only the days Ora may still change (the last 7) and any day not yet in `raw/`.

A failed check prints `STOPPED:` with the reason, exits 1, and leaves `out/` as it was. The
checks: a missing or empty day file, a ticket type the source does not list, more than 5% of
addresses unreadable, a percent outside 0 to 100.

### The app

```bash
cd web
npm install                            # first time
npm run dev                            # http://localhost:3000 (never 127.0.0.1: the map key refuses it)
npm run typecheck                      # TypeScript
npm run lint                           # ESLint
npm test                               # the app's math against Python's check cards in out/
```

`npm test` needs a fresh `out/` from `uv run python -m parknark all`. `web/.env.local` holds
`NEXT_PUBLIC_MAPTILER_KEY`; `web/.env.example` shows the shape. If `npm install` fails with
EACCES in `~/.npm`, add `--cache "$TMPDIR/parknark-npm-cache"`.

## Where things go

- **Specs, plans, handoffs, and run notes** go in `docs/superpowers/`, which is git-ignored,
  with a copy in `~/Downloads/`. Never commit them.
- **Decisions that should outlive a session** get one short entry in `docs/decisions.md`.
- **Generated files** (`raw/`, `data/`, `reports/`) are git-ignored. The command rebuilds them.
- **Raw files are never edited.** Each version of a day file is kept under its fingerprint,
  and `raw/manifest.jsonl` records every download.

## House rules

- **No em dashes and no emojis,** anywhere. Commas, colons, and periods.
- **No AI tool is named** in any file, comment, credit line, or commit. A test enforces it.
- **Rules are frozen before measuring.** The final test uses fresh days never looked at.
- **Every number shown traces to a count** ("X of N days") and ties out.
- **Only history that matches the user's situation:** day group and season. All of it, no
  recency cut.
- **A math change comes with a test** worked out by hand, not recomputed the way the code does.

## The app (`web/`)

- **Page components only put pieces together:** load the data, pick the error view, place the
  components. The work lives in small components that each do one job.
- **Data loads outside components,** in the page or one loader file per feature.
- **Folders by feature:** `features/<name>/` holds that feature's components, hooks, types,
  constants, and data loading, so a feature can be lifted out whole. `features/shared/` holds
  shared UI (`components/ui`) and shared hooks; `lib/` holds helpers with no UI.
- **Hooks:** `useReducer` with a typed loading, error, or ready state so impossible states
  cannot happen; custom `useX` hooks to keep logic out of components; context in its own file
  behind a `useXContext` hook instead of passing props through many layers; `useRef` for the
  map and DOM nodes; `useLayoutEffect` only to place something before paint; abort fetches on
  cleanup.
- **Design:** typography is Ora's; colors, corners, shadows, and borders come from the Notion
  files, in one theme file. No design generation tools. Screens are checked against every law
  on lawsofux.com and screenshotted on phone and computer before they count as done.

## Commit messages

The repository carries a copy of the commit message gate at `.githooks/commit-msg`.
Enable it once per clone:

```bash
git config core.hooksPath .githooks
```

Write every message with the `commit-voice` skill. A title is a sentence in the
imperative, capitalized, no trailing period, under 70 characters. The body explains why,
wrapped at 80. Never use `--no-verify`.
