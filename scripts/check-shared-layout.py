"""Guard the shared JMC header and footer against legacy style regressions."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
pages = [root / "index.html", root / "404.html", *root.glob("*/index.html"), root / "store/coming-soon/index.html"]
errors = []
for page in pages:
    s = page.read_text()
    for asset in ("jmc-header-live.css", "jmc-footer.css", "jmc-site-ui.css"):
        if len(re.findall(r'<link\b[^>]*href="/assets/' + re.escape(asset) + r'(?:\?[^"]*)?"', s)) != 1:
            errors.append(f"{page}: expected exactly one {asset} link")
    for asset in re.findall(r'<link\b[^>]*href="(/assets/[^"?]+\.css)(?:\?[^"]*)?"', s):
        if not (root / asset.lstrip("/")).is_file():
            errors.append(f"{page}: missing stylesheet {asset}")
    if re.search(r'href="/assets/jmc-header(?:-final)?\.css', s):
        errors.append(f"{page}: retired header stylesheet")
    if '<footer class="jmc-footer">' not in s or '<header class="nav">' not in s:
        errors.append(f"{page}: missing shared header/footer")
optimizer = (root / "scripts/optimize-site.py").read_text()
sources = re.search(r'^sources = (.*)$', optimizer, re.M).group(1)
import ast
for name in ast.literal_eval(sources):
    css = (root / "assets" / name).read_text()
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    if re.search(r'\.nav-links\b|\.footer(?:-inner)?\b|footer\.jmc-footer\b', css):
        errors.append(f"{name}: legacy navigation/footer selector in homepage bundle source")
if errors:
    raise SystemExit("\n".join(errors))
print(f"Shared layout checks passed for {len(pages)} pages.")
