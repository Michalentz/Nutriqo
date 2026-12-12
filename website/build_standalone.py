"""Bundle the website into one self-contained HTML file (no Python needed to open it).

    python build_standalone.py
writes Nutriqo_v5_0_Standalone.html next to this script
"""
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
FRONT = HERE / "frontend"
OUT = HERE / "Nutriqo_v5_0_Standalone.html"

html = (FRONT / "index.html").read_text(encoding="utf-8")
css = (FRONT / "css" / "styles.css").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="css/styles.css" />', "<style>\n" + css + "\n</style>")


def inline(m):
    src, rest = m.group(1), m.group(2)
    code = (FRONT / src).read_text(encoding="utf-8")
    assert "</script" not in code.lower(), src
    return f"<script{rest}>\n{code}\n</script>"


html = re.sub(r'<script src="([^"]+)"([^>]*)></script>', inline, html)
data = (FRONT / "data" / "products.json").read_text(encoding="utf-8").replace("</", "<\\/")
html = html.replace("<!--DATA-->", '<script id="nutriqo-data" type="application/json">' + data + "</script>")
OUT.write_text(html, encoding="utf-8")
print(f"wrote {OUT} ({OUT.stat().st_size / 1e6:.2f} MB)")
