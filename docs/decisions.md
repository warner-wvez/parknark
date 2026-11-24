# Decisions

Short entries, newest last. Each one is a decision that should outlive the session it was made in.
The full log with test numbers lives outside the repo (decisions log, 2026-11-23 to 2026-11-24).

## 2026-11-23 to 2026-11-24: what ParkNark is

- **One question:** the chance of a ticket while illegally parked on a block, and the quiet
  ticketing hours. ParkNark never says "you can park here."
- **Own repo,** reading Ora's published ticket files by URL. Ora is not changed.
- **History starts 2026-08-08.** The source is assumed to hold every ticket from then on.
- **The percent:** share of past days like today (weekdays, Saturdays, or Sundays, holidays
  out) on which any ticket was written on the block inside the user's window, pulled toward the
  blocks within 300 m with m = 20. Tuned on history only, then frozen.
- **Only matching history:** day group and season (no street sweeping tickets outside April to
  November). All of it, no recency cut: tests showed fewer days means less accuracy.
- **Quiet ticketing hours** are a stretch of start times, never one quietest hour.
- **The bar:** within 5 points in every range with 100 or more cases; "these are quiet ticketing
  hours" right 9 times out of 10. Final test on 14 fresh days around December 7.

## 2026-11-24: build

- **Holidays** come from the City Clerk's 2026 closings list: 13 days. Election Day (Nov 3) is
  not on it and stays in the history; it ran 4,983 tickets against 5,990 to 7,056 on nearby
  Tuesdays.
- **Address cleaner:** a direction glued to the street ("ELAKE ST") is split off only when the
  split form is a street the files already hold. Streets with no name (`675 N ST`) and blank
  addresses are unreadable: 1.21% of tickets on 2026-11-24.
- **Windows past midnight** run into the next morning. A night whose next morning is not in the
  files yet is not counted.
- **Raw files** are kept per version under their fingerprint, so late changes to recent days can
  be measured.
- **The app's math** runs in the browser so any start time and stay works. Python publishes
  check cards, and the app's math must reproduce them.
