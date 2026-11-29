"""Tests for the ZIP extractors: output contract, no prices, and spot checks verified against the rendered PDF pages.

Run from catalogue/:  python -m pytest tests/test_zip.py -q
(The tests read raw/zip-*.jsonl; regenerate with the three extractors/zip_*.py scripts first.)
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "extractors"))

from zip_common import (expand_part_line, extract_oem, header_to_make, norm_part, parse_fitment,  # noqa: E402
                        strip_prices)

FILES = {
    "catalogue": ROOT / "raw" / "zip-catalogue-2026-03.jsonl",
    "cabin": ROOT / "raw" / "zip-cabin-2026-01.jsonl",
    "pricelist": ROOT / "raw" / "zip-pricelist-2026-03.jsonl",
}
KEYS = {"source", "source_ref", "source_type", "brand", "product_type", "name_raw", "part_number", "alt_part_numbers",
        "specs", "fitment", "fitment_raw", "fits_all_cars", "vehicle_segment", "description_raw", "image_urls",
        "image_files", "confidence", "notes"}
SEGMENTS = {"car", "suv", "lcv", "cv", "2w", "3w", "tractor", "unknown"}
PART_RE = re.compile(r"^Z[A-Z]-\d{4}[A-Z]?$")


def load(name: str) -> dict[str, dict]:
    path = FILES[name]
    if not path.exists():
        pytest.skip(f"{path.name} not generated")
    return {r["part_number"]: r for r in map(json.loads, path.read_text(encoding="utf-8").splitlines())}


@pytest.fixture(scope="module", params=list(FILES))
def recs(request):
    return load(request.param)


# --------------------------------------------------------------------------- contract

def test_schema_and_values(recs):
    assert len(recs) > 150
    for part, r in recs.items():
        assert set(r) == KEYS, part
        assert PART_RE.match(part), part
        assert r["brand"] == "ZIP" and r["source_type"] == "pdf"
        assert r["vehicle_segment"] in SEGMENTS
        assert r["confidence"] in {"high", "medium", "low"}
        assert isinstance(r["fitment"], list) and isinstance(r["alt_part_numbers"], list)
        assert r["product_type"] and r["name_raw"]


def test_no_prices_anywhere(recs):
    blob = "\n".join(json.dumps({k: v for k, v in r.items() if k not in ("source", "source_ref")}, ensure_ascii=False)
                     for r in recs.values())
    for bad in ("M.R.P", "MRP", "List Price", "LIST PRICE", "₹", "price"):
        assert bad.lower() not in blob.lower(), bad
    # amounts such as 1200.00 / 650.00 must never survive
    assert not re.search(r"(?<![\d.])\d{2,}\.00(?!\d)", blob)


def test_image_files_exist(recs):
    for part, r in recs.items():
        for f in r["image_files"]:
            assert (ROOT / f).exists(), (part, f)


# --------------------------------------------------------------------------- unit tests

def test_strip_prices():
    assert strip_prices("A4 (List Price 1000.00) 1400.00") == "A4"
    assert strip_prices("SANTRO M.R.P. ` 1,200.00 1.25 L") == "SANTRO 1.25 L"


def test_expand_and_norm_part():
    assert expand_part_line("ZC-6303/6306") == ["ZC-6303", "ZC-6306"]
    assert expand_part_line("ZA-4057/73") == ["ZA-4057", "ZA-4073"]
    assert norm_part("ZO- 1161") == "ZO-1161"


def test_extract_oem():
    txt, nums = extract_oem("BMW X1 (F48)/ i8 PETROL / DIESEL (11428570590)")
    assert nums == ["11428570590"] and "11428570590" not in txt
    _, nums = extract_oem("Jaguar F-Pace X761 (2015 Onwards)")
    assert nums == []


def test_parse_fitment_years_and_notes():
    fit, _ = parse_fitment("E90 E-84 (2006 to 2011) / 3 SERIES (5TH GEN)", "BMW")
    assert fit[0]["year_from"] == 2006 and fit[0]["year_to"] == 2011
    fit, extra = parse_fitment("A6 O/M (SET OF 2 PCS)", "Audi")
    assert fit[0]["model"] == "A6" and fit[0]["note"] == "O/M" and extra["pack_size"] == "set of 2 pcs"


def test_header_to_make():
    assert header_to_make("SUITABLE FOR LAND LOVER") == ("Land Rover", None)
    assert header_to_make("SUITABLE FOR TT TRUCKS AND BUSES") == ("Tata", "cv")
    assert header_to_make("SUITABLE FOR TWO-WHEELERS") == (None, "2w")
    assert header_to_make("SUITABLE FOR 3-WHEELRS / LCVS") == (None, "3w/lcv")


# --------------------------------------------------------------------------- spot checks (checked against page images)

def fits(rec):
    return {(f["make"], f["model"]) for f in rec["fitment"]}


def test_catalogue_counts_and_types():
    c = load("catalogue")
    assert 900 <= len(c) <= 1000
    types = {r["product_type"] for r in c.values()}
    assert {"oil filter", "air filter", "fuel filter", "cabin filter", "kit"} <= types
    assert sum(r["product_type"] == "kit" for r in c.values()) == 8


def test_catalogue_spot_checks():
    c = load("catalogue")
    r = c["ZO-1161"]
    assert r["product_type"] == "oil filter" and ("Chevrolet", "TAVERA") in fits(r) and r["vehicle_segment"] == "car"
    r = c["ZA-5001"]  # p13: BMW F20/F30/F34 diesel air filter with OEM 13718511668
    assert r["alt_part_numbers"][0] == "13718511668" and r["fitment"][0]["make"] == "BMW"
    r = c["ZC-6355C"]  # p13 (Audi/Skoda) activated carbon, 284x30x200
    assert r["specs"]["media"] == "activated carbon" and r["specs"]["dimensions_mm"] == "284x30x200"
    r = c["ZC-6919"]   # p14 BMW X3 set of 2, 165x30x88
    assert r["specs"]["dimensions_mm"] == "165x30x88" and "64119237159" in r["alt_part_numbers"]
    r = c["ZK-8004"]   # kit p12: Maruti service kit ZO-1005 + ZD-3163
    assert r["product_type"] == "kit" and r["specs"]["kit_type"] == "service kit"
    assert r["specs"]["kit_contents"] == ["ZO-1005 x1", "ZD-3163 x1"]
    r = c["ZO-9155"]   # p40 TT (Tata) trucks and buses
    assert r["vehicle_segment"] == "cv" and r["fitment"][0]["make"] == "Tata"
    r = c["ZO-0101"]   # p41 two-wheeler
    assert r["vehicle_segment"] == "2w"
    r = c["ZA-9426"]   # p38 truck
    assert r["vehicle_segment"] == "cv"
    r = c["ZC-6573"]   # p22 "Universal Air Purifier Filter"
    assert r["product_type"] == "cabin air purifier filter"
    r = c["ZD-3575"]   # p22 diesel filter Jeep Compass/Harrier
    assert r["product_type"] == "fuel filter" and r["specs"]["fuel_type"] == "diesel"


def test_cabin_spot_checks():
    c = load("cabin")
    assert 180 <= len(c) <= 200
    assert all(r["product_type"] == "cabin filter" or "purifier" in r["product_type"] for r in c.values())
    r = c["ZC-6501"]
    assert r["fitment"][0]["make"] == "Audi" and r["specs"]["dimensions_mm"] == "279x34x240"
    assert set(r["alt_part_numbers"]) == {"LA0386", "49408633", "CUK2450"}
    r = c["ZC-6303"]
    assert "ZC-6303/6306" in (r["notes"] or "") and r["fitment"][0]["make"] == "Honda"
    r = c["ZC-6572C"]
    assert r["specs"]["media"] == "activated carbon"


def test_pricelist_spot_checks():
    c = load("pricelist")
    assert 780 <= len(c) <= 850
    r = c["ZO-1465"]  # p3: Audi A4 / Superb T-2 / Laura T-2 / Yeti (petrol)
    assert r["product_type"] == "oil filter" and r["fitment"][0]["make"] == "Audi"
    r = c["ZD-3131"]  # p3 and p15: appears under several sections
    assert r["alt_part_numbers"] == [] and r["product_type"] == "fuel filter"
    r = c["ZA-4057"]  # printed as ZA-4057/73 on p15
    assert "ZA-4073" in c and r["vehicle_segment"] in {"lcv", "3w"}
    r = c["ZC-6151"]  # p5 / p18 cabin filter, make column abbreviation FRD
    assert r["fitment"][0]["make"] == "Ford"
    r = c["ZK-9000"]
    assert r["product_type"] == "kit" and "ZA-4253 x1" in r["specs"]["kit_contents"]
