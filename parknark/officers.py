"""Officers: Ora's night-shift filing undone, shifts, the tickets with no readable officer, and the
files the officer leaderboard and the officer view read.

Officer numbers are Ora's made-up numbers. Ora's character names are never read (Warner's pick:
the number only). Real badge numbers never reach Ora's files, so they never reach these.

Ora files every ticket of a shift under the day the shift started, so "00:13" in one day's file can
be 12:13 AM the next day. Ora's daily.json lists each shift with its first and last time; a shift
whose last time is before its first ran past midnight, and its tickets before its first time are on
the next day. ParkNark puts every ticket on its real day (Warner, 2026-12-05) and then works the
shifts out itself, which must match Ora's list exactly.

Tickets with no readable officer (officer 0 at the source) are left out of Ora's day files. Ora's
daily.json keeps, for each day, [tickets with them, fines with them, how many]. They count in the
city totals and in the rankings (Warner, 2026-12-05), and nowhere that needs a time, place or type.
"""

import math
from collections import defaultdict
from datetime import timedelta

from parknark.stops import RunStopped

DAY = 24 * 60


def minutes(hhmm):
    hh, mm = hhmm.split(":")
    return int(hh) * 60 + int(mm)


def shifts_by_start(daily):
    """(officer, start day ISO) -> [(tickets, fines, first minute, last minute)] from daily.json."""
    found = defaultdict(list)
    for officer, rows in daily["shifts"].items():
        for day, n, fines, first, last, *_ in rows:
            found[(int(officer), day)].append((n, round(fines, 2), minutes(first), minutes(last)))
    return found


def crossing_shifts(daily):
    """(officer, start day ISO) -> [(first minute, last minute)] for every shift in daily.json that
    runs past midnight (its last time is before its first)."""
    found = defaultdict(list)
    for key, rows in shifts_by_start(daily).items():
        for _, _, first, last in rows:
            if last < first:
                found[key].append((first, last))
    return found


def place_rows(officer, file_day, rows, starts):
    """For one officer's rows in one day file, which ones were written the next day: the
    after-midnight tickets of a shift that ran past midnight. Ora files them under the shift's
    start day. -> (set of row positions written the next day, list of unsure cases).

    Usually every row before the shift's first time and up to its last time is such a ticket. When
    the officer also had an early shift that same day (officer 203 on Oct 31: 12:10 to 12:55 AM, and
    6:53 PM to 12:15 AM the next night), rows inside the early shift's hours could be either day (9
    of 439 night shifts, 289 tickets, on 2026-12-05). Then the night shift's ticket count fixes how
    many, and each ticket goes with the route it continues: in time order, to whichever shift's last
    spot is nearer. If the fines then differ from daily.json, one swap of two tickets that makes them
    match is tried; a case that still differs is returned as unsure (it keeps Ora's counts and times).
    """
    shifts = starts.get((officer, file_day.isoformat()), [])
    crossing = [s for s in shifts if s[3] < s[2]]
    early = [s for s in shifts if s[3] >= s[2]]
    nxt, unsure = set(), []
    for n, fines, first, last in crossing:
        evening = [i for i, r in enumerate(rows) if minutes(r[1]) >= first]
        tail = [i for i, r in enumerate(rows) if minutes(r[1]) <= last and minutes(r[1]) < first]
        need = n - len(evening)
        if len(tail) == need:
            nxt.update(tail)
            continue
        inside = lambda i: any(f <= minutes(rows[i][1]) <= l for _, _, f, l in early)
        forced = [i for i in tail if not inside(i)]
        loose = sorted((i for i in tail if inside(i)), key=lambda i: (minutes(rows[i][1]), i))
        want = need - len(forced)
        if want < 0 or want > len(loose):
            raise RunStopped(f"officer {officer}, {file_day.isoformat()}: cannot tell which night tickets were the next day")
        night_end = max(evening, key=lambda i: (minutes(rows[i][1]), i))
        ends = {"next": point(rows[night_end]), "same": None}
        chosen, kept = list(forced), []
        # Each early shift starts and ends at its own times, and the night shift ends at its own:
        # one ticket at each of those times is pinned to its shift first.
        at = lambda t, taken: next((i for i in loose if minutes(rows[i][1]) == t and i not in taken), None)
        for _, _, f, l in early:
            for t in (f, l):
                i = at(t, kept)
                if i is not None and len(loose) - want - len(kept) > 0:
                    kept.append(i)
        if all(minutes(rows[i][1]) != last for i in forced):
            i = at(last, kept)
            if i is not None and want > 0:
                chosen.append(i)
        pinned = set(kept) | set(chosen)
        for i in loose:
            if i in kept or i in chosen:
                continue
            room_next, room_same = want - (len(chosen) - len(forced)), len(loose) - want - len(kept)
            if room_next == 0 or (room_same > 0 and nearer_same(point(rows[i]), ends)):
                kept.append(i)
                ends["same"] = point(rows[i]) or ends["same"]
            else:
                chosen.append(i)
                ends["next"] = point(rows[i]) or ends["next"]
        left = round(fines - sum(rows[i][6] for i in evening), 2)
        gap = round(left - sum(rows[i][6] for i in chosen), 2)
        if gap:
            swap = next(((a, b) for a in chosen if a not in forced and a not in pinned for b in kept
                         if b not in pinned and round(rows[b][6] - rows[a][6], 2) == gap), None)
            if swap:
                chosen.remove(swap[0])
                chosen.append(swap[1])
                gap = 0
        if gap or max(minutes(rows[i][1]) for i in chosen) != last:
            unsure.append((officer, file_day.isoformat(), len(loose), gap))
        nxt.update(chosen)
    return nxt, unsure


def point(row):
    return None if row[2] is None or row[3] is None else (row[2], row[3])


def nearer_same(here, ends):
    """True when `here` is nearer the early shift's last spot than the night shift's."""
    if here is None:
        return ends["same"] is not None and ends["next"] is None
    if ends["same"] is None:
        return ends["next"] is None
    far = lambda a: math.hypot((a[0] - here[0]) * math.cos(math.radians(here[1])), a[1] - here[1])
    return ends["next"] is None or far(ends["same"]) < far(ends["next"])


def stamp(ticket):
    return ticket.day.toordinal() * DAY + ticket.minute


def split_shifts(tickets, gap):
    """Each officer's runs of tickets with no gap longer than `gap` minutes, in time order.
    -> [(officer, [tickets])], each shift belonging to the day of its first ticket."""
    by_officer = defaultdict(list)
    for t in tickets:
        if t.officer is not None:
            by_officer[t.officer].append(t)
    shifts = []
    for officer in sorted(by_officer):
        run, before = [], None
        for t in sorted(by_officer[officer], key=lambda t: (stamp(t), t.address, t.type, t.fine)):
            if before is not None and stamp(t) - before > gap:
                shifts.append((officer, run))
                run = []
            run.append(t)
            before = stamp(t)
        shifts.append((officer, run))
    return shifts


def shift_row(run):
    """[start day ISO, start minute, end minute from the start day's midnight, tickets, fines]."""
    start = run[0].day
    end = (run[-1].day - start).days * DAY + run[-1].minute
    return [start.isoformat(), run[0].minute, end, len(run), round(sum(t.fine for t in run), 2)]


def check_shifts(shifts, daily, first, last, unsure=()):
    """ParkNark's shifts must be Ora's, one for one: same officer, start day, first and last time,
    tickets and fines, for every shift that starts inside the history. On an unsure officer-day
    (see place_rows) the fines and the night shift's last time are left out of the comparison."""
    ours = defaultdict(list)
    for officer, run in shifts:
        if first <= run[0].day <= last:
            day, start, end, n, fines = shift_row(run)
            ours[officer].append((day, n, round(fines, 2), f"{start // 60:02d}:{start % 60:02d}", f"{end % DAY // 60:02d}:{end % 60:02d}"))
    theirs = defaultdict(list)
    for officer, rows in daily["shifts"].items():
        for day, n, fines, start, end, *_ in rows:
            if first.isoformat() <= day <= last.isoformat():
                theirs[int(officer)].append((day, n, round(fines, 2), start, end))
    loose = {(o, d) for o, d, *_ in unsure}
    trim = lambda officer, rows: sorted((d, n, None, s, None) if (officer, d) in loose else (d, n, f, s, e) for d, n, f, s, e in rows)
    for officer in sorted(set(ours) | set(theirs)):
        a, b = trim(officer, ours.get(officer, [])), trim(officer, theirs.get(officer, []))
        if a != b:
            only_ours = sorted(set(a) - set(b))[:2]
            only_theirs = sorted(set(b) - set(a))[:2]
            raise RunStopped(
                f"officer {officer}: shifts do not match Ora's daily.json ({len(a)} here, {len(b)} there; "
                f"here only {only_ours}, there only {only_theirs})"
            )


def unreadable(daily, file_rows, first, last):
    """Day -> (tickets, fines) with no readable officer. The fines are that day's total minus its
    shifts' fines, both inside daily.json. Stops the run when a day's total less those tickets is not
    the number of tickets in ParkNark's copy of that day file (an old copy, or a changed source)."""
    shift_fines = defaultdict(float)
    for rows in daily["shifts"].values():
        for day, _, fines, *_ in rows:
            shift_fines[day] += fines
    found = {}
    day = first
    while day <= last:
        iso = day.isoformat()
        if iso not in daily["totals"]:
            raise RunStopped(f"daily.json has no totals for {iso}")
        tickets, fines, count = daily["totals"][iso]
        if tickets - count != file_rows[day]:
            raise RunStopped(
                f"{iso}: daily.json counts {tickets - count} tickets with a readable officer, the day file holds {file_rows[day]}"
            )
        found[day] = (count, round(fines - shift_fines[iso], 2))
        day += timedelta(days=1)
    return found


def ranges(first, last, spans=(7, 30)):
    """The Data page's ranges: the last 7 and 30 days (when the history is that long) and all of it."""
    found = {}
    for span in spans:
        start = last - timedelta(days=span - 1)
        if start >= first:
            found[str(span)] = start
    found["all"] = first
    return found


def officer_files(tickets, shifts, unread, types, first, last):
    """Every file the officer leaderboard and officer view read, plus the checks the web test ties out.

    park/officers.json            each officer's fines, tickets and shifts in each range (loaded early)
    park/officers/<n>.json        one officer: their totals, shifts, and a map point for every ticket
    park/officers/<n>/<shift>.json one shift's tickets (loaded when that shift is opened)
    officer-checks.json           range totals worked out here, which the app's sums must match

    Tickets count in the range by the day they were written; a shift counts in the range of the day
    it started (as on Walz's leaderboard, which counts tickets since Monday midnight while a shift
    that began Sunday night stays whole).
    """
    type_index = {name: i for i, name in enumerate(types)}
    spans = ranges(first, last)
    order = [name for name in ("7", "30", "all") if name in spans]
    in_history = [t for t in tickets if t.officer is not None and first <= t.day <= last]
    officers = sorted({t.officer for t in in_history} | {o for o, run in shifts if first <= run[0].day <= last})

    def totals(officer_tickets, officer_shifts):
        out = []
        for name in order:
            start = spans[name]
            ts = [t for t in officer_tickets if start <= t.day]
            out.append([
                round(sum(t.fine for t in ts), 2),
                len(ts),
                sum(1 for run in officer_shifts if start <= run[0].day <= last),
                sum(1 for t in ts if t.lat is None or t.lng is None),
            ])
        return out

    tickets_of = defaultdict(list)
    for t in in_history:
        tickets_of[t.officer].append(t)
    shifts_of = defaultdict(list)
    for officer, run in shifts:
        if first <= run[0].day <= last:
            shifts_of[officer].append(run)

    files, ranking = {}, []
    for officer in officers:
        sums = totals(tickets_of[officer], shifts_of[officer])
        ranking.append([officer, *[row[:3] for row in sums]])
        listed = []
        for run in shifts_of[officer]:
            row = shift_row(run)
            listed.append(row)
            name = f"{row[0]}-{row[1] // 60:02d}{row[1] % 60:02d}"
            files[f"park/officers/{officer}/{name}.json"] = {
                "officer": officer,
                "day": row[0],
                # [minute from the start day's midnight, address, type, fine, lng, lat], in time order
                "tickets": [
                    [(t.day - run[0].day).days * DAY + t.minute, t.address, type_index[t.type], t.fine, t.lng, t.lat]
                    for t in run
                ],
            }
        files[f"park/officers/{officer}.json"] = {
            "officer": officer,
            "ranges": order,
            # per range: [fines, tickets, shifts, tickets with no map point]
            "totals": sums,
            # [start day, start minute, end minute from the start day's midnight, tickets, fines]
            "shifts": listed,
            # [day number from the history's first day, lng, lat], one per ticket with a map point
            "points": [
                [(t.day - first).days, t.lng, t.lat]
                for t in sorted(tickets_of[officer], key=stamp)
                if t.lat is not None and t.lng is not None
            ],
        }

    unread_sums = []
    for name in order:
        days = [d for d in unread if spans[name] <= d <= last]
        unread_sums.append([round(sum(unread[d][1] for d in days), 2), sum(unread[d][0] for d in days)])
    # The same length of time just before each range (the 7 days before the last 7, say), for the
    # place-change arrow: [officer, fines, tickets] for every officer with a ticket in it. Left out
    # for "all", and for a range whose window before it starts ahead of the history.
    previous = {}
    for name in order:
        if name == "all":
            continue
        span = int(name)
        start, end = spans[name] - timedelta(days=span), spans[name] - timedelta(days=1)
        if start < first:
            continue
        sums_before = defaultdict(lambda: [0.0, 0])
        for t in in_history:
            if start <= t.day <= end:
                sums_before[t.officer][0] += t.fine
                sums_before[t.officer][1] += 1
        previous[name] = {
            "first": start.isoformat(),
            "last": end.isoformat(),
            "officers": [[o, round(f, 2), n] for o, (f, n) in sorted(sums_before.items())],
        }

    files["park/officers.json"] = {
        "first": first.isoformat(),
        "last": last.isoformat(),
        "ranges": {name: spans[name].isoformat() for name in order},
        "order": order,
        # [officer, [fines, tickets, shifts] for each range in `order`]
        "officers": ranking,
        # tickets with no readable officer: [fines, tickets] for each range
        "unreadable": unread_sums,
        "previous": previous,
    }

    checks = []
    for i, name in enumerate(order):
        rows = [r[i + 1] for r in ranking]
        top = max(ranking, key=lambda r: (r[i + 1][0], -r[0]))
        checks.append({
            "range": name,
            "first": spans[name].isoformat(),
            "last": last.isoformat(),
            "officer_fines": round(sum(r[0] for r in rows), 2),
            "officer_tickets": sum(r[1] for r in rows),
            "shifts": sum(r[2] for r in rows),
            "unreadable_fines": unread_sums[i][0],
            "unreadable_tickets": unread_sums[i][1],
            "officers": sum(1 for r in rows if r[1]),
            "top": [top[0], *top[i + 1]],
        })
    files["officer-checks.json"] = checks
    return files
