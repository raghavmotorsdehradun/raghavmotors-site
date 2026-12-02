"""Trim, frame on a square studio canvas, clean the cut-out edge and add a soft 3D shadow.

The look comes from src/lib/photo-style.json, shared with the admin upload (src/admin/photos/uniform.ts),
so a photo the shop uploads later looks the same as the catalogue photos built here. If you change the
steps below, change uniform.ts the same way.

Steps
  1. trim      tight box around the product (alpha above 4%)
  2. defringe  edge pixels take the colour of the nearest solid product pixel, so no white or grey halo
               from the old background is left around the product
  3. frame     scale the product to fit a fixed box (max_w x max_h of the canvas, and at most max_area of
               it), centred, never more than max_upscale; every product sits at the same place and size
  4. backdrop  light studio sweep: top-to-bottom gradient, faint light spot behind the product, vignette
  5. shadow    three layers: contact (a tight dark line where the product meets the floor), floor (the
               product's silhouette squashed flat and blurred, as a top light would cast) and drop (a
               wide faint shadow behind the product that lifts it off the backdrop)
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

STYLE_FILE = Path(__file__).resolve().parents[2] / "src" / "lib" / "photo-style.json"


@lru_cache(maxsize=1)
def style() -> dict:
    return json.loads(STYLE_FILE.read_text())


def _hex(h: str) -> np.ndarray:
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def _bbox(alpha: np.ndarray, thr=0.04):
    ys, xs = np.where(alpha > thr)
    if len(xs) == 0:
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def defringe(rgb: np.ndarray, alpha: np.ndarray, st: dict | None = None) -> np.ndarray:
    """Replace the colour of soft edge pixels with the colour of the nearest solid product pixels."""
    e = (st or style())["edges"]
    lo, hi = e["alpha_low"], e["alpha_high"]
    solid = (alpha >= hi).astype(np.float32)
    if solid.sum() == 0:
        return rgb
    f = rgb.astype(np.float32)
    out = f.copy()
    need = (alpha < hi) & (alpha > 0.002)
    if not need.any():
        return rgb
    filled = np.zeros(alpha.shape, bool)
    col = np.zeros_like(f)
    # grow outward in a few rings so wide soft edges still find a solid neighbour
    for s in (e["defringe_px"] * 0.5, e["defringe_px"], e["defringe_px"] * 2.5, e["defringe_px"] * 6):
        w = ndi.gaussian_filter(solid, s)
        ok = (w > 0.01) & need & ~filled
        if ok.any():
            for c in range(3):
                col[..., c][ok] = (ndi.gaussian_filter(f[..., c] * solid, s)[ok] / w[ok])
            filled |= ok
    t = np.clip((alpha - lo) / (hi - lo), 0, 1)[..., None]
    m = filled[..., None]
    out = np.where(m, f * t + col * (1 - t), f)
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def place_product(co, cfg, size: int):
    """Returns (RGBA PIL image size x size with transparent bg, (x0,y0,x1,y1) product box, scale, low_res)."""
    st = style()
    fr = st["frame"]
    bb = _bbox(co.alpha)
    if bb is None:
        raise ValueError("empty cut-out")
    x0, y0, x1, y1 = bb
    a = co.alpha[y0:y1, x0:x1]
    rgb = defringe(co.rgb[y0:y1, x0:x1], a, st)
    rgba = np.dstack([rgb, (a * 255).round().astype(np.uint8)])
    crop = Image.fromarray(rgba, "RGBA")
    cw, ch = crop.size
    scale = min(fr["max_w"] * size / cw, fr["max_h"] * size / ch,
                # squarish products would fill the whole box and look much bigger than tall or wide ones
                (fr["max_area"] * size * size / (cw * ch)) ** 0.5)
    low_res = False
    cap = fr["max_upscale"] * (size / st["canvas"]["full"])
    if scale > cap:
        scale, low_res = cap, True
    nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
    # resize premultiplied so transparent pixels do not bleed dark into the edge
    prem = np.asarray(crop, np.float32)
    prem[..., :3] *= prem[..., 3:4] / 255
    pr = [np.asarray(Image.fromarray(prem[..., c]).resize((nw, nh), Image.LANCZOS)) for c in range(4)]
    al = np.clip(pr[3], 0, 255)
    col = np.stack(pr[:3], -1) / np.maximum(al[..., None], 1e-3) * 255
    prod = Image.fromarray(np.dstack([np.clip(col, 0, 255), al]).round().astype(np.uint8), "RGBA")
    px = (size - nw) // 2
    py = round(fr["centre_y"] * size - nh / 2)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(prod, (px, py))
    return canvas, (px, py, px + nw, py + nh), scale, low_res


def shadow_layer(master: Image.Image, box, cfg=None) -> np.ndarray:
    """Float 0..1 darkness map under and behind the product."""
    sh = style()["shadow"]
    S = master.width
    alpha = np.asarray(master.getchannel("A"), np.float32) / 255
    x0, y0, x1, y1 = box
    ph = max(1, y1 - y0)

    # 1. contact: follows the product's own lowest edge column by column, so tilted or
    #    three-quarter views still look grounded
    solid = alpha > 0.3
    has = solid.any(axis=0)
    if not has.any():
        return np.zeros_like(alpha)
    yb = np.where(has, S - 1 - np.argmax(solid[::-1], axis=0), 0).astype(np.float32)
    present = ndi.gaussian_filter1d(has.astype(np.float32), max(1.5, 0.003 * S))
    xs = np.arange(S)
    yb = np.interp(xs, xs[has], yb[has])
    yb = ndi.gaussian_filter1d(yb, 0.006 * S)
    yy = np.arange(S, dtype=np.float32)[:, None]
    cw = sh["contact_width"] * S
    contact = np.exp(-(((yy - (yb[None, :] + 0.15 * cw)) / cw) ** 2)) * present[None, :]
    contact = ndi.gaussian_filter(contact, 0.25 * cw)

    # 2. floor: silhouette squashed onto the floor under the product's lowest point
    fh = max(2, round(ph * sh["floor_squash"]))
    crop = Image.fromarray((alpha[y0:y1, x0:x1] * 255).astype(np.uint8))
    flat = np.asarray(crop.resize((x1 - x0, fh), Image.BILINEAR), np.float32) / 255
    floor = np.zeros_like(alpha)
    base = int(round(yb[has].max() if has.any() else y1)) + round(sh["floor_drop"] * S)
    top = base - fh // 2
    t0, t1 = max(0, top), min(S, top + fh)
    if t1 > t0:
        floor[t0:t1, x0:x1] = flat[t0 - top:t1 - top]
    floor = ndi.gaussian_filter(floor, sh["floor_blur"] * S)
    if floor.max() > 0:
        floor = floor / floor.max()

    # 3. drop: wide soft shadow behind the product, nudged down
    drop = np.zeros_like(alpha)
    off = round(sh["drop_offset"] * S)
    drop[off:, :] = alpha[:S - off, :]
    drop = ndi.gaussian_filter(drop, sh["drop_blur"] * S)

    total = 1 - (1 - sh["contact_opacity"] * contact) * (1 - sh["floor_opacity"] * floor) * (1 - sh["drop_opacity"] * drop)
    return np.clip(total, 0, sh["max_darkness"])


def background(cfg, size: int) -> np.ndarray:
    b = style()["backdrop"]
    top, bottom = _hex(b["top"]), _hex(b["bottom"])
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    # studio sweep: light upper wall easing into a slightly darker floor
    t = np.clip((yy - 0.15) / 0.8, 0, 1)
    t = t * t * (3 - 2 * t)
    bg = top[None, None, :] * (1 - t[..., None]) + bottom[None, None, :] * t[..., None]
    # soft light spot behind the product
    r = np.sqrt((xx - 0.5) ** 2 + (yy - b["spot_y"]) ** 2) / b["spot_radius"]
    bg *= (1 + b["spot"] * np.clip(1 - r * r, 0, 1))[..., None]
    # corners fall off a little
    rc = np.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2) / 0.7071
    bg *= (1 - b["vignette"] * rc ** 2.2)[..., None]
    return bg


def compose(master: Image.Image, box, cfg=None) -> Image.Image:
    S = master.width
    bg = background(cfg, S)
    sh = shadow_layer(master, box, cfg)
    bg = bg * (1 - sh[:, :, None])
    a = np.asarray(master.getchannel("A"), np.float32)[:, :, None] / 255
    fg = np.asarray(master.convert("RGB"), np.float32)
    out = fg * a + bg * (1 - a)
    rng = np.random.default_rng(7)
    out += rng.normal(0, 0.5, out.shape[:2])[:, :, None]   # dither against banding
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), "RGB")
