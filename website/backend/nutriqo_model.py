"""
Nutriqo v5.0 — the shopping-basket MILP.

The same model is written in JavaScript (frontend/js/model.js) for the browser
preview; tests/test_parity.py checks that the two builders produce identical
matrices. Keep both files in step when changing anything here.

Goal: spend (almost) the whole budget, and among the baskets that do, choose the
one that scores best under the user's priority (most items, healthier, more
protein, more food energy, or a balance of items and health).

Decision variables
    x_i ∈ {0, …, Q}   units of product i (Q chosen by the user, default 2; x_i ≥ 1 if "must")
    z_k ∈ {0, 1}      1 if an order is placed at canteen stall k (¥1 takeaway fee each)
    o_k ∈ {0, 1}      1 if anything is bought at store k ("one store" mode only)

Spend band
    F ≤ Σ p_i x_i + ¥1·Σ z_k ≤ B,      F = B − max(¥0.50, 2 % of B)

Objective (minimise, i.e. maximise the basket score)
    − Σ v_i x_i  −  b·Σ_{preferred} x_i  −  w_s·Σ p_i x_i / B
    v_i depends on the priority (item_value); the last term is a small tie-break
    towards spending a little more within the band.

Alternatives are found by re-solving with "no-good" cuts: each alternative may share
at most half of the units of every earlier basket (Σ_{i∈S_j} x_i ≤ ⌊½·units_j⌋).
"""
from __future__ import annotations

import json
import math
import time
from dataclasses import dataclass, field
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parents[1] / "frontend" / "data" / "products.json"

CONF_RANK = {"low": 0, "medium": 1, "high": 2}
PRIORITIES = ("balanced", "items", "healthy", "protein", "filling")
CATEGORIES = ("meals", "meat", "dairy", "snacks", "drinks", "fruit", "staples", "bakery")
DIETS = ("any", "vegetarian", "plant")

SPEND_SHARE = 0.02          # the basket may leave at most 2 % of the budget unspent …
SPEND_SLACK_MIN = 0.5       # … or ¥0.50, whichever is larger
PREFER_BONUS = 1.0          # score bonus per unit of a preferred product
SPEND_WEIGHT = 0.5          # tie-break: score for spending the whole budget
ITEM_BASE = 0.2             # protein / filling priorities: small value per unit as well
WATER_KCAL = 5.0            # products below this energy …
WATER_WEIGHT = 0.25         # … count as a quarter of an item
OVERLAP = 0.5               # an alternative may share at most half the units of an earlier basket
MAX_QTY_DEFAULT = 2
MAX_QTY_LIMIT = 10
ALTERNATIVES_DEFAULT = 3
ALTERNATIVES_LIMIT = 5
ADDON_RATIO = 3             # add-on units ≤ 3 × dish units at the same stall
TAKEAWAY_FEE = 1.0          # ¥ per canteen stall order
COPT_FREE_VAR_LIMIT = 2000  # COPT without a licence file solves models up to this size
SHORTLIST_COPT = 1500


# --------------------------------------------------------------------------- data
_DATA = None


def load_data():
    global _DATA
    if _DATA is None:
        _DATA = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        _DATA["byId"] = {p["id"]: p for p in _DATA["products"]}
    return _DATA


def product_path(p):
    """Hierarchy used by the shop filters (must match frontend/js/model.js)."""
    if p["src"] == "F":
        return ["F", p["b"], p["s"], p["sec"]]
    if p["src"] == "T":
        return ["T", p["s"], p["sec"]]
    if p["src"] == "L":
        return ["L", p["b"], p["sec"]]
    return ["M", p["b"], p["sec"], p["sub"] or "—"]


def path_keys(p):
    parts = product_path(p)
    return ["|".join(parts[: k + 1]) for k in range(len(parts))]


# --------------------------------------------------------------------------- parameters
@dataclass
class Params:
    sources: list = field(default_factory=lambda: ["T", "L", "M"])
    excluded_nodes: list = field(default_factory=list)
    budget: float = 50.0
    categories: list = field(default_factory=list)    # empty = everything
    cover: bool = True                                # ≥ 1 unit of each chosen category
    diet: str = "any"                                 # any | vegetarian | plant
    priority: str = "balanced"
    max_qty: int = MAX_QTY_DEFAULT
    stores: int = 1                                   # 1 = one store, 0 = anywhere
    alternatives: int = ALTERNATIVES_DEFAULT
    must: list = field(default_factory=list)
    exclude: list = field(default_factory=list)
    prefer: list = field(default_factory=list)
    min_confidence: str = "low"
    spend_floor: float | None = None                  # internal: overrides F
    cuts: list = field(default_factory=list)          # internal: earlier baskets [[id, qty], …]
    objective: str = "score"                          # internal: "score" or "spend"

    @staticmethod
    def from_dict(d: dict) -> "Params":
        m = {
            "sources": "sources", "excludedNodes": "excluded_nodes", "budget": "budget",
            "categories": "categories", "cover": "cover", "diet": "diet", "priority": "priority",
            "maxQty": "max_qty", "stores": "stores", "alternatives": "alternatives",
            "must": "must", "exclude": "exclude", "prefer": "prefer", "minConfidence": "min_confidence",
            "spendFloor": "spend_floor", "cuts": "cuts", "objective": "objective",
        }
        p = Params()
        for k, attr in m.items():
            if k in d and d[k] is not None:
                setattr(p, attr, d[k])
        return p

    def copy(self, **kw) -> "Params":
        q = Params(**{k: (list(v) if isinstance(v, list) else v) for k, v in self.__dict__.items()})
        for k, v in kw.items():
            setattr(q, k, v)
        return q

    def validate(self):
        errs = []
        if not isinstance(self.budget, (int, float)) or not (1 <= float(self.budget) <= 2000):
            errs.append("budget_range")
        if self.priority not in PRIORITIES:
            errs.append("priority_unknown")
        if self.diet not in DIETS:
            errs.append("diet_unknown")
        if any(c not in CATEGORIES for c in self.categories):
            errs.append("category_unknown")
        if not isinstance(self.max_qty, int) or not (1 <= self.max_qty <= MAX_QTY_LIMIT):
            errs.append("qty_range")
        if self.stores not in (0, 1):
            errs.append("stores_unknown")
        if not isinstance(self.alternatives, int) or not (0 <= self.alternatives <= ALTERNATIVES_LIMIT):
            errs.append("alternatives_range")
        if set(self.must) & set(self.exclude):
            errs.append("must_and_exclude")
        return errs


def spend_floor(p: Params) -> float:
    if p.spend_floor is not None:
        return float(p.spend_floor)
    B = float(p.budget)
    return max(0.0, B - max(SPEND_SLACK_MIN, SPEND_SHARE * B))


def item_value(q, priority) -> float:
    """Score of one unit of product q under a priority (must match itemValue in model.js)."""
    hs = q.get("hs", 0) or 0
    # water, zero-sugar tea and other near-zero-energy products count as a quarter of an item,
    # otherwise "most items" would fill every basket with cheap bottled water
    w = WATER_WEIGHT if (q["kcal"] or 0.0) < WATER_KCAL else 1.0
    if priority == "items":
        return w
    if priority == "balanced":
        return w * (1.0 + 0.5 * hs)
    if priority == "healthy":
        return w * (2.0 if hs > 0 else (0.25 if hs < 0 else 1.0))
    if priority == "protein":
        return ITEM_BASE + max(q["pro"] or 0.0, 0.0) / 10.0
    return ITEM_BASE + max(q["kcal"] or 0.0, 0.0) / 100.0          # filling


def diet_ok(q, diet) -> bool:
    dt = q.get("dt", -1)
    return diet == "any" or (diet == "vegetarian" and dt >= 1) or (diet == "plant" and dt == 2)


def is_dish(q) -> bool:
    """Something an add-on can be attached to (a set, rice/noodle item or dish, not a drink)."""
    return q["ft"] in ("meal", "staple", "dish") and not q.get("ad")


def store_key(q):
    return (q["src"], q["b"], q["s"])


# --------------------------------------------------------------------------- filtering
def filter_candidates(p: Params, data=None):
    """Return (candidates, funnel, problems). Mirrors filterCandidates() in model.js."""
    data = data or load_data()
    prods = data["products"]
    excluded_nodes = set(p.excluded_nodes)
    must, exclude = set(p.must), set(p.exclude)
    min_rank = CONF_RANK.get(p.min_confidence, 0)
    cats = set(p.categories)
    funnel = {"total": len(prods)}
    step = [q for q in prods if q["opt"]]
    funnel["optimizable"] = len(step)
    step = [q for q in step if q["src"] in p.sources and not any(k in excluded_nodes for k in path_keys(q))]
    funnel["shops"] = len(step)
    step = [q for q in step if q["id"] not in exclude and (q["id"] in must or (
        (not cats or any(c in cats for c in q.get("cg", []))) and diet_ok(q, p.diet)
        and CONF_RANK[q["conf"]] >= min_rank))]
    funnel["preferences"] = len(step)
    step = [q for q in step if q["p"] <= p.budget + 1e-9]
    funnel["budget"] = len(step)
    problems = []
    ids = {q["id"] for q in step}
    for mid in p.must:
        if mid not in ids:
            q = data["byId"].get(mid)
            problems.append({"code": "must_unavailable", "id": mid, "reason":
                             ("not_optimizable" if q and not q["opt"] else "filtered_out")})
    step.sort(key=lambda q: q["id"])
    return step, funnel, problems


def shortlist(cands, p: Params, limit: int):
    """Deterministic shortlist for solvers that cannot take the full set (browser "anywhere"
    mode, or COPT without a licence). Must/preferred items are always kept; the rest are taken
    round-robin from rankings by value per yuan (overall and per category) and by price.
    Mirrors shortlist() in model.js."""
    if len(cands) <= limit:
        return cands, False
    keep = {q["id"] for q in cands if q["id"] in set(p.must) | set(p.prefer)}
    ratio = lambda q: -item_value(q, p.priority) / q["p"]
    rankings = [sorted(cands, key=lambda q: (ratio(q), q["id"])),
                sorted(cands, key=lambda q: (q["p"], q["id"]))]
    for c in (p.categories or CATEGORIES):
        rankings.append(sorted([q for q in cands if c in q.get("cg", [])], key=lambda q: (ratio(q), q["id"])))
    pos = [0] * len(rankings)
    while len(keep) < limit and any(pos[k] < len(rankings[k]) for k in range(len(rankings))):
        for k, lst in enumerate(rankings):
            while pos[k] < len(lst) and lst[pos[k]]["id"] in keep:
                pos[k] += 1
            if pos[k] < len(lst) and len(keep) < limit:
                keep.add(lst[pos[k]]["id"])
                pos[k] += 1
    return [q for q in cands if q["id"] in keep], True


# --------------------------------------------------------------------------- model
@dataclass
class Model:
    names: list
    lb: list
    ub: list
    integer: list
    obj: list
    rows: list          # list of (name, {col: coeff}, sense, rhs) with sense in {"<=", ">=", "="}
    meta: dict


def build_model(cands, p: Params) -> Model:
    """Build the MILP in a solver-neutral sparse form. Mirrors buildModel() in model.js."""
    Q = int(p.max_qty)
    B = float(p.budget)
    F = spend_floor(p)
    must, prefer = set(p.must), set(p.prefer)
    spend_obj = p.objective == "spend"

    names, lb, ub, integer, obj = [], [], [], [], []

    def var(name, lo, hi, is_int, c=0.0):
        names.append(name); lb.append(lo); ub.append(hi); integer.append(is_int); obj.append(c)
        return len(names) - 1

    X = {}
    for q in cands:
        if spend_obj:
            c = -q["p"]
        else:
            c = -item_value(q, p.priority) - (PREFER_BONUS if q["id"] in prefer else 0.0) - SPEND_WEIGHT * q["p"] / B
        X[q["id"]] = var(f"x_{q['id']}", 1.0 if q["id"] in must else 0.0, float(Q), True, c)
    stalls = sorted({(q["b"], q["s"]) for q in cands if q.get("canteen")})
    Z = {st: var(f"z_{k}", 0.0, 1.0, True, -TAKEAWAY_FEE if spend_obj else 0.0) for k, st in enumerate(stalls)}
    groups = {}
    for q in cands:
        groups.setdefault(store_key(q), []).append(q)
    store_keys = sorted(groups)
    L = 1 if p.stores == 1 and len(store_keys) > 1 else 0
    O = [var(f"o_{k}", 0.0, 1.0, True) for k in range(len(store_keys))] if L else []

    rows = []
    spend = {X[q["id"]]: q["p"] for q in cands}
    for st in stalls:
        spend[Z[st]] = TAKEAWAY_FEE
    rows.append(("spend_max", dict(spend), "<=", B))
    if not spend_obj:
        rows.append(("spend_min", dict(spend), ">=", F))
    if p.cover and len(p.categories) >= 2:
        for c in CATEGORIES:
            if c in p.categories:
                rows.append((f"cover_{c}", {X[q["id"]]: 1.0 for q in cands if c in q.get("cg", [])}, ">=", 1.0))
    for k, st in enumerate(stalls):
        mem = [q for q in cands if q.get("canteen") and (q["b"], q["s"]) == st]
        for q in mem:            # tight linking: x_i ≤ Q·z_k for every item at the stall
            rows.append((f"fee_{k}_{q['id']}", {X[q["id"]]: 1.0, Z[st]: -float(Q)}, "<=", 0.0))
        lo = {X[q["id"]]: -1.0 for q in mem}; lo[Z[st]] = 1.0
        rows.append((f"fee_{k}_used", lo, "<=", 0.0))
    k = 0
    for key in store_keys:
        g = groups[key]
        adds = [q for q in g if q.get("ad")]
        if not adds:
            continue
        row = {X[q["id"]]: 1.0 for q in adds}
        for q in g:
            if is_dish(q):
                row[X[q["id"]]] = -float(ADDON_RATIO)
        rows.append((f"addon_{k}", row, "<=", 0.0))
        k += 1
    if L:
        for k, key in enumerate(store_keys):
            row = {X[q["id"]]: 1.0 for q in groups[key]}
            row[O[k]] = -float(Q * len(groups[key]))
            rows.append((f"store_{k}", row, "<=", 0.0))
        rows.append(("store_limit", {o: 1.0 for o in O}, "<=", 1.0))
    for j, cut in enumerate(p.cuts):
        units = sum(int(n) for _, n in cut)
        row = {X[i]: 1.0 for i, _ in cut if i in X}
        if row:
            rows.append((f"alt_{j}", row, "<=", float(math.floor(OVERLAP * units))))

    meta = {"priority": p.priority, "budget": B, "spendFloor": F, "maxQty": Q, "oneStore": bool(L),
            "nStores": len(store_keys), "canteenStalls": len(stalls), "nProducts": len(cands),
            "objective": p.objective,
            "index": {"x": X, "z": {f"{b}|{s}": j for (b, s), j in Z.items()}, "o": O}}
    return Model(names, lb, ub, integer, obj, rows, meta)


# --------------------------------------------------------------------------- solvers
def solver_availability():
    out = {"copt": False, "coptVersion": None, "highs": False}
    try:
        import coptpy as cp
        out["copt"] = True
        out["coptVersion"] = f"{cp.COPT.VERSION_MAJOR}.{cp.COPT.VERSION_MINOR}.{cp.COPT.VERSION_TECHNICAL}"
    except Exception:
        pass
    try:
        from scipy.optimize import milp  # noqa: F401
        out["highs"] = True
    except Exception:
        pass
    return out


class LicenceLimit(Exception):
    pass


_COPT_ENV = None


def _copt_env():
    global _COPT_ENV
    import coptpy as cp
    if _COPT_ENV is None:
        try:
            cfg = cp.EnvrConfig()
            cfg.set("nobanner", "1")
            _COPT_ENV = cp.Envr(cfg)
        except Exception:
            _COPT_ENV = cp.Envr()
    return _COPT_ENV


def solve_copt(m: Model, time_limit=20.0):
    import coptpy as cp
    env = _copt_env()
    mdl = env.createModel("nutriqo")
    mdl.setParam(cp.COPT.Param.Logging, 0)
    mdl.setParam(cp.COPT.Param.TimeLimit, time_limit)
    mdl.setParam(cp.COPT.Param.RelGap, 0.0)
    inf = cp.COPT.INFINITY
    vs = []
    for j, name in enumerate(m.names):
        vs.append(mdl.addVar(lb=m.lb[j], ub=(inf if math.isinf(m.ub[j]) else m.ub[j]),
                             vtype=cp.COPT.INTEGER if m.integer[j] else cp.COPT.CONTINUOUS, name=name))
    for name, row, sense, rhs in m.rows:
        expr = cp.quicksum(c * vs[j] for j, c in row.items())
        if sense == "<=":
            mdl.addConstr(expr <= rhs, name=name)
        elif sense == ">=":
            mdl.addConstr(expr >= rhs, name=name)
        else:
            mdl.addConstr(expr == rhs, name=name)
    mdl.setObjective(cp.quicksum(m.obj[j] * vs[j] for j in range(len(vs)) if m.obj[j]), cp.COPT.MINIMIZE)
    t0 = time.perf_counter()
    try:
        mdl.solve()
    except cp.CoptError as e:
        if "LICENSE" in str(e).upper():
            raise LicenceLimit(str(e))
        raise
    elapsed = time.perf_counter() - t0
    st = mdl.status
    status = {cp.COPT.OPTIMAL: "optimal", cp.COPT.INFEASIBLE: "infeasible",
              cp.COPT.TIMEOUT: "time_limit"}.get(st, f"status_{st}")
    try:
        has_sol = bool(mdl.getAttr("HasMipSol"))
    except Exception:
        has_sol = st == cp.COPT.OPTIMAL
    x = [v.x for v in vs] if has_sol else None
    if status == "time_limit" and has_sol:
        status = "feasible"

    def attr(name):
        try:
            return float(mdl.getAttr(name))
        except Exception:
            return None
    return {
        "solver": "COPT", "solverDetail": f"Cardinal Optimizer (COPT) {cp.COPT.VERSION_MAJOR}.{cp.COPT.VERSION_MINOR}.{cp.COPT.VERSION_TECHNICAL} via coptpy",
        "algorithm": "Branch-and-Cut (MILP)", "status": status, "x": x,
        "objective": attr("BestObj") if x is not None else None,
        "bestBound": attr("BestBnd"), "gap": attr("BestGap"), "nodes": attr("NodeCnt"),
        "time": elapsed,
    }


def solve_highs(m: Model, time_limit=20.0):
    import numpy as np
    from scipy.optimize import LinearConstraint, Bounds, milp
    from scipy.sparse import lil_matrix
    n = len(m.names)
    A = lil_matrix((max(1, len(m.rows)), n))
    lo, hi = [], []
    for i, (name, row, sense, rhs) in enumerate(m.rows):
        for j, c in row.items():
            A[i, j] = c
        lo.append(rhs if sense in (">=", "=") else -np.inf)
        hi.append(rhs if sense in ("<=", "=") else np.inf)
    if not m.rows:
        lo, hi = [-np.inf], [np.inf]
    t0 = time.perf_counter()
    res = milp(c=np.array(m.obj), integrality=np.array([1 if b else 0 for b in m.integer]),
               bounds=Bounds(np.array(m.lb), np.array(m.ub)),
               constraints=LinearConstraint(A.tocsr(), np.array(lo), np.array(hi)),
               options={"time_limit": time_limit, "mip_rel_gap": 0.0, "disp": False})
    elapsed = time.perf_counter() - t0
    status = {0: "optimal", 1: "time_limit", 2: "infeasible", 3: "unbounded"}.get(res.status, f"status_{res.status}")
    if status == "time_limit" and res.x is not None:
        status = "feasible"
    return {
        "solver": "HiGHS", "solverDetail": "HiGHS via SciPy (fallback, not COPT)",
        "algorithm": "Branch-and-Cut (MILP)", "status": status,
        "x": list(res.x) if res.x is not None else None,
        "objective": float(res.fun) if res.x is not None else None,
        "bestBound": getattr(res, "mip_dual_bound", None), "gap": getattr(res, "mip_gap", None),
        "nodes": getattr(res, "mip_node_count", None), "time": elapsed,
    }


# --------------------------------------------------------------------------- verification
def evaluate(cands, m: Model, x, p: Params):
    """Recompute the basket from the rounded solution and check every hard rule."""
    idx = m.meta["index"]["x"]
    Q, B, F = int(p.max_qty), float(p.budget), spend_floor(p)
    items, tot = [], {"cost": 0.0, "kcal": 0.0, "pro": 0.0, "fat": 0.0, "carb": 0.0, "na": 0.0, "fib": 0.0, "sug": 0.0}
    missing = {k: 0 for k in ("kcal", "pro", "fat", "carb", "na", "fib", "sug")}
    health = {"whole": 0, "neutral": 0, "treat": 0}
    cats = {c: 0 for c in CATEGORIES}
    units, score, max_q = 0, 0.0, 0
    stalls, shops, by_shop = set(), [], {}
    must, prefer = set(p.must), set(p.prefer)
    diet_bad = 0
    for q in cands:
        n = int(round(x[idx[q["id"]]]))
        if n <= 0:
            continue
        items.append({"id": q["id"], "qty": n})
        units += n
        max_q = max(max_q, n)
        tot["cost"] += n * q["p"]
        for k in missing:
            if q.get(k) is None:
                missing[k] += n
            else:
                tot[k] += n * q[k]
        hs = q.get("hs", 0) or 0
        health["whole" if hs > 0 else ("treat" if hs < 0 else "neutral")] += n
        for c in q.get("cg", []):
            cats[c] += n
        score += n * (item_value(q, p.priority) + (PREFER_BONUS if q["id"] in prefer else 0.0))
        if q.get("canteen"):
            stalls.add((q["b"], q["s"]))
        key = store_key(q)
        if key not in by_shop:
            by_shop[key] = []
            shops.append(list(key))
        by_shop[key].append((q, n))
        if q["id"] not in must and not diet_ok(q, p.diet):
            diet_bad += n
    fee = TAKEAWAY_FEE * len(stalls)
    tot["cost"] += fee
    addon_ok = all(sum(n for q, n in g if q.get("ad")) <= ADDON_RATIO * sum(n for q, n in g if is_dish(q))
                   for g in by_shop.values())
    tol = 1e-6
    ids = {it["id"]: it["qty"] for it in items}
    checks = [
        {"key": "budget", "value": tot["cost"], "max": B, "ok": tot["cost"] <= B + tol},
        {"key": "spend", "value": tot["cost"], "min": F, "ok": tot["cost"] >= F - tol},
        {"key": "qty", "value": max_q, "max": Q, "ok": max_q <= Q},
    ]
    if p.stores == 1:
        checks.append({"key": "stores", "value": len(shops), "max": 1, "ok": len(shops) <= 1})
    if p.cover and len(p.categories) >= 2:
        covered = sum(1 for c in p.categories if cats[c] > 0)
        checks.append({"key": "cover", "value": covered, "min": len(p.categories), "ok": covered == len(p.categories)})
    if p.diet != "any":
        checks.append({"key": "diet", "value": diet_bad, "max": 0, "ok": diet_bad == 0})
    checks.append({"key": "addon", "value": int(addon_ok), "min": 1, "ok": addon_ok})
    checks.append({"key": "must", "value": sum(1 for i in p.must if i in ids), "min": len(p.must),
                   "ok": all(i in ids for i in p.must)})
    checks.append({"key": "exclude", "value": sum(1 for i in ids if i in set(p.exclude)), "max": 0,
                   "ok": not any(i in set(p.exclude) for i in ids)})
    for j, cut in enumerate(p.cuts):
        lim = math.floor(OVERLAP * sum(int(n) for _, n in cut))
        shared = sum(ids.get(i, 0) for i, _ in cut)
        checks.append({"key": "overlap", "value": shared, "max": lim, "ok": shared <= lim, "ref": j})
    return {"items": items, "takeawayFee": fee, "canteenOrders": len(stalls), "totals": tot, "missing": missing,
            "units": units, "health": health, "categories": cats, "stores": shops, "score": score,
            "spendFloor": F, "checks": checks, "allOk": all(c["ok"] for c in checks)}


# --------------------------------------------------------------------------- solve pipeline
def spend_cap_floor(cap: float) -> float:
    return max(0.0, cap - max(SPEND_SLACK_MIN, SPEND_SHARE * cap))


def solve_basket(cands, p: Params, solve_fn):
    """Solve with the spend band; if no basket can reach it, first find the most that can be
    spent (S*), then use the band just below S*. Returns (result, model, params used, S* or None)."""
    m = build_model(cands, p)
    res = solve_fn(m)
    if res["x"] is not None or res["status"] != "infeasible":
        return res, m, p, None
    rs = solve_fn(build_model(cands, p.copy(objective="spend", spend_floor=0.0)))
    if rs["x"] is None:
        return res, m, p, None
    cap = math.floor(-rs["objective"] * 100 + 1e-6) / 100
    q = p.copy(spend_floor=spend_cap_floor(cap))
    m2 = build_model(cands, q)
    return solve_fn(m2), m2, q, cap


def diagnose(p: Params, solve_fn):
    """When no basket exists at all, relax one rule at a time and report which would help."""
    tests = []
    relax = []
    if p.cover and len(p.categories) >= 2:
        relax.append(("cover", {"cover": False}))
    if p.stores == 1:
        relax.append(("stores", {"stores": 0}))
    if p.diet != "any":
        relax.append(("diet", {"diet": "any"}))
    if p.categories:
        relax.append(("categories", {"categories": []}))
    if p.must:
        relax.append(("must", {"must": []}))
    for key, kw in relax:
        q = p.copy(objective="spend", spend_floor=0.0, **kw)
        try:
            c2, _, probs = filter_candidates(q)
            if probs or not c2:
                tests.append({"relax": key, "feasible": False})
                continue
            res = solve_fn(build_model(c2, q))
            tests.append({"relax": key, "feasible": res["x"] is not None})
        except Exception as e:  # pragma: no cover
            tests.append({"relax": key, "feasible": None, "error": str(e)})
    return tests


def optimize(payload: dict, prefer_solver: str = "auto"):
    p = Params.from_dict(payload)
    errs = p.validate()
    if errs:
        return {"ok": False, "errors": errs}
    p.cuts, p.spend_floor, p.objective = [], None, "score"
    cands, funnel, problems = filter_candidates(p)
    if problems:
        return {"ok": False, "errors": ["must_unavailable"], "problems": problems, "funnel": funnel}
    if not cands:
        return {"ok": False, "errors": ["no_candidates"], "funnel": funnel}

    avail = solver_availability()
    used, shortlisted, note = cands, False, None
    if avail["copt"] and prefer_solver in ("auto", "copt"):
        solve_fn = solve_copt
        try:
            res, m, pu, cap = solve_basket(used, p, solve_fn)
        except LicenceLimit:
            used, shortlisted = shortlist(cands, p, SHORTLIST_COPT)
            try:
                res, m, pu, cap = solve_basket(used, p, solve_fn)
                note = "copt_size_limited"
            except LicenceLimit:
                used, shortlisted = cands, False
                solve_fn = solve_highs
                res, m, pu, cap = solve_basket(used, p, solve_fn)
                note = "copt_unavailable"
    elif avail["highs"]:
        solve_fn = solve_highs
        res, m, pu, cap = solve_basket(used, p, solve_fn)
    else:
        return {"ok": False, "errors": ["no_solver"]}

    funnel["candidates"] = len(used)
    info = {k: v for k, v in res.items() if k != "x"}
    if note:
        info["licenceNote"] = note
    out = {"ok": True, "solver": info, "funnel": funnel, "shortlisted": shortlisted, "nCandidates": len(used),
           "modelSize": {"variables": len(m.names), "constraints": len(m.rows), "integer": sum(m.integer)},
           "meta": {k: v for k, v in m.meta.items() if k != "index"}, "spendCap": cap, "alternatives": []}
    if res["x"] is None:
        out["result"] = None
        if res["status"] == "infeasible":
            out["diagnosis"] = diagnose(p, solve_fn)
        return out
    ev = evaluate(used, m, res["x"], pu)
    if not ev["allOk"]:
        # never show a recommendation that breaks a hard rule
        out["result"] = None
        out["errors"] = ["verification_failed"]
        out["failedChecks"] = [c for c in ev["checks"] if not c["ok"]]
        return out
    out["result"] = ev
    # alternatives: each shares at most half of the units of every earlier basket
    qa, last, t_alt = pu.copy(), ev, 0.0
    for _ in range(int(p.alternatives)):
        qa.cuts = qa.cuts + [[[it["id"], it["qty"]] for it in last["items"]]]
        ma = build_model(used, qa)
        ra = solve_fn(ma)
        t_alt += ra.get("time") or 0.0
        if ra["x"] is None:
            break
        ea = evaluate(used, ma, ra["x"], qa)
        if not ea["allOk"]:
            break
        ea["solverStatus"] = ra["status"]
        out["alternatives"].append(ea)
        last = ea
    out["solver"]["altTime"] = t_alt
    return out
