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
  check cards, and the app's math must reproduce them (`npm test` in `web/`). When no nearby
  block has enough history, the app shows no estimate, where Python would use a citywide rate.
- **Address search** matches the ticket files' own addresses, because MapTiler's search returns
  Chicago streets without house numbers. MapTiler is used for place names only, inside Illinois.
- **Map key:** Ora's MapTiler key answers from `localhost` and refuses `127.0.0.1`. A public
  host needs its address added to the key, or its own key.
- **Next.js writes no AGENTS.md** (`agentRules: false`), so no file for coding agents lands in
  the repo. MapLibre's worker is copied into `public/maplibre/` before dev and build, because the
  bundler does not follow MapLibre's own worker path.
- **Late changes:** days that came through Ora's nightly pull (Nov 16 to 20) changed 0% to 2.6%
  after their first pull. The large jumps (Nov 12 to 15, up to 48%) came from Ora's one-time
  backfill on Nov 17. No weekend day has aged 7 days in the nightly flow yet; check again around
  Dec 1 before fixing the final test date.
- **Laws of UX pass (step 3):** stay buttons, time links, and the close button are 44 px tall on
  phones (Fitts); the latest-tickets list carries the same blue dot as the map (uniform
  connectedness); the map keeps the picked block in the part the panel does not cover. With
  Ora's eight sizes, the percent tops out at 20 px (24 on phones).

## 2026-11-24: step 3 review fixes

- **Folders:** `web/src/features/<name>/` per feature, with shared UI in
  `features/shared/components/ui` (the shadcn folder name, no shadcn components yet) and helpers
  with no UI in `lib/`. The page component loads the data and works out the card once; the card
  parts only show it.
- **Plain ticket names:** the card shows the city's 48 ticket types in plain words
  (`ticket-names.ts`, keyed by the city's own wording). An unlisted type falls back to the city's.
- **Search is forgiving:** "204 E Ohio" and "204 Ohio St" both find 204 E Ohio St. "Not ready
  yet" shows only after Enter, never while typing.
- **Ignore lines** for `raw/`, `data/`, and `reports/` are anchored to the repo root. Unanchored,
  `data/` hid the app's `data` folders from git and from Tailwind.
- **Map limits** are Illinois's own corners. A rectangle still shows slivers of the states next
  door; the map carries Illinois tickets only.
- **Not yet placed in the plan:** the meter rule ("the meter is free now") from the math section.
  It belongs in step 4 with the other card additions.

## 2026-11-24: the first screen shows a percent

- **Opens on an example:** the home screen opens on the ready block's busiest address (205 E
  Ohio St), starting now, for 1 hour, so the first thing on screen is a percent. A line under the
  address says it is an example and points to the search. The line goes away once the user picks
  a spot. When step 4 makes every block ready, the example needs a new rule for which block.
- **One answer, one proof line, the rest folded:** the card reads top to bottom as the percent,
  the stay picks and start time that change it, and the one count the percent is built on ("35 of
  72 weekdays"). How the percent was worked out, the rules people were ticketed for, and the
  latest tickets are closed rows. Each row names what is inside it ("Most common ticket: Meter
  ran out (downtown)"), so the main fact shows without opening it. "Little history here" stays
  in view because it changes how far to trust the number.
- **Shorter controls:** the five stay picks share one row of equal widths, and the start line
  says "Starting now: 10:30 AM" (now is always today). On a phone the first screen now shows the
  percent, the controls, the proof line, and the first closed row without scrolling.

## 2026-11-24: the whole city first, and how it works

- **North star for the look and flow:** "if Riley Walz designed this." Each call below cites a
  pattern that shows up across his 30 walzr.com projects (my notes on them stay outside the
  repo, with the other research).
- **The city line:** the panel opens on what Chicago made in parking tickets over the newest
  day, 3 days, and 7 days in the files ("Chicago made $70,425 in parking tickets on Sunday, Nov
  22."), with the ticket count under it. Hovering the line steps through the three; a tap or
  Enter on the dates does the same. His pattern: the whole first, as a sentence with a number,
  then one case beside it (the example spot).
- **"Made" (Warner's call, Nov 24):** the line says "Chicago made $70,425 in parking tickets".
  The dollars are fines as written on the tickets, and many are never paid or are thrown out, so
  the "How does this work?" door says so: "Dollar amounts are fines as written, not money the
  city collected."
- **"Yesterday" only when it is true:** Ora's files run a day or two behind. The line says
  "yesterday" and "in the last 3 days" only when the newest day in the files is yesterday in
  Chicago; otherwise it gives the dates. On Nov 24 the newest day was Sunday, Nov 22.
- **Right now:** "Right now officers usually write about 660 an hour" is the citywide average
  for this hour over past days like today (same day group, holidays left out, street cleaning
  left out outside its season). It is an estimate from history, not live data.
- **Size of the work and the door:** "I read all 501,962 tickets from Aug 8 to Sunday, Nov 22"
  (Warner's approved wording) doubles as the freshness stamp. "How does this work?" opens a
  dialog with where the tickets come from, how the chance is worked out, how it was tested, what
  it cannot see, and "Not affiliated with the City of Chicago."
- **How the blend was tested:** m = 20 was tuned on history only (learn Aug 10 to Sep 18, score
  Sep 21 to Oct 30), then frozen and checked on five weekdays it had never seen, Nov 16 to 20.
  The worst miss among scored ranges was 1.9 points for a 1-hour stay, 1.9 for 10 minutes, and
  4.6 for 2 hours, against a bar of 5.0. Without the blend it was 4.4, 8.5, and 7.0. Chances of
  50% and up were not scored.
- **Shareable links:** the address bar carries the spot, the stay, and a picked start time
  (`?at=204+E+Ohio+St&stay=240&when=2026-11-24T13:00`). The example spot and the defaults stay out.
- **Morphing text:** adapted from Magic UI's MorphingText (MIT license). Changed so the caller
  picks the text, the blur scales with the font size (the original is drawn for 40pt text and
  wipes out 17 px letters mid-melt), the filter runs only during the melt so text at rest stays
  sharp, and the width glides so the words after it slide. A fixed line break after the amount
  keeps the sentence from re-wrapping mid-melt.
- **The percent stays the biggest number on the card.** The city line is context; the chance at
  your spot is the answer the app exists for.

## 2026-11-24: impeccable audit fixes

- **impeccable audit:** 14/20 before, 16/20 after (report kept outside git in
  `reports/impeccable/`). Detector: 0 failures on the source and four live screens, run through
  Playwright's bundled Chromium with `--cdp`. Its fix commands are not used: it stays a reviewer.
- **Phones keep the percent on the first screen:** on phones the city line keeps the headline,
  the ticket count, and "How does this work?"; "Right now officers usually write..." and "I read
  all..." show on wider screens only (the door repeats the ticket total). The phone panel is 55%
  of the screen height, up from 52%. The percent now shows on 360 x 640 through 412 x 915; it
  still falls below on a 320 x 568 phone.
- **Headings and keyboard:** the city line is the page's h1. The panel comes before the map in
  the page, so the keyboard reaches the city line, search, and card before the map's controls.
- **Stay buttons under 360 px** read "1 hr", "2 hr", "4 hr" with tighter padding, so all five
  fit at 320 px.
- **Changing numbers sit on the text baseline,** so the count lines up with the words around it
  next to the taller phone tap target.

## 2026-11-24: the city line moves on its own

- **Last 7 and 30 days, in plain words (Warner's call):** the line reads "Chicago made $2,510,005
  in parking tickets in the last 7 days." and "...$9,720,254... in the last 30 days." It
  replaces the 1-day and 3-day steps and the dates. The days end on the newest day in the files
  (Sunday, Nov 22 today); the "I read all..." line and the door give that date. A window longer
  than the history is left out.
- **It runs without hovering:** the line switches every 7 seconds. The dollars and the ticket
  count tick to each new value with Magic UI's NumberTicker (MIT, adapted to framer-motion); the
  days still melt with MorphingText. The ticker needs about 4 seconds to settle on a jump of
  millions, so each value then holds for about 3.
- **Ways to hold it still:** it pauses while the mouse or keyboard focus is on it, stops for good
  once the days are tapped (moving content needs a way to stop, WCAG 2.2.2), and stays on the
  7 days with reduced motion.
- **Dollars in the theme's green** (#14832b, 4.87:1 on white).
- **Update, same day:** the ticker counts for a fixed 2.5 seconds and lands exactly on the new
  number (Warner's ask: within 4 seconds of the days changing). The original's spring was still
  creeping toward the number after 5 seconds. Each value then holds for 4.5 seconds.

## 2026-11-24: every block

- **Squares, not one file per block:** every block with a map point (28,755 of 29,404; the other
  649 have no ticket with a map point) is published in 320 m squares under `out/park/cells/`, about
  20 MB in all. One file per block would repeat each neighbor's tickets in every nearby block's
  file. The app loads the 3 x 3 squares around a spot (at most about 170 KB zipped downtown); a
  square at least as wide as the 300 m nearby distance means those 9 hold every neighbor. Squares
  with no blocks next to ones with blocks get an empty file, so every load answers.
- **Smaller ticket rows:** a ticket is [day, minute, type, address]; each address carries the
  average map point of its tickets, instead of every ticket carrying its own.
- **Street index for the search:** `out/park/streets.json` lists every street's hundreds and their
  centers (236 KB zipped), loaded the first time someone types. A hundred with no tickets yet is
  placed between the nearest hundreds on the same street that have them, so it still gets the
  blocks around it.
- **Citywide stand-in in the app too:** 2,893 placed blocks (10%, mostly quiet) have no busy block
  within 300 m on weekdays. Python stands in the citywide rate for those; the app now does the same
  from `out/park/citywide/<group>-<in|out>.json`, which holds, for every start and stay in 10-minute
  steps, how many busy (block, day) pairs had a ticket. Dividing by blocks x days gives exactly the
  rate Python counts directly, and a test checks the two agree.
- **Parity across the city:** Python publishes check cards for six blocks (the example, the
  busiest block, two quiet residential blocks, one with little history, one with no busy block
  nearby). The app's test rebuilds each from the squares and matches all 360 cards.
- **`out/park/` stays out of git:** it is rebuilt by `uv run python -m parknark all` in about 35
  seconds, and committing 5,000 changing files every night would bloat the history. `npm run dev`
  and `npm run build` copy it into `web/public/park/`.
- **Place search** asks MapTiler for landmarks and neighborhoods only, since typed addresses go to
  the street index; without it, "Wrigley Field" found Wrigley Field Drive downstate first.

## 2026-11-24: quiet ticketing hours

- **Method, as tested:** the longest run of start times, every 30 minutes from 7:00 AM to 9:30
  PM, whose window (the user's stay) had no ticket on the block on any past day like the user's,
  and at least 4 start times long. This is the research's method (busy blocks: the quiet stretch
  was ticketed on 0.38% of check days against 3.74% for the rest of the day; worse than the rest
  on 6.6% of blocks). A single quietest hour was tested and did not work, so it is never shown.
- **What the card says:** "These are quiet ticketing hours: 6:00 PM to 8:30 PM", which runs from
  the first start to the last start plus the stay. That is exactly the stretch with no ticket on
  any of the past days, so the row can say so plainly, and how late to start to fit the stay.
  Longer stays need longer empty stretches, so the hours can shrink or vanish as the stay grows.
- **Busiest hour:** the 1-hour window, over the whole day on the same grid, with a ticket on the
  most days.
- **No row** for a block with little history (fewer than 10 tickets on days like the user's) or
  on a holiday: there is nothing true to say.
- **Proof still to come:** "right 9 times out of 10" is scored in the final test on fresh days.
- **Settings change with the data:** the dev server caches the published settings for hours, so
  restart it after `parknark all` changes their shape.

## 2026-11-24: nearby blocks, and cleaner map points

- **Nearby blocks:** every block within 300 m with enough history of its own (10+ tickets on days
  like the user's, the same rule that makes a block a neighbor), ranked quietest first by its own
  stated estimate for the user's day, start, and stay. The card lists 5. A block with only a few
  tickets ever (often a misread address split off a real block, like "500 NST CLAIR ST") would
  look quiet for no reason, so it is left out.
- **Colors (Warner's pick: red, yellow, green):** Notion's red-600 #e32d14, yellow-500 #ffb110, and
  the theme's green-600 #14832b. Green is at least 5 points lower than the user's block, yellow
  within 5, red at least 5 higher. The 5-point line is the app's own accuracy bar. Colors are dots
  only, never text (yellow on white is unreadable). The dots show on the map while the row is open.
- **Map points that are not curbside:** 12 exact points each hold tickets from 5 or more different
  streets (one holds 339 tickets from 25 streets across the city), 576 tickets in all. Those
  tickets keep their block but lose the point.
- **A block sits at its main cluster:** some tickets are placed miles from their address (400 N
  State St had 145 of 695 points 2 km north). A block's or address's point is now the densest
  ~100 m square of its points, then the average of every point within 150 m of it, instead of the
  average of all points, which landed between clusters. Before the fix, "300 E Walton St" showed
  as 282 m from Randolph; it is 1.9 km.
- **Faster neighbor search:** Python buckets blocks in a grid as wide as the nearby distance, so
  a block's neighbors come from the 3 x 3 buckets around it. The pipeline still runs in about 35 s.

## 2026-11-24: the city line is a glass banner on top

- **First thing people read (Warner's ask):** the city line moved out of the panel into a banner
  across the top, on the same liquid glass as the dock (its bend, highlight, and shadow). On a
  phone the banner sits at the top and the panel at the bottom with the map between; on a
  computer the panel hangs under the banner on the left. The banner fits its content, so there is
  no wide empty middle.
- **More frost for text:** the dock's light frost (3 px blur, 25% white) let map labels read
  through the banner's small gray lines. The banner uses 10 px blur and 60% white; the dock keeps
  the original, since its tiles are solid.
- **Zoom buttons for mouse users only:** on a phone the banner takes the top edge and pinching
  zooms, so the map's +/- buttons show only with a mouse or trackpad.
- **The phone panel is 45% of the screen** (it was 55% with the city line inside it), which still
  shows the percent on the first screen at 375 x 667 and leaves the map room between.
- **Copying the line** no longer picks up the screen-reader text or the melted-away words.
- **Glass moved to shared:** `glass-effect.tsx` and `glass-filter.tsx` now live in
  `features/shared/components/ui/`, since two features use them.

## 2026-11-24: the city line opens as its own screen

- **Opening screen (Warner's ask):** the page opens on the city line alone, in a glass box in the
  middle of the map, with an X. Nothing else shows until it is closed: no search, card, dock, or
  ticket dots. The X, or Escape, closes it, and the same box moves and reshapes into the banner
  in the top-left corner over the search while the panel and dock fade in. Staying one element
  keeps the rotating numbers going through the move. On the opening screen every line shows,
  phones included; the banner keeps its shorter phone form.
- **It shows on every visit,** shared links included, since it is the first statement the app
  makes. Escape closes the top box only, so "How does this work?" closes before the screen under it.
- **A smooth move:** in testing, the map re-centering and the glass's SVG bending filter (drawn
  on the main thread) froze the move for most of its 0.55 seconds. The map now waits until the
  move ends, and the bending filter is off during it; the move runs at about 50 frames a second
  even in a browser with no graphics card.

## 2026-11-24: the opening bento and the Data page

- **Opening screen as a bento grid (Warner's ask):** the city line is the hero tile, ringed by
  tiles for the journeys people come with. About to park: "Will you get a ticket? Check your
  spot" (closes the screen into the search) and the busiest block (closes onto its card).
  Curious about the city: fines since Aug 8, the most common ticket, and the busiest and quietest
  hours, each linking to its section of the Data page. The layout follows 21st.dev's FeatureBento;
  the tiles wear the app's liquid glass and Phosphor icons instead of its gradients and lucide.
  Before the repo goes public, confirm the 21st.dev terms for this layout too (open point 6).
- **Closing:** the tiles fade first (0.15 s), then the hero moves into the corner banner, so the
  tiles never jump while the grid becomes the banner. A link straight to a spot (?at=, from a
  shared link or the Data page) skips the opening screen.
- **The hero's trend line:** fines written each day over the last 30 days, a sparkline under the
  city line, so the hero has no empty middle.
- **Data page (Warner's picks):** one range picker on top (last 7 days, last 30 days, since Aug 8)
  scopes every number below it, as the chart guide requires. How much: four totals plus a line of
  fines per day, with a crosshair and a table. What for: ranked bars (more than 6 types, so bars,
  never a pie). When: a week heatmap, Monday to Sunday by hour, one hue light to dark from
  Notion's blue scale (100 to 800), with a hover readout, arrow keys, a legend, and a table.
  Where: the busiest blocks as a ranked list, each opening its card.
- **The stats file:** `out/stats.json` (about 65 KB) holds every day's tickets and fines by type
  and by hour, and the busiest blocks for each range, so the page can sum any range it offers.
- **Shared code:** the published-file types, the wording helpers, the plain ticket names, and the
  glass moved to `features/shared/`; `src/lib/out.ts` reads out/ for every loader.
- **Animated tile backgrounds (Warner's ask, same day):** each bento tile now has a React Bits
  shader background (Color Bends, Molten Metal, Gradient Waves; MIT + Commons Clause: fine inside
  the app, not to resell the components) in Notion's accent colors, picked by what the tile is
  about: blue for "Check your spot" and the city line, green for money, red and orange for the
  most common ticket, yellow and orange for the busiest hour, purple and pink for the busiest block.
  The small tiles run at full strength on their hue's dark 800 shade with a fade under white text;
  a first try under the frosted glass washed the colors almost to white. The city line keeps a
  light frost, since its green and blue figures would not read on dark color. The shaders draw at
  1x, stop off screen and with reduced motion, and unmount when the bento closes (7 WebGL surfaces
  open, 1 after). Color Bends adds three.js, loaded only with the bento.
- **Bento regrouped (Warner's ask, same day):** the right column is the parking journey (check
  your spot, the busiest and quietest hours, the busiest block); the city story's detail (fines
  since Aug 8, the most common ticket) sits under the city line. The phone reads in the same order.
  With every tile colored, the main tile stands out by a "Where are you parking?" field instead.
- **Audit fixes:** the dock's springy easing is the dock's only; the map's credits stay visible
  over the opening screen; green and blue text on glass over the map use Notion's green-700 and the
  deeper blue (3.8 and 4.1:1 before); the banner's frost is whiter. The purple tile is kept as
  Warner's pick though impeccable flags purple gradients. Report: reports/impeccable/.
- **Each tile answers one question with one focus (Warner's ask, 2026-11-24):** every opening tile
  is laid out like React Bits' Magic Bento (small label, one focus filling the middle, a short title
  below), and the focus is what a person's eye should land on first: the city line's two figures
  (fines and tickets), the search field, the hours chart, the fines figure, the ticket's name, and
  the block's address. Figures and words size themselves to fill their box. Phones stack the tiles
  in one column so no label or figure gets cut. Measured: the content uses 77 to 97 percent of each
  tile's inside; what is left is line spacing and the 44 px tap rows.
- **Charts read point by point:** the city line's daily fines and the hours bars show the reading
  for a day or an hour on hover, touch, or the arrow keys. The tile's link now lies over the tile
  (one link per tile, as before), with a chart above it, so pointing at a chart reads it and the
  rest of the tile still opens.
- **React Bits Pro not bought (Warner's call):** it is paid ($129 one time for the components).
  The free React Bits and Amicro components are used instead.
- **Charts drawn in dots, figures spring (Warner's picks, 2026-11-24):** from a page of 15 free
  options from React Bits and Amicro, Warner picked Amicro's dither look for both charts, Amicro's
  spring count for the city figures, the plain big number for the chance, and no extras. The city
  line's daily fines and the hours bars are now squares on a grid in one color (Notion blue on the
  city tile, white on the hours tile). They shimmer slowly, swell near the pointer, and read point
  by point as before. As in Amicro, the drawing holds still on phones and with reduced motion, and
  stops off screen. The figures spring to each window (stiffness 190, damping 20, mass 0.7) and
  land on the exact number in about 1 second, in place of the 2.5-second count. The daily chart is
  at least 96 px tall so its dots read on a phone; the search field still fits the first phone
  screen. Amicro is MIT licensed.
- **Four Unovis charts (Warner's picks, 2026-12-05):** from a page of live options on real tickets,
  each tied to a takeaway in Tableau's "10 Best Practices for Building Effective Dashboards":
  the chance card shows every past weekday as a square under its count (blue for a ticket at the
  user's time, gray for none, a gap for a holiday); the quiet hours row shows one bar per hour with
  the quiet stretch shaded and a line at the user's time; the Data page gets a daily fines line
  under "How much was written", with each city holiday labeled on the chart and a small chart
  below to drag across to pick days (its handles must meet the 44 px tap rule on phones); the
  officer card opens with a timeline of the officer's shifts, and tapping a bar opens that shift.
  Left out, with the PDF's reason: donuts and round bars (gauge-like), chord, flow, network,
  treemap, box plots and two-axis charts (hard to read at a glance). Unovis is Apache 2.0; the six
  parts used add about 85 KB gzipped, to be measured in the load test.
- **Opening screen (Warner's picks, 2026-12-05):** from a page of live options over the real map,
  the opening screen keeps the city headline first with the search right under it (on phones the
  headline gets shorter: both figures side by side, the chart, then the search, so the search lands
  on the first screen of every phone; today it starts 650 px down). Four findings get a tile, each
  said as a sentence with its number, and a tap opens that finding: the most common ticket (1 in 4
  is for an expired plate or temporary tag, opens "What people were ticketed for"), the busiest
  block (0 W Randolph St, 1,284 tickets, opens the map on its chance), the top officer of the last
  30 days (officer 731, $198,005, opens the officer leaderboard; waits on the officer build), and
  when officers write tickets (the dither hours chart, opens the Data page). Tiles keep the five
  colors. On phones the findings are a short list of rows under the search (72 px each), not a
  swipe row. The green "Fines since Aug 8" tile goes: it repeated the headline's money. Next asked:
  a slimmer, standard search bar in place of the tall field (options from shadcn's Input and Input
  Group).
  Later the same day (Warner): the whole grid sits in one white box, the chance panel's white
  with its raised shadow; "How does this work?" moves to an "i" button next to the close button;
  the parts come in one after another (the headline, the search bar, then each finding, 80 ms
  apart, 250 ms each); and the hours chart holds still, with no dot turning on and off.
- **Opening search bar (Warner's picks, 2026-12-05):** from a page of options drawn from shadcn's
  Input and Input Group code, the tall search field becomes ParkNark's own search box, the one the
  tile already opens: 44 px tall, white, 4 px corners, a thin line, a gray magnifier at the left,
  14 px text on computers and 16 px on phones (one search look from the opening screen to the
  map; 44 px meets the tap rule on every device). The bar stands alone, lifted off the map with a
  shadow, with no tile around it: "Will you get a ticket?" goes, and the placeholder carries the
  ask. On phones it sits right under the shorter headline and ends about 390 px down; on
  computers it heads the right column, over the hours tile. Tapping it still opens the search
  with the keyboard up.
- **Officers (Warner's picks, 2026-12-05):** from a page of live options on real tickets (officer
  731 and the top 25 of each range), the Data page gets an officer leaderboard under the busiest
  blocks, following the page's time range. Each row reads like Ora's officer list: a plain blue
  circle with the officer's made-up number, the officer and their shift count, and fines over
  tickets stacked on the right. It ranks by fines, with one switch to rank by tickets (in the last
  30 days officer 581 is 2nd by fines and 7th by tickets). Ten rows show, then "Show all" opens the
  rest in place. Tapping an officer opens their totals for the range, with every ticket as a dot
  on the map, then their shifts, with the shift timeline from the Unovis picks on top; tapping a
  shift draws its route, pins numbered in time order as in Ora. No characters, only the number.
  A night shift that runs past midnight stays one shift (Ora split officer 731's 6 PM to 2 AM
  shifts across two dates). The opening screen's top officer tile opens this leaderboard.
- **Charts built (2026-12-05):** the three Unovis picks are in the app. Two calls I made inside
  them, for Warner to check: the Data page's small chart covers every day in the files, and its
  picked days start as the page's range (7 days, 30 days, or all), so dragging changes that one
  chart and its totals line, not the range on top; and when the user's time falls inside the quiet
  stretch, the "Quiet" label moves to the foot of the stretch so "Your time" never covers it.
  The brush handles keep Unovis's thin look and take taps across 44 px through a clear stroke.
- **Opening box on liquid glass (Warner, 2026-12-05):** the box under the opening grid is SakaniUI's
  liquid glass (his pick, https://www.sakaniui.com/docs/glass), vendored as published (MIT) in
  web/src/vendor/sakani with Sakani's own light tokens, and the tint Sakani names for a glass panel
  that holds solid cards (76% white). It refracts the map in Chromium and falls back to Sakani's
  frosted blur in Safari and Firefox. The "i" and close buttons are half their old size (a 22 px
  circle, a 10 px icon), each still a 44 px tap, in a row only as tall as the circles, so the glass
  above the grid is 46 px instead of 72 (his ask: the top border was too big). With the GPU on, the
  live glass costs about 15% of the frame rate on a laptop (49 fps against 58 without the filter).
- **Opening search across the top, from UI Stacks (Warner, 2026-12-05):** the search leaves its
  tile and becomes UI Stacks' Expanding search (MIT, vendored in web/src/vendor/uistacks with its
  license, each file listing what changed for ParkNark): a round button in the glass's top row,
  the same size and look as the "i" and close buttons, that opens across the row up to the "i".
  Open and empty, it lists the five most ticketed blocks of the last 30 days, with their tickets
  and fines, to tap. Typing searches every ticketed street and, for a place name, MapTiler, as the
  map's search does. Full address search needs no new building; intersections (the ticket data has
  no cross streets) and the most ticketed single addresses or whole streets (only the top 10
  blocks of each range are published today) would each need a new export.
- **Findings plain on the glass (Warner, 2026-12-05):** the moving and colored backgrounds behind
  the findings go ("the text and graphs will be sitting on liquid glass anyway"). On the glass the
  white text turns ink and the chart dots blue. This replaces the earlier five-color backgrounds.
- **UI Stacks' glass is ParkNark's glass (Warner, 2026-12-05):** in place of SakaniUI's liquid
  glass, two layers from UI Stacks' Glass look (theme.css): the card, white at 68%, and the
  overlay, white at 78% with a deeper shadow, both frosting what is behind them. Glass on glass:
  a list or menu that opens over cards is the overlay layer, and a card with focus or an open menu
  in it rises over the cards beside it, so its menu is never covered. Each box of the opening grid
  sits on its own card, on the grid's card (his ask: each box separated and cleaner); a card on a
  card skips the blur, since only a flat fill is behind it.
- **Search states and the map's search (Warner, 2026-12-05):** while a search looks, the list
  shows UI Stacks' Skeleton rows; with nothing found, or the street list or place search not
  answering, UI Stacks' Empty state says what to try, with "Clear search" or "Try again". The
  map panel's search becomes UI Stacks' Search input in ParkNark's search box, with a Recent list
  of the last five spots picked, kept only on the device, and Cmd+K to reach it on a computer.
- **Search closing motion (Warner, 2026-12-05):** matched to UI Stacks' own demo, recorded frame
  by frame: the search stays a round pill while it grows and folds (it had squared its corners),
  its list fades out in about 0.1 s instead of vanishing, and a second tap on the magnifier folds
  it, as in the demo, where the close button sits where the search was tapped. That tap area is
  the whole 44 px circle, so the typed text starts 5 px further right.
- **Round buttons (Warner's picks, 2026-12-05):** from a page of live options in the app, the
  search, "i" and close are 44 px on every device, the search box's height, so the open search
  matches the map's search box (option A, over 36 px with a mouse). The folded search waits at the
  glass's left edge and opens to the right (over waiting beside the "i"): map apps put search at
  the top left, ParkNark's own map does too, and the magnifier stays under the finger.

## 2026-12-05: officer data

- **A shift ends at a gap over 4 hours (Warner's pick, 2026-12-05):** Ora's rule. Across 535,300
  gaps between one officer's tickets since Aug 8, gaps of 8 to 10 hours almost never happen (5),
  and 4 h gives 12,170 shifts with a median of 7 hours and none over 12. Walz's SF shifts agree:
  the longest gap inside any of his 148 shifts is 3 h 28 min. A shift belongs to the day of its
  first ticket and stays whole past midnight. ParkNark's shifts must match Ora's daily.json one
  for one, or the run stops. `[officers] shift_gap_minutes` in settings.toml.
- **Night tickets count on the day they were written, everywhere (Warner, 2026-12-05):** Ora files
  every ticket of a shift under the day it started, so 8,802 tickets written after midnight sat one
  day early, mostly Friday and Saturday nights moving into the weekend in the chance model. Each
  ticket is now placed on its real day: rows before a past-midnight shift's first time, up to its
  last time, are the next day. When the officer also had an early shift that same day (9 of 439
  night shifts), the night shift's ticket count in daily.json fixes how many go to the next day,
  and each goes with the route it continues (nearer last spot); the run report lists the 4 cases
  whose fines still differ from Ora's, which keep Ora's counts and times. A range counts tickets by
  the day they were written and shifts by the day they started, as Walz's leaderboard does.
- **Tickets with no readable officer count (Warner, 2026-12-05):** in every total (the headline,
  its line, the Data page's totals and daily line) and as their own row in the rankings: 6,383
  tickets, $429,619 since Aug 8. They have no type, hour or place in Ora's files, so ticket types,
  hours, blocks and the chance leave them out, and a ticket type's share is of the tickets whose
  type is known. Their count and fines come from daily.json's totals minus its shifts.
- **A day is fetched again until it has settled (2026-12-05):** Ora re-pulls the last 7 days each
  night, so a copy taken inside that window can change. Nov 16 to 22 had been copied Nov 24 and
  never fetched again while Ora changed Nov 18 to 22. A day is now fetched again until its copy
  was downloaded at least 9 days after the day.
- **Officer files (2026-12-05):** split like Walz's, so nothing loads before it is needed:
  `park/officers.json` (13 KB, every officer's fines, tickets and shifts in each range, loaded
  early), `park/officers/<n>.json` (one officer's totals, shifts and a map point per ticket,
  loaded on tap; median 35 KB, largest 241 KB), and `park/officers/<n>/<day>-<HHMM>.json` (one
  shift's tickets, loaded when the shift is opened; median 2 KB). Python's own sums go in
  `officer-checks.json`, beside checks.json as address-checks.json is, and the web test ties
  them out against meta.json, stats.json and every officer file.

## 2026-12-06: officer leaderboard, button states, failures

- **Officer leaderboard (Warner's picks, 2026-12-05 and 12-06):** UI Stacks' Leaderboard (MIT) on
  the Data page, under the busiest blocks, with Ora's officer row: a blue circle with the officer's
  made-up number, the officer and their shift count, fines over tickets on the right. It follows
  the page's range, ranks by fines with one switch to rank by tickets, shows ten and opens the rest
  in place. From the 12-06 picks page: gold, silver and bronze medals from theme colors (each
  passes 4.5:1 for its rank number); the tickets with no readable officer sit in their place by the
  same ranking as one unranked row, "Unknown officer" (as Second City does), and a tap on it opens
  a one-line note under it; an arrow with the places moved since the same length of time just
  before (none for "Since Aug 8", which has nothing before it); the list runs across the page on a
  computer. The rank column is a CSS subgrid, so each rank stays on its row's line when the note
  opens. "How does this work?" says where those tickets go.
- **Range and rank buttons are 44 px on any touch screen (Warner's pick, 2026-12-06):** iPads too,
  as the round buttons are; 36 px with a mouse. This closes step 1's iPad sweep failures.
- **Button states (Warner's picks, 2026-12-06):** on a computer a hovered control takes a faint
  gray tint (ink at 4%, the search bar's own hover); a pressed control shrinks to 97%, unless the
  visitor asked for reduced motion; the search bar's keyboard focus is the app's blue ring. Three
  utilities in globals.css carry it: `pn-tap` (controls with a box of their own), `pn-tap-band`
  (rows with no side padding: the tint reaches 6 px past each side) and `pn-tap-text` (text links:
  a 28 px band behind the words). The dock and the search bar keep their own. Buttons show the
  hand cursor again (Tailwind 4 had set the arrow).
- **Every screen has a fallback (audit, 2026-12-06):** a browser without WebGL gets a note in
  place of the map, not a crash; a block's tickets, the city's numbers and the chart code each show
  "did not load" with Try again, and a failed download is dropped from the cache so Try again
  fetches it again; each chart, list, the map and the spot card sit in their own error boundary,
  so one broken part leaves the rest of the page working. Report:
  `reports/impeccable/AUDIT-1206-states-and-fallbacks.md`.
- **Unused code deleted (Warner, 2026-12-06):** the three React Bits shader backgrounds, SakaniUI's
  liquid glass and glass-filter (about 2,600 lines) had no caller after the glass and bento picks,
  and three.js went with them.

## 2026-12-06: the officer card on the map

- **Opening an officer (step 3):** a tap on a leaderboard officer opens their card on the map page,
  in the panel where the spot card sits, with the range the leaderboard showed. The card shows their
  tickets, fines and shifts in the range, when they usually start and end, the shift timeline on
  top (Warner's pick, 2026-12-05) and the shift list under it, and every ticket as a dot on the map.
  A bar or a row opens a shift: its tickets newest first, and its route on the map in Walz's three
  beats (numbered pins, the line about 250 ms later, the map fits about 400 ms in). A row and its
  pin light together. Closing returns to the spot card.
- **The address holds the view:** `?officer=731&range=30`, plus `&shift=2026-12-04-1701`. Opening a
  shift from the list adds a history entry, so the phone's Back returns to the list; the arrows and
  close do not add one. Escape steps back once. The leaderboard row is a plain link: the map page
  reads its address as the document loads, and Next's in-app move would render it first.
- **Edge cases:** a number no officer has says so and links to the Data page; a range with no
  tickets (an old link) says so with the latest shift's day and links to all their shifts; a stale
  shift or range in the address is tidied; tickets with no map spot are gray and say "not on the
  map".
- **Calls made inside the picks:** fines in ink, as on the leaderboard (the demo had green); all
  timeline bars blue in the range view; a line saying how many tickets have no spot on the map.
- **Taps on touch screens:** every control that grew to 44 px below 640 px wide now grows on any
  touch screen too (iPads), as the range buttons did in step 2.
- **Open for Warner:** a rank line on the card (the checklist's "a number needs context"), and the
  long card for a busy officer since Aug 8 (66 shifts in both the timeline and the list). Both go on
  the step 5 picks page. Report: `reports/impeccable/AUDIT-step3-2026-12-06.md`.

## 2026-12-07: the officer card picks, one panel, and Home and Data

- **The officer card (Warner's picks, 2026-12-06):** a trail on the card's first line ("Officers >
  Officer 731 > Fri, Dec 4", UI Stacks' Breadcrumbs; "Officers" is a plain link back to the
  leaderboard in the same range); the rank under the name ("1st of 193 officers by fines"), which
  follows the leaderboard's switch through `&by=tickets` in the address (fines, the leaderboard's own
  order, is never written); on one shift the card's header and then the sort stay in view while the
  tickets scroll; the tickets sort Newest, Oldest or By type (grouped under each type, the most common
  first), keeping their time-order numbers so they still match the route's pins; the shift list shows
  the 10 newest, then "Show all N shifts".
- **On phones, one slim bar (his pick, 2026-12-07):** the header and the sort covered 73 to 90% of a
  phone's ticket list, so on phones only the sort stays, as one bar that names the officer and the day.
- **Calls made inside the picks:** "the map" kept together so "map." never sits alone on a 320 px
  phone; the stuck bands run edge to edge across the panel's 16 px sides with a thin line under the
  lowest one; once the list is open the button reads "Show the 10 newest"; on the glass panel a stuck
  band turns white once rows pass under it, since Chromium's backdrop-filter on a sticky band does not
  frost its own scroller's rows (tested 2026-12-07). White until he picks that look.
- **Text sizes (Data page pick 7, 2026-12-06: "theme.css sizes"):** tailwind-merge read theme.css's
  sizes (text-meta, text-ctl and the rest) as colors and dropped one whenever a color class came after
  it. `cn` now names them as sizes.
- **Home and Data replace the dock (Warner, 2026-12-07):** on phones a white bar at the bottom with two
  tabs, as on Walz's sf-parking (an icon over its label, the current one blue and filled); on tablets
  and computers Home and Data sit side by side above the search, spanning its 348 px (shadcn's
  navigation-menu on Radix, in the range buttons' look); on the Data page they sit above the title (his
  pick A). The dock's springy curve went with it.
- **One panel (Warner, 2026-12-07):** the city line is the panel's first line, on the same glass as the
  search and the card. It holds only "Chicago made $N in parking tickets in the last 7 days": the
  ticket count, the hourly rate, the history line and "How does this work?" are gone, since the opening
  grid holds them and its "i" opens the explainer. The days button keeps the longer label's room, so
  the panel never changes size as the days change.
- **The phone sheet (his pick, 2026-12-07, Walz's sf-parking as the guide):** the panel sits on the tab
  bar with no gap and drags between three heights: the handle and the city line; that plus 45% of the
  screen, where it opens (the room the card had before; Walz's 50% would leave an iPhone 13 about 160
  px for the search and the card); and 90% of the screen, as Walz. It follows the finger, then settles
  on the nearest height in 0.3 s, as Walz. The handle is also a 44 px button stepping through the
  heights (WCAG 2.5.7). Keyboard focus below the city line raises a low sheet first (WCAG 2.4.11). The
  map's credits ride above the sheet.
- **Found and fixed:** the Data page's screen-reader labels let the page itself scroll about 2,800 px
  into blank white; the page now holds them (`relative` on main).
- **Open for Warner:** the handle's pill is 2.17:1 against the glass (WCAG asks 3:1); whether a route
  pin tapped while the sheet is low should raise it; the stuck bands' look. Report:
  `reports/impeccable/AUDIT-stepA-2026-12-08.md`.

## 2026-12-08: the Data page redo

- **Order and grid (Warner's picks, 2026-12-06):** totals first, then the opening grid's order:
  what for, where, officers, when, each day, so a tap on a finding lands on its section in the same
  order. Second City's margins and grid (his "follow the same margin style"): a column up to 1,280
  px with 32 px sides (16 px under 768 px), sections 24 px apart, totals 1 across on phones, 2 from
  768 px and 4 from 1,280, what for beside where from 1,280, officers and the daily line full width.
  At 1440 that leaves 112 px each side instead of 296. The week heatmap stays (his pick).
- **A paragraph over the totals (his picks):** two sentences with the numbers in bold: how much, the
  comparison with the same number of days just before, the top type and the busiest day, as "In the
  last 7 days, officers wrote 19,660 tickets with $1,528,170 in fines, 17% more than the 16,848
  tickets from Nov 21 to 27. 41% were for an expired plate or temporary tag, and Thursday was the
  busiest day." It names what it is compared with, gives the count beside the percent, and never
  says why. "Since Aug 8" has nothing before it, so no comparison there. All of it is sums over the
  day rows in stats.json (no new file); `summary.test.ts` adds every figure up again from the rows
  and ties it to meta.json, officers.json's earlier ranges and officer-checks.json.
- **Section titles (his pick):** a bold topic title, then the finding in one sentence ("41% of
  tickets were for an expired plate or temporary tag."), then the gray line that says what is
  counted, where there was one.
- **The route composes:** the page's layout moved from `features/stats/components/stats-page.tsx`
  to `app/data/data-page.tsx`; the sections stay in features/stats and features/officers. The
  daily line's section gets its own id, `#each-day`; `#money` is now the paragraph and the totals.
- **Calls made inside the picks:** over more than a week the busiest day reads as "Thursdays were
  the busiest days" (an average of each weekday, holidays left out, as the heatmap); the paragraph
  is 56ch wide, since 75ch held 95 to 100 characters a line and his pick says 75 at most; when what
  for and where stack under 1,280 px they sit 24 px apart, as sections do; the officers' finding
  follows fines, the leaderboard's own order.
- **Audit fixes:** the daily chart's line over the chart names only its days until a drag picks
  others, so the totals are said once, at the top; on phones a busiest block's reading ("66 tickets,
  $5,360") goes under its bar instead of breaking over two lines beside it; the heatmap's "Show as a
  table" is 44 px tall on touch screens (it was 36); the sticky range band spans the column on
  tablets and computers too (it was only as wide as its buttons, so text scrolled past half hidden
  beside it), the buttons keeping their width; a screen reader hears the paragraph change with the
  range.
- **Where Thanksgiving is labeled (his pick, 2026-12-08):** the daily line also draws the days the
  range is compared with, light blue before the range's blue, so in "Last 7 days" it runs Nov 21 to
  Dec 4 and Nov 26 carries its "Holiday" note; "Last 30 days" runs from Oct 6; "Since Aug 8" has
  nothing before it. The small chart's drag starts on all the days the line shows, and the table
  lists them.
- **Open for Warner:** how the findings and the days over the daily chart stand out (he found them
  reading as fine print; picks page in `~/jobze-runs/parknark-hierarchy-2026-12-08/picks/`), which
  also settles the light blue line's contrast (1.7:1 on white, under the 3:1 asked of chart marks).
  Also seen: on a 320 px phone "since Aug 8", two blocks' readings still run onto two lines; and the
  heatmap's table is 438 px wide, so on phones it scrolls sideways inside its box (older than this
  work). Report: `reports/impeccable/AUDIT-stepB-2026-12-08.md`.
