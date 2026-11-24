"""Addresses to blocks.

A block is one street, cross street to cross street, both sides: the house number rounded down
to the hundred, plus the street ("204 E OHIO ST" is on block "200 E OHIO ST").

The cleaner fixes one known reading error: a direction glued to the street name ("ELAKE ST" for
"E LAKE ST"). It splits only when the split form is a street the ticket files already hold, so a
real name such as WESTERN is never cut into "W ESTERN".
"""

import re

DIRECTIONS = {"N", "S", "E", "W"}
SUFFIXES = {
    "ST", "AVE", "BLVD", "DR", "PL", "RD", "CT", "PKWY", "TER", "WAY", "LN", "HWY", "SQ",
    "PLZ", "CIR", "ROW", "EXPY",
}
ADDRESS = re.compile(r"^(\d+)\s+(.+)$")
GLUED = re.compile(r"^([NSEW])([A-Z0-9].*)$")


def tidy(text):
    return " ".join(text.upper().split())


def _has_name(street):
    """A street needs a name besides its direction and suffix ("S ST" has none; "N BROADWAY" does)."""
    words = street.split()
    if words and words[0] in DIRECTIONS:
        words = words[1:]
    return any(word not in SUFFIXES for word in words)


class StreetBook:
    """Every street the ticket files hold with a direction in front, used to repair the rest."""

    def __init__(self, streets):
        self.streets = frozenset(streets)

    @classmethod
    def from_addresses(cls, addresses):
        streets = set()
        for address in addresses:
            match = ADDRESS.match(tidy(address or ""))
            if match:
                street = match.group(2)
                if street.split()[0] in DIRECTIONS and _has_name(street):
                    streets.add(street)
        return cls(streets)

    def street_of(self, street):
        """The street as the book knows it, with a glued direction split off when that is safe."""
        if street.split()[0] in DIRECTIONS:
            return street
        glued = GLUED.match(street)
        if glued:
            split = f"{glued.group(1)} {glued.group(2)}"
            if split in self.streets:
                return split
        return street

    def block_of(self, address):
        """The block an address sits on, or None when the address cannot be read."""
        match = ADDRESS.match(tidy(address or ""))
        if not match:
            return None
        street = self.street_of(match.group(2))
        if not _has_name(street):
            return None
        hundred = int(match.group(1)) // 100 * 100
        return f"{hundred} {street}"
