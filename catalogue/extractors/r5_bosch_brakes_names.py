"""Round 5: expand Bosch hydraulics abbreviations in research/r5-bosch-brakes.jsonl names (run after r5_bosch_brakes.py).

TMC = tandem master cylinder, CMC = clutch master cylinder, CSC = clutch slave cylinder,
LSPV = load sensing proportioning valve. The Bosch short code in brackets (TM047, SV013...) moves to specs.bosch_code.
"""
import json
import re
from pathlib import Path

F = Path(__file__).resolve().parent.parent / "research" / "r5-bosch-brakes.jsonl"
ABBR = [(r"\bTMC\b", "Tandem Master Cylinder"), (r"\bCMC\b", "Clutch Master Cylinder"),
        (r"\bCSC\b", "Clutch Slave Cylinder"), (r"\bLSPV\b", "Load Sensing Valve"),
        (r"\bFLWI\b", "Fluid Level Warning Indicator"),
        (r"\bAssy\.?", "Assembly"), (r"\bAlu\.", "Aluminium"), (r"\bRes\b", "Reservoir"),
        (r"\bw/o\b", "without"), (r"\bPr\.", "Pressure")]


def fix(name: str, specs: dict) -> str:
    m = re.search(r"\(([A-Z]{2}\d{3,4})\)\s*$", name)
    if m:
        specs["bosch_code"] = m.group(1)
        name = name[: m.start()].rstrip()
    for a, b in ABBR:
        name = re.sub(a, b, name)
    # "Major Kit Tandem Master Cylinder" -> "Tandem Master Cylinder Major Repair Kit"
    m = re.match(r"^(Bosch )?(Major|Minor|Seal|Repair) Kit (.+?)$", name)
    if m:
        kind = {"Repair": "Repair Kit"}.get(m.group(2), f"{m.group(2)} Repair Kit" if m.group(2) != "Seal" else "Seal Kit")
        name = f"{m.group(1) or ''}{m.group(3)} {kind}"
    name = re.sub(r"\(\s*Load Sensing Valve\s*\)", "", name)
    name = re.sub(r"Load Sensing Pressure Valve Assembly", "Load Sensing Valve", name)
    return re.sub(r"\s{2,}", " ", name).strip()


def main() -> None:
    out = []
    for line in F.read_text().splitlines():
        if not line.strip():
            continue
        d = json.loads(line)
        d["specs"] = d.get("specs") or {}
        d["name_raw"] = fix(d["name_raw"], d["specs"])
        out.append(json.dumps(d, ensure_ascii=False))
    F.write_text("\n".join(out) + "\n")


if __name__ == "__main__":
    main()
