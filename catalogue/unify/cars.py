"""Master car list + resolver: free text or catalogue shorthand -> (make, model, years)."""
import re
from dataclasses import dataclass, field
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent

# Model names that are also ordinary words or brand names: they only count when the make
# is known from context (make named in the text, or given by the source).
WEAK = {
    "classic", "cruiser", "major", "max", "maxx", "magic", "carry", "go", "beat", "spark", "fusion", "sail", "enjoy",
    "uno", "rio", "pulse", "scala", "punch", "bolt", "venue", "aura", "city", "civic", "jazz", "accord", "seal", "ace",
    "rapid", "polo", "comet", "windsor", "es", "nx", "rx", "lx", "ls", "lm", "gt", "ix", "500", "911", "718", "cooper",
    "ghost", "compass", "estate", "sierra", "victa", "vista", "marina", "marshal", "marshall", "tempo", "stile", "iris",
    "gio", "camper", "tour s", "eco", "vitara", "xing", "alt", "k10", "k 10", "liva", "tt", "ml", "cla", "cls", "gla",
    "glb", "glc", "gle", "gls", "xe", "xf", "xj", "x1", "x3", "x4", "x5", "x6", "x7", "z4", "a3", "a4", "a5", "a6", "a8",
    "q2", "q3", "q5", "q7", "q8", "c3", "e6", "zs", "astra", "corsa", "escort", "petra", "padmini", "savari", "reva",
    "nios", "active", "storme", "cedia", "judo", "toofan", "pik up", "prado", "altis", "legender", "crysta", "crista",
    "3 door", "5 door", "roma", "phantom", "vantage", "ioniq", "kona", "captiva", "optra", "duster", "kicks", "sunny",
    "micra", "terrano", "freestyle", "mustang", "aspire", "figo", "ikon", "fiesta", "getz", "accent", "sonata", "eon",
    "nano", "aria", "zest", "hexa", "safari", "sumo", "indica", "indigo", "manza", "harrier", "thar", "logan", "xylo",
    "quanto", "bolero", "scorpio", "commander", "armada", "qualis", "camry", "etios", "yaris", "glanza", "rumion",
    "brio", "amaze", "mobilio", "elevate", "seltos", "sonet", "carens", "carnival", "syros", "kwid", "triber", "kiger",
    "lodgy", "captur", "fluence", "koleos", "magnite", "evalia", "teana", "vento", "jetta", "passat", "beetle", "ameo",
    "tiguan", "taigun", "virtus", "octavia", "laura", "superb", "fabia", "yeti", "kodiaq", "kushaq", "slavia", "hector",
    "astor", "gloster", "endeavour", "ecosport", "tavera", "aveo", "cruze", "lancer", "pajero", "wrangler", "meridian",
    "gurkha", "trax", "traveller", "dost", "omni", "gypsy", "zen", "esteem", "alto", "baleno", "versa", "swift", "dzire",
    "ritz", "eeco", "ertiga", "celerio", "ciaz", "brezza", "ignis", "fronx", "jimny", "invicto", "santro", "verna",
    "creta", "elantra", "tucson", "xcent", "alcazar", "exter", "innova", "fortuner", "corolla", "hilux", "linea", "punto",
    "palio", "siena", "ambassador", "contessa", "supro", "jeeto", "maxximo", "genio", "imperio", "winger", "xenon",
    "yodha", "intra", "venture", "tigor", "tiago", "nexon", "altroz", "curvv", "marazzo", "verito",
}
# ...but most real model names above are distinctive enough in a PARTS context. Only this
# smaller set is treated as weak when the source is a parts catalogue line (strict=False).
REALLY_WEAK = {
    "classic", "cruiser", "major", "max", "maxx", "magic", "carry", "go", "beat", "spark", "fusion", "sail", "enjoy",
    "uno", "rio", "pulse", "scala", "punch", "bolt", "venue", "aura", "seal", "ace", "rapid", "comet", "windsor", "es",
    "nx", "rx", "lx", "ls", "lm", "gt", "ix", "500", "911", "718", "cooper", "ghost", "compass", "estate", "sierra",
    "victa", "vista", "marina", "marshal", "marshall", "tempo", "stile", "iris", "gio", "camper", "tour s", "eco",
    "vitara", "xing", "alt", "k10", "k 10", "tt", "ml", "cla", "cls", "gla", "glb", "glc", "gle", "gls", "xe", "xf",
    "xj", "x1", "x3", "x4", "x5", "x6", "x7", "z4", "a3", "a4", "a5", "a6", "a8", "q2", "q3", "q5", "q7", "q8", "c3",
    "e6", "zs", "active", "judo", "pik up", "3 door", "5 door", "roma", "phantom", "vantage", "freestyle", "aspire",
    "accent", "safari", "commander", "elevate", "carnival", "astor", "venture", "city", "civic", "jazz", "accord",
    "polo", "petra", "savari", "reva", "escort", "ioniq", "nano", "dost", "zen", "intra", "eon", "aria", "zest",
    "get", "pol", "plo", "zn", "amb", "lg", "kuv", "zip", "zp", "ik", "fu", "amo", "jip", "vent", "smo", "invader", "800cc", "beet", "jaz",
}


def norm(s: str) -> str:
    s = s.lower().replace("&", " and ").replace("+", " plus ")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def skeleton(s: str) -> str:
    """First letter + consonants/digits, doubled letters collapsed: 'baleno' -> 'bln'."""
    s = re.sub(r"[^a-z0-9]", "", s.lower())
    if not s:
        return ""
    out = s[0]
    for ch in s[1:]:
        if ch in "aeiou":
            continue
        if ch != out[-1]:
            out += ch
    return out


@dataclass
class Model:
    make: str
    name: str
    aliases: list[str]
    year_from: int | None = None
    year_to: int | None = None
    segment: str = "car"
    generic: set = field(default_factory=set)   # aliases marked "!"


@dataclass(frozen=True)
class Fit:
    make: str
    model: str | None
    year_from: int | None = None
    year_to: int | None = None
    note: str | None = None


class Cars:
    def __init__(self, path: Path = HERE / "cars.yaml"):
        data = yaml.safe_load(path.read_text(encoding="utf-8"))["makes"]
        self.makes: dict[str, dict] = {}
        self.models: list[Model] = []
        self.make_alias: dict[str, str] = {}
        self.model_alias: dict[str, list[Model]] = {}
        for make, d in data.items():
            self.makes[make] = {"home": bool(d.get("home")), "dropped": bool(d.get("dropped")), "aliases": d.get("aliases") or []}
            for a in [make, *(d.get("aliases") or [])]:
                self.make_alias[norm(a)] = make
            for line in d["models"]:
                parts = [p.strip() for p in line.split(";")]
                names = [n.strip() for n in parts[0].split("|") if n.strip()]
                yf = yt = None
                if len(parts) > 1 and parts[1]:
                    m = re.match(r"(\d{4})?-(\d{4})?$", parts[1])
                    if m:
                        yf = int(m.group(1)) if m.group(1) else None
                        yt = int(m.group(2)) if m.group(2) else None
                seg = parts[2] if len(parts) > 2 and parts[2] else "car"
                generic = {norm(n[1:]) for n in names if n.startswith("!")}
                names = [n.lstrip("!") for n in names]
                mo = Model(make, names[0], names, yf, yt, seg, generic)
                self.models.append(mo)
                for n in names:
                    for key in {norm(n), norm(n).replace(" ", "")}:
                        lst = self.model_alias.setdefault(key, [])
                        if mo not in lst:
                            lst.append(mo)
        self.by_make: dict[str, list[Model]] = {}
        for mo in self.models:
            self.by_make.setdefault(mo.make, []).append(mo)
        self.max_words = 4

    def dropped(self, make: str) -> bool:
        return bool(self.makes.get(make, {}).get("dropped"))

    def commercial(self, make: str, model: str | None) -> bool:
        mo = self.get(make, model) if model else None
        return bool(mo and mo.segment == "goods")

    def get(self, make: str, model: str) -> Model | None:
        for mo in self.by_make.get(make, []):
            if mo.name == model:
                return mo
        return None

    def canon_make(self, text: str | None) -> str | None:
        if not text:
            return None
        n = norm(text)
        if n in self.make_alias:
            return self.make_alias[n]
        for k in sorted(self.make_alias, key=len, reverse=True):
            if len(k) >= 4 and re.search(rf"\b{re.escape(k)}\b", n):
                return self.make_alias[k]
        return None

    # -------------------------------------------------------------- fuzzy
    def fuzzy_model(self, token: str, make: str | None) -> Model | None:
        """Catalogue shorthand with vowels dropped (SWFT, BALNO, SCRPIO). Needs >= 3 letters."""
        t = re.sub(r"[^a-z0-9]", "", token.lower())
        if len(t) < 3 or t.isdigit():
            return None
        sk = skeleton(t)
        if make:
            got = self._fuzzy_in(t, sk, self.by_make.get(make, []))
            if got:
                return got
        return self._fuzzy_in(t, sk, self.models)

    def _fuzzy_in(self, t: str, sk: str, pool: list) -> "Model | None":
        hits = []
        for mo in pool:
            for a in mo.aliases:
                an = re.sub(r"[^a-z0-9]", "", a.lower())
                if len(an) < 4 or " " in a.strip():
                    continue
                if an[0] != t[0]:
                    continue
                if skeleton(an) == sk and len(sk) >= 3:
                    hits.append((0, mo))
        if not hits:
            return None
        best = min(h[0] for h in hits)
        cands = []
        for rank, mo in hits:
            if rank == best and mo not in cands:
                cands.append(mo)
        return cands[0] if len(cands) == 1 else None

    # -------------------------------------------------------------- resolve
    def resolve(self, text: str, make_hint: str | None = None, fuzzy: bool = False, strict: bool = False,
                segment_split: str = r"[;|,]") -> tuple[list[Fit], list[str]]:
        """Find car models in text. Returns (fits, leftover tokens).
        make_hint: make known from the source (weak names are then allowed inside that make).
        strict: free marketing text; every weak name needs its make. Otherwise only REALLY_WEAK do."""
        fits: list[Fit] = []
        leftover: list[str] = []
        weak = WEAK if strict else REALLY_WEAK
        for seg in re.split(segment_split, text):
            if not seg.strip():
                continue
            yf, yt, seg_wo_years = parse_years(seg)
            toks = norm(seg_wo_years).split()
            ctx_make = make_hint
            # makes named in this segment
            i = 0
            used = [False] * len(toks)
            found: list[tuple[int, Model | None, str | None]] = []   # (position, model, make-only)
            while i < len(toks):
                hit = None
                for n in range(min(4, len(toks) - i), 0, -1):
                    key = " ".join(toks[i:i + n])
                    if key in self.make_alias and (len(key) > 2 or n > 1):
                        hit = (n, self.make_alias[key])
                        break
                if hit:
                    for k in range(i, i + hit[0]):
                        used[k] = True
                    found.append((i, None, hit[1]))
                    ctx_make = hit[1]
                    i += hit[0]
                else:
                    i += 1
            seg_make = ctx_make
            i = 0
            while i < len(toks):
                if used[i]:
                    i += 1
                    continue
                hit = None
                for n in range(min(self.max_words, len(toks) - i), 0, -1):
                    if any(used[i:i + n]):
                        continue
                    words = toks[i:i + n]
                    for key in (" ".join(words), "".join(words)):
                        cands = self.model_alias.get(key)
                        if not cands:
                            continue
                        mo = self._pick(cands, key, seg_make, weak)
                        if mo:
                            hit = (n, mo)
                            break
                    if hit:
                        break
                if not hit and fuzzy and len(toks[i]) >= 3:
                    mo = self.fuzzy_model(toks[i], seg_make)
                    if mo and (seg_make or norm(mo.name) not in weak):
                        hit = (1, mo)
                if hit:
                    for k in range(i, i + hit[0]):
                        used[k] = True
                    found.append((i, hit[1], None))
                    i += hit[0]
                else:
                    i += 1
            models = [f for f in found if f[1]]
            if models:
                for _, mo, _ in models:
                    fits.append(Fit(mo.make, mo.name, yf, yt))
            else:
                for _, _, mk in found:
                    if mk:
                        fits.append(Fit(mk, None, yf, yt))
            leftover += [t for t, u in zip(toks, used) if not u]
        # one year range in the whole text applies to every model found
        ys = {(f.year_from, f.year_to) for f in fits if f.year_from or f.year_to}
        if len(ys) == 1:
            y = next(iter(ys))
            fits = [Fit(f.make, f.model, y[0], y[1]) for f in fits]
        # de-dupe keeping order
        seen, out = set(), []
        for f in fits:
            if f not in seen:
                seen.add(f)
                out.append(f)
        # a make-only fit is dropped when a model of that make is also present
        with_model = {f.make for f in out if f.model}
        out = [f for f in out if f.model or f.make not in with_model]
        return out, leftover

    def _pick(self, cands: list[Model], key: str, make: str | None, weak: set) -> Model | None:
        if make:
            same = [m for m in cands if m.make == make]
            if same:
                return same[0]
        generic = [m for m in cands if key in m.generic or key.replace(" ", "") in {g.replace(" ", "") for g in m.generic}]
        if key in weak or generic:
            return None
        if len(key) <= 2 or key.isdigit():
            return None
        return cands[0] if len({m.make for m in cands}) == 1 else None


def _subseq(a: str, b: str) -> bool:
    it = iter(b)
    return all(ch in it for ch in a)


YEAR = r"(?:19[5-9]\d|20[0-3]\d)"
_Y2 = lambda s, base: int(s) if len(s) == 4 else (base // 100) * 100 + int(s)  # noqa: E731


def parse_years(seg: str) -> tuple[int | None, int | None, str]:
    """Pull one year range out of a text segment. Returns (from, to, text without it)."""
    s = seg
    m = re.search(rf"\(?\b({YEAR})\s*(?:-|–|to|till|/)\s*({YEAR}|\d{{2}})\b\)?", s, re.I)
    if m:
        a = int(m.group(1))
        b = _Y2(m.group(2), a)
        if b < a and len(m.group(2)) == 2:
            b += 100
        if a <= b <= 2030:
            return a, b, s[:m.start()] + " " + s[m.end():]
    m = re.search(rf"\(?\b({YEAR})\s*(?:\+|-\s*(?=\)|$)|onwards?|on\b|&\s*above|and above|- ?till date|- ?present)\)?", s, re.I)
    if m:
        return int(m.group(1)), None, s[:m.start()] + " " + s[m.end():]
    m = re.search(rf"(?:up ?to|upto|till|before)\s*({YEAR})", s, re.I)
    if m:
        return None, int(m.group(1)), s[:m.start()] + " " + s[m.end():]
    m = re.search(r"'(\d{2})\s*-\s*'?(\d{2})\b", s)
    if m:
        a = 2000 + int(m.group(1)) if int(m.group(1)) < 40 else 1900 + int(m.group(1))
        b = 2000 + int(m.group(2)) if int(m.group(2)) < 40 else 1900 + int(m.group(2))
        if a <= b:
            return a, b, s[:m.start()] + " " + s[m.end():]
    m = re.search(r"'(\d{2})\s*-(?!\d)", s)
    if m:
        a = 2000 + int(m.group(1)) if int(m.group(1)) < 40 else 1900 + int(m.group(1))
        return a, None, s[:m.start()] + " " + s[m.end():]
    m = re.search(rf"\(({YEAR})\)", s)
    if m:
        return int(m.group(1)), None, s[:m.start()] + " " + s[m.end():]
    return None, None, s
