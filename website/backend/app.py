"""
Nutriqo v5.0 backend (FastAPI).

    cd website
    pip install -r backend/requirements.txt
    python -m uvicorn backend.app:app --port 8000
    # then open http://localhost:8000

Serves the website from ../frontend and exposes:
    GET  /api/health     which solvers are available
    POST /api/optimize   build + solve + verify a basket and its alternatives
    POST /api/whatif     the same for several scenarios (e.g. budget ¥20 / ¥50 / ¥100)
"""
from __future__ import annotations

import sys
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

sys.path.insert(0, str(Path(__file__).resolve().parent))
import nutriqo_model as nm  # noqa: E402

FRONTEND = Path(__file__).resolve().parents[1] / "frontend"

app = FastAPI(title="Nutriqo v5.0", version="5.0.0")
# The standalone HTML file (opened from disk) may call a locally running backend.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["*"])


class WhatIf(BaseModel):
    base: dict
    scenarios: list[dict]


@app.get("/api/health")
def health():
    a = nm.solver_availability()
    return {"ok": True, "version": "5.0.0", "solvers": a,
            "primary": "COPT" if a["copt"] else ("HiGHS" if a["highs"] else None),
            "coptFreeLimit": nm.COPT_FREE_VAR_LIMIT}


@app.post("/api/optimize")
def optimize(payload: dict):
    return nm.optimize(payload)


@app.post("/api/whatif")
def whatif(body: WhatIf):
    out = []
    for sc in body.scenarios[:6]:
        merged = {**body.base, **sc}
        out.append({"scenario": sc, "response": nm.optimize(merged)})
    return {"ok": True, "runs": out}


app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")
