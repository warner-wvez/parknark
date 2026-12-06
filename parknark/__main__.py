"""One command from Ora's ticket files to every published number.

    uv run python -m parknark all        download, build, check, publish to out/
    uv run python -m parknark download   download only

A failed check stops the run and leaves out/ as it was.
"""

import argparse
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

from parknark.chance import History
from parknark.download import download, newest
from parknark.export import outputs
from parknark.officers import check_shifts, split_shifts
from parknark.officers import unreadable as officer_unreadable
from parknark.settings import ROOT, load_settings
from parknark.stops import RunStopped
from parknark.tickets import read_tickets


def publish(root, files):
    """Write every file to a fresh folder, then swap it in for out/ in one step."""
    staging = root / "out.next"
    if staging.exists():
        shutil.rmtree(staging)
    for name, value in files.items():
        path = staging / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value, separators=(",", ":")), encoding="utf-8")
    out = root / "out"
    old = root / "out.old"
    if out.exists():
        out.rename(old)
    staging.rename(out)
    if old.exists():
        shutil.rmtree(old)


def write_report(root, started, lines):
    reports = root / "reports"
    reports.mkdir(exist_ok=True)
    path = reports / f"{started:%Y-%m-%d-%H%M%S}-run.md"
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path


def run_all(root, settings):
    started = datetime.now()
    raw = root / "raw"
    fetched = download(settings, raw)
    files = newest(raw)
    last = datetime.fromisoformat(
        json.loads((raw / files["officers"]["file"]).read_text(encoding="utf-8"))["last"]
    ).date()
    first = settings.history_start
    tickets, types, unreadable, dropped, read = read_tickets(raw, files, first, last, settings)
    unread = officer_unreadable(read["daily"], read["file_rows"], first, last)
    shifts = split_shifts(tickets, settings.shift_gap_minutes)
    check_shifts(shifts, read["daily"], first, last, read["unsure"])
    history = History(tickets, first, last, settings)
    files_out = outputs(history, settings, types, tickets, unread, shifts)
    publish(root, files_out)
    cells = sum(1 for name in files_out if name.startswith("park/cells/"))
    in_history = sum(1 for t in tickets if first <= t.day <= last)
    placed = len(history.centers)
    unplaced = len(history.by_block_day) - placed

    lines = [
        f"# ParkNark run {started:%Y-%m-%d %H:%M:%S}",
        "",
        f"- History: {settings.history_start} to {last}",
        f"- Tickets with a readable officer, on the day they were written: {in_history}; unreadable addresses: "
        f"{unreadable} of the {read['placed']} read ({unreadable / read['placed']:.2%})",
        f"- Map points dropped: {dropped['tickets']} tickets on {dropped['points']} map points shared by "
        f"{settings.fake_point_min_streets} or more streets",
        f"- Blocks published: {placed} in {cells} squares; {unplaced} blocks have no ticket with a map point and are left out",
        f"- Night tickets moved to the day they were written (Ora files a shift under its start day): "
        f"{sum(read['moved'].values())} from {len(read['moved'])} day files",
        f"- Tickets with no readable officer (in the totals and rankings only): "
        f"{sum(n for n, _ in unread.values())}, ${sum(f for _, f in unread.values()):,.2f}",
        f"- Shifts (no gap over {settings.shift_gap_minutes} minutes), matching Ora's daily.json one for one: "
        f"{sum(1 for _, run in shifts if first <= run[0].day <= last)} by "
        f"{len({o for o, run in shifts if first <= run[0].day <= last})} officers",
        f"- Night shifts whose after-midnight tickets could be either day and stay unsure after matching "
        f"Ora's counts and fines: {len(read['unsure'])}"
        + "".join(f"; officer {o} {d} ({n} tickets, fines off by ${g:,.2f})" for o, d, n, g in read["unsure"]),
        f"- Files downloaded this run: {len(fetched)}",
        "",
        "## Files used (newest version of each)",
        "",
        "| File | Size | SHA-256 |",
        "|---|---|---|",
    ]
    lines += [f"| {e['file']} | {e['size']} | {e['sha256']} |" for _, e in sorted(files.items())]
    return write_report(root, started, lines)


def main(argv=None):
    parser = argparse.ArgumentParser(prog="parknark")
    parser.add_argument("command", choices=["all", "download"])
    parser.add_argument("--root", type=Path, default=ROOT, help="folder holding settings.toml")
    args = parser.parse_args(argv)
    root = args.root.resolve()
    settings = load_settings(root / "settings.toml")
    try:
        if args.command == "download":
            fetched = download(settings, root / "raw")
            print(f"downloaded {len(fetched)} files")
        else:
            report = run_all(root, settings)
            print(f"published out/; report {report.relative_to(root)}")
    except RunStopped as stop:
        print(f"STOPPED: {stop}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
