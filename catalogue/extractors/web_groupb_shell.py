"""Shell Helix car engine oils from shell.in AEM model.json (no JS needed)."""
import json, re, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import fetch, rec, write

URL = "https://www.shell.in/fuels-oils-and-coolants/helix-for-cars.html"
JSON = "https://www.shell.in/fuels-oils-and-coolants/helix-for-cars.model.json"

def walk(o):
    if isinstance(o, dict):
        m = o.get("model")
        if isinstance(m, dict) and m.get("title") and isinstance(m.get("image"), dict):
            yield m
        for v in o.values():
            yield from walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v)

def run():
    d = json.loads(fetch(JSON))
    out, seen = [], set()
    for m in walk(d):
        t = m["title"]
        if t in seen or "Shell" not in t or not re.search(r"\d W-?\d|\dW-?\d", t.replace(" W","W")):
            continue
        seen.add(t)
        txt = re.sub(r"<[^>]+>", " ", m.get("text", "")).replace("&nbsp;", " ")
        txt = re.sub(r"\s+", " ", txt).strip()
        sp = re.search(r"Specifications?:\s*(.*)", txt)
        spec = re.split(r"\s+Available at|\s+\d\s+Based on", sp.group(1))[0].strip() if sp else None
        src = m["image"]["src"]
        pk = re.search(r"/(\d+(?:\.\d+)?)l-", src)
        vis = re.search(r"\b(\d{1,2}W-?\d{2})\b", t)
        api = re.search(r"API\s+[A-Z]{1,2}(?:/[A-Z0-9-]+)?", spec or "")
        tags = [x.get("value") for x in m.get("tags", [])]
        first = re.split(r"(?<=\.)\s", txt)[0][:200]
        out.append(rec("web-shell-in", URL + "#" + re.sub(r"[^a-z0-9]+", "-", t.lower()), "Shell", "engine oil", t,
                       specs={"viscosity": vis.group(1).replace("W", "W-") if vis and "W-" not in vis.group(1) else (vis.group(1) if vis else None),
                              "api": api.group(0) if api else None, "specifications_text": spec,
                              "oil_type": tags[0] if tags else None,
                              "pack_size_shown_in_image_name": (pk.group(1) + " L") if pk else None},
                       image_urls=[src], description_raw=first, confidence="medium",
                       notes="Helix range card on shell.in; page lists grade/spec but not per-pack SKUs or part numbers. Pack size only from image file name."))
    write("shell", out)

if __name__ == "__main__":
    run()
