"""The four families of Loftwhistle (dex 232-251). Same tools and usage as designs.py:
python castles.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hollow import *

HIP = (0, 0.4, 0.95)
NECK = 'near:Torso,Neck'
NK = (0, 0.1, 1.9)


def ring_pts(z, rx, ry, n=24, dip=0.0, y=0.06):
    """Round the neck: dip lowers the front."""
    return [(math.cos(k / n * TAU) * rx, y + math.sin(k / n * TAU) * ry, z + dip * math.sin(k / n * TAU)) for k in range(n)]


def plume(c, at, d, L, w, color, bind, anchor=None, up=FRONT, bend=(0, 0, 0), flat=0.20, rib=None, ring=8):
    """One feather."""
    at, d, b = Vector(at), Vector(d).normalized(), Vector(bend) * L
    pts = [at, at + d * L * 0.5 + b * 0.35, at + d * L + b]
    c.add(sweep(pts, feather(w), flat=flat, up=up, ring=ring, samples=4, name='feather'), color, bind, anchor=anchor)
    if rib: n = Vector(up).normalized() * w * flat * 0.9; c.add(sweep([p + n for p in (at, pts[1], at.lerp(pts[2], 0.88) + b * 0.08)], [w * 0.10, w * 0.08, w * 0.02], ring=5, samples=3, name='rib'), rib, bind, anchor=anchor)


def ruff(c, z, r, n, L, w, color, color2=None, bind=NECK, anchor=NK, out=0.75, rows=1, dip=0.04, front=1.0, dz=0.10):
    """Rings of feathers round the neck that lie on one another like tiles."""
    for j in range(rows):
        for k in range(n):
            a = (k + 0.5 * (j % 2)) / n * TAU; q = r * (1 + 0.10 * (rows - 1 - j)); d = Vector((math.cos(a), math.sin(a), 0)); f = front if d.y < -0.4 else 1.0
            p = Vector((d.x * q, 0.06 + d.y * q, z - dz * (rows - 1 - j) + dip * d.y)); plume(c, p, d * out - Z, L * f * (0.9 + 0.2 * rnd(k, j)), w, color2 if color2 and (rows - 1 - j) % 2 else color, bind, anchor, up=d + Z * out * 0.6, bend=(-d.x * 0.12, -d.y * 0.12, 0), flat=0.26)


# ================================================================================================ griffins
def bird_wing(c, s, root, elbow, wrist, n, L0, L1, w, cols, bind=TORSO, anchor=AN, fan=1.9, cover='cover', bone='fur', r=0.10, back=0.25, start=0.35):
    """A wing on the back, half open. cols = feathers from the tip inwards; two rows of small ones lie over their roots."""
    P = [Vector((p[0] * s, p[1], p[2])) for p in (root, elbow, wrist)]; path = [q for _, q in spline(P, 12)]; m = len(path) - 1
    c.add(sweep(P, [r, r * 0.92, r * 0.62], flat=0.8, up=FRONT, ring=11, samples=6, name='wing'), bone, bind, anchor=anchor)
    out = (P[2] - P[1]).normalized()
    def ray(t):   # out over the wrist, then round and down
        a = start - fan * t; h = Vector((out.x * s, 0, out.z)).normalized(); b = math.atan2(h.z, h.x) + a; return Vector((math.cos(b) * s, back * (0.3 + t * 0.7), math.sin(b))).normalized()
    for k in range(n):
        t = k / (n - 1); base = path[int(m * (1 - t * 0.92))]; plume(c, base + Y * (0.015 + 0.016 * k), ray(t), lerp(L0, L1, t ** 0.8), w, cols[k % len(cols)], bind, anchor, up=(0.15 * s, -1, 0.1), bend=(0, 0.06, -0.10 * (1 - t)), rib=None)
    for row, (f, q, off) in enumerate(((0.52, 0.86, 0.045), (0.30, 0.74, 0.085))):
        for k in range(n):
            t = (k + 0.35 * row) / (n - 0.6); base = path[int(m * max(0, 1 - t * 0.95))]; plume(c, base - Y * off, ray(min(1, t)), lerp(L0, L1, t) * f, w * q, cover if row == 0 else bone, bind, anchor, up=(0.15 * s, -1, 0.1), bend=(0, 0.04, 0), ring=7)


def beak(c, y, z, L, r, color='beak', bind=HEAD, dark='nostril', cere=None, low=True):
    """A hooked bill."""
    c.add(sweep([(0, y + 0.16, z), (0, y - L * 0.38, z + 0.045), (0, y - L * 0.82, z - 0.02), (0, y - L * 1.02, z - 0.16), (0, y - L * 0.98, z - 0.26)], [r * 1.02, r * 0.92, r * 0.62, r * 0.32, 0.008], flat=0.95, up=Z, ring=14, samples=5, name='bill'), color, bind)
    if low: c.add(sweep([(0, y + 0.10, z - r * 0.62), (0, y - L * 0.34, z - r * 0.80), (0, y - L * 0.66, z - r * 0.88)], [r * 0.78, r * 0.60, 0.02], flat=0.55, up=Z, ring=12, samples=4, name='bill'), color, bind)
    if cere: ball_at(c, (0, y + 0.01, z + 0.01), r * 1.06, cere, bind, (1.06, 0.72, 1.0), 'cere', seg=14, rings=9)
    for s in (1, -1): ball_at(c, (r * 0.62 * s, y - L * 0.34, z + r * 0.62), r * 0.13, dark, bind, (1, 1.7, 0.8), 'nostril', seg=7, rings=5)


def talons(c, r=0.050, L=0.30, color='claw', skin='leg', thumb=True):
    """Hands of an eagle."""
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); o = Vector((1.62 * s, 0.17, 1.83)); ball_at(c, o, 0.185, skin, B, (1, 0.9, 1), 'palm', anchor=an, seg=14, rings=9)
        for k in range(4 if thumb else 3):
            a = (k - 1) * 0.72; d = Vector((math.cos(a) * s, -0.25, math.sin(a))).normalized() if k < 3 else Vector((0.15 * s, -1, -0.5)).normalized(); p = o + d * 0.12
            q = p + d * L * 0.62 - Y * 0.02; c.add(sweep([p, p + d * L * 0.32 + Z * 0.015, q], [r * 1.25, r * 1.15, r * 1.05], ring=8, samples=3, name='toe'), skin, B, anchor=an); ball_at(c, p + d * L * 0.33, r * 1.32, skin, B, name='joint', anchor=an, seg=8, rings=6)
            c.add(sweep([q - d * 0.02, q + d * L * 0.30 - Y * L * 0.10, q + d * L * 0.42 - Y * L * 0.42], horn(r * 1.02), ring=7, samples=4, name='claw'), color, B, anchor=an)


def lion_feet(c, k=1.0, color='fur', claw='claw'):
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:Foot.' + side; ball_at(c, (0.36 * s, -0.10, 0.12 * k), 0.23 * k, color, B, (0.95, 1.45, 0.56), 'foot', seg=16, rings=9)
        for i in range(3): x = (0.36 + (i - 1) * 0.125 * k) * s; ball_at(c, (x, -0.36 * k, 0.085 * k), 0.085 * k, color, B, (1, 1.1, 0.95), 'toe', seg=9, rings=7); c.add(sweep([(x, -0.42 * k, 0.09 * k), (x, -0.50 * k, 0.05 * k), (x, -0.52 * k, 0.02)], horn(0.030 * k), ring=6, samples=2, name='claw'), claw, B)


def lion_tail(c, L=1.0, r=0.060, tuft=0.17, color='fur', tip='tip', tip2=None):
    P = [(0, 0.42, 0.95), (0.05, 0.42 + 0.34 * L, 0.80), (0.16, 0.42 + 0.66 * L, 0.98 + 0.12 * L), (0.10, 0.42 + 0.72 * L, 1.10 + 0.52 * L), (-0.04, 0.42 + 0.60 * L, 1.14 + 0.82 * L)]
    c.add(sweep(P, [r * 1.5, r * 1.1, r, r * 0.92, r * 0.9], ring=9, samples=6, name='tail'), color, HIPS, anchor=HIP)
    o = Vector(P[-1])
    for k, d in enumerate(fib(13, 0.5)): e = (d * 0.75 + Vector((-0.25, -0.25, 1))).normalized(); c.add(sweep([o - e * 0.04, o + e * tuft * 0.8 + d * 0.03, o + e * tuft * 1.9], horn(tuft * 0.36), flat=0.8, ring=7, samples=3, name='tuft'), tip if k % 3 or not tip2 else tip2, HIPS, anchor=HIP)


def griffin_head(c, iris='#c8861e', big=1.0, bill=0.40, r=0.165, ears=0.42, crest=5, brow='face2', crestL=0.42):
    b = big; ce = Vector((0, 0.04, 2.46)); rad = (0.52 * b, 0.51 * b, 0.48 * b); ball_at(c, ce, 1.0, 'face', HEAD, rad, 'skull', seg=24, rings=14)
    beak(c, -0.44 * b, 2.40, bill, r * b, cere='cere')
    for s in (1, -1):
        # ears of a big cat, made of feathers
        for k in range(3): a = (k - 1) * 0.30; plume(c, (0.33 * s * b, 0.08 + 0.03 * k, 2.80 * 1.0), (0.42 * s + 0.35 * a * s, 0.20, 1.0 - 0.25 * abs(a)), ears * (1.0 - 0.18 * abs(k - 1)), 0.080, 'tip' if k == 1 else 'fur', HEAD, HA, up=(0.2 * s, -1, 0.3), bend=(0.05 * s, 0.10, 0), flat=0.30)
        # feathers of the cheek
        for k in range(5): e = -0.55 + 0.24 * k; p = on(ce, rad, 1.18 * s, e, 0.97); plume(c, p, (0.55 * s, 0.75, -0.50 + 0.16 * k), 0.30 * b, 0.085, 'face' if k % 2 else 'face2', HEAD, None, up=(s, -0.4, 0), flat=0.28)
        if brow: c.add(sweep([(0.09 * s, -0.500 * b, 2.625), (0.25 * s, -0.47 * b, 2.745), (0.46 * s, -0.26 * b, 2.775)], [0.03, 0.062, 0.012], flat=0.55, up=FRONT, ring=8, name='brow'), brow, HEAD)
    for k in range(crest):   # from the brow over the head to the nape
        t = k / max(1, crest - 1); a = -0.25 + 1.75 * t; p = ce + Vector((0, rad[1] * math.sin(a), rad[2] * math.cos(a))) * 0.97; plume(c, p, (0, 0.55 + math.sin(a), 0.90 * math.cos(a) + 0.35), crestL * (0.75 + 0.45 * math.sin(math.pi * min(1, t + 0.2))), 0.085, 'tip' if k % 2 == 0 else 'tip2', HEAD, HA, up=X, bend=(0, 0.16, -0.12), flat=0.34)
    new_eyes(c, (0.225 * b, -0.440 * b, 2.565), 0.138, 0.36, iris, big=0.82, lid='face2' if brow else None)


def griffin_body(c, big=1.0, r=0.20, cuff=True):
    frog_base(c, 'fur', 'cream', wide=0.82)
    c.scale((1.04 * big, 1.06 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, color='fur', r=r, paw=0.16, foot='fur')
    for s, side in ((1, 'L'), (-1, 'R')):   # the arm is a lion's as far as the elbow, then a bird's
        B, an = arm(s, side); c.add(sweep([(1.18 * s, 0.17, 1.83), (1.40 * s, 0.17, 1.83), (1.58 * s, 0.17, 1.83)], [r * 1.05, 0.135, 0.125], ring=12, samples=3, name='leg'), 'leg', B, anchor=an)
        if cuff:
            for k in range(9): a = k / 9 * TAU; d = Vector((0, math.cos(a), math.sin(a))); plume(c, Vector((1.04 * s, 0.17, 1.83)) + d * r * 0.92, Vector((s, 0, 0)) + d * 0.24, 0.30, 0.085, 'cream' if k % 2 else 'cover', B, an, up=d, flat=0.30)


def crestling(c):
    colors(c, fur='#e9d3a2', face='#fbf5e6', face2='#f0e4c8', cream='#fdf8ec', tip='#3a62b0', tip2='#6f93d4', beak='#f0a63a', cere='#f7c65c', nostril='#6a4420', leg='#f0a63a', claw='#4a3a34', cheek='#f3a48c', cover='#f6ead0')
    chicken_ball(c, 'fur')
    eyes(c, *HEN_EYES, iris='#8a5a1e', big=0.84)
    ball_at(c, (0, -0.24, 0.66), 0.66, 'face', BLOB, (1.13, 0.96, 1.0), 'face', seg=22, rings=13)
    beak(c, -0.80, 0.66, 0.24, 0.125, bind=BLOB, cere='cere')
    for s in (1, -1):
        for k in range(3): a = (k - 1) * 0.34; plume(c, (0.50 * s, 0.10 + 0.03 * k, 1.34), (0.45 * s + a * 0.4 * s, 0.15, 1.0 - 0.2 * abs(a)), 0.42 - 0.07 * abs(k - 1), 0.095, 'tip' if k == 1 else 'fur', TOP, None, up=(0.2 * s, -1, 0.3), bend=(0.08 * s, 0.10, 0), flat=0.32)
        ball_at(c, on((0, -0.24, 0.66), (0.745, 0.63, 0.66), 0.86 * s, -0.16, 1.0), 0.10, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.76 * s, -0.62, 0))
        for k in range(5): t = k / 4; plume(c, (0.80 * s, 0.05 + 0.10 * k, 0.92 - 0.05 * k), (0.62 * s, 0.75, 0.55 - 0.85 * t), 0.46 - 0.05 * k, 0.10, ('tip', 'fur', 'cover')[k % 3], 'near:Body,Head', None, up=(s, -0.35, 0.1), bend=(0.02 * s, 0.05, 0), flat=0.26)
        for k in range(3): c.add(sweep([(0.34 * s, -0.40, 0.10), ((0.24 + 0.12 * k) * s, -0.62, 0.06), ((0.22 + 0.14 * k) * s, -0.74, 0.02)], [0.062, 0.050, 0.016], ring=7, samples=3, name='toe'), 'leg', 'near:Body')
        ball_at(c, (0.36 * s, -0.34, 0.12), 0.13, 'leg', 'near:Body', (1, 1.1, 0.8), 'foot', seg=12)
    for k in range(4): plume(c, (0, -0.24 + 0.20 * k, 1.50 - 0.04 * k * k), (0, 0.55 + 0.2 * k, 1.0 - 0.18 * k), 0.40 - 0.03 * k, 0.095, 'tip' if k % 2 == 0 else 'tip2', TOP, (0, 0, 1.4), up=X, bend=(0, 0.16, -0.1), flat=0.34)
    c.add(sweep([(0, 0.82, 0.52), (0.05, 1.10, 0.50), (0.08, 1.30, 0.72), (0.02, 1.30, 0.98)], [0.075, 0.062, 0.058, 0.055], ring=9, samples=5, name='tail'), 'fur', 'near:Body')
    for k, d in enumerate(fib(11, 0.5)): e = (d * 0.8 + Vector((-0.1, -0.1, 1))).normalized(); o = Vector((0.02, 1.30, 0.98)); c.add(sweep([o - e * 0.03, o + e * 0.12, o + e * 0.28], horn(0.062), flat=0.8, ring=7, samples=3, name='tuft'), 'tip', 'near:Body')


def gryflet(c):
    colors(c, fur='#dcbb7c', face='#faf3e2', face2='#e9d9b6', cream='#fbf2dc', tip='#3560b4', tip2='#6b90d6', beak='#eda030', cere='#f5c050', nostril='#5f3c1c', leg='#eda030', claw='#3f322c', cover='#f3e4c2')
    griffin_body(c); griffin_head(c, brow=None, crest=4, ears=0.40); talons(c, 0.046, 0.27); lion_feet(c, 0.95); lion_tail(c, 0.85, 0.056, 0.15)
    ruff(c, 1.98, 0.40, 14, 0.34, 0.115, 'face', 'face2', rows=2)
    for s in (1, -1): bird_wing(c, s, (0.22, 0.42, 1.80), (0.52, 0.62, 2.16), (0.92, 0.70, 2.20), 7, 0.62, 0.42, 0.115, ('tip', 'cover', 'fur'), r=0.080, fan=1.7)


def gryphant(c):
    colors(c, fur='#cc9f58', face='#f8f0dc', face2='#d9c296', cream='#f8ecd0', tip='#2e56ac', tip2='#5f86d2', beak='#e8982a', cere='#f2ba48', nostril='#55361a', leg='#e8982a', claw='#332824', cover='#efdcb0', gold='#ecb53c')
    griffin_body(c, 1.08, r=0.22); griffin_head(c, '#d88a1c', big=1.04, bill=0.44, r=0.172, ears=0.50, crest=6, crestL=0.50); talons(c, 0.054, 0.32); lion_feet(c, 1.08); lion_tail(c, 1.0, 0.064, 0.19, tip2='tip2')
    ruff(c, 2.00, 0.44, 16, 0.42, 0.125, 'face', 'face2', rows=3)
    for s in (1, -1): bird_wing(c, s, (0.24, 0.44, 1.82), (0.66, 0.72, 2.40), (1.28, 0.80, 2.60), 10, 0.98, 0.56, 0.130, ('tip', 'fur', 'tip2', 'cover'), r=0.095, fan=2.0)
    # a small shield of gold on the breast: the feather of the castle
    p, nn = torso(c, 0, 1.36, 0.05); crest_plate(c, p, nn, 0.26)


def crest_plate(c, p, nn, s, rim='gold', field='tip', charge='gold', bind=TORSO, anchor=CHEST):
    """A coat of arms: a shield with a feather on it."""
    pts = [(-0.80, 0.92), (0, 1.0), (0.80, 0.92), (0.82, 0.10), (0.60, -0.45), (0, -1.05), (-0.60, -0.45), (-0.82, 0.10)]; nn, u, v = frame(nn)
    c.add(lay(outline([(x * s * 1.16, y * s * 1.14) for x, y in pts], s * 0.20, 'shield', bevel=s * 0.05), p, u, v, nn), rim, bind, anchor=anchor); c.add(lay(outline([(x * s, y * s) for x, y in pts], s * 0.20, 'shield', bevel=s * 0.04), p + nn * s * 0.05, u, v, nn), field, bind, anchor=anchor)
    q = p + nn * s * 0.17; plume(c, q - v * s * 0.62 - u * s * 0.12, v + u * 0.16, s * 1.30, s * 0.26, charge, bind, anchor, up=nn, flat=0.22)


def trumpet(c, pts, r, bell, color, bind, anchor):
    c.add(sweep(pts, [r, r, r * 1.1, r * 1.5], ring=10, samples=6, name='trumpet'), color, bind, anchor=anchor); d = (Vector(pts[-1]) - Vector(pts[-2])).normalized()
    turned(c, Vector(pts[-1]) - d * 0.02, d, [(r * 1.5, 0), (r * 2.0, 0.10), (bell * 0.7, 0.20), (bell, 0.27), (bell * 0.96, 0.285), (r * 1.4, 0.10)], color, bind, anchor, seg=18, name='bell')


def heraldryx(c):
    colors(c, fur='#b98842', face='#f6ecd4', face2='#c6a76c', cream='#f4e6c4', tip='#284c9e', tip2='#4f78c8', beak='#e08e22', cere='#eeb03c', nostril='#4a2e16', leg='#dc8c24', claw='#2a201d', cover='#e8cf98', gold='#efb636', cloth='#284c9e', cloth2='#f3e6c6', red='#a8323c')
    griffin_body(c, 1.14, r=0.235); griffin_head(c, '#e8941c', big=1.07, bill=0.48, r=0.182, ears=0.62, crest=7, crestL=0.62); talons(c, 0.060, 0.36); lion_feet(c, 1.16); lion_tail(c, 1.15, 0.070, 0.22, tip2='tip2')
    ruff(c, 2.03, 0.48, 18, 0.48, 0.130, 'face', 'face2', rows=3)
    for s, side in ((1, 'L'), (-1, 'R')):
        bird_wing(c, s, (0.26, 0.46, 1.84), (0.78, 0.80, 2.62), (1.55, 0.88, 2.92), 12, 1.22, 0.66, 0.140, ('tip', 'tip', 'fur', 'cover'), r=0.105, fan=2.1)
        B, an = arm(s, side); put(c.add(torus(0.185, 0.045, 'ring', seg=18, ring=7), 'gold', B, anchor=an), (1.40 * s, 0.17, 1.83), X)
    # a tabard, and a trumpet with a banner carried on the back
    p, nn = torso(c, 0, 1.30, 0.07)
    for k in range(5): a = (k - 2) * 0.20; q, m = torso(c, a, 1.66, 0.05); w, mm = torso(c, a, 0.86, 0.10); c.add(sweep([q, q.lerp(w, 0.5) + m * 0.10, w - Z * 0.10], [0.080, 0.095, 0.105], flat=0.22, up=m, ring=8, samples=4, name='tabard'), 'cloth' if k % 2 == 0 else 'cloth2', TORSO, anchor=CHEST)
    crest_plate(c, p + nn * 0.09 + Z * 0.08, nn, 0.21, field='red')
    trumpet(c, [(-0.62, 0.62, 1.02), (-0.20, 0.72, 1.62), (0.10, 0.74, 2.20), (0.34, 0.70, 2.72)], 0.042, 0.20, 'gold', BACKB, AN)


def sovrynx(c):
    colors(c, fur='#d2a75c', face='#fffaf0', face2='#dcc492', cream='#fbf0d6', tip='#23459a', tip2='#4c78d0', beak='#e69a24', cere='#f4bc46', nostril='#4a2e16', leg='#e0942a', claw='#2a201d', cover='#fff6e2', gold='#f2ba3a', gem='#c8323e', cloth='#1f3c88', cloth2='#fdf6e6', wind='#a9d2ee')
    griffin_body(c, 1.20, r=0.25); griffin_head(c, '#ffa81e', big=1.10, bill=0.50, r=0.190, ears=0.66, crest=0); talons(c, 0.064, 0.38); lion_feet(c, 1.22); lion_tail(c, 1.3, 0.074, 0.26, tip2='wind')
    # the crown of the wind: a circlet with tall feathers that lean the same way
    at = Vector((0, 0.09, 2.86)); turned(c, at, (0, 0.10, 1), [(0.40, -0.06), (0.43, -0.05), (0.45, 0.10), (0.41, 0.10), (0.38, 0.0)], 'gold', HEAD, HA, seg=26, name='crown')
    for k in range(11):
        a = k / 11 * TAU - math.pi / 2; d = Vector((math.cos(a), math.sin(a), 0)); L = 0.72 - 0.20 * (0.5 + 0.5 * d.y); plume(c, at + d * 0.40 + Z * 0.05, d * 0.30 + Z + Y * 0.18, L, 0.090, ('cover', 'tip', 'wind')[k % 3], HEAD, HA, up=d, bend=(0.10, 0.12, -0.04), flat=0.28); ball_at(c, at + d * 0.445 + Z * 0.03, 0.036, 'gem' if k % 2 == 0 else 'cover', HEAD, name='gem', anchor=HA, seg=8, rings=6)
    ruff(c, 2.05, 0.51, 20, 0.54, 0.135, 'face', 'face2', rows=4, dz=0.09)
    for s, side in ((1, 'L'), (-1, 'R')):
        bird_wing(c, s, (0.27, 0.47, 1.86), (0.92, 0.84, 2.82), (1.80, 0.92, 3.22), 14, 1.45, 0.74, 0.150, ('tip', 'tip', 'wind', 'cover'), r=0.115, fan=2.15)
        B, an = arm(s, side)
        for x in (1.34, 1.48): put(c.add(torus(0.190, 0.040, 'ring', seg=18, ring=7), 'gold', B, anchor=an), (x * s, 0.17, 1.83), X)
        Bs, ans = shoulder(s, side); turned(c, (0.64 * s, 0.14, 1.98), (0.45 * s, 0, 1), [(0.33, -0.12), (0.36, 0.0), (0.27, 0.13), (0.10, 0.20), (0.01, 0.21)], 'gold', Bs, ans, seg=20, name='pad'); ball_at(c, Vector((0.64 * s, 0.14, 1.98)) + Vector((0.45 * s, 0, 1)).normalized() * 0.20, 0.07, 'gem', Bs, name='gem', anchor=ans, seg=9, rings=6)
        # curls of wind on the hips
        P, N = [], None
        for k in range(15): t = k / 14; an_ = t * TAU * 1.35; q = 0.20 * (1 - t * 0.82); p, nn = torso(c, (1.28 + q * math.cos(an_) * 1.9) * s, 1.30 + q * math.sin(an_) * 1.05, 0.015); P.append(p)
        c.add(sweep(P, lambda t: 0.034 * (1 - 0.6 * t), ring=6, samples=2, name='curl'), 'wind', BACKB, anchor=AN)
    girdle(c, (0, 0.05, 1.00), 0.055, 'gold', 'near:Hips,Abdomen', n=24, lift=0.03, flat=0.8)
    p, nn = torso(c, 0, 1.34, 0.08); crest_plate(c, p, nn, 0.29)


# ================================================================================================ frost dragons
def sheet(c, root, tips, color, rib, bind, anchor, r=0.045, sag=0.20, thick=0.030, tipc=None, n=5, m=6):
    """A skin of ice between fingers of ice: a dragon's wing."""
    root = Vector(root); T = [Vector(t) for t in tips]; V_, F_ = [], []
    for i in range(len(T) - 1):
        s0 = len(V_)
        for a in range(n + 1):
            for b in range(m + 1): u, v = a / n, b / m; e = T[i].lerp(T[i + 1], u) - root; V_.append(root + e * v * (1 - sag * math.sin(math.pi * u) * v) + Vector((0, 0.05 * math.sin(math.pi * u) * v, 0)))
        for a in range(n):
            for b in range(m): q = s0 + a * (m + 1) + b; F_.append((q, q + 1, q + m + 2, q + m + 1))
    ob = mesh_obj('skin', V_, F_); mod(ob, 'SOLIDIFY', thickness=thick, offset=0); c.add(ob, color, bind, anchor=anchor)
    for t in T: c.add(sweep([root, root.lerp(t, 0.5) + Vector((0, -0.02, 0.03)), t, t + (t - root).normalized() * 0.10], [r * 1.3, r, r * 0.55, 0.004], ring=7, samples=4, name='finger'), rib, bind, anchor=anchor)


def shards(c, at, d, n, L, r, color, bind, anchor=None, spread=0.5, seed=0.0, color2=None, facets=6):
    """A tuft of ice crystals."""
    at = Vector(at); nn, u, v = frame(d, up=Y)
    for k in range(n):
        a = k * 2.4 + seed; q = 0 if k == 0 else spread * (0.6 + 0.5 * rnd(k, seed)); e = (nn + (u * math.cos(a) + v * math.sin(a)) * q).normalized(); put(c.add(crystal(L * (1.0 if k == 0 else 0.45 + 0.35 * rnd(k, seed + 1)), r * (1.0 if k == 0 else 0.72), facets=facets, tip=0.42), color2 if color2 and k % 2 else color, bind, anchor=anchor), at - e * r * 0.5 + (e - nn * e.dot(nn)) * r * 0.9, e, roll=k)


def snowflake(c, at, n, s, color, bind, anchor=None, r=0.016):
    at = Vector(at); nn, u, v = frame(n)
    for k in range(6):
        a = k / 6 * TAU; d = u * math.sin(a) + v * math.cos(a); e = nn.cross(d); c.add(sweep([at, at + d * s], [r * 1.2, r * 0.8], ring=5, samples=1, name='flake'), color, bind, anchor=anchor)
        for q in (0.52, 0.80):
            for g in (1, -1): c.add(sweep([at + d * s * q, at + d * s * (q + 0.20) + e * g * s * 0.20], [r, r * 0.6], ring=5, samples=1, name='flake'), color, bind, anchor=anchor)
    ball_at(c, at, r * 2.0, color, bind, (1, 1, 0.6), 'flake', anchor=anchor, seg=8, rings=6, d=nn)


def frost_head(c, iris='#2f86c8', big=1.0, snout=0.40, horns=((0.55, 0.075),), brow=None, frill=3, beard=0, fangs=0.0):
    b = big; ce = Vector((0, 0.04, 2.47)); rad = (0.53 * b, 0.51 * b, 0.47 * b); ball_at(c, ce, 1.0, 'skin', HEAD, rad, 'skull', seg=24, rings=14); y = lambda t: -0.22 - t * (0.32 + snout) * b
    c.add(sweep([(0, y(0), 2.38), (0, y(0.45), 2.36), (0, y(0.82), 2.35), (0, y(1.0), 2.36)], [0.42 * b, 0.315 * b, 0.245 * b, 0.165 * b], flat=0.82, up=Z, ring=18, samples=5, name='snout'), 'skin', HEAD)
    c.add(sweep([(0, y(0.1), 2.26), (0, y(0.5), 2.22), (0, y(0.88), 2.235)], [0.33 * b, 0.27 * b, 0.17 * b], flat=0.60, up=Z, ring=16, samples=4, name='jaw'), 'belly', HEAD)
    for s in (1, -1):
        ball_at(c, (0.085 * s, y(1.03), 2.44), 0.030, 'dark', HEAD, (1, 1, 0.8), 'nostril', seg=8, rings=5)
        c.add(sweep([(0.0, y(1.05), 2.285), (0.14 * s * b, y(0.90), 2.27), (0.27 * s * b, y(0.48), 2.285), (0.36 * s * b, y(0.12), 2.335)], [0.012, 0.018, 0.018, 0.006], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        ball_at(c, on(ce, rad, 0.98 * s, -0.16, 0.985), 0.085, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.8 * s, -0.56, -0.1))
        for L, r in horns[:1]: P = [(0.27 * s * b, 0.10, 2.84), (0.40 * s * b, 0.28, 3.00 + L * 0.30), (0.50 * s * b, 0.52, 3.02 + L * 0.62), (0.52 * s * b, 0.60, 3.02 + L * 1.05)]; c.add(sweep(P, horn(r * 1.5, 0.7), ring=7, samples=6, name='horn', sharp=25), 'ice', HEAD, anchor=HA)
        for i, (L, r) in enumerate(horns[1:]): P = [(0.45 * s * b, 0.10 + 0.10 * i, 2.70 - 0.16 * i), (0.68 * s * b, 0.26 + 0.10 * i, 2.74 - 0.14 * i), ((0.70 + L * 0.55) * s, 0.48, 2.82 + L * 0.5 - 0.2 * i)]; c.add(sweep(P, horn(r * 1.4, 0.7), ring=7, samples=5, name='horn', sharp=25), 'ice', HEAD, anchor=HA)
        for k in range(frill): a = 0.20 - 0.42 * k; p = on(ce, rad, 1.45 * s, a, 0.95); put(c.add(crystal(0.36 - 0.05 * k, 0.062, facets=5, tip=0.55), 'ice2' if k % 2 else 'ice', HEAD, anchor=HA), p, (0.85 * s, 0.62, a * 0.9 + 0.1), roll=k)
        if brow: c.add(sweep([(0.09 * s, -0.50 * b, 2.66), (0.25 * s, -0.47 * b, 2.755), (0.45 * s, -0.24 * b, 2.77)], [0.030, 0.062, 0.012], flat=0.6, up=FRONT, ring=7, name='brow'), brow, HEAD)
        if fangs: c.add(sweep([(0.13 * s * b, y(0.86), 2.27), (0.14 * s * b, y(0.89), 2.27 - fangs)], horn(0.034), ring=7, samples=2, name='fang'), 'ice', HEAD)
    for k in range(beard): x = (k - (beard - 1) / 2) * 0.095; c.add(sweep([(x, y(0.72) + abs(x) * 0.6, 2.13), (x, y(0.70) + abs(x) * 0.6 + 0.02, 2.13 - (0.44 - 1.2 * abs(x)))], horn(0.046, 0.8), ring=6, samples=2, name='icicle', sharp=25), 'ice' if k % 2 else 'ice2', HEAD, anchor=(0, y(0.7), 2.2))
    new_eyes(c, (0.225 * b, -0.450 * b, 2.590), 0.140, 0.33, iris, big=0.84, slit=True, lid='skin2' if brow else None)


def frost_body(c, big=1.0, r=0.21, paw=0.235, clawr=0.045, foot=1.0):
    frog_base(c, 'skin', None, wide=0.86); c.scale((1.05 * big, 1.08 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='skin', r=r, paw=paw, claws='ice', clawr=clawr, foot='skin'); c.belly = (0.46, 0.33, 0.56)
    for k in range(7):   # plates down the front
        z = 1.86 - 0.165 * k; w = 0.30 + 0.12 * math.sin(math.pi * (k + 1) / 8); pts = [torso(c, a, z, 0.018)[0] for a in (-w * 1.9, -w, 0, w, w * 1.9)]; c.add(sweep(pts, [0.035, 0.085, 0.098, 0.085, 0.035], flat=0.42, up=FRONT, ring=9, samples=4, name='plate'), 'belly' if k % 2 else 'belly2', TORSO, anchor=(0, -0.1, 1.45))


def frost_tail(c, L=1.0, r=0.20, fan=5, size=0.42, spikes=5):
    P = [Vector((0, 0.36, 0.86)), Vector((0, 0.36 + 0.42 * L, 0.56)), Vector((0.10, 0.36 + 0.86 * L, 0.42)), Vector((0.22, 0.36 + 1.20 * L, 0.58)), Vector((0.24, 0.36 + 1.34 * L, 0.86))]
    c.add(sweep(P, [r * 1.35, r, r * 0.72, r * 0.48, r * 0.30], ring=13, samples=6, name='tail'), 'skin', HIPS, anchor=HIP); path = [q for _, q in spline(P, 10)]
    for k in range(spikes): i = int((k + 0.8) / (spikes + 0.6) * (len(path) - 2)); d = (path[i + 1] - path[i]).normalized(); up = (Z - d * d.z).normalized(); t = i / len(path); put(c.add(crystal(0.24 - 0.10 * t, 0.055, facets=5, tip=0.5), 'ice' if k % 2 else 'ice2', HIPS, anchor=HIP), path[i] + up * r * lerp(1.2, 0.35, t) * 0.85, up + d * 0.55)
    e = P[-1]
    for k in range(fan): a = (k - (fan - 1) / 2) * 0.46; put(c.add(crystal(size * (1 - 0.16 * abs(k - (fan - 1) / 2)), 0.080, facets=5, tip=0.45), 'ice' if k % 2 == 0 else 'ice2', HIPS, anchor=HIP), e - Z * 0.03, (math.sin(a), 0.25, math.cos(a)))


def spine(c, n, L, r, z0=2.02, z1=1.02):
    for k in range(n): t = k / max(1, n - 1); p, nn = torso(c, math.pi, lerp(z0, z1, t)); put(c.add(crystal(L * (0.72 + 0.5 * math.sin(math.pi * (0.25 + t * 0.6))), r, facets=5, tip=0.5), 'ice' if k % 2 else 'ice2', BACKB, anchor=AN), p - nn * 0.04, nn + Z * 0.75)


def ice_wing(c, s, root, tips, r=0.05, **k): sheet(c, (root[0] * s, root[1], root[2]), [(x * s, y, z) for x, y, z in tips], 'wing', 'ice', TORSO, AN, r=r, **k)


def snow_collar(c, z, rx, ry, r, n=20, seed=0.0, bind=NECK, anchor=NK, colors_=('snow', 'snow2'), dip=0.03):
    for k, p in enumerate(ring_pts(z, rx, ry, n, dip)): ball_at(c, p, r * (0.80 + 0.45 * rnd(k, seed)), colors_[1] if k % 3 == 1 else colors_[0], bind, (1, 1, 0.82), 'snow', anchor=anchor, seg=10, rings=7)


ICE = dict(ice='#8fd3f2', ice2='#c3ebfb', dark='#33506e', cheek='#f2a9b4', snow='#fcfeff', snow2='#e6f1fa')


def rimelet(c):
    colors(c, **ICE, skin='#e9f3fb', belly='#fcfeff', belly2='#d6eaf7', wing='#a9dcf4', skin2='#c4dcee')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#3a94d4', big=0.84)
    ball_at(c, (0, -0.30, 0.42), 0.60, 'belly', BLOB, (1.04, 0.98, 0.70), 'belly', seg=20, rings=12)
    c.add(sweep([(0, -0.62, 0.62), (0, -0.88, 0.60), (0, -1.02, 0.60)], [0.32, 0.245, 0.14], flat=0.80, up=Z, ring=16, samples=4, name='snout'), 'skin', BLOB); mouth(c, (0, -1.02, 0.475), 0.13, 'dark', BLOB)
    for s in (1, -1):
        ball_at(c, (0.075 * s, -1.075, 0.655), 0.026, 'dark', BLOB, name='nostril', seg=7, rings=5)
        c.add(sweep([(0.34 * s, 0.10, 1.40), (0.44 * s, 0.22, 1.62), (0.46 * s, 0.34, 1.84)], horn(0.115, 0.65), ring=7, samples=5, name='horn', sharp=25), 'ice', TOP)
        for k in range(2): p, nn = c.surface((0, 0, 0.82), (s, 0.30, 0.45 - 0.42 * k)); put(c.add(crystal(0.28 - 0.05 * k, 0.062, facets=5, tip=0.55), 'ice2', BLOB), p, (s, 0.45, 0.35 - 0.4 * k))
        p, nn = c.surface((0, 0, 0.55), (0.80 * s, -0.56, 0.02)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.80 * s, -0.56, 0))
        ball_at(c, (0.80 * s, -0.44, 0.40), 0.16, 'skin', 'near:Head,Body', (0.9, 1.15, 0.9), 'paw', seg=13); ball_at(c, (0.40 * s, -0.42, 0.10), 0.20, 'skin', 'near:Body', (0.95, 1.30, 0.60), 'foot', seg=14)
        for k in range(3): c.add(sweep([((0.30 + 0.10 * k) * s, -0.62, 0.10), ((0.29 + 0.11 * k) * s, -0.76, 0.05)], horn(0.040), ring=6, samples=2, name='claw'), 'ice', 'near:Body')
        sheet(c, (0.42 * s, 0.66, 1.00), [(0.94 * s, 0.86, 1.42), (1.10 * s, 0.92, 1.12), (0.92 * s, 0.92, 0.82)], 'wing', 'ice', 'near:Body,Head', None, r=0.030, thick=0.028)
    for k in range(4): p, nn = c.surface((0, 0, 0.82), (0, 0.10 + 0.42 * k, 1.0 - 0.30 * k)); put(c.add(crystal(0.27 - 0.03 * k, 0.075, facets=5, tip=0.5), 'ice' if k % 2 == 0 else 'ice2', BLOB if k else TOP), p - nn * 0.03, nn + Y * 0.3)
    c.add(sweep([(0, 0.78, 0.46), (0.04, 1.08, 0.36), (0.12, 1.34, 0.44), (0.14, 1.42, 0.62)], [0.22, 0.15, 0.10, 0.06], ring=12, samples=5, name='tail'), 'skin', 'near:Body')
    for k in range(3): a = (k - 1) * 0.55; put(c.add(crystal(0.34 - 0.07 * abs(k - 1), 0.070, facets=5, tip=0.45), 'ice' if k == 1 else 'ice2', 'near:Body', anchor=(0.1, 1.2, 0.5)), (0.14, 1.42, 0.60), (math.sin(a), 0.25, math.cos(a)))


def sleetail(c):
    colors(c, **ICE, skin='#dbeaf7', belly='#fcfeff', belly2='#c9e3f5', wing='#9ad5f2', skin2='#b2cfe6')
    frost_body(c); frost_head(c, snout=0.30, horns=((0.42, 0.075), (0.26, 0.050)), frill=3); frost_tail(c, 1.0, 0.18, 5, 0.40, 4); spine(c, 4, 0.30, 0.068)
    for s in (1, -1): ice_wing(c, s, (0.24, 0.42, 1.78), [(0.86, 0.72, 2.36), (1.10, 0.78, 2.02), (1.02, 0.78, 1.62), (0.66, 0.70, 1.34)], r=0.034)
    snow_collar(c, 1.96, 0.42, 0.41, 0.105)
    p, nn = torso(c, 0, 1.46, 0.045); snowflake(c, p, nn, 0.17, 'ice', TORSO, CHEST)


def icendrake(c):
    colors(c, **{**ICE, 'ice': '#79c8ef', 'ice2': '#b4e4fa'}, skin='#c9dff2', belly='#f8fcff', belly2='#b6d9f0', wing='#84cbf0', skin2='#93bcdc')
    frost_body(c, 1.10, r=0.23, paw=0.26, clawr=0.054); frost_head(c, '#1f78c4', big=1.05, snout=0.36, horns=((0.68, 0.088), (0.40, 0.062)), brow='skin2', frill=4, beard=3); frost_tail(c, 1.15, 0.21, 7, 0.52, 6); spine(c, 6, 0.40, 0.080)
    for s, side in ((1, 'L'), (-1, 'R')):
        ice_wing(c, s, (0.26, 0.44, 1.82), [(1.22, 0.82, 2.96), (1.62, 0.90, 2.52), (1.60, 0.92, 1.96), (1.20, 0.86, 1.50), (0.70, 0.74, 1.24)], r=0.044)
        B, an = arm(s, side)
        for k in range(3): put(c.add(crystal(0.28 - 0.05 * k, 0.060, facets=5, tip=0.5), 'ice' if k % 2 == 0 else 'ice2', B, anchor=an), ((0.98 + 0.17 * k) * s, 0.20, 2.01), (0.30 * s, 0.25, 1))
        p, nn = torso(c, 1.50 * s, 1.32, 0.02); snowflake(c, p, nn, 0.18, 'ice', BACKB, AN)
    snow_collar(c, 1.98, 0.47, 0.46, 0.13, seed=1)


def winterwyrm(c):
    colors(c, **{**ICE, 'ice': '#66bdeb', 'ice2': '#a8def8', 'dark': '#22405e'}, skin='#a9cbe8', belly='#f0f9ff', belly2='#97c8ea', wing='#6cbfec', skin2='#6f9fc8', bell='#dff4ff')
    frost_body(c, 1.16, r=0.245, paw=0.28, clawr=0.062); frost_head(c, '#1470c0', big=1.08, snout=0.42, horns=((0.98, 0.100), (0.58, 0.072), (0.34, 0.056)), brow='skin2', frill=4, beard=5, fangs=0.12); frost_tail(c, 1.30, 0.235, 7, 0.62, 7); spine(c, 7, 0.52, 0.090)
    for s, side in ((1, 'L'), (-1, 'R')):
        ice_wing(c, s, (0.27, 0.46, 1.84), [(1.42, 0.90, 3.40), (2.00, 1.00, 2.88), (2.08, 1.04, 2.20), (1.70, 0.98, 1.60), (1.16, 0.86, 1.22), (0.70, 0.74, 1.10)], r=0.050)
        # a carillon of icicles on each horn
        for k in range(5): t = 0.30 + 0.15 * k; q = [p for _, p in spline([(0.27 * s * 1.08, 0.10, 2.84), (0.40 * s * 1.08, 0.28, 3.29), (0.50 * s * 1.08, 0.52, 3.63), (0.52 * s * 1.08, 0.60, 4.05)], 10)]; p = q[int(t * (len(q) - 1))] + Vector((0.07 * s, 0, 0)); c.add(sweep([p, p - Z * (0.34 - 0.035 * k)], horn(0.040, 0.7), ring=6, samples=2, name='icicle', sharp=25), 'bell' if k % 2 else 'ice2', HEAD, anchor=HA)
        Bs, ans = shoulder(s, side); shards(c, (0.64 * s, 0.15, 2.00), (0.40 * s, 0.1, 1), 6, 0.46, 0.085, 'ice', Bs, ans, seed=s, color2='ice2')
        B, an = arm(s, side)
        for k in range(4): put(c.add(crystal(0.34 - 0.05 * k, 0.066, facets=5, tip=0.5), 'ice' if k % 2 == 0 else 'ice2', B, anchor=an), ((0.94 + 0.15 * k) * s, 0.20, 2.03), (0.30 * s, 0.25, 1))
        p, nn = torso(c, 1.45 * s, 1.32, 0.02); snowflake(c, p, nn, 0.21, 'bell', BACKB, AN, r=0.019)
    snow_collar(c, 2.00, 0.50, 0.49, 0.15, seed=1); p, nn = torso(c, 0, 1.52, 0.06); snowflake(c, p, nn, 0.22, 'ice', TORSO, CHEST, r=0.020)


def hibernax(c):
    colors(c, **{**ICE, 'ice': '#4fb0e8', 'ice2': '#9cdcfa', 'dark': '#1c3856'}, skin='#eef6fd', belly='#cfe8f8', belly2='#9fd0ef', wing='#5cb8ee', skin2='#a9cbe6', bell='#e8f8ff', gold='#e9c26a', night='#24508c')
    frost_body(c, 1.22, r=0.26, paw=0.30, clawr=0.068); frost_head(c, '#0f6cc8', big=1.12, snout=0.44, horns=((1.10, 0.108), (0.72, 0.080), (0.46, 0.062)), brow='skin2', frill=5, beard=7, fangs=0.14); frost_tail(c, 1.42, 0.25, 9, 0.70, 7); spine(c, 7, 0.64, 0.098)
    # a crown of icicles that grow upwards
    for k in range(9): a = (k - 4) * 0.36; d = Vector((math.sin(a), -math.cos(a) * 0.85, 0)); put(c.add(crystal(0.54 - 0.075 * abs(k - 4), 0.066, facets=6, tip=0.55), 'ice2' if k % 2 else 'ice', HEAD, anchor=HA), Vector((0, 0.10, 2.83)) + d * 0.42, d * 0.32 + Z)
    loop(c, [(math.sin(k / 26 * TAU) * 0.455, 0.09 - math.cos(k / 26 * TAU) * 0.405, 2.835) for k in range(26)], 0.050, 'snow', HEAD, HA, ring=8, name='rim')
    for s, side in ((1, 'L'), (-1, 'R')):
        ice_wing(c, s, (0.28, 0.47, 1.86), [(1.50, 0.94, 3.78), (2.26, 1.06, 3.30), (2.52, 1.12, 2.56), (2.24, 1.10, 1.82), (1.66, 0.98, 1.28), (1.06, 0.84, 1.02), (0.66, 0.74, 1.04)], r=0.056)
        Bs, ans = shoulder(s, side); ball_at(c, (0.65 * s, 0.15, 1.97), 0.33, 'snow', Bs, (1.05, 1, 0.72), 'shoulder', anchor=ans, seg=16, rings=9); shards(c, (0.68 * s, 0.15, 2.12), (0.45 * s, 0.1, 1), 7, 0.56, 0.092, 'ice', Bs, ans, seed=s, color2='ice2')
        B, an = arm(s, side); snow = [((1.42) * s, 0.17 + math.cos(k / 12 * TAU) * 0.25, 1.83 + math.sin(k / 12 * TAU) * 0.25) for k in range(12)]
        for k, p in enumerate(snow): ball_at(c, p, 0.085 * (0.85 + 0.4 * rnd(k, s)), 'snow' if k % 3 else 'snow2', B, name='snow', anchor=an, seg=9, rings=6)
        for k in range(4): put(c.add(crystal(0.36 - 0.05 * k, 0.070, facets=5, tip=0.5), 'ice' if k % 2 == 0 else 'ice2', B, anchor=an), ((0.90 + 0.14 * k) * s, 0.20, 2.05), (0.30 * s, 0.25, 1))
        p, nn = torso(c, 1.42 * s, 1.30, 0.02); snowflake(c, p, nn, 0.24, 'ice', BACKB, AN, r=0.021)
    # a cloak of snow with icicles for a hem
    snow_collar(c, 2.02, 0.54, 0.53, 0.17, n=22, seed=1)
    for k in range(9):
        a = math.pi + (k - 4) * 0.27; p, nn = torso(c, a, 1.98); q, m = torso(c, a, 1.16); c.add(sweep([p + nn * 0.05, p.lerp(q, 0.5) + nn * 0.13, q + m * 0.20], [0.13, 0.17, 0.18], flat=0.30, up=nn, ring=9, samples=4, name='cloak'), 'snow' if k % 2 else 'snow2', BACKB, anchor=AN); c.add(sweep([q + m * 0.20, q + m * 0.22 - Z * (0.34 - 0.03 * abs(k - 4))], horn(0.055, 0.7), ring=6, samples=2, name='icicle', sharp=25), 'ice2', BACKB, anchor=AN)
    p, nn = torso(c, 0, 1.50, 0.07); snowflake(c, p, nn, 0.27, 'ice', TORSO, CHEST, r=0.024)


# ================================================================================================ ermines in armour
def ermine_head(c, iris='#3a2a24', big=1.0, ears=True, eye=0.128, brow=None):
    b = big; ce = Vector((0, 0.03, 2.44)); rad = (0.50 * b, 0.50 * b, 0.445 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=14)
    c.add(sweep([(0, -0.24 * b, 2.36), (0, -0.52 * b, 2.33), (0, -0.70 * b, 2.33)], [0.36 * b, 0.235 * b, 0.135 * b], flat=0.86, up=Z, ring=16, samples=4, name='snout'), 'fur', HEAD)
    for s in (1, -1):
        ball_at(c, (0.090 * s * b, -0.68 * b, 2.300), 0.118 * b, 'fur', HEAD, (1, 0.85, 0.82), 'muzzle', seg=13, rings=9)
        c.add(sweep([(0, -0.785 * b, 2.32), (0.055 * s, -0.775 * b, 2.250), (0.16 * s, -0.70 * b, 2.232)], [0.012, 0.016, 0.005], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        for k in range(3): p = Vector((0.15 * s * b, -0.72 * b, 2.32 - 0.03 * k)); c.add(sweep([p, p + Vector((0.20 * s, -0.01, 0.05 - 0.05 * k)), p + Vector((0.40 * s, 0.05, 0.05 - 0.10 * k))], [0.010, 0.008, 0.003], ring=4, samples=2, name='whisker'), 'dark', HEAD)
        ball_at(c, on(ce, rad, 0.92 * s, -0.18, 0.985), 0.085, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.78 * s, -0.6, -0.1))
        if ears: e = Vector((0.37 * s * b, 0.03, 2.80)); d = Vector((0.50 * s, -0.55, 0.60)).normalized(); ball_at(c, e, 0.150 * b, 'fur', HEAD, (1, 1, 0.42), 'ear', seg=14, rings=8, d=d); ball_at(c, e + d * 0.030, 0.100 * b, 'inner', HEAD, (1, 1, 0.36), 'ear_in', seg=12, rings=7, d=d)
        if brow: c.add(sweep([(0.09 * s, -0.48 * b, 2.655), (0.24 * s, -0.45 * b, 2.715), (0.38 * s, -0.31 * b, 2.68)], [0.022, 0.040, 0.010], flat=0.6, up=FRONT, ring=7, name='brow'), brow, HEAD)
    ball_at(c, (0, -0.795 * b, 2.375), 0.062 * b, 'nose', HEAD, (1.3, 0.8, 0.85), 'nose', seg=12, rings=8)
    new_eyes(c, (0.205 * b, -0.435 * b, 2.555), eye, 0.32, iris, big=0.92)


def ermine_body(c, big=1.0, r=0.20, paw=0.225):
    frog_base(c, 'fur', 'fur2', wide=0.76); c.scale((0.98 * big, 1.0 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='fur', r=r, paw=paw, claws='dark', clawr=0.026, foot='fur'); c.belly = (0.40, 0.35, 0.59)


def ermine_tail(c, L=1.0, r=0.13, tip=0.38, sway=0.12, x=0.0, bind=HIPS):
    P = [(x, 0.40, 0.92), (x * 1.6 + sway, 0.40 + 0.42 * L, 0.72), (x * 2.2 + sway * 1.8, 0.40 + 0.82 * L, 0.98), (x * 2.6 + sway, 0.40 + 0.94 * L, 1.10 + 0.50 * L), (x * 2.8 - sway * 0.4, 0.40 + 0.82 * L, 1.14 + 0.92 * L)]; path = [Vector(q) for _, q in spline(P, 10)]; m = len(path) - 1; i = int(m * (1 - tip))
    c.add(sweep(path[:i + 1:3] + [path[i]], [r * 0.8, r * 1.1, r * 1.25, r * 1.2, r * 1.1], ring=13, samples=3, name='tail'), 'fur', bind, anchor=HIP); c.add(sweep([path[i - 1]] + path[i:m + 1:3] + [path[m]], [r * 1.08, r * 1.12, r * 1.0, r * 0.7, 0.01], ring=13, samples=3, name='tail_tip'), 'tail', bind, anchor=HIP)


def helm(c, at, R, color='steel', trim='gold', high=1.0, brim=0.0, visor=None, plumes=None, comb=True, bind=HEAD, anchor=HA, slit=True, d=(0, 0.10, 1), nose=False, plumeL=0.62):
    """A helmet that sits on the head: bowl, rim, comb, visor pushed up, plume."""
    at, up = Vector(at), Vector(d).normalized(); prof = [(R * 0.97, -R * 0.10), (R * 1.0, R * 0.06), (R * 0.97, R * 0.34 * high), (R * 0.82, R * 0.64 * high), (R * 0.52, R * 0.88 * high), (R * 0.20, R * 0.98 * high), (0.01, R * 1.0 * high)]
    if brim: prof = [(R * 0.80, -R * 0.12), (R * (1 + brim), -R * 0.16), (R * (1 + brim) * 1.01, -R * 0.10)] + prof[1:]
    turned(c, at, up, prof, color, bind, anchor, seg=26, name='helm', sharp=55); put(c.add(torus(R * 1.0, R * 0.062, 'rim', seg=28, ring=7), trim, bind, anchor=anchor), at + up * R * 0.04, up)
    n, u, v = frame(up, up=BACK)
    if comb: c.add(sweep([at + n * R * h * high + v * y * R for y, h in ((-0.93, 0.42), (-0.55, 0.88), (0, 1.03), (0.55, 0.88), (0.93, 0.42))], [0.02, R * 0.085, R * 0.10, R * 0.085, 0.02], flat=0.9, up=X, ring=8, samples=5, name='comb'), trim, bind, anchor=anchor)
    if visor:   # pushed up over the brow
        VV, FF = [], []; A, H = 13, 4
        for i in range(A + 1):
            a = lerp(-1.25, 1.25, i / A)
            for j in range(H + 1): t = j / H; q = R * (1.06 + 0.20 * math.sin(math.pi * t) * max(0, math.cos(a)) ** 1.5); h = lerp(0.30, 0.30 + visor, t) * R; k = math.sqrt(max(0.05, 1 - (max(0, h / R - 0.20) / (1.08 * high)) ** 2)); VV.append(at + n * h + (u * math.sin(a) - v * math.cos(a)) * q * k)
        for i in range(A):
            for j in range(H): q = i * (H + 1) + j; FF.append((q, q + 1, q + H + 2, q + H + 1))
        ob = mesh_obj('visor', VV, FF); mod(ob, 'SOLIDIFY', thickness=0.045, offset=1); c.add(ob, color, bind, anchor=anchor)
        if slit:
            for g in (1, -1):
                for j in range(2): a = [0.18 + 0.26 * j, 0.36 + 0.26 * j]; h = (0.30 + visor * 0.55) * R; k = math.sqrt(max(0.05, 1 - (max(0, h / R - 0.20) / (1.08 * high)) ** 2)); c.add(sweep([at + n * h + (u * math.sin(x * g) - v * math.cos(x * g)) * R * (1.10 + 0.20 * math.cos(x) ** 1.5) * k for x in a], 0.017, ring=5, samples=2, name='slit'), 'dark', bind, anchor=anchor)
        for g in (1, -1): ball_at(c, at + n * R * 0.36 + u * R * 1.02 * g, R * 0.13, trim, bind, (1, 1, 0.6), 'rivet', anchor=anchor, seg=10, rings=6, d=u * g)
    if nose: c.add(sweep([at + n * R * 0.10 - v * R * 1.02, at - n * R * 0.42 - v * R * 1.06], [R * 0.10, R * 0.07], flat=0.5, up=FRONT, ring=8, samples=2, name='nose'), trim, bind, anchor=anchor)
    if plumes:
        base = at + n * R * 0.99 * high + v * R * 0.10
        for k in range(5): e = (n * (1.0 - 0.22 * k) + v * (0.35 + 0.30 * k) + u * 0.10 * (k % 2 - 0.5)).normalized(); plume(c, base, e, plumeL * (1.0 - 0.06 * k), R * 0.24, plumes[k % len(plumes)], bind, anchor, up=X, bend=(v * 0.34 - n * 0.20), flat=0.55)


def round_shield(c, at, n, R, bind, anchor=None, rim='gold', field='cloth', boss='steel', quarters=None, star=0):
    at = Vector(at); turned(c, at, n, [(R * 0.92, -R * 0.10), (R, -R * 0.06), (R, R * 0.05), (R * 0.88, R * 0.10)], rim, bind, anchor, seg=26, name='shield'); nn, u, v = frame(n)
    turned(c, at + nn * R * 0.03, n, [(R * 0.88, 0), (R * 0.86, R * 0.05), (R * 0.5, R * 0.16), (0.01, R * 0.20)], field, bind, anchor, seg=26, name='field'); turned(c, at + nn * R * 0.18, n, [(R * 0.26, 0), (R * 0.24, R * 0.06), (R * 0.12, R * 0.16), (0.01, R * 0.18)], boss, bind, anchor, seg=16, name='boss')
    for k in range(8): a = k / 8 * TAU; ball_at(c, at + (u * math.cos(a) + v * math.sin(a)) * R * 0.95 + nn * R * 0.07, R * 0.055, boss, bind, name='rivet', anchor=anchor, seg=7, rings=5)
    for k in range(star): a = k / star * TAU; d = u * math.sin(a) + v * math.cos(a); c.add(sweep([at + nn * R * 0.20 + d * R * 0.24, at + nn * R * 0.13 + d * R * 0.80], [R * 0.09, 0.006], flat=0.4, up=nn, ring=6, samples=2, name='ray'), rim, bind, anchor=anchor)


def kite_shield(c, at, n, S, bind, anchor=None, rim='gold', field='cloth', charge='fur', spots=False, up=Z):
    pts = [(-0.78, 0.80), (-0.42, 1.0), (0.42, 1.0), (0.78, 0.80), (0.80, 0.25), (0.52, -0.52), (0, -1.25), (-0.52, -0.52), (-0.80, 0.25)]; at = Vector(at); nn, u, v = frame(n, up=up)
    c.add(lay(outline([(x * S * 1.13, y * S * 1.10) for x, y in pts], S * 0.16, 'shield', bevel=S * 0.045), at, u, v, nn), rim, bind, anchor=anchor); c.add(lay(outline([(x * S, y * S) for x, y in pts], S * 0.16, 'shield', bevel=S * 0.03), at + nn * S * 0.05, u, v, nn), field, bind, anchor=anchor)
    q = at + nn * S * 0.145
    if spots:
        for x, y in ((0, 0.58), (-0.38, 0.28), (0.38, 0.28), (0, -0.05), (-0.22, -0.42), (0.22, -0.42), (0, -0.80)): ermine_spot(c, q + u * x * S + v * y * S, nn, S * 0.20, bind, anchor, up=v)
    else: c.add(sweep([q + v * S * 0.86, q - v * S * 1.02], [S * 0.13, S * 0.10], flat=0.35, up=nn, ring=8, samples=2, name='cross'), charge, bind, anchor=anchor); c.add(sweep([q - u * S * 0.70 + v * S * 0.28, q + u * S * 0.70 + v * S * 0.28], S * 0.13, flat=0.35, up=nn, ring=8, samples=2, name='cross'), charge, bind, anchor=anchor)


def ermine_spot(c, at, n, s, bind, anchor=None, up=Z, color='tail'):
    """The black tail-tip that kings wear on white fur."""
    at = Vector(at); nn, u, v = frame(n, up=up); c.add(sweep([at + v * s * 0.35, at, at - v * s * 0.75], [s * 0.10, s * 0.20, s * 0.05], flat=0.4, up=nn, ring=7, samples=3, name='spot'), color, bind, anchor=anchor)
    for k in range(3): a = (k - 1) * 0.9; ball_at(c, at + (v * math.cos(a) + u * math.sin(a)) * s * 0.52, s * 0.095, color, bind, (1, 1, 0.5), 'spot', anchor=anchor, seg=7, rings=5, d=nn)


def breastplate(c, z0, z1, wide=1.25, color='steel', trim='gold', lift=0.05, back=True):
    for g in ((0, math.pi) if back else (0,)):
        VV, FF = [], []; A, H = 14, 9
        for i in range(A + 1):
            a = lerp(-wide, wide, i / A) + g
            for j in range(H + 1): t = j / H; p, nn = torso(c, a, lerp(z0, z1, t)); VV.append(p + nn * (lift + 0.05 * math.sin(math.pi * t) * math.cos((a - g) * 0.8)))
        for i in range(A):
            for j in range(H): q = i * (H + 1) + j; FF.append((q, q + 1, q + H + 2, q + H + 1))
        ob = mesh_obj('plate', VV, FF); mod(ob, 'SOLIDIFY', thickness=0.045, offset=0); c.add(ob, color, TORSO, anchor=CHEST if g == 0 else AN)
        for row in (0, H): c.add(sweep([VV[i * (H + 1) + row] for i in range(A + 1)], 0.036, ring=7, samples=2, name='rim'), trim, TORSO, anchor=CHEST if g == 0 else AN)
    c.add(sweep([torso(c, 0, lerp(z0, z1, t), lift + 0.085)[0] + FRONT * 0.03 * math.sin(math.pi * t) for t in (0.05, 0.35, 0.65, 0.95)], [0.012, 0.030, 0.030, 0.012], ring=6, samples=4, name='ridge'), trim, TORSO, anchor=CHEST)


def pauldron(c, s, side, R=0.31, color='steel', trim='gold', plates=3):
    Bs, ans = shoulder(s, side)
    for k in range(plates): p = Vector(((0.58 + 0.105 * k) * s, 0.15, 2.00 - 0.035 * k)); put(c.add(shell(R * (1 - 0.05 * k), 0.30, 0.10, 'pad', seg=18, rings=9, subsurf=0), color, Bs, anchor=ans), p - Vector((0.50 * s, 0, 1)).normalized() * R * 0.30, (0.50 * s, 0, 1))
    put(c.add(torus(R * 0.92, 0.028, 'rim', seg=22, ring=6), trim, Bs, anchor=ans), Vector((0.58 * s, 0.15, 2.00)) - Vector((0.50 * s, 0, 1)).normalized() * R * 0.02, (0.50 * s, 0, 1)); ball_at(c, Vector((0.58 * s, 0.15, 2.00)) + Vector((0.50 * s, 0, 1)).normalized() * R * 0.68, 0.050, trim, Bs, name='rivet', anchor=ans, seg=9, rings=6)


def vambrace(c, s, side, x0=1.02, x1=1.42, r=0.235, color='steel', trim='gold'):
    B, an = arm(s, side); c.add(sweep([(x0 * s, 0.17, 1.83), (lerp(x0, x1, 0.5) * s, 0.17, 1.83), (x1 * s, 0.17, 1.83)], [r * 1.02, r, r * 1.12], ring=18, samples=3, name='vambrace'), color, B, anchor=an)
    for x, q in ((x0, 1.02), (x1, 1.12)): put(c.add(torus(r * q, 0.026, 'rim', seg=20, ring=6), trim, B, anchor=an), (x * s, 0.17, 1.83), X)


def greaves(c, color='steel', trim='gold', r=0.20):
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:Foot.%s,LowerLeg.%s' % (side, side); ball_at(c, (0.35 * s, -0.03, 0.17), 0.275, color, 'near:Foot.' + side, (0.95, 1.18, 0.72), 'sabaton', seg=16, rings=9)
        for k in range(2): c.add(sweep([((0.35 - 0.20) * s, -0.22 - 0.07 * k, 0.18 - 0.05 * k), (0.35 * s, -0.30 - 0.06 * k, 0.27 - 0.08 * k), ((0.35 + 0.20) * s, -0.22 - 0.07 * k, 0.18 - 0.05 * k)], 0.022, ring=6, samples=5, name='rim'), trim, 'near:Foot.' + side)


def robe(c, z0, z1, n, spread, color, color2=None, hem='fur', bind=BACKB, arc=1.25, drop=0.0, lift=0.05, spots=True, w=0.20):
    """A cloak down the back with a border of white fur and black tail-tips."""
    ends = []
    for k in range(n):
        a = math.pi + (k - (n - 1) / 2) / ((n - 1) / 2) * arc; p, nn = torso(c, a, z0); q, m = torso(c, a, z1); e = q + Vector((m.x, m.y, 0)) * spread - Z * drop; c.add(sweep([p + nn * lift, p.lerp(q, 0.45) + nn * spread * 0.52, e], [w * 0.62, w * 0.92, w * 1.12], flat=0.22, up=nn, ring=9, samples=4, name='cloak'), color2 if color2 and k % 2 else color, bind, anchor=AN); ends.append((e, m))
    if hem:
        c.add(sweep([e + m * 0.01 for e, m in ends], 0.088, ring=9, samples=3, name='hem'), hem, bind, anchor=AN)
        if spots:
            for k, (e, m) in enumerate(ends): ermine_spot(c, e + m * 0.095, m, 0.10, bind, AN)


ERM = dict(fur='#fbf8f1', fur2='#fffdf8', inner='#f0b5ab', nose='#d9756c', dark='#2c2830', cheek='#f3aaa0', tail='#22202a')


def ermlet(c):
    colors(c, **ERM, steel='#b9c4d0', gold='#e6b23a', cloth='#b03a4a', plume='#c8404e', plume2='#e0707a')
    chicken_ball(c, 'fur')
    eyes(c, *HEN_EYES, iris='#4a342c', big=0.90)
    ball_at(c, (0, -0.62, 0.50), 0.26, 'fur2', BLOB, (1.25, 0.90, 0.80), 'muzzle', seg=16, rings=9); ball_at(c, (0, -0.865, 0.585), 0.060, 'nose', BLOB, (1.3, 0.8, 0.85), 'nose'); mouth(c, (0, -0.855, 0.455), 0.090, 'dark', BLOB)
    for s in (1, -1):
        for k in range(3): p = Vector((0.20 * s, -0.80, 0.53 - 0.03 * k)); c.add(sweep([p, p + Vector((0.22 * s, -0.02, 0.05 - 0.05 * k)), p + Vector((0.44 * s, 0.05, 0.05 - 0.10 * k))], [0.011, 0.009, 0.003], ring=4, samples=2, name='whisker'), 'dark', BLOB)
        p, nn = c.surface((0, 0, 0.52), (0.80 * s, -0.55, 0)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.80 * s, -0.55, 0))
        ball_at(c, (0.80 * s, -0.42, 0.38), 0.145, 'fur', 'near:Head,Body', (0.9, 1.15, 0.9), 'paw', seg=13); ball_at(c, (0.38 * s, -0.44, 0.10), 0.185, 'fur', 'near:Body', (0.95, 1.35, 0.60), 'foot', seg=14)
    # the helmet that is much too big
    helm(c, (0, 0.02, 1.06), 0.90, high=0.98, visor=0.52, plumes=('plume', 'plume2'), bind=TOP, anchor=(0, 0, 1.4), d=(0.05, 0.14, 1), plumeL=0.60)
    P = [(0, 0.80, 0.42), (0.06, 1.12, 0.44), (0.10, 1.32, 0.70), (0.04, 1.32, 1.02)]; c.add(sweep(P[:3], [0.10, 0.13, 0.13], ring=12, samples=5, name='tail'), 'fur', 'near:Body'); c.add(sweep([(0.098, 1.30, 0.66), (0.09, 1.345, 0.86), (0.04, 1.32, 1.06), (0.0, 1.26, 1.20)], [0.128, 0.120, 0.08, 0.008], ring=12, samples=4, name='tail_tip'), 'tail', 'near:Body', anchor=(0.1, 1.2, 0.6))


def squirmine(c):
    colors(c, **ERM, steel='#c3cdd8', gold='#e6b23a', cloth='#a83244', cloth2='#f4ead4', plume='#c03a4a', plume2='#dc6a74', leather='#8a5a36')
    ermine_body(c); ermine_head(c, ears=False); ermine_tail(c, 0.9)
    helm(c, (0, 0.06, 2.62), 0.50, high=0.92, plumes=('plume', 'plume2'), comb=False, nose=True, plumeL=0.44)
    # a short tabard in two colours, with a belt
    for g in (0, math.pi):
        for k in range(6): a = (k - 2.5) * 0.24 + g; q, m = torso(c, a, 1.88, 0.035); w, mm = torso(c, a, 0.92, 0.07); c.add(sweep([q, q.lerp(w, 0.5) + m * 0.05, w - Z * 0.14], [0.095, 0.112, 0.125], flat=0.22, up=m, ring=8, samples=4, name='tabard'), 'cloth' if k < 3 else 'cloth2', TORSO, anchor=CHEST if g == 0 else AN)
    girdle(c, (0, 0.05, 1.16), 0.052, 'leather', 'near:Torso,Hips,Abdomen', n=24, lift=0.085, flat=0.7)
    B, an = arm(1, 'L'); round_shield(c, (1.50, -0.14, 1.83), (0.10, -1, 0), 0.44, B, an, star=6); B, an = arm(-1, 'R'); c.add(sweep([(-1.40, -0.10, 1.83), (-1.62, -0.12, 1.83)], [0.10, 0.12], flat=0.5, up=Z, ring=9, samples=2, name='rag'), 'cloth2', B, anchor=an)
    for s, side in ((1, 'L'), (-1, 'R')): vambrace(c, s, side, 1.06, 1.30, 0.215)


def halberd(c, s, side, L=1.0, blade='steel', shaft='wood', trim='gold'):
    """Held in the hand; lies along the arm's outer end so that it stands upright when the arm hangs."""
    B, an = arm(s, side); o = Vector((1.72 * s, -0.12, 1.83)); d = Vector((-s, -0.10, 0)).normalized(); a, b = o - d * 0.62 * L, o + d * 1.72 * L; c.add(sweep([a, b], 0.044, ring=9, samples=2, name='shaft'), shaft, B, anchor=an)
    e = o + d * 1.56 * L; F = FRONT; c.add(sweep([b - d * 0.05, b + d * 0.42], horn(0.080, 0.8), flat=0.35, up=Z, ring=8, samples=3, name='point'), blade, B, anchor=an)
    c.add(sweep([e, e + F * 0.20 + d * 0.05, e + F * 0.38 + d * 0.02], [0.10, 0.17, 0.27], flat=0.14, up=Z, ring=8, samples=3, name='axe'), blade, B, anchor=an); c.add(sweep([e, e - F * 0.16, e - F * 0.28 - d * 0.06], horn(0.085, 0.8), flat=0.4, up=Z, ring=8, samples=3, name='spike'), blade, B, anchor=an)
    for q in (e - d * 0.18, b - d * 0.02): put(c.add(torus(0.052, 0.024, 'ring', seg=14, ring=6), trim, B, anchor=an), q, d)


def stoatguard(c):
    colors(c, **ERM, steel='#b3bfcc', gold='#deaa34', cloth='#9e2a3e', cloth2='#7f1f32', plume='#b8303f', plume2='#d85a64', leather='#6e4428', wood='#8a5c36')
    ermine_body(c, 1.08, r=0.225, paw=0.25); ermine_head(c, big=1.03, brow='dark'); ermine_tail(c, 1.05, 0.15)
    helm(c, (0, 0.07, 2.70), 0.50, high=0.92, brim=0.36, plumes=('plume', 'plume2'), comb=True, plumeL=0.52)
    breastplate(c, 1.24, 1.92); girdle(c, (0, 0.05, 1.16), 0.060, 'leather', 'near:Torso,Hips,Abdomen', n=24, lift=0.06, flat=0.7)
    for k in range(14): a = k / 14 * TAU; q, m = torso(c, a, 1.12, 0.07); w, mm = torso(c, a, 0.82, 0.13); c.add(sweep([q, w - Z * 0.10], [0.115, 0.135], flat=0.22, up=m, ring=8, samples=2, name='skirt'), 'cloth' if k % 2 else 'cloth2', HIPS, anchor=(0, 0.1, 1.0))
    for s, side in ((1, 'L'), (-1, 'R')): pauldron(c, s, side, 0.30, plates=2); vambrace(c, s, side, 1.02, 1.38, 0.240)
    greaves(c); halberd(c, -1, 'R'); B, an = arm(1, 'L'); kite_shield(c, (1.52, -0.16, 1.80), (0.15, -1, 0), 0.40, B, an, field='cloth', charge='gold')


def sword(c, s, side, L=1.25, w=0.085, blade='steel', trim='gold', grip='leather'):
    B, an = arm(s, side); o = Vector((1.72 * s, -0.08, 1.83)); d = Vector((0.10 * s, -1, 0.10)).normalized(); c.add(sweep([o - d * 0.24, o + d * 0.16], 0.046, ring=8, samples=2, name='grip'), grip, B, anchor=an); ball_at(c, o - d * 0.27, 0.075, trim, B, name='pommel', anchor=an, seg=11, rings=7)
    g = o + d * 0.18; c.add(sweep([g - Z * 0.27 + d * 0.05, g, g + Z * 0.27 + d * 0.05], [0.030, 0.050, 0.030], ring=8, samples=3, name='guard'), trim, B, anchor=an); c.add(sweep([g, g + d * L * 0.5, g + d * L * 0.90, g + d * L], [w, w * 0.94, w * 0.72, 0.006], flat=0.24, up=X, ring=6, samples=3, name='blade', sharp=20), blade, B, anchor=an)


def paladermine(c):
    colors(c, **ERM, steel='#d3dce6', gold='#ecb83c', cloth='#b8303f', cloth2='#96222f', plume='#fbf8f1', plume2='#c8404e', leather='#6e4428', gem='#3f7fd0')
    ermine_body(c, 1.14, r=0.24, paw=0.265); ermine_head(c, big=1.06, ears=False, brow='dark'); ermine_tail(c, 1.2, 0.17)
    helm(c, (0, 0.06, 2.60), 0.58, high=0.96, visor=0.50, plumes=('plume2', 'plume'), comb=True, plumeL=0.80); breastplate(c, 1.18, 1.96, lift=0.06); p, nn = torso(c, 0, 1.62, 0.16); ball_at(c, p, 0.085, 'gem', TORSO, (1, 1, 0.6), 'gem', anchor=CHEST, seg=12, rings=8, d=nn); put(c.add(torus(0.095, 0.024, 'rim', seg=16, ring=6), 'gold', TORSO, anchor=CHEST), p, nn)
    girdle(c, (0, 0.05, 1.12), 0.062, 'gold', 'near:Torso,Hips,Abdomen', n=24, lift=0.07, flat=0.7)
    for k in range(14):
        a = k / 14 * TAU; q, m = torso(c, a, 1.10, 0.09); w, mm = torso(c, a, 0.80, 0.18); f = 0.5 + 0.5 * math.cos(a); c.add(sweep([q, w - Z * 0.12], [0.12, 0.14], flat=0.26, up=m, ring=8, samples=2, name='tasset'), 'steel' if k % 2 == 0 else 'cloth', HIPS, anchor=(0, 0.1, 1.0))
    robe(c, 1.98, 0.92, 9, 0.44, 'cloth', 'cloth2', drop=0.34)
    for s, side in ((1, 'L'), (-1, 'R')): pauldron(c, s, side, 0.35, plates=3); vambrace(c, s, side, 0.98, 1.44, 0.255)
    greaves(c); sword(c, -1, 'R'); B, an = arm(1, 'L'); kite_shield(c, (1.54, -0.18, 1.78), (0.15, -1, 0), 0.52, B, an, field='fur', spots=True)


def ermonarch(c):
    colors(c, **{**ERM, 'fur': '#fffcf4'}, steel='#dfe6ee', gold='#f2bc3a', cloth='#a32838', cloth2='#821b2b', plume='#a32838', gem='#3f7fd0', gem2='#2f9a6c', leather='#6e4428', velvet='#8e2032')
    ermine_body(c, 1.20, r=0.25, paw=0.28); ermine_head(c, '#7a4a1a', big=1.10, brow='dark')
    for k, (x, L, w) in enumerate(((0, 1.65, 0.16), (0.20, 1.45, 0.10), (-0.20, 1.45, -0.10), (0.36, 1.20, 0.20), (-0.36, 1.20, -0.20))): ermine_tail(c, L, 0.185 - 0.012 * k, sway=w, x=x)
    # crown: circlet, eight leaves, velvet cap
    at = Vector((0, 0.07, 2.84)); up = Vector((0, 0.08, 1)).normalized(); ball_at(c, at + up * 0.12, 0.36, 'velvet', HEAD, (1, 1, 0.82), 'cap', anchor=HA, seg=18, rings=10, d=up)
    turned(c, at, up, [(0.40, -0.06), (0.44, -0.05), (0.45, 0.09), (0.41, 0.09), (0.39, 0.0)], 'gold', HEAD, HA, seg=28, name='crown'); loop(c, [at - up * 0.05 + Vector((math.cos(k / 26 * TAU), math.sin(k / 26 * TAU), 0)) * 0.43 for k in range(26)], 0.062, 'fur', HEAD, HA, ring=8, name='rim')
    for k in range(8):
        a = k / 8 * TAU - math.pi / 2; d = Vector((math.cos(a), math.sin(a), 0)); q = at + d * 0.435 + up * 0.08; c.add(sweep([q, q + up * 0.20 + d * 0.04, q + up * 0.36 + d * 0.05], [0.050, 0.105 if k % 2 == 0 else 0.060, 0.012], flat=0.35, up=d, ring=8, samples=4, name='leaf'), 'gold', HEAD, anchor=HA); ball_at(c, q + up * 0.40 + d * 0.05, 0.036, 'gold', HEAD, name='pearl', anchor=HA, seg=8, rings=6); ball_at(c, at + d * 0.45 + up * 0.02, 0.038, 'gem' if k % 2 else 'gem2', HEAD, (1, 1, 0.7), 'gem', anchor=HA, seg=8, rings=6, d=d)
        if k % 2 == 0: c.add(sweep([q + up * 0.30, at + d * 0.30 + up * 0.52, at + up * 0.50], [0.026, 0.030, 0.026], ring=7, samples=4, name='arch'), 'gold', HEAD, anchor=HA)
    ball_at(c, at + up * 0.58, 0.085, 'gold', HEAD, name='orb', anchor=HA, seg=12); c.add(sweep([at + up * 0.62, at + up * 0.82], [0.03, 0.018], ring=6, samples=1, name='pin'), 'gold', HEAD, anchor=HA)
    breastplate(c, 1.16, 1.70, wide=1.0, back=False)
    # the robe: a cape of ermine over red velvet
    robe(c, 1.96, 0.88, 11, 0.62, 'cloth', 'cloth2', drop=0.52, arc=1.45, w=0.22)
    for j, (z, L) in enumerate(((2.02, 0.44), (2.04, 0.26))):
        for k in range(16):
            a = k / 16 * TAU; d = Vector((math.sin(a), -math.cos(a), 0)); p = Vector((d.x * 0.42, 0.06 + d.y * 0.42, z)); q = p + d * 0.36 * (1 if j == 0 else 0.6) - Z * L * (1.0 if d.y > -0.55 else 0.72); c.add(sweep([p, p.lerp(q, 0.5) + d * 0.09 + Z * 0.05, q], [0.10, 0.135, 0.135 if j == 0 else 0.11], flat=0.34, up=d, ring=9, samples=4, name='cape'), 'fur', NECK, anchor=NK)
            if j == 0 and k % 2 == 0: ermine_spot(c, p.lerp(q, 0.72) + d * 0.125, d + Z * 0.5, 0.125, NECK, NK)
    p = Vector((0, -0.56, 1.92)); ball_at(c, p, 0.085, 'gem', NECK, (1, 1, 0.6), 'gem', anchor=NK, seg=12, rings=8, d=FRONT); put(c.add(torus(0.095, 0.028, 'rim', seg=16, ring=6), 'gold', NECK, anchor=NK), p, FRONT)
    for s, side in ((1, 'L'), (-1, 'R')):
        vambrace(c, s, side, 1.02, 1.40, 0.262, 'cloth', 'gold'); B, an = arm(s, side)
        for k in range(12): a = k / 12 * TAU; ball_at(c, (1.44 * s, 0.17 + math.cos(a) * 0.255, 1.83 + math.sin(a) * 0.255), 0.080, 'fur', B, name='cuff', anchor=an, seg=9, rings=6)
    girdle(c, (0, 0.05, 1.08), 0.062, 'gold', 'near:Torso,Hips,Abdomen', n=24, lift=0.05, flat=0.7)
    # the sceptre
    B, an = arm(-1, 'R'); o = Vector((-1.76, -0.14, 1.83)); d = Vector((1, -0.24, 0)).normalized(); c.add(sweep([o - d * 0.55, o + d * 1.05], 0.042, ring=9, samples=2, name='staff'), 'gold', B, anchor=an)
    for q in (0.30, 0.95): put(c.add(torus(0.055, 0.028, 'ring', seg=14, ring=6), 'gold', B, anchor=an), o + d * q, d)
    ball_at(c, o + d * 1.18, 0.150, 'gem', B, name='gem', anchor=an, seg=14, rings=9)
    for k in range(4): a = k / 4 * TAU; e = d.cross(Z).normalized() * math.cos(a) + Z * math.sin(a); c.add(sweep([o + d * 1.00, o + d * 1.18 + e * 0.175, o + d * 1.38], 0.024, ring=6, samples=4, name='cage'), 'gold', B, anchor=an)


# ================================================================================================ seals and walruses of the cloud sea
def cloud(c, balls, color, bind, anchor=None, res=0.075, cut=0.55):
    """One soft piece of cloud out of many balls."""
    c.add(blob([(tuple(p), r) for p, r in balls], resolution=res, name='cloud', threshold=0.55, decimate=cut), color, bind, anchor=anchor)


def cloud_ring(c, z, rx, ry, r, color, n=11, seed=0.0, bind=NECK, anchor=NK, dip=0.03, y=0.06, **k):
    cloud(c, [(p, r * (0.82 + 0.42 * rnd(i, seed))) for i, p in enumerate(ring_pts(z, rx, ry, n, dip, y))], color, bind, anchor, **k)


def seal_face(c, ce, rad, b, bind, y, z, whisk=4, iris='#33455e', brow=False, eyes_=True, tusk=0.0, tuskr=0.06, rings=0, out=0.10, moustache=0.0):
    """Round cheeks full of whiskers, a small nose, tusks."""
    for s in (1, -1):
        ball_at(c, (0.150 * s * b, y, z), 0.205 * b, 'muzzle', bind, (1.02, 0.86, 0.86), 'muzzle', seg=16, rings=10)
        for j in range(whisk):
            a = -0.75 + 0.5 * j; p = Vector(((0.20 + 0.05 * math.cos(a)) * s * b, y - 0.155 * b, z - 0.02 + 0.060 * math.sin(a) * b)); c.add(sweep([p, p + Vector((0.15 * s, -0.05, -0.02 + 0.06 * a)), p + Vector((0.32 * s, -0.02, -0.08 + 0.12 * a))], [0.013, 0.011, 0.004], ring=5, samples=3, name='whisker'), 'whisk', bind)
            ball_at(c, p, 0.016, 'dark', bind, name='dot', seg=6, rings=4)
        if tusk:
            P = [(0.135 * s * b, y - 0.06, z - 0.12 * b), ((0.135 + out * 0.5) * s * b, y - 0.12, z - 0.12 * b - tusk * 0.5), ((0.135 + out) * s * b, y - 0.03, z - 0.12 * b - tusk)]; c.add(sweep(P, [tuskr, tuskr * 0.92, tuskr * 0.62, 0.012], ring=10, samples=5, name='tusk'), 'tusk', bind)
            for k in range(rings): t = 0.26 + 0.22 * k; q = [p for _, p in spline(P, 10)]; i = int(t * (len(q) - 2)); put(c.add(torus(tuskr * 1.0, tuskr * 0.30, 'ring', seg=14, ring=6), 'gold', bind), q[i], q[i + 1] - q[i])
    ball_at(c, (0, y - 0.13 * b, z + 0.125 * b), 0.085 * b, 'dark', bind, (1.30, 0.75, 0.78), 'nose', seg=13, rings=8); c.add(sweep([(0, y - 0.175 * b, z + 0.06 * b), (0, y - 0.165 * b, z - 0.06 * b)], [0.012, 0.010], ring=5, samples=1, name='mouth'), 'dark', bind); ball_at(c, (0, y + 0.02, z - 0.16 * b), 0.115 * b, 'muzzle', bind, (1.1, 0.9, 0.7), 'chin', seg=12, rings=8)


def seal_head(c, iris='#2f4a6a', big=1.0, tusk=0.0, tuskr=0.06, rings=0, brow=None, eye=0.140, out=0.10, whisk=4):
    b = big; ce = Vector((0, 0.04, 2.45)); rad = (0.56 * b, 0.53 * b, 0.48 * b); ball_at(c, ce, 1.0, 'skin', HEAD, rad, 'skull', seg=24, rings=14); ball_at(c, (0, -0.30 * b, 2.36), 0.36 * b, 'skin', HEAD, (1.10, 0.82, 0.88), 'snout', seg=18, rings=10)
    seal_face(c, ce, rad, b, HEAD, -0.545 * b, 2.31, whisk=whisk, tusk=tusk, tuskr=tuskr, rings=rings, out=out)
    for s in (1, -1):
        ball_at(c, on(ce, rad, 0.98 * s, -0.12, 0.985), 0.090, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.8 * s, -0.56, -0.1)); ball_at(c, (0.52 * s * b, 0.06, 2.60), 0.050, 'skin2', HEAD, (0.6, 1, 1), 'ear', seg=8, rings=6)
        if brow: c.add(sweep([(0.10 * s, -0.50 * b, 2.71), (0.26 * s, -0.465 * b, 2.790), (0.46 * s, -0.27 * b, 2.76)], [0.034, 0.070, 0.014], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
    new_eyes(c, (0.245 * b, -0.450 * b, 2.585), eye, 0.32, iris, big=0.90, lid='skin2' if brow else None)


def seal_body(c, big=1.0, r=0.23, flip=1.0):
    frog_base(c, 'skin', 'belly', wide=0.96); c.belly = (0.55, 0.40, 0.60); c.scale((1.20 * big, 1.20 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); ball_at(c, (0, -0.02, 1.36), 0.56 * big, 'belly', TORSO, (1.0, 0.84, 1.06), 'belly', anchor=(0, -0.1, 1.45), seg=22, rings=14)
    limbs(c, color='skin', r=r, paw=0.21, foot='skin')
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); c.add(sweep([(1.34 * s, 0.17, 1.83), (1.62 * s, 0.16, 1.83), (1.90 * s, 0.14, 1.79), (2.10 * s, 0.12, 1.70)], [0.23 * flip, 0.33 * flip, 0.30 * flip, 0.10], flat=0.36, up=FRONT, ring=14, samples=5, name='flipper'), 'skin2', B, anchor=an)
        for k in range(3): c.add(sweep([((1.60 + 0.02 * k) * s, 0.040, 1.83 + (k - 1) * 0.14 * flip), ((1.86 + 0.03 * k) * s, 0.040, 1.80 + (k - 1) * 0.13 * flip), (2.02 * s, 0.075, 1.74 + (k - 1) * 0.09 * flip)], [0.010, 0.020, 0.006], ring=5, samples=3, name='line'), 'skin', B, anchor=an)
        for k in range(3): a = (k - 1) * 0.42; d = Vector((math.sin(a) + 0.18 * s, -math.cos(a), 0)).normalized(); c.add(sweep([(0.35 * s, 0.0, 0.10), Vector((0.35 * s, -0.02, 0.09)) + d * 0.26, Vector((0.35 * s, -0.02, 0.05)) + d * 0.46], [0.13, 0.135, 0.03], flat=0.42, up=Z, ring=10, samples=4, name='toe'), 'skin2', 'near:Foot.' + side)
    c.add(sweep([(0, 0.42, 0.88), (0, 0.66, 0.72), (0, 0.84, 0.70)], [0.20, 0.13, 0.05], ring=12, samples=4, name='tail'), 'skin', HIPS, anchor=HIP)
    for s in (1, -1): c.add(sweep([(0.02 * s, 0.76, 0.72), (0.20 * s, 0.98, 0.74), (0.36 * s, 1.10, 0.86)], [0.07, 0.15, 0.02], flat=0.34, up=Z, ring=10, samples=4, name='fluke'), 'skin2', HIPS, anchor=HIP)


def spots(c, n, seed, r=0.075, color='skin2'):
    for k in range(n): a = math.pi + (rnd(k, seed) - 0.5) * 3.6; z = 0.95 + 1.0 * rnd(k, seed + 1); p, nn = torso(c, a, z); ball_at(c, p, r * (0.6 + 0.8 * rnd(k, seed + 2)), color, BACKB, (1, 1, 0.16), 'spot', anchor=AN, seg=10, rings=5, d=nn)


def drop(c, at, L, r, color, bind, anchor=None):
    at = Vector(at); c.add(sweep([at + Z * L * 0.5, at, at - Z * L * 0.38, at - Z * L * 0.5], [0.004, r * 0.62, r, r * 0.35], ring=9, samples=3, name='drop'), color, bind, anchor=anchor)


SEA = dict(dark='#232c3c', cheek='#f0a3ac', whisk='#f7fbff', tusk='#fff8e6', cloud='#fcfeff', cloud2='#e3ecf6')


def whispup(c):
    colors(c, **SEA, skin='#cddceb', skin2='#a9c3dc', belly='#f8fcff', muzzle='#f4f9fe')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#2c4562', big=0.92)
    ball_at(c, (0, -0.30, 0.44), 0.60, 'belly', BLOB, (1.06, 0.98, 0.72), 'belly', seg=20, rings=12); seal_face(c, None, None, 0.95, BLOB, -0.80, 0.56, whisk=3)
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.52), (0.82 * s, -0.52, 0.02)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.82 * s, -0.52, 0))
        c.add(sweep([(0.72 * s, -0.22, 0.52), (0.98 * s, -0.34, 0.36), (1.12 * s, -0.40, 0.16)], [0.16, 0.20, 0.05], flat=0.40, up=(0.6 * s, 0.2, 0.8), ring=12, samples=5, name='flipper'), 'skin2', 'near:Head,Body')
        c.add(sweep([(0.10 * s, 0.92, 0.36), (0.26 * s, 1.18, 0.34), (0.44 * s, 1.34, 0.46)], [0.08, 0.17, 0.03], flat=0.34, up=Z, ring=10, samples=4, name='fluke'), 'skin2', 'near:Body')
    c.add(sweep([(0, 0.74, 0.44), (0, 0.98, 0.34)], [0.24, 0.10], ring=12, samples=3, name='tail'), 'skin', 'near:Body')
    # a small cloud on its head, with a curl
    cloud(c, [((0, 0.06, 1.52), 0.27), ((0.24, 0.02, 1.46), 0.20), ((-0.25, 0.04, 1.45), 0.21), ((0.06, -0.20, 1.46), 0.18), ((-0.02, 0.30, 1.44), 0.20), ((0.02, 0.05, 1.70), 0.17)], 'cloud', TOP, (0, 0, 1.45), res=0.07)
    for k in range(5): p, nn = c.surface((0, 0, 0.82), (math.sin(k * 1.3) * 0.8, 0.85, 0.35 - 0.16 * k)); ball_at(c, p, 0.10 - 0.01 * k, 'skin2', BLOB, (1, 1, 0.16), 'spot', seg=10, rings=5, d=nn)


def cumulump(c):
    colors(c, **SEA, skin='#b7cbe0', skin2='#8fb0d0', belly='#f3f9ff', muzzle='#eef5fc', rain='#5aa6e6')
    seal_body(c, 0.98, flip=0.95); seal_head(c, tusk=0.10, tuskr=0.040, out=0.02); spots(c, 9, 2)
    cloud_ring(c, 1.96, 0.46, 0.46, 0.205, 'cloud', 11, 1); cloud(c, [((0, 0.02, 2.92), 0.20), ((0.18, 0.04, 2.87), 0.15), ((-0.19, 0.06, 2.86), 0.15), ((0.02, 0.20, 2.86), 0.15)], 'cloud', HEAD, HA, res=0.065)
    for k in range(5): x = (k - 2) * 0.155; p, nn = torso(c, x * 1.7, 1.66 - 0.05 * (k % 2), 0.10); drop(c, p + FRONT * 0.05, 0.17, 0.040, 'rain', TORSO, CHEST)


def nimbusk(c):
    colors(c, **{**SEA, 'cloud': '#eef3f9', 'cloud2': '#b9c7d8'}, skin='#93a9c2', skin2='#6f8cae', belly='#dfe9f4', muzzle='#dbe6f1', storm='#73859c', bolt='#ffd23e', gold='#e3b04a')
    seal_body(c, 1.08, r=0.25, flip=1.08); seal_head(c, '#24415f', big=1.06, tusk=0.52, tuskr=0.070, brow='cloud', out=0.12, whisk=5); spots(c, 10, 3)
    cloud_ring(c, 1.98, 0.52, 0.52, 0.245, 'storm', 11, 1); cloud_ring(c, 2.08, 0.42, 0.42, 0.185, 'cloud', 10, 3)
    cloud(c, [((0, 0.04, 2.96), 0.25), ((0.23, 0.06, 2.90), 0.19), ((-0.24, 0.08, 2.89), 0.19), ((0.04, 0.28, 2.90), 0.20), ((0.0, 0.06, 3.14), 0.16)], 'storm', HEAD, HA, res=0.07)
    for s, side in ((1, 'L'), (-1, 'R')): Bs, ans = shoulder(s, side); cloud(c, [((0.62 * s, 0.15, 2.02), 0.24), ((0.80 * s, 0.10, 1.98), 0.18), ((0.66 * s, 0.34, 1.96), 0.18), ((0.62 * s, -0.04, 1.98), 0.17)], 'storm', Bs, ans, res=0.075); p, nn = torso(c, 1.45 * s, 1.30, 0.02); spark(c, p, nn, 0.36, BACKB, AN, color='bolt', roll=0.2 * s)


def stormtusk(c):
    colors(c, **{**SEA, 'cloud': '#d9e2ee', 'cheek': '#c98f9f'}, skin='#6f87a4', skin2='#4c6a8c', belly='#c6d5e6', muzzle='#c4d2e2', storm='#4c5c74', storm2='#6a7c96', bolt='#ffcf36', gold='#e8b23e')
    seal_body(c, 1.16, r=0.27, flip=1.20); seal_head(c, '#d8a02a', big=1.10, tusk=0.86, tuskr=0.088, rings=2, brow='cloud', out=0.20, whisk=5); spots(c, 11, 4, 0.085)
    cloud_ring(c, 1.98, 0.57, 0.57, 0.285, 'storm', 12, 1); cloud_ring(c, 2.10, 0.47, 0.47, 0.215, 'storm2', 11, 3)
    # a mane of thundercloud that runs from the brow down the back
    cloud(c, [((0, -0.06, 2.98), 0.27), ((0.25, 0.02, 2.92), 0.21), ((-0.26, 0.04, 2.92), 0.21), ((0, 0.26, 2.98), 0.27), ((0.05, 0.02, 3.22), 0.20), ((0.0, 0.50, 2.74), 0.24), ((0.12, 0.30, 3.14), 0.17)], 'storm', HEAD, HA, res=0.075)
    cloud(c, [(torso(c, math.pi + 0.20 * math.sin(k * 2), 1.90 - 0.17 * k, 0.10)[0], 0.27 - 0.022 * k) for k in range(6)], 'storm', BACKB, AN, res=0.08)
    for s, side in ((1, 'L'), (-1, 'R')):
        Bs, ans = shoulder(s, side); cloud(c, [((0.64 * s, 0.15, 2.05), 0.29), ((0.86 * s, 0.10, 2.00), 0.22), ((0.68 * s, 0.38, 1.98), 0.21), ((0.64 * s, -0.08, 2.00), 0.20), ((0.74 * s, 0.14, 2.26), 0.16)], 'storm', Bs, ans, res=0.08)
        q = Vector((0.86 * s, -0.10, 2.04)); zigzag(c, [q, q + Vector((0.10 * s, -0.04, -0.14)), q + Vector((0.01 * s, -0.05, -0.18)), q + Vector((0.12 * s, -0.05, -0.36))], 0.030, 'bolt', Bs, ans)
        zigzag(c, [(0.18 * s, -0.20, 3.02), (0.27 * s, -0.245, 2.93), (0.20 * s, -0.27, 2.90), (0.29 * s, -0.33, 2.80)], 0.024, 'bolt', HEAD, HA)
        p, nn = torso(c, 1.42 * s, 1.30, 0.02); spark(c, p, nn, 0.44, BACKB, AN, color='bolt', roll=0.2 * s); B, an = arm(s, side); put(c.add(torus(0.275, 0.050, 'ring', seg=20, ring=7), 'gold', B, anchor=an), (1.30 * s, 0.17, 1.83), X)


def skymarch(c):
    colors(c, **{**SEA, 'cloud': '#fcfeff', 'cheek': '#c98f9f'}, skin='#5a7396', skin2='#3d5880', belly='#cfdcec', muzzle='#d3dfec', storm='#51627e', cloud3='#dfe9f5', bolt='#ffcf36', gold='#f0b93c', sun='#ffb52a', rain='#5aa6e6', night='#2a4470')
    seal_body(c, 1.24, r=0.285, flip=1.30); seal_head(c, '#ffb020', big=1.14, tusk=1.12, tuskr=0.100, rings=3, brow='cloud', out=0.30, whisk=0); spots(c, 10, 5, 0.09)
    # a moustache of cloud that would do for two
    for s in (1, -1): cloud(c, [((0.20 * s, -0.86, 2.42), 0.135), ((0.38 * s, -0.84, 2.38), 0.155), ((0.56 * s, -0.76, 2.38), 0.145), ((0.72 * s, -0.66, 2.44), 0.115), ((0.83 * s, -0.58, 2.56), 0.080)], 'cloud', HEAD, (0, -0.6, 2.4), res=0.060)
    # the crown: the sun half out of the clouds
    at = Vector((0, 0.10, 2.92)); cloud(c, [(at + Vector((math.cos(k / 9 * TAU) * 0.36, math.sin(k / 9 * TAU) * 0.34, 0.02 * (k % 2))), 0.20 + 0.03 * (k % 3)) for k in range(9)], 'cloud', HEAD, HA, res=0.075); ball_at(c, at + Z * 0.14, 0.33, 'sun', HEAD, (1, 1, 1), 'sun', anchor=HA, seg=20, rings=12)
    for k in range(9): a = (k - 4) * 0.37; d = Vector((math.sin(a), 0, math.cos(a))); c.add(sweep([at + Z * 0.14 + d * 0.32, at + Z * 0.14 + d * (0.62 if k % 2 == 0 else 0.50)], horn(0.065, 0.8), ring=7, samples=2, name='ray'), 'gold', HEAD, anchor=HA)
    cloud_ring(c, 2.00, 0.62, 0.62, 0.30, 'cloud3', 12, 1); cloud_ring(c, 2.13, 0.52, 0.52, 0.225, 'cloud', 11, 3)
    # the cloak is the weather: fine on one side, a storm on the other
    for k in range(11):
        a = math.pi + (k - 5) * 0.26; p, nn = torso(c, a, 1.92); q, m = torso(c, a, 0.92); good = k > 5; e = q + Vector((m.x, m.y, 0)) * 0.56 - Z * 0.40; c.add(sweep([p + nn * 0.05, p.lerp(q, 0.45) + nn * 0.30, e], [0.13, 0.20, 0.25], flat=0.22, up=nn, ring=9, samples=4, name='cloak'), ('rain' if k % 2 else 'cloud3') if good else ('night' if k % 2 else 'storm'), BACKB, anchor=AN)
        if k in (2, 4): zigzag(c, [p.lerp(q, 0.40) + nn * 0.33, p.lerp(q, 0.60) + nn * 0.40 + X * 0.09, p.lerp(q, 0.62) + nn * 0.42 - X * 0.05, p.lerp(q, 0.95) + nn * 0.52 + X * 0.05], 0.028, 'bolt', BACKB, AN)
        if k == 8: ball_at(c, p.lerp(q, 0.62) + nn * 0.42, 0.15, 'sun', BACKB, (1, 1, 0.35), 'sun', anchor=AN, seg=16, rings=7, d=nn + Z * 0.25)
        cloud(c, [(e + Vector((0.07 * j, 0, 0.02 * j)), 0.155) for j in (-1, 1)], 'cloud' if good else 'storm', BACKB, AN, res=0.08)
    for s, side in ((1, 'L'), (-1, 'R')):
        Bs, ans = shoulder(s, side); cloud(c, [((0.66 * s, 0.15, 2.09), 0.32), ((0.92 * s, 0.10, 2.03), 0.24), ((0.70 * s, 0.42, 2.00), 0.23), ((0.66 * s, -0.10, 2.02), 0.22), ((0.78 * s, 0.14, 2.32), 0.18)], 'cloud' if s > 0 else 'storm', Bs, ans, res=0.08); B, an = arm(s, side)
        for x in (1.20, 1.34): put(c.add(torus(0.292, 0.045, 'ring', seg=20, ring=7), 'gold', B, anchor=an), (x * s, 0.17, 1.83), X)
    # a barometer on the breast: it points to FINE
    p, nn = torso(c, 0, 1.42, 0.16); turned(c, p - nn * 0.04, nn, [(0.27, 0), (0.29, 0.04), (0.27, 0.09), (0.23, 0.08)], 'gold', TORSO, CHEST, seg=26, name='dial'); turned(c, p, nn, [(0.23, 0), (0.22, 0.045), (0.01, 0.05)], 'cloud', TORSO, CHEST, seg=24, name='face'); N, u, v = frame(nn)
    for k in range(7): a = (k - 3) * 0.55; d = u * math.sin(a) + v * math.cos(a); ball_at(c, p + d * 0.175 + nn * 0.052, 0.018, 'sun' if k > 3 else 'rain', TORSO, (1, 1, 0.5), 'mark', anchor=CHEST, seg=7, rings=5, d=nn)
    d = u * math.sin(1.1) + v * math.cos(1.1); c.add(sweep([p + nn * 0.065 - d * 0.05, p + nn * 0.065 + d * 0.16], [0.020, 0.005], ring=5, samples=1, name='hand'), 'dark', TORSO, anchor=CHEST)


HN, F = 'mon-blob-chicken', 'mon-big-frog'
DESIGNS = {
    'crestling': (HN, 'blob', crestling), 'gryflet': (F, 'big', gryflet), 'gryphant': (F, 'big', gryphant), 'heraldryx': (F, 'big', heraldryx), 'sovrynx': (F, 'big', sovrynx),
    'rimelet': (HN, 'blob', rimelet), 'sleetail': (F, 'big', sleetail), 'icendrake': (F, 'big', icendrake), 'winterwyrm': (F, 'big', winterwyrm), 'hibernax': (F, 'big', hibernax),
    'ermlet': (HN, 'blob', ermlet), 'squirmine': (F, 'big', squirmine), 'stoatguard': (F, 'big', stoatguard), 'paladermine': (F, 'big', paladermine), 'ermonarch': (F, 'big', ermonarch),
    'whispup': (HN, 'blob', whispup), 'cumulump': (F, 'big', cumulump), 'nimbusk': (F, 'big', nimbusk), 'stormtusk': (F, 'big', stormtusk), 'skymarch': (F, 'big', skymarch),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
