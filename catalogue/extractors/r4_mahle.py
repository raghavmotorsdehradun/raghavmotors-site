"""MAHLE Anand Filter Systems E-catalogue (anandgroupindia.com) -> research/r4-mahle.jsonl (PV rows only).
Run: python3 -I extractors/r4_mahle.py <pdf> <out.jsonl>"""
import sys, re, json, collections
import pdfplumber
URL="https://www.anandgroupindia.com/wp-content/uploads/2017/10/MAFS-E-Catalogue.pdf"
TYPES={"AIR":"air filter","OIL":"oil filter","FUEL":"fuel filter","CABIN AIR":"cabin filter"}
MAKE={"MARUTI":"Maruti","TATA":"Tata Motors","MAHINDRA":"Mahindra","HYUNDAI":"Hyundai","HONDA":"Honda","TOYOTA":"Toyota","FORD":"Ford","CHEVROLET":"Chevrolet","NISSAN":"Nissan","RENAULT":"Renault","FIAT":"Fiat","SKODA":"Skoda","VOLKSWAGEN":"Volkswagen","VW":"Volkswagen","MG":"MG","JEEP":"Jeep","KIA":"Kia"}
def c(s): return re.sub(r"\s+"," ",(s or "").replace("\n"," ")).strip()
rows=collections.OrderedDict()
with pdfplumber.open(sys.argv[1]) as d:
    for pi,p in enumerate(d.pages,1):
        for t in p.extract_tables():
            for r in t:
                r=[c(x) for x in r]
                if len(r)<8 or not r[0].isdigit(): continue
                _,pur,old,sales,seg,app,oem,model=r[:8]
                if seg!="PV" or app not in TYPES or oem.upper() in ("SONALIKA",): continue
                e=rows.setdefault(sales,{"app":app,"pur":set(),"old":set(),"fit":[],"pg":pi})
                e["pur"].add(pur); e["old"].add(old); e["fit"].append((oem,model))
n=0
with open(sys.argv[2],"w") as f:
    for sales,e in rows.items():
        alts=[x for x in sorted(e["pur"]|e["old"]) if x and x!=sales]
        fit=[];raw=[]
        for oem,model in dict.fromkeys(e["fit"]):
            fit.append({"make":MAKE.get(oem,oem.title()),"model":model.title() if model.isupper() else model,"year_from":None,"year_to":None,"note":None})
            raw.append(f"{oem} {model}")
        pt=TYPES[e["app"]]
        rec={"source":"r4-mahle-anand-ecatalogue","source_ref":f"{URL}#p{e['pg']}","source_type":"pdf","brand":"Mahle","product_type":pt,
             "name_raw":f"MAHLE {pt} {sales}","part_number":sales,"alt_part_numbers":alts,"specs":{},"fitment":fit,"fitment_raw":raw,
             "fits_all_cars":False,"vehicle_segment":"car","description_raw":None,"image_urls":[],"image_files":[],"confidence":"high",
             "notes":"MAHLE ANAND Filter Systems E-catalogue (2017, Anand Group site), passenger-vehicle rows. alt_part_numbers are the Purolator-number and MAHLE old part number as printed. Model names as printed (engine/fuel variant is part of some model names)."}
        f.write(json.dumps(rec,ensure_ascii=False)+"\n"); n+=1
print(n)
