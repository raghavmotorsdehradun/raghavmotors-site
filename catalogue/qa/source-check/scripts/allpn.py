import json,glob,re,pickle
from common import nz
allpn={}
for f in glob.glob(ROOT+'raw/*.jsonl')+glob.glob(ROOT+'research/*.jsonl') if False else []: pass
