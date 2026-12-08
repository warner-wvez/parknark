# ParkNark

What are the chances of getting a parking ticket while illegally parked on a Chicago block, and
when are the quiet ticketing hours? ParkNark answers with a percent, the evidence behind it,
and nearby blocks that are quieter. It never says "you can park here." It reports how often
officers ticketed a place and which rules people were ticketed for there.

## Status

| Step | What it does | State |
|---|---|---|
| 1. Repo skeleton | Settings, tests, commit gate, docs | Built 2026-11-24 |
| 2. Numbers for one block | Ora's ticket files in, the chance for one block out | Built 2026-11-24 for 200 E Ohio St |
| 3. One card on the map | The card on the Illinois map, with Home and Data (the dock until 2026-12-07) | Built 2026-11-24 |
| 4. Widen | Every block, quiet hours, nearby blocks, the stats page, officers | Every block built 2026-11-24; the rest in progress |
| 5. Final test | 14 fresh days, weekdays and weekends | About December 7 |

The repo stays private until the final test passes.

## How the percent works

"Here" is the block of the typed address: the house number rounded down to the hundred, plus
the street. For the user's day group (weekdays, Saturdays, or Sundays, holidays left out), start
time, and length of stay, ParkNark counts the past days on which an officer wrote at least one
ticket on that block inside that window: k of n days. The stated percent pulls that count
toward the blocks within 300 m:

    estimate = (k + 20 x nearby rate) / (n + 20)

The 20 was tuned on history only and frozen. On five unseen weekdays (Nov 16 to 20) the worst
miss among scored ranges was 1.9 points for a 1-hour stay, 1.9 for 10 minutes, and 4.6 for 2
hours, against a bar of 5.0.

## Where the tickets come from

Ora's nightly ticket files, read by URL from `warner-wvez.github.io/Ora/chicago-officers/`.
History starts 2026-08-08. On 2026-11-24 the files held 501,962 tickets from Aug 8 to Nov 22;
1.21% have no readable street and are left off every block.

## Running it

```bash
uv run pytest -q                    # all tests
uv run python -m parknark all       # download, build, check, publish to out/
cd web && npm install && npm run dev   # the app at http://localhost:3000
```

The map key works from `localhost`, not `127.0.0.1`. Put it in `web/.env.local` (see
`web/.env.example`).

## Repo map

| Path | What it holds |
|---|---|
| `settings.toml` | Every knob: history start, holidays, season, stays, 300 m, m = 20, the test bar |
| `parknark/` | The math, one small file per job |
| `tests/` | Tests on small made-up ticket files |
| `out/` | The numbers the app reads; `out/park/` (every block, about 20 MB) is rebuilt by the command and not kept in git |
| `web/` | The Next.js app |
| `docs/decisions.md` | One short entry per lasting decision |
| `raw/`, `data/`, `reports/` | Downloads, in-between tables, one report per run (not in git) |

## License

[PolyForm Noncommercial 1.0.0](LICENSE).

The morphing text in the city line is adapted from [Magic UI](https://magicui.design)'s
MorphingText (MIT license). The dotted charts, their canvas loop, and the springing figures are
adapted from [Amicro](https://amicro.dev)'s dither charts (MIT license).
