"""The numbers the app reads, written to out/.

meta.json   the history dates, the settings the app's math needs, and the ticket types
blocks/     one file per published block: its tickets, its addresses, and its neighbors' tickets
checks.json cards worked out here, which the app's own math must reproduce exactly
"""

import re
from collections import defaultdict
from datetime import date, timedelta

from parknark.chance import DAY, address_evidence, chance, day_group, evidence, meters_between
from parknark.stops import RunStopped

CHECK_STARTS = (8 * 60, 10 * 60, 13 * 60, 23 * 60 + 30)
CHECK_STAYS = (10, 60, 240)


def slug(block):
    return re.sub(r"[^a-z0-9]+", "-", block.lower()).strip("-")


CITY_WINDOWS = (7, 30)


def city(tickets, settings, first, last):
    """The whole city: every ticket, readable address or not.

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
        windows.append({
            "days": days,
            "first": start.isoformat(),
            "last": last.isoformat(),
            "tickets": len(inside),
            "fines": round(sum(t.fine for t in inside), 2),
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
    return {"tickets": len(tickets), "windows": windows, "hourly": hourly}


def meta(history, settings, types, blocks, city_totals):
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
        "blocks": blocks,
        "city": city_totals,
    }


def block_file(history, settings, types, block):
    """The block's own tickets, plus the tickets of every block within reach that could count
    as a neighbor (the app checks each one's history against the user's situation)."""
    if block not in history.centers:
        raise RunStopped(f"block {block!r} has no tickets with a map point")
    type_index = {name: i for i, name in enumerate(types)}
    day0 = history.first_day
    center = history.centers[block]

    addresses, address_index, rows = [], {}, []
    for day, tickets in sorted(history.by_block_day[block].items()):
        for t in sorted(tickets, key=lambda t: t.minute):
            if t.address not in address_index:
                address_index[t.address] = len(addresses)
                addresses.append(t.address)
            rows.append([(day - day0).days, t.minute, type_index[t.type], address_index[t.address], t.lat, t.lng])

    neighbors = []
    for other, other_center in history.centers.items():
        if other == block:
            continue
        meters = meters_between(center, other_center)
        total = sum(len(ts) for ts in history.by_block_day[other].values())
        if meters <= settings.distance_m and total >= settings.min_block_tickets:
            ticket_rows = [
                [(day - day0).days, t.minute, type_index[t.type]]
                for day, ts in sorted(history.by_block_day[other].items())
                for t in sorted(ts, key=lambda t: t.minute)
            ]
            neighbors.append(
                {"block": other, "center": list(other_center), "meters": round(meters, 1), "tickets": ticket_rows}
            )
    neighbors.sort(key=lambda n: (n["meters"], n["block"]))
    return {"block": block, "center": list(center), "addresses": addresses, "tickets": rows, "neighbors": neighbors}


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
                    }
                )
    return cards


def address_cards(history, block_data):
    out = []
    for address in block_data["addresses"]:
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


def outputs(history, settings, types, blocks, tickets):
    """Every file for out/, as name -> JSON-ready value."""
    totals = city(tickets, settings, history.first_day, history.last_day)
    files = {"meta.json": meta(history, settings, types, blocks, totals)}
    checks, spots = [], []
    for block in blocks:
        data = block_file(history, settings, types, block)
        files[f"blocks/{slug(block)}.json"] = data
        checks += check_cards(history, settings, block)
        spots += address_cards(history, data)
    files["checks.json"] = checks
    files["address-checks.json"] = spots
    return files
