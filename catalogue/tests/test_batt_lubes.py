"""Tests for the battery and lubricant extractors (raw/*.jsonl) and the no-price rule."""
import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
PDFS = ROOT / "inputs" / "pdf"

FILES = {
    "amaron_battery.jsonl": 69,
    "sf_battery.jsonl": 70,
    "amaron_lubes.jsonl": 184,
    "motul.jsonl": 249,
    "liquimoly.jsonl": 125,
    "liquimoly-special-tec.jsonl": 11,
    "liquimoly-2w.jsonl": 31,
    "liquimoly-oil-brochure.jsonl": 128,
    "liquimoly-additives-brochure.jsonl": 70,
}
KEYS = {"source", "source_ref", "source_type", "brand", "product_type", "name_raw", "part_number",
        "alt_part_numbers", "specs", "fitment", "fitment_raw", "fits_all_cars", "vehicle_segment",
        "description_raw", "image_urls", "image_files", "confidence", "notes"}
SEGMENTS = {"car", "suv", "lcv", "cv", "2w", "3w", "tractor", "unknown"}
BAD_KEY = re.compile(r"price|mrp|rrp|rtp|rbp|gst|dealer|cost|rupee", re.I)
BAD_TEXT = re.compile(r"₹|\bRs\.?\s*\d|\bMRP\b|\bRRP\b|\bRTP\b|\bRBP\b|\bGST\b", re.I)


def load(name):
    return [json.loads(l) for l in (RAW / name).read_text().splitlines()]


@pytest.mark.parametrize("name,count", FILES.items())
def test_counts_and_schema(name, count):
    recs = load(name)
    assert len(recs) == count
    for r in recs:
        assert set(r) == KEYS
        assert r["vehicle_segment"] in SEGMENTS
        assert r["confidence"] in {"high", "medium", "low"}
        assert r["source_type"] == "pdf"
        assert r["name_raw"]
        assert isinstance(r["specs"], dict)
        assert r["fitment"] == [] and r["fitment_raw"] == []


@pytest.mark.parametrize("name", FILES)
def test_no_price_keys_or_words(name):
    for r in load(name):
        assert not any(BAD_KEY.search(k) for k in r)
        assert not any(BAD_KEY.search(k) for k in r["specs"])
        blob = json.dumps({k: v for k, v in r.items() if k not in ("description_raw", "source_ref")}, ensure_ascii=False)
        assert not BAD_TEXT.search(blob), blob[:200]
        if r["description_raw"]:
            assert not BAD_TEXT.search(r["description_raw"])


def test_batteries_not_marked_fits_all():
    for n in ("amaron_battery.jsonl", "sf_battery.jsonl"):
        for r in load(n):
            if r["product_type"].endswith("battery") or "inverter" in r["product_type"]:
                assert r["fits_all_cars"] is False


def test_inverter_and_ups_are_unknown_segment():
    for r in load("amaron_battery.jsonl"):
        if r["product_type"] in ("inverter battery", "home UPS inverter"):
            assert r["vehicle_segment"] == "unknown"


def test_unique_part_numbers_within_source():
    for n in ("amaron_battery.jsonl", "sf_battery.jsonl", "amaron_lubes.jsonl", "liquimoly.jsonl",
              "liquimoly-special-tec.jsonl", "liquimoly-2w.jsonl"):
        pns = [r["part_number"] for r in load(n)]
        assert len(pns) == len(set(pns)), n


def test_motul_has_no_part_numbers():
    assert all(r["part_number"] is None for r in load("motul.jsonl"))


def test_two_wheeler_oils_marked_2w():
    for r in load("amaron_lubes.jsonl"):
        if "-MC-" in r["part_number"] or r["part_number"].split("-")[1].endswith("MC"):
            assert r["vehicle_segment"] == "2w"
    assert all(r["vehicle_segment"] == "2w" for r in load("liquimoly-2w.jsonl"))
    for r in load("motul.jsonl"):
        if re.search(r"\b4T\b|Scooter|2T", r["name_raw"]) and r["source_ref"].endswith(("#p1", "#p2")) and r["vehicle_segment"] != "3w":
            assert r["vehicle_segment"] == "2w", r["name_raw"]


def test_brochure_images_exist():
    for n in ("liquimoly-oil-brochure.jsonl", "liquimoly-additives-brochure.jsonl"):
        for r in load(n):
            for f in r["image_files"]:
                assert (ROOT / f).exists(), f


def _price_tokens_from_pdf(pdf, skip_first_cols=1):
    import pdfplumber
    toks = set()
    with pdfplumber.open(PDFS / pdf) as p:
        for page in p.pages:
            for line in (page.extract_text() or "").splitlines():
                nums = re.findall(r"(?<![\w.-])(\d{3,6})(?![\w.-])", line)
                toks.update(nums[-2:])
    return toks


@pytest.mark.parametrize("pdf,name", [
    ("FC-RTP & MRP-AI-22.10.2026.pdf", "amaron_lubes.jsonl"),
    ("Price List- July'26.pdf", "motul.jsonl"),
])
def test_no_pdf_price_value_leaked_into_values(pdf, name):
    if not (PDFS / pdf).exists():
        pytest.skip("input PDF not present")
    prices = _price_tokens_from_pdf(pdf)
    # numbers that legitimately appear in product names or codes (model numbers, viscosity digits)
    allowed = {"3000", "3100", "4000", "4100", "5100", "7100", "8000", "8100", "8002", "1000", "2000"}
    for r in load(name):
        text = " ".join(str(v) for k, v in r.items() if k not in ("part_number", "alt_part_numbers", "source_ref", "specs", "description_raw"))
        text += " " + " ".join(str(v) for k, v in r["specs"].items() if k != "grade_raw")
        text = re.sub(r"AHL-\S+", "", text)
        text = re.sub(r"\b\d+(?:\.\d+)? (?:L|ml|kg)\b", "", text)  # pack sizes are specs, not prices
        for tok in re.findall(r"(?<![\w.-])(\d{3,6})(?![\w.-])", text):
            assert tok not in prices or tok in allowed, (r["name_raw"], tok)
