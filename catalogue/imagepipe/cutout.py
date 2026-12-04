"""Background removal: use the photo's own alpha or a clean white background when there is one,
otherwise rembg (isnet-general-use). Returns a float alpha matte plus review flags."""
from __future__ import annotations

import os
from pathlib import Path
from dataclasses import dataclass, field

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

_session = None
_strong = None
STRONG_MODEL = "birefnet-general-lite"   # BiRefNet (MIT); much better than IS-Net on white-on-white, ~10 s a photo on CPU


def get_strong(cache_dir):
    global _strong
    if _strong is None:
        os.environ["U2NET_HOME"] = str(cache_dir)
        from rembg import new_session
        o = _lean_opts()
        o.intra_op_num_threads = os.cpu_count() or 4   # one BiRefNet run at a time (file lock), so give it every core
        _strong = new_session(STRONG_MODEL, providers=["CPUExecutionProvider"], sess_opts=o)
    return _strong


def _lean_opts():
    """No memory arena: BiRefNet peaks near 7 GB per photo and the arena would keep that memory held."""
    import onnxruntime as ort
    o = ort.SessionOptions()
    o.enable_cpu_mem_arena = False
    o.enable_mem_pattern = False
    return o


def _strong_mask(rgb: np.ndarray, cache_dir) -> np.ndarray:
    """BiRefNet, one photo at a time across all worker processes (file lock), so parallel runs fit in memory."""
    import fcntl
    from rembg import remove
    lock = Path(cache_dir) / "strong.lock"
    lock.parent.mkdir(parents=True, exist_ok=True)
    with open(lock, "w") as fh:
        fcntl.flock(fh, fcntl.LOCK_EX)
        try:
            m = remove(Image.fromarray(rgb), session=get_strong(cache_dir), only_mask=True)
        finally:
            fcntl.flock(fh, fcntl.LOCK_UN)
    return np.asarray(m, np.float32) / 255


def get_session(cfg, cache_dir):
    global _session
    if _session is None:
        os.environ["U2NET_HOME"] = str(cache_dir)  # rembg stores models in <U2NET_HOME>/models/
        from rembg import new_session
        _session = new_session(cfg.model, providers=["CPUExecutionProvider"], sess_opts=_lean_opts())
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


def _drop_insets(rgb: np.ndarray, a: np.ndarray) -> tuple[np.ndarray, bool]:
    """Catalogue shots of black floor mats often carry a small colour render of the car in a lower
    corner. When most of the product is dark and neutral (several mat pieces) and a separate colourful
    or bright piece sits in the lower part of the picture, that piece is an inset, not the product."""
    lab, n = ndi.label(a > 0.5)
    if n < 2:
        return a, False
    hsv = np.asarray(Image.fromarray(rgb).convert("HSV"), np.float32) / 255
    ys, _ = np.where(lab > 0)
    top, bot = ys.min(), ys.max()
    neutral, colour = [], []
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        m = lab[sl] == i
        size = int(m.sum())
        if size < 0.01 * (lab > 0).sum():
            continue
        s = hsv[sl][..., 1][m].mean()
        bright = (hsv[sl][..., 2][m] > 0.6).mean()
        (neutral if s < 0.08 and bright < 0.06 else colour).append((i, size, sl))
    if not neutral or not colour:
        return a, False
    if sum(c[1] for c in neutral) < (0.6 if len(neutral) >= 2 else 1.2) * sum(c[1] for c in colour):
        return a, False
    lower = [c for c in colour if c[2][0].start >= top + 0.45 * (bot - top)]
    if len(lower) != len(colour):
        return a, False
    if len(neutral) == 1:  # one dark product and one bright picture: only when the picture is clearly a render
        for i, size, sl in lower:
            m = lab[sl] == i
            if hsv[sl][..., 1][m].mean() < 0.25 and (hsv[sl][..., 2][m] > 0.6).mean() < 0.25:
                return a, False
    keep = ndi.binary_dilation(np.isin(lab, [c[0] for c in neutral]), iterations=4)
    return a * keep, True


def _white_matte(rgb: np.ndarray, thr: int) -> np.ndarray:
    h, w, _ = rgb.shape
    whiteish = (rgb >= thr).all(axis=2)
    lab, n = ndi.label(whiteish)
    border_labels = np.unique(lab[_border_mask(h, w)])
    border_labels = border_labels[border_labels > 0]
    bg = np.isin(lab, border_labels)
    f = rgb.astype(np.float32)
    lum = f.mean(axis=2)
    # 1. soft shadows, reflections and light plates under the product: grow the background into
    #    neighbouring pixels that are light, colourless and smooth (no edge), so a grey floor shadow or a
    #    white stand is not kept as part of the product. A real edge (the product outline) stops the growth.
    neutral = (f.max(axis=2) - f.min(axis=2)) <= 12
    sm = ndi.gaussian_filter(lum, 1.2)
    grad = np.hypot(ndi.sobel(sm, 0), ndi.sobel(sm, 1)) / 8
    soft = neutral & (lum >= 205) & (grad < 5)
    bg = ndi.binary_propagation(bg, mask=bg | (soft & ~whiteish))
    # 2. background seen through the product (the hole of a seal ring or filter): enclosed, flat,
    #    pure white areas whose rim is mostly dark
    holes = whiteish & ~bg
    hl, hn = ndi.label(holes)
    if hn:
        min_area = 0.0008 * h * w
        for i, sl in enumerate(ndi.find_objects(hl), start=1):
            m = hl[sl] == i
            if m.sum() < min_area or lum[sl][m].mean() < 248 or lum[sl][m].std() > 2.5:
                continue
            pad = tuple(slice(max(0, q.start - 3), q.stop + 3) for q in sl)
            mm = hl[pad] == i
            rim = ndi.binary_dilation(mm, iterations=3) & ~mm
            if (lum[pad][rim] < 90).mean() >= 0.6:
                bg[pad] |= mm
    fg = ~bg
    fg = ndi.binary_opening(fg, iterations=1)
    a = fg.astype(np.float32)
    # 1px inward shift removes the white halo, then soften
    a = ndi.minimum_filter(a, size=3)
    a = ndi.gaussian_filter(a, 0.8)
    return np.clip((a - 0.1) / 0.8, 0, 1)


def _model_mask(rgb: np.ndarray, cfg, cache_dir) -> np.ndarray:
    from rembg import remove
    m = remove(Image.fromarray(rgb), session=get_session(cfg, cache_dir), only_mask=True)
    return np.asarray(m, np.float32) / 255


def _model_clean(rgb: np.ndarray, a: np.ndarray, cfg, cache_dir, m=None) -> tuple[np.ndarray, int]:
    """A white-background photo often keeps a baked-in floor shadow, the white floor between that shadow
    and the product, or white showing through a seal ring. The white matte cannot tell those from a
    white product, the model can: drop light, colourless parts of the matte that the model calls
    background. Parts with colour or dark pixels are never dropped, so the crisp white-matte edge stays."""
    if m is None:
        m = _model_mask(rgb, cfg, cache_dir)
    # white parts of a white product (cabin filter pleats) vanish in the white matte; the model sees them
    lost = (m > 0.8) & (a < 0.5)
    ll, ln = ndi.label(lost)
    added = 0
    if ln:
        near = ndi.binary_dilation(a > 0.5, iterations=4)
        lum0 = rgb.astype(np.float32).mean(axis=2)
        for i, sl in enumerate(ndi.find_objects(ll), start=1):
            mm = ll[sl] == i
            v = lum0[sl][mm]
            flat_white = v.mean() >= 248 and v.std() <= 2.5   # background seen through a ring, not product
            if mm.sum() >= 0.01 * a.size and (mm & near[sl]).any() and not flat_white:
                a = a.copy()
                a[sl][mm] = np.maximum(a[sl][mm], np.clip((m[sl][mm] - 0.12) / 0.76, 0, 1))
                added += 1
    model_bg = ~ndi.binary_dilation(m > 0.3, iterations=3)
    cand = (a > 0.5) & model_bg
    lab, n = ndi.label(cand)
    if not n:
        return a, added
    f = rgb.astype(np.float32)
    lum, chroma = f.mean(axis=2), f.max(axis=2) - f.min(axis=2)
    min_area = 0.0005 * a.size
    max_area = 0.2 * (a > 0.5).sum()   # a white product itself (cabin filter) is never dropped
    drop = np.zeros(n + 1, bool)
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        mm = lab[sl] == i
        if mm.sum() < min_area or mm.sum() > max_area:
            continue
        if np.median(lum[sl][mm]) >= 150 and np.median(chroma[sl][mm]) <= 14:
            drop[i] = True
    if not drop.any():
        return a, added
    gone = ndi.binary_dilation(drop[lab], iterations=2) & model_bg
    return a * ~gone, int(drop.sum()) + added


def _drop_lines(a: np.ndarray) -> np.ndarray:
    """Remove thin straight leftovers (a catalogue page's cell border or rule line beside the product)."""
    lab, n = ndi.label(a > 0.3)
    if n < 2:
        return a
    big = max(a.shape)
    drop = np.zeros(n + 1, bool)
    for i, sl in enumerate(ndi.find_objects(lab), start=1):
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if min(hh, ww) <= max(4, 0.006 * big) and max(hh, ww) >= 0.08 * big:
            drop[i] = True
    if not drop.any():
        return a
    return a * ~ndi.binary_dilation(drop[lab], iterations=2)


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
    co = _cut_out(im, cfg, cache_dir)
    co.alpha = _drop_lines(co.alpha)
    a, dropped = _drop_insets(co.rgb, co.alpha)
    if dropped:
        co.alpha = a
        co.flags.append("inset picture (car render) removed")
    return co


def _cut_out(im: Image.Image, cfg, cache_dir) -> Cutout:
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
            # white or light products on a white background: the white matte eats parts of the product
            # (a white oil can loses its cap and label edges). When the product is largely near-white or
            # the white matte and IS-Net disagree, the stronger BiRefNet model cuts the photo instead.
            m = _model_mask(rgb, cfg, cache_dir)
            f = rgb.astype(np.float32)
            fgm = m > 0.5
            light = ((f.mean(axis=2) > 215) & ((f.max(axis=2) - f.min(axis=2)) < 20))
            light_share = (light & fgm).sum() / max(1, fgm.sum())
            inter, union = ((a > 0.5) & fgm).sum(), ((a > 0.5) | fgm).sum()
            iou = inter / max(1, union)
            if light_share > 0.2 or iou < 0.85:
                b = np.clip((_strong_mask(rgb, cache_dir) - 0.12) / 0.76, 0, 1)
                b = _largest_parts(b)
                flags.append(f"light product on white: cut with {STRONG_MODEL} (light {light_share:.0%}, agreement {iou:.2f})")
                return Cutout(rgb, b, "strong", flags)
            a, n = _model_clean(rgb, a, cfg, cache_dir, m)
            if n:
                flags.append("white matte corrected with the model's help")
            return Cutout(rgb, _largest_parts(a), "white", flags)

    # 3. photo on a coloured, grey or black background: the stronger model
    a = np.clip((_strong_mask(rgb, cache_dir) - 0.12) / 0.76, 0, 1)
    a = _largest_parts(a)
    flags = _edge_flags(a, cfg)
    if (rgb[bm].max(axis=1) < 40).mean() > 0.4:
        flags.append("source on a black background: dark parts of the product may be lost")
    lab, n = ndi.label(a > 0.5)
    if n > 1:
        sizes = np.sort(ndi.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1)))[::-1]
        if sizes[1] >= 0.15 * sizes[0]:
            flags.append("several separate objects in the cut-out, check it shows the right product")
    fg = rgb[a > 0.5]
    if fg.size and fg.std() < 4:
        flags.append("cut-out is a flat blank area, no product found")
    return Cutout(rgb, a, "strong", flags)
