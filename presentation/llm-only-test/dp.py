"""Dynamic-programming baseline for the slide-10 case (the DP box on slide 3).

Bounded knapsack over spend in fen (1 yuan = 100 fen): best[c] = highest points with spend exactly c.
Each product can be bought 0, 1 or 2 times; the two must-include products at least once.
Exact for this case because it has a single resource (money). Every extra rule adds a dimension
to the table, e.g. a calorie limit multiplies it by the number of calorie values.

Run:  python dp.py            (reads lawson_meat_catalogue.csv next to this file)
"""
import csv, os, time

HERE = os.path.dirname(os.path.abspath(__file__))
B, FLOOR, CAP = 2500, 2450, 2          # fen
MUST = {"Orleans Chicken Drumstick", "Lawson UFO Sandwich (Cheese Beef Patty)"}
rows = list(csv.DictReader(open(os.path.join(HERE, "lawson_meat_catalogue.csv"), encoding="utf-8-sig")))
items = [dict(name=r["product"], c=round(float(r["price_yuan"]) * 100), pro=float(r["protein_g"]), kcal=float(r["energy_kcal"])) for r in rows]
pts = lambda it: 0.2 + it["pro"] / 10

t0 = time.perf_counter()
NEG = float("-inf")
best = [NEG] * (B + 1); best[0] = 0.0
choice = []                              # choice[i][c] = units of item i used to reach spend c
for it in items:
    lo = 1 if it["name"] in MUST else 0
    nb = [NEG] * (B + 1); ch = [0] * (B + 1)
    for c in range(B + 1):
        for k in range(lo, CAP + 1):
            prev = c - k * it["c"]
            if prev < 0: break
            if best[prev] != NEG and best[prev] + k * pts(it) > nb[c] + 1e-12:
                nb[c] = best[prev] + k * pts(it); ch[c] = k
    best = nb; choice.append(ch)
c_star = max(range(FLOOR, B + 1), key=lambda c: best[c])
ms = (time.perf_counter() - t0) * 1000
basket, c = [], c_star                  # walk back through the table
for i in range(len(items) - 1, -1, -1):
    k = choice[i][c]
    if k: basket.append((items[i]["name"], k)); c -= k * items[i]["c"]
cells = len(items) * (B + 1)
kcal_vals = 1201                         # a calorie limit tracked to the nearest kcal, 0..1200
print(f"table      {len(items)} products x {B + 1} spend values = {cells:,} cells")
print(f"best       {best[c_star]:.2f} pts at spend ¥{c_star / 100:.2f}  ({ms:.0f} ms)")
by = {i["name"]: i for i in items}
print(f"protein    {sum(by[n]['pro'] * k for n, k in basket):.1f} g")
for n, k in reversed(basket): print(f"  {k} x {n}")
print(f"+ calorie limit: {cells:,} x {kcal_vals:,} = {cells * kcal_vals:,} cells")
