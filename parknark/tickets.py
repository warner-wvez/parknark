"""Raw day files to tickets, each placed on its block."""

import json
from collections import Counter, defaultdict
from datetime import date, timedelta

from parknark.addresses import StreetBook, tidy
from parknark.chance import Ticket
from parknark.stops import RunStopped


def read_tickets(raw_dir, files, first, last, settings):
    """Every ticket from first to last, from the newest version of each day file.

    Stops the run when a day file is missing, a ticket names an unknown type, a day holds no
    tickets, or too many addresses cannot be read.
    """
    types = json.loads((raw_dir / files["officers"]["file"]).read_text(encoding="utf-8"))["violations"]
    rows_by_day = {}
    day = first
    while day <= last:
        entry = files.get(f"days/{day.isoformat()}")
        if entry is None:
            raise RunStopped(f"day {day.isoformat()} has no file in raw/")
        rows = json.loads((raw_dir / entry["file"]).read_text(encoding="utf-8"))
        if not rows:
            raise RunStopped(f"day {day.isoformat()} holds no tickets")
        rows_by_day[day] = rows
        day += timedelta(days=1)

    book = StreetBook.from_addresses(r[4] for rows in rows_by_day.values() for r in rows)
    fake = fake_points(rows_by_day, settings)
    tickets, unreadable = [], 0
    for day, rows in rows_by_day.items():
        for officer, hhmm, lng, lat, address, kind, fine in rows:
            if not 0 <= kind < len(types):
                raise RunStopped(f"day {day.isoformat()} has a ticket of unknown type {kind}")
            hh, mm = hhmm.split(":")
            block = book.block_of(address)
            unreadable += block is None
            if (lng, lat) in fake:
                lng = lat = None
            tickets.append(
                Ticket(day, int(hh) * 60 + int(mm), block, address or "", types[kind], lat, lng, float(fine))
            )

    share = unreadable / len(tickets)
    if share > settings.max_unreadable_share:
        raise RunStopped(
            f"unreadable addresses: {unreadable} of {len(tickets)} tickets ({share:.1%}), "
            f"limit {settings.max_unreadable_share:.0%}"
        )
    dropped = {"points": len(fake), "tickets": sum(fake.values())}
    return tickets, types, unreadable, dropped


def fake_points(rows_by_day, settings):
    """Exact map points that are not curbside spots: shared by tickets on many different streets
    (one downtown point holds tickets from 25 streets across the city). Point -> ticket count."""
    count = Counter()
    streets = defaultdict(set)
    for rows in rows_by_day.values():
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
