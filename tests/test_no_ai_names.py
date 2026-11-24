"""Warner's repos never name an AI tool: not in a file, a comment, a credit line, or a commit.

The names are built from pieces so this file does not trip its own check.
"""

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

NAMES = [
    "cl" + "aude",
    "anth" + "ropic",
    "chat" + "gpt",
    "open" + "ai",
    "co" + "pilot",
    "gem" + "ini",
    "co" + "dex",
    r"gpt-?\d",
]
PATTERN = re.compile(r"\b(" + "|".join(NAMES) + r")\b", re.IGNORECASE)

# The commit gate must name the tools whose credit lines it strips. It is Warner's own file,
# shared by every repo on this Mac, and the only exemption.
EXEMPT = {".githooks/commit-msg"}


def git(*args):
    out = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True)
    return out.stdout


def files_headed_for_git():
    listed = git("ls-files", "--cached", "--others", "--exclude-standard").splitlines()
    return [ROOT / name for name in listed if name not in EXEMPT and (ROOT / name).is_file()]


def names_in(text):
    return sorted({m.group(0) for m in PATTERN.finditer(text)})


def test_no_file_names_an_ai_tool():
    found = {}
    for path in files_headed_for_git():
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            text = path.read_bytes().decode("latin-1")
        hits = names_in(text)
        if hits:
            found[str(path.relative_to(ROOT))] = hits
    assert found == {}, f"AI tool named in: {found}"


def test_no_commit_names_an_ai_tool():
    has_commits = subprocess.run(
        ["git", "rev-parse", "--verify", "HEAD"], cwd=ROOT, capture_output=True
    ).returncode == 0
    if not has_commits:
        return
    hits = names_in(git("log", "--format=%an%n%ae%n%cn%n%ce%n%B"))
    assert hits == [], f"AI tool named in commit history: {hits}"
