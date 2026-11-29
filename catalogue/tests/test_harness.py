import csv
import json
from pathlib import Path

import pytest

from harness import pipeline
from harness.dicts import Brands, Cars, Taxonomy
from harness.fitment import extract_years, parse_fitment_text
from harness.models import RawRecord
from harness.pipeline import CSV_COLUMNS, price_problem, run
from harness.textutil import norm_pack, pn_key, slugify, smart_title

FIXTURE = Path(__file__).parent / "fixtures" / "sample.jsonl"


@pytest.fixture(scope="module")
def cars():
    return Cars()


@pytest.fixture(scope="module")
def result(tmp_path_factory):
    out = tmp_path_factory.mktemp("out")
    rep = run([FIXTURE], out)
    products = {p["key"]: p for p in map(json.loads, (out / "products.jsonl").read_text().splitlines())}
    return rep, products, out


# ---------------------------------------------------------------- dictionaries
def test_brand_aliases():
    b = Brands()
    assert b.match("TVS").name == "TVS Girling"
    assert b.match("Raane").name == "Rane"
    assert b.match("Lemförder").name == "Lemforder"
    assert b.match("SF Sonic").name == "Exide"
    assert b.match("UNO-MINDA").name == "Uno Minda"
    assert b.match("Bosch India Ltd").name == "Bosch"
    assert b.match("Nobody") is None


def test_no_key_is_both_make_and_model(cars):
    assert not set(cars.idx.makes) & set(cars.idx.models)


def test_taxonomy_shape_and_rules():
    t = Taxonomy()
    assert len(t.categories) <= 16
    assert t.classify("disc brake pads")[0].name == "Brake Pads"
    assert t.classify("CABIN AIR FILTER")[0].name == "Cabin Filters"
    assert t.classify("engine oil")[0].category == "Engine Oil & Fluids"
    assert t.classify("home UPS inverter") is None
    assert t.classify(None, "Front Shock Absorber")[0].name == "Shock Absorbers"


# ---------------------------------------------------------------- fitment parsing
def test_fitment_models_years_notes(cars):
    items, left, amb, unm = parse_fitment_text("Swift / Dzire petrol 2018 on", cars)
    assert [(i["make"], i["model"], i["year_from"], i["year_to"], i["note"]) for i in items] == [
        ("Maruti Suzuki", "Swift", 2018, None, "Petrol"), ("Maruti Suzuki", "Dzire", 2018, None, "Petrol")]


def test_fitment_make_context_and_ranges(cars):
    items, *_ = parse_fitment_text("Hyundai i10, Grand i10 13-17; Maruti Suzuki Wagon R 2010-2018", cars)
    got = {(i["make"], i["model"], i["year_from"], i["year_to"]) for i in items}
    assert ("Hyundai", "Grand i10", 2013, 2017) in got
    assert ("Maruti Suzuki", "WagonR", 2010, 2018) in got


def test_fitment_unmatched_is_kept_not_dropped(cars):
    items, left, amb, unm = parse_fitment_text("Zzyzx 3000 turbo", cars)
    assert items == [] and unm == ["Zzyzx 3000 turbo"]
    items, left, *_ = parse_fitment_text("Alto K10 xyz", cars)
    assert items and "xyz" in left


def test_make_only_and_generic_model(cars):
    assert parse_fitment_text("Hyundai", cars)[0][0]["model"] is None
    assert parse_fitment_text("Datsun Go 2014+", cars)[0][0]["model"] == "Go"
    assert parse_fitment_text("go", cars)[0] == []        # too generic without the make


def test_years():
    assert extract_years("2018 on")[:2] == (2018, None)
    assert extract_years("2010-14")[:2] == (2010, 2014) or extract_years("(10-14)")[:2] == (2010, 2014)
    assert extract_years("up to 2015")[:2] == (None, 2015)


# ---------------------------------------------------------------- text helpers
def test_text_helpers():
    assert smart_title("CASTROL GTX 20W-50 ENGINE OIL") == "Castrol GTX 20W-50 Engine Oil"
    assert smart_title("Already Mixed Case") == "Already Mixed Case"
    assert pn_key("0 986-ab1234") == "0986AB1234"
    assert norm_pack("3.5 ltr") == "3.5 L" and norm_pack("500ML") == "500 ml"
    assert slugify("Bosch Front Brake Pads 0986AB1234") == "bosch-front-brake-pads-0986ab1234"


# ---------------------------------------------------------------- validation + prices
def test_rawrecord_requires_identity_and_known_types():
    with pytest.raises(Exception):
        RawRecord(source="s", source_ref="r", source_type="pdf")
    with pytest.raises(Exception):
        RawRecord(source="s", source_ref="r", source_type="pigeon", name_raw="x")
    rec = RawRecord(source="s", source_ref="r", source_type="PDF", part_number=1234, alt_part_numbers=None)
    assert rec.part_number == "1234" and rec.alt_part_numbers == []


@pytest.mark.parametrize("d,bad", [
    ({"price": 10}, True), ({"specs": {"MRP": "5"}}, True), ({"notes": "MRP Rs. 450"}, True),
    ({"description_raw": "only ₹399"}, True), ({"notes": "Rs 450 only"}, True), ({"name_raw": "x 450/-"}, True),
    ({"notes": "Baleno RS 1.0LTR"}, False), ({"notes": "Fiat 9.55535-DS1/-GS1"}, False), ({"specs": {"a": "OV0401547- G30/- D30"}}, False), ({"notes": "Rs450/-"}, True), ({"notes": "450/-"}, True),
    ({"specs": {"viscosity": "5W-30"}}, False)])
def test_price_detection(d, bad):
    assert bool(price_problem(d)) is bad


def test_bad_lines_reported_not_fatal(result):
    rep, *_ = result
    reasons = " | ".join(x["reason"] for x in rep.rejected)
    assert "price-like field 'price'" in reasons
    assert "currency amount in notes" in reasons or "amount in notes" in reasons
    assert "not valid JSON" in reasons
    assert "source_type" in reasons
    assert len(rep.rejected) == 5      # price key, MRP notes, rupee description, bad JSON, bad source_type


def test_rejected_records_never_reach_output(result):
    _, products, out = result
    assert "philips-12342" not in products and "philips-12972" not in products and "philips-12258" not in products
    assert "₹" not in (out / "products.jsonl").read_text()


# ---------------------------------------------------------------- names, dedupe, merge
def test_names(result):
    _, products, _ = result
    assert products["bosch-0986ab1234"]["name"] == "Bosch Front Brake Pads"
    assert products["castrol-15a0c1"]["name"] == "Castrol GTX 20W-50 Engine Oil, 3.5 L"
    assert products["amaron-apr35"]["name"] == "Amaron Pro 35Ah Car Battery"
    for p in products.values():
        assert len(p["name"]) <= 120
        if p["part_number"]:
            assert p["part_number"].lower() not in p["name"].lower()


def test_dedupe_merges_same_part_number_across_sources(result):
    rep, products, _ = result
    p = products["bosch-0986ab1234"]
    assert len(p["sources"]) == 2
    assert {s["source"] for s in p["sources"]} == {"t-a", "t-b"}
    assert sorted(p["alt_part_numbers"]) == ["55810M68K00", "GDB3456"]       # unioned, not duplicated
    assert len(p["image_urls"]) == 2
    assert {(f["make"], f["model"]) for f in p["fitments"]} == {
        ("Maruti Suzuki", "Swift"), ("Maruti Suzuki", "Dzire"), ("Hyundai", "i10")}
    assert p["part_number"] == "0 986 AB1234"              # printed form of the higher-confidence source
    assert p["part_number_key"] == "0986AB1234"


def test_unmatched_things_are_reported(result):
    rep, products, _ = result
    assert "Acme Unknown" in rep.unmatched_brands
    assert "widget" in rep.unmatched_categories
    assert "Zzyzx 3000 turbo" in rep.unmatched_fitment
    assert products["rane-rb9"]["fitment_unmatched"] == ["Zzyzx 3000 turbo"]
    assert products["philips-ph1"]["category"] is None


def test_forbidden_description_wording_is_dropped(result):
    rep, products, _ = result
    assert products["lumax-l1"]["description"] is None
    assert any("sourcing" in t for t in rep.text_scrubbed)


# ---------------------------------------------------------------- segments + CSV
def test_non_four_wheeler_excluded_but_counted(result):
    rep, products, out = result
    assert products["tvs-girling-bs1"]["import"] is False
    assert rep.excluded_segment["2w"] == 1
    names = [r["name"] for r in csv.DictReader((out / "import.csv").open(encoding="utf-8"))]
    assert "TVS Girling Brake Shoes" not in names
    assert "2w" in (out / "report.md").read_text()


def test_csv_format(result):
    rep, products, out = result
    with (out / "import.csv").open(encoding="utf-8", newline="") as fh:
        rd = csv.DictReader(fh)
        assert rd.fieldnames == CSV_COLUMNS == ["code", "name", "category", "subcategory", "brand", "part_number",
                                                "other_part_numbers", "fits", "fits_all_cars", "description", "stock",
                                                "featured", "show"]
        rows = {r["part_number"]: r for r in rd}
    r = rows["0 986 AB1234"]
    assert r["code"] == "" and r["stock"] == "on order" and r["show"] == "yes" and r["featured"] == "no"
    assert r["category"] == "Brakes" and r["subcategory"] == "Brake Pads" and r["fits_all_cars"] == "no"
    assert r["other_part_numbers"] == "55810M68K00; GDB3456" or r["other_part_numbers"] == "GDB3456; 55810M68K00"
    assert r["fits"] == "Hyundai i10 2013-2017; Maruti Suzuki Dzire 2018+ (Petrol); Maruti Suzuki Swift 2018+ (Petrol)"
    assert "AF-1" in rows and rows["AF-1"]["brand"] == "Acme Unknown"
    assert "PH-1" not in rows and "BS-1" not in rows        # no category / 2w: not in the CSV
    assert rep.csv_rows == len(rows)
    for row in rows.values():
        assert len(row["name"]) <= 120 and len(row["description"]) <= 600 and len(row["part_number"]) <= 40
        assert len(row["other_part_numbers"].split(";")) <= 10


def test_report_sections(result):
    text = (result[2] / "report.md").read_text()
    for h in ("Records per source", "Rejected records", "Products per brand", "Products per category",
              "Unmatched brands", "Unmatched categories", "Unmatched fitment", "Conflicting specs",
              "without images"):
        assert h in text


def test_spec_conflict_listed(tmp_path):
    a = {"source": "a", "source_ref": "1", "source_type": "manual", "brand": "Bosch", "product_type": "engine oil",
         "name_raw": "x", "part_number": "P1", "specs": {"pack_size": "1 L"}}
    b = {**a, "source": "b", "specs": {"pack_size": "5 L"}}
    f = tmp_path / "c.jsonl"
    f.write_text(json.dumps(a) + "\n" + json.dumps(b) + "\n")
    rep = run([f], tmp_path / "out")
    assert len(rep.products) == 1 and any("pack_size" in c for c in rep.conflicts)


def test_adding_a_source_needs_no_code_change(tmp_path):
    (tmp_path / "brand-new-source.jsonl").write_text(json.dumps(
        {"source": "whatever", "source_ref": "u", "source_type": "web", "brand": "Mahle", "product_type": "oil filter",
         "name_raw": "OC 123", "part_number": "OC 123"}) + "\n")
    rep = run([tmp_path / "brand-new-source.jsonl"], tmp_path / "o")
    assert rep.products[0]["key"] == "mahle-oc123"
