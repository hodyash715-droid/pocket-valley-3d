"""Builds the app icons from a transparent creature render (tools/blender/icon.py).
Usage: python make_icon.py creature.png out_dir            (web app icons)
       python make_icon.py creature.png out_dir android    (Android launcher icons into a res/ folder)"""
import sys
from PIL import Image, ImageDraw, ImageFilter

src, out = sys.argv[1], sys.argv[2]
S = 1024
ANDROID = len(sys.argv) > 3 and sys.argv[3] == 'android'
FILL = 0.5 if ANDROID else 0.6  # an Android launcher shows only the middle two thirds

def background() -> Image.Image:
    im = Image.new('RGB', (S, S))
    px = im.load()
    top, mid, low = (255, 214, 120), (255, 170, 96), (255, 138, 92)
    for y in range(S):
        t = y / (S - 1)
        a, b, u = (top, mid, t / 0.55) if t < 0.55 else (mid, low, (t - 0.55) / 0.45)
        c = tuple(round(a[i] + (b[i] - a[i]) * u) for i in range(3))
        for x in range(S):
            px[x, y] = c
    glow = Image.new('L', (S, S), 0)
    ImageDraw.Draw(glow).ellipse((S * 0.5 - 330, S * 0.42 - 330, S * 0.5 + 330, S * 0.42 + 330), fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(70))
    im.paste((255, 247, 214), mask=glow)
    d = ImageDraw.Draw(im)
    # rolling hills of the valley
    d.ellipse((-380, 700, 560, 1500), fill=(86, 168, 74))
    d.ellipse((420, 740, 1420, 1560), fill=(67, 142, 66))
    d.ellipse((-160, 840, 1180, 1700), fill=(104, 186, 84))
    return im

def creature() -> Image.Image:
    im = Image.open(src).convert('RGBA')
    im = im.crop(im.getbbox())
    k = (S * FILL) / max(im.size)  # inside the safe zone of a maskable icon
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)

bg = background().convert('RGBA')
c = creature()
shadow = Image.new('L', (S, S), 0)
ImageDraw.Draw(shadow).ellipse((S / 2 - c.width * 0.36, 800, S / 2 + c.width * 0.36, 850), fill=110)
bg.paste((30, 70, 40), mask=shadow.filter(ImageFilter.GaussianBlur(14)))
bg.alpha_composite(c, ((S - c.width) // 2, round(S * 0.5 - c.height / 2)))
full = bg.convert('RGB')
if ANDROID:
    import os
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, S, S), radius=round(S * 0.22), fill=255)
    legacy = bg.copy(); legacy.putalpha(mask)
    for name, dp in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        d = f'{out}/mipmap-{name}'; os.makedirs(d, exist_ok=True)
        full.resize((round(108 * dp),) * 2, Image.LANCZOS).save(f'{d}/ic_launcher_foreground.png', optimize=True)
        legacy.resize((round(48 * dp),) * 2, Image.LANCZOS).save(f'{d}/ic_launcher.png', optimize=True)
    sys.exit(0)
full.resize((512, 512), Image.LANCZOS).save(f'{out}/icon-maskable-512.png', optimize=True)
full.resize((180, 180), Image.LANCZOS).save(f'{out}/apple-touch-icon.png', optimize=True)
# "any" icons: same picture with rounded corners
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, S, S), radius=round(S * 0.22), fill=255)
rounded = full.convert('RGBA'); rounded.putalpha(mask)
for size in (512, 192):
    rounded.resize((size, size), Image.LANCZOS).save(f'{out}/icon-{size}.png', optimize=True)
rounded.resize((48, 48), Image.LANCZOS).save(f'{out}/favicon.png', optimize=True)
