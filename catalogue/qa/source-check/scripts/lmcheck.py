from common import *
import sys
def fold(s): return nz(s).replace('O','0')
def load(pdf):
    return open('/tmp/qa/ocr/'+pdf.replace('.pdf','.txt')).read().split('\f')
def rows(pdf):
    out={}
    for pi,p in enumerate(load(pdf)):
        for l in p.split('\n'):
            m=re.match(r'\s*(\d{3,5})\s+(.*)$',l)
            if m: out.setdefault(m.group(1),[]).append((pi+1,m.group(2)))
    return out
if __name__=='__main__':
    files=sys.argv[1:]
    cache={}
    cnt=collections.Counter();seen=collections.defaultdict(set)
    for r in load_records():
        if r['_file'] not in files: continue
        rw=cache.setdefault(r['_pdf'],rows(r['_pdf']))
        pn=r['part_number']
        seen[r['_pdf']].add(pn)
        if pn not in rw: print('PN-NOT-IN-OCR',r['_file'],r['_line'],pn,r['name_raw'],r['source_ref']); cnt['pn_missing']+=1; continue
        pg,txt=rw[pn][0]
        if r['_page'] and r['_page']!=pg and r['_page'] not in [x[0] for x in rw[pn]]: print('PAGE',pn,r['_page'],pg)
        nm=fold(re.sub(r'\b(SAE)\b','',r['name_raw'],flags=re.I))
        # strip pack from name
        nm2=re.sub(r'\s+[\d.]+\s*(L|ml|kg)\s*$','',r['name_raw'])
        nm2=fold(re.sub(r'\bSAE\b','',nm2,flags=re.I))
        t=fold(re.sub(r'\bSAE\b','',txt,flags=re.I))
        ok=nm2 in t
        ps=r['specs'].get('pack_size')
        pk=None
        if ps:
            v=re.sub(r'[^\d.]','',ps)
            mm=re.findall(r'(\d+(?:\.\d+)?)\s*(?:LTR|L|KG|ML|GM)\b',txt,flags=re.I)
            pk=v in mm or any(float(x)==float(v) for x in mm) if mm else None
        if not ok: print('NAME',r['_file'],r['_line'],pn,'REC:',r['name_raw'],'| SRC:',re.sub(r'\s+\d{3,6}.*$','',txt)[:70]); cnt['name_diff']+=1
        elif pk is False: print('PACK',pn,ps,'| SRC:',txt[:70]); cnt['pack_diff']+=1
        else: cnt['ok']+=1
    print(cnt)
