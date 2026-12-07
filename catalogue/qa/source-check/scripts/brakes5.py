import fitz,re,json,collections,sys
from common import *
doc=fitz.open(ROOT+'inputs/shop/bosch_automotive_india_brakes_catalogue.pdf')
rows=[]  # dicts
for pi,page in enumerate(doc):
    try: tabs=page.find_tables()
    except Exception as e: print('err',pi,e); continue
    for t in tabs.tables:
        data=t.extract()
        sect=None
        for row in data:
            cells=[(c or '').replace('\n',' ').strip() for c in row]
            if len(cells)<4: continue
            if re.search(r'\d{3}-[0-9A-Za-z]{3}',cells[0]):
                rows.append({'page':pi+1,'pn':cells[0],'sk':cells[1],'desc':cells[2],'app':cells[3],'section':sect})
            elif cells[0] and not any(cells[1:]) or (cells[0] and cells[0] not in ('Part Number',) and not re.search(r'\d{3}-',cells[0]) and not cells[1]):
                sect=cells[0]
print(len(rows),collections.Counter(r['page'] for r in rows))
json.dump(rows,open('/tmp/qa/brakes_rows.json','w'))
