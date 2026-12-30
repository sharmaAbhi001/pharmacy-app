# Builds the static prototype pages. Usage: python3 build.py <assets folder>
# [[photo key WxH "alt" attrs]]  -> Unsplash photo,  [[icon name "alt"]] / [[prod name "alt"]] -> local webp
import re, sys, json, shutil, pathlib
from PIL import Image, ImageEnhance, ImageChops
here = pathlib.Path(__file__).parent; src = here/"src"; out = here/"site"; assets = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
PH = json.loads((src/"photos.json").read_text())

def photo(m):
    key, w, h, alt, attrs = m.group(1), int(m.group(2)), int(m.group(3)), m.group(4), m.group(5) or ""
    p = PH[key]; base = f"https://images.unsplash.com/{p['id']}?auto=format&fit=crop&crop={p.get('crop','faces')}&q=70"
    lazy = "" if "eager" in attrs else ' loading="lazy"'; attrs = attrs.replace("eager", "").strip()
    return (f'<img src="{base}&w={w}&h={h}" srcset="{base}&w={w}&h={h} 1x, {base}&w={w*2}&h={h*2} 2x" width="{w}" height="{h}" alt="{alt}"{lazy} decoding="async" {attrs}>')

def cut(m):
    im = Image.open(src/'shared/people'/f'{m.group(1)}.webp'); return f'<img src="/shared/people/{m.group(1)}.webp" width="{im.width}" height="{im.height}" alt="{m.group(2)}" {m.group(3)}>'

def expand(t):
    t = re.sub(r'\[\[cut (\S+) "([^"]*)"\s*([^\]]*)\]\]', cut, t)
    t = re.sub(r'\[\[photo (\S+) (\d+)x(\d+) "([^"]*)"\s*([^\]]*)\]\]', photo, t)
    t = re.sub(r'\[\[icon (\S+) "([^"]*)"\s*([^\]]*)\]\]', r'<img src="/shared/icons/\1.webp" width="160" height="160" alt="\2" \3>', t)
    return re.sub(r'\[\[prod (\S+) "([^"]*)"\s*([^\]]*)\]\]', r'<img src="/shared/products/\1.webp" width="480" height="480" alt="\2" \3>', t)

def product(p, dest):
    im = Image.open(p).convert("RGBA"); w, h = im.size
    rgb = ImageEnhance.Color(ImageEnhance.Brightness(im.convert("RGB")).enhance(1.13)).enhance(1.12); a = im.split()[3]
    # the soft shadow must fade out before it meets the edge of the picture
    ramp = Image.new("L", (w, h)); e = w*.16
    px = [min(1, max(0, min(x, w-1-x, h-1-y)/e)) for y in range(h) for x in range(w)]
    ramp.putdata([int(255*v*v*(3-2*v)) for v in px])
    soft = ImageChops.multiply(a, ramp); solid = a.point(lambda v: 255 if v > 200 else 0)
    rgb.putalpha(Image.composite(a, soft, solid)); rgb.resize((480, 480), Image.LANCZOS).save(dest, "WEBP", quality=84)

if assets:
    for d in ("icons", "products"): (out/"shared"/d).mkdir(parents=True, exist_ok=True)
    for f in (assets/"icons").glob("*.png"):
        n = f.stem.replace("_3d_medium", "").replace("_3d", "").replace("-", "_")
        if n.endswith("_default"): continue
        Image.open(f).convert("RGBA").resize((192, 192), Image.LANCZOS).save(out/"shared/icons"/f"{n}.webp", "WEBP", quality=86)
    for f in (assets/"out").glob("*.png"): product(f, out/"shared/products"/f"{f.stem}.webp")

for f in src.rglob("*"):
    if f.is_dir() or f.name == "photos.json": continue
    d = out/f.relative_to(src); d.parent.mkdir(parents=True, exist_ok=True)
    if f.suffix in (".html", ".js"): d.write_text(expand(f.read_text()))
    else: shutil.copy(f, d)
used = set(re.findall(r"/shared/((?:icons|products)/[\w]+\.webp)", " ".join(p.read_text() for p in out.rglob("*") if p.suffix in (".html", ".js"))))
print("missing:", sorted(u for u in used if not (out/"shared"/u).exists()) or "none")
