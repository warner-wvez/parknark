"""settings.toml, read once into one frozen object."""

import tomllib
from dataclasses import dataclass
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Settings:
    base_url: str
    repull_days: int
    history_start: date
    holidays: frozenset
    sweeping_months: frozenset
    sweeping_types: frozenset
    quick_minutes: tuple
    min_minutes: int
    step_minutes: int
    distance_m: float
    m: float
    min_block_tickets: int
    max_unreadable_share: float
    bar_points: float
    min_cases: int
    quiet_hours_right: float
    example_block: str
    cell_m: int
    reference_lat: float
    parity_blocks: tuple
    nearby_ranked: int
    fake_point_min_streets: int
    fake_point_min_tickets: int
    center_radius_m: int
    quiet_grid: int
    quiet_first: int
    quiet_last: int
    quiet_min_starts: int
    busiest_minutes: int
    shift_gap_minutes: int


def load_settings(path=ROOT / "settings.toml"):
    raw = tomllib.loads(Path(path).read_text(encoding="utf-8"))
    return Settings(
        base_url=raw["source"]["base_url"].rstrip("/"),
        repull_days=raw["source"]["repull_days"],
        history_start=date.fromisoformat(raw["history"]["start"]),
        holidays=frozenset(date.fromisoformat(d) for d in raw["days"]["holidays"]),
        sweeping_months=frozenset(raw["season"]["sweeping_months"]),
        sweeping_types=frozenset(raw["season"]["sweeping_types"]),
        quick_minutes=tuple(raw["stay"]["quick_minutes"]),
        min_minutes=raw["stay"]["min_minutes"],
        step_minutes=raw["stay"]["step_minutes"],
        distance_m=float(raw["nearby"]["distance_m"]),
        m=float(raw["nearby"]["m"]),
        min_block_tickets=raw["nearby"]["min_block_tickets"],
        max_unreadable_share=raw["checks"]["max_unreadable_share"],
        bar_points=raw["proof"]["bar_points"],
        min_cases=raw["proof"]["min_cases"],
        quiet_hours_right=raw["proof"]["quiet_hours_right"],
        example_block=raw["example"]["block"],
        cell_m=raw["cells"]["size_m"],
        reference_lat=raw["cells"]["reference_lat"],
        parity_blocks=tuple(raw["parity"]["blocks"]),
        nearby_ranked=raw["nearby"]["ranked"],
        fake_point_min_streets=raw["cleaning"]["fake_point_min_streets"],
        fake_point_min_tickets=raw["cleaning"]["fake_point_min_tickets"],
        center_radius_m=raw["cleaning"]["center_radius_m"],
        quiet_grid=raw["quiet"]["grid_minutes"],
        quiet_first=raw["quiet"]["first_start"],
        quiet_last=raw["quiet"]["last_start"],
        quiet_min_starts=raw["quiet"]["min_starts"],
        busiest_minutes=raw["quiet"]["busiest_minutes"],
        shift_gap_minutes=raw["officers"]["shift_gap_minutes"],
    )
