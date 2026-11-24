"""`python -m parknark all` from tiny made-up source files to the numbers the app reads.

The source is a local folder laid out like Ora's site, read through a file:// address.
"""

import hashlib
import json
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TYPES = ["EXPIRED METER", "STREET CLEANING", "COMMERCIAL LOADING ZONE"]
FIRST, LAST = date(2026, 8, 8), date(2026, 8, 21)


def days(first=FIRST, last=LAST):
    d = first
    while d <= last:
        yield d
        d += timedelta(days=1)


def day_rows(d):
    """Three tickets on the Ohio block every day (one with a glued direction), one on a block
    100 m east, and one unreadable address on the first day only (under the 5% limit)."""
    rows = [
        [101, "10:15", -87.6232, 41.8925, "204 E OHIO ST", 0, 70.0],
        [101, "14:41", -87.6232, 41.8925, "204 E OHIO ST", 2, 60.0],
        [102, "10:20", -87.6220, 41.8925, "301 E OHIO ST", 0, 70.0],
        [103, "11:00", -87.6230, 41.8930, "212 EOHIO ST", 1, 60.0],
    ]
    if d == FIRST:
        rows.append([104, "12:00", None, None, "", 0, 70.0])
    return rows


def make_source(folder, rows=day_rows, skip=(), last=LAST):
    (folder / "days").mkdir(parents=True)
    officers = {"first": FIRST.isoformat(), "last": last.isoformat(), "violations": TYPES}
    (folder / "officers.json").write_text(json.dumps(officers))
    for d in days(last=last):
        if d not in skip:
            (folder / "days" / f"{d.isoformat()}.json").write_text(json.dumps(rows(d)))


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

    # Ora re-pulls a recent day and the file changes.
    changed = source / "days" / "2026-08-21.json"
    changed.write_text(json.dumps(day_rows(LAST)[:2]))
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
