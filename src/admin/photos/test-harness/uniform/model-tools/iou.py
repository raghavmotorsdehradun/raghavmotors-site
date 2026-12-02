import numpy as np, onnxruntime as ort, glob, os, sys
from PIL import Image
def prep(p):
    im=Image.open(p).convert("RGB").resize((1024,1024),Image.LANCZOS)
    a=np.array(im)/max(np.max(np.array(im)),1e-6)
    a=(a-0.5)
    return a.transpose(2,0,1)[None].astype(np.float32)
def run(s,x):
    p=s.run(None,{s.get_inputs()[0].name:x})[0][:,0]
    return (p-p.min())/(p.max()-p.min())
so=ort.SessionOptions(); so.intra_op_num_threads=4
names=sys.argv[1:]
ss={n:ort.InferenceSession(f"isnet-{n}.onnx" if n!="fp32" else "/home/user/raghavmotors-site/catalogue/cache/imagepipe/models/isnet-general-use/isnet-general-use.onnx",so,providers=["CPUExecutionProvider"]) for n in names+["fp32"]}
res={n:[] for n in names}
for f in sorted(glob.glob("/tmp/claude-0/parity/src/*")):
    x=prep(f); ref=run(ss["fp32"],x)>0.5
    for n in names:
        m=run(ss[n],x)>0.5
        res[n].append((m&ref).sum()/max((m|ref).sum(),1))
for n in names:
    r=np.array(res[n]); print(n,"mean %.4f min %.4f"%(r.mean(),r.min()),"below.97:",(r<0.97).sum(),flush=True)
