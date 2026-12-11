"""Builds final-atlas.png: the monster pack's 32 x 32 palette plus the extra colours of the final forms.
Usage: python atlas.py <any 32px pack atlas.png> final-atlas.png"""
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
EXTRA = {
    # Solardrake
    (0, 30): 0x8f1f1c, (1, 30): 0xc98a1e, (2, 30): 0x2a2630, (3, 30): 0xe6b830, (4, 30): 0xd9661a,
    # Saguardian
    (6, 30): 0x2b7a4b, (7, 30): 0xc9a227, (8, 30): 0x9c2a66, (9, 30): 0xd9648f, (10, 30): 0xdcb93a, (11, 30): 0xcfc8b4,
    # Leviajaw
    (13, 30): 0x1f3275, (14, 30): 0x1fc7c0, (15, 30): 0xc94a3a, (16, 30): 0xcfc8b4,
}
for (x, y), c in EXTRA.items():
    im.putpixel((x, y), ((c >> 16) & 255, (c >> 8) & 255, c & 255))
im.save(sys.argv[2], optimize=True)
