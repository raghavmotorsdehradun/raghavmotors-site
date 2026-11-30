"""Background removal: use the photo's own alpha or a clean white background when there is one,
otherwise rembg (isnet-general-use). Returns a float alpha matte plus review flags."""
from __future__ import annotations

import os
from dataclasses import dataclass, field

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

_session = None


def get_session(cfg, cache_dir):
    global _session
    if _session is None:
        os.environ["U2NET_HOME"] = str(cache_dir)  # rembg stores models in <U2NET_HOME>/models/
        from rembg import new_session
        _session = new_session(cfg.model, providers=["CPUExecutionProvider"])
    return _session


@dataclass
class Cutout:
    rgb: np.ndarray            # HxWx3 uint8 colours (premultiplication-free)
    alpha: np.ndarray          # HxW float 0..1
    method: str                # alpha | white | rembg
    flags: list[str] = field(default_factory=list)


def _border_mask(h, w, t=3):
    m = np.zeros((h, w), bool)
    m[:t, :] = m[-t:, :] = True
    m[:, :t] = m[:, -t:] = True
    return m


def _largest_parts(a: np.ndarray, keep_ratio=0.04) -> np.ndarray:
    """Drop small islands (dust, stray bits) and baked-in ground shadows below the product."""
    lab, n = ndi.label(a > 0.5)
    if n <= 1:
        return a
    idx = np.arange(1, n + 1)
    sizes = ndi.sum(np.ones_like(lab), lab, index=idx)
    boxes = ndi.find_objects(lab)
    main = int(np.argmax(sizes))
    mb = boxes[main]
    keep = np.zeros(n + 1, bool)
    for i in range(n):
        if sizes[i] < sizes[main] * keep_ratio:
            continue
        if i != main:
            sy, sx = boxes[i]
            h, w = sy.stop - sy.start, sx.stop - sx.start
            below = sy.start >= mb[0].stop - 0.04 * (mb[0].stop - mb[0].start)
            if below and w > 2.2 * h and sizes[i] < 0.5 * sizes[main]:
                continue  # flat blob under the product = baked-in shadow
        keep[i + 1] = True
    keep_mask = ndi.binary_dilation(keep[lab], iterations=3)  # keep soft edge pixels near kept parts
    return a * keep_mask


def _white_matte(rgb: np.ndarray, thr: int) -> np.ndarray:
    h, w, _ = rgb.shape
    whiteish = (rgb >= thr).all(axis=2)
    lab, n = ndi.label(whiteish)
    border_labels = np.unique(lab[_border_mask(h, w)])
    border_labels = border_labels[border_labels > 0]
    bg = np.isin(lab, border_labels)
    fg = ~bg
    fg = ndi.binary_opening(fg, iterations=1)
    fg = ndi.binary_fill_holes(fg) if False else fg
    a = fg.astype(np.float32)
    # 1px inward shift removes the white halo, then soften
    a = ndi.minimum_filter(a, size=3)
    a = ndi.gaussian_filter(a, 0.8)
    return np.clip((a - 0.1) / 0.8, 0, 1)


def _edge_flags(alpha: np.ndarray, cfg, clean_source=False) -> list[str]:
    flags = []
    h, w = alpha.shape
    share = (alpha > 0.5).mean()
    if share < cfg.min_fg_share:
        flags.append(f"cut-out too small ({share:.0%} of photo)")
    elif share > cfg.max_fg_share:
        flags.append(f"cut-out covers nearly the whole photo ({share:.0%}), background probably not removed")
    t = max(2, int(0.004 * min(h, w)))
    edges = {
        "top": alpha[:t, :], "bottom": alpha[-t:, :],
        "left": alpha[:, :t], "right": alpha[:, -t:],
    }
    touching = [k for k, e in edges.items() if (e.max(axis=0 if k in ("top", "bottom") else 1) > 0.5).mean() > cfg.cutoff_edge_share]
    if touching and not clean_source:  # tight-cropped manufacturer shots touch the frame legitimately
        flags.append("product touches photo edge (" + ", ".join(touching) + "), may be cut off")
    return flags


def cut_out(im: Image.Image, cfg, cache_dir) -> Cutout:
    # work size
    long_side = max(im.size)
    if long_side > cfg.work_max_side:
        s = cfg.work_max_side / long_side
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)

    # 1. real transparency
    if im.mode == "RGBA":
        a = np.asarray(im.getchannel("A"), np.float32) / 255
        if (a < 0.98).mean() > 0.05:
            rgb = np.asarray(im.convert("RGB"))
            a = _largest_parts(a)
            return Cutout(rgb, a, "alpha", _edge_flags(a, cfg, True))
        bg = Image.new("RGB", im.size, (255, 255, 255))
        bg.paste(im, mask=im.getchannel("A"))
        im = bg
    rgb = np.asarray(im.convert("RGB"))
    h, w, _ = rgb.shape

    # 2. clean white studio background
    bm = _border_mask(h, w)
    white_share = (rgb[bm] >= cfg.white_threshold).all(axis=1).mean()
    if white_share >= cfg.white_border_share:
        a = _white_matte(rgb, cfg.white_threshold)
        flags = _edge_flags(a, cfg, True)
        if not any(f.startswith("cut-out") for f in flags):
            return Cutout(rgb, _largest_parts(a), "white", flags)

    # 3. rembg
    from rembg import remove
    sess = get_session(cfg, cache_dir)
    m = remove(im.convert("RGB"), session=sess, only_mask=True)
    a = np.asarray(m, np.float32) / 255
    a = np.clip((a - 0.12) / 0.76, 0, 1)
    a = _largest_parts(a)
    flags = _edge_flags(a, cfg)
    lab, n = ndi.label(a > 0.5)
    if n > 1:
        sizes = np.sort(ndi.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1)))[::-1]
        if sizes[1] >= 0.15 * sizes[0]:
            flags.append("several separate objects in the cut-out, check it shows the right product")
    fg = rgb[a > 0.5]
    if fg.size and fg.std() < 4:
        flags.append("cut-out is a flat blank area, no product found")
    return Cutout(rgb, a, "rembg", flags)
