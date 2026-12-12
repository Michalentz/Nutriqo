"""Greedy baseline for the slide-10 case (method B on the Success metrics slides).

Rule: put in the must-include items, then keep adding the product with the best
points per yuan (points = 0.2 + protein_g / 10 per unit) that still fits the
¥25.00 budget and the 2-per-product cap. Stop when nothing fits.
It never looks back, so it cannot repair a basket that ends under the ¥24.50 minimum.

Run:  python greedy.py            (reads lawson_meat_catalogue.csv next to this file)
"""
import csv, os, time

HERE = os.path.dirname(os.path.abspath(__file__))
B, FLOOR, CAP = 25.00, 24.50, 2
MUST = ["Orleans Chicken Drumstick", "Lawson UFO Sandwich (Cheese Beef Patty)"]
SHORT = {  # display names only, so the output fits on a slide
    "Orleans Chicken Drumstick": "Orleans Drumstick",
    "Lawson UFO Sandwich (Cheese Beef Patty)": "UFO Sandwich (Beef)",
    "Chinese Five-Spice Chicken Drumstick": "Five-Spice Drumstick",
    "Xiyuncheng Little Monster Dry Noodle Snack (Orleans Barbecue)": "Little Monster Snack",
}

items = [dict(name=r["product"], p=float(r["price_yuan"]), pro=float(r["protein_g"]))
         for r in csv.DictReader(open(os.path.join(HERE, "lawson_meat_catalogue.csv"), encoding="utf-8-sig"))]
pts = lambda it: 0.2 + it["pro"] / 10


def greedy():
    qty, spend, steps = {}, 0.0, []
    for m in MUST:
        it = next(i for i in items if i["name"] == m)
        qty[m] = 1; spend += it["p"]; steps.append(("must", it))
    order = sorted(items, key=lambda i: -pts(i) / i["p"])  # stable sort: catalogue order breaks ties
    while True:
        pick = next((i for i in order if qty.get(i["name"], 0) < CAP and spend + i["p"] <= B + 1e-9), None)
        if pick is None:
            break
        qty[pick["name"]] = qty.get(pick["name"], 0) + 1; spend += pick["p"]; steps.append(("add", pick))
    return qty, round(spend, 2), steps


t0 = time.perf_counter()
qty, spend, steps = greedy()
ms = (time.perf_counter() - t0) * 1000
by = {i["name"]: i for i in items}
protein = sum(by[n]["pro"] * k for n, k in qty.items())
points = sum(pts(by[n]) * k for n, k in qty.items())

merged = []  # print repeated picks of the same product on one line
for kind, it in steps:
    if merged and merged[-1][0] == kind and merged[-1][1] is it:
        merged[-1][2] += 1
    else:
        merged.append([kind, it, 1])
for kind, it, k in merged:
    name = SHORT.get(it["name"], it["name"]) + (f" ×{k}" if k > 1 else "")
    print(f"{kind:<5} {name:<25} ¥{it['p'] * k:.2f}")
print(f"stop  ¥{B - spend:.2f} left, nothing fits")
print(f"total ¥{spend:.2f} · {protein:.1f} g · {points:.2f} pts")
ok = FLOOR <= spend <= B
print(("PASS" if ok else "FAIL") + f"  spend {'within' if ok else 'below the'} ¥{FLOOR:.2f} minimum")
print(f"({ms:.2f} ms)")
