"""Loads the YAML dictionaries and answers: which brand / make+model / category is this text?"""
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from .textutil import compact, stem_words

DICT_DIR = Path(__file__).parent / "dict"


def _load(name: str, path: Path | None = None) -> dict:
    return yaml.safe_load(((path or DICT_DIR) / name).read_text(encoding="utf-8"))


# ---------------------------------------------------------------- brands
@dataclass
class Brand:
    name: str
    aliases: list[str]
    genuine: bool = False
    parent: str | None = None


class Brands:
    def __init__(self, path: Path | None = None):
        self.brands = [Brand(b["name"], b.get("aliases", []), b.get("genuine", False), b.get("parent"))
                       for b in _load("brands.yaml", path)["brands"]]
        self.by_key: dict[str, Brand] = {}
        for b in self.brands:
            for a in [b.name, *b.aliases]:
                self.by_key.setdefault(compact(a), b)
        self.by_name = {b.name: b for b in self.brands}

    def match(self, raw: str | None) -> Brand | None:
        """Exact alias match, else the longest alias that starts the text ("Bosch India Ltd")."""
        if not raw:
            return None
        k = compact(raw)
        if k in self.by_key:
            return self.by_key[k]
        words = raw.replace("-", " ").split()
        for n in range(len(words) - 1, 0, -1):
            hit = self.by_key.get(compact(" ".join(words[:n])))
            if hit:
                return hit
        return None

    def aliases_compact(self, b: Brand) -> set[str]:
        return {compact(a) for a in [b.name, *b.aliases]}


# ---------------------------------------------------------------- cars
@dataclass
class CarIndex:
    makes: dict[str, str] = field(default_factory=dict)             # compact alias -> make
    models: dict[str, list[tuple[str, str]]] = field(default_factory=dict)  # compact alias -> [(make, model)]


class Cars:
    MAX_NGRAM = 5

    def __init__(self, path: Path | None = None):
        idx = CarIndex()
        for make, spec in _load("cars.yaml", path)["makes"].items():
            make_keys = {compact(a) for a in [make, *spec.get("aliases", [])]}
            for k in make_keys:
                idx.makes[k] = make
            for entry in spec["models"]:
                names = entry.split("|")
                canonical = names[0].lstrip("!")
                bare_ok = not names[0].startswith("!")
                for n in names:
                    n = n.lstrip("!")
                    keys = [mk + compact(n) for mk in make_keys]       # "Datsun Go"
                    if bare_ok:
                        keys.append(compact(n))
                    for k in keys:
                        lst = idx.models.setdefault(k, [])
                        if (make, canonical) not in lst:
                            lst.append((make, canonical))
        self.idx = idx
        self.make_names = list(_load("cars.yaml", path)["makes"])

    def make(self, raw: str | None) -> str | None:
        return self.idx.makes.get(compact(raw or ""))

    def scan(self, tokens: list[str]):
        """Longest-match scan. Returns [(kind, value, start, end)], kind 'make' or 'model'."""
        out, i = [], 0
        while i < len(tokens):
            for n in range(min(self.MAX_NGRAM, len(tokens) - i), 0, -1):
                key = "".join(tokens[i:i + n])
                if key in self.idx.models:
                    out.append(("model", self.idx.models[key], i, i + n))
                    break
                if key in self.idx.makes:
                    out.append(("make", self.idx.makes[key], i, i + n))
                    break
            else:
                n = 0
            i += max(n, 1)
        return out


# ---------------------------------------------------------------- taxonomy
@dataclass
class Sub:
    category: str
    name: str
    noun: str
    template: str
    keywords: list[str]


class Taxonomy:
    def __init__(self, path: Path | None = None):
        d = _load("taxonomy.yaml", path)
        self.default_template = d["default_template"]
        self.subs: list[Sub] = []
        for cat in d["categories"]:
            for s in cat["subs"]:
                self.subs.append(Sub(cat["name"], s["name"], s["noun"], s.get("template", self.default_template),
                                     [stem_words(k) for k in s["keywords"]]))
        self.categories = [c["name"] for c in d["categories"]]
        self.excluded = [(stem_words(k), bool(e.get("unless_car"))) for e in d.get("excluded", []) for k in e["keywords"]]
        self.pn_rules = _load("pn_rules.yaml", path) or {}

    def is_excluded(self, *texts: str | None) -> tuple[str, bool] | None:
        """(keyword, unless_car) of the first non-car keyword found in the texts."""
        for text in texts:
            padded = f" {stem_words(text or '')} "
            for kw, unless_car in self.excluded:
                if f" {kw} " in padded:
                    return kw, unless_car
        return None

    def pn_rule(self, brand: str | None, pn: str | None) -> str | None:
        for r in self.pn_rules.get(brand or "", []):
            if (pn or "").upper().startswith(r["prefix"]):
                return r["product_type"]
        return None

    def classify(self, *texts: str | None) -> tuple[Sub, str] | None:
        """First text with a keyword hit wins (product_type, then name). Longest keyword, then earlier sub."""
        for text in texts:
            if not text:
                continue
            padded = f" {stem_words(text)} "
            best = None
            for order, sub in enumerate(self.subs):
                for kw in sub.keywords:
                    if f" {kw} " in padded:
                        rank = (len(kw.split()), len(kw), -order)
                        if best is None or rank > best[0]:
                            best = (rank, sub, kw)
            if best:
                return best[1], best[2]
        return None
