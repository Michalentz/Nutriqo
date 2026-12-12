# Nutriqo presentation

An animated HTML slide deck: 17 slides and 2 backup slides.

## Open it

Open `nutriqo-deck.html` in a browser, and keep it in this folder with `assets/` and `nutriqo-site.html`.

| Action | Control |
|---|---|
| Next | Click, or → |
| Back | Right-click, or ← |

Slide 7 starts with a QR code. Continue once more to show the live website inside the slide.

## Files

| Path | Contents |
|---|---|
| `nutriqo-deck.html` | The finished deck |
| `nutriqo-site.html` | The Nutriqo website, used by the live demo on slide 7 |
| `assets/` | Images used in the deck |
| `source/` | The editable deck (`src.html`) and its build script |
| `llm-only-test/` | Prompt, product list, LLM screenshots, and the greedy and dynamic programming scripts used to compare methods |

## Rebuild after editing

You need Node.js. Edit `source/src.html`, then run:

```
cd presentation/source
npm install
npm run build
```
