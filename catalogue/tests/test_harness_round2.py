import json

from harness.dicts import Cars
from harness.fitment import parse_fitment_text
from harness.pipeline import run

BASE = {"source": "t", "source_ref": "r", "source_type": "pdf", "confidence": "high"}


def go(tmp_path, rows):
    f = tmp_path / "x.jsonl"
    f.write_text("".join(json.dumps({**BASE, **r}) + "\n" for r in rows))
    rep = run([f], tmp_path / "out")
    return rep, {p["key"]: p for p in rep.products}


def test_zip_style_abbreviations_and_trims():
    c = Cars()
    items = parse_fitment_text("SWFT DEZR T1 (2008-2012)", c)[0]
    assert [(i["model"], i["year_from"], i["year_to"], i["note"]) for i in items] == [("Dzire", 2008, 2012, "T1")]
    items, left, *_ = parse_fitment_text("Scorpio CRDe N/M 2014; WGNR; GPSY; INDCA", c)
    assert {i["model"] for i in items} == {"Scorpio", "WagonR", "Gypsy", "Indica"} and left == []
    assert items[0]["note"] == "CRDe, New model"
    items, left, *_ = parse_fitment_text("Baleno RS 1.0LTR (K10 C) / FRONX", c)
    assert left == [] and items[0]["note"] == "1.0L, K10C"
    assert parse_fitment_text("Maruti INOVA CRST-2016", c)[0][0]["make"] == "Toyota"


def test_brochure_only_records_enrich_but_are_not_imported(tmp_path):
    note = "Article number NOT on the India price lists (Oct 2026): may not be sold in India"
    rows = [
        dict(brand="Liqui Moly", product_type="engine oil", name_raw="Top Tec 4200 5W-30 1 L", part_number="1111",
             specs={"viscosity": "5W-30", "pack_size": "1 L"}, notes=note, image_files=["cache/liquimoly/1111.png"]),
        dict(brand="Liqui Moly", product_type="engine oil", name_raw="Top Tec 4300 0W-30 1 L", part_number="2222",
             specs={"viscosity": "0W-30", "pack_size": "1 L"}, notes=note),
        dict(source="price", brand="Liqui Moly", product_type="engine oil", name_raw="Top Tec 4300 0W-30 1 L",
             part_number="2222", specs={"viscosity": "0W-30", "pack_size": "1 L"}, description_raw="Low friction oil.",
             confidence="medium"),
    ]
    rep, prods = go(tmp_path, rows)
    assert prods["liqui-moly-1111"]["import"] is False and "brochure" in prods["liqui-moly-1111"]["not_imported_reason"]
    assert rep.brochure_only == ["liqui-moly-1111"]
    p = prods["liqui-moly-2222"]
    assert p["import"] is True and p["description"] == "Low friction oil."
    assert {s["source"] for s in p["sources"]} == {"t", "price"} and rep.csv_rows == 1


def test_not_car_products_excluded_and_reported(tmp_path):
    rows = [dict(brand="Amaron Hi-Life", product_type="hydraulic oil", name_raw="Hydraulic AW 68", part_number="H1"),
            dict(brand="Amaron", product_type="home UPS inverter", name_raw="Inverter battery", part_number="U1"),
            dict(brand="ZIP", product_type="foam filter", name_raw="Foam filter", part_number="ZF-1", vehicle_segment="car",
                 fitment_raw=["Swift"]),
            dict(brand="ZIP", product_type="foam filter", name_raw="Foam filter", part_number="ZF-2", vehicle_segment="car")]
    rep, prods = go(tmp_path, rows)
    assert prods["amaron-hi-life-h1"]["not_imported_reason"] == "excluded: not a car product"
    assert prods["amaron-u1"]["import"] is False
    assert prods["zip-zf2"]["not_imported_reason"] == "excluded: not a car product"      # no car fitment
    assert prods["zip-zf1"]["not_imported_reason"] == "no category matched"              # clearly car: left for review
    assert sum(rep.excluded_nocar.values()) == 3
    assert not rep.unmatched_categories.get("hydraulic oil")


def test_product_type_corrected_from_part_number_prefix(tmp_path):
    rows = [dict(brand="ZIP", product_type="oil filter", name_raw="Oil Filter ZC-6326", part_number="ZC-6326"),
            dict(brand="ZIP", product_type="oil filter", name_raw="Oil Filter ZO-1001", part_number="ZO-1001"),
            dict(brand="ZIP", product_type="foam filter", name_raw="Foam ZC-1", part_number="ZC-1")]
    rep, prods = go(tmp_path, rows)
    assert prods["zip-zc6326"]["subcategory"] == "Cabin Filters" and prods["zip-zc6326"]["name"] == "ZIP Cabin Filter"
    assert prods["zip-zo1001"]["subcategory"] == "Oil Filters"
    assert len(rep.corrections) == 1 and "ZC-6326" in rep.corrections[0]
    assert prods["zip-zc1"]["category"] is None            # unknown types are never "corrected"


def test_duplicate_names_are_made_distinct_without_part_numbers(tmp_path):
    rows = [dict(brand="Amaron", product_type="car battery", name_raw="APZ-1", part_number="APZ-1", specs={"jis_size": "40B20"}),
            dict(brand="Amaron", product_type="car battery", name_raw="APZ-2", part_number="APZ-2", specs={"jis_size": "46B24"}),
            dict(brand="ZIP", product_type="air filter", name_raw="Air Filter ZA-1", part_number="ZA-1", fitment_raw=["Swift, Dzire"]),
            dict(brand="ZIP", product_type="air filter", name_raw="Air Filter ZA-2", part_number="ZA-2", fitment_raw=["Honda City"]),
            dict(brand="ZIP", product_type="air filter", name_raw="Air Filter ZA-3", part_number="ZA-3", fitment_raw=["Honda City"])]
    rep, prods = go(tmp_path, rows)
    assert prods["amaron-apz1"]["name"] == "Amaron 40B20 Car Battery"
    assert prods["zip-za1"]["name"] == "ZIP Air Filter for Maruti Suzuki Dzire, Swift"
    assert prods["zip-za2"]["name"] == "ZIP Air Filter for Honda City"
    assert rep.duplicate_names == ["ZIP Air Filter for Honda City x2"]       # honestly listed, never padded with the part number
    assert all(p["part_number"].lower() not in p["name"].lower() for p in prods.values())


def test_image_files_are_relative_to_catalogue(tmp_path):
    from harness.pipeline_paths import CATALOGUE
    rows = [dict(brand="Liqui Moly", product_type="engine oil", name_raw="Oil 5W-30", part_number="9",
                 image_files=[str(CATALOGUE / "cache/liquimoly/9.png"), "catalogue/cache/liquimoly/9b.png"])]
    rep, prods = go(tmp_path, rows)
    assert prods["liqui-moly-9"]["image_files"] == ["cache/liquimoly/9.png", "cache/liquimoly/9b.png"]
    assert len(rep.missing_images) == 2
