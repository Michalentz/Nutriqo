# Nutriqo v5.0

**v5.0 = v4.0 without Fanfou.** The Fanfou (饭否) sheet of the workbook is deliberately not imported
(`pipeline/build_dataset.py`), so the catalogue covers the three campus stores only. Everything else
(model, solver, interface) is the same as v4.0 (an earlier version, not in this repository).

A bilingual (English / 简体中文) campus food optimizer for CUHK-Shenzhen. You enter a budget and what you
like; Nutriqo fills a shopping basket from Tmall Campus (天猫校园), Lawson (罗森) and
FamilyMart (全家) that spends almost all of it, ranks the baskets by your priority, and offers genuinely
different alternatives. It does this by solving a mixed-integer linear program (MILP) with COPT.

## Two ways to open it

| | What you get |
|---|---|
| **`Nutriqo_v5_0_Standalone.html`**, double-click it | The whole website in one file, no installs. Optimization runs in the browser with Nutriqo's own branch-and-bound solver: exactly over every candidate in "One Store" mode (solved store by store), or over a 300-candidate shortlist with a time limit and a reported gap in "Anywhere" mode. The results name the solver used ("Nutriqo-BB" in the browser, "COPT" with the backend); there are no on-page disclaimers, so run the backend when presenting COPT results. If the Python backend (below) is running on `localhost:8000`, the standalone file uses it automatically. |
| **`run_nutriqo.bat`**, or `python -m uvicorn backend.app:app --port 8000`, then open http://localhost:8000 | The Python backend: COPT through `coptpy` (branch-and-cut), with SciPy/HiGHS as a clearly labelled fallback. |

**COPT licence.** `pip install coptpy` works without a licence for models up to about 2,000 variables.
When the model is larger, the backend solves exactly over a documented 1,500-candidate shortlist and says so
in the results. With a licence file (free for academic use from
Cardinal Operations), it solves the full catalogue. **Use your own licence; none is included here.** Step by step: [docs/COPT_LICENSE.md](../docs/COPT_LICENSE.md).

## Folder layout

```
website/
  frontend/            the website (index.html, css/, js/, data/products.json)
    js/model.js        the MILP model (browser copy)
    js/solver.js       bounded simplex + branch-and-bound for the browser preview
    js/app.js          pages, filters, results, Optimization Lab
    js/motion.js       smooth scrolling, reveals, scroll-linked animation
    js/i18n.js         every interface string in English and Chinese
  backend/
    nutriqo_model.py   the MILP model, COPT + HiGHS solvers, verification
    app.py             FastAPI: /api/health, /api/optimize, /api/whatif, serves frontend/
  data/                the two source Excel workbooks
  pipeline/
    build_dataset.py   Excel workbooks -> frontend/data/products.json
    translations/      Chinese -> English names (TSV, Title Case)
  tests/
    test_parity.py     checks the browser and Python models are identical and reach the same optimum
    smoke_backend.py   solves a set of scenarios with COPT and HiGHS
  build_standalone.py  bundles frontend/ into Nutriqo_v5_0_Standalone.html
```

## Rebuilding

```
python pipeline/build_dataset.py     # after editing the Excel files in data/ or the translations
python build_standalone.py           # refresh the single-file version
python tests/test_parity.py          # needs Node.js
```

## Data cleaning (v5.0 results)

From the two supplied workbooks (Fanfou sheet skipped): **1,153 listings** (Tmall Campus 442, Lawson 407,
FamilyMart 304), of which **1,015** pass every check and can be used by the optimizer.

Removed: 104 non-food items, 1 alcoholic item, 274 items with a missing or invalid price, and 100 duplicates
within the same store. Tmall names were OCR'd, so near-identical
names at the same price (one garbled character, calories within 5%, no flavour word differing) count as duplicates.

Kept but excluded from optimization: FamilyMart items whose nutrition is only per 100 g/ml with an unknown pack
size, and pantry items (sugar, honey, hot-pot base, pickles).

**Automatic data checks** (`pipeline/quality.py`, run on every rebuild). A blocking flag keeps a product out of the
optimizer but leaves it in the Food Library with the reason shown:

| Check | Blocking | Typical example |
|---|---|---|
| External reference price, not a shelf price | yes | FamilyMart ¥1.27 ice pop (multipack price ÷ units) |
| Multi-serving pack or meal for several people | yes | 24-bottle water case, 9-inch pizza, 二人餐 |
| Energy ≠ 4·protein + 4·carbs + 9·fat by > 25% | yes | sugar-free gum |
| Impossible energy density for a stated weight | yes | none at present |
| Smaller inconsistencies, missing serving, garbled name | no | shown in the product panel |

Everything flagged, plus every low-confidence product the optimizer may use, is listed in
`pipeline/data_audit.csv` (opens in Excel) for manual review.

FamilyMart prices: the Mini Program price where legible, otherwise the documented external reference price from
the workbook, labelled "External reference price (not a FamilyMart shelf price)".

Confidence: "Verified" only for printed-on-card or product-specific label values. Estimates keep the workbook's
High/Medium/Low rating, except name-only estimates are capped at Medium, and items whose macros differ from the
listed energy by more than 20% are lowered one level.

Translations: 2,320 product names were translated for v4.0 (not yet human-reviewed), 300 FamilyMart names come
from the workbook, and 5 garbled OCR names are flagged "needs review".

## Categories and diet

Each product gets shopping categories (`cg`) and a diet tag (`dt`) in `pipeline/quality.py`, from its food type and
Chinese name: Ready Meals, Meat & Seafood, Dairy, Snacks, Drinks, Fruit, Staples, Bakery & Desserts. Diet tags are
0 contains meat or seafood, 1 vegetarian (egg or dairy), 2 plant-based, and −1 *unsure* for recipes that usually
contain meat without saying so (dumplings, set meals, fried noodles, instant noodles…). Unsure items are left out of
Vegetarian and Plant-based. These are name-based estimates and the site says so.

## Model summary

The user sets a budget B, categories, diet, shops, "One Store" or "Anywhere", a priority, the most of any one
product Q (default 2) and how many alternatives to show (default 3).

Variables: x_i ∈ {0,…,Q} per product (≥ 1 for must-include); o_k binary per store (One Store mode only).
(The canteen takeaway-fee variables z_k and the add-on rule from v4.0 are still in the code but never used,
because there are no canteen items.)

Maximise  Σ v_i·x_i + 1.0·Σ_preferred x_i + 0.5·Σ p_i·x_i / B   (the last term is a tie-break)

| Priority | v_i (score of one unit) |
|---|---|
| Balanced | 1 + 0.5·h_i (h = +1 whole food, 0 neutral, −1 treat) |
| Most Items | 1 |
| Healthier | 2 whole food · 1 neutral · 0.25 treat |
| High Protein | 0.2 + protein_i / 10 g |
| Most Filling | 0.2 + energy_i / 100 kcal |

Products under 5 kcal (water, zero-sugar tea) count ×0.25 in Balanced, Most Items and Healthier, so baskets are
not padded with cheap bottled water.

Constraints:
- **Spend band:** B − max(¥0.50, 2 % of B) ≤ Σ p_i x_i ≤ B. If your choices cannot add up to that much,
  the solver first finds the most that can be spent (S*) and uses the band below S*; the results say so.
- **Variety:** with two or more categories chosen (and the switch on), at least one unit from each.
- **One Store:** Σ_{i∈k} x_i ≤ Q·n_k·o_k, Σ o_k ≤ 1.
- **Alternatives:** after each basket j, re-solve with Σ_{i∈S_j} x_i ≤ ⌊½·units_j⌋, so each alternative shares at
  most half of its items with every earlier basket.
- Diet, categories, confidence, shops and exclusions are applied as filters before the model is built.

Browser preview: One Store mode is solved exactly by splitting into one sub-problem per store, bounding each with its
LP relaxation and solving the promising ones by branch-and-bound started from a greedy basket. Anywhere mode solves a
300-candidate shortlist with a few seconds per basket; each browser solve stops after a few seconds (4 s per basket in One
Store mode, 2.5 s in Anywhere mode); if it stops early, the status reads "Best basket found" and the Lab shows the proven gap. `tests/test_parity.py` checks both builders produce identical matrices and
that the browser solver matches HiGHS (or, when stopped early, never beats it and reports a valid bound).

Every basket is recomputed and checked against every rule before it is shown.

Assumptions are listed in the Optimization Lab's "Model notes" section. This is a planning aid, not medical advice.
