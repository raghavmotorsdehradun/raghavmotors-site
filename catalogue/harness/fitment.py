"""Parse free-text fitment ("Swift / Dzire petrol 2018 on") into make / model / years using cars.yaml."""
import re

from .dicts import Cars

FUEL_NOTES = {"petrol", "diesel", "cng", "lpg", "hybrid", "electric", "turbo", "automatic", "manual", "amt", "cvt"}
STOPWORDS = {"and", "on", "onwards", "onward", "to", "from", "all", "models", "model", "with", "for", "only", "the",
             "cars", "car", "new", "old", "variants", "variant", "version", "type", "upto", "till", "until", "up",
             "mt", "at", "vehicles", "vehicle", "range", "series", "generation", "gen", "facelift", "of", "in", "or"}

Y4 = r"(?:19|20)\d{2}"
RANGE4 = re.compile(rf"(?<!\d)({Y4})\s*(?:-|–|—|to)\s*({Y4}|\d{{2}})(?!\d)")
OPEN4 = re.compile(rf"(?<!\d)({Y4})\s*(?:\+|>|onwards?\b|on\b|-(?=\s|\)|$))", re.I)
FROM4 = re.compile(rf"\bfrom\s*({Y4})(?!\d)", re.I)
UPTO4 = re.compile(rf"\b(?:up\s*to|upto|till|until|before)\s*({Y4})(?!\d)", re.I)
RANGE2 = re.compile(r"(?<![\w.])'?(\d{2})\s*[-–]\s*'?(\d{2})(?![\w])")
SINGLE4 = re.compile(rf"(?<!\d)({Y4})(?!\d)")


def _yy(v: str, base: int | None = None) -> int:
    n = int(v)
    if len(v) == 4:
        return n
    if base:
        c = base // 100 * 100
        return c + n if c + n >= base else c + 100 + n
    return 1900 + n if n >= 80 else 2000 + n


def extract_years(text: str) -> tuple[int | None, int | None, str]:
    """Returns (year_from, year_to, text with the year words removed)."""
    yf = yt = None
    m = RANGE4.search(text)
    if m:
        yf = int(m.group(1)); yt = _yy(m.group(2), yf)
        text = text[:m.start()] + " " + text[m.end():]
    else:
        m = OPEN4.search(text) or FROM4.search(text)
        if m:
            yf = int(m.group(1)); text = text[:m.start()] + " " + text[m.end():]
        else:
            m = UPTO4.search(text)
            if m:
                yt = int(m.group(1)); text = text[:m.start()] + " " + text[m.end():]
            else:
                m = RANGE2.search(text)
                if m and all(int(g) <= 30 or int(g) >= 80 for g in m.groups()):
                    yf = _yy(m.group(1)); yt = _yy(m.group(2), yf)
                    text = text[:m.start()] + " " + text[m.end():]
                else:
                    m = SINGLE4.search(text)
                    if m:
                        yf = yt = int(m.group(1)); text = text[:m.start()] + " " + text[m.end():]
    if yf and yt and yt < yf:
        yf, yt = yt, yf
    return yf, yt, text


# Engine, trim and generation words: they go into the fitment note instead of being left over.
TRIM_WORDS = {"crde": "CRDe", "crdi": "CRDi", "dicor": "DiCOR", "dicr": "DiCOR", "vtvt": "VTVT", "vvt": "VVT",
              "ddis": "DDiS", "tdi": "TDI", "mpfi": "MPFI", "cdi": "CDI", "dtq": "DTQ", "mhawk": "mHawk",
              "vtec": "VTEC", "tsi": "TSI", "tfsi": "TFSI", "tdci": "TDCi", "dci": "dCi", "hdi": "HDi",
              "multijet": "MultiJet", "revotron": "Revotron", "revotorq": "Revotorq", "kappa": "Kappa"}
TRIM_RE = re.compile(r"\b(" + "|".join(TRIM_WORDS) + r")\b|\b(k[\s-]?series)\b|\b(k10\s*c)\b|\bbs[\s-]?(iv|vi|4|6)\b|"
                     r"\bt[\s-]?([1-6])\b|\b([no])\s*/\s*m\b|(?<![\d.])(\d\.\d)\s*(?:ltr|lt|litre|l)\b", re.I)


def extract_trims(text: str) -> tuple[list[str], str]:
    found = []

    def take(m):
        g = m.groups()
        if g[0]:
            found.append(TRIM_WORDS[g[0].lower()])
        elif g[1]:
            found.append("K-Series")
        elif g[2]:
            found.append("K10C")
        elif g[3]:
            found.append("BS-" + {"iv": "4", "4": "4", "vi": "6", "6": "6"}[g[3].lower()])
        elif g[4]:
            found.append("T" + g[4])
        elif g[5]:
            found.append("New model" if g[5].lower() == "n" else "Old model")
        else:
            found.append(g[6] + "L")
        return " "
    return found, TRIM_RE.sub(take, text)


def parse_segment(text: str, cars: Cars):
    """One ';'-free chunk. Returns (items, leftover_words, ambiguous)."""
    yf, yt, rest = extract_years(text)
    trims, rest = extract_trims(rest)
    notes = [w.capitalize() for w in re.findall(r"[A-Za-z]+", rest) if w.lower() in FUEL_NOTES] + trims
    note = ", ".join(dict.fromkeys(notes)) or None
    tokens, ents, covered, base = [], [], set(), 0
    for group in re.split(r"[/,&]", rest.lower()):          # separators stop "Swift / Dzire" merging into one model
        gt = [t for t in re.findall(r"[a-z0-9]+", group) if t not in FUEL_NOTES]
        ents += [(k, v, s + base, e + base) for k, v, s, e in cars.scan(gt)]
        tokens += gt
        base += len(gt)
    covered = {i for e in ents for i in range(e[2], e[3])}
    leftover = [t for i, t in enumerate(tokens) if i not in covered and t not in STOPWORDS and not t.isdigit()]
    seg_makes = [e[1] for e in ents if e[0] == "make"]
    items, ambiguous, ctx, used = [], [], None, set()
    for kind, val, _, _ in ents:
        if kind == "make":
            if ctx and ctx not in used:
                items.append(dict(make=ctx, model=None))
            ctx = val
            continue
        want = ctx or (seg_makes[0] if seg_makes else None)
        pick = [c for c in val if c[0] == want] or val
        if len(pick) > 1:
            ambiguous.append(f"{pick[0][1]} ({' / '.join(p[0] for p in pick)})")
        items.append(dict(make=pick[0][0], model=pick[0][1]))
        used.add(pick[0][0])
    if ctx and ctx not in used and not items:
        items.append(dict(make=ctx, model=None))
    items = [i for n, i in enumerate(items) if i not in items[:n]]       # "INOVA CRST" = one model, twice
    for i in items:
        i.update(year_from=yf, year_to=yt, note=note)
    return items, leftover, ambiguous


def parse_fitment_text(text: str, cars: Cars):
    items, leftover, amb = [], [], []
    unmatched = []
    for seg in re.split(r"[;\n|]+", text):
        if not seg.strip():
            continue
        it, lo, am = parse_segment(seg, cars)
        if not it:
            unmatched.append(seg.strip())
        items += it
        leftover += lo
        amb += am
    return items, leftover, amb, unmatched
