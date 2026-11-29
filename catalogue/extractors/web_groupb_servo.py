"""Servo (IndianOil) passenger car motor oils: PDS PDFs linked from iocl.com/automotive-lubricating-oils."""
import re, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from web_groupb_common import fetch, rec, write, ROOT
import pymupdf, urllib.parse

BASE = "https://iocl.com"
PCMO = ["GREENMILE:PDS_SERVO_GREENMILE_AUG_2021.pdf", "FUTURA SYNTH:ServoFuturaSynth5W-50.pdf",
        "Hyundai SERVO Premium:Hyundai_SERVO_Premium_Engine_Oil_10_jan_07.pdf", "Hyundai SERVO Engine Oil:Hyundai%20SERVO%20Engine%20Oil.pdf",
        "Lancer:Lancer%20Engine%20Oil.pdf", "Maruti Genuine Oil:Maruti_Genuine_Oil_0210.pdf",
        "Super MG:Servo%20Super%20MG%20SERIES.pdf", "Superior XEE:SERVO%20Superior%20XEE.pdf", "Superior:SERVO%20Superior.pdf",
        "XEE SJ:Servo_XEE_SJ_2013.pdf", "XEE SL:SERVO%20XEE%20SL.pdf", "Synth SJ:Servosynth_SJ_5W_40_2013.pdf"]

def run():
    out = []
    dest = ROOT / "inputs" / "web" / "groupb"
    dest.mkdir(parents=True, exist_ok=True)
    for item in PCMO:
        label, f = item.split(":", 1)
        url = f"{BASE}/downloads/lubes/{f}"
        data = fetch(url, binary=True)
        fn = dest / ("servo_" + urllib.parse.unquote(f).replace(" ", "_"))
        fn.write_bytes(data)
        try:
            doc = pymupdf.open(stream=data, filetype="pdf")
        except Exception as e:
            print("skip", url, e); continue
        txt = "\n".join(p.get_text() for p in doc)
        flat = re.sub(r"\s+", " ", txt)
        title = re.search(r"PRODUCT DATA SHEET\s+(.*?)\s+HEALTH", flat)
        title = title.group(1).strip() if title else label
        grades = sorted(set(re.findall(r"\b(\d{1,2}W-?\s?\d{2})\b", flat)))
        grades = [g.replace(" ", "") if "-" in g else g.replace("W", "W-").replace(" ", "") for g in grades]
        api = sorted(set(re.findall(r"API\s+S[A-Z](?:\s*/\s*[A-Z]{1,2}[- ]?\d?)?", flat)))
        desc = re.search(r"DESCRIPTION (.*?) (?:PERFORMANCE|APPLICATION)", flat)
        desc = desc.group(1)[:300] if desc else None
        out.append(rec("web-servo-iocl", url, "Servo", "engine oil", "Servo " + title.title() if not title.lower().startswith("servo") else title.title(),
                       specs={"viscosity": ", ".join(grades) or None, "api": ", ".join(api) or None, "pack_size": None},
                       description_raw=desc, confidence="medium" if grades else "low",
                       notes="From Indian Oil Servo product data sheet PDF (technical sheet; no part numbers, pack sizes or product photos published). Grades listed are those printed in the PDS; several PDS list multiple grades."))
    write("servo", out)

if __name__ == "__main__":
    run()
