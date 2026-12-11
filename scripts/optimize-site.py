from pathlib import Path
import hashlib, re
from PIL import Image
root = Path(__file__).resolve().parents[1]
assets = root / "assets"
def version(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]
def stamp(text):
    def replace(m):
        url = m.group(1)
        file = root / url.lstrip("/")
        return url + "?v=" + version(file) if file.is_file() else m.group(0)
    return re.sub(r'(/assets/[^\s"\x27<>?#()]+\.(?:css|js|png|webp|jpg|jpeg|gif|svg|ogg|woff2))(?:\?v=[a-zA-Z0-9]+)?(?=["\x27\s)])', replace, text, flags=re.I)
with Image.open(assets / "logo.png") as original:
    for width in (360, 540, 900):
        im = original.convert("RGBA")
        im.thumbnail((width, 401), Image.Resampling.LANCZOS)
        im.save(assets / f"logo-{width}.webp", quality=90, method=6)
sources = ["jmc-home-1.css","jmc-header.css","jmc-footer.css","jmc-home-2.css","jmc-site-ui.css","jmc-home-3.css","jmc-page-transitions.css","jmc-polish.css","jmc-news.css","jmc-home-4.css","jmc-header-final.css","jmc-home-5.css"]
bundle = assets / "jmc-home-bundle.css"
# Version local image URLs before hashing the bundle.
bundle.write_text("".join("\n/* assets/" + s + " */\n" + stamp((assets / s).read_text()) + "\n" for s in sources))
# Version dynamically constructed homepage thumbnail URLs with a content manifest.
js = assets / "jmc-home.js"
s = js.read_text()
marker = "/* JMC thumbnail versions */"
s = re.sub(r'/\* JMC thumbnail versions \*/.*?/\* end JMC thumbnail versions \*/\n?', '', s, flags=re.S)
import json
manifest = {p.name: version(p) for p in sorted((assets / "thumbs").glob("*.webp"))}
s = s.replace("img.src='/assets/thumbs/'+p.src.split('/').pop()+'.webp';", "const thumb=p.src.split('/').pop()+'.webp';img.src='/assets/thumbs/'+thumb+'?v='+jmcThumbVersions[thumb];")
js.write_text(marker+"const jmcThumbVersions="+json.dumps(manifest,separators=(',',':'))+";/* end JMC thumbnail versions */\n"+s)
for page in root.rglob("*.html"):
    if ".git" in page.parts: continue
    s = page.read_text()
    if page == root / "index.html":
        s = re.sub(r'(<img src="/assets/logo\.png(?:\?v=[a-zA-Z0-9]+)?" alt="JustMineCraft")(?= width=)', r'\1 srcset="/assets/logo-360.webp 360w, /assets/logo-540.webp 540w, /assets/logo-900.webp 900w" sizes="(max-width: 500px) 72vw, 360px"', s) if 'srcset="/assets/logo-360.webp' not in s else s
        s = re.sub(r'(/assets/logo-(?:360|540|900)\.webp)(?:\?v=[a-zA-Z0-9]+)?(?= \d+w)', lambda m:m.group(1)+"?v="+version(root/m.group(1).lstrip("/")),s)
    updated = stamp(s)
    if updated != page.read_text(): page.write_text(updated)
