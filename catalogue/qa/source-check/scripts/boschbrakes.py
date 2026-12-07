import fitz,re,json,collections,sys
from common import *
def extract_rows(pdfname):
    doc=fitz.open(ROOT+'inputs/shop/'+pdfname)
    allrows={}
    for pi,page in enumerate(doc):
        words=page.get_text('words')  # x0,y0,x1,y1,w,block,line,wno
        # header detect
        hdr={}
        for w in words:
            if w[4] in ('Application','Short','Description','MRP','Part'): hdr.setdefault(w[4],[]).append(w)
        # PN words: start of PN pattern
        # group words into rows by y center
        rows=collections.defaultdict(list)
        for w in words:
            rows[round((w[1]+w[3])/2/2.5)].append(w)
        lines=[]
        for k in sorted(rows):
            ws=sorted(rows[k],key=lambda w:w[0]); lines.append(ws)
        allrows[pi+1]=lines
    return allrows
if __name__=='__main__':
    ar=extract_rows('bosch_automotive_india_brakes_catalogue.pdf')
    for l in ar[7][:25]:
        print(' | '.join(f"{w[4]}@{int(w[0])}" for w in l))
