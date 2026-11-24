"""The chance math, checked on small made-up ticket histories with answers worked out by hand.

History in most tests: Monday 2026-08-10 to Sunday 2026-08-16, so 5 weekdays, 1 Saturday, 1 Sunday.
"""

from dataclasses import replace
from datetime import date

import pytest

from parknark.chance import History, meters_between, Ticket, address_evidence, chance, citywide_hits, evidence, nearby_blocks, quiet_hours
from parknark.settings import load_settings

SETTINGS = load_settings()
LOOSE = replace(SETTINGS, min_block_tickets=1)

FIRST, LAST = date(2026, 8, 10), date(2026, 8, 16)

# Block A sits at 159 E Ohio St. B is 100 m east, C is 200 m north, D is about 2 km away.
A = (41.8925, -87.6232)
B = (41.8925, -87.6232 + 0.0012064)
C = (41.8925 + 0.0017966, -87.6232)
D = (41.9105, -87.6232)


def t(day, hhmm, block="200 E OHIO ST", kind="EXPIRED METER", at=A, address=None):
    hh, mm = hhmm.split(":")
    return Ticket(
        day=date.fromisoformat(day),
        minute=int(hh) * 60 + int(mm),
        block=block,
        address=address or block.replace("200 ", "204 ", 1),
        type=kind,
        lat=at[0],
        lng=at[1],
    )


def history(tickets, first=FIRST, last=LAST, settings=LOOSE):
    return History(tickets, first, last, settings)


def test_counts_days_with_a_ticket_in_the_window_out_of_days_like_today():
    h = history(
        [
            t("2026-08-10", "10:15"),
            t("2026-08-12", "10:59"),
            t("2026-08-11", "15:00"),
            t("2026-08-15", "10:30"),
        ]
    )
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=10 * 60, stay=60)
    assert (result.k, result.n, result.group) == (2, 5, "weekday")


def test_saturdays_and_sundays_are_their_own_day_groups():
    h = history([t("2026-08-10", "10:15"), t("2026-08-15", "10:30")])
    saturday = chance(h, "200 E OHIO ST", date(2026, 8, 22), start=10 * 60, stay=60)
    sunday = chance(h, "200 E OHIO ST", date(2026, 8, 23), start=10 * 60, stay=60)
    assert (saturday.group, saturday.k, saturday.n) == ("saturday", 1, 1)
    assert (sunday.group, sunday.k, sunday.n) == ("sunday", 0, 1)


def test_window_includes_its_first_minute_and_stops_before_its_last():
    h = history([t("2026-08-10", "10:00"), t("2026-08-11", "11:00")])
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=10 * 60, stay=60)
    assert result.k == 1


def test_holidays_are_left_out_of_the_history():
    # Aug 31 to Sep 11 holds 10 weekdays; Labor Day (Sep 7) is a city holiday.
    h = history(
        [t("2026-09-07", "10:15"), t("2026-09-08", "10:15")],
        first=date(2026, 8, 31),
        last=date(2026, 9, 11),
    )
    result = chance(h, "200 E OHIO ST", date(2026, 9, 14), start=10 * 60, stay=60)
    assert (result.k, result.n) == (1, 9)


def test_on_a_holiday_there_is_no_estimate():
    h = history([t("2026-08-10", "10:15")])
    result = chance(h, "200 E OHIO ST", date(2026, 11, 26), start=10 * 60, stay=60)
    assert result.holiday is True
    assert result.estimate is None


def test_street_cleaning_tickets_count_only_in_sweeping_season():
    h = history(
        [
            t("2026-08-10", "10:15", kind="STREET CLEANING"),
            t("2026-08-12", "10:15", kind="EXPIRED METER"),
        ]
    )
    november = chance(h, "200 E OHIO ST", date(2026, 11, 18), start=10 * 60, stay=60)
    december = chance(h, "200 E OHIO ST", date(2026, 12, 2), start=10 * 60, stay=60)
    assert november.k == 2
    assert december.k == 1


def test_estimate_pulls_the_block_toward_blocks_within_300_m():
    h = history(
        [
            t("2026-08-10", "10:15"),
            t("2026-08-12", "10:15"),
            # B, 100 m away: 1 of 5 weekdays in the window.
            t("2026-08-11", "10:20", block="200 E GRAND AVE", at=B),
            # C, 200 m away: has history, but 0 of 5 weekdays in the window.
            t("2026-08-11", "14:00", block="200 E ILLINOIS ST", at=C),
            # D, 2 km away: every day, but too far to count.
            *[t(f"2026-08-{d}", "10:10", block="200 E DIVISION ST", at=D) for d in range(10, 15)],
        ]
    )
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=10 * 60, stay=60)
    # nearby rate = (1/5 + 0/5) / 2 = 0.1; estimate = (2 + 20 * 0.1) / (5 + 20) = 0.16
    assert result.nearby_blocks == 2
    assert result.nearby_rate == pytest.approx(0.1)
    assert result.estimate == pytest.approx(0.16)


def test_with_no_block_nearby_the_citywide_rate_stands_in():
    h = history(
        [
            t("2026-08-10", "10:15"),
            t("2026-08-12", "10:15"),
            *[t(f"2026-08-{d}", "10:10", block="200 E DIVISION ST", at=D) for d in range(10, 15)],
        ]
    )
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=10 * 60, stay=60)
    # citywide rate = (2/5 + 5/5) / 2 = 0.7; estimate = (2 + 20 * 0.7) / 25 = 0.64
    assert result.nearby_blocks == 0
    assert result.nearby_rate == pytest.approx(0.7)
    assert result.estimate == pytest.approx(0.64)


def test_blocks_with_too_little_history_do_not_count_as_neighbors():
    strict = replace(SETTINGS, min_block_tickets=2)
    h = history(
        [
            t("2026-08-10", "10:15"),
            t("2026-08-12", "10:15"),
            t("2026-08-11", "10:20", block="200 E GRAND AVE", at=B),
        ],
        settings=strict,
    )
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=10 * 60, stay=60)
    assert result.nearby_blocks == 0


def test_a_window_past_midnight_runs_into_the_next_morning():
    # 11:30 PM for 1 hour. Monday's window ends at 12:30 AM Tuesday.
    h = history(
        [
            t("2026-08-11", "00:10"),  # counts for Monday night
            t("2026-08-12", "23:45"),  # counts for Wednesday night
            t("2026-08-15", "00:20"),  # counts for Friday night
            t("2026-08-13", "00:45"),  # after Wednesday's window
        ]
    )
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=23 * 60 + 30, stay=60)
    assert (result.k, result.n) == (3, 5)


def test_a_night_whose_next_morning_is_not_in_the_files_yet_is_not_counted():
    h = history([t("2026-08-11", "00:10")], last=date(2026, 8, 14))
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=23 * 60 + 30, stay=60)
    # Friday Aug 14 runs into Saturday Aug 15, which is past the last file.
    assert result.n == 4


def test_a_block_with_fewer_than_10_tickets_has_little_history():
    h = history([t("2026-08-10", "10:15"), t("2026-08-12", "10:15")], settings=SETTINGS)
    result = chance(h, "200 E OHIO ST", date(2026, 8, 17), start=10 * 60, stay=60)
    assert result.little_history is True


def test_evidence_runs_from_last_week_to_the_same_weekday_to_the_rules():
    # Aug 10 to Aug 21: Mondays are Aug 10 and Aug 17. The card is for Monday Aug 24.
    h = history(
        [
            t("2026-08-17", "10:15", kind="EXPIRED METER"),
            t("2026-08-17", "10:40", kind="EXPIRED METER"),
            t("2026-08-12", "10:20", kind="COMMERCIAL LOADING ZONE"),
            t("2026-08-12", "16:00", kind="STREET CLEANING"),
        ],
        last=date(2026, 8, 21),
    )
    found = evidence(h, "200 E OHIO ST", date(2026, 8, 24), start=10 * 60, stay=60)
    assert found.last_week is True
    assert (found.same_weekday_k, found.same_weekday_n) == (1, 2)
    assert found.rules == [("EXPIRED METER", 2), ("COMMERCIAL LOADING ZONE", 1)]


def test_last_week_is_unknown_when_that_day_is_past_the_last_file():
    h = history([t("2026-08-10", "10:15")])
    found = evidence(h, "200 E OHIO ST", date(2026, 8, 31), start=10 * 60, stay=60)
    assert found.last_week is None


def test_the_exact_address_reports_every_ticket_and_the_last_one():
    h = history(
        [
            t("2026-08-10", "09:00", address="204 E OHIO ST"),
            t("2026-08-12", "14:41", address="204 E OHIO ST"),
            t("2026-08-12", "08:05", address="204 E OHIO ST"),
            t("2026-08-13", "10:00", address="210 E OHIO ST"),
        ]
    )
    spot = address_evidence(h, "204 e ohio st")
    assert (spot.tickets, spot.days) == (3, 2)
    assert (spot.last_day, spot.last_minute) == (date(2026, 8, 12), 14 * 60 + 41)


def test_an_address_with_no_tickets_says_so():
    h = history([t("2026-08-10", "09:00", address="204 E OHIO ST")])
    spot = address_evidence(h, "206 E OHIO ST")
    assert (spot.tickets, spot.days, spot.last_day) == (0, 0, None)


def test_citywide_counts_match_counting_every_busy_block_directly():
    # A: a ticket at 10:15 every weekday. B (100 m east): 23:50 Monday and 00:20 Tuesday, so
    # windows that cross midnight count the next morning.
    tickets = [t(f"2026-08-{d}", "10:15") for d in (10, 11, 12, 13, 14)]
    tickets += [t("2026-08-10", "23:50", block="300 E OHIO ST", at=B), t("2026-08-11", "00:20", block="300 E OHIO ST", at=B)]
    h = history(tickets)
    situation = h.situation(date(2026, 8, 17))
    table = citywide_hits(situation)
    assert table["blocks"] == 2
    # Worked by hand: 10:00 for an hour hits A on all 5 weekdays and B on none.
    assert table["hits"][60][5] == 5
    # 23:50 for 40 minutes: B on Monday (23:50, and 00:20 the next morning).
    assert table["hits"][143][3] == 1
    for start, stay in [(600, 10), (610, 10), (1430, 60), (0, 1440), (1420, 30), (1300, 200)]:
        direct = sum(situation.days_with_ticket(b, start, stay) for b in situation.qualified)
        assert table["hits"][start // 10][stay // 10 - 1] == direct, (start, stay)


def test_quiet_hours_are_the_longest_ticket_free_run_of_start_times():
    # Tickets at 8:15 and 12:40 every weekday (10 tickets). For a 1-hour stay, the start times
    # from 7:00 AM to 9:30 PM with no ticket in their hour are 7:00, 8:30 to 11:30, and 1:00 to
    # 9:30 PM. The longest run is the last: quiet from 1:00 PM until 10:30 PM, on all 5 weekdays.
    tickets = [t(f"2026-08-{d}", hhmm) for d in (10, 11, 12, 13, 14) for hhmm in ("08:15", "12:40")]
    q = quiet_hours(history(tickets, settings=SETTINGS), "200 E OHIO ST", date(2026, 8, 17), stay=60)
    assert (q.start, q.end, q.n) == (13 * 60, 22 * 60 + 30, 5)
    # Busiest hour: the earliest 1-hour window holding a ticket on all 5 weekdays, 7:30 to 8:30.
    assert (q.busiest_start, q.busiest_k, q.busiest_n) == (7 * 60 + 30, 5, 5)


def test_no_quiet_hours_when_no_run_is_long_enough():
    # A ticket every 45 minutes from 7:00 AM leaves no 1-hour window empty for 4 start times in a row.
    times = [f"{(420 + 45 * i) // 60:02d}:{(420 + 45 * i) % 60:02d}" for i in range(21)]
    tickets = [t(f"2026-08-{d}", hhmm) for d in (10, 11) for hhmm in times]
    q = quiet_hours(history(tickets, settings=SETTINGS), "200 E OHIO ST", date(2026, 8, 17), stay=60)
    assert q.start is None and q.reason == "none"


def test_no_quiet_hours_with_little_history():
    q = quiet_hours(history([t("2026-08-10", "08:15")], settings=SETTINGS), "200 E OHIO ST", date(2026, 8, 17), stay=60)
    assert q.start is None and q.reason == "little history"


def test_a_longer_stay_needs_a_longer_quiet_run():
    # Same tickets as the first test: with a 4-hour stay, start times from 1:00 PM to 9:30 PM still
    # have no ticket in their window, so the quiet stretch runs from 1:00 PM to 1:30 AM.
    tickets = [t(f"2026-08-{d}", hhmm) for d in (10, 11, 12, 13, 14) for hhmm in ("08:15", "12:40")]
    q = quiet_hours(history(tickets, settings=SETTINGS), "200 E OHIO ST", date(2026, 8, 17), stay=240)
    assert (q.start, q.end) == (13 * 60, 21 * 60 + 30 + 240)


def test_nearby_blocks_are_the_blocks_within_reach_quietest_first():
    # A (the spot) has a ticket at 10:15 every weekday; B (100 m east) on two weekdays; C (200 m
    # north) on one; D is 2 km away and never counts. Ranked by the stated estimate, worked by hand
    # for 10:00 with a 1-hour stay (B and C are 224 m apart, so each counts the other):
    #   B: (2 + 20 x (5/5 + 1/5) / 2) / (5 + 20) = 0.56
    #   C: (1 + 20 x (5/5 + 2/5) / 2) / (5 + 20) = 0.60
    # B comes first even though C had fewer tickets of its own: its neighbors pull it up.
    tickets = [t(f"2026-08-{d}", "10:15") for d in (10, 11, 12, 13, 14)]
    tickets += [t(f"2026-08-{d}", "10:20", block="300 E OHIO ST", at=B) for d in (10, 11)]
    tickets += [t("2026-08-12", "10:30", block="200 E ERIE ST", at=C)]
    tickets += [t(f"2026-08-{d}", "10:40", block="200 E DIVISION ST", at=D) for d in (10, 11, 12)]
    h = history(tickets)
    ranked = nearby_blocks(h, "200 E OHIO ST", date(2026, 8, 17), start=600, stay=60)
    assert [r.block for r in ranked] == ["300 E OHIO ST", "200 E ERIE ST"]
    assert [round(r.estimate, 2) for r in ranked] == [0.56, 0.60]
    for r in ranked:
        assert r.estimate == chance(h, r.block, date(2026, 8, 17), start=600, stay=60).estimate
    assert [round(r.meters) for r in ranked] == [100, 200]


def test_blocks_with_little_history_are_not_ranked_nearby():
    # With the real settings a block needs 10 tickets on days like the user's. B has 10, C has 2
    # (a misread address split off a real block looks like this): only B is listed.
    tickets = [t(f"2026-08-{d}", "10:15") for d in (10, 11, 12, 13, 14) for _ in (1, 2)]
    tickets += [t(f"2026-08-{d}", hhmm, block="300 E OHIO ST", at=B) for d in (10, 11, 12, 13, 14) for hhmm in ("09:00", "15:00")]
    tickets += [t("2026-08-12", "10:30", block="200 E ERIE ST", at=C), t("2026-08-13", "10:30", block="200 E ERIE ST", at=C)]
    h = history(tickets, settings=SETTINGS)
    ranked = nearby_blocks(h, "200 E OHIO ST", date(2026, 8, 17), start=600, stay=60)
    assert [r.block for r in ranked] == ["300 E OHIO ST"]


def test_a_block_sits_at_its_main_cluster_of_points_not_their_average():
    # Four tickets at A and two placed 2 km away (D): the average would sit 670 m off; the block
    # belongs where most of its tickets are.
    tickets = [t(f"2026-08-1{d}", "10:15") for d in (0, 1, 2, 3)]
    tickets += [t(f"2026-08-1{d}", "11:15", at=D) for d in (0, 1)]
    h = history(tickets)
    assert meters_between(h.centers["200 E OHIO ST"], A) < 1
