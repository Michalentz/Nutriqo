# Nutriqo

**Enter a budget. Get the best basket of campus food it can buy, chosen by mathematical optimization.**

Nutriqo is a bilingual (English / 简体中文) food optimizer for CUHK-Shenzhen. It fills a shopping basket from Tmall Campus (天猫校园), Lawson (罗森) and FamilyMart (全家) by solving a mixed-integer linear program (MILP) with [COPT](https://www.shanshu.ai/copt), the Cardinal Optimizer.

Course project for AIE1901, *AI Exploration: LLM for Optimization*.

**[Try it in your browser](https://micro-tan-cassowary-41.hostingersite.com/nutriqo-site.html)**

![Nutriqo overview page](presentation/assets/hero.jpg)

> [!IMPORTANT]
> **To run Nutriqo with COPT, get your own COPT licence.** No licence is included in this repository. Licences are personal and registered to one user, so apply for yours (free for academic users) and follow **[docs/COPT_LICENSE.md](docs/COPT_LICENSE.md)**. Never commit `license.dat`, `license.key` or your key.

## What is in this repository

| Folder | Contents |
|---|---|
| [`website/`](website/) | The Nutriqo v5.0 website, Python backend, optimization model, data and tests |
| [`presentation/`](presentation/) | The animated slide deck, its source, and the scripts behind the method comparison |
| [`docs/`](docs/) | How to get and install your own COPT licence |

## Run the website

### Quick look: no install, no licence

Download [`website/Nutriqo_v5_0_Standalone.html`](website/Nutriqo_v5_0_Standalone.html) and open it in a browser. This version uses Nutriqo's own JavaScript solver, **not COPT**.

### Full version: with COPT

You need Python 3.10 or newer and [your own COPT licence](docs/COPT_LICENSE.md).

```
git clone https://github.com/Michalentz/Nutriqo.git
cd Nutriqo/website
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.app:app --port 8000
```

Then open <http://localhost:8000>. On Windows you can double-click `website/run_nutriqo.bat` instead.

Each result names the solver that produced it: **COPT**, **HiGHS** (the fallback when COPT is unavailable) or **Nutriqo-BB** (the browser solver).

## Open the presentation

Download or clone the whole repository, then open `presentation/nutriqo-deck.html`. The deck needs the files beside it. Use the arrow keys or click to move. See [presentation/README.md](presentation/README.md).

## How it works

1. You choose a budget, food categories, diet, shops and a priority such as High Protein.
2. Nutriqo builds a MILP in which each variable is the quantity of one product.
3. The solver finds the highest-scoring basket that spends almost all of the budget without exceeding it.
4. Every basket is recalculated and checked against every rule before it is shown.

The full model, data cleaning steps and known limits are in [website/README.md](website/README.md).

## About the data

Prices and nutrition values were collected for a course project. Some are estimates, and prices may be out of date. Nutriqo is a planning aid, not medical or dietary advice. It is not affiliated with the shops or with Cardinal Operations.

## Team

Michalentz_ and three teammates.

## License

The code is released under the [MIT License](LICENSE). The licence does not cover COPT, which needs [its own licence](docs/COPT_LICENSE.md), or the shops' names, logos, product photos and other third-party material.
