"""Geometry and behaviour tests for the image pipeline (no network, no model needed for white/alpha inputs)."""
import json
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from imagepipe.compose import background, style
from imagepipe.config import Config
from imagepipe.fetch import open_image
from imagepipe.run import process_image


def product_on_white(path, size=(1000, 800), box=(250, 200, 750, 600), mode="white"):
    if mode == "alpha":
        im = Image.new("RGBA", size, (0, 0, 0, 0))
    else:
        im = Image.new("RGB", size, "white")
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(box, 40, fill=(200, 30, 40, 255) if mode == "alpha" else (200, 30, 40))
    im.save(path)
    return path


def run_one(tmp_path, src, n=1, key="RM-T"):
    cfg = Config()
    out, cache = tmp_path / "out", tmp_path / "cache"
    out.mkdir(exist_ok=True)
    return cfg, out, process_image(src, key, n, cfg, out, cache)


@pytest.mark.parametrize("mode", ["white", "alpha"])
def test_square_sizes_padding_and_bg(tmp_path, mode):
    src = product_on_white(tmp_path / f"p_{mode}.png", mode=mode)
    cfg, out, rec = run_one(tmp_path, src)
    assert rec["status"] == "ok", rec["reason"]
    big = Image.open(out / rec["files"]["1200"])
    small = Image.open(out / rec["files"]["400"])
    assert big.size == (1200, 1200) and small.size == (400, 400)
    assert big.format == "WEBP" and not big.getexif()
    a = np.asarray(big.convert("RGB")).astype(int)
    # corners equal the shared studio backdrop (src/lib/photo-style.json)
    bg = background(None, 1200)
    for y, x in ((2, 2), (2, 1197), (1197, 2), (1197, 1197)):
        assert np.abs(a[y, x] - bg[y, x]).max() <= 4
    # product (red) bounding box: fits the frame box and the area cap, centred horizontally
    fr = style()["frame"]
    red = (a[:, :, 0] > 150) & (a[:, :, 1] < 90)
    ys, xs = np.where(red)
    w, h = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
    scale = min(fr["max_w"] * 1200 / 500, fr["max_h"] * 1200 / 400, (fr["max_area"] * 1200 * 1200 / (500 * 400)) ** 0.5)
    assert abs(w - 500 * scale) <= 14
    assert h < w
    assert abs((xs.min() + xs.max()) / 2 - 600) <= 6
    assert abs((ys.min() + ys.max()) / 2 - fr["centre_y"] * 1200) <= 8
    # shadow: pixels just under the product are darker than the backdrop there
    below = a[ys.max() + 6 : ys.max() + 20, 600].mean()
    assert below < bg[ys.max() + 6 : ys.max() + 20, 600].mean() - 4
    # master PNG is transparent square
    m = Image.open(tmp_path / "cache" / "masters" / "RM-T.png")
    assert m.size == (1200, 1200) and m.mode == "RGBA" and np.asarray(m)[0, 0, 3] == 0


def test_portrait_product_fills_frame_height(tmp_path):
    src = product_on_white(tmp_path / "tall.png", size=(800, 1000), box=(300, 100, 500, 900))
    cfg, out, rec = run_one(tmp_path, src)
    a = np.asarray(Image.open(out / rec["files"]["1200"]).convert("RGB")).astype(int)
    red = (a[:, :, 0] > 150) & (a[:, :, 1] < 90)
    ys, _ = np.where(red)
    assert abs((ys.max() - ys.min() + 1) - style()["frame"]["max_h"] * 1200) <= 14


def test_second_photo_naming_and_filesize(tmp_path):
    src = product_on_white(tmp_path / "p.png")
    cfg, out, rec = run_one(tmp_path, src, n=2)
    assert rec["files"]["1200"] == "RM-T-2-1200.webp" or rec["files"]["1200"].endswith("RM-T-2-1200.webp")
    assert rec["bytes"]["400"] < rec["bytes"]["1200"] < 200_000


def test_tiny_source_rejected(tmp_path):
    src = product_on_white(tmp_path / "t.png", size=(150, 120), box=(30, 20, 120, 100))
    with pytest.raises(ValueError, match="too small"):
        run_one(tmp_path, src)


def test_low_res_flagged_and_upscale_capped(tmp_path):
    src = product_on_white(tmp_path / "lr.png", size=(320, 320), box=(120, 120, 200, 200))
    cfg, out, rec = run_one(tmp_path, src)
    assert rec["status"] == "flagged" and "low resolution" in rec["reason"]
    a = np.asarray(Image.open(out / rec["files"]["1200"]).convert("RGB")).astype(int)
    red = (a[:, :, 0] > 150) & (a[:, :, 1] < 90)
    ys, xs = np.where(red)
    assert xs.max() - xs.min() + 1 <= 80 * 4 + 6  # 80 px product, at most 4x


def test_all_white_photo_is_flagged_not_shipped(tmp_path):
    Image.new("RGB", (800, 800), "white").save(tmp_path / "blank.png")
    cfg, out, rec = run_one(tmp_path, tmp_path / "blank.png")
    # no product found: either rembg finds nothing (flagged) or the matte is empty (ValueError)
    assert rec["status"] == "flagged"
    assert (out / "_review").exists() and not (out / rec["files"]["1200"].replace("_review/", "")).exists()


def test_heic_and_webp_inputs_load(tmp_path):
    pytest.importorskip("pillow_heif")
    base = Image.open(product_on_white(tmp_path / "p.png"))
    base.save(tmp_path / "p.heic")
    base.save(tmp_path / "p.webp")
    for f in ("p.heic", "p.webp"):
        assert open_image(tmp_path / f).size == base.size


def test_cut_off_product_on_photo_is_flagged(tmp_path):
    # product running out of the frame on a non-white background -> rembg path
    im = Image.new("RGB", (900, 900), (90, 120, 80))
    d = ImageDraw.Draw(im)
    d.rectangle((300, 300, 900, 700), fill=(240, 230, 40))
    im.save(tmp_path / "cut.jpg")
    cfg, out, rec = run_one(tmp_path, tmp_path / "cut.jpg")
    assert rec["status"] == "flagged"
