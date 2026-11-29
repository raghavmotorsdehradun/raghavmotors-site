"""Collects everything worth telling the lead, and renders out/report.md."""
from collections import Counter, defaultdict
from dataclasses import dataclass, field

CAP = 60   # lines per list in the report


@dataclass
class Report:
    files: list[str] = field(default_factory=list)
    loaded: Counter = field(default_factory=Counter)        # per source: lines parsed
    valid: Counter = field(default_factory=Counter)
    rejected: list[dict] = field(default_factory=list)      # file, line, reason
    unmatched_brands: Counter = field(default_factory=Counter)
    unmatched_categories: Counter = field(default_factory=Counter)
    unmatched_fitment: dict[str, str] = field(default_factory=dict)   # text -> first source_ref
    leftover_fitment: Counter = field(default_factory=Counter)
    ambiguous_fitment: Counter = field(default_factory=Counter)
    text_scrubbed: list[str] = field(default_factory=list)
    limits: list[str] = field(default_factory=list)
    conflicts: list[str] = field(default_factory=list)
    excluded_segment: Counter = field(default_factory=Counter)
    products: list[dict] = field(default_factory=list)
    corrections: list[str] = field(default_factory=list)
    excluded_nocar: Counter = field(default_factory=Counter)
    brochure_only: list[str] = field(default_factory=list)
    missing_images: list[str] = field(default_factory=list)
    duplicate_names: list[str] = field(default_factory=list)
    csv_rows: int = 0
    not_in_csv: list[str] = field(default_factory=list)


def _table(rows, head):
    out = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    out += ["| " + " | ".join(str(c) for c in r) + " |" for r in rows]
    return out


def _lst(items, total=None):
    total = len(items) if total is None else total
    out = [f"- {i}" for i in items[:CAP]]
    if total > CAP:
        out.append(f"- ... and {total - CAP} more")
    return out or ["- none"]


def render(r: Report) -> str:
    P = r.products
    imp = [p for p in P if p["import"]]
    L = ["# Catalogue harness report", "",
         f"- Files read: {len(r.files)} ({', '.join(r.files) or 'none'})",
         f"- Records valid: {sum(r.valid.values())}, rejected: {len(r.rejected)}",
         f"- Canonical products: {len(P)}; in import.csv: {r.csv_rows}; kept out of import.csv: {len(P) - r.csv_rows}",
         ""]
    L += ["## Records per source", ""]
    L += _table([(s, r.loaded[s], r.valid[s], r.loaded[s] - r.valid[s]) for s in sorted(r.loaded)],
                ["source", "lines", "valid", "rejected"])
    srcs_per_product = Counter(len({s["source"] for s in p["sources"]}) for p in P)
    L += ["", f"Products backed by 2+ sources: {sum(v for k, v in srcs_per_product.items() if k > 1)}", ""]
    L += ["## Rejected records", "", f"{len(r.rejected)} rejected. Prices are never accepted.", ""]
    L += _lst([f"{x['file']}:{x['line']}: {x['reason']}" for x in r.rejected], len(r.rejected))
    L += ["", "## Products per brand", ""]
    L += _table(sorted(Counter(p["brand"] or "(none)" for p in P).items(), key=lambda kv: (-kv[1], kv[0])), ["brand", "products"])
    L += ["", "## Products per category", ""]
    cat = Counter((p["category"] or "(no category)", p["subcategory"] or "") for p in P)
    L += _table([(c, s, n) for (c, s), n in sorted(cat.items())], ["category", "subcategory", "products"])
    L += ["", "## Kept out of import.csv", ""]
    L += _table(sorted(r.excluded_segment.items()), ["vehicle segment (not four-wheeler)", "products"]) if r.excluded_segment else ["No non-four-wheeler products."]
    L += ["", f"Other products not in the CSV ({len(r.not_in_csv)}):", ""] + _lst(r.not_in_csv)
    L += ["", "## Unmatched brands (add to harness/dict/brands.yaml)", ""]
    L += _lst([f"`{b}` x{n}" for b, n in r.unmatched_brands.most_common()])
    L += ["", "## Unmatched categories (add keywords to harness/dict/taxonomy.yaml)", ""]
    L += _lst([f"`{b}` x{n}" for b, n in r.unmatched_categories.most_common()])
    L += ["", "## Unmatched fitment text, four-wheeler records (kept in products.jsonl as fitment_unmatched, not in the CSV)", ""]
    L += _lst([f"`{t}` ({ref})" for t, ref in r.unmatched_fitment.items()])
    L += ["", "Words left over in otherwise matched fitment text (variants, trims or unknown models):", ""]
    L += _lst([f"`{w}` x{n}" for w, n in r.leftover_fitment.most_common()])
    L += ["", "Ambiguous model names (first make taken):", ""]
    L += _lst([f"{w} x{n}" for w, n in r.ambiguous_fitment.most_common()])
    L += ["", "## Conflicting specs / categories between sources", ""] + _lst(r.conflicts)
    L += ["", "## Text removed or fields over the CSV limits", ""]
    L += _lst(r.text_scrubbed + r.limits)
    noimg = [p for p in imp if not p["image_urls"] and not p["image_files"]]
    L += ["", f"## Importable products without images ({len(noimg)} of {len(imp)})", ""]
    L += _lst([f"{p['key']} ({p['name']})" for p in noimg], len(noimg))
    L += ["", f"## Names still shared by importable products ({len(r.duplicate_names)} names)", "",
          "Names are made distinct with series, specs, then fitment (never the part number). What remains:", ""]
    L += _lst(r.duplicate_names)
    L += ["", f"## Product type corrected from the part-number prefix ({len(r.corrections)})", ""] + _lst(r.corrections)
    L += ["", "## Excluded: not a car product", ""]
    L += _lst([f"`{k}` x{n}" for k, n in r.excluded_nocar.most_common()]) if r.excluded_nocar else ["- none"]
    L += ["", f"## Brochure-only Liqui Moly-style records (article not on an India price list): {len(r.brochure_only)}", "",
          "Not imported on their own. Where the same article is on a price list they only add description, approvals and images.", ""]
    L += _lst(r.brochure_only)
    L += ["", f"## image_files that do not exist under catalogue/ ({len(r.missing_images)})", ""] + _lst(r.missing_images)
    return "\n".join(L) + "\n"
