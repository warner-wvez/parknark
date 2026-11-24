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
    tickets, types, unreadable, dropped = read_tickets(raw, files, settings.history_start, last, settings)
    history = History(tickets, settings.history_start, last, settings)
    files_out = outputs(history, settings, types, tickets)
    publish(root, files_out)
    cells = sum(1 for name in files_out if name.startswith("park/cells/"))
    placed = len(history.centers)
    unplaced = len(history.by_block_day) - placed

    lines = [
        f"# ParkNark run {started:%Y-%m-%d %H:%M:%S}",
        "",
        f"- History: {settings.history_start} to {last}",
        f"- Tickets: {len(tickets)}; unreadable addresses: {unreadable} ({unreadable / len(tickets):.2%})",
        f"- Map points dropped: {dropped['tickets']} tickets on {dropped['points']} map points shared by "
        f"{settings.fake_point_min_streets} or more streets",
        f"- Blocks published: {placed} in {cells} squares; {unplaced} blocks have no ticket with a map point and are left out",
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
