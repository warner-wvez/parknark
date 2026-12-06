"""The numbers the app reads, written to out/.

meta.json   the history dates, the settings the app's math needs, and the ticket types
park/       the map's squares, the street index, the citywide tables, and the officer files
checks.json cards worked out here, which the app's own math must reproduce exactly
"""

import math
from collections import defaultdict
from datetime import date, timedelta

from parknark.chance import (
    DAY,
    METERS_PER_DEGREE,
    address_evidence,
    chance,
    citywide_hits,
    day_group,
    evidence,
    main_cluster,
    nearby_blocks,
    quiet_hours,
)
from parknark.officers import officer_files
from parknark.stops import RunStopped

CHECK_STARTS = (8 * 60, 10 * 60, 13 * 60, 23 * 60 + 30)
CHECK_STAYS = (10, 60, 240)


CITY_WINDOWS = (7, 30)


def city(tickets, settings, first, last, unread):
    """The whole city: every ticket from first to last, readable address or not, and with or without
    a readable officer (`unread`: day -> (tickets, fines) with none; they have no time, so they
    count in the totals and windows but not in `hourly`).

    `windows` holds the tickets and fines written over the last 7 and 30 days in the files, every
    day counted (holidays too); a window longer than the history is left out. Fines are what was
    written on the tickets, not money collected. `hourly` is the average number
    of tickets written in each hour of the day, over past days like the user's (same day group,
    holidays left out), with street cleaning left out for days outside the sweeping season.
    """
    windows = []
    for days in CITY_WINDOWS:
        start = last - timedelta(days=days - 1)
        if start < first:
            continue
        inside = [t for t in tickets if start <= t.day <= last]
        none = [unread[d] for d in unread if start <= d <= last]
        windows.append({
            "days": days,
            "first": start.isoformat(),
            "last": last.isoformat(),
            "tickets": len(inside) + sum(n for n, _ in none),
            "fines": round(sum(t.fine for t in inside) + sum(f for _, f in none), 2),
        })

    matching = defaultdict(int)
    day = first
    while day <= last:
        if day not in settings.holidays:
            matching[day_group(day)] += 1
        day += timedelta(days=1)
    counts = {
        group: {"in_season": [0] * 24, "out_of_season": [0] * 24}
        for group in ("weekday", "saturday", "sunday")
    }
    for t in tickets:
        if t.day in settings.holidays or not first <= t.day <= last:
            continue
        hours = counts[day_group(t.day)]
        hours["in_season"][t.minute // 60] += 1
        if t.type not in settings.sweeping_types:
            hours["out_of_season"][t.minute // 60] += 1
    hourly = {
        group: {
            season: [round(c / matching[group], 1) if matching[group] else 0.0 for c in values]
            for season, values in hours.items()
        }
        for group, hours in counts.items()
    }
    history = [t for t in tickets if first <= t.day <= last]
    return {
        "tickets": len(history) + sum(n for n, _ in unread.values()),
        "fines": round(sum(t.fine for t in history) + sum(f for _, f in unread.values()), 2),
        "windows": windows,
        "hourly": hourly,
    }


def stats(history, tickets, types, unread, top_blocks=10):
    """For the Data page: every day's tickets and fines, split by ticket type and by hour (so the
    page can add up any of its date ranges), and the busiest blocks for each range, with their map
    points. The ranges are the city line's (the last 7 and 30 days) plus all of the history.

    A day's `tickets` and `fines` are the tickets with a readable officer (they have a type and a
    time); `unread` is [tickets, fines] with no readable officer, which the page's totals add."""
    type_index = {name: i for i, name in enumerate(types)}
    by_day = defaultdict(lambda: defaultdict(lambda: [0, 0.0]))
    hours = defaultdict(lambda: [0] * 24)
    for t in tickets:
        if history.first_day <= t.day <= history.last_day:
            cell = by_day[t.day][type_index[t.type]]
            cell[0] += 1
            cell[1] += t.fine
            hours[t.day][t.minute // 60] += 1
    days = []
    day = history.first_day
    while day <= history.last_day:
        split = by_day.get(day, {})
        days.append(
            {
                "day": day.isoformat(),
                "tickets": sum(c[0] for c in split.values()),
                "fines": round(sum(c[1] for c in split.values()), 2),
                "types": [[i, c[0], round(c[1], 2)] for i, c in sorted(split.items())],
                "hours": hours[day],
                "unread": list(unread.get(day, (0, 0.0))),
            }
        )
        day += timedelta(days=1)
    ranges = {"all": history.first_day}
    for span in CITY_WINDOWS:
        start = history.last_day - timedelta(days=span - 1)
        if start >= history.first_day:
            ranges[str(span)] = start
    blocks = {}
    for name, start in ranges.items():
        totals = []
        for block, center in history.centers.items():
            ts = [t for d, day_tickets in history.by_block_day[block].items() if d >= start for t in day_tickets]
            if ts:
                fines = round(sum(t.fine for t in ts), 2)
                totals.append([block, len(ts), fines, round(center[0], 6), round(center[1], 6)])
        totals.sort(key=lambda b: (-b[1], b[0]))
        blocks[name] = totals[:top_blocks]
    return {"days": days, "blocks": blocks}


def meta(history, settings, types, city_totals):
    return {
        "history": {"first": history.first_day.isoformat(), "last": history.last_day.isoformat()},
        "holidays": sorted(d.isoformat() for d in settings.holidays),
        "sweeping_months": sorted(settings.sweeping_months),
        "sweeping_types": sorted(settings.sweeping_types),
        "m": settings.m,
        "distance_m": settings.distance_m,
        "min_block_tickets": settings.min_block_tickets,
        "step_minutes": settings.step_minutes,
        "min_minutes": settings.min_minutes,
        "quick_minutes": list(settings.quick_minutes),
        "types": types,
        "example": settings.example_block,
        "parity_blocks": list(settings.parity_blocks),
        "cells": {"size_m": settings.cell_m, "reference_lat": settings.reference_lat},
        "nearby_ranked": settings.nearby_ranked,
        "same_points": settings.bar_points,
        "quiet": {
            "grid_minutes": settings.quiet_grid,
            "first_start": settings.quiet_first,
            "last_start": settings.quiet_last,
            "min_starts": settings.quiet_min_starts,
            "busiest_minutes": settings.busiest_minutes,
        },
        "city": city_totals,
    }


def cell_of(point, settings):
    """The square a map point falls in, as "row_column". The app works it out the same way."""
    lat, lng = point
    east = METERS_PER_DEGREE * math.cos(math.radians(settings.reference_lat))
    return f"{math.floor(lat * METERS_PER_DEGREE / settings.cell_m)}_{math.floor(lng * east / settings.cell_m)}"


def park_files(history, settings, types):
    """Every block with a map point, in squares the app loads around a spot, plus the street index
    the search reads. A block's tickets are [day, minute, type, address]; each address carries the
    average map point of its tickets, or none when none of them had one."""
    type_index = {name: i for i, name in enumerate(types)}
    day0 = history.first_day
    cells = defaultdict(dict)
    streets = defaultdict(dict)
    for block, center in sorted(history.centers.items()):
        points = defaultdict(list)
        addresses, address_index, rows = [], {}, []
        for day, tickets in sorted(history.by_block_day[block].items()):
            for t in sorted(tickets, key=lambda t: t.minute):
                if t.address not in address_index:
                    address_index[t.address] = len(addresses)
                    addresses.append(t.address)
                if t.lat is not None and t.lng is not None:
                    points[t.address].append((t.lat, t.lng))
                rows.append([(day - day0).days, t.minute, type_index[t.type], address_index[t.address]])
        listed = []
        for address in addresses:
            pts = points.get(address)
            if pts:
                lat, lng = main_cluster(pts, settings.center_radius_m)
                listed.append([address, round(lat, 6), round(lng, 6)])
            else:
                listed.append([address, None, None])
        rounded = [round(center[0], 6), round(center[1], 6)]
        cells[cell_of(center, settings)][block] = {"center": rounded, "addresses": listed, "tickets": rows}
        hundred, street = block.split(" ", 1)
        streets[street][hundred] = rounded
    files = {f"park/cells/{name}.json": {"blocks": blocks} for name, blocks in cells.items()}
    # The app loads the 3 x 3 squares around a spot; squares with no blocks (the lake, parks) get
    # an empty file so every one of those loads answers.
    for name in list(cells):
        row, col = map(int, name.split("_"))
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                files.setdefault(f"park/cells/{row + dr}_{col + dc}.json", {"blocks": {}})
    files["park/streets.json"] = {street: streets[street] for street in sorted(streets)}
    return files


def citywide_files(history):
    """The citywide counts for every day group, in and out of the sweeping season."""
    files = {}
    for group in ("weekday", "saturday", "sunday"):
        for season, in_season in (("in", True), ("out", False)):
            hits = citywide_hits(history.situation_for(group, in_season))
            files[f"park/citywide/{group}-{season}.json"] = hits
    return files


def check_days(history, settings):
    """The next weekday, Saturday and Sunday after the history, a December weekday (outside the
    sweeping season), and the next holiday."""
    after = history.last_day + timedelta(days=1)
    picks, seen = [], set()
    day = after
    while len(seen) < 3:
        group = day_group(day)
        if group not in seen and day not in settings.holidays:
            seen.add(group)
            picks.append(day)
        day += timedelta(days=1)
    december = date(after.year if after.month <= 12 else after.year + 1, 12, 2)
    while december < after or day_group(december) != "weekday" or december in settings.holidays:
        december += timedelta(days=1)
    picks.append(december)
    holidays = sorted(d for d in settings.holidays if d >= after)
    if holidays:
        picks.append(holidays[0])
    return picks


def check_cards(history, settings, block):
    cards = []
    for day in check_days(history, settings):
        for start in CHECK_STARTS:
            for stay in CHECK_STAYS:
                c = chance(history, block, day, start, stay)
                e = evidence(history, block, day, start, stay)
                q = quiet_hours(history, block, day, stay)
                near = nearby_blocks(history, block, day, start, stay)[: settings.nearby_ranked]
                percent = None if c.estimate is None else 100 * c.estimate
                if percent is not None and not 0 <= percent <= 100:
                    raise RunStopped(f"percent {percent} outside 0 to 100 for {block} {day} {start} {stay}")
                cards.append(
                    {
                        "block": block,
                        "day": day.isoformat(),
                        "start": start,
                        "stay": stay,
                        "group": c.group,
                        "holiday": c.holiday,
                        "k": c.k,
                        "n": c.n,
                        "nearby_rate": c.nearby_rate,
                        "nearby_blocks": c.nearby_blocks,
                        "estimate": c.estimate,
                        "percent": percent,
                        "block_tickets": c.block_tickets,
                        "little_history": c.little_history,
                        "last_week": e.last_week,
                        "same_weekday_k": e.same_weekday_k,
                        "same_weekday_n": e.same_weekday_n,
                        "rules": e.rules,
                        "quiet_start": q.start,
                        "quiet_end": q.end,
                        "quiet_n": q.n,
                        "quiet_reason": q.reason,
                        "busiest_start": q.busiest_start,
                        "busiest_k": q.busiest_k,
                        "busiest_n": q.busiest_n,
                        "nearby": [[r.block, r.estimate, round(r.meters, 3)] for r in near],
                    }
                )
    return cards


def address_cards(history, block):
    addresses = sorted({t.address for tickets in history.by_block_day[block].values() for t in tickets})
    out = []
    for address in addresses:
        spot = address_evidence(history, address)
        out.append(
            {
                "address": address,
                "tickets": spot.tickets,
                "days": spot.days,
                "last_day": spot.last_day.isoformat() if spot.last_day else None,
                "last_minute": spot.last_minute,
            }
        )
    return out


def outputs(history, settings, types, tickets, unread, shifts):
    """Every file for out/, as name -> JSON-ready value."""
    totals = city(tickets, settings, history.first_day, history.last_day, unread)
    files = {"meta.json": meta(history, settings, types, totals)}
    if settings.example_block not in history.centers:
        raise RunStopped(f"example block {settings.example_block!r} has no tickets with a map point")
    files.update(park_files(history, settings, types))
    files.update(citywide_files(history))
    files["stats.json"] = stats(history, tickets, types, unread)
    files.update(officer_files(tickets, shifts, unread, types, history.first_day, history.last_day))
    checks, spots = [], []
    for block in settings.parity_blocks:
        if block not in history.centers:
            raise RunStopped(f"parity block {block!r} has no tickets with a map point")
        checks += check_cards(history, settings, block)
        spots += address_cards(history, block)
    files["checks.json"] = checks
    files["address-checks.json"] = spots
    return files
