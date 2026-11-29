"""Polite image fetching with a disk cache, plus local-file loading (JPEG/PNG/WebP/HEIC)."""
from __future__ import annotations

import hashlib
import io
import time
import urllib.robotparser
from pathlib import Path
from urllib.parse import urlparse

import requests
from PIL import Image, ImageOps

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except Exception:  # pragma: no cover
    pass

Image.MAX_IMAGE_PIXELS = 120_000_000


class FetchError(Exception):
    pass


class Fetcher:
    def __init__(self, cfg, cache_dir: Path):
        self.cfg = cfg
        self.dir = cache_dir / "src"
        self.dir.mkdir(parents=True, exist_ok=True)
        self.last: dict[str, float] = {}
        self.robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}
        self.s = requests.Session()
        self.s.headers.update({"User-Agent": cfg.user_agent, "Accept": "image/*,*/*;q=0.5"})

    def _wait(self, host: str):
        dt = time.time() - self.last.get(host, 0)
        if dt < self.cfg.request_delay_s:
            time.sleep(self.cfg.request_delay_s - dt)
        self.last[host] = time.time()

    def _allowed(self, url: str) -> bool:
        if not self.cfg.respect_robots:
            return True
        u = urlparse(url)
        host = u.netloc
        if host not in self.robots:
            rp = urllib.robotparser.RobotFileParser()
            try:
                self._wait(host)
                r = self.s.get(f"{u.scheme}://{host}/robots.txt", timeout=15)
                if r.status_code == 200:
                    rp.parse(r.text.splitlines())
                    self.robots[host] = rp
                else:
                    self.robots[host] = None  # no robots file: allowed
            except requests.RequestException:
                self.robots[host] = None
        rp = self.robots[host]
        return True if rp is None else rp.can_fetch(self.cfg.user_agent, url)

    def get_url(self, url: str) -> Path:
        h = hashlib.sha1(url.encode()).hexdigest()[:16]
        for p in self.dir.glob(h + ".*"):
            return p
        if not self._allowed(url):
            raise FetchError("blocked by robots.txt")
        host = urlparse(url).netloc
        self._wait(host)
        try:
            r = self.s.get(url, timeout=30, stream=True)
        except requests.RequestException as e:
            raise FetchError(f"download failed: {type(e).__name__}")
        if r.status_code != 200:
            raise FetchError(f"HTTP {r.status_code}")
        ctype = r.headers.get("Content-Type", "").split(";")[0].strip().lower()
        if not (ctype.startswith("image/") or ctype == "application/octet-stream"):
            raise FetchError(f"not an image (content-type {ctype or 'none'})")
        limit = self.cfg.max_download_mb * 1024 * 1024
        buf = io.BytesIO()
        for chunk in r.iter_content(65536):
            buf.write(chunk)
            if buf.tell() > limit:
                raise FetchError(f"file larger than {self.cfg.max_download_mb} MB")
        data = buf.getvalue()
        try:
            im = Image.open(io.BytesIO(data))
            fmt = (im.format or "").lower()
        except Exception:
            raise FetchError("content is not a readable image")
        ext = {"jpeg": "jpg", "png": "png", "webp": "webp", "heif": "heic", "mpo": "jpg"}.get(fmt)
        if not ext:
            raise FetchError(f"unsupported format {fmt or '?'}")
        p = self.dir / f"{h}.{ext}"
        p.write_bytes(data)
        return p


def open_image(path: Path) -> Image.Image:
    """Open, honour EXIF rotation, convert to sRGB RGB or RGBA (8-bit)."""
    im = Image.open(path)
    im.load()
    icc = im.info.get("icc_profile")
    im = ImageOps.exif_transpose(im)
    if icc:
        try:
            from PIL import ImageCms
            src = ImageCms.ImageCmsProfile(io.BytesIO(icc))
            dst = ImageCms.createProfile("sRGB")
            mode = "RGBA" if im.mode in ("RGBA", "LA", "P") and "A" in im.convert("RGBA").getbands() else "RGB"
            if im.mode in ("RGB", "RGBA"):
                im = ImageCms.profileToProfile(im, src, dst, outputMode=im.mode)
        except Exception:
            pass
    if im.mode == "P":
        im = im.convert("RGBA")
    elif im.mode in ("LA", "PA"):
        im = im.convert("RGBA")
    elif im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    return im
