import numpy as np, onnxruntime as ort, glob, sys, pickle, os
from PIL import Image
exec(open('iou.py').read().split("so=ort")[0])
so=ort.SessionOptions(); so.intra_op_num_threads=4
ref="/home/user/raghavmotors-site/catalogue/cache/imagepipe/models/isnet-general-use/isnet-general-use.onnx"
files=sorted(glob.glob("/tmp/claude-0/parity/src/*"))
cache="ref.pkl"
if os.path.exists(cache): R=pickle.load(open(cache,"rb"))
else:
    s=ort.InferenceSession(ref,so,providers=["CPUExecutionProvider"])
    R={f:run(s,prep(f))>0.5 for f in files}; pickle.dump(R,open(cache,"wb"))
for n in sys.argv[1:]:
    s=ort.InferenceSession(f"isnet-{n}.onnx",so,providers=["CPUExecutionProvider"])
    res=[]
    for f in files:
        m=run(s,prep(f))>0.5; r=R[f]; res.append(((m&r).sum()/max((m|r).sum(),1),os.path.basename(f)))
    v=np.array([x[0] for x in res]); print(n,"mean %.4f min %.4f"%(v.mean(),v.min()),sorted(res)[:4],flush=True)
