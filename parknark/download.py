"""Ora's ticket files, copied into raw/ exactly as downloaded.

Each version of a file is kept under its fingerprint, so a day that Ora re-pulls and changes
gains a second file instead of overwriting the first. raw/manifest.jsonl records every file a
run downloads, in order; the last line for a file names its newest version.
"""

import hashlib
import json
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from parknark.stops import RunStopped

USER_AGENT = "parknark"


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def keep(raw_dir, name, body):
    """Store one downloaded file under its fingerprint and add a line to the manifest."""
    digest = hashlib.sha256(body).hexdigest()
    folder = raw_dir / name
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{digest[:12]}.json"
    if not path.exists():
        path.write_bytes(body)
    entry = {
        "name": name,
        "file": str(path.relative_to(raw_dir)),
        "size": len(body),
        "sha256": digest,
        "downloaded": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    with open(raw_dir / "manifest.jsonl", "a", encoding="utf-8") as manifest:
        manifest.write(json.dumps(entry) + "\n")
    return entry


def newest(raw_dir):
    """The newest version of every file, from the manifest: name -> manifest entry."""
    found = {}
    manifest = raw_dir / "manifest.jsonl"
    if manifest.exists():
        for line in manifest.read_text(encoding="utf-8").splitlines():
            entry = json.loads(line)
            found[entry["name"]] = entry
    return found


def download(settings, raw_dir):
    """Fetch the type list and every day from the history start to Ora's last day.

    Days older than Ora's re-pull window are fetched once. Returns the entries fetched this run.
    """
    raw_dir = Path(raw_dir)
    fetched = []
    try:
        officers = fetch(f"{settings.base_url}/officers.json")
    except (urllib.error.URLError, OSError) as error:
        raise RunStopped(f"cannot read the source's officers.json: {error}") from error
    fetched.append(keep(raw_dir, "officers", officers))
    last = date.fromisoformat(json.loads(officers)["last"])

    have = newest(raw_dir)
    settled_before = last - timedelta(days=settings.repull_days - 1)
    day = settings.history_start
    while day <= last:
        name = f"days/{day.isoformat()}"
        if name not in have or day >= settled_before:
            try:
                body = fetch(f"{settings.base_url}/days/{day.isoformat()}.json")
            except (urllib.error.URLError, OSError) as error:
                raise RunStopped(f"day {day.isoformat()} is missing from the source: {error}") from error
            fetched.append(keep(raw_dir, name, body))
        day += timedelta(days=1)
    return fetched
