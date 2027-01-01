"""Generate gallery-size WebP images without replacing their full-resolution originals."""
from pathlib import Path
from hashlib import sha256
from io import BytesIO
from PIL import Image, ImageOps
import re
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
page = root / "gallery/index.html"
out = root / "assets/thumbs"
out.mkdir(exist_ok=True)
html = page.read_text(encoding="utf-8")
total_before = total_after = count = 0

def asset_path(url):
    parsed = urlsplit(url)
    if parsed.scheme or parsed.netloc or not parsed.path.startswith("/assets/"):
        return None
    path = (root / parsed.path.lstrip("/")).resolve()
    if not path.is_relative_to(root / "assets") or not path.is_file():
        return None
    return path

def attr(tag, name):
    return re.search(r'(?<![\w-])' + name + r'=(["\'])(.*?)\1', tag, re.I)

def convert(match):
    global total_before, total_after, count
    tag = match.group(0)
    src = attr(tag, "src")
    full = attr(tag, "data-full-src")
    lazy = attr(tag, "loading")
    if not src or not lazy or lazy.group(2).lower() != "lazy":
        return tag
    original = asset_path((full or src).group(2))
    if not original or original.suffix.lower() not in {".png", ".webp", ".jpg", ".jpeg"} or original.is_relative_to(out):
        return tag
    dest = out / (original.name + ".webp")
    # Existing thumbnails are valid only against the same original revision.
    original_url = (full or src).group(2)
    version = sha256(original.read_bytes()).hexdigest()[:12]
    expected_src = "/" + dest.relative_to(root).as_posix()
    if dest.is_file() and urlsplit(src.group(2)).path == expected_src and urlsplit(original_url).query == "v=" + version:
        return tag
    with Image.open(original) as im:
        if getattr(im, "is_animated", False):
            return tag
        im = ImageOps.exif_transpose(im)
        im.thumbnail((960, 960), Image.Resampling.LANCZOS)
        buf = BytesIO()
        im.save(buf, "WEBP", quality=85, method=6)
    data = buf.getvalue()
    if len(data) >= original.stat().st_size:
        # Keep the original if conversion would increase its payload.
        if urlsplit(src.group(2)).path == expected_src:
            return tag[:src.start(2)] + original_url + tag[src.end(2):]
        return tag
    if not dest.exists() or dest.read_bytes() != data:
        dest.write_bytes(data)
        count += 1
    total_before += original.stat().st_size
    total_after += len(data)
    tag = tag[:src.start(2)] + expected_src + tag[src.end(2):]
    if not full:
        tag = tag[:-1] + ' data-full-src="' + original_url + '">'
    return tag

updated = re.sub(r'<img\b[^>]*>', convert, html)
if updated != html:
    page.write_text(updated, encoding="utf-8")
print(f"Generated or refreshed {count} thumbnails: {total_before:,} -> {total_after:,} bytes")
