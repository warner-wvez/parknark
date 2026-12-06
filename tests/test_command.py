"""`python -m parknark all` from tiny made-up source files to the numbers the app reads.

The source is a local folder laid out like Ora's site, read through a file:// address.
"""

import hashlib
import json
import subprocess
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TYPES = ["EXPIRED METER", "STREET CLEANING", "COMMERCIAL LOADING ZONE"]
FIRST, LAST = date(2026, 8, 8), date(2026, 8, 21)
BEFORE = FIRST - timedelta(days=1)  # Ora's day before the history: its night shifts run into FIRST


def days(first=FIRST, last=LAST):
    d = first
    while d <= last:
        yield d
        d += timedelta(days=1)


def day_rows(d):
    """Three tickets on the Ohio block every day (one with a glued direction), one on a block
    100 m east, and one unreadable address on the first day only (under the 5% limit). Officer 101's
    two tickets are 4 h 26 min apart, so they are two shifts."""
    rows = [
        [101, "10:15", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0],
        [101, "14:41", -87.6232, 41.8925, "204 E OHIO ST", 2, 60.0],
        [102, "10:20", -87.6220, 41.8925, "301 E OHIO ST", 0, 70.0],
        [103, "11:00", -87.6230, 41.8930, "212 EOHIO ST", 1, 60.0],
    ]
    if d == FIRST:
        rows.append([104, "12:00", None, None, "", 0, 70.0])
    return rows


def make_source(folder, rows=day_rows, skip=(), last=LAST, unread=None, shift_edit=None, total_edit=None):
    """Write the source the way Ora does. `rows(d)` gives the tickets written on day d (officer,
    time, lng, lat, address, type, fine). Each officer's tickets split into shifts with no gap over 4
    hours; every ticket of a shift is filed under the day the shift started, as Ora's builder does,
    so a night shift's after-midnight tickets sit in the day before. daily.json lists every shift and
    each day's totals, with `unread[d] = (tickets, fines)` that have no readable officer."""
    (folder / "days").mkdir(parents=True, exist_ok=True)
    officers = {"first": FIRST.isoformat(), "last": last.isoformat(), "violations": TYPES}
    (folder / "officers.json").write_text(json.dumps(officers))
    by_officer = defaultdict(list)
    for d in days(BEFORE, last + timedelta(days=1)):
        for r in rows(d):
            hh, mm = r[1].split(":")
            by_officer[r[0]].append((datetime(d.year, d.month, d.day, int(hh), int(mm)), r))
    filed, shifts = defaultdict(list), defaultdict(list)
    for officer, written in by_officer.items():
        written.sort(key=lambda x: x[0])
        runs, run = [], []
        for when, r in written:
            if run and (when - run[-1][0]).total_seconds() / 60 > 240:
                runs.append(run)
                run = []
            run.append((when, r))
        runs.append(run)
        for run in runs:
            start = run[0][0].date()
            if start > last:
                continue
            filed[start] += [r for _, r in run]
            shifts[str(officer)].append([start.isoformat(), len(run), round(sum(r[6] for _, r in run), 2),
                                         run[0][0].strftime("%H:%M"), run[-1][0].strftime("%H:%M"), None, None])
    if shift_edit:
        shift_edit(shifts)
    unread = unread or {}
    totals = {}
    for d in days(BEFORE, last):
        n, fines = unread.get(d, (0, 0.0))
        rows_d = filed[d]
        totals[d.isoformat()] = [len(rows_d) + n, round(sum(r[6] for r in rows_d) + fines, 2), n]
        if d not in skip:
            (folder / "days" / f"{d.isoformat()}.json").write_text(json.dumps(sorted(rows_d, key=lambda r: (r[0], r[1]))))
    if total_edit:
        total_edit(totals)
    (folder / "daily.json").write_text(json.dumps({"shifts": shifts, "totals": totals}))


def make_project(tmp_path, **source_options):
    source = tmp_path / "source"
    make_source(source, **source_options)
    settings = (ROOT / "settings.toml").read_text()
    settings = settings.replace(
        'base_url = "https://warner-wvez.github.io/Ora/chicago-officers"',
        f'base_url = "{source.as_uri()}"',
    )
    start = settings.index("[parity]")
    settings = settings[:start] + '[parity]\nblocks = ["200 E OHIO ST"]\n' + settings[settings.index("]", settings.index("blocks = [", start)) + 1:]
    project = tmp_path / "project"
    project.mkdir()
    (project / "settings.toml").write_text(settings)
    return project, source


def run_all(project):
    return subprocess.run(
        [sys.executable, "-m", "parknark", "all", "--root", str(project)],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )


def blocks_in_cells(project):
    """Every block in the published squares, by name."""
    found = {}
    for cell in (project / "out" / "park" / "cells").glob("*.json"):
        found.update(json.loads(cell.read_text())["blocks"])
    return found


def test_one_command_publishes_every_block_in_squares_the_app_reads(tmp_path):
    project, _ = make_project(tmp_path)
    run = run_all(project)
    assert run.returncode == 0, run.stderr

    meta = json.loads((project / "out" / "meta.json").read_text())
    assert meta["history"] == {"first": "2026-08-08", "last": "2026-08-21"}
    assert meta["types"] == TYPES
    assert meta["example"] == "200 E OHIO ST"
    assert meta["cells"] == {"size_m": 320, "reference_lat": 41.88}

    blocks = blocks_in_cells(project)
    assert sorted(blocks) == ["200 E OHIO ST", "300 E OHIO ST"]
    ohio = blocks["200 E OHIO ST"]
    # 14 days, 3 tickets a day on the block once "212 EOHIO ST" is repaired; each ticket is
    # [day, minute, type, address], and each address carries its own map point.
    assert len(ohio["tickets"]) == 42
    assert all(len(row) == 4 for row in ohio["tickets"])
    assert sorted(ohio["addresses"]) == [["204 E OHIO ST", 41.8925, -87.6232], ["212 EOHIO ST", 41.893, -87.623]]

    streets = json.loads((project / "out" / "park" / "streets.json").read_text())
    assert sorted(streets["E OHIO ST"]) == ["200", "300"]


def test_citywide_counts_are_published_for_every_day_group_and_season(tmp_path):
    project, _ = make_project(tmp_path)
    assert run_all(project).returncode == 0
    for group in ("weekday", "saturday", "sunday"):
        for season in ("in", "out"):
            table = json.loads((project / "out" / "park" / "citywide" / f"{group}-{season}.json").read_text())
            assert len(table["hits"]) == 144 and all(len(row) == 144 for row in table["hits"])
    weekday = json.loads((project / "out" / "park" / "citywide" / "weekday-in.json").read_text())
    # Both blocks are busy enough on weekdays (min 10 tickets). From 10:00 for an hour, the Ohio
    # block has a ticket on all 10 weekdays (10:15) and the 300 block too (10:20).
    assert weekday["blocks"] == 2
    assert weekday["hits"][60][5] == 20


def test_published_check_cards_carry_their_counts_and_a_percent_from_0_to_100(tmp_path):
    project, _ = make_project(tmp_path)
    assert run_all(project).returncode == 0
    cards = json.loads((project / "out" / "checks.json").read_text())
    assert cards
    for card in cards:
        assert card["block"] == "200 E OHIO ST"
        assert 0 <= card["k"] <= card["n"]
        if not card["holiday"]:
            assert 0 <= card["percent"] <= 100


def test_a_missing_day_stops_the_run_and_publishes_nothing(tmp_path):
    project, _ = make_project(tmp_path, skip={date(2026, 8, 12)})
    run = run_all(project)
    assert run.returncode != 0
    assert "2026-08-12" in run.stderr
    assert not (project / "out").exists()


def test_too_many_unreadable_addresses_stops_the_run(tmp_path):
    project, _ = make_project(tmp_path, rows=lambda d: [[101, "10:15", None, None, "S ST", 0, 70.0]] * 3)
    run = run_all(project)
    assert run.returncode != 0
    assert "unreadable" in run.stderr
    assert not (project / "out").exists()


def test_raw_files_are_kept_as_downloaded_and_every_version_is_fingerprinted(tmp_path):
    project, source = make_project(tmp_path)
    assert run_all(project).returncode == 0

    # Ora re-pulls a recent day and the file changes: the 300 block and 212 EOHIO ST tickets go.
    make_source(source, rows=lambda d: day_rows(d)[:2] if d == LAST else day_rows(d))
    changed = source / "days" / "2026-08-21.json"
    assert run_all(project).returncode == 0

    versions = sorted((project / "raw" / "days" / "2026-08-21").iterdir())
    assert len(versions) == 2
    fingerprints = {hashlib.sha256(v.read_bytes()).hexdigest()[:12] for v in versions}
    assert fingerprints == {v.stem for v in versions}

    report = sorted((project / "reports").glob("*.md"))[-1].read_text()
    newest = hashlib.sha256(changed.read_bytes()).hexdigest()
    assert newest in report
    # The newest version is the one used: 2 tickets on the last day instead of 3.
    assert len(blocks_in_cells(project)["200 E OHIO ST"]["tickets"]) == 41


def test_city_totals_count_every_ticket_and_its_fine_over_the_last_7_and_30_days(tmp_path):
    # Aug 8 to Sep 7: 31 days. Each day: 4 readable tickets with fines 70 + 60 + 70 + 60 = $260.
    # The first day (Aug 8) also has one unreadable address, still a ticket and a $70 fine, and it
    # falls just outside the 30 days (Aug 9 to Sep 7).
    project, _ = make_project(tmp_path, last=date(2026, 9, 7))
    assert run_all(project).returncode == 0
    city = json.loads((project / "out" / "meta.json").read_text())["city"]
    assert city["tickets"] == 31 * 4 + 1
    assert city["windows"] == [
        {"days": 7, "first": "2026-09-01", "last": "2026-09-07", "tickets": 28, "fines": 1820.0},
        {"days": 30, "first": "2026-08-09", "last": "2026-09-07", "tickets": 120, "fines": 7800.0},
    ]


def test_a_window_longer_than_the_history_is_left_out(tmp_path):
    # Aug 8 to 21 is 14 days: the 7 days fit, the 30 days do not.
    project, _ = make_project(tmp_path)
    assert run_all(project).returncode == 0
    windows = json.loads((project / "out" / "meta.json").read_text())["city"]["windows"]
    assert [w["days"] for w in windows] == [7]


def test_city_hourly_rate_is_the_average_over_days_like_today(tmp_path):
    # Aug 8 to 21, 2026 holds 10 weekdays and 2 Saturdays (Aug 8 and 15).
    project, _ = make_project(tmp_path)
    assert run_all(project).returncode == 0
    hourly = json.loads((project / "out" / "meta.json").read_text())["city"]["hourly"]
    weekday = hourly["weekday"]
    assert weekday["in_season"][10] == 2.0  # 10:15 and 10:20 every weekday
    assert weekday["in_season"][11] == 1.0  # the 11:00 street cleaning ticket
    assert weekday["in_season"][12] == 0.0
    assert weekday["out_of_season"][11] == 0.0  # street cleaning left out of season
    assert weekday["out_of_season"][14] == 1.0
    assert hourly["saturday"]["in_season"][12] == 0.5  # the noon ticket on Aug 8 only
    assert len(weekday["in_season"]) == 24


def test_a_map_point_shared_by_many_streets_is_dropped(tmp_path):
    # On the first day, 10 tickets on 5 different streets all carry one exact point, like the
    # point downtown that holds tickets from 25 streets across the city. Those tickets keep their
    # blocks but lose the point, so the blocks have no map point and stay out of the squares.
    office = (-87.6300, 41.8800)
    streets = ["W MADISON ST", "N CLARK ST", "S STATE ST", "W LAKE ST", "N WELLS ST"]
    extra = [[105, "09:00", *office, f"10{i} {street}", 0, 50.0] for i in range(2) for street in streets]

    def rows(d):
        return day_rows(d) + (extra if d == FIRST else [])

    project, _ = make_project(tmp_path, rows=rows)
    run = run_all(project)
    assert run.returncode == 0, run.stderr
    assert sorted(blocks_in_cells(project)) == ["200 E OHIO ST", "300 E OHIO ST"]
    report = sorted((project / "reports").glob("*.md"))[-1].read_text()
    assert "10 tickets on 1 map points shared by 5 or more streets" in report


def test_stats_hold_every_day_by_ticket_type_and_the_busiest_blocks(tmp_path):
    # Each day: two EXPIRED METER ($70), one COMMERCIAL LOADING ZONE ($60), one STREET CLEANING
    # ($60); the first day adds one unreadable EXPIRED METER ($70).
    project, _ = make_project(tmp_path)
    assert run_all(project).returncode == 0
    stats = json.loads((project / "out" / "stats.json").read_text())
    first = stats["days"][0]
    assert (first["day"], first["tickets"], first["fines"]) == ("2026-08-08", 5, 330.0)
    assert sorted(first["types"]) == [[0, 3, 210.0], [1, 1, 60.0], [2, 1, 60.0]]
    # By hour: 10:15 and 10:20, 11:00, the unreadable noon ticket, and 2:41 PM.
    assert {h: n for h, n in enumerate(first["hours"]) if n} == {10: 2, 11: 1, 12: 1, 14: 1}
    assert len(stats["days"]) == 14
    # Busiest blocks, most tickets first, for each range the Data page offers: the Ohio block's
    # 3 a day, then the block east of it with 1 a day.
    assert [b[:3] for b in stats["blocks"]["all"]] == [["200 E OHIO ST", 42, 2660.0], ["300 E OHIO ST", 14, 980.0]]
    assert [b[:3] for b in stats["blocks"]["7"]] == [["200 E OHIO ST", 21, 1330.0], ["300 E OHIO ST", 7, 490.0]]
    assert "30" not in stats["blocks"]  # 14 days of history: no 30-day list
    meta = json.loads((project / "out" / "meta.json").read_text())
    assert meta["city"]["fines"] == 14 * 260.0 + 70.0


def night_rows(d):
    """day_rows plus three night shifts. Officer 105 works Mon Aug 10, 11 PM to 12:50 AM; officer
    106 Fri Aug 7 (the day before the history) 11:50 PM to 12:10 AM; officer 107 the last day,
    Aug 21, 11:40 PM to 12:05 AM on Aug 22, after the history."""
    rows = day_rows(d)
    extra = {
        date(2026, 8, 10): [[105, "23:00", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0],
                            [105, "23:30", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0]],
        date(2026, 8, 11): [[105, "00:20", -87.6232, 41.8925, "204 E OHIO ST", 2, 60.0],
                            [105, "00:50", -87.6232, 41.8925, "204 E OHIO ST", 2, 60.0]],
        BEFORE: [[106, "23:50", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0]],
        FIRST: [[106, "00:10", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0]],
        LAST: [[107, "23:40", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0]],
        LAST + timedelta(days=1): [[107, "00:05", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0]],
    }
    return rows + extra.get(d, []) if d <= LAST else extra.get(d, [])


def test_night_tickets_count_on_the_day_they_were_written(tmp_path):
    project, source = make_project(tmp_path, rows=night_rows)
    # Ora files every ticket of officer 105's shift under Aug 10, where it started.
    assert sorted(r[1] for r in json.loads((source / "days" / "2026-08-10.json").read_text()) if r[0] == 105) == ["00:20", "00:50", "23:00", "23:30"]
    run = run_all(project)
    assert run.returncode == 0, run.stderr
    stats = {d["day"]: d for d in json.loads((project / "out" / "stats.json").read_text())["days"]}
    assert stats["2026-08-10"]["hours"][23] == 2 and stats["2026-08-10"]["hours"][0] == 0
    assert stats["2026-08-11"]["hours"][0] == 2
    # Officer 106's 12:10 AM ticket is on the first day; the 11:50 PM one before it is not counted.
    assert stats["2026-08-08"]["hours"][0] == 1
    assert sum(d["tickets"] for d in stats.values()) == 14 * 4 + 1 + 4 + 1 + 1
    # Officer 107's 12:05 AM ticket falls after the history: in the shift, not in any count by day.
    city = json.loads((project / "out" / "meta.json").read_text())["city"]
    assert city["tickets"] == 14 * 4 + 1 + 4 + 1 + 1
    report = sorted((project / "reports").glob("*.md"))[-1].read_text()
    assert "Night tickets moved to the day they were written (Ora files a shift under its start day): 4 from 3 day files" in report


def test_shifts_run_past_midnight_and_publish_with_their_tickets(tmp_path):
    project, _ = make_project(tmp_path, rows=night_rows)
    assert run_all(project).returncode == 0
    out = project / "out" / "park"
    o105 = json.loads((out / "officers" / "105.json").read_text())
    # One shift from 11 PM Aug 10 to 12:50 AM: 1490 minutes after Aug 10's midnight.
    assert o105["shifts"] == [["2026-08-10", 1380, 1490, 4, 260.0]]
    assert o105["ranges"] == ["7", "all"] and o105["totals"][1] == [260.0, 4, 1, 0]
    shift = json.loads((out / "officers" / "105" / "2026-08-10-2300.json").read_text())
    assert [row[0] for row in shift["tickets"]] == [1380, 1410, 1460, 1490]
    assert shift["tickets"][0][1:4] == ["204 E OHIO ST", 0, 70.0]
    # Officer 101 writes at 10:15 and 2:41 PM: 4 h 26 min apart, two shifts a day.
    o101 = json.loads((out / "officers" / "101.json").read_text())
    assert len(o101["shifts"]) == 28 and o101["totals"][1] == [1820.0, 28, 28, 0]
    # Officer 107's last-day shift keeps its after-midnight ticket; the count by day does not.
    o107 = json.loads((out / "officers" / "107.json").read_text())
    assert o107["shifts"] == [["2026-08-21", 1420, 1445, 2, 140.0]] and o107["totals"][0][:2] == [70.0, 1]
    # Officer 106's shift started the day before the history: not listed, its first-day ticket counted.
    o106 = json.loads((out / "officers" / "106.json").read_text())
    assert o106["shifts"] == [] and o106["totals"][1][:3] == [70.0, 1, 0]
    assert all(len(p) == 3 for p in o101["points"]) and len(o101["points"]) == 28


def test_unreadable_officers_count_in_the_totals_and_rankings(tmp_path):
    unread = {date(2026, 8, 20): (3, 180.0), FIRST: (2, 100.0), BEFORE: (9, 900.0)}
    project, _ = make_project(tmp_path, unread=unread)
    run = run_all(project)
    assert run.returncode == 0, run.stderr
    city = json.loads((project / "out" / "meta.json").read_text())["city"]
    assert city["tickets"] == 14 * 4 + 1 + 5
    assert city["windows"][0]["tickets"] == 28 + 3 and city["windows"][0]["fines"] == 1820.0 + 180.0
    stats = {d["day"]: d for d in json.loads((project / "out" / "stats.json").read_text())["days"]}
    assert stats["2026-08-20"]["unread"] == [3, 180.0] and stats["2026-08-19"]["unread"] == [0, 0.0]
    assert stats["2026-08-20"]["tickets"] == 4  # a day's own tickets keep their types and hours
    board = json.loads((project / "out" / "park" / "officers.json").read_text())
    assert board["order"] == ["7", "all"] and board["ranges"] == {"7": "2026-08-15", "all": "2026-08-08"}
    assert board["unreadable"] == [[180.0, 3], [280.0, 5]]
    assert [101, [910.0, 14, 14], [1820.0, 28, 28]] in board["officers"]
    checks = json.loads((project / "out" / "officer-checks.json").read_text())
    week = checks[0]
    assert week["officer_tickets"] + week["unreadable_tickets"] == city["windows"][0]["tickets"]
    assert week["officer_fines"] + week["unreadable_fines"] == city["windows"][0]["fines"]
    assert week["top"] == [101, 910.0, 14, 14]


def test_shifts_that_do_not_match_oras_stop_the_run(tmp_path):
    def edit(shifts):
        shifts["102"][3][1] += 1  # Ora says one more ticket on one shift
    project, _ = make_project(tmp_path, shift_edit=edit)
    run = run_all(project)
    assert run.returncode != 0
    assert "officer 102: shifts do not match Ora's daily.json" in run.stderr
    assert not (project / "out").exists()


def test_a_day_whose_totals_do_not_match_its_file_stops_the_run(tmp_path):
    def edit(totals):
        totals["2026-08-12"][0] += 1
    project, _ = make_project(tmp_path, total_edit=edit)
    run = run_all(project)
    assert run.returncode != 0
    assert "2026-08-12: daily.json counts 5 tickets with a readable officer, the day file holds 4" in run.stderr
    assert not (project / "out").exists()


def test_a_day_copied_before_it_settled_is_fetched_again():
    from parknark.download import settled
    from parknark.settings import load_settings
    settings = load_settings(ROOT / "settings.toml")
    day = date(2026, 11, 20)
    copied = lambda d: {"downloaded": f"{d.isoformat()}T19:33:00+00:00"}
    # Ora re-pulls the last 7 days each night: Nov 24's copy of Nov 20 can still change.
    assert not settled(copied(date(2026, 11, 24)), day, settings)
    assert not settled(copied(date(2026, 11, 28)), day, settings)
    assert settled(copied(date(2026, 11, 29)), day, settings)


def test_an_early_shift_and_a_night_shift_on_one_day_are_told_apart(tmp_path):
    # Like officer 203 on Oct 31: an early shift 12:10 to 12:40 AM on Aug 12, then a night shift
    # from 9 PM Aug 12 to 12:11 AM Aug 13. Ora files all five under Aug 12; 12:10 and 12:11 could
    # each be either day, and the night shift's count and fines in daily.json decide.
    def rows(d):
        extra = {
            date(2026, 8, 12): [[108, "00:10", -87.6232, 41.8925, "204 E OHIO ST", 0, 50.0],
                                [108, "00:12", -87.6232, 41.8925, "204 E OHIO ST", 0, 50.0],
                                [108, "00:40", -87.6232, 41.8925, "204 E OHIO ST", 0, 50.0],
                                [108, "21:00", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0]],
            date(2026, 8, 13): [[108, "00:11", -87.6232, 41.8925, "204 E OHIO ST", 2, 75.0]],
        }
        return day_rows(d) + extra.get(d, [])
    project, _ = make_project(tmp_path, rows=rows)
    run = run_all(project)
    assert run.returncode == 0, run.stderr
    o108 = json.loads((project / "out" / "park" / "officers" / "108.json").read_text())
    assert o108["shifts"] == [["2026-08-12", 10, 40, 3, 150.0], ["2026-08-12", 1260, 1451, 2, 145.0]]
    stats = {d["day"]: d for d in json.loads((project / "out" / "stats.json").read_text())["days"]}
    assert stats["2026-08-13"]["hours"][0] == 1 and stats["2026-08-12"]["hours"][0] == 3


def test_the_window_before_each_range_is_published_for_the_place_change_arrow(tmp_path):
    project, _ = make_project(tmp_path)
    assert run_all(project).returncode == 0
    board = json.loads((project / "out" / "park" / "officers.json").read_text())
    # 14 days of history: the 7 days before the last 7 fit; there is no 30-day range.
    assert board["previous"]["7"]["first"] == "2026-08-08" and board["previous"]["7"]["last"] == "2026-08-14"
    assert [101, 910.0, 14] in board["previous"]["7"]["officers"]
    assert "all" not in board["previous"]
