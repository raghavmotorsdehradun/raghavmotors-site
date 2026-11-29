"""Trim, centre on a square canvas with consistent padding, add a soft contact shadow."""
from __future__ import annotations

import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def _bbox(alpha: np.ndarray, thr=0.04):
    ys, xs = np.where(alpha > thr)
    if len(xs) == 0:
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def place_product(co, cfg, size: int):
    """Returns (RGBA PIL image size x size with transparent bg, (x0,y0,x1,y1) product box, scale, low_res)."""
    bb = _bbox(co.alpha)
    if bb is None:
        raise ValueError("empty cut-out")
    x0, y0, x1, y1 = bb
    rgba = np.dstack([co.rgb, (co.alpha * 255).round().astype(np.uint8)])
    crop = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")
    cw, ch = crop.size
    target = cfg.fill * size
    scale = target / max(cw, ch)
    low_res = False
    # never upscale more than max_upscale relative to the 1200px master geometry
    cap = cfg.max_upscale * (size / cfg.size_large)
    if scale > cap:
        scale, low_res = cap, True
    nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
    prod = crop.resize((nw, nh), Image.LANCZOS)
    px = (size - nw) // 2
    py = round((size - nh) / 2 - cfg.lift * size)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(prod, (px, py))
    return canvas, (px, py, px + nw, py + nh), scale, low_res


def shadow_layer(master: Image.Image, box, cfg) -> np.ndarray:
    """Float 0..1 darkness map: tight contact shadow + wide ambient shadow under the product."""
    S = master.width
    alpha = np.asarray(master.getchannel("A"), np.float32) / 255
    x0, y0, x1, y1 = box
    # per-column lowest solid pixel: the shadow follows the product's own bottom edge, so tilted or
    # three-quarter views still look grounded
    solid = alpha > 0.3
    has = solid.any(axis=0)
    yb = np.where(has, S - 1 - np.argmax(solid[::-1], axis=0), 0).astype(np.float32)
    present = ndi.gaussian_filter1d(has.astype(np.float32), max(1.5, 0.003 * S))
    xs = np.arange(S)
    if has.any():
        yb = np.interp(xs, xs[has], yb[has])  # fill gaps so smoothing does not pull the edge toward 0
    yb = ndi.gaussian_filter1d(yb, 0.008 * S)
    yy = np.arange(S, dtype=np.float32)[:, None]

    # tight contact shadow hugging the bottom edge
    contact = np.exp(-(((yy - (yb[None, :] - 0.002 * S)) / (0.011 * S)) ** 2)) * present[None, :]
    contact = ndi.gaussian_filter(contact, 0.004 * S)

    # broad soft ambient shadow, slightly wider than the product
    wide = ndi.gaussian_filter1d(present, 0.02 * S)
    ambient = np.exp(-(((yy - (yb[None, :] + 0.008 * S)) / (0.03 * S)) ** 2)) * wide[None, :]
    ambient = ndi.gaussian_filter(ambient, 0.012 * S)

    sh = cfg.shadow_contact_opacity * contact + cfg.shadow_ambient_opacity * ambient
    return np.clip(sh, 0, 0.6)


def background(cfg, size: int) -> np.ndarray:
    base = np.array(cfg.rgb(), np.float32)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    r = np.sqrt(((xx - size / 2) / (size / 2)) ** 2 + ((yy - size * 0.45) / (size / 2)) ** 2)
    f = 1 + cfg.bg_vignette * np.clip(1 - r, 0, 1)
    bg = base[None, None, :] * f[:, :, None]
    return bg


def compose(master: Image.Image, box, cfg) -> Image.Image:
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
