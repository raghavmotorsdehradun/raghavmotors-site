"""Bosch India pc_filter_catalogue.pdf (Filter Application Chart, pp 26-71) -> research/r4-bosch-filters.jsonl.
MRP / price column is deliberately never read. Run: python3 -I extractors/r4_bosch_filters.py <pdf> <out.jsonl>"""
import sys, re, json, collections
import pdfplumber

PDF_URL = "https://www.boschaftermarket.com/xrm/media/images/country_specific/in/services_and_support_1/downloads_10/pdf_5/pc_filter_catalogue.pdf"
EXCLUDE = {"PORSCHE","LAND ROVER","LAND ROVER GROUP","VOLVO","JAGUAR","BENTLEY","LAMBORGHINI","FERRARI","MASERATI","MINI","BMW MINI","LEXUS",
           "ROLLS-ROYCE","ASTON MARTIN","LOTUS","TESLA","SMART","SAAB"}
# makes sold in India (from the catalogue's own make list); other makes are dropped
INDIA = {"MARUTI","MARUTI SUZUKI","HYUNDAI","TATA MOTORS","MAHINDRA","HONDA","TOYOTA","KIA","FORD","CHEVROLET","NISSAN","RENAULT","SKODA",
         "VOLKSWAGEN","FIAT","MERCEDES-BENZ","BMW","AUDI","ISUZU","MG","MG MOTOR","DATSUN","MITSUBISHI","FORCE MOTORS","CITROEN","JEEP",
         "SUZUKI","OPEL","PEUGEOT","HINDUSTAN MOTORS","MAHINDRA & MAHINDRA","MAHINDRA AND MAHINDRA","DAEWOO","SSANGYONG","DODGE"}
FULL = [(26,71)]
pn_re = re.compile(r"^(F ?0\d\d ?[0-9A-Z]{3} ?[0-9A-Z]{3}|[0-9] ?[0-9A-Z]{3} ?[0-9A-Z]{3} ?[0-9A-Z]{3})$")

def clean(s): 
    s = (s or "").replace("-\n","-").replace("\n"," ")
    return re.sub(r"\s+"," ",s).strip()

def split_depth0(s, sep=","):
    out,cur,d=[],"",0
    for ch in s:
        if ch in "[(": d+=1
        elif ch in "])": d=max(0,d-1)
        if ch==sep and d==0: out.append(cur.strip()); cur=""
        else: cur+=ch
    if cur.strip(): out.append(cur.strip())
    return out

def segments(text):
    # "MAKE- models; MAKE2- models"
    parts=[p for p in re.split(r";\s+(?=[A-Z][A-Za-z &\.\-]*?- )", text)]
    res=[]
    for p in parts:
        m=re.match(r"^([A-Z][A-Za-z &\.]*?(?:-[A-Z][A-Za-z]+)?)- (.*)$", p)
        if m: res.append((m.group(1).strip(), m.group(2).strip()))
    return res

def model_fitment(make, mtext):
    out=[]
    for item in split_depth0(mtext):
        yf=yt=None; note=None
        m=re.search(r"\((\d{4})\.\d{2}\s*-\s*(?:(\d{4})\.\d{2}|-?>)\)", item) or re.search(r"\((\d{4})\.\d{2}\s*-->\)", item)
        if m:
            yf=int(m.group(1)); yt=int(m.group(2)) if m.lastindex and m.lastindex>=2 and m.group(2) else None
            item2=item.replace(m.group(0),"").strip()
        else: item2=item
        m2=re.search(r"\(([PDAE+]+)\)(?:\s*([\d\.]+ ?Kw))?", item2)
        if m2:
            note={"P":"Petrol","D":"Diesel"}.get(m2.group(1),m2.group(1))+((" "+m2.group(2)) if m2.group(2) else "")
            item2=item2.replace(m2.group(0),"").strip()
        model=re.sub(r"\s+"," ",item2).strip(" ,")
        if model: out.append({"make":make,"model":model,"year_from":yf,"year_to":yt,"note":note})
    return out

def main(pdf, outp):
    rows=collections.OrderedDict()
    with pdfplumber.open(pdf) as d:
        for pg in range(26,72):
            for t in d.pages[pg-1].extract_tables():
                for r in t:
                    if not r or len(r)<5: continue
                    pn=clean(r[0])
                    if not pn_re.match(pn): continue
                    desc=clean(r[1]); model=clean(r[3]); oe=[x.strip() for x in (r[4] or "").replace("\n","").split(",") if x.strip()]
                    e=rows.setdefault(pn,{"desc":desc,"segs":[],"oe":[],"pages":set(),"raw":[]})
                    e["pages"].add(pg); e["raw"].append(model)
                    for x in oe:
                        if x not in e["oe"]: e["oe"].append(x)
                    e["segs"].extend(segments(model))
    n=0
    with open(outp,"w") as f:
        for pn,e in rows.items():
            desc=e["desc"].lower()
            if "oil" in desc: pt="oil filter"
            elif "cabin" in desc or "pollen" in desc: pt="cabin filter"
            elif "air" in desc: pt="air filter"
            elif "fuel" in desc or "diesel" in desc: pt="fuel filter"
            else: continue
            segs=[(m,t) for m,t in e["segs"] if m.upper() not in EXCLUDE and m.upper() in INDIA]
            if not segs: continue
            fit=[]
            for m,t in segs: fit+=model_fitment(m,t)
            fraw=[f"{m}- {t}" for m,t in segs]
            pg=min(e["pages"])
            rec={"source":"r4-bosch-filters-pc-catalogue","source_ref":f"{PDF_URL}#p{pg}","source_type":"pdf","brand":"Bosch",
                 "product_type":pt,"name_raw":f"Bosch {e['desc']} {pn}","part_number":pn,"alt_part_numbers":e["oe"][:10],
                 "specs":{"catalogue_description":e["desc"]},"fitment":fit,"fitment_raw":fraw,"fits_all_cars":False,
                 "vehicle_segment":"car","description_raw":None,"image_urls":[],"image_files":[],"confidence":"high",
                 "notes":"Bosch India PC filter catalogue application chart. alt_part_numbers are the catalogue's 'Potential OE part no' (may include non-car makes' numbers); luxury/non-India makes' rows dropped."}
            f.write(json.dumps(rec,ensure_ascii=False)+"\n"); n+=1
    print(n)
main(sys.argv[1], sys.argv[2])
