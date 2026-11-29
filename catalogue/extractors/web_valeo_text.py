"""Turn a cached FlippingBook page html into a list of text tokens (one per line of the rendered text)."""
import re, html, pathlib
CACHE = pathlib.Path(__file__).resolve().parents[1] / "cache" / "valeo"
def page_tokens(key, n):
    p = CACHE / key / f"{n}.html"
    if not p.exists(): return None
    s = p.read_text()
    m = re.search(r'<body.*', s, re.S); s = m.group(0) if m else s
    s = re.sub(r'<script.*?</script>|<style.*?</style>', '', s, flags=re.S)
    s = re.sub(r'<[^>]+>', '\n', s)
    toks = [html.unescape(t).strip() for t in s.split('\n')]
    toks = [t for t in toks if t]
    # strip viewer chrome
    try:
        a = toks.index('Next page') + 1
    except ValueError: a = 0
    try:
        b = toks.index('Made with FlippingBook')
    except ValueError: b = len(toks)
    return toks[a:b]
def n_pages(key):
    return len(list((CACHE / key).glob('*.html')))
if __name__ == '__main__':
    import sys
    for t in page_tokens(sys.argv[1], int(sys.argv[2])) or []: print(t)
