"""Small text helpers: de-shouting, slugs, part-number keys, price detection, spec normalising."""
import hashlib
import re
import unicodedata

ACRONYMS = {"led", "suv", "abs", "cng", "lpg", "dot", "api", "oem", "hid", "ac", "uv", "drl", "atf", "ht", "usb",
            "rh", "lh", "ev", "mt", "at", "amt", "cvt", "gl", "sae", "ngk", "tvs", "bmw", "mg", "vw", "tpms", "egr",
            "pu", "pvc", "dc", "orvm", "ecu", "cc", "bs", "ii", "iii", "iv", "jlr"}
SMALL = {"of", "for", "and", "the", "with", "to", "in", "a", "an", "on", "or"}


def smart_title(s: str) -> str:
    """De-shout. Mixed-case text is left alone (only whitespace is tidied)."""
    s = re.sub(r"\s+", " ", (s or "").strip())
    if not s or any(c.islower() for c in s):
        return s
    out = []
    for i, tok in enumerate(s.split(" ")):
        if re.search(r"\d", tok):
            out.append(tok.upper())
            continue

        def fix(m, first=(i == 0)):
            w = m.group(0).lower()
            if w in ACRONYMS or not re.search("[aeiouy]", w):   # GTX, ATF stay upper
                return w.upper()
            if w in SMALL and not first:
                return w
            return w.capitalize()
        out.append(re.sub(r"[A-Za-z]+", fix, tok))
    return " ".join(out)


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def compact(s: str) -> str:
    """Lower-case alphanumerics only: the matching form for brands, makes, models."""
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def pn_key(pn: str | None) -> str:
    """Part number match key: uppercase, no spaces/dashes/dots/slashes."""
    return re.sub(r"[^A-Z0-9]", "", (pn or "").upper())


def stem_words(s: str) -> str:
    """Lower-case words joined by spaces, trailing 's' dropped (not 'ss'), for keyword matching."""
    ws = re.findall(r"[a-z0-9.]+", (s or "").lower().replace("&", " and "))
    return " ".join(w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w for w in ws)


def short_hash(*parts: str, n: int = 6) -> str:
    return hashlib.sha1("|".join(parts).encode()).hexdigest()[:n]


# ---- prices: never allowed anywhere -------------------------------------------------
PRICE_KEY_TOKENS = {"price", "prices", "mrp", "rtp", "rbp", "rrp", "msrp", "dp", "nrp", "ndp", "gst", "cost", "rate",
                    "amount", "rs", "inr", "rupee", "rupees", "discount", "margin", "wsp", "mop", "tax"}
PRICE_TEXT = re.compile(
    r"₹|\brs\.\s*\d|\binr\s*\d|\bmrp\b[^0-9]{0,12}\d|\bprice\b\s*[:=\-]?\s*\d|(?<![A-Za-z0-9.\-])\d[\d,]*\s*/-(?!\w)|"
    r"\d[\d,]*\s*(?:rs|inr|rupees)\b", re.I)
PRICE_TEXT_CASE = re.compile(r"\bRs\s*\d|\bRS\s*\d{3,}")   # "Rs 450", "RS 1000"; but not "Baleno RS 1.0"


def has_price_text(s: str) -> bool:
    return bool(PRICE_TEXT.search(s) or PRICE_TEXT_CASE.search(s))


def price_key(key: str) -> bool:
    return any(t in PRICE_KEY_TOKENS for t in re.findall(r"[a-z]+", key.lower()))


# ---- spec value normalisers -----------------------------------------------------------
def norm_pack(v: str) -> str:
    m = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*(l|ltr|ltrs|lt|litre|litres|liter|liters|ml|kg|g|gm|pcs|pc|nos)?\s*", str(v), re.I)
    if not m:
        return re.sub(r"\s+", " ", str(v)).strip()
    num, unit = m.group(1), (m.group(2) or "").lower()
    num = num.rstrip("0").rstrip(".") if "." in num else num
    unit = {"l": "L", "ltr": "L", "ltrs": "L", "lt": "L", "litre": "L", "litres": "L", "liter": "L", "liters": "L",
            "gm": "g", "pc": "pcs", "nos": "pcs"}.get(unit, unit)
    return f"{num} {unit}".strip()


def norm_viscosity(v: str) -> str:
    return re.sub(r"\s+", "", str(v)).upper()


def norm_capacity(v: str) -> str:
    m = re.search(r"(\d+(?:\.\d+)?)", str(v))
    return f"{m.group(1)}Ah" if m else str(v).strip()


def cut(s: str, n: int) -> str:
    """Trim to n chars on a word boundary."""
    s = s.strip()
    if len(s) <= n:
        return s
    return s[:n].rsplit(" ", 1)[0].rstrip(" ,;-") if " " in s[:n] else s[:n]
