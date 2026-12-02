"""All tunables in one place. Override with catalogue/imagepipe.yaml (optional)."""
from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass, field, fields
from pathlib import Path

CATALOGUE = Path(__file__).resolve().parent.parent


@dataclass
class Config:
    # canvas
    # the look itself (backdrop, framing, shadow) lives in src/lib/photo-style.json, shared with the admin
    bg_color: str = "#EDEDEB"        # only used for flattening transparent sources before the cut-out
    size_large: int = 1200
    size_small: int = 400
    # encoding
    webp_quality: int = 82
    # fetch
    min_short_side: int = 160
    max_download_mb: int = 20
    request_delay_s: float = 1.1
    user_agent: str = "Mozilla/5.0 (compatible; catalogue-bot)"
    respect_robots: bool = True
    max_images_per_product: int = 6
    # cutout
    model: str = "isnet-general-use"
    work_max_side: int = 1600        # image is downscaled to this before cut-out
    white_threshold: int = 238       # border pixels at/above this on all channels count as clean white
    white_border_share: float = 0.92 # share of border that must be white to treat as clean-white photo
    # review flags
    min_fg_share: float = 0.03
    max_fg_share: float = 0.93
    cutoff_edge_share: float = 0.08  # product alpha touching an image edge over this share of the edge => cut off
    max_upscale: float = 4.0
    # paths (relative to catalogue/)
    products: str = "out/products.jsonl"
    out_dir: str = "out/images"
    cache_dir: str = "cache/imagepipe"

    def digest(self) -> str:
        """Hash of the settings that change pixels (not paths)."""
        d = asdict(self)
        for k in ("products", "out_dir", "cache_dir", "request_delay_s", "user_agent", "respect_robots"):
            d.pop(k)
        # the shared look (src/lib/photo-style.json) and the processing code also change pixels
        here = Path(__file__).parent
        extra = (CATALOGUE.parent / "src" / "lib" / "photo-style.json").read_bytes() \
            + (here / "compose.py").read_bytes() + (here / "cutout.py").read_bytes()
        return hashlib.sha1(json.dumps(d, sort_keys=True).encode() + extra).hexdigest()[:10]

    def rgb(self) -> tuple[int, int, int]:
        h = self.bg_color.lstrip("#")
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def load_config() -> Config:
    cfg = Config()
    p = CATALOGUE / "imagepipe.yaml"
    if p.exists():
        import yaml
        data = yaml.safe_load(p.read_text()) or {}
        names = {f.name for f in fields(Config)}
        for k, v in data.items():
            if k in names:
                setattr(cfg, k, v)
    return cfg
