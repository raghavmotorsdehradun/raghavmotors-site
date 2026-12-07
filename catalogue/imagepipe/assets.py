"""Asset-level run: every distinct source photo is fetched and processed ONCE, then shared by all
products (of one brand) that point at it.

    python -m imagepipe assets [--limit N] [--brand B] [--jobs 4] [--force]

Reads   out/products.jsonl (+ out/key-map.json when the catalogue thread has published it)
Writes  out/images/shared/<asset_id>-1200.webp and -400.webp
        out/images/assets.json   build record: one row per asset + which product keys use it

This step only BUILDS. It does not decide what may be shown: `python -m imagecheck` reviews the
output independently and `python -m imagepipe publish` writes out/images.json from its verdicts.
"""
from __future__ import annotations

import hashlib
import json
import sys
import threading
import time
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from .config import CATALOGUE, load_config

SKIP_EXT = (".svg", ".gif", ".ico")


def live_products(prod_path: Path) -> list[dict]:
    """Products that can reach the site: importable and not removed by the catalogue thread."""
    removed, on_site = set(), set()
    km = CATALOGUE / "out" / "key-map.json"
    if km.exists():
        for k, v in json.loads(km.read_text()).items():
            if isinstance(v, dict) and v.get("removed"):
                removed.add(k)
            elif isinstance(v, dict) and v.get("product_id"):
                on_site.add(k)   # the catalogue stage put it on the site, even when stage 1 said import: false
    out = []
    for line in prod_path.read_text().splitlines():
        if not line.strip():
            continue
        p = json.loads(line)
        if p["key"] in removed or (not p.get("import", True) and p["key"] not in on_site):
            continue
        out.append(p)
    return out


def product_sources(p: dict) -> list[tuple[str, str]]:
    src = []
    for u in p.get("image_urls") or []:
        pu = urlparse(u)
        if pu.scheme in ("http", "https") and pu.netloc and not pu.path.lower().endswith(SKIP_EXT):
            src.append(("url", u))
    for f in p.get("image_files") or []:
        src.append(("file", f))
    return src


SOURCES_FILE = Path(__file__).parent / "sources.jsonl"
FAMILY_FILE = Path(__file__).parent / "family.yaml"


def load_families() -> list[dict]:
    """family.yaml: one official brand photo per brand + product type (scope: generic = unbranded photo)."""
    if not FAMILY_FILE.exists():
        return []
    import yaml
    extra = []
    for f in sorted(FAMILY_FILE.parent.glob("family-*.yaml")):   # per-workstream family files (round 5+)
        extra += (yaml.safe_load(f.read_text()) or {}).get("families", [])
    return (yaml.safe_load(FAMILY_FILE.read_text()) or {}).get("families", []) + extra


def curated_sources(products: list[dict]) -> list[tuple[str, str, list[dict]]]:
    """sources.jsonl: {"keys": [product id or stage-1 key, ...], "url": ..., "page": ..., "shows": ...} per line.
    A catalogue product id stands for every stage-1 key merged into it (out/key-map.json)."""
    if not SOURCES_FILE.exists():
        return []
    by_key = {p["key"]: p for p in products}
    members: dict[str, list[str]] = defaultdict(list)
    km = CATALOGUE / "out" / "key-map.json"
    if km.exists():
        for k, v in json.loads(km.read_text()).items():
            if isinstance(v, dict) and v.get("product_id"):
                members[v["product_id"]].append(k)
    out = []
    lines = SOURCES_FILE.read_text().splitlines()
    for f in sorted(SOURCES_FILE.parent.glob("sources-*.jsonl")):   # per-workstream source files (round 5+)
        lines += f.read_text().splitlines()
    for line in lines:
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        e = json.loads(line)
        ps = []
        for k in e["keys"]:
            for sk in [k, *members.get(k, [])]:
                if sk in by_key and by_key[sk] not in ps:
                    ps.append(by_key[sk])
        if ps:
            out.append(("url" if e["url"].startswith("http") else "file", e["url"], ps))
    return out


def _resolve_local(ref: str) -> Path | None:
    for cand in (CATALOGUE / ref, CATALOGUE.parent / ref):
        if cand.exists():
            return cand
    return None


def _fetch_host(host: str, urls: list[str], cfg, cache: Path, results: dict, lock: threading.Lock):
    from .fetch import FetchError, Fetcher
    f = Fetcher(cfg, cache)
    for u in urls:
        try:
            path = f.get_url(u)
            r = (str(path), None)
        except FetchError as e:
            r = (None, str(e))
        except Exception as e:  # keep the host thread alive
            r = (None, f"{type(e).__name__}: {e}")
        with lock:
            results[u] = r


def _process(job: tuple[str, str, str]) -> dict:
    """Worker process: one source file -> the two WebP files. Returns the build record."""
    asset_id, src, out_dir = job
    import os
    os.environ.setdefault("OMP_NUM_THREADS", "1")
    from PIL import Image

    from .compose import compose, place_product
    from .cutout import cut_out
    from .fetch import open_image
    cfg = load_config()
    cache = CATALOGUE / cfg.cache_dir
    t0 = time.time()
    rec: dict = {"asset": asset_id}
    try:
        im = open_image(Path(src))
        rec["source_size"] = [im.width, im.height]
        if min(im.size) < cfg.min_short_side:
            raise ValueError(f"source too small ({im.width}x{im.height})")
        co = cut_out(im, cfg, cache)
        flags = list(co.flags)
        master, box, _scale, low_res = place_product(co, cfg, cfg.size_large)
        # long side of the product in SOURCE pixels (before any upscale): the honest measure of detail
        work = min(1.0, cfg.work_max_side / max(im.size))
        rec["product_px"] = round(max(box[2] - box[0], box[3] - box[1]) / _scale / work)
        if low_res:
            flags.append("low resolution source (product would need more than 4x upscale)")
        if any("no product found" in f or "probably not removed" in f for f in flags):
            raise ValueError(flags[0])
        big = compose(master, box, cfg)
        small = big.resize((cfg.size_small, cfg.size_small), Image.LANCZOS)
        out = Path(out_dir)
        f1, f4 = out / f"{asset_id}-{cfg.size_large}.webp", out / f"{asset_id}-{cfg.size_small}.webp"
        big.save(f1, "WEBP", quality=cfg.webp_quality, method=6)
        small.save(f4, "WEBP", quality=cfg.webp_quality, method=6)
        rec.update(status="built", method=co.method, build_flags=flags,
                   full=f"shared/{f1.name}", thumb=f"shared/{f4.name}",
                   width=cfg.size_large, height=cfg.size_large,
                   bytes=f1.stat().st_size, bytes_thumb=f4.stat().st_size)
    except Exception as e:
        rec.update(status="failed", reason=f"{type(e).__name__}: {e}")
    rec["seconds"] = round(time.time() - t0, 2)
    return rec


def run_assets(args) -> int:
    cfg = load_config()
    out = CATALOGUE / cfg.out_dir
    shared = out / "shared"
    cache = CATALOGUE / cfg.cache_dir
    shared.mkdir(parents=True, exist_ok=True)
    (cache / "models").mkdir(parents=True, exist_ok=True)
    products = live_products(CATALOGUE / cfg.products)
    if args.brand:
        products = [p for p in products if p["brand"].lower() == args.brand.lower()]
    if getattr(args, "missing", False):
        ij = CATALOGUE / "out" / "images.json"
        have = json.loads(ij.read_text()) if ij.exists() else {}
        done = {k for k, v in have.items() if v.get("verified")}
        km = CATALOGUE / "out" / "key-map.json"
        pid = {}
        if km.exists():
            pid = {k: v.get("product_id") for k, v in json.loads(km.read_text()).items() if isinstance(v, dict)}
        products = [p for p in products if p["key"] not in done and pid.get(p["key"], p["key"]) not in done]

    # 1. which source is used by which product keys / brands
    uses: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for p in products:
        for s in product_sources(p)[: cfg.max_images_per_product]:
            uses[s].append(p)
    # hand-picked photos per product (imagepipe/sources.jsonl, written by the image-sourcing work)
    for kind, ref, ps in curated_sources(products):
        for p in ps:
            if p not in uses[(kind, ref)]:
                uses[(kind, ref)].append(p)
    # the brand's family image for that product type, attached to every product of that type as a fallback
    # (publish shows a product's own verified photo first; the family photo only when it has none)
    family_urls, generic_urls = set(), set()
    for f in load_families():
        u = f["url"]
        ref = ("url" if u.startswith("http") else "file", u)
        for p in products:
            if p["brand"] == f["brand"] and p.get("subcategory") in f["subcategories"]:
                if p not in uses[ref]:
                    uses[ref].append(p)
                family_urls.add(u)
                if f.get("scope") == "generic":
                    generic_urls.add(u)
    refs = list(uses)
    if args.limit:
        # a spread across brands for trial runs
        by_brand = defaultdict(list)
        for r in refs:
            by_brand[uses[r][0]["brand"]].append(r)
        refs, i = [], 0
        while len(refs) < args.limit and any(by_brand.values()):
            for b in list(by_brand):
                if by_brand[b] and len(refs) < args.limit:
                    refs.append(by_brand[b].pop(0))
    print(f"{len(products)} live products, {len(refs)} distinct sources", flush=True)

    # 2. fetch (one polite thread per host)
    by_host = defaultdict(list)
    for kind, ref in refs:
        if kind == "url":
            by_host[urlparse(ref).netloc].append(ref)
    fetched: dict[str, tuple] = {}
    lock = threading.Lock()
    with ThreadPoolExecutor(max_workers=max(1, len(by_host))) as ex:
        futs = [ex.submit(_fetch_host, h, us, cfg, cache, fetched, lock) for h, us in by_host.items()]
        while any(not f.done() for f in futs):
            time.sleep(20)
            print(f"  fetched {len(fetched)}/{sum(map(len, by_host.values()))}", flush=True)

    # 3. group sources by content hash -> asset
    assets: dict[str, dict] = {}
    source_fail = []
    for kind, ref in refs:
        if kind == "url":
            path, err = fetched.get(ref, (None, "not fetched"))
        else:
            lp = _resolve_local(ref)
            path, err = (str(lp), None) if lp else (None, "local file not found")
        if not path:
            source_fail.append({"source": ref, "reason": err, "keys": [p["key"] for p in uses[(kind, ref)]]})
            continue
        aid = hashlib.sha1(Path(path).read_bytes()).hexdigest()[:12]
        a = assets.setdefault(aid, {"asset": aid, "sources": [], "src_path": path, "keys": [], "brands": []})
        a["sources"].append(ref)
        if ref in family_urls:
            a["family"] = True
        if ref in generic_urls:
            a["generic"] = True
        for p in uses[(kind, ref)]:
            if p["key"] not in a["keys"]:
                a["keys"].append(p["key"])
            if p["brand"] not in a["brands"]:
                a["brands"].append(p["brand"])

    # 4. process each asset once
    mpath = out / "assets.json"
    old = json.loads(mpath.read_text()).get("assets", {}) if mpath.exists() else {}
    digest = cfg.digest()
    jobs = []
    for aid, a in assets.items():
        o = old.get(aid)
        if o and not args.force and o.get("config") == digest and o.get("status") == "built" \
                and (out / o["full"]).exists() and (out / o["thumb"]).exists():
            a.update({k: v for k, v in o.items() if k not in ("sources", "keys", "brands", "src_path")})
        else:
            try:   # a source smaller than the detail floor can never be published: don't spend a cut-out on it
                from PIL import Image as _I
                with _I.open(a["src_path"]) as _im:
                    src_long = max(_im.size)
            except Exception:
                src_long = 10 ** 6
            if src_long < MIN_PRODUCT_PX:
                a.update(status="too_small", source_size=None, product_px=src_long)
                continue
            jobs.append((aid, a["src_path"], str(shared)))
    jobs.sort(key=lambda j: -len(assets[j[0]]["keys"]))   # photos that serve the most products first
    print(f"{len(assets)} assets, {len(jobs)} to process, {len(source_fail)} sources failed", flush=True)
    done = 0
    with ProcessPoolExecutor(max_workers=args.jobs) as ex:
        for fut in as_completed([ex.submit(_process, j) for j in jobs]):
            rec = fut.result()
            assets[rec["asset"]].update(rec, config=digest)
            done += 1
            if done % 25 == 0:
                print(f"  processed {done}/{len(jobs)}", flush=True)
                # checkpoint, so a killed run resumes where it stopped (rerun without --force)
                fin = {k: {**v, "src_path": _rel(v["src_path"])} for k, v in assets.items() if v.get("config") == digest}
                mpath.write_text(json.dumps({"generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                                             "settings": {"bg_color": cfg.bg_color, "sizes": [cfg.size_large, cfg.size_small], "config": digest},
                                             "assets": {**old, **fin}, "source_failures": source_fail}, indent=1))
    for a in assets.values():
        a["src_path"] = _rel(a["src_path"])
    if not args.limit and not args.brand and not getattr(args, "missing", False):
        merged = assets
    else:  # partial runs update, never drop, earlier records
        merged = {**old, **assets}
    mpath.write_text(json.dumps({
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "settings": {"bg_color": cfg.bg_color, "sizes": [cfg.size_large, cfg.size_small], "config": digest},
        "assets": merged, "source_failures": source_fail,
    }, indent=1))
    st = defaultdict(int)
    for a in assets.values():
        st[a.get("status")] += 1
    print(f"done: {dict(st)}; source failures {len(source_fail)}")
    return 0


def _rel(p: str) -> str:
    return str(Path(p).relative_to(CATALOGUE)) if p.startswith(str(CATALOGUE)) else p


STATIC_DIR = CATALOGUE.parent / "public" / "catalogue-img"
STATIC_URL = "/catalogue-img"
STATIC_FULL = 800
MIN_PRODUCT_PX = 300   # (was 400; lowered 2026-12-02 so official 300-400 px photos beat no photo) product must cover at least this many source pixels, otherwise the placeholder stays


def pub_id(aid: str, a: dict) -> str:
    """Published file id: source photo + the look it was built with, so a file name never gets new
    pixels (files can be cached for a year). <asset 12 hex><look 4 hex>."""
    return f"{aid}{(a.get('config') or '0000')[:4]}"


def publish(args) -> int:
    """Write out/images.json (the contract with the catalogue thread) from the reviewers' verdicts and
    export the verified photos as static files (interim hosting, see public/catalogue-img/README.md).
    verified = script review passed AND visual review did not reject AND the source has enough detail."""
    from PIL import Image
    cfg = load_config()
    out = CATALOGUE / cfg.out_dir
    assets = json.loads((out / "assets.json").read_text())["assets"]
    rpath = CATALOGUE / "out" / "image-review.json"
    rj = json.loads(rpath.read_text()) if rpath.exists() else {}
    review, links = rj.get("assets", {}), rj.get("links", {})
    vpath = CATALOGUE / "out" / "image-visual-review.json"
    vj = json.loads(vpath.read_text()) if vpath.exists() else {}
    visual, seen = vj.get("rejected", {}), set(vj.get("seen", []))
    products = {p["key"]: p for p in live_products(CATALOGUE / cfg.products)}
    per_key: dict[str, list] = defaultdict(list)
    for aid, a in assets.items():
        if a.get("status") != "built":
            continue
        for k in a["keys"]:
            if k in products:
                per_key[k].append(aid)
    STATIC_DIR.mkdir(parents=True, exist_ok=True)
    wanted, result = set(), {}
    for k, aids in sorted(per_key.items()):
        imgs = []
        for aid in aids:
            a = assets[aid]
            why = None
            if review.get(aid, {}).get("verdict") != "pass":
                why = "script review: " + "; ".join(review.get(aid, {}).get("reasons", ["not reviewed"]))[:140]
            elif links.get(f"{k}|{aid}", "pass") != "pass":
                why = "link review: " + rj.get("link_rejects", {}).get(f"{k}|{aid}", "brand or grade mismatch")
            elif aid in visual:
                why = "visual review: " + visual[aid]
            elif aid not in seen:
                why = "waiting for the visual review"
            elif a.get("product_px", 0) < MIN_PRODUCT_PX:
                why = f"low resolution source (product is {a.get('product_px', 0)} px)"
            img = {"asset": aid, "verified": why is None,
                   "scope": "family" if a.get("family") or len(a["keys"]) > 1 else "exact"}
            if why:
                img["reason"] = why
            else:
                pid = pub_id(aid, a)
                img.update(full=f"{STATIC_URL}/{pid}-{STATIC_FULL}.webp", thumb=f"{STATIC_URL}/{pid}-{cfg.size_small}.webp",
                           width=STATIC_FULL, height=STATIC_FULL)
                wanted.add(aid)
            imgs.append(img)
        good = sorted((i for i in imgs if i["verified"]), key=lambda i: i["scope"] != "exact")
        result[k] = {"brand": products[k]["brand"], "verified": bool(good),
                     "scope": (good or imgs)[0]["scope"], "images": good or imgs}
    total = 0
    for aid in sorted(wanted):
        pid = pub_id(aid, assets[aid])
        f8, f4 = STATIC_DIR / f"{pid}-{STATIC_FULL}.webp", STATIC_DIR / f"{pid}-{cfg.size_small}.webp"
        src = out / assets[aid]["full"]
        if not f8.exists() or f8.stat().st_mtime < src.stat().st_mtime:
            im = Image.open(src).convert("RGB")
            im.resize((STATIC_FULL, STATIC_FULL), Image.LANCZOS).save(f8, "WEBP", quality=76, method=6)
            im.resize((cfg.size_small, cfg.size_small), Image.LANCZOS).save(f4, "WEBP", quality=76, method=6)
        total += f8.stat().st_size + f4.stat().st_size
    keep = {pub_id(aid, assets[aid]) for aid in wanted}
    if getattr(args, "merge", False):
        # partial run: every product keeps its current photo unless this run verified one for it
        ij = CATALOGUE / "out" / "images.json"
        old_res = json.loads(ij.read_text()) if ij.exists() else {}
        for k, v in old_res.items():
            if k not in products:
                continue
            if v.get("verified") and not result.get(k, {}).get("verified"):
                result[k] = v
            elif k not in result:
                result[k] = v
        for v in result.values():
            for i in v["images"]:
                if i.get("verified") and i.get("full"):
                    keep.add(Path(i["full"]).name.split("-")[0])
    for f in STATIC_DIR.glob("*.webp"):       # photos that are no longer verified (or older looks) leave the site
        if f.name.split("-")[0] not in keep:
            f.unlink()
    for k in result:
        for i in result[k]["images"]:
            if i["verified"]:
                i["bytes"] = (STATIC_DIR / Path(i["full"]).name).stat().st_size
    (CATALOGUE / "out" / "images.json").write_text(json.dumps(result, indent=0, sort_keys=True))
    from collections import Counter
    tot, okc, famc, rejc = Counter(), Counter(), Counter(), Counter()
    why_c = Counter()
    for k, p in products.items():
        tot[p["brand"]] += 1
        r = result.get(k)
        if r and r["verified"]:
            okc[p["brand"]] += 1
            famc[p["brand"]] += r["scope"] == "family"
        elif r:
            rejc[p["brand"]] += 1
            why_c[(p["brand"], r["images"][0].get("reason", "").split(":")[0].split("(")[0].strip())] += 1
    L = ["# Product photos: final status per brand", "",
         "Verified = passed the script review, the separate visual review and the detail floor "
         f"(product at least {MIN_PRODUCT_PX} px in the source). Family = one official brand photo shared by a product type.", "",
         "| Brand | Live products | Verified photo | of which family photo | Photo rejected | No photo found |", "|---|---|---|---|---|---|"]
    for b, n in tot.most_common():
        L.append(f"| {b} | {n} | {okc[b]} | {famc[b]} | {rejc[b]} | {n - okc[b] - rejc[b]} |")
    L += [f"| **Total** | {sum(tot.values())} | {sum(okc.values())} | {sum(famc.values())} | {sum(rejc.values())} | {sum(tot.values()) - sum(okc.values()) - sum(rejc.values())} |",
          "", "## Why photos were rejected (products affected)", "", "| Brand | Reason | Products |", "|---|---|---|"]
    L += [f"| {b} | {w} | {n} |" for (b, w), n in why_c.most_common()]
    (CATALOGUE / "out" / "images-summary.md").write_text("\n".join(L) + "\n")
    v = sum(1 for r in result.values() if r["verified"])
    fam = sum(1 for r in result.values() if r["verified"] and r["scope"] == "family")
    print(f"images.json: {len(products)} live products, {v} with a verified photo ({fam} of them family photos), "
          f"{len(result) - v} with only rejected photos, {len(products) - len(result)} without any photo; "
          f"{len(wanted)} static assets, {total / 1e6:.1f} MB")
    return 0
