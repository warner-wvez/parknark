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


def test_one_command_publishes_the_block_the_app_reads(tmp_path):
    project, _ = make_project(tmp_path)
    run = run_all(project)
    assert run.returncode == 0, run.stderr

    meta = json.loads((project / "out" / "meta.json").read_text())
    assert meta["history"] == {"first": "2026-08-08", "last": "2026-08-21"}
    assert meta["types"] == TYPES
    assert meta["blocks"] == ["200 E OHIO ST"]

    block = json.loads((project / "out" / "blocks" / "200-e-ohio-st.json").read_text())
    assert block["block"] == "200 E OHIO ST"
    # 14 days, 3 tickets a day on the block once "212 EOHIO ST" is repaired.
    assert len(block["tickets"]) == 42
    assert sorted(block["addresses"]) == ["204 E OHIO ST", "212 EOHIO ST"]
    assert [n["block"] for n in block["neighbors"]] == ["300 E OHIO ST"]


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
    block = json.loads((project / "out" / "blocks" / "200-e-ohio-st.json").read_text())
    assert len(block["tickets"]) == 41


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
