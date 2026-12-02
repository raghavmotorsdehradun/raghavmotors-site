"""Customer-facing clean-up of titles, specs and flags (QA round, 2 Dec 2026). Called from unify/build.py.

Everything here is deterministic, so every regeneration (`python -m unify.build && python -m unify.export_site`)
keeps the fixes. Rules (owner + QA):
- a title never holds the product's own part number or a shop code (CAT-01); the part number stays in its own field
- trade abbreviations are written out ("Tmc" -> "Master Cylinder"); a token whose meaning is not certain is removed
- no car lists in titles (the "Fits" list carries the cars); titles that are only a make are dropped
- no garbled text, backslashes, dangling dashes or trailing punctuation; "Stabiliser" spelling as in the category names
- belts without a fitment are not "any car"; batteries never are; only general items keep the general flag
- two-wheeler parts that slipped through stage 2 are removed
- battery warranty only for plausible maker values (multiples of 6, up to 72 months)
- junk spec values (long approval strings) are dropped
The one-off titles that no rule can express live in TITLE_FIX (old title -> new title), checked by exact match.
"""
import re

# --------------------------------------------------------------------------- general flags
# Only these subcategories may carry the "general item" flag (any_car / universal): they are not matched to a car
# (oils and fluids per owner decision, car care and accessories that truly suit any car).
GENERAL_SUBS = {"Engine Oil", "Gear Oil", "Coolant", "Brake Fluid", "Additives & Other Fluids", "Cleaners & Polish",
                "Air Fresheners", "Horns", "Gadgets & Tools", "Other Accessories", "Speakers", "Amplifiers & Subwoofers",
                "Music Systems", "Relays, Switches & Fuses"}


def general_flags(sub: str, fits: list, any_car: bool, universal: bool) -> tuple[bool, bool]:
    if fits or sub not in GENERAL_SUBS:
        return False, False
    return any_car, universal


# --------------------------------------------------------------------------- two-wheelers
UM_BIKE_AIR = re.compile(r"^AF20\d\d(PM|FO|EL|PU)$", re.I)       # Uno Minda motorcycle air filters (kart listing)
BIKE_CODES = {("Uno Minda", "HL-0071MD")}                         # bike / auxiliary headlamp seen in QA


def two_wheeler(p: dict, fits: list) -> str | None:
    pn = (p.get("part_number") or "").strip()
    if p["brand"] == "Uno Minda" and not fits:
        if UM_BIKE_AIR.match(pn.replace(" ", "")):
            return "two-wheeler (motorcycle air filter code)"
        if ("Uno Minda", pn.upper()) in BIKE_CODES:
            return "two-wheeler (bike headlamp)"
    return None


# --------------------------------------------------------------------------- warranty
def plausible_warranty(months) -> bool:
    try:
        m = int(str(months).split()[0])
    except (ValueError, IndexError):
        return False
    return 6 <= m <= 72 and m % 6 == 0


# --------------------------------------------------------------------------- specs
def clean_specs(specs: dict, sub: str) -> dict:
    out = {}
    for k, v in specs.items():
        if not isinstance(v, str):
            out[k] = v
            continue
        if k == "warranty" and not plausible_warranty(v):
            continue
        if k == "approvals":
            if len(v) > 100 or v.isupper() or re.search(r"\b(M/s|Ltd|Limited|Udyog|India|approved)\b|for all|passenger car", v, re.I):
                continue
        if len(v) > 100:
            continue
        out[k] = v
    return out


# --------------------------------------------------------------------------- titles
def _compact(s: str) -> str:
    return re.sub(r"[\W_]+", "", s).lower()


# whole-word replacements, case-insensitive. Order matters. An empty replacement removes the word.
WORDS = [
    (r"Stabili[sz]er", "Stabiliser"), (r"Stabi\b", "Stabiliser"), (r"Stab\.", "Stabiliser"),
    (r"Suspention|Suspesnion|Sus\.", "Suspension"), (r"Stearing", "Steering"), (r"Lwr", "Lower"), (r"Upr|Uper", "Upper"),
    (r"Brckt|Bkt", "Bracket"), (r"Eng\.?(?=\s|$|,)", "Engine"), (r"Hyd\b\.?", "Hydraulic"), (r"Mtg\.?", "Mounting"),
    (r"Ret\.", "Retainer"), (r"Strt\b|Str\b(?=\s*\))", "Strut"), (r"Dbl\.?", "Double"), (r"Ab\.", "Absorber"),
    (r"Blb|Bulbs?(?=\s+Bulb\b)", "Bulb"), (r"Lght|Lgt", "Light"), (r"Parkng", "Parking"), (r"Indictr", "Indicator"),
    (r"Univ\b\.?", ""), (r"Nos\b\.?", ""), (r"Obj\b", ""), (r"Refgn\.?", ""), (r"Combassy", "Combination Assembly"),
    (r"Lassy", "Assembly"), (r"Combination\.?(?=\s+Lamp)", "Combination"), (r"Combinationassembly", "Combination Assembly"),
    (r"Gsm", "gsm"), (r"Cm", "cm"), (r"(?<=\d )X(?= \d)", "x"), (r"Ht(?= Horn)", "High Tone"),
    (r"Wdg", "Wedge"), (r"Bulbfor", "Bulb for"), (r"Bulbamber", "Bulb, Amber"), (r"Cmc", "Clutch Master Cylinder"),
    (r"Csc", "Clutch Slave Cylinder"), (r"Lhd", "LHD"), (r"Rhd", "RHD"), (r"Abs", "ABS"), (r"Led", "LED"), (r"Hid", "HID"),
    (r"Pu", "PU"), (r"Cng", "CNG"), (r"Lpg", "LPG"), (r"Suv", "SUV"), (r"Usb", "USB"), (r"Wifi", "WiFi"),
    (r"Iss", "ISS"), (r"Agmi", "AGMI"), (r"Psx", "PSX"), (r"Ahd", "AHD"), (r"Ofc", "OFC"), (r"Ehcu", "EHCU"),
    (r"Hd", "HD"), (r"Lspv", "LSPV"), (r"Lcrv", "LCRV"), (r"Pcrv", "PCRV"), (r"Ngk", "NGK"),
    (r"Mm", "mm"), (r"Cc", "cc"), (r"Sl\b", "SL"), (r"Sj\b", "SJ"), (r"Bs", "BS"), (r"Iii", "III"), (r"Ii", "II"),
]
WORDS_RX = [(re.compile(rf"(?<![\w])(?:{p})(?![\w])", re.I), r) for p, r in WORDS]

# phrases (applied before WORDS)
PHRASES = [
    (r"\bBooster\s*&\s*Tmc\b", "Booster & Master Cylinder"), (r"\bBooster Tmc\b", "Booster & Master Cylinder"),
    (r"\bKit Tmc\b", "Master Cylinder Kit"), (r"\bTmc\b", "Master Cylinder"),
    (r"\(\s*non[ -]abs", "(Non-ABS"), (r"\bnon[ -]abs\b", "Non-ABS"), (r"\bnon[ -]ABS\b", "Non-ABS"),
    (r"\bBrake Rotor \(disc\)", "Brake Disc"), (r"\bRotor \(disc\)", "Brake Disc"),
    (r"\bKit Pad Assembly\b", "Brake Pad Kit"), (r"\bKit Lined Shoe Assembly\b", "Lined Brake Shoe Kit"),
    (r"\bKit Lined Shoe\b", "Lined Brake Shoe Kit"), (r"\bKit Lining Set\b", "Brake Lining Set"),
    (r"\bKit Caliper Assembly\b", "Caliper Kit"), (r"\bKit Carrier Assembly\b", "Carrier Kit"),
    (r"\bKit Sliding Pin\b", "Sliding Pin Kit"), (r"\bKit Shoe Hold Down\b", "Shoe Hold Down Kit"),
    (r"\bKit Level Pawl\b", "Pawl Kit"), (r"\bKit Super Kit\b", "Super Kit"),
    (r"\bWheel Cylinder Assembly-?\s*\(non Tvs Brake\)", "Wheel Cylinder Assembly"),
    (r"\bHigh Tone\b(?= Horn)", "High Tone"), (r"\bHi/l\b", "High/Low"), (r"\bNon[ -]Tvs\b", "Non-TVS"),
    (r"\bGear-Oil\b", "Gear Oil"), (r"\bLong-Life\b", "Long Life"),
    (r"\bSet [Oo]f 0?(\d+)\s*(?:Nos|Pcs)?\.?", r"Set of \1"), (r"\(\s*set\s+(\d+)\s*pcs\s*\)", r"(Set of \1)"),
    (r"\b0?(\d+)\s*(?:Nos|Pcs)\b\.?", r"\1"),
    (r"\bWagon-R\b", "WagonR"),
]
PHRASES_RX = [(re.compile(p, re.I if not p.startswith(r"\bnon[ -]ABS") else 0), r) for p, r in PHRASES]

# side codes printed as suffixes (TVS Girling): -flh, Frh ...
SIDE_CODES = [(r"[-\s]*\b(flh)\b\)?", ", Front Left"), (r"[-\s]*\b(frh)\b\)?", ", Front Right"),
              (r"[-\s]*\b(rlh)\b\)?", ", Rear Left"), (r"[-\s]*\b(rrh)\b\)?", ", Rear Right")]

# One-off titles no rule can express (old title -> new title). Keep them literal: this is data repair, not logic.
TITLE_FIX = {
    "Lumax -10W Indictr Blb Univ Bulb": "Lumax Indicator Bulb, 10W",
    "Lumax -21/5W Tail Lght Blb Univ Bulb": "Lumax Tail Light Bulb, 21/5W",
    "Lumax -3.4W-T-10 Parking Lght Blb Wdg Bulb": "Lumax Parking Light Wedge Bulb, 3.4W",
    "Lumax -3.4W-T-10 Parkng Lght Blb Bulb": "Lumax Parking Light Bulb, 3.4W",
    "Lumax -5W-T-10 Meter, Parkng Lght Bulb": "Lumax Meter and Parking Light Bulb, 5W",
    "Lumax Ffl Zest/bolt With Bulb": "Lumax Fog Lamp with Bulb",
    "Lumax H L Assembly With Motor & Bulbs": "Lumax Headlight Assembly with Motor and Bulbs",
    "Lumax H Lassy With Motor & Bulbs": "Lumax Headlight Assembly with Motor and Bulbs",
    "Lumax Lamp (Or Lgt LED jer2avwio Pa)": "Lumax LED Lamp",
    "Lumax Lamp (Pa System With MP3)": "Lumax PA System with MP3",
    "Lumax Lamp (Bar Light 13',10-30V,7-FN,RD/BL)": "Lumax Bar Light",
    "Lumax Lamp (Danger Lamp Assembly)": "Lumax Danger Lamp Assembly",
    "Lumax Lamp (Lens Revolving Magnetic)": "Lumax Revolving Magnetic Lamp Lens",
    "Lumax Lamp (Licence Lamp Assembly M/facelift)": "Lumax Licence Lamp Assembly",
    "Lumax Lamp (Rev Light 12V Amber)": "Lumax Reverse Light, Amber",
    "Lumax Lamp (Rev Light 12V Purple)": "Lumax Reverse Light, Purple",
    "Lumax Lamp (Rev Light 12V Red)": "Lumax Reverse Light, Red",
    "Lumax Lamp (Rev Light LED Mag 10-30V)": "Lumax Reverse Light, LED Magnetic",
    "Lumax Lamp (Rev Light Magnetic Type Amber)": "Lumax Reverse Light, Magnetic, Amber",
    "Lumax Lamp (Rev Light Magnetic Type Blue)": "Lumax Reverse Light, Magnetic, Blue",
    "Lumax Lamp (Rev Light Magnetic Type)": "Lumax Reverse Light, Magnetic",
    "Lumax Lamp (Rev. Light Magnetic Type)": "Lumax Reverse Light, Magnetic",
    "Lumax Lamp (Rev Light Magneticred), Right": "Lumax Reverse Light, Magnetic, Red",
    "Lumax Lamp (Lens Reverse Lamp Turbo Sierra), Right": "Lumax Reverse Lamp Lens, Right",
    "Lumax Lamp (“br Et Brat E 12vWio Pa)": "Lumax Lamp",
    "Lumax Lamp (B/l Sera Turbo), Right": "Lumax Lamp, Right",
    "Lumax Tail Light (Tail Light Lamp Unit Grnd [10), Right": "Lumax Tail Light, Right",
    "Lumax Tail Light (149-BLA-Rear-PJ), Right": "Lumax Tail Light, Right",
    "Lumax Lamp Lens (Lens Front Combination Maruti)": "Lumax Front Combination Lamp Lens",
    "Lumax Lamp, without motor (Ha Unit 1107-2), Right": "Lumax Lamp, without motor, Right",
    "Uno Minda Fog Light-chrome-clear-blro T3": "Uno Minda Fog Light, Chrome, Clear",
    "Uno Minda Fog Light-black-yellow": "Uno Minda Fog Light, Black, Yellow",
    "Uno Minda Fog Light-chrome-yellow": "Uno Minda Fog Light, Chrome, Yellow",
    "Uno Minda Fog Light-chrome-blue Bulb": "Uno Minda Fog Light, Chrome, Blue Bulb",
    "Uno Minda Fog Light-black Rim-blue Bulb": "Uno Minda Fog Light, Black Rim, Blue Bulb",
    "Uno Minda Fog Light Black-with Bulb": "Uno Minda Fog Light, Black, with Bulb",
    "Uno Minda Fog Light With Brckt -scrp": "Uno Minda Fog Light with Bracket",
    "Uno Minda Head Light-mfr": "Uno Minda Head Light",
    "Uno Minda Halogen Bulbfor Hyundai Creta": "Uno Minda Halogen Bulb",
    "Uno Minda T-20 12V 21W Indicator Light Bulbamber Color": "Uno Minda Indicator Light Bulb, 21W, Amber",
    "Uno Minda Black Current Disc Horn Set, 90 Dia, 12V - Black": "Uno Minda Disc Horn Set, 90 mm, Black",
    "Uno Minda Trumpet Horn Set, 90 Dia, 12V - Chrome": "Uno Minda Trumpet Horn Set, 90 mm, Chrome",
    "Uno Minda Jazz Trumpet Horn Set, 90 Dia, 12V": "Uno Minda Trumpet Horn Set, 90 mm",
    "Uno Minda K95 High Tone Single Disc Horn, 95 Dia, 12V": "Uno Minda High Tone Disc Horn, 95 mm",
    "Uno Minda T-15 12V 5W-Amber Color Stop Light And Indicator Light Bulb": "Uno Minda T-15 Stop and Indicator Light Bulb, 5W, Amber",
    "Uno Minda Psx 12V 24W": "Uno Minda PSX Bulb, 24W",
    "Uno Minda H3 12V 100W": "Uno Minda H3 Bulb, 100W",
    "Uno Minda H4 P43 12V 100/90W": "Uno Minda H4 Bulb, 100/90W",
    "Uno Minda H4 P43 12V 100/90W+60%": "Uno Minda H4 Bulb, 100/90W, +60% Brighter",
    "Uno Minda H4 P43 12V 130/100 Cool Blue": "Uno Minda H4 Bulb, 130/100W, Cool Blue",
    "Uno Minda H4 P43 12V 130/100 Gold": "Uno Minda H4 Bulb, 130/100W, Gold",
    "Uno Minda H4 P43 12V 60/55W": "Uno Minda H4 Bulb, 60/55W",
    "Uno Minda Micro Fibre Cleaning Cloth - Multipurpose, 680 Gsm (60 X 40 Cm)": "Uno Minda Microfibre Cleaning Cloth, 680 gsm, 60 x 40 cm",
    "Uno Minda Micro Fibre Cleaning Cloth - Multipurpose, 680 Gsm (60 X 60 Cm)": "Uno Minda Microfibre Cleaning Cloth, 680 gsm, 60 x 60 cm",
    "Uno Minda Micro Fibre Cleaning Cloth - Multipurpose": "Uno Minda Microfibre Cleaning Cloth",
    "Uno Minda Micro Fibre Cleaning Cloth - Multipurpose, Set Of 3": "Uno Minda Microfibre Cleaning Cloth, Set of 3",
    "Uno Minda Shatterproof Glass Rear View Mirror (black)- Side, Right": "Uno Minda Shatterproof Glass Side Mirror, Black, Right",
    "Blaupunkt – 10.1": "Blaupunkt Key Largo 980, 10.1 inch",
    "Blaupunkt – 9 SV": "Blaupunkt Key Largo 970, 9 inch",
    "Blaupunkt – Solar Powered": "Blaupunkt Tyre Pressure Monitoring System, Solar Powered",
    "Blaupunkt Dash USB": "Blaupunkt Tyre Pressure Monitoring System, In-Dash USB",
    "Blaupunkt Um – 110": "Blaupunkt UM 110",
    "Blaupunkt BP 4GA OFC RED IN – 15 Meters": "Blaupunkt 4 Gauge OFC Cable, Red, 15 m",
    "Blaupunkt BP 4GA OFC BLK IN 15 Meters": "Blaupunkt 4 Gauge OFC Cable, Black, 15 m",
    "Blaupunkt 100 Watts Fast Charging Cable BP C2C Data Cable": "Blaupunkt 100 W Fast Charging Data Cable",
    "Blaupunkt FAST CAR Charger BP CC 263 PD – Dual": "Blaupunkt Fast Car Charger, Dual",
    "Blaupunkt Quick Car Charger BP CC 508 Q1": "Blaupunkt Quick Car Charger",
    "Blaupunkt Quick Car Charger BP CC 508 Q2": "Blaupunkt Quick Car Charger",
    "Blaupunkt Ft. Lauderdale 900 – 22.73cm – 9": "Blaupunkt Fort Lauderdale 900, 9 inch",
    "Blaupunkt Ft. Lauderdale 900 – 25.55cm – 10.1": "Blaupunkt Fort Lauderdale 900, 10.1 inch",
    "Blaupunkt Series 900 22.73cm-9inches": "Blaupunkt Series 900, 9 inch",
    "Blaupunkt Series 900 25.55cm-10.1inches": "Blaupunkt Series 900, 10.1 inch",
    "Blaupunkt Jamaica 990 (OE FIT-THAR) – 26.1cm – 10.33inches": "Blaupunkt Jamaica 990, 10.33 inch",
    "Blaupunkt Jamaica 990 – 10.33": "Blaupunkt Jamaica 990, 10.33 inch",
    "Blaupunkt San Marcos 370 – 10.1inch": "Blaupunkt San Marcos 370, 10.1 inch",
    "Blaupunkt Tyre Inflator Tif Da 12V": "Blaupunkt Tyre Inflator, 12 V",
    "Blaupunkt Tyre Inflator TIF 21DA 12V": "Blaupunkt Tyre Inflator, 12 V",
    "Blaupunkt Dashcam DC 4050 Wifi": "Blaupunkt Dashcam, WiFi",
    "Blaupunkt Vacuum Cleaner VC 2008 BLK": "Blaupunkt Car Vacuum Cleaner",
    "Blaupunkt BP RCA – 1 Meter": "Blaupunkt RCA Cable, OFC, 1 m",
    "Blaupunkt BP RCA – 3 Meters": "Blaupunkt RCA Cable, OFC, 3 m",
    "Blaupunkt BP RCA – 5 Meters": "Blaupunkt RCA Cable, OFC, 5 m",
    "Blaupunkt BP LC RCA Y F Connector": "Blaupunkt RCA Y Connector, 1 Female to 2 Male",
    "Blaupunkt BP LC RCA Y M Connector": "Blaupunkt RCA Y Connector, 1 Male to 2 Female, OFC",
    "Blaupunkt BP FH-01 Holder Switch": "Blaupunkt Fuse Holder",
    "Blaupunkt BP-FS4-2 Fused Splitter": "Blaupunkt Fused Splitter",
    "Blaupunkt BP-HI-LO-2": "Blaupunkt High-Low Converter, 2 Channel",
    "Blaupunkt BP RSE AD 10.6": "Blaupunkt Rear Seat Entertainment Screen, 11.6 inch",
    "Blaupunkt BP RSE AD 10.6 – Android Touchscreen": "Blaupunkt Rear Seat Entertainment Screen, Android Touchscreen",
    "Blaupunkt Amplifier, BP 4A Wiring": "Blaupunkt Amplifier Wiring Kit",
    "Blaupunkt Amplifier, US Underseat Wiring": "Blaupunkt Underseat Amplifier Wiring Kit, OFC",
    "Blaupunkt Underseat Wiring OFC Amplifier": "Blaupunkt Underseat Amplifier Wiring Kit, OFC",
    "Blaupunkt Car Speakers, CCA": "Blaupunkt CCA Speaker Wire, 12 gauge",
    "Blaupunkt Car Speakers, IN": "Blaupunkt CCA Speaker Wire, 14 gauge",
    "Blaupunkt Car Speakers, BP 16GA 100 IN": "Blaupunkt OFC Speaker Wire, 16 gauge",
    "Blaupunkt Car Speakers, Active Subwoofer TWb 1000A": "Blaupunkt Car Speakers",
    "Blaupunkt Car Bonnet Damping sheets Bonnet DAMP 600": "Blaupunkt Bonnet Damping Sheets",
    "Blaupunkt Damping sheets DAMP 2000": "Blaupunkt Damping Sheets",
    "Blaupunkt Car Damping Sheets Damp 3.0": "Blaupunkt Car Damping Sheets",
    "Blaupunkt Car Air Purifier AP 1.1 Airpure": "Blaupunkt Car Air Purifier",
    "Blaupunkt Airpure Filter APF1": "Blaupunkt Air Purifier Filter",
    "Blaupunkt Rear View Camera BC DH03": "Blaupunkt Rear View Camera DH03",
    "Blaupunkt Rear View Camera BC DH04": "Blaupunkt Rear View Camera DH04",
    "Blaupunkt Rear View Camera BC DH2.1": "Blaupunkt Rear View Camera DH2.1",
    "Blaupunkt BC DH2.3 Ahd": "Blaupunkt Rear View Camera DH2.3 AHD",
    "Blaupunkt BC DH2.4": "Blaupunkt Rear View Camera DH2.4",
    "Blaupunkt BC DH4.3": "Blaupunkt Rear View Camera DH4.3",
    "Blaupunkt BC DH4.4 Ahd": "Blaupunkt Rear View Camera DH4.4 AHD",
    "Blaupunkt DH3.1 Ahd": "Blaupunkt Rear View Camera DH3.1 AHD",
    "Blaupunkt Dpva 2.0": "Blaupunkt DPVA 2.0",
    "Blaupunkt S92 BL Horn": "Blaupunkt Shell Horn S92",
    "Blaupunkt S95 CH Horn": "Blaupunkt Chrome Horn S95",
    "Blaupunkt GTB 8200 a": "Blaupunkt GTB 8200 A",
    "Blaupunkt TXT 10 a": "Blaupunkt TXT 10 A",
    "Blaupunkt Tha 485": "Blaupunkt THA 485",
    "Blaupunkt Icx 542": "Blaupunkt ICX 542",
    "Blaupunkt Va 1004": "Blaupunkt VA 1004",
    "Blaupunkt Tx 652": "Blaupunkt TX 652",
    "Blaupunkt Tx 65c": "Blaupunkt TX 65C",
    "Blaupunkt XLf 10A": "Blaupunkt XLF 10A",
    "Blaupunkt ODx 693 DE": "Blaupunkt ODX 693 DE",
    "Blaupunkt BGx 66.2": "Blaupunkt BGX 66.2",
    "TVS Girling Pcmc Dia 15.87 Fs": "TVS Girling Brake Cylinder, 15.87 mm",
    "TVS Girling Wc Assembly (DIA19.05)": "TVS Girling Wheel Cylinder Assembly, 19.05 mm",
    "TVS Girling Gp Valve": "TVS Girling Valve",
    "TVS Girling Combo Kit (2 Nos Rotor + Kit Pad)": "TVS Girling Combo Kit (2 Brake Discs + Brake Pads)",
    "TVS Girling Hose Assembly-clutch (crew Cabin)": "TVS Girling Clutch Hose Assembly (Crew Cabin)",
    "TVS Girling Kit Lining Set - 1 -o/s": "TVS Girling Brake Lining Set",
    "TVS Girling Kit Lining Set, Std": "TVS Girling Brake Lining Set, Standard",
    "TVS Girling Spring-abutment End": "TVS Girling Spring Abutment End",
    "TVS Girling Spring-wheel Cylinder End": "TVS Girling Wheel Cylinder End Spring",
    "TVS Girling Boot-sliding Pin": "TVS Girling Sliding Pin Boot",
    "TVS Girling Valve (lspv) - From July 2014": "TVS Girling Load Sensing Proportioning Valve (from July 2014)",
    "TVS Girling Valve (lspv) - Prior June 2014": "TVS Girling Load Sensing Proportioning Valve (before June 2014)",
    "TVS Girling Valve (lspv), Pickup": "TVS Girling Load Sensing Proportioning Valve, Pickup",
    "TVS Girling Valve (lspv)": "TVS Girling Load Sensing Proportioning Valve",
    "ZIP Refgn. Desiccant Pouch 175 MM Accent, Xcent, Etios and Wagon-R": "ZIP Desiccant Pouch, 175 mm",
    "ZIP Refgn. Desiccant Pouch 200 MM": "ZIP Desiccant Pouch, 200 mm",
    "ZIP Refgn. Desiccant Pouch 220 MM": "ZIP Desiccant Pouch, 220 mm",
    "ZIP Refgn. Desiccant Pouch 250 MM": "ZIP Desiccant Pouch, 250 mm",
    "ZIP Tray Oil Filter, Oil Filter Tray Set of 9.": "ZIP Oil Filter Tray, Set of 9",
    "ZIP Oil Cooler CAP": "ZIP Oil Cooler Cap",
    "Valeo Clutch Part": "Valeo Clutch Master Cylinder",
    "Valeo Switch": "Valeo Relay",
    "Valeo Clutch concentric slave cylinder (CSC)": "Valeo Clutch Concentric Slave Cylinder",
    "Valeo Clutch release cylinder": "Valeo Clutch Release Cylinder",
    "Valeo Left Headlight, Skoda Slavia High": "Valeo Left Headlight, High",
    "Valeo Right Headlight, Skoda Slavia High": "Valeo Right Headlight, High",
    "Valeo Left Headlight, Volkswagen Taigun Base": "Valeo Left Headlight, Base",
    "Valeo Right Headlight, Volkswagen Taigun Base": "Valeo Right Headlight, Base",
    "Valeo Left Headlight, Volkswagen Taigun High": "Valeo Left Headlight, High",
    "Valeo Right Headlight, Volkswagen Taigun High": "Valeo Right Headlight, High",
    "Valeo Left Headlight, Volkswagen Virtus High": "Valeo Left Headlight, High",
    "Valeo Right Headlight, Volkswagen Virtus High": "Valeo Right Headlight, High",
    "Castrol GTX 15W-40 Engine Oil for Tata": "Castrol GTX 15W-40 Engine Oil",
    "Servo Maruti 20W-40 Engine Oil": "Servo 20W-40 Engine Oil",
    "Bardahl DEF-SHOT™": "Bardahl DEF Shot",
    "Liqui Moly -Cleaner Extreme": "Liqui Moly Cleaner Extreme",
    "Liqui Moly Cera Tec": "Liqui Moly Cera Tec",
    "Liqui Moly Catalytic-System Clean": "Liqui Moly Catalytic System Cleaner",
    "Liqui Moly Gear-Oil Leak Stop": "Liqui Moly Gear Oil Leak Stop",
    "Liqui Moly Anti-Bacterial Diesel-Additive": "Liqui Moly Anti-Bacterial Diesel Additive",
    "Liqui Moly Klima Refresh": "Liqui Moly AC Refresh",
    "Liqui Moly Diesel Flow Fit": "Liqui Moly Diesel Flow Fit",
    "Bardahl Gas": "Bardahl Gas Additive",
    "Bardahl Platinum": "Bardahl Platinum Additive",
    "Bardahl Full Metal": "Bardahl Full Metal Additive",
    "Bardahl No Smoke": "Bardahl No Smoke Additive",
    "Bardahl Special Duty": "Bardahl Special Duty Additive",
    "Delphi Engine Oil": "Delphi Engine Oil",
    "Auto Koi Rack End + 2 Sbj, Set Of 6 Suspension Kit": "Auto Koi Suspension Kit, Rack End and 2 Ball Joints, Set of 6",
    "Auto Koi 2 Lower Ball Joint + 2 Upper Ball Joint Set Of 4 Suspension Kit": "Auto Koi Suspension Kit, 2 Lower and 2 Upper Ball Joints, Set of 4",
    "Auto Koi Tie Rod End Kit, Set Of 4 Nos.": "Auto Koi Tie Rod End Kit, Set of 4",
    "Auto Koi Bolero / Marshalf/ W Seal D/c 76*54*11\\17": "Auto Koi Wheel Seal",
    "Auto Koi Engine Mounting Front ( \\ )": "Auto Koi Engine Mounting, Front",
    "Auto Koi Bush Lwr Link, Set Of 02 Nos.": "Auto Koi Lower Link Bush, Set of 2",
    "Auto Koi Bush Upr Link, Set Of 04 Nos.": "Auto Koi Upper Link Bush, Set of 4",
    "Auto Koi Bush Upr Link Axle (0402Ba2162N)": "Auto Koi Upper Link Bush, Axle",
    "Auto Koi Bush Upr Link Chassis (0402Ba1842N)": "Auto Koi Upper Link Bush, Chassis",
    "Auto Koi Bush Shock Ab. Dbl. Strt": "Auto Koi Shock Absorber Bush, Double Strut",
    "Auto Koi Steering Rbs Manual Assembly": "Auto Koi Manual Steering Assembly",
    "Auto Koi Santro Bkt Gear Shifter Mtg. Assembly": "Auto Koi Gear Shifter Mounting Assembly",
    "Auto Koi Kushaq/slavia/virtus /taigun Tca Assembly": "Auto Koi Track Control Arm Assembly",
    "Auto Koi Front Strut Mount With Ret. Ace Super / Venture": "Auto Koi Front Strut Mount with Retainer",
    "Auto Koi Front - PU": "Auto Koi Front Suspension Part, PU",
    "Exide Eezy Iss Car Battery": "Exide Eezy ISS Car Battery",
    "Exide Mileage Iss Car Battery": "Exide Mileage ISS Car Battery",
}
# Auto Koi rows that are only a make ("Auto Koi Honda Motors"): the source printed the car and no part name.
MAKE_ONLY = re.compile(r"^Auto Koi (?:(?:Honda|Hyundai|Skoda|Nissan|General|Fiat|Ford|Toyota|Tata|Renault|Volkswagen|Maruti Suzuki|"
                       r"Maruti|Mahindra|Chevrolet|Jeep Compass|Jeep)(?: Motors)?\s*)+$", re.I)


def _lamp_noun(raw: str) -> str:
    """Lumax rows titled just "Lamp": read the kind of lamp from the source's own text (cars never matter here)."""
    r = raw.upper()
    for rx, noun in [(r"\bH/?\s?L\b|H/?L(?=ASSY)|HIL|\bHA UNIT|HEAD ?L|\bHLA\b", "Headlight"), (r"FOG", "Fog Lamp"), (r"REVERSE|\bREV\b", "Reverse Lamp"),
                     (r"CLEARANCE", "Clearance Lamp"), (r"SIDE IND|INDCT|BLINKER", "Side Indicator"), (r"PARK", "Parking Lamp"),
                     (r"LICEN[CS]E|NUMBER PLATE", "Licence Lamp"), (r"\bT/?L\b|TAIL|\bR/?C\b|REAR COMB", "Tail Light"),
                     (r"\bB/?L\b|\bBAL\b|BACK", "Back Lamp")]:
        if re.search(rx, r):
            return noun
    return "Lamp"


def _fit_names(fits: list, cars) -> list[str]:
    """Names and aliases of the cars a product fits, longest first, for removing a car list from a title."""
    names: set[str] = set()
    for f in fits:
        mo = cars.get(f.make, f.model) if f.model else None
        if mo:
            names.update(n for n in mo.aliases if len(n) >= 3)
        names.add(f.make)
        names.update(cars.makes.get(f.make, {}).get("aliases") or [])
        if f.model:
            names.add(f.model)
    names -= {"Spark", "Pro", "Go", "Classic", "Edge", "Active", "Super", "Max", "Star", "Eco", "Ace", "Life", "Rapid", "Gas", "Plus"}
    return sorted((n for n in names if len(n) >= 3), key=len, reverse=True)


_CAR_WORDS: set | None = None


def _all_car_words(cars) -> set:
    """Every alphabetic car model word/alias of the master list that is not also an everyday part word."""
    global _CAR_WORDS
    if _CAR_WORDS is None:
        words = set()
        for mo in cars.models:
            for n in mo.aliases:
                if re.fullmatch(r"[A-Za-z]{4,}", n):
                    words.add(n.lower())
        for mk, d in cars.makes.items():
            for n in [mk, *(d.get("aliases") or [])]:
                for w in re.findall(r"[A-Za-z]{3,}", n):
                    words.add(w.lower())
        words -= {"type", "front", "rear", "left", "right", "pair", "kit", "set", "bush", "arm", "link", "mount", "strut", "rack", "end",
                  "ball", "joint", "steering", "spark", "pro", "classic", "edge", "active", "super", "star", "life", "rapid", "plus", "gear",
                  "lower", "upper", "outer", "inner", "track", "control", "shaft", "boot", "cover", "column", "bearing", "spring", "axle",
                  "suspension", "stabiliser", "stabilizer", "engine", "transmission", "assembly", "diesel", "petrol", "cross", "centre",
                  "center", "power", "city", "magic", "carry", "bolt", "venue", "punch", "fusion", "ghost", "sail", "enjoy", "pulse", "compass",
                  "major", "estate", "cooper", "uno", "seal", "vista", "eco", "aura", "beat", "classic", "turbo", "sport", "base", "high"}
        _CAR_WORDS = words
    return _CAR_WORDS


def _drop_cars(t: str, brand: str, fits: list, cars) -> str:
    if not fits:
        return t
    head = brand
    body = t[len(head):] if t.startswith(head) else t
    for n in _fit_names(fits, cars):
        body = re.sub(rf"(?<![\w]){re.escape(n)}(?![\w])", " ", body, flags=re.I)
    body = re.sub(r"\b(Motors|Motor Company)\b", " ", body, flags=re.I)
    return head + " " + body if t.startswith(head) else body


def _drop_codes(t: str, codes: list[str]) -> str:
    for c in sorted({c.strip() for c in codes if c and len(c.strip()) >= 3}, key=len, reverse=True):
        t = re.sub(r"(?<![\w-])" + re.escape(c) + r"(?![\w-])", " ", t, flags=re.I)
        compact = re.sub(r"[\s/-]", "", c)
        if len(compact) >= 4:
            t = re.sub(r"(?<![\w-])" + r"[\s/-]?".join(map(re.escape, compact)) + r"(?![\w-])", " ", t, flags=re.I)
    return t


def _final(t: str) -> str:
    t = t.replace("\\", " ").replace("“", "").replace("”", "").replace("™", "")
    t = re.sub(r"(?<=[A-Za-z])\(", " (", t)
    t = re.sub(r"\bH/b\b", "Handbrake", t)
    t = re.sub(r"\bSuper Carry\b( CNG)?", "", t) if t.startswith("ZIP") else t
    t = re.sub(r",\s*T-\d\b", "", t) if t.startswith("ZIP") else t
    t = re.sub(r"\(\s+", "(", t)
    t = re.sub(r"\s+\)", ")", t)
    t = re.sub(r"(?<=\d)Mm\b", " mm", t)
    t = re.sub(r"\(\s*\)", " ", t)
    t = re.sub(r"\)\s*-\s*", "), ", t)
    t = re.sub(r"(?<=[A-Za-z])-\s*(?=\()", " ", t)
    t = re.sub(r"\s+[-–—]\s+", ", ", t)
    t = re.sub(r"\s+,", ",", t)
    t = re.sub(r"\s+-(?=[A-Za-z0-9])", ", ", t)
    t = re.sub(r"(?<=[a-z])-(?=(?:pair|set|front|rear|clutch|chassis|upper|lower|rack|left|right|diesel|petrol|with)\b)", ", ", t)
    t = re.sub(r"\bType-(?=\d)", "Type ", t)
    t = re.sub(r"(?<=\d)-(?=\d{4}\b)", ", ", t) if re.search(r"[A-Za-z], ?\d{4}-\d{4}", t) is None and re.search(r"[a-z]-\d{4}$", t) else t
    t = re.sub(r"\s+-\s*,", ",", t)
    t = re.sub(r"\s+,", ",", t)
    t = re.sub(r"\bEuropa / FC4\b", "Europa FC4", t)
    t = re.sub(r"\bPad Ist O/s\b|\bO/s\b", "Pad", t) if "Coil Spring Pad" in t else t
    t = re.sub(r"\bCoil Spring Pad Pad\b", "Coil Spring Pad", t)
    t = re.sub(r"\bCity Type\b", "Type", t) if t.startswith("Auto Koi City") else t
    t = re.sub(r"^(Auto Koi) City\b", r"\1", t)
    t = re.sub(r"(?<=[A-Za-z])-\s+", ", ", t)
    t = re.sub(r"\s*,(\s*,)+", ",", t)
    t = re.sub(r"\s+,", ",", t)
    t = re.sub(r",(?=\S)", ", ", t)
    t = re.sub(r"\(\s*,\s*", "(", t)
    t = re.sub(r"\s{2,}", " ", t).strip()
    t = re.sub(r"\s*/\s*(?=[,)]|$)", "", t)
    t = re.sub(r"[\s,;:/+&(\-–|.]+$", "", t)
    t = re.sub(r"\b(for|with|and|of|in|the|to|from|without)$", "", t, flags=re.I).strip(" ,")
    t = re.sub(r"(?<=[a-z])\.(?=\s|$)", "", t) if t.endswith(".") else t
    if t.count("(") > t.count(")"):
        t = t[: t.rfind("(")].rstrip(" ,")
    if t.count(")") > t.count("("):
        t = t.replace(")", "", t.count(")") - t.count("("))
    # lower-case joining words in the middle, capital first letter after a comma or bracket
    t = re.sub(r"\b(With|Without|And|Of|For)\b(?!$)", lambda m: m.group(1).lower(), t)
    t = re.sub(r"(?<=, )(pair|set|front|rear|left|right|diesel|petrol|black|white|silver|grey|blue|red|amber|chrome|activated carbon|upper|lower|clutch|chassis|rack)\b",
               lambda m: m.group(1).title(), t)
    t = re.sub(r"\b(black|white|silver|grey|blue|red|amber|yellow)$", lambda m: ", " + m.group(1).title() if not t.endswith(", " + m.group(1)) and "," not in t[-12:] else m.group(1).title(), t)
    t = re.sub(r"\bhi-per\b", "Hi-Per", t)
    t = t.replace(" Lamps with metal bases Bulb", " Metal Base Bulb").replace("Tire ", "Tyre ")
    t = re.sub(r",\s*base$", "", t)
    t = re.sub(r"\bModel Model\b", "Model", t)
    return re.sub(r"\s{2,}", " ", t).strip()


def clean_title(title: str, p: dict, sub: str, fits: list, cars, variant_pns: list[str], specs: dict) -> str | None:
    """New customer title, or None when the row should leave the catalogue (no usable product name)."""
    brand = p["brand"]
    if title in TITLE_FIX:
        return _final(TITLE_FIX[title])
    if MAKE_ONLY.match(title):
        return None
    m = re.match(r"Auto Koi (\d+) Lower Ball Joint \+ (\d+) Upper Ball Joint,? Set Of (\d+) Suspension Kit( With Nut)?$", title)
    if m:
        return f"Auto Koi Suspension Kit, {m.group(1)} Lower and {m.group(2)} Upper Ball Joints" + (", with Nut" if m.group(4) else f", Set of {m.group(3)}")
    m = re.match(r"Auto Koi Rack End \+ (\d+) Sbj,? Set Of (\d+) Suspension Kit( With Nut)?$", title)
    if m:
        return f"Auto Koi Suspension Kit, Rack End and {m.group(1)} Ball Joints, Set of {m.group(2)}" + (", with Nut" if m.group(3) else "")
    t = title
    # own part numbers and shop codes
    codes = [p.get("part_number"), *(p.get("alt_part_numbers") or []), *variant_pns]
    if sub not in ("Car Batteries",):
        t = _drop_codes(t, [c for c in codes if c])
    # spark plug type codes (Bosch/NGK/Champion): the plug code is a part code, kept as the "plug_type" spec
    if sub == "Spark Plugs":
        m = re.search(r"(?<=Spark Plug)\s+([A-Z0-9][A-Za-z0-9 -]*)$", t)
        if m:
            specs.setdefault("plug_type", m.group(1).strip())
            t = t[: m.start()]
    # brake shoe codes (Bosch SH676 ...)
    t = re.sub(r"^(Bosch) SH\d{3}\b", r"\1", t)
    t = re.sub(r"(?<=Brake Shoes), SH\d{3}\b", "", t)
    # Blaupunkt battery-like model codes, 5D etc stay; Amaron battery model codes (BL0040LMF) are part numbers
    if sub == "Car Batteries":
        t = re.sub(r"\b(?:BL|PR|FL|GO|PZ)\d{3,}[A-Z]*\b", "", t)
    # code-looking brackets: "(0402Ba2162N)"
    t = re.sub(r"\(\s*(?=[A-Za-z0-9-]*\d)(?=[A-Za-z0-9-]*[A-Za-z])[A-Za-z0-9-]{7,}\s*\)", " ", t)
    # side codes
    for rx, rep in SIDE_CODES:
        t = re.sub(rx, rep, t, flags=re.I)
    # backslashes and odd symbols
    t = re.sub(r"\(\s*\\\s*\)", " ", t)
    t = re.sub(r"\s*\\\s*", "/", t) if re.search(r"\w\s*\\\s*\w", t) else t.replace("\\", " ")
    # car lists
    t = re.sub(r"\s+for\s+(Tata|Maruti|Hyundai|Honda|Mahindra|Toyota|Ford)\b.*$", "", t)
    t = re.sub(r"\s{2,}", " ", _drop_cars(t, brand, fits, cars)).strip()
    if brand == "Auto Koi":
        cw = _all_car_words(cars)
        t = re.sub(r"\b\d+(?:\.\d+)?\s*Tonne?\b|\b\d{3,4}\s?cc\b", " ", t, flags=re.I)
        t = re.sub(r"\bPumo\b", "Pump", t)
        t = re.sub(r"\b\d{1,2}-(?=[A-Z])", "", t)
        t = re.sub(r"\s&(?=,|\s*$)", "", t)
        t = brand + " " + re.sub(r"(?<![\w])([A-Za-z]{3,})(?![\w])", lambda m: " " if m.group(1).lower() in cw or m.group(1).lower() in ("vw", "van", "mg", "maximo", "kamani", "iris", "zip", "punch") else m.group(1), t[len(brand):])
        t = re.sub(r"^(Auto Koi)\s+\d+(?:\.\d+)?\s+(?=[A-Za-z])", r"\1 ", t)
        t = re.sub(r"[,\s-]*\(?\s*\b(?:19|20)?\d{2}\s*-\s*(?:19|20)\d{2}\b\s*\)?", " ", t)
        t = re.sub(r"[,\s-]*\(?\s*\b(?:19|20)\d{2}(?:\s*-\s*\d{2})?\b\s*\)?", " ", t)
        t = re.sub(r"\bCar$", "", t.strip())
    if brand == "Lumax" and sub not in ("Bulbs", "LED Bulbs"):
        t = re.sub(r"\s*\([^()]*\)", "", t)
    if brand == "Lumax" and re.match(r"Lumax Lamp\b(?! Lens)", t):
        t = re.sub(r"^Lumax Lamp\b", "Lumax " + _lamp_noun((p.get("name_raw") or [""])[0]), t)
    if brand == "Uno Minda" and sub == "Wiper Blades":
        m = re.search(r"\b(\d{2})\s*(?:\"|Inch\b)", t, re.I)
        if m:
            t = f"Uno Minda Metal Car Wiper Blade, {m.group(1)} inch"
    if brand == "Uno Minda" and sub in ("Bulbs", "LED Bulbs"):
        t = re.sub(r"\b12V\s*", "", t)
    t = re.sub(r"(?<=[a-z])-(?=P\d{2}\b)", ", ", t)
    t = re.sub(r"\bH1(?=\d{4}K)", "H1 ", t)

    # leftovers of "A/B/C" car lists in Auto Koi / ZIP names once the known cars are gone
    if brand in ("Auto Koi", "ZIP"):
        t = re.sub(r"\s*/\s*[A-Za-z][A-Za-z0-9-]{2,}(?=\W|$)", " ", t)
        t = re.sub(r"(?:\s*/)+(?=\s|$|,|\))", " ", t)
        t = re.sub(r"(?<=\s)(?:/\s*)+", "", t)
    # TVS Girling brake-type remarks that mean nothing to a customer
    if brand == "TVS Girling":
        body = t[len(brand):]
        body = re.sub(r"[-\s]*\(?\s*(?:non[ -]?)?(?:tvs|girling|bi)\s+(?:type\s+)?(?:brake|caliper|type)\s*\)?", " ", body, flags=re.I)
        body = re.sub(r"[,\s]*\b(Tcic|Dicor)\b", "", body, flags=re.I)
        t = brand + body
    for rx, rep in PHRASES_RX:
        t = rx.sub(rep, t)
    for rx, rep in WORDS_RX:
        t = rx.sub(rep, t)
    t = _final(t)
    if sub == "Car Batteries" and t == f"{brand} Battery":
        t = f"{brand} Car Battery"
    tail = title_tail_spec(p, sub, specs)
    if t and tail:
        t = f"{t}, {tail}"
    return t or None


def title_tail_spec(p: dict, sub: str, specs: dict) -> str | None:
    """Belts: the one key spec a buyer can tell them apart by (ribs and effective length)."""
    if p["brand"] == "Optibelt" and sub == "Fan & Drive Belts" and specs.get("ribs") and specs.get("length"):
        return f"{specs['ribs']} ribs, {specs['length']}"
    return None
