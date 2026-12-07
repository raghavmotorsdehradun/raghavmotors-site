"""r7 polite cached fetch (1 req/s per host), cache under cache/r7/web/. Usage: python3 r7_fetch.py URL [URL...] -> prints cache path."""
import hashlib, subprocess, sys, time
from pathlib import Path
C = Path(__file__).resolve().parent.parent / "cache" / "r7" / "web"; C.mkdir(parents=True, exist_ok=True)
_last = {}
def fetch(url, ext="html"):
    p = C / (hashlib.md5(url.encode()).hexdigest() + "." + ext)
    if p.exists() and p.stat().st_size > 0: return p
    host = url.split("/")[2]; w = 1.1 - (time.time() - _last.get(host, 0))
    if w > 0: time.sleep(w)
    subprocess.run(["curl", "-g", "-sL", "-m", "90", "-A", "Mozilla/5.0 (compatible; catalogue-bot)", "-o", str(p), url], check=False)
    _last[host] = time.time()
    return p
if __name__ == "__main__":
    for u in sys.argv[1:]: print(u, fetch(u))
