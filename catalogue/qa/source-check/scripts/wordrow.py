import fitz,re,collections,sys,json
from common import *
def page_lines(doc,pi,tol=2.5):
    page=doc[pi]
    words=page.get_text('words')
    rows=collections.defaultdict(list)
    for w in words: rows[round(((w[1]+w[3])/2)/tol)].append(w)
    L=[]
    for k in sorted(rows):
        ws=sorted(rows[k],key=lambda w:w[0]); L.append(ws)
    return L
def ltxt(ws): return ' '.join(w[4] for w in ws)
def rowtext(L,i,endre):
    """line i + continuation lines until a line matching endre (a new row)"""
    txt=[ltxt(L[i])]
    j=i+1
    while j<len(L) and j<i+4 and not re.search(endre,ltxt(L[j])):
        txt.append(ltxt(L[j])); j+=1
    return ' '.join(txt)
