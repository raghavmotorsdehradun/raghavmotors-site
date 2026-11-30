"""The independent image review must catch cross-brand links, price text and wrong grades."""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from imagecheck.__main__ import RULES, brand_vocab, find_brands, grade_mismatch, source_allowed


def test_reads_brand_names_on_a_label():
    v = brand_vocab()
    assert find_brands("Castrol | EDGE | 5W-30", v) == {"Castrol"}
    assert "Mobis" in find_brands("MOBIS Genuine Parts", v)
    assert "Liqui Moly" in find_brands("LIQUI | MOLY | Motor Protect", v)
    assert find_brands("zipper unzip", v) == set()          # short names need a whole word


def test_castrol_photo_can_never_serve_a_mobis_product():
    v = brand_vocab()
    seen = find_brands("Castrol | MAGNATEC", v)
    assert seen and "Mobis" not in seen                       # foreign label -> reviewer rejects the link
    assert not source_allowed("Mobis", "https://www.castrol.com/x.png")
    assert source_allowed("Castrol", "https://www.castrol.com/x.png")
    assert not source_allowed("Castrol", "https://www.amazon.in/x.png")
    assert not source_allowed("Galio", "https://cdn.shopify.com/s/files/1/0000/0000/0000/x.jpg")  # someone else's shop


def test_price_and_offer_text_is_banned():
    pats = [re.compile(p, re.I) for p in RULES["banned_text"]]
    for t in ("MRP:3450/-", "Sale: 3278", "Special Deal", "20% OFF", "Rs. 450"):
        assert any(p.search(t) for p in pats), t
    assert not any(p.search("Castrol EDGE 5W-30 3.5L API SP") for p in pats)


def test_grade_on_the_pack_must_match_the_product():
    p = {"name": "Shell Helix HX5 15W-40", "specs": {"viscosity": "15W-40"}}
    assert grade_mismatch(p, "Shell | HELIX | HX5 | 10W-30")
    assert grade_mismatch(p, "Shell | HELIX | HX5 | 15W-40") is None
    assert grade_mismatch({"name": "Mobil 1 0W-40", "specs": {}}, "Mobil | OW-40") is None   # OCR reads 0 as O
    assert grade_mismatch({"name": "Brake pad", "specs": {}}, "5W-30") is None
