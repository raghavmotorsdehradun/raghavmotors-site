"""CLI: python -m imagepipe run [--only KEY] [--force] | approve KEY | sheet"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

from .compose import compose, place_product
from .config import CATALOGUE, Config, load_config
from .cutout import cut_out
from .fetch import FetchError, Fetcher, open_image
from .sheet import write_contact_sheet


def _rel_cat(p: Path) -> str:
    try:
        return str(p.relative_to(CATALOGUE))
    except ValueError:
        return str(p)


def _sha(path: Path) -> str:
    return hashlib.sha1(path.read_bytes()).hexdigest()[:16]


def _num(key: str, n: int, size: int) -> str:
    return f"{key}-{size}.webp" if n == 1 else f"{key}-{n}-{size}.webp"


def _master_name(key: str, n: int) -> str:
    return f"{key}.png" if n == 1 else f"{key}-{n}.png"


def save_webp(im: Image.Image, path: Path, q: int):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.convert("RGB").save(path, "WEBP", quality=q, method=6, exif=b"", icc_profile=None)


def process_image(src_path: Path, key: str, n: int, cfg: Config, out: Path, cache: Path) -> dict:
    t0 = time.time()
    im = open_image(src_path)
    if min(im.size) < cfg.min_short_side:
        raise ValueError(f"too small ({im.width}x{im.height}, short side under {cfg.min_short_side}px)")
    co = cut_out(im, cfg, cache)
    flags = list(co.flags)
    master, box, scale, low_res = place_product(co, cfg, cfg.size_large)
    if low_res:
        flags.append("low resolution source (product would need more than 2x upscale)")
    s_native = scale  # product px per source px (source was possibly downscaled to work size)
    big = compose(master, box, cfg)
    small = big.resize((cfg.size_small, cfg.size_small), Image.LANCZOS)
    status = "flagged" if flags else "ok"
    folder = out / "_review" if flags else out
    # clean any stale copies in the other place
    for d in (out, out / "_review"):
        if d != folder:
            for size in (cfg.size_large, cfg.size_small):
                (d / _num(key, n, size)).unlink(missing_ok=True)
    f_large, f_small = folder / _num(key, n, cfg.size_large), folder / _num(key, n, cfg.size_small)
    save_webp(big, f_large, cfg.webp_quality)
    save_webp(small, f_small, cfg.webp_quality)
    mpath = cache / "masters" / _master_name(key, n)
    mpath.parent.mkdir(parents=True, exist_ok=True)
    master.save(mpath, "PNG", optimize=True)
    # thumbnail of the source for the contact sheet
    th = cache / "thumbs" / f"{_sha(src_path)}.jpg"
    th.parent.mkdir(parents=True, exist_ok=True)
    t = im.convert("RGB")
    t.thumbnail((240, 240))
    t.save(th, "JPEG", quality=80)
    rel = lambda p: str(p.relative_to(out))
    return {
        "n": n, "status": status, "reason": "; ".join(flags) or None, "method": co.method,
        "files": {"1200": rel(f_large), "400": rel(f_small)},
        "master": _rel_cat(mpath),
        "width": cfg.size_large, "height": cfg.size_large,
        "bytes": {"1200": f_large.stat().st_size, "400": f_small.stat().st_size},
        "source_size": [im.width, im.height],
        "source_sha": _sha(src_path), "source_thumb": _rel_cat(th),
        "seconds": round(time.time() - t0, 2),
    }


def load_products(path: Path) -> list[dict]:
    prods = []
    for line in path.read_text().splitlines():
        if line.strip():
            prods.append(json.loads(line))
    return prods


def resolve_local(p: str) -> Path | None:
    path = Path(p)
    for cand in ([path] if path.is_absolute() else [CATALOGUE / path, CATALOGUE.parent / path]):
        if cand.exists():
            return cand
    return None


def run(args) -> int:
    cfg = load_config()
    prod_path = Path(args.products) if args.products else CATALOGUE / cfg.products
    if not prod_path.is_absolute():
        prod_path = CATALOGUE / prod_path
    out = CATALOGUE / cfg.out_dir
    cache = CATALOGUE / cfg.cache_dir
    out.mkdir(parents=True, exist_ok=True)
    (cache / "models").mkdir(parents=True, exist_ok=True)
    if not prod_path.exists():
        print(f"no products file at {prod_path}", file=sys.stderr)
        return 2
    products = load_products(prod_path)
    if args.only:
        products = [p for p in products if p.get("key") == args.only]
        if not products:
            print(f"key {args.only} not in {prod_path}", file=sys.stderr)
            return 2
    mpath = out / "manifest.json"
    manifest = json.loads(mpath.read_text()) if mpath.exists() else {"products": {}}
    manifest.setdefault("products", {})
    digest = cfg.digest()
    fetcher = Fetcher(cfg, cache)
    done = skipped = 0
    times = []
    for pi, prod in enumerate(products, 1):
        key = prod["key"]
        old = manifest["products"].get(key)
        sources = [("url", u) for u in prod.get("image_urls") or []] + [("file", f) for f in prod.get("image_files") or []]
        sources = sources[: cfg.max_images_per_product * 2]
        fingerprint = hashlib.sha1(json.dumps(sources).encode()).hexdigest()[:10]
        if old and not args.force and old.get("config") == digest and old.get("sources_fp") == fingerprint \
                and all((out / f).exists() for im in old["images"] if im["status"] != "failed" for f in im["files"].values()):
            skipped += 1
            continue
        images, failed, seen, n = [], [], set(), 0
        for kind, ref in sources:
            if n >= cfg.max_images_per_product:
                break
            try:
                if kind == "url":
                    path = fetcher.get_url(ref)
                else:
                    path = resolve_local(ref)
                    if path is None:
                        raise FetchError("local file not found")
                sha = _sha(path)
                if sha in seen:
                    continue
                seen.add(sha)
                rec = process_image(path, key, n + 1, cfg, out, cache)
                rec["source"] = ref
                images.append(rec)
                n += 1
                times.append(rec["seconds"])
                print(f"[{pi}/{len(products)}] {key} #{n} {rec['status']} {rec['method']} {rec['seconds']}s"
                      + (f"  ({rec['reason']})" if rec["reason"] else ""))
            except (FetchError, ValueError, OSError) as e:
                failed.append({"source": ref, "status": "failed", "reason": str(e)})
                print(f"[{pi}/{len(products)}] {key} failed: {ref}: {e}")
            except Exception as e:  # unexpected: record, keep going
                failed.append({"source": ref, "status": "failed", "reason": f"{type(e).__name__}: {e}"})
                print(f"[{pi}/{len(products)}] {key} ERROR: {ref}: {type(e).__name__}: {e}")
        # remove leftovers from an earlier run with more images
        for m in range(n + 1, cfg.max_images_per_product + 1):
            for d in (out, out / "_review"):
                for size in (cfg.size_large, cfg.size_small):
                    (d / _num(key, m, size)).unlink(missing_ok=True)
        if not images:
            pstatus = "failed"
            reason = failed[0]["reason"] if failed else "no image_urls or image_files"
        else:
            pstatus = "flagged" if any(i["status"] == "flagged" for i in images) else "ok"
            reason = next((i["reason"] for i in images if i["reason"]), None)
        manifest["products"][key] = {
            "key": key, "status": pstatus, "reason": reason,
            "name": prod.get("name") or prod.get("name_raw"),
            "images": images, "failed": failed, "config": digest, "sources_fp": fingerprint,
        }
        done += 1
        mpath.write_text(json.dumps(manifest, indent=1))
    manifest["generated"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    manifest["settings"] = {"bg_color": cfg.bg_color, "sizes": [cfg.size_large, cfg.size_small],
                            "webp_quality": cfg.webp_quality, "model": cfg.model}
    mpath.write_text(json.dumps(manifest, indent=1))
    write_contact_sheet(manifest, out, cfg)
    counts = {}
    for p in manifest["products"].values():
        counts[p["status"]] = counts.get(p["status"], 0) + 1
    avg = sum(times) / len(times) if times else 0
    print(f"processed {done}, unchanged {skipped}; manifest totals {counts}; avg {avg:.2f}s/image")
    return 0


def approve(args) -> int:
    """Human sign-off: move a flagged product's images from _review into images and mark ok."""
    cfg = load_config()
    out = CATALOGUE / cfg.out_dir
    mpath = out / "manifest.json"
    manifest = json.loads(mpath.read_text())
    p = manifest["products"].get(args.key)
    if not p:
        print("unknown key", file=sys.stderr)
        return 2
    for im in p["images"]:
        for size, rel in list(im["files"].items()):
            if rel.startswith("_review/"):
                dst = out / rel.split("/", 1)[1]
                shutil.move(str(out / rel), dst)
                im["files"][size] = rel.split("/", 1)[1]
        im["status"] = "ok"
        if im.get("reason"):
            im["reason"] += " [approved by hand]"
    p["status"] = "ok"
    mpath.write_text(json.dumps(manifest, indent=1))
    write_contact_sheet(manifest, out, cfg)
    print(f"{args.key} approved")
    return 0


def sheet(args) -> int:
    cfg = load_config()
    out = CATALOGUE / cfg.out_dir
    write_contact_sheet(json.loads((out / "manifest.json").read_text()), out, cfg)
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="imagepipe")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run")
    r.add_argument("--only")
    r.add_argument("--force", action="store_true")
    r.add_argument("--products", help="products.jsonl path (default out/products.jsonl)")
    a = sub.add_parser("approve")
    a.add_argument("key")
    sub.add_parser("sheet")
    b = sub.add_parser("assets", help="process every distinct source photo once (shared assets)")
    b.add_argument("--limit", type=int)
    b.add_argument("--brand")
    b.add_argument("--jobs", type=int, default=4)
    b.add_argument("--force", action="store_true")
    b.add_argument("--missing", action="store_true",
                   help="only products without a verified photo in out/images.json (partial run, merges into assets.json)")
    pb = sub.add_parser("publish", help="write out/images.json from the independent review")
    pb.add_argument("--merge", action="store_true",
                    help="keep every product's current photo from out/images.json; only add or improve products in assets.json")
    args = ap.parse_args(argv)
    from .assets import publish, run_assets
    return {"run": run, "approve": approve, "sheet": sheet, "assets": run_assets, "publish": publish}[args.cmd](args)
