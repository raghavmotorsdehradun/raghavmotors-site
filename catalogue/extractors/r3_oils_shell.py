"""Shell Helix India car engine oils from shell.in model.json -> research/r3-shell.jsonl"""
import sys, json, re, html
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from r3_oils_common import *
URL = "https://www.shell.in/fuels-oils-and-coolants/helix-for-cars"
def clean(h):
    h = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", h, flags=re.S)
    h = re.sub(r"</(p|li|h\d)>", "\n", h)
    t = html.unescape(re.sub(r"<[^>]+>", " ", h)).replace("\xad", "")
    return [re.sub(r"\s+", " ", l).strip() for l in t.split("\n") if l.strip()]
def run():
    d = json.loads(fetch(URL + ".model.json"))
    cards = d["children"][0]["children"][3]["children"][2]["children"]
    out = []
    for c in cards:
        m = c.get("model", {})
        if not m.get("title") or "image" not in m: continue
        L = clean(m.get("text", ""))
        spec = next((l for l in L if l.startswith("Specifications")), "")
        spec = re.sub(r"^Specifications:\s*", "", spec)
        first = next((l for l in L if not l.lower().startswith(("lubricants", "specifications", "available at"))), "")
        title = m["title"]
        tag = (m.get("tags") or [{}])[0].get("value", "")
        otype = {"Helix Fully Synthetic": "full synthetic", "Helix Semi Synthetic": "semi synthetic", "Helix Mineral": "mineral"}.get(tag)
        if not otype and "Synthetic technology" in " ".join(L): otype = "semi synthetic"
        vis = re.search(r"\b(\d{1,2}W-\d{2})\b", title)
        api = re.findall(r"API [A-Z]{2}(?:/[A-Z]{2}(?:-\d)?)?", spec)
        acea = re.search(r"ACEA ([^;]+)", spec)
        oem = [x.strip() for x in re.split(r";", spec) if re.search(r"approval|VW |Renault|Fiat|MB |BMW|Ford|GM|Porsche|Hyundai|Kia|Meets", x)]
        src = m["image"]["src"]
        pack = None
        pm = re.search(r"(?:^|-)(\d{1,2})l(?:-|\.)", src.rsplit("/", 1)[-1].lower())
        if pm: pack = pm.group(1) + " L"
        fuel = None
        low = " ".join(L).lower() + " " + title.lower()
        if "diesel" in title.lower(): fuel = "diesel"
        elif "gasoline, diesel" in low or "petrol and diesel" in low: fuel = "petrol, diesel, CNG/gas"
        elif "gasoline" in low or "petrol" in low: fuel = "petrol"
        desc = first
        fr = []
        if "Ultra AH" in title:
            desc = "Shell Helix Ultra AH 0W carbon neutral lubricants, a new range launched with Shell's long-term partner Hyundai Motor Company: high performance, carbon neutral lubricants."
            fr = ["Shell Helix Ultra AH 0W range launched in collaboration with Hyundai Motor Company"]
        ilsac = re.search(r"ILSAC [A-Z]{2}-\d\w*", spec)
        out.append(rec("web-shell-in-r3", f"{URL}.html#{re.sub(r'[^a-z0-9]+','-',title.lower())}", "Shell", "engine oil", title,
            specs={"viscosity": vis.group(1) if vis else None, "api": ", ".join(api) or (spec.split(";")[0].strip() if spec.startswith("API") else None),
                   "acea": acea.group(1).strip() if acea else None, "ilsac": ilsac.group(0) if ilsac else None, "oil_type": otype, "fuel": fuel,
                   "oem_approvals": "; ".join(oem) or None, "pack_size": pack, "range": "Helix", "specifications_as_printed": spec or None},
            images=[src], desc=desc, conf="medium", fitment_raw=fr,
            notes="Shell India page prints no pack-size list or part numbers; pack_size only where the packshot file name shows it. 'Buy on Amazon/Flipkart' links ignored."))
    write("r3-shell", out)
if __name__ == "__main__": run()
