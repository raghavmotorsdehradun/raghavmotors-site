"""Mobil India car engine oils: product pages listed in sitemap-en-in-pages-0.gz (mobil.co.in)."""
import re, sys, subprocess
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import fetch, text_lines, rec, write, CACHE
import gzip, html

SM = "https://www.mobil.co.in/en-IN/-/media/files/wep/sitemapxml/mobil-in/sitemap-en-in-pages-0.gz?sc_lang=en-in&hash=F25763F2B432163D7657D2A06333BEAF"
INC = re.compile(r"oil-lubricants/(mobil-1-|mobil-1$|mobil-super-(all|1000|3000|friction|diesel)|mobil-special-20w)")
EXC = re.compile(r"moto|4t|racing|v-twin|2t|delvac|fs-x2-5w-50$|mobil-super-1000$")

def run():
    data = fetch(SM, binary=True)
    xml = gzip.decompress(data).decode()
    urls = [u for u in re.findall(r"<loc>([^<]+)", xml) if INC.search(u) and not EXC.search(u)]
    out = []
    for u in urls:
        h = fetch(u)
        L = text_lines(h)
        i = next((k for k, l in enumerate(L) if l.startswith("Mobil") and ("W-" in l or "W5" in l or "W2" in l)), None)
        if i is None:
            continue
        name = L[i].replace("\u2122", "").strip()
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", h, flags=re.S)
        if h1:
            nm = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h1.group(1)))).replace("\u2122", "").strip()
            if re.search(r"\dW-?\d", nm):
                name = nm
        mm = re.match(r"(Mobil[^.]*?\d{1,2}W-?\d{2})", name)
        name = mm.group(1).strip() if mm else name
        desc = L[i + 1] + (" " + L[i + 2] if len(L[i + 2]) > 30 else "")
        vis = re.search(r"\b(\d{1,2}W-?\d{2})\b", name)
        v = vis.group(1) if vis else None
        if v and "W-" not in v:
            v = v.replace("W", "W-")
        # approvals / API / ACEA blocks
        j = next((k for k, l in enumerate(L) if l.startswith("Specifications and Approvals")), None)
        spec_block = L[j:j + 40] if j else []
        end = next((k for k, l in enumerate(spec_block) if l.startswith("Properties and")), len(spec_block))
        spec_block = spec_block[1:end]
        api = [spec_block[k] + " " + spec_block[k + 1] for k, l in enumerate(spec_block[:-1]) if l == "API"]
        acea = [l for l in spec_block if l.startswith("ACEA")]
        og = re.findall(r'<meta property="og:image" content="([^"]*)"', h)
        imgs = [x.replace("&amp;", "&") for x in og]
        thumb = re.findall(r'"(/-/media/project/wep/mobil/mobil-in/[^"]*thumbnail\.jpg)"', h)
        imgs += ["https://www.mobil.co.in" + t for t in dict.fromkeys(thumb)][:1]
        ptype = L[i + 1] if len(L[i + 1]) < 40 and "Loading" not in L[i + 1] else None
        diesel = "diesel" in name.lower()
        out.append(rec("web-mobil-in", u, "Mobil", "engine oil", name, specs={
            "viscosity": v, "api": "; ".join(api) or None, "acea": "; ".join(acea) or None,
            "approvals_and_requirements": " | ".join(spec_block)[:400] or None, "oil_type": ptype,
        }, image_urls=imgs, description_raw=desc[:300], confidence="medium",
            notes="Official Mobil India product page. No per-pack SKU/part numbers or pack sizes published on page."))
    write("mobil", out)

if __name__ == "__main__":
    run()
