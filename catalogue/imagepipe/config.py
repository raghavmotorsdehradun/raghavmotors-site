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
    bg_color: str = "#EDEDEB"        # neutral light studio grey (site tiles are light on a dark site)
    bg_vignette: float = 0.025       # 0 = flat; slight light falloff to the corners (fraction of lightness)
    size_large: int = 1200
    size_small: int = 400
    fill: float = 0.80               # product occupies this share of the long side
    lift: float = 0.012              # product raised by this share of canvas so shadow has room
    # shadow
    shadow_contact_opacity: float = 0.34
    shadow_ambient_opacity: float = 0.20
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
        return hashlib.sha1(json.dumps(d, sort_keys=True).encode()).hexdigest()[:10]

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
