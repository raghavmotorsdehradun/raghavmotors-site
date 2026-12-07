from common import *
import sys
STOP={'AIR','FILTER','OIL','CABIN','FUEL','TYPE','THE','AND','NM','OM','PETROL','DIESEL','CNG','MODEL','MODELS','PU','WITH','ON','TO','FOR','OF','PCS','SET'}
SKIP_SPEC={'make_basis','liqui_moly_section','series','source_note','warranty_group'}
def toks(s): return {t for t in re.findall(r'[A-Z0-9]+',str(s).upper()) if (len(t)>1 or t.isdigit())}-STOP
def window(lines,pn,lo=8,hi=3):
    n=nz(pn); res=[]
    for li,l in enumerate(lines):
        if n and n in nz(l): res.append(li)
    if not res: return None,[]
    txt=[]
    for li in res: txt+=lines[max(0,li-lo):li+hi+1]
    return '\n'.join(txt),res
def run(files,lo=8,hi=3,N=60):
    cache={};out=[];cnt=collections.defaultdict(collections.Counter)
    for r in load_records():
        if r['_file'] not in files: continue
        pg=cache.setdefault(r['_pdf'],pages(r['_pdf']))
        if not pg or not r.get('part_number') or not r['_page']: continue
        page=pg[r['_page']-1]; lines=page.split('\n')
        w,_=window(lines,r['part_number'],lo,hi)
        k=r['_file']
        if w is None: cnt[k]['no_pn_on_page']+=1; continue
        wt=toks(w); pt=toks(page)
        ft=toks(' '.join(r.get('fitment_raw') or []))
        miss_page=ft-pt; miss_win=(ft-wt)-miss_page
        if miss_page: cnt[k]['fit_not_on_page']+=1; out.append((k,r['_line'],r['part_number'],'HIGH fit-not-on-page',sorted(miss_page)))
        elif miss_win: cnt[k]['fit_not_in_window']+=1; out.append((k,r['_line'],r['part_number'],'med fit-not-in-window',sorted(miss_win)))
        else: cnt[k]['fit_ok']+=1
        for sk,sv in (r.get('specs') or {}).items():
            if sk in SKIP_SPEC or sv in (None,''): continue
            n=nz(sv)
            if n and n not in nz(w):
                cnt[k]['spec_miss:'+sk]+=1
                if n not in nz(page): cnt[k]['specPAGE_miss:'+sk]+=1; out.append((k,r['_line'],r['part_number'],'spec-not-on-page:'+sk,sv))
    for k,v in cnt.items(): print(k,dict(v))
    for o in out[:N]: print(o)
    return out
if __name__=='__main__': run(sys.argv[2:],N=int(sys.argv[1]))
