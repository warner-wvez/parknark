"""Raw day files to tickets, each on the day it was written and placed on its block."""

import json
from collections import Counter, defaultdict
from datetime import date, timedelta

from parknark.addresses import StreetBook, tidy
from parknark.chance import Ticket
from parknark.officers import crossing_shifts, minutes, place_rows, shifts_by_start
from parknark.stops import RunStopped


def read_tickets(raw_dir, files, first, last, settings):
    """Every ticket from first to last on the day it was written, from the newest version of each
    day file, with its officer's made-up number.

    Ora files a shift's tickets under the day it started, so the file for the day before `first`
    is read too (its night shifts run past midnight into `first`), and the night tickets of shifts
    that start on `last` fall on the day after it: they stay in the list for their shift, and every
    count by day leaves them out.

    Stops the run when a day file is missing, a ticket names an unknown type, a day holds no
    tickets, or too many addresses cannot be read. Returns the tickets, the type list, the count of
    unreadable addresses, the dropped map points, and per day file its row count and how many of
    its tickets moved to the next day.
    """
    types = json.loads((raw_dir / files["officers"]["file"]).read_text(encoding="utf-8"))["violations"]
    daily = read_daily(raw_dir, files)
    crossing = crossing_shifts(daily)
    starts = shifts_by_start(daily)
    rows_by_day = {}
    day = first - timedelta(days=1)
    while day <= last:
        entry = files.get(f"days/{day.isoformat()}")
        if entry is None:
            raise RunStopped(f"day {day.isoformat()} has no file in raw/")
        rows = json.loads((raw_dir / entry["file"]).read_text(encoding="utf-8"))
        if not rows:
            raise RunStopped(f"day {day.isoformat()} holds no tickets")
        rows_by_day[day] = rows
        day += timedelta(days=1)

    # Each row on its real day. From the day before the history, the night tickets that fall on
    # its first day are placed like any other; the evening tickets of those same shifts are kept
    # only so the shifts come out whole (no block, never counted by day).
    placed, evening, moved, unsure = [], [], Counter(), []
    for file_day, rows in rows_by_day.items():
        by_officer = defaultdict(list)
        for row in rows:
            by_officer[row[0]].append(row)
        for officer, own in by_officer.items():
            nxt = ()
            if (officer, file_day.isoformat()) in crossing:
                nxt, cases = place_rows(officer, file_day, own, starts)
                unsure += cases
            for i, row in enumerate(own):
                real = file_day + timedelta(days=1) if i in nxt else file_day
                if real != file_day:
                    moved[file_day] += 1
                if real >= first:
                    placed.append((real, row))
                elif any(minutes(row[1]) >= start for start, _ in crossing.get((officer, file_day.isoformat()), ())):
                    evening.append((real, row))
    file_rows = {d: len(rows) for d, rows in rows_by_day.items() if d >= first}

    book = StreetBook.from_addresses(row[4] for _, row in placed)
    fake = fake_points((row for _, row in placed), settings)
    tickets, unreadable = [], 0
    for day, (officer, hhmm, lng, lat, address, kind, fine) in placed:
        if not 0 <= kind < len(types):
            raise RunStopped(f"day {day.isoformat()} has a ticket of unknown type {kind}")
        block = book.block_of(address)
        unreadable += block is None
        if (lng, lat) in fake:
            lng = lat = None
        tickets.append(
            Ticket(day, minutes(hhmm), block, address or "", types[kind], lat, lng, float(fine), int(officer))
        )

    share = unreadable / len(tickets)
    if share > settings.max_unreadable_share:
        raise RunStopped(
            f"unreadable addresses: {unreadable} of {len(tickets)} tickets ({share:.1%}), "
            f"limit {settings.max_unreadable_share:.0%}"
        )
    dropped = {"points": len(fake), "tickets": sum(fake.values())}
    for day, (officer, hhmm, lng, lat, address, kind, fine) in evening:
        tickets.append(Ticket(day, minutes(hhmm), None, address or "", types[kind], lat, lng, float(fine), int(officer)))
    return tickets, types, unreadable, dropped, {"daily": daily, "file_rows": file_rows, "moved": moved, "unsure": unsure, "placed": len(placed)}


def read_daily(raw_dir, files):
    entry = files.get("daily")
    if entry is None:
        raise RunStopped("daily.json has no file in raw/")
    return json.loads((raw_dir / entry["file"]).read_text(encoding="utf-8"))


def fake_points(rows, settings):
    """Exact map points that are not curbside spots: shared by tickets on many different streets
    (one downtown point holds tickets from 25 streets across the city). Point -> ticket count."""
    count = Counter()
    streets = defaultdict(set)
    for _, _, lng, lat, address, _, _ in rows:
        if lng is None or lat is None:
            continue
        words = tidy(address or "").split(" ", 1)
        count[(lng, lat)] += 1
        streets[(lng, lat)].add(words[1] if len(words) > 1 else words[0])
    return {
        point: n
        for point, n in count.items()
        if n >= settings.fake_point_min_tickets and len(streets[point]) >= settings.fake_point_min_streets
    }
