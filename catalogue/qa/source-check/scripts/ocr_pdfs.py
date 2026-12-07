import fitz, sys, json, os
from rapidocr_onnxruntime import RapidOCR
ocr=RapidOCR()
base='/home/user/raghavmotors-site/catalogue/inputs/shop/'
names=sys.argv[1:]
for n in names:
    doc=fitz.open(base+n)
    out=[]
    for i,p in enumerate(doc):
        zoom=min(200/72, 6000/max(p.rect.width,p.rect.height))
        pix=p.get_pixmap(matrix=fitz.Matrix(zoom,zoom))
        tp='/tmp/qa/ocr/tmp%d.png'%os.getpid()
        pix.save(tp)
        res,_=ocr(tp)
        res=res or []
        # sort into lines by y
        items=sorted([(sum(pt[1] for pt in b[0])/4, b[0][0][0], b[1]) for b in res])
        lines=[];cur=[];cy=None
        for y,x,t in items:
            if cy is None or abs(y-cy)<12: cur.append((x,t)); cy=y if cy is None else (cy+y)/2
            else:
                lines.append(cur);cur=[(x,t)];cy=y
        if cur:lines.append(cur)
        out.append('\n'.join('  '.join(t for x,t in sorted(l)) for l in lines))
        print(n,i+1,len(res),flush=True)
    open('/tmp/qa/ocr/'+n.replace('.pdf','.txt'),'w').write('\f'.join(out))
