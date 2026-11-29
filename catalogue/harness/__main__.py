"""python -m harness run [--out DIR] [FILES...]   (default: every raw/*.jsonl and research/*.jsonl)"""
import argparse
from pathlib import Path

from .pipeline import run


def main():
    ap = argparse.ArgumentParser(prog="harness")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="build out/products.jsonl, import.csv, report.md")
    r.add_argument("files", nargs="*", type=Path, help="JSONL files (default: raw/*.jsonl research/*.jsonl)")
    r.add_argument("--out", type=Path, default=None)
    a = ap.parse_args()
    rep = run(a.files or None, a.out)
    print(f"files {len(rep.files)}  valid {sum(rep.valid.values())}  rejected {len(rep.rejected)}  "
          f"products {len(rep.products)}  import.csv rows {rep.csv_rows}  "
          f"unmatched brands {len(rep.unmatched_brands)}  unmatched categories {len(rep.unmatched_categories)}  "
          f"unmatched fitment {len(rep.unmatched_fitment)}")


if __name__ == "__main__":
    main()
