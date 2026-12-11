from pathlib import Path
from html.parser import HTMLParser
from PIL import Image, ImageOps
import re
page = Path("gallery/index.html")
html = page.read_text(encoding="utf-8")
out = Path("assets/thumbs")
out.mkdir(exist_ok=True)
total_before = total_after = count = 0
def convert(match):
    global total_before, total_after, count
    tag = match.group(0)
    src = re.search(r'\bsrc="(/assets/[^"]+\.(?:png|webp|jpg|jpeg))"', tag, re.I)
    if not src or 'loading="lazy"' not in tag or 'data-full-src=' in tag:
        return tag
    original = Path(src.group(1).lstrip("/"))
    dest = out / (original.name + ".webp")
    with Image.open(original) as im:
        im = ImageOps.exif_transpose(im)
        im.thumbnail((960, 960), Image.Resampling.LANCZOS)
        im.save(dest, "WEBP", quality=85, method=6)
    if dest.stat().st_size >= original.stat().st_size:
        dest.unlink()
        return tag
    total_before += original.stat().st_size
    total_after += dest.stat().st_size
    count += 1
    return tag[:src.start()] + 'src="/' + dest.as_posix() + '" data-full-src="' + src.group(1) + '"' + tag[src.end():]
updated = re.sub(r'<img\b[^>]*>', convert, html)
page.write_text(updated, encoding="utf-8")
print(f"Generated {count} thumbnails: {total_before:,} -> {total_after:,} bytes")
