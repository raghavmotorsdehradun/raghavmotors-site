"""Fetch per-page vector layers (SVG with positioned text) of Valeo flipbooks, cached in cache/valeo/svg/<key>/NNNN.svg.
Signed CDN url is obtained once per book from the public viewer (node + playwright), then replayed (<=1 req/s)."""
import re, sys, time, subprocess, pathlib, requests
ROOT = pathlib.Path(__file__).resolve().parents[1]
CACHE = ROOT / "cache" / "valeo"
UA = {"User-Agent": "Mozilla/5.0 (compatible; catalogue-bot)"}
def book_id(key):
    s = (CACHE / key / "1.html").read_text()
    return re.search(r"https://cld\.bz/(?!Scripts|__oembed|bookdata)(\w+)", s).group(1)
def n_pages(key): return len(list((CACHE / key).glob("*.html")))
def fetch(key, force=False):
    d = CACHE / "svg" / key; d.mkdir(parents=True, exist_ok=True)
    n = n_pages(key); todo = [p for p in range(1, n + 1) if force or not (d / f"{p:04d}.svg").exists()]
    if not todo: return n
    bid = book_id(key)
    u = subprocess.run(["node", str(pathlib.Path(__file__).with_name("web_valeo_sign.cjs")), bid, "2"],
                       capture_output=True, text=True, timeout=120).stdout.strip().splitlines()[-1]
    if u == "NONE": print(key, "no svg layers"); return 0
    base = u.split("page-vectorlayers/")[0]; q = u.split(".svg", 1)[1]
    for p in todo:
        time.sleep(1.05)
        r = requests.get(f"{base}page-vectorlayers/{p:04d}.svg{q}", headers=UA, timeout=40)
        if r.status_code == 200: (d / f"{p:04d}.svg").write_text(r.text, encoding="utf-8")
        else: print(key, p, r.status_code)
    return n
if __name__ == "__main__":
    for k in sys.argv[1:]: print(k, fetch(k))
