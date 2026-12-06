"""python -m imagecheck [--jobs 4] [--limit N] [--no-ocr]

Independent review of what imagepipe built. Three kinds of evidence, none taken on trust from the builder:
  1. pixels   : the finished files are measured again (size, plain background, margins, centring, sharpness)
  2. text     : the finished photo is read (OCR); a foreign brand name or any price / offer text rejects it
  3. links    : products.jsonl is re-read; a photo may serve several products only inside ONE brand,
                and its source must be that brand's own site or catalogue file
Writes out/image-review.json (verdict per asset and per product link) and out/image-review.md.
Verdicts: pass (may be shown) | review (held back until a person or a second model looks) | reject.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

import numpy as np
import yaml
from PIL import Image
from scipy import ndimage as ndi

CAT = Path(__file__).resolve().parent.parent
RULES = yaml.safe_load((Path(__file__).parent / "rules.yaml").read_text())
_ocr = None


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def brand_vocab() -> dict[str, list[str]]:
    """canonical brand -> names that identify it (own name + aliases)."""
    d = yaml.safe_load((CAT / "harness/dict/brands.yaml").read_text())
    vocab = {b["name"]: [b["name"], *b.get("aliases", [])] for b in d["brands"]}
    for o in RULES["other_brands"]:
        vocab.setdefault(o, [o])
    return vocab


def find_brands(text: str, vocab: dict[str, list[str]]) -> set[str]:
    t = " " + norm(text) + " "
    squeezed = t.replace(" ", "")
    whole = {norm(w) for w in RULES["whole_word_only"]}
    hit = set()
    for brand, names in vocab.items():
        for n in names:
            nn = norm(n)
            if len(nn) < 3 and nn not in whole:
                continue
            if f" {nn} " in t or (nn not in whole and len(nn) >= 6 and nn.replace(" ", "") in squeezed):
                hit.add(brand)
                break
    return hit


GRADE = re.compile(r"\b([0-9O]{1,2})\s?W[\s\-]?([0-9O]{2})\b", re.I)


def grades(text: str) -> set[str]:
    """Oil viscosity grades in a text, e.g. '5W-30'. OCR often reads 0 as O."""
    return {f"{int(a.upper().replace('O', '0'))}W-{b.upper().replace('O', '0')}" for a, b in GRADE.findall(text or "")}


def grade_mismatch(product: dict, label_text: str) -> str | None:
    want = grades(str((product.get("specs") or {}).get("viscosity") or "")) or grades(product.get("name") or "")
    seen = grades(label_text)
    if want and seen and not (want & seen):
        return f"label shows grade {', '.join(sorted(seen))} but the product is {', '.join(sorted(want))}"
    return None


_exp_cache: dict[int, np.ndarray] = {}


def expected_backdrop(S: int) -> np.ndarray:
    """The plain studio backdrop as the shared look file describes it (no product, no shadow)."""
    if S not in _exp_cache:
        sys.path.insert(0, str(CAT))
        from imagepipe.compose import background
        _exp_cache[S] = background(None, S).astype(np.int16)
    return _exp_cache[S]


def pixel_checks(full: Path, thumb: Path) -> tuple[list[str], list[str], dict]:
    c = RULES["canvas"]
    reject, notes, m = [], [], {}
    try:
        im, th = Image.open(full), Image.open(thumb)
        if im.format != "WEBP" or th.format != "WEBP":
            reject.append("file is not WebP")
        if im.size != (c["full"], c["full"]) or th.size != (c["thumb"], c["thumb"]):
            reject.append(f"wrong size {im.size} / {th.size}, must be square {c['full']} and {c['thumb']}")
            return reject, notes, m
        a = np.asarray(im.convert("RGB"), np.int16)
    except Exception as e:
        return [f"file unreadable: {e}"], notes, m
    S = a.shape[0]
    ring = np.zeros((S, S), bool)
    r = 12
    ring[:r] = ring[-r:] = True
    ring[:, :r] = ring[:, -r:] = True
    # the studio backdrop is a soft gradient (src/lib/photo-style.json): compare every pixel with the
    # backdrop it should have, not with one flat grey
    exp = expected_backdrop(S)
    bg = np.median(a[ring], axis=0)
    m["background"] = [int(x) for x in bg]
    off_bg = np.abs(np.median(a[ring] - exp[ring], axis=0)).max()
    if off_bg > c["background_tolerance"]:
        reject.append(f"background colour {m['background']} is not the studio backdrop")
    clean = (np.abs(a[ring] - exp[ring]).max(axis=1) <= 12).mean()
    m["border_clean"] = round(float(clean), 3)
    if clean < c["border_clean_share"]:
        reject.append("something touches the frame edge (cropped product or background left in)")
    diff = np.abs(a - exp).max(axis=2)
    mask = ndi.binary_opening(diff > c.get("product_diff", 16), iterations=2)
    if mask.mean() < 0.01:
        reject.append("no product visible")
        return reject, notes, m
    ys, xs = np.where(mask)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    long_side = max(x1 - x0, y1 - y0) / S
    margin = min(x0, y0, S - 1 - x1, S - 1 - y1) / S
    off = abs((x0 + x1) / 2 - S / 2) / S
    m.update(long_side=round(float(long_side), 3), margin=round(float(margin), 3), offcentre=round(float(off), 3))
    if margin < c["min_margin"]:
        reject.append("product too close to the edge")
    if long_side > c["max_long_side"]:
        reject.append("product fills the frame, no padding")
    if long_side < c["min_long_side"]:
        reject.append(f"product too small in the frame ({long_side:.0%} of the side)")
    if off > c["max_offcentre"]:
        reject.append("product not centred")
    # stray bits far from the main object
    lab, n = ndi.label(mask)
    if n > 1:
        sizes = ndi.sum(mask, lab, index=np.arange(1, n + 1))
        big = int((sizes > 0.002 * S * S).sum())
        m["pieces"] = big
        if big >= 6:
            notes.append(f"{big} separate pieces in the photo")
    g = a.mean(axis=2).astype(np.float32)
    lap = ndi.laplace(g)
    sharp = float(lap[mask].var())
    m["sharpness"] = round(sharp, 1)
    if sharp < c["soft_sharpness"]:
        notes.append("soft (low-resolution source)")
    # coarse hash of the thumb, for look-alike detection across brands
    t = np.asarray(th.convert("L").resize((17, 16), Image.LANCZOS), np.int16)
    m["dhash"] = "".join("1" if v else "0" for v in (t[:, 1:] > t[:, :-1]).flatten())
    return reject, notes, m


def read_text(full: Path) -> str:
    global _ocr
    if _ocr is None:
        from rapidocr_onnxruntime import RapidOCR
        _ocr = RapidOCR()
    res, _ = _ocr(str(full))
    return " | ".join(r[1] for r in res or [] if float(r[2]) >= 0.5)


def check_asset(job) -> dict:
    aid, full, thumb, use_ocr = job
    reject, notes, m = pixel_checks(Path(full), Path(thumb))
    text = ""
    if use_ocr and not any("unreadable" in r or "wrong size" in r for r in reject):
        try:
            text = read_text(Path(full))
        except Exception as e:
            notes.append(f"text could not be read: {type(e).__name__}")
    return {"asset": aid, "reject": reject, "notes": notes, "metrics": m, "text": text}


def source_allowed(brand: str, src: str) -> bool:
    allowed = RULES["brand_sources"].get(brand, [])
    u = urlparse(src)
    s = (u.netloc + u.path) if u.scheme in ("http", "https") else src
    return any(s.startswith(a) for a in allowed)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="imagecheck")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--limit", type=int)
    ap.add_argument("--no-ocr", action="store_true")
    ap.add_argument("--merge", action="store_true", help="keep earlier verdicts for assets not in this (partial) build")
    args = ap.parse_args(argv)
    out = CAT / "out"
    build = json.loads((out / "images/assets.json").read_text())
    products = {}
    for line in (out / "products.jsonl").read_text().splitlines():
        if line.strip():
            p = json.loads(line)
            products[p["key"]] = p
    vocab = brand_vocab()
    assets = {k: v for k, v in build["assets"].items() if v.get("status") == "built"}
    if args.limit:
        assets = dict(list(assets.items())[: args.limit])

    # reuse earlier pixel/text results when the file has not changed
    rpath = out / "image-review.json"
    prev = json.loads(rpath.read_text()).get("assets", {}) if rpath.exists() else {}
    results, jobs = {}, []
    for aid, a in assets.items():
        full, thumb = out / "images" / a["full"], out / "images" / a["thumb"]
        size = full.stat().st_size if full.exists() else -1
        p = prev.get(aid)
        if p and p.get("file_bytes") == size and (p.get("ocr") or args.no_ocr):
            results[aid] = {"asset": aid, "reject": p["pixel_reject"], "notes": p["pixel_notes"], "metrics": p["metrics"], "text": p["text"]}
        else:
            jobs.append((aid, str(full), str(thumb), not args.no_ocr))
    print(f"{len(assets)} assets to review, {len(jobs)} new", flush=True)
    with ProcessPoolExecutor(max_workers=args.jobs) as ex:
        for i, fut in enumerate(as_completed([ex.submit(check_asset, j) for j in jobs]), 1):
            r = fut.result()
            results[r["asset"]] = r
            if i % 100 == 0:
                print(f"  reviewed {i}/{len(jobs)}", flush=True)

    banned = [re.compile(p, re.I) for p in RULES["banned_text"]]
    review: dict[str, dict] = {}
    links: dict[str, str] = {}
    link_notes: dict[str, str] = {}
    by_hash = defaultdict(set)
    for aid, a in assets.items():
        r = results[aid]
        reject, hold, notes = list(r["reject"]), [], list(r["notes"])
        # --- links, re-derived from products.jsonl
        keys = [k for k in a["keys"] if k in products]
        brands = sorted({products[k]["brand"] for k in keys})
        subcats = sorted({str(products[k].get("subcategory")) for k in keys})
        if not keys:
            reject.append("no live product uses this photo")
        house = set(brands)
        if len(brands) > 1 and not a.get("generic"):   # an unbranded type photo may serve several brands
            base = brands[0]
            fam = {base, *RULES["same_house"].get(base, [])}
            if not set(brands) <= fam:
                reject.append("one photo linked to more than one brand: " + ", ".join(brands))
        for b in brands:
            house |= set(RULES["same_house"].get(b, []))
            for s in a["sources"]:
                if a.get("generic") and any(s.split("://", 1)[-1].startswith(g) for g in RULES.get("generic_sources", [])):
                    continue   # unbranded photo of the part type from a free-licence library
                if not source_allowed(b, s):
                    reject.append(f"source is not {b}'s own site or catalogue: {s[:80]}")
                    break
        if len(keys) > 1 and len(subcats) > 1:
            hold.append("one photo shared across different product types: " + ", ".join(subcats[:4]))
        # --- text on the photo
        text = r["text"]
        for b in banned:
            mt = b.search(text)
            if mt:
                reject.append(f"price or offer text on the photo ('{mt.group(0)}')")
                break
        seen = find_brands(text, vocab)
        own = {b for b in seen if b in house or any(norm(h) in norm(b) or norm(b) in norm(h) for h in house)}
        foreign = seen - own
        if foreign and not own:
            reject.append(f"label reads {', '.join(sorted(foreign))} but the product brand is {', '.join(brands)}")
        elif foreign:
            hold.append(f"another brand name also on the photo: {', '.join(sorted(foreign))}")
        verdict = "reject" if reject else "review" if hold else "pass"
        full = out / "images" / a["full"]
        review[aid] = {
            "verdict": verdict, "reasons": reject + hold, "notes": notes, "brands": brands, "products": len(keys),
            "scope": "family" if len(keys) > 1 else "exact", "brand_seen_on_label": bool(own),
            "metrics": r["metrics"], "text": text[:300], "sources": a["sources"][:3],
            "pixel_reject": r["reject"], "pixel_notes": r["notes"], "ocr": not args.no_ocr,
            "file_bytes": full.stat().st_size if full.exists() else -1,
        }
        if r["metrics"].get("dhash"):
            by_hash[r["metrics"]["dhash"]].add(aid)
    # --- the same picture under two brands is never allowed
    for h, aids in by_hash.items():
        bs = {b for x in aids for b in review[x]["brands"]}
        if len(aids) > 1 and len(bs) > 1 and not all(assets[x].get("generic") for x in aids) and not any(bs <= {b, *RULES["same_house"].get(b, [])} for b in bs):
            for x in aids:
                if review[x]["verdict"] != "reject":
                    review[x]["verdict"] = "reject"
                review[x]["reasons"].append("same picture is used by another brand: " + ", ".join(sorted(bs)))
    # --- per product link (key|asset): brand must match exactly
    for aid, a in assets.items():
        for k in a["keys"]:
            if k in products:
                ok = review[aid]["verdict"] == "pass" and products[k]["brand"] in review[aid]["brands"]
                gm = grade_mismatch(products[k], review[aid]["text"])
                if ok and gm:   # right brand, wrong grade on the pack: this product may not use this photo
                    ok = False
                    link_notes[f"{k}|{aid}"] = gm
                links[f"{k}|{aid}"] = "pass" if ok else review[aid]["verdict"] if review[aid]["verdict"] != "pass" else "reject"

    if args.merge and rpath.exists():
        old = json.loads(rpath.read_text())
        review = {**old.get("assets", {}), **review}
        links = {**old.get("links", {}), **links}
        link_notes = {**old.get("link_rejects", {}), **link_notes}
    counts = Counter(v["verdict"] for v in review.values())
    rpath.write_text(json.dumps({"generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                                 "counts": counts, "assets": review, "links": links, "link_rejects": link_notes}, indent=0, sort_keys=True))
    write_report(out, review, products, build, counts)
    print("verdicts:", dict(counts))
    return 0


def write_report(out: Path, review, products, build, counts):
    live = {k: p for k, p in products.items() if p.get("import", True)}
    km = out / "key-map.json"
    if km.exists():
        dead = {k for k, v in json.loads(km.read_text()).items() if isinstance(v, dict) and v.get("removed")}
        live = {k: p for k, p in live.items() if k not in dead}
    have = defaultdict(lambda: {"pass": set(), "other": set()})
    for aid, a in build["assets"].items():
        v = review.get(aid, {}).get("verdict")
        for k in a.get("keys", []):
            if k in live:
                have[live[k]["brand"]]["pass" if v == "pass" else "other"].add(k)
    tot = Counter(p["brand"] for p in live.values())
    L = ["# Image review (independent check)", "",
         f"Assets reviewed: {sum(counts.values())}. Pass {counts.get('pass', 0)}, held for a second look {counts.get('review', 0)}, rejected {counts.get('reject', 0)}.", "",
         "| Brand | Live products | With a verified photo | Photo held or rejected | No photo |", "|---|---|---|---|---|"]
    for b, n in tot.most_common():
        ok = len(have[b]["pass"])
        bad = len(have[b]["other"] - have[b]["pass"])
        L.append(f"| {b} | {n} | {ok} | {bad} | {n - ok - bad} |")
    ok = sum(len(v["pass"]) for v in have.values())
    L += ["", f"Total: {len(live)} live products, {ok} with a verified photo.", "", "## Rejected and held photos", ""]
    rs = Counter()
    for v in review.values():
        if v["verdict"] != "pass":
            for r in v["reasons"][:1]:
                rs[(v["verdict"], "/".join(v["brands"]), re.sub(r"\(.*?\)|'.*?'|:.*$", "", r).strip())] += 1
    L += ["| Verdict | Brand | Reason | Photos |", "|---|---|---|---|"]
    L += [f"| {v} | {b} | {r} | {n} |" for (v, b, r), n in sorted(rs.items(), key=lambda x: -x[1])]
    (out / "image-review.md").write_text("\n".join(L) + "\n")


if __name__ == "__main__":
    sys.exit(main())
