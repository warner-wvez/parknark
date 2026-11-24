"""An address becomes its block: the house number rounded down to the hundred, plus the street.

The street book is built from every address in the ticket files, so the cleaner only repairs a
street into a form the data already holds.
"""

import pytest

from parknark.addresses import StreetBook

BOOK = StreetBook.from_addresses(
    [
        "204 E OHIO ST",
        "100 E LAKE ST",
        "1500 E 9TH ST",
        "2400 N ELSTON AVE",
        "1999 N CLARK ST",
        "45 W ERIE ST",
        "2812 N BROADWAY",
    ]
)


@pytest.mark.parametrize(
    "address, block",
    [
        ("204 E OHIO ST", "200 E OHIO ST"),
        ("1999 N CLARK ST", "1900 N CLARK ST"),
        ("45 W ERIE ST", "0 W ERIE ST"),
        ("12000 S HALSTED ST", "12000 S HALSTED ST"),
    ],
)
def test_house_number_rounds_down_to_the_hundred(address, block):
    assert BOOK.block_of(address) == block


def test_spacing_and_case_do_not_split_a_block():
    assert BOOK.block_of("  204  e ohio st ") == "200 E OHIO ST"


@pytest.mark.parametrize(
    "address, block",
    [
        ("130 ELAKE ST", "100 E LAKE ST"),
        ("1530 E9TH ST", "1500 E 9TH ST"),
    ],
)
def test_direction_glued_to_the_street_is_split_off(address, block):
    assert BOOK.block_of(address) == block


def test_a_street_is_only_split_into_a_form_the_data_holds():
    # "W ESTERN AVE" is not a street in the book, so WESTERN stays whole.
    assert BOOK.block_of("2400 WESTERN AVE") == "2400 WESTERN AVE"


def test_a_real_street_starting_with_a_direction_letter_is_left_alone():
    assert BOOK.block_of("2410 N ELSTON AVE") == "2400 N ELSTON AVE"


@pytest.mark.parametrize("address", ["", None, "S ST", "N DR", "OHIO ST", "   "])
def test_unreadable_addresses_have_no_block(address):
    assert BOOK.block_of(address) is None


def test_a_street_with_no_suffix_is_still_a_street():
    assert BOOK.block_of("2855 N BROADWAY") == "2800 N BROADWAY"
