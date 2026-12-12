"""
Nutriqo v5.0 data pipeline.

Reads the two supplied Excel workbooks, cleans them, and writes
frontend/data/products.json, which both the website and the Python backend use.

    python pipeline/build_dataset.py

Rules applied (see the README for the reasoning):
  * non-food rows are dropped
  * explicitly alcoholic / alcohol-flavoured / alcohol-containing items are dropped
  * rows with a missing, zero or unparseable price are dropped
  * duplicates within the same shop + branch + stall (same name and price) are dropped
  * nutrition values are never invented; rows whose values are per-100 g with an
    unknown pack size stay in the catalogue but are excluded from optimization
"""
from __future__ import annotations

import collections
import difflib
import json
import re
import sys
from datetime import date
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).resolve().parent))
import quality  # noqa: E402

ROOT = Path(__file__).resolve().parents[1] / "data"  # the source workbooks
V4 = Path(__file__).resolve().parents[1]
MACROS_XLSX = ROOT / "nutrition_macros.xlsx"
FAMILYMART_XLSX = ROOT / "familymart_catalogue.xlsx"
OUT = V4 / "frontend" / "data" / "products.json"
TRANSLATIONS = V4 / "pipeline" / "translations"
UNTRANSLATED = V4 / "pipeline" / "untranslated.txt"
AUDIT = V4 / "pipeline" / "data_audit.csv"

# --------------------------------------------------------------------------- rules
ALCOHOL = re.compile(
    r"酒酿|酒糟|啤酒|葡萄酒|红酒|白酒|米酒|黄酒|料酒|清酒|梅酒|果酒|烧酒|鸡尾酒|威士忌|伏特加|朗姆|白兰地|"
    r"香槟|利口酒|味淋|醪糟|\bbeer\b|\bwine\b|whisk(e)?y|vodka|\brum\b|brandy|cocktail|mojito|莫吉托",
    re.I,
)
# names that contain an alcohol character but are not alcoholic (checked by hand)
ALCOHOL_FALSE_POSITIVE = re.compile(r"酒鬼花生|广州酒家|利口味")

# Fanfou halls that are campus canteens (the ¥1 takeaway fee and free rice apply).
# Chains, cafés, the bookstore and the Japanese restaurant are not canteens.
CANTEEN_HALLS = {"海月廷", "悠然居", "逸帆风顺", "尚荷轩", "望湖楼", "东西南北风", "香波餐厅"}

LAWSON_BRANCH = "罗森 港中文店"
FAMILYMART_BRANCH = "中粮祥云一店"
TMALL_BRANCH = "天猫校园"

# auto food-type classifier -------------------------------------------------------
FOOD_TYPES = ["pantry", "meal", "staple", "dish", "bakery", "snack", "dessert", "dairy", "coffee_tea", "drink", "fruit"]
R = lambda s: re.compile(s, re.I)
RULES = [
    ("meal", R(r"套餐|定食|便当|盒饭|拼盘饭|双拼|三拼|汉堡套|超值餐|组合")),
    ("coffee_tea", R(r"咖啡|拿铁|美式|摩卡|卡布|澳白|馥芮白|dirty|奶茶|乳茶|果茶|柠檬茶|红茶|绿茶|乌龙|普洱|茉莉|鸭屎香|茶饮|奶盖|抹茶(?!.*(蛋糕|面包|麻薯$))|烤奶|鲜奶茶|茶拿铁|东方树叶|茶π|冰红茶|茶$")),
    ("dairy", R(r"酸奶|牛奶|纯奶|鲜奶|牛乳(?!茶)|乳酸菌|优酸乳|奶酪|芝士条|养乐多|发酵乳|豆奶|植物奶|燕麦奶|奶昔|乳饮")),
    ("drink", R(r"饮料|饮品|可乐|雪碧|芬达|汽水|苏打|气泡|矿泉水|纯净水|饮用水|天然水|电解质|运动饮|功能饮|红牛|脉动|宝矿力|果汁|橙汁|西瓜汁|椰汁|椰子水|椰椰|柠檬水|豆浆|玉米汁|酸梅|凉茶|王老吉|加多宝|冰杯|冰块|水$|ml$|毫升|^[^饭面粉]*饮$")),
    # sweets that mention a fruit flavour are not fruit
    ("snack", R(r"软糖|硬糖|糖果|果干|果脯|蜜饯|脆片|冻干|梅饼|梅片")),
    ("dessert", R(r"果冻|布丁")),
    ("fruit", R(r"水果|鲜果切|果切|苹果|香蕉|橙子|葡萄(?!干)|西瓜(?!汁)|哈密瓜|菠萝(?!包)|芒果(?!.*(饭|冰|汁|茶|班戟|布丁|蛋糕|西米))|猕猴桃|奇异果|圣女果|番茄\d|樱桃番茄|蓝莓(?!.*(蛋糕|面包|酸奶))|草莓(?!.*(蛋糕|面包|酸奶|奶|茶|巴巴))|火龙果|榴莲(?!.*(酥|蛋糕|饼))|鲜果$|果盒|果盘")),
    ("dessert", R(r"蛋糕|甜品|布丁|双皮奶|杨枝甘露|西米露|糖水|雪糕|冰淇淋|冰激凌|圣代|麦旋风|甜筒|冰棍|冰棒|雪泥|班戟|蛋挞|泡芙|慕斯|提拉米苏|麻薯|麻糬|汤圆|芋圆|仙草|龟苓膏|果冻|巴巴露亚|马卡龙|大福|铜锣烧|蛋黄酥|酥$|冰沙|绵绵冰|刨冰|炖奶|姜撞奶|鲜奶炖|桃胶|烤梨|银耳")),
    ("bakery", R(r"面包|吐司|三明治|汉堡|堡$|帕尼尼|贝果|可颂|牛角|欧包|恰巴塔|热狗|司康|蛋糕卷|菠萝包|餐包|手撕包|华夫|松饼|卷饼|墨西哥卷|披萨|比萨|pizza|饼干|曲奇")),
    ("snack", R(r"薯片|薯条|虾条|饼干|曲奇|威化|坚果|花生|瓜子|核桃|腰果|杏仁|开心果|巧克力|糖果|软糖|硬糖|口香糖|海苔|辣条|鸭脖|鸭舌|鸭锁骨|鸡爪|凤爪|鸭掌|豆干|豆腐干|魔芋|牛肉干|猪肉脯|肉干|肉脯|鱼干|鱿鱼|锅巴|米饼|爆米花|膨化|蜜饯|果干|话梅|梅子|山楂|小吃|炸鸡块|鸡米花|鸡块|鸡柳|鸡翅|烤肠|热狗肠|香肠|火腿肠|串$|串串|关东煮|丸|鱼豆腐|蟹棒|竹轮|烧烤|烤串|炸串|卤蛋|茶叶蛋|鸡蛋$|茶蛋|玉米$|红薯$|紫薯$|蒸玉米|烤红薯")),
    ("staple", R(r"饭$|饭\(|饭（|炒饭|焗饭|拌饭|盖饭|盖码饭|煲仔饭|烩饭|饭团|寿司|粥|面$|面\(|面（|拉面|拌面|汤面|炒面|捞面|凉面|刀削|面皮|粉$|粉\(|粉（|米粉|河粉|米线|粿条|肠粉|馄饨|云吞|饺|包子|馒头|花卷|烧卖|烧麦|生煎|锅贴|煎饼|手抓饼|鸡蛋饼|葱油饼|肉夹馍|馍|饼$|方便面|泡面|速食|自热|螺蛳粉|酸辣粉|意面|意大利面|通心粉|乌冬|荞麦|年糕|米饭|白饭|米$")),
    ("dish", R(r"炒|炖|焖|烧|煎|炸|烤|蒸|卤|煮|拌|焗|扒|排|鸡|鸭|鹅|猪|牛|羊|鱼|虾|蟹|贝|鱿|肉|蛋|豆腐|菜|蔬|瓜|茄|椒|笋|菇|菌|藕|土豆|薯|沙拉|汤|羹|煲")),
]
SECTION_HINTS = [
    ("coffee_tea", R(r"咖啡|茶|奶茶|饮")),
    ("drink", R(r"饮料|畅饮|饮用水|水类|纯水|乳饮|果汁")),
    ("dessert", R(r"甜品|甜点|冰淇淋|雪糕|冻品|糖水")),
    ("bakery", R(r"面包|三明治|汉堡")),
    ("snack", R(r"零食|小吃|炸烤|关东煮|烤串|卤味|佐餐")),
    ("fruit", R(r"水果|生鲜")),
    ("staple", R(r"面|饭|粉|速食|早餐|包|饺|粥|盒饭")),
    ("dairy", R(r"酸奶|牛乳|乳")),
]
DRINK_STALLS = R(r"水吧|有茶|一瓯茶|会饮咖啡|啡茶果|花果山|鹊茶")
# cooking ingredients and multi-unit cases: kept in the catalogue, never used as a meal item
PANTRY_SECTIONS = {"米面粮油", "特惠箱装"}
# add-ons (extra rice, toppings, extra meat...) can only be bought together with a main item
ADDON_SECTION = R(r"加料|小料|加菜|加肉|加量|加配菜|加饭|单点不送")
ADDON_NAME = R(r"^(加|\+|＋)|^(珍珠|波霸|椰果|芋圆|红豆|燕麦|寒天|西米|仙草|奥利奥碎|芒果粒|培根|奥尔良鸡肉|广式腊肠|火腿肠|菠萝|牛肉|煎蛋|煎鸡蛋|芝士片|肉松|鸡蛋（饼里多加一个鸡蛋）)$")
PANTRY_NAMES = R(r"白砂糖|红糖|番茄沙司|番茄酱\d|火锅底料|蜂蜜\d|整箱|箱装|\*24|×24")


def classify(name: str, section: str, stall: str) -> str:
    for ft, rx in RULES:
        if rx.search(name):
            # a "dish" keyword inside a drink stall is usually a flavour (e.g. 芋泥, 椰)
            if ft == "dish" and DRINK_STALLS.search(stall or ""):
                return "coffee_tea"
            return ft
    for ft, rx in SECTION_HINTS:
        if rx.search(section or ""):
            return ft
    if DRINK_STALLS.search(stall or ""):
        return "coffee_tea"
    return "dish" if stall else "snack"


# --------------------------------------------------------------------------- helpers
def norm_name(s: str) -> str:
    return re.sub(r"[^0-9a-z一-鿿]", "", s.lower())


CJK = re.compile(r"[一-鿿]")
FLAVOUR = re.compile(r"[香辣卤五摩抹藤泡麻甜咸酸原蒜巧莓芒橙柠桃葡椰咖啡奶茶红绿白黑草牛鸡猪鱼虾]")


def ocr_variant(a: str, b: str, ka, kb) -> bool:
    """Tmall names were OCR'd from screen recordings, so one product can appear with
    a garbled character or digit. Treat two names as the same product only when they
    differ by at most one Chinese character per side (digits/latin noise ignored) and
    their calorie estimates agree within 5%."""
    if ka is None or kb is None or max(ka, kb) == 0:
        same_kcal = ka == kb
    else:
        same_kcal = abs(ka - kb) / max(ka, kb) <= 0.05
    if not same_kcal or len(a) < 6:
        return False
    sm = difflib.SequenceMatcher(None, a, b)
    if sm.ratio() < 0.85:
        return False
    da = db = 0
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            continue
        if FLAVOUR.search(a[i1:i2] + b[j1:j2]):
            return False          # a different flavour is a different product
        da += len(CJK.findall(a[i1:i2]))
        db += len(CJK.findall(b[j1:j2]))
    return da <= 1 and db <= 1


def num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().replace("¥", "").replace("￥", "")
    if not s:
        return None
    m = re.match(r"^-?\d+(\.\d+)?$", s)
    return float(s) if m else None


def clean_text(v):
    if v is None:
        return ""
    return re.sub(r"\s+", " ", str(v)).strip()


def r1(v):
    return None if v is None else round(v, 1)


def load_translations():
    """translations/*.tsv: one 'chinese<TAB>english' per line."""
    table = {}
    for f in sorted(TRANSLATIONS.glob("*.tsv")):
        with f.open(encoding="utf-8") as fh:
            for line in fh:
                line = line.rstrip("\n")
                if not line or line.startswith("#") or "\t" not in line:
                    continue
                zh, en = line.split("\t", 1)
                table[zh.strip()] = en.strip()
    return table


SMALL = {"a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or", "the", "to", "with", "per", "vs", "via", "x"}


def title_case(s: str) -> str:
    """Title Case that keeps units (ml, g), acronyms and brand capitals intact."""
    out = []
    for i, w in enumerate(re.split(r"(\s+|-|/|\()", s)):
        if not w or w.isspace() or w in "-/(":
            out.append(w)
            continue
        if re.fullmatch(r"\d+(\.\d+)?(ml|g|kg|l|cm|mm)", w, re.I) or re.fullmatch(r"(ml|g|kg)", w, re.I):
            out.append(w.lower().replace("l", "L") if w.lower().endswith("l") and not w.lower().endswith("ml") else w.lower())
            continue
        if any(c.isupper() for c in w[1:]) or w.isupper() and len(w) > 1:
            out.append(w)  # acronyms / brand casing such as "KFC", "McDonald's", "iPhone"
            continue
        low = w.lower()
        if i > 0 and low in SMALL:
            out.append(low)
        else:
            out.append(w[:1].upper() + w[1:])
    res = "".join(out)
    return res[:1].upper() + res[1:]


# --------------------------------------------------------------------------- confidence
def conf_from_sheet(source: str, conf: str, kcal, p, f, c):
    """Return (verified, confidence, consistency_ok)."""
    src = (source or "").lower()
    verified = "printed" in src
    level = {"high": "high", "medium": "medium", "low": "low"}.get((conf or "").lower(), "low")
    if "name" in src and level == "high":
        level = "medium"                      # name-only estimates are never high
    ok = True
    if None not in (kcal, p, f, c) and kcal and kcal > 40:
        atwater = 4 * p + 4 * c + 9 * f
        if abs(atwater - kcal) / kcal > 0.20:
            ok = False
            level = {"high": "medium", "medium": "low", "low": "low"}[level]
    return verified, level, ok


def fm_confidence(status: str):
    s = (status or "").upper()
    if s.startswith("DIRECT LABELED") or s.startswith("MANUFACTURER'S LABELED"):
        return True, "high"
    if s.startswith("PRODUCT-SPECIFIC"):
        return True, "medium"
    if s.startswith("EXPECTED ZERO"):
        return False, "high"
    if "SAME-BRAND" in s or "NOMINAL ZERO" in s:
        return False, "medium"
    return False, "low"


# --------------------------------------------------------------------------- readers
def rows_of(ws):
    it = ws.iter_rows(values_only=True)
    header = [clean_text(h) for h in next(it)]
    for r in it:
        if r is None or all(v is None or str(v).strip() == "" for v in r):
            continue
        yield dict(zip(header, r))


DUP_LOG = []


def main():
    tr = load_translations()
    excluded = collections.Counter()
    excluded_examples = collections.defaultdict(list)
    products = []
    seen = set()
    need = []  # (kind, zh) strings that still need an English translation

    def drop(reason, name):
        excluded[reason] += 1
        if len(excluded_examples[reason]) < 40:
            excluded_examples[reason].append(name)

    groups = collections.defaultdict(list)   # (src, branch, stall, price) -> normalized names

    def add(rec):
        key = (rec["src"], rec["b"], rec["s"], rec["p"])
        n = norm_name(rec["zh"])
        for other, okcal in groups[key]:
            if n == other or (rec["src"] == "T" and ocr_variant(n, other, rec["kcal"], okcal)):
                drop("duplicate within the same store/stall", rec["zh"])
                DUP_LOG.append((rec["src"], rec["zh"], other, n == other))
                return
        groups[key].append((n, rec["kcal"]))
        rec["ad"] = bool(rec["src"] == "F" and (ADDON_SECTION.search(rec["sec"]) or ADDON_NAME.search(rec["zh"])
                                                 or re.match(r"\s*add-on", rec["sv"], re.I)))   # source says "add-on"
        if PANTRY_NAMES.search(rec["zh"]) or rec["sec"] in PANTRY_SECTIONS:
            rec["ft"] = "pantry"
            rec["opt"] = False
            rec["cm"] = False
            rec["ox"] = "cooking ingredient or multi-unit case, not a ready-to-eat serving"
        products.append(rec)

    wb = openpyxl.load_workbook(MACROS_XLSX, read_only=True, data_only=True)

    # ---- Tmall / Lawson share the same macro columns
    # v5.0: the Fanfou sheet is deliberately not imported (convenience stores only)
    sheets = [("Tmall campus", "T"), ("Lawson", "L")]
    for sheet, code in sheets:
        for row in rows_of(wb[sheet]):
            name = clean_text(row.get("Product"))
            if not name:
                continue
            macro_src = clean_text(row.get("Macro source"))
            if macro_src.lower() == "non-food":
                drop("non-food", name)
                continue
            if ALCOHOL.search(name) and not ALCOHOL_FALSE_POSITIVE.search(name):
                drop("alcoholic / alcohol-flavoured / alcohol-containing", name)
                continue
            price = num(row.get("Price (¥)"))
            if price is None or price <= 0 or price > 5000:
                drop("missing / zero / invalid price", name)
                continue
            if code == "F":
                branch, stall, section = clean_text(row.get("Hall")), clean_text(row.get("Stall")), clean_text(row.get("Section"))
            elif code == "T":
                branch, stall, section = TMALL_BRANCH, clean_text(row.get("Stall")), clean_text(row.get("Section"))
            else:
                branch, stall, section = LAWSON_BRANCH, LAWSON_BRANCH, clean_text(row.get("Category"))
            kcal, p, f, c = (num(row.get(k)) for k in ("kcal", "Protein (g)", "Fat (g)", "Carbs (g)"))
            na = num(row.get("Sodium (mg)"))
            verified, level, ok = conf_from_sheet(macro_src, clean_text(row.get("Confidence")), kcal, p, f, c)
            serving = clean_text(row.get("Serving"))
            if code == "L" and row.get("Printed weight"):
                serving = f"{clean_text(row.get('Printed weight'))} · {serving}" if serving else clean_text(row.get("Printed weight"))
            optimizable = None not in (kcal, p, f, c)
            ft = classify(name, section, stall)
            canteen = code == "F" and branch in CANTEEN_HALLS
            rec = {
                "src": code, "zh": name, "b": branch, "s": stall, "sec": section, "sub": "",
                "ft": ft, "p": round(price, 2), "ps": "listed",
                "sv": serving, "kcal": r1(kcal), "pro": r1(p), "fat": r1(f), "carb": r1(c),
                "fib": None, "na": r1(na), "sug": None,
                "basis": "item",
                "ns": macro_src or "unspecified",
                "ver": verified, "conf": level, "chk": ok,
                "opt": optimizable, "ox": "" if optimizable else "missing nutrition values",
                "canteen": canteen,
                "cm": canteen and ft in ("meal", "staple", "dish"),
                "note": clean_text(row.get("Note")),
            }
            add(rec)

    # ---- FamilyMart
    wbf = openpyxl.load_workbook(FAMILYMART_XLSX, read_only=True, data_only=True)
    for row in rows_of(wbf["Master Database"]):
        name = clean_text(row.get("Product name (Chinese)"))
        if not name:
            continue
        if ALCOHOL.search(name) and not ALCOHOL_FALSE_POSITIVE.search(name):
            drop("alcoholic / alcohol-flavoured / alcohol-containing", name)
            continue
        price = num(row.get("Listed price (CNY)"))
        ps = "listed"
        if price is None or price <= 0:
            price = num(row.get("External online price (CNY/unit)"))
            ps = "external"
        if price is None or price <= 0:
            drop("missing / zero / invalid price", name)
            continue
        basis_txt = clean_text(row.get("Nutrition basis (per 100g / per 100ml / per pack)"))
        per_pack = basis_txt.upper().startswith("PER LISTED PACKAGE")
        kcal, p, f, c = (num(row.get(k)) for k in ("Energy (kcal)", "Protein (g)", "Total fat (g)", "Carbohydrate (g)"))
        status = clean_text(row.get("Nutrition status"))
        verified, level = fm_confidence(status)
        has_vals = None not in (kcal, p, f, c)
        section = clean_text(row.get("Primary category"))
        sub = clean_text(row.get("Subcategory"))
        en = clean_text(row.get("English translation (working)"))
        pack = clean_text(row.get("Pack size (g/ml)"))
        unit = clean_text(row.get("Price unit"))
        rec = {
            "src": "M", "zh": name, "b": FAMILYMART_BRANCH, "s": FAMILYMART_BRANCH, "sec": section, "sub": sub,
            "ft": classify(name, sub + " " + section, ""), "p": round(price, 2), "ps": ps,
            "sv": " · ".join(x for x in [f"{pack} g/ml" if pack else "", unit and f"per {unit}"] if x),
            "kcal": r1(kcal), "pro": r1(p), "fat": r1(f), "carb": r1(c),
            "fib": r1(num(row.get("Dietary fibre (g)"))), "na": r1(num(row.get("Sodium (mg)"))),
            "sug": r1(num(row.get("Sugar (g)"))),
            "basis": "item" if per_pack else ("100ml" if "100 ML" in basis_txt.upper() else "100g"),
            "ns": status or "unspecified",
            "nsurl": clean_text(row.get("Nutrition source / verification")),
            "ver": verified, "conf": level, "chk": True,
            "opt": has_vals and per_pack,
            "ox": "" if (has_vals and per_pack) else ("values are per 100 g/ml and the pack size is unknown" if has_vals else "missing nutrition values"),
            "canteen": False, "cm": False,
            "note": clean_text(row.get("Nutrition estimation note")),
            "en_src": en,
        }
        add(rec)

    # ---- translations
    counts = collections.Counter()
    for i, rec in enumerate(products, 1):
        rec["id"] = f"NQ{i:05d}"
        if rec["zh"] in tr:
            en = tr[rec["zh"]]
            rec["ts"] = "mt"                 # translated for v4.0, not yet human-reviewed
            if en.startswith("?"):           # source name is garbled OCR: best guess only
                en, rec["ts"] = en[1:], "review"
            rec["en"] = title_case(en)
        elif rec.get("en_src"):
            rec["en"] = title_case(rec["en_src"])
            rec["ts"] = "src"                # working translation supplied in the source workbook
        else:
            rec["en"] = ""
            rec["ts"] = "none"
            need.append(("product", rec["zh"]))
        rec.pop("en_src", None)
        counts[rec["src"]] += 1

    quality.apply(products)
    quality.apply_tags(products)
    n_audit = quality.write_audit(products, AUDIT)

    labels = {}
    for rec in products:
        for kind, zh in (("branch", rec["b"]), ("stall", rec["s"]), ("section", rec["sec"]), ("sub", rec["sub"])):
            if not zh or zh in labels:
                continue
            if zh in tr:
                labels[zh] = title_case(tr[zh])
            elif re.fullmatch(r"[\x00-\x7f]+", zh):
                labels[zh] = zh
            else:
                need.append((kind, zh))

    # write the to-do list for translation
    seen_need = set()
    with UNTRANSLATED.open("w", encoding="utf-8") as fh:
        for kind, zh in need:
            if zh in seen_need:
                continue
            seen_need.add(zh)
            fh.write(f"{kind}\t{zh}\n")

    data = {
        "version": "5.0.0",
        "generated": date.today().isoformat(),
        "sources": {
            "T": {"en": "Tmall Campus", "zh": "天猫校园"},
            "L": {"en": "Lawson", "zh": "罗森"},
            "M": {"en": "FamilyMart", "zh": "全家"},
        },
        "counts": dict(counts),
        "qaFlags": {k: {"blocking": v[0], "reason": v[1]} for k, v in quality.FLAGS.items()},
        "excluded": dict(excluded),
        "excludedExamples": {k: v[:12] for k, v in excluded_examples.items()},
        "labels": labels,
        "canteenHalls": [],
        "rice": {
            "per50g": {"kcal": 65.0, "pro": 1.35, "fat": 0.14, "carb": 14.1, "na": 0.5},
            "reference": "USDA FoodData Central, 'Rice, white, long-grain, regular, enriched, cooked' (FDC 168878): 130 kcal, 2.69 g protein, 0.28 g fat, 28.2 g carbohydrate and 1 mg sodium per 100 g, scaled to 50 g. Generic reference, not measured canteen rice.",
            "referenceUrl": "https://fdc.nal.usda.gov/",
            "maxPortions": 12,
        },
        "products": products,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    opt = sum(1 for p in products if p["opt"])
    print(f"products: {len(products)}  by source: {dict(counts)}  optimizable: {opt}")
    print("excluded:", dict(excluded))
    print("food types:", collections.Counter(p["ft"] for p in products).most_common())
    print("canteen meals:", sum(p["cm"] for p in products), " add-ons:", sum(p["ad"] for p in products))
    print("confidence:", collections.Counter((p["ver"], p["conf"]) for p in products))
    print("translation:", collections.Counter(p["ts"] for p in products))
    print(f"untranslated strings: {len(seen_need)} -> {UNTRANSLATED}")
    print("quality flags:", collections.Counter(fl for p in products for fl in p["qa"]))
    print("breakfast-only items:", sum(p["bo"] for p in products))
    print(f"audit rows: {n_audit} -> {AUDIT}")
    print(f"wrote {OUT} ({OUT.stat().st_size/1e6:.2f} MB)")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
