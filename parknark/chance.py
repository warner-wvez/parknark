"""The chance of a ticket on a block, for a day, a start time, and a length of stay.

k = matching past days on which at least one ticket of any type was written on the block inside
the window. n = matching past days. "Matching" means the same day group (weekdays, Saturdays,
Sundays), holidays left out, and only the ticket types that apply in the user's season.

The stated percent pulls the block's own count toward the blocks around it:

    estimate = (k + m * nearby_rate) / (n + m)

nearby_rate is the average k / n, for the same window, over the other blocks within the set
distance that have enough history. With no such block, the citywide average stands in.
"""

import math
from bisect import bisect_left
from collections import defaultdict
from dataclasses import dataclass, replace
from datetime import date, timedelta

from parknark.addresses import tidy

DAY = 24 * 60
METERS_PER_DEGREE = 111_320


@dataclass(frozen=True)
class Ticket:
    day: date
    minute: int  # minutes after midnight, Chicago time
    block: str | None
    address: str
    type: str
    lat: float | None
    lng: float | None
    fine: float = 0.0  # dollars, as written on the ticket


@dataclass(frozen=True)
class Chance:
    group: str
    holiday: bool
    k: int
    n: int
    nearby_rate: float | None
    nearby_blocks: int
    estimate: float | None
    block_tickets: int
    little_history: bool


@dataclass(frozen=True)
class Evidence:
    last_week: bool | None
    same_weekday_k: int
    same_weekday_n: int
    rules: list  # (ticket type, count), most first


@dataclass(frozen=True)
class QuietHours:
    """The quiet stretch: no ticket on any of `n` past days like the user's, from `start` until
    `end` (minutes after midnight; past 1440 runs into the next morning). `reason` says why there
    is none: "little history", "none" (no run long enough), or "holiday". The busiest stretch is
    the 1-hour window with a ticket on the most days (`busiest_k` of `busiest_n`)."""

    start: int | None
    end: int | None
    n: int
    reason: str | None
    busiest_start: int | None
    busiest_k: int
    busiest_n: int


@dataclass(frozen=True)
class AddressEvidence:
    tickets: int
    days: int
    last_day: date | None
    last_minute: int | None


def day_group(day):
    weekday = day.weekday()
    if weekday == 5:
        return "saturday"
    if weekday == 6:
        return "sunday"
    return "weekday"


def meters_between(a, b):
    """Flat-earth distance, fine at city scale (the research used the same formula)."""
    dlat = a[0] - b[0]
    dlng = (a[1] - b[1]) * math.cos(math.radians(a[0]))
    return METERS_PER_DEGREE * math.sqrt(dlat * dlat + dlng * dlng)


class Situation:
    """The slice of history that matches one day group in one season."""

    def __init__(self, history, group, in_season):
        settings = history.settings
        self.days = [
            d
            for d in history.calendar()
            if day_group(d) == group and d not in settings.holidays
        ]
        self.last_day = history.last_day
        matching_days = set(self.days)
        self.minutes = defaultdict(dict)  # block -> day -> sorted minutes
        self.kinds = defaultdict(dict)  # block -> day -> ticket types, in minute order
        self.tickets_on_matching_days = defaultdict(int)
        for block, by_day in history.by_block_day.items():
            for d, tickets in by_day.items():
                kept = [
                    t for t in tickets if in_season or t.type not in settings.sweeping_types
                ]
                if not kept:
                    continue
                kept.sort(key=lambda t: t.minute)
                self.minutes[block][d] = [t.minute for t in kept]
                self.kinds[block][d] = [t.type for t in kept]
                if d in matching_days:
                    self.tickets_on_matching_days[block] += len(kept)
        self.qualified = {
            block
            for block, count in self.tickets_on_matching_days.items()
            if count >= settings.min_block_tickets and block in history.centers
        }

    def window_days(self, start, stay):
        """Matching days whose whole window is inside the files (a late window needs the next day)."""
        if start + stay <= DAY:
            return self.days
        return [d for d in self.days if d + timedelta(days=1) <= self.last_day]

    def _pieces(self, day, start, stay):
        """The window as (day, from minute, to minute) pieces, split at midnight."""
        end = start + stay
        if end <= DAY:
            return [(day, start, end)]
        return [(day, start, DAY), (day + timedelta(days=1), 0, end - DAY)]

    def hit(self, block, day, start, stay):
        by_day = self.minutes.get(block, {})
        for d, lo, hi in self._pieces(day, start, stay):
            minutes = by_day.get(d)
            if minutes:
                i = bisect_left(minutes, lo)
                if i < len(minutes) and minutes[i] < hi:
                    return True
        return False

    def kinds_in_window(self, block, day, start, stay):
        found = []
        for d, lo, hi in self._pieces(day, start, stay):
            minutes = self.minutes.get(block, {}).get(d, [])
            kinds = self.kinds.get(block, {}).get(d, [])
            found += [kind for minute, kind in zip(minutes, kinds) if lo <= minute < hi]
        return found

    def days_with_ticket(self, block, start, stay):
        return sum(1 for d in self.window_days(start, stay) if self.hit(block, d, start, stay))


class History:
    """Every ticket from first_day to last_day, indexed by block and day."""

    def __init__(self, tickets, first_day, last_day, settings):
        self.first_day = first_day
        self.last_day = last_day
        self.settings = settings
        self.by_block_day = defaultdict(lambda: defaultdict(list))
        self.by_address = defaultdict(list)  # tidy address -> (day, minute)
        points = defaultdict(list)
        for ticket in tickets:
            if not ticket.block or not first_day <= ticket.day <= last_day:
                continue
            self.by_block_day[ticket.block][ticket.day].append(ticket)
            self.by_address[tidy(ticket.address)].append((ticket.day, ticket.minute))
            if ticket.lat is not None and ticket.lng is not None:
                points[ticket.block].append((ticket.lat, ticket.lng))
        self.centers = {
            block: (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
            for block, pts in points.items()
        }
        self._situations = {}

    def calendar(self):
        current = self.first_day
        while current <= self.last_day:
            yield current
            current += timedelta(days=1)

    def situation(self, day):
        return self.situation_for(day_group(day), day.month in self.settings.sweeping_months)

    def situation_for(self, group, in_season):
        key = (group, in_season)
        if key not in self._situations:
            self._situations[key] = Situation(self, *key)
        return self._situations[key]


def chance(history, block, day, start, stay, at=None):
    """The chance for `block` on `day`, window [start, start + stay) in minutes after midnight.

    `at` is a (lat, lng) used when the block has no map point of its own.
    """
    settings = history.settings
    group = day_group(day)
    situation = history.situation(day)
    block_tickets = situation.tickets_on_matching_days.get(block, 0)
    little = block_tickets < settings.min_block_tickets
    if day in settings.holidays:
        return Chance(group, True, 0, 0, None, 0, None, block_tickets, little)

    n = len(situation.window_days(start, stay))
    if n == 0:
        raise ValueError(f"no {group} days in the history")
    k = situation.days_with_ticket(block, start, stay)

    center = history.centers.get(block, at)
    if center is None:
        raise ValueError(f"no map point for block {block!r}; pass at=(lat, lng)")
    neighbors = [
        other
        for other in situation.qualified
        if other != block and meters_between(center, history.centers[other]) <= settings.distance_m
    ]
    if neighbors:
        nearby_rate = sum(situation.days_with_ticket(o, start, stay) for o in neighbors) / (len(neighbors) * n)
    else:
        nearby_rate = _citywide_rate(situation, n, start, stay)
    estimate = (k + settings.m * nearby_rate) / (n + settings.m)
    return Chance(group, False, k, n, nearby_rate, len(neighbors), estimate, block_tickets, little)


def citywide_hits(situation, step=10):
    """For every start and stay in steps of `step` minutes, how many (busy block, day) pairs had a
    ticket in the window: the top of the citywide rate, so the app can use it without every block.

    hits[i][j] is for start i * step and stay (j + 1) * step. Dividing by blocks * n gives the same
    number `_citywide_rate` counts directly. Each block-day is swept once: for every start, the
    minutes to the next ticket (that day, or the next morning) decide which stays it hits.
    """
    starts = DAY // step
    hits_with_next = [[0] * starts for _ in range(starts)]  # days whose next day is in the files
    hits_last = [[0] * starts for _ in range(starts)]  # days without it: no window past midnight
    for block in situation.qualified:
        by_day = situation.minutes.get(block, {})
        for day in situation.days:
            today = by_day.get(day, [])
            has_next = day + timedelta(days=1) <= situation.last_day
            later = [m + DAY for m in by_day.get(day + timedelta(days=1), [])] if has_next else []
            minutes = today + later
            if not minutes:
                continue
            table = hits_with_next if has_next else hits_last
            pointer = len(minutes)
            for i in range(starts - 1, -1, -1):
                start = i * step
                while pointer > 0 and minutes[pointer - 1] >= start:
                    pointer -= 1
                if pointer == len(minutes):
                    continue
                bucket = (minutes[pointer] - start) // step
                if bucket < starts:
                    table[i][bucket] += 1
    hits = []
    for i in range(starts):
        row, running_next, running_last = [], 0, 0
        for j in range(starts):
            running_next += hits_with_next[i][j]
            running_last += hits_last[i][j]
            crosses = i * step + (j + 1) * step > DAY
            row.append(running_next + (0 if crosses else running_last))
        hits.append(row)
    return {"blocks": len(situation.qualified), "hits": hits}


def _citywide_rate(situation, n, start, stay):
    blocks = situation.qualified
    if not blocks:
        return 0.0
    return sum(situation.days_with_ticket(b, start, stay) for b in blocks) / (len(blocks) * n)


def quiet_hours(history, block, day, stay):
    """These are quiet ticketing hours: the longest run of start times (on the tested grid) whose
    window had no ticket on the block on any past day like this one. Shown as a time range, never
    a single minute; a block with little history gets none."""
    settings = history.settings
    situation = history.situation(day)
    none = QuietHours(None, None, 0, None, None, 0, 0)
    if day in settings.holidays:
        return replace(none, reason="holiday")

    busiest_start, busiest_k, busiest_n = None, 0, 0
    for start in range(0, DAY, settings.quiet_grid):
        k = situation.days_with_ticket(block, start, settings.busiest_minutes)
        if k > busiest_k:
            busiest_start, busiest_k = start, k
            busiest_n = len(situation.window_days(start, settings.busiest_minutes))
    busiest = {"busiest_start": busiest_start, "busiest_k": busiest_k, "busiest_n": busiest_n}

    if situation.tickets_on_matching_days.get(block, 0) < settings.min_block_tickets:
        return replace(none, reason="little history", **busiest)

    best, run = [], []
    for start in range(settings.quiet_first, settings.quiet_last + 1, settings.quiet_grid):
        if situation.days_with_ticket(block, start, stay) == 0:
            run.append(start)
            if len(run) > len(best):
                best = list(run)
        else:
            run = []
    if len(best) < settings.quiet_min_starts:
        return replace(none, reason="none", **busiest)
    n = len(situation.window_days(best[-1], stay))
    return QuietHours(best[0], best[-1] + stay, n, None, **busiest)


def evidence(history, block, day, start, stay):
    """The lines shown under the percent, most like the user's situation first."""
    situation = history.situation(day)
    last_week_day = day - timedelta(days=7)
    if history.first_day <= last_week_day and last_week_day + timedelta(
        days=1 if start + stay > DAY else 0
    ) <= history.last_day:
        last_week = situation.hit(block, last_week_day, start, stay)
    else:
        last_week = None

    days = situation.window_days(start, stay)
    same_weekday = [d for d in days if d.weekday() == day.weekday()]
    same_weekday_k = sum(1 for d in same_weekday if situation.hit(block, d, start, stay))

    counts = defaultdict(int)
    for d in days:
        for kind in situation.kinds_in_window(block, d, start, stay):
            counts[kind] += 1
    rules = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    return Evidence(last_week, same_weekday_k, len(same_weekday), rules)


def address_evidence(history, address):
    """Every ticket at the exact address, on any day, and the last one written."""
    seen = history.by_address.get(tidy(address), [])
    if not seen:
        return AddressEvidence(0, 0, None, None)
    last_day, last_minute = max(seen)
    return AddressEvidence(len(seen), len({d for d, _ in seen}), last_day, last_minute)
