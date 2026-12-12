"""
Automatic data-quality checks for Nutriqo (run by build_dataset.py on every rebuild).

Each product gets a list of flags in rec["qa"]. "Blocking" flags keep the product out of
the optimizer (it stays visible in the Food Library with the reason), so a questionable
value can never end up in a recommendation. Everything flagged is written to
pipeline/data_audit.csv for manual review in Excel.
"""
from __future__ import annotations

import csv
import re

# flag -> (blocking?, reason shown on the website as `ox`)
FLAGS = {
    "external_price": (True, "price is an external reference, not a shelf price"),
    "price_doubtful": (True, "the source note says the listed price is not the real price"),
    "multi_serving": (True, "multi-serving pack or meal for several people"),
    "energy_mismatch": (True, "energy does not match the macronutrients"),
    "implausible_density": (True, "energy is impossible for the stated weight"),
    "raw_ingredient": (True, "raw ingredient portion; nutrition excludes cooking oil and broth"),
    "bowl_only": (True, "build-your-own bowl ingredient: the stall needs 7 or more portions per order, and the broth and chilli oil are not in the data"),
    "energy_mismatch_mild": (False, ""),
    "zero_energy_with_macros": (False, ""),
    "missing_serving": (False, ""),
    "high_price": (False, ""),
    "name_needs_review": (False, ""),
}

MULTI_NAME = re.compile(r"双人|二人|三人|多人|整箱|箱装|家庭装|聚会")
PACK = re.compile(r"\d+\s*[x×*]\s*\d+|\d+\s*(支|个|包|瓶|盒|袋)装|一排|\bcase\b", re.I)
SNACKISH = {"snack", "bakery", "dessert", "drink", "dairy", "fruit", "coffee_tea"}
BREAKFAST_ONLY = re.compile(r"早餐|早晨|早点")
# the estimator's own note says the listed price is a selection/placeholder line
PRICE_DOUBT = re.compile(r"price (reads|looks) like|price is far below", re.I)
# stalls where these sections are ingredient portions for a build-your-own poached / hot-pot bowl
PICK_OWN_STALLS = {"水煮三": {"蜀香 荤菜", "蜀香 素菜"}}
# pick-your-own hot-pot / poached-bowl ingredients whose estimate is for the raw component only
RAW = re.compile(r"\braw\b|uncooked|hotpot portion|g dry\)|dry noodle brick|raw greens", re.I)


def _pack_count(name):
    """Number of units in names like 8个装 / （8个装） / 6支装; 0 if none."""
    m = re.search(r"(\d+)\s*(个|支|包|瓶|盒|袋|片|根|枚)装", name)
    return int(m.group(1)) if m else 0


def _structured_weight(rec):
    """Weight in g/ml only where the source states it in a structured way
    (FamilyMart pack size, Lawson printed weight); free-text serving notes are not trusted."""
    if rec["src"] == "M":
        m = re.match(r"(\d+(?:\.\d+)?) g/ml", rec["sv"] or "")
        return float(m.group(1)) if m else None
    if rec["src"] == "L":
        m = re.match(r"(\d+(?:\.\d+)?)\s*(克|毫升|g|ml)", rec["sv"] or "", re.I)
        return float(m.group(1)) if m else None
    return None


def check(rec):
    flags = []
    k, p, f, c = rec["kcal"], rec["pro"], rec["fat"], rec["carb"]
    if rec["ps"] == "external":
        flags.append("external_price")
    if PRICE_DOUBT.search(rec["note"] or ""):
        flags.append("price_doubtful")
    if None not in (k, p, f, c):
        atw = 4 * p + 4 * c + 9 * f
        diff = abs(atw - k)
        if k > 0 and diff > 30 and diff / max(k, 1) > 0.25:
            flags.append("energy_mismatch")
        elif k > 0 and diff > 20 and diff / max(k, 1) > 0.15:
            flags.append("energy_mismatch_mild")
        if k == 0 and (p + f + c) > 1:
            flags.append("zero_energy_with_macros")
        limit = 1500 if rec["ft"] in ("meal", "staple", "dish") else 1200
        if rec["basis"] == "item" and (k > limit or MULTI_NAME.search(rec["zh"]) or (PACK.search(rec["zh"] + " " + rec["sv"]) and k > 800) or (_pack_count(rec["zh"]) >= 6 and k > 400)):
            flags.append("multi_serving")
        w = _structured_weight(rec) if rec["basis"] == "item" else None
        if w and w >= 10 and k / w * 100 > 900:
            flags.append("implausible_density")
    if rec["src"] == "F" and rec["s"] in PICK_OWN_STALLS and rec["sec"] in PICK_OWN_STALLS[rec["s"]]:
        flags.append("bowl_only")      # stall rule in the source sheet: 单点荤菜，素菜7个起送
    elif (rec["src"] == "F" and not rec.get("ad") and rec["ft"] in ("dish", "staple")
            and not re.search(r"whole|plate|bowl", rec["sv"], re.I) and RAW.search(rec["sv"] + " " + rec["note"])):
        flags.append("raw_ingredient")
    if not rec["sv"]:
        flags.append("missing_serving")
    if rec["p"] > 150:
        flags.append("high_price")
    if rec.get("ts") == "review":
        flags.append("name_needs_review")
    return flags


# Health tag used by the "Healthier" priority: -1 treat, 0 neutral, +1 whole food.
# Built only from the data available (food type, carbohydrate, Chinese name).
TREAT = re.compile(r"果冻|软糖|沾粉|炸|薯片|薯条|辣条|香肠|火腿|烤肠|热狗|午餐肉|培根|腊肠|腊肉|方便面|泡面|火鸡面|杯面|碗面|桶面|"
                   r"汽水|可乐|雪碧|芬达|奶茶|巧克力|(?<![无低减])糖|蛋糕|甜品|冰淇淋|雪糕|奶盖|奶油")
WHOLE = re.compile(r"蔬|青菜|西兰花|菠菜|生菜|白菜|包菜|上海青|油麦|空心菜|莴笋|黄瓜|番茄|西红柿|沙拉|杂粮|粗粮|糙米|"
                   r"燕麦|荞麦|紫米|玉米|红薯|紫薯|南瓜|豆腐|鸡胸|清蒸|水煮蛋|鸡蛋|纯牛奶|鲜牛奶|无糖|果切|水果")


PROCESSED = re.compile(r"袋面|速食|自热|蛋筒|酥|派$|饼干|曲奇|脯|果干|蜜饯|汉堡|麦辣|麦香|麦乐|披萨|比萨|唐扬|鸡块|鸡米花|肠仔|罐头|火锅")
NOT_WHOLE = re.compile(r"饼|酥|干|脯|味|火锅|拌面|面包|冰沙|脆皮|炒饭|炒面|炒米粉|炒河粉")


def health_tag(rec):
    zh = rec["zh"]
    if rec["ft"] in ("snack", "dessert") or TREAT.search(zh) or PROCESSED.search(zh):
        return -1
    if rec["ft"] in ("drink", "coffee_tea", "dairy") and (rec["carb"] or 0) >= 15:   # sugar-sweetened
        return -1
    # packaged noodles from the convenience stores are instant noodles (freshly cooked ones are marked 现煮)
    if rec["src"] in ("T", "L", "M") and rec["ft"] == "staple" and re.search(r"面|粉", zh) and not re.search(r"现煮|面包", zh):
        return -1
    if (rec["ft"] == "fruit" or WHOLE.search(zh)) and not NOT_WHOLE.search(zh):
        return 1
    return 0


def apply(products):
    for rec in products:
        rec["hs"] = health_tag(rec)
        rec["bo"] = bool(rec["src"] == "F" and (BREAKFAST_ONLY.search(rec["s"]) or BREAKFAST_ONLY.search(rec["sec"])))
        rec["qa"] = check(rec)
        blocking = [fl for fl in rec["qa"] if FLAGS[fl][0]]
        if blocking and rec["opt"]:
            rec["opt"] = False
            rec["cm"] = False
            rec["ox"] = FLAGS[blocking[0]][1]


def write_audit(products, path):
    rows = [r for r in products if r["qa"] or (r["opt"] and r["conf"] == "low")]
    with open(path, "w", newline="", encoding="utf-8-sig") as fh:     # utf-8-sig opens cleanly in Excel
        w = csv.writer(fh)
        w.writerow(["id", "source", "name_zh", "name_en", "branch", "stall", "section", "price", "price_source",
                    "kcal", "protein_g", "fat_g", "carbs_g", "serving", "confidence", "nutrition_source",
                    "flags", "blocked_from_optimizer", "reason"])
        for r in rows:
            flags = list(r["qa"]) + ([] if r["qa"] or r["conf"] != "low" else ["low_confidence_in_optimizer"])
            w.writerow([r["id"], r["src"], r["zh"], r.get("en", ""), r["b"], r["s"], r["sec"], r["p"], r["ps"],
                        r["kcal"], r["pro"], r["fat"], r["carb"], r["sv"], r["conf"], r["ns"],
                        ";".join(flags), "yes" if any(FLAGS.get(fl, (False,))[0] for fl in r["qa"]) else "no", r["ox"]])
    return len(rows)


# ---------------------------------------------------------------- shopping categories & diet
# Estimated from the Chinese name and food type only (ingredient lists are not in the data).
MEAT = re.compile(r"肉(?!桂)|荤|鸡(?!蛋|精)|鸭(?!梨)|鹅(?!蛋)|牛(?!奶|乳|油果|轧|角|蒡|肝菌)|猪|羊(?!奶|栖)|鱼(?!香|腥草)|虾|蟹(?!味菇)|贝|鱿|蚝|蛤|鳗|鳕|鲍|蛏|螺|海鲜|海苔肉|排骨|肠|火腿|培根|腊|叉烧|午餐肉|蹄|鸡爪|鸭脖|腿|翅|掌中宝|爪|骨|唐扬|筋串|花甲|爆肚|三鲜|毛肚|鳝|蛙|兔|鸽|鹌鹑|狮子头|丸子|鸡排|里脊|五花|肥牛|肥羊|扒")
# recipes that usually or often contain meat although the name does not say so
UNSURE = re.compile(r"饺|烧麦|烧卖|臊子|炸酱|杂酱|豌杂|XO|胡辣汤|拉面|麻辣烫|麻辣拌|冒菜|全家福|麻婆|寿司|炒饭|炒面|炒河粉|炒米粉|炒粉|"
                    r"拌饭|一人食|套餐|单人餐|组合|三件套|任选|盲盒|双拼|拼|小食|汤面|米线|螺蛳粉|肉夹馍|汉堡|披萨|比萨|三明治|便当|"
                    r"关东煮|火锅|自热|方便面|泡面|碗面|桶面|杯面|乌冬|公仔面|车仔面|煎饼果子|手抓饼|卤味|卤素|酸辣粉|米粉|河粉|粉丝煎包")
PLANT_SURE = re.compile(r"素食|全素|纯素|素什锦|素菜|蔬菜沙拉|田园蔬菜")
NOT_MEAT = re.compile(r"素肉|素鸡|素牛|素鸭|植物肉|果肉|椰肉|椰果|龙眼肉|桂圆肉|蟹棒味|素食|素毛肚|红牛|多肉|鸭屎香|魔爪|马蹄|凉虾|贝欧宝|贝果|豆腐丸|萝卜丸")
EGG_DAIRY = re.compile(r"蛋|奶|乳|芝士|奶酪|起司|黄油|奶油|拿铁|摩卡|卡布奇诺|酸奶|蛋糕|布丁|冰淇淋|雪糕|甜筒")
CATEGORY_ORDER = ["meals", "meat", "dairy", "snacks", "drinks", "fruit", "staples", "bakery"]


def diet_tag(rec):
    """0 contains meat or seafood, -1 unsure (recipe often contains meat), 1 vegetarian (may contain egg or dairy), 2 plant-based."""
    zh = rec["zh"]
    if MEAT.search(zh) and not NOT_MEAT.search(zh):
        return 0
    if rec["ft"] in ("meal", "dish", "staple", "snack") and UNSURE.search(zh) and not PLANT_SURE.search(zh):
        return -1
    if rec["ft"] == "dairy" or EGG_DAIRY.search(zh):
        return 1
    return 2


def categories(rec, dt):
    ft, zh, out = rec["ft"], rec["zh"], []
    if ft in ("meal", "dish"):
        out.append("meals")
    if dt == 0:
        out.append("meat")
    if ft == "dairy" or (ft == "drink" and re.search(r"牛奶|酸奶|纯奶|鲜奶|奶酪|豆奶|乳(?!酸菌饮)", zh)):
        out.append("dairy")
    if ft == "snack":
        out.append("snacks")
    if ft in ("drink", "coffee_tea"):
        out.append("drinks")
    if ft == "fruit":
        out.append("fruit")
    if ft == "staple":
        out.append("staples")
    if ft in ("bakery", "dessert"):
        out.append("bakery")
    return out


def apply_tags(products):
    for rec in products:
        rec["dt"] = diet_tag(rec)
        rec["cg"] = categories(rec, rec["dt"])
