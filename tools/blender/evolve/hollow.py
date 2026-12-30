"""The four families of Umber Hollow (dex 212-231). Same tools and usage as designs.py:
python hollow.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from designs import colors, X, Y, Z, FRONT, BACK, UP, DOWN
from desert import hide, slab
from isles import eyes, chicken_ball, mouth, HEN_EYES, TORSO, HIPS, HEAD, BACKB
from jungle import ball_at, new_eyes, stub, frog_base, block, arm_weights, on, zigzag, AN, BLOB
from clockwork import frame, turned, loop, girdle, helix, limbs, hexagon, bulb, bolt, lay
from volcano import rnd, arm, shoulder, fib, crack, torso, torso_seam, CHEST, TOP

TAU = math.tau
HA = (0, 0.1, 2.9)

_frog_base, _torso = frog_base, torso


def frog_base(c, skin, belly=None, wide=0.92, **k):
    _frog_base(c, skin, belly, wide, **k); c.belly = (0.5 * wide, 0.35, 0.59)


def torso(c, a, z, lift=0.0):
    """The trunk with the round belly that stands in front of it."""
    d = Vector((math.sin(a), -math.cos(a), 0)); o = Vector((0, 0.05, z)); p, n = _torso(c, a, z)
    if (p - o).dot(d) <= 0.05: p = None
    A, B, C = c.belly; e = Vector((0, 0.015, 1.40)); q = o - e; k = Vector((1 / A, 1 / B, 1 / C)); u, v = Vector((d.x * k.x, d.y * k.y, 0)), Vector((q.x * k.x, q.y * k.y, q.z * k.z))
    aa, bb, cc = u.dot(u), u.dot(v), v.dot(v) - 1; disc = bb * bb - aa * cc
    if disc > 0:
        t = (-bb + math.sqrt(disc)) / aa
        if t > 0 and (p is None or t > (p - o).dot(d)): p = o + d * t; r = p - e; n = Vector((r.x * k.x ** 2, r.y * k.y ** 2, r.z * k.z ** 2)).normalized()
    if p is None: p, n = _torso(c, a, z)
    return p + d * lift, n


# ================================================================================================ mushrooms
CAPS = {
    'dome': [(0.20, -0.03), (0.97, 0.0), (1.02, 0.07), (0.95, 0.27), (0.74, 0.47), (0.40, 0.60), (0.02, 0.64)],
    'bell': [(0.30, 0.02), (0.98, 0.0), (1.03, 0.06), (0.93, 0.40), (0.68, 0.84), (0.32, 1.12), (0.02, 1.20)],
    'flat': [(0.20, -0.05), (0.97, 0.0), (1.02, 0.06), (0.92, 0.17), (0.60, 0.25), (0.30, 0.32), (0.02, 0.35)],
}


def shroom(c, at, up, R, h, bind, anchor=None, kind='dome', top='cap', under='gill', stalk='stalk', dots='dot', n=7, r=None, seed=0.0, seg=22, gills=0):
    """A mushroom standing at `at`: stalk, cap, gills under it and warts on it."""
    at, up = Vector(at), Vector(up).normalized(); r = r or R * 0.30; q = at + up * h
    c.add(sweep([at - up * r * 0.4, at + up * h * 0.5, q + up * R * 0.06], [r * 1.18, r * 0.94, r * 0.80], ring=11, samples=3, name='stalk'), stalk, bind, anchor=anchor)
    if kind == 'funnel':
        turned(c, q, up, [(r * 0.8, -h * 0.35), (R * 0.42, -R * 0.12), (R * 0.80, R * 0.16), (R * 1.0, R * 0.34), (R * 0.97, R * 0.38), (R * 0.70, R * 0.24), (R * 0.30, R * 0.08), (0.01, R * 0.03)], top, bind, anchor, seg=seg, name='cap', sharp=60)
        nn, u, v = frame(up, up=Y)
        for k in range(gills or 12): a = k / (gills or 12) * TAU; d = u * math.cos(a) + v * math.sin(a); c.add(sweep([q - up * h * 0.30 + d * r * 0.86, q + d * R * 0.44 - up * R * 0.13, q + d * R * 0.80 + up * R * 0.13, q + d * R * 0.985 + up * R * 0.32], [0.012, R * 0.035, R * 0.035, 0.008], ring=5, samples=2, name='gill'), under, bind, anchor=anchor)
        return q
    turned(c, q, up, [(R * a, R * b) for a, b in CAPS[kind]], top, bind, anchor, seg=seg, name='cap', sharp=60)
    ball_at(c, q + up * R * 0.015, R * 0.93, under, bind, (1, 1, 0.10), 'gills', anchor=anchor, seg=seg, rings=6, d=up)
    nn, u, v = frame(up, up=Y); prof = CAPS[kind]
    for k in range(n):
        t = (k + 0.4) / n; a = k * 2.39996 + seed; i = 2 + min(3, int((1 - t) * 4)); f = (1 - t) * 4 - (i - 2); rr = lerp(prof[i][0], prof[i + 1][0], f); hh = lerp(prof[i][1], prof[i + 1][1], f)
        d = u * math.cos(a) + v * math.sin(a); s = R * (0.075 + 0.06 * rnd(k, seed)); ball_at(c, q + d * R * rr + up * R * hh, s, dots, bind, (1, 1, 0.55), 'wart', anchor=anchor, seg=8, rings=5, d=(d * rr + up * (0.45 + hh)).normalized())
    return q


def shelf(c, at, out, R, bind, anchor=None, top='shelf', hem='gill', up=Z, thick=0.26):
    """A bracket fungus growing out of whatever is behind it, along `out`."""
    at, out = Vector(at), Vector(out).normalized(); o = at + out * R * 0.30
    ball_at(c, o, R, hem, bind, (1, 1, thick * 0.80), 'shelf', anchor=anchor, seg=16, rings=7, d=up)
    ball_at(c, o + Vector(up).normalized() * R * 0.075, R * 0.93, top, bind, (1, 1, thick), 'shelf', anchor=anchor, seg=16, rings=7, d=up)


def moss(c, pts, r, bind, anchor=None, color='moss', color2='moss2', seed=0.0):
    for k, p in enumerate(pts): ball_at(c, p, r * (0.75 + 0.5 * rnd(k, seed)), color if k % 3 else color2, bind, (1, 1, 0.72), 'moss', anchor=anchor, seg=9, rings=6)


# ================================================================================================ hedgehogs with a wood on their back
def quill(c, p, d, L, r, bind, anchor=None, base='quill', tip='tip'):
    p, d = Vector(p), Vector(d).normalized()
    c.add(sweep([p - d * r * 0.8, p + d * L * 0.62], [r, r * 0.50], ring=5, samples=1, name='quill'), base, bind, anchor=anchor)
    c.add(sweep([p + d * L * 0.58, p + d * L], [r * 0.54, 0.004], ring=5, samples=1, name='quill'), tip, bind, anchor=anchor)


def hood(c, L=0.30, r=0.045, n=90, ce=(0, 0.06, 2.46), rad=(0.53, 0.53, 0.49), bind=HEAD, front=0.42, seed=0.0, skip=None):
    """Quills over the head, combed back from the brow."""
    ball_at(c, Vector(ce) + Vector((0, 0.075, 0.045)), 1.0, 'quill', bind, (rad[0] * 0.985, rad[1] * 0.96, rad[2] * 0.98), 'hood', seg=20, rings=12)
    for k, d in enumerate(fib(n, seed)):
        if d.y * 0.85 + d.z * 0.62 < front - 0.1 * rnd(k, seed): continue
        if skip and skip(d): continue
        p = Vector(ce) + Vector((d.x * rad[0], d.y * rad[1], d.z * rad[2])); e = (d + Vector((0, 0.55, 0.10))).normalized(); quill(c, p, e, L * (0.80 + 0.4 * rnd(k, seed + 2)), r, bind, HA if d.z > 0 else None)


def back_quills(c, L=0.34, r=0.048, rows=7, z0=2.02, z1=0.86, wide=1.55, per=9, seed=0.0, lift=0.55, skip=None):
    for j in range(rows):
        z = lerp(z0, z1, j / (rows - 1)); m = per - (j == 0) - (j == rows - 1)
        for k in range(m):
            a = math.pi + ((k + 0.5 * (j % 2)) / (m - 0.5) - 0.5) * 2 * wide + (rnd(k, j) - 0.5) * 0.12
            if skip and skip(a, z): continue
            p, nn = torso(c, a, z); quill(c, p, (nn + Vector((0, 0.10, lift))).normalized(), L * (0.82 + 0.36 * rnd(k * 3 + j, seed)), r, BACKB, AN)


def hedge_head(c, iris='#4a2e22', big=1.0, nose_up=0.06, ear=0.17, cheek=True, brow=None):
    b = big
    ball_at(c, (0, 0.02, 2.44), 0.52 * b, 'face', HEAD, (1.0, 0.96, 0.92), 'skull', seg=22, rings=14)
    c.add(sweep([(0, -0.20, 2.38), (0, -0.52 * b, 2.36), (0, -0.80 * b, 2.37 + nose_up), (0, -0.98 * b, 2.40 + nose_up * 1.6)], [0.42 * b, 0.275 * b, 0.145 * b, 0.085 * b], flat=0.92, up=Z, ring=16, samples=5, name='snout'), 'face', HEAD)
    ball_at(c, (0, -1.02 * b, 2.425 + nose_up * 1.7), 0.095 * b, 'nose', HEAD, (1.15, 0.9, 0.95), 'nose', seg=12, rings=8)
    for s in (1, -1):
        c.add(sweep([(0.0, -0.86 * b, 2.265 + nose_up), (0.10 * s, -0.74 * b, 2.20), (0.23 * s, -0.54 * b, 2.20)], [0.012, 0.019, 0.006], ring=5, samples=4, name='mouth'), 'nose', HEAD)
        e = Vector((0.40 * s * b, 0.02, 2.79)); d = Vector((0.62 * s, -0.42, 0.55)).normalized()
        ball_at(c, e, ear * b, 'ear', HEAD, (1, 1, 0.34), 'ear', seg=14, rings=8, d=d); ball_at(c, e + d * ear * 0.17, ear * b * 0.68, 'inner', HEAD, (1, 1, 0.30), 'ear_in', seg=12, rings=6, d=d)
        if cheek: ball_at(c, on((0, 0.02, 2.44), (0.52 * b, 0.50 * b, 0.48 * b), 0.92 * s, -0.22, 0.985), 0.085, 'cheek', HEAD, (1.15, 0.85, 0.32), 'cheek', d=(0.78 * s, -0.6, -0.15))
        if brow: c.add(sweep([(0.10 * s, -0.50 * b, 2.67), (0.26 * s, -0.46 * b, 2.735), (0.42 * s, -0.30 * b, 2.70)], [0.03, 0.055, 0.015], flat=0.6, up=FRONT, ring=7, name='brow'), brow, HEAD)
    new_eyes(c, (0.235 * b, -0.440 * b, 2.555), 0.135, 0.34, iris, big=0.86)


def hedge_body(c, big=1.0, r=0.20, paw=0.225, claw=0.036):
    frog_base(c, 'fur', 'face', wide=0.84)
    c.scale((1.05 * big, 1.10 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, color='fur', r=r, paw=paw, claws='nose', clawr=claw, foot='fur')


def pincap(c):
    colors(c, fur='#a87a55', face='#f3dfc0', quill='#6e4a34', tip='#e6c79a', nose='#3a2620', ear='#a87a55', inner='#eeb39a', cheek='#ef9c86', cap='#d8402e', gill='#f1dcb4', stalk='#efe2c8', dot='#fbf4e4')
    chicken_ball(c, 'fur')
    eyes(c, *HEN_EYES, iris='#4a2e22', big=0.80)
    ball_at(c, (0, -0.40, 0.60), 0.62, 'face', BLOB, (1.14, 0.93, 0.96), 'face', seg=22, rings=13)
    c.add(sweep([(0, -0.80, 0.56), (0, -1.02, 0.58), (0, -1.16, 0.63)], [0.24, 0.13, 0.08], flat=0.92, up=Z, ring=14, samples=4, name='snout'), 'face', BLOB)
    ball_at(c, (0, -1.20, 0.655), 0.090, 'nose', BLOB, (1.15, 0.9, 0.95), 'nose'); mouth(c, (0, -0.98, 0.40), 0.12, 'nose', BLOB)
    for s in (1, -1):
        e = Vector((0.60 * s, -0.16, 1.26)); d = Vector((0.62 * s, -0.50, 0.50)).normalized(); ball_at(c, e, 0.20, 'ear', TOP, (1, 1, 0.34), 'ear', seg=14, rings=8, d=d); ball_at(c, e + d * 0.035, 0.135, 'inner', TOP, (1, 1, 0.30), 'ear_in', seg=12, rings=6, d=d)
        ball_at(c, on((0, -0.40, 0.60), (0.70, 0.575, 0.60), 0.80 * s, -0.12, 1.0), 0.10, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.72 * s, -0.66, 0))
        ball_at(c, (0.76 * s, -0.46, 0.36), 0.14, 'fur', 'near:Head,Body', (0.9, 1.1, 0.9), 'paw', seg=12); ball_at(c, (0.38 * s, -0.46, 0.09), 0.18, 'fur', 'near:Body', (0.95, 1.2, 0.60), 'foot', seg=14)
    for k, d in enumerate(fib(190, 0.3)):
        if d.y * 0.80 + d.z * 0.62 < 0.24 or d.z < -0.55: continue
        if (Vector((d.x, d.y - 0.10, d.z)) - Vector((0, 0, 1))).length < 0.40: continue
        p, nn = c.surface((0, 0, 0.82), d); quill(c, p, (nn + Vector((0, 0.45, 0.14))).normalized(), 0.32 * (0.8 + 0.4 * rnd(k, 1)), 0.058, BLOB if d.z < 0.45 else TOP)
    shroom(c, (0, 0.10, 1.56), (0.05, -0.04, 1), 0.56, 0.24, TOP, (0, 0.05, 1.6), n=9, r=0.20, seed=0.4)
    shroom(c, (0.50, 0.34, 1.38), (0.6, 0.35, 1), 0.20, 0.22, TOP, (0.3, 0.2, 1.5), n=4, seed=2)


def sporquill(c):
    colors(c, fur='#9a6d4a', face='#f3dfc0', quill='#5f3f2d', tip='#e3c190', nose='#33211c', ear='#9a6d4a', inner='#eaa88e', cheek='#ef9c86', cap='#cf3a2a', cap2='#e08a2c', gill='#f1dcb4', stalk='#efe2c8', dot='#fbf4e4', moss='#6f9a4a', moss2='#93b85a', leaf='#5f9a4a')
    hedge_body(c); hedge_head(c); hood(c, skip=lambda d: d.z > 0.90)
    back_quills(c, skip=lambda a, z: abs(a - 2.55) < 0.30 and abs(z - 1.72) < 0.18)
    shroom(c, (0, 0.10, 2.90), (0.04, 0.02, 1), 0.43, 0.20, HEAD, HA, n=8, r=0.15, seed=0.4)
    p, nn = torso(c, 2.55, 1.72); shroom(c, p, nn + Z * 1.1, 0.22, 0.34, BACKB, AN, 'dome', 'cap2', n=5, seed=1)
    p, nn = torso(c, 3.75, 1.45); shroom(c, p, nn + Z * 0.8, 0.17, 0.32, BACKB, AN, 'bell', 'cap2', n=0, seed=3)
    # a collar of moss
    pts = [(math.cos(k / 20 * TAU) * 0.44, 0.06 + math.sin(k / 20 * TAU) * 0.43, 1.96 + 0.03 * math.sin(k * 2.2)) for k in range(20)]; moss(c, pts, 0.115, 'near:Torso,Neck', (0, 0.1, 1.9))


def toadbristle(c):
    colors(c, fur='#855a3c', face='#efd8b4', quill='#4d3224', tip='#e6b878', nose='#2b1b17', ear='#855a3c', inner='#e29c80', cheek='#e88f74', cap='#c23224', cap2='#e0862a', gill='#f4dfb0', stalk='#ecdcbc', dot='#fbf4e4', moss='#5f8a42', moss2='#86ac50', shelf='#b8622e')
    hedge_body(c, 1.08, r=0.22, paw=0.25, claw=0.044); hedge_head(c, '#8a4a1e', big=1.04, brow='quill')
    hood(c, L=0.40, r=0.055, n=84, seed=1, skip=lambda d: d.z > 0.88)
    busy = [(2.45, 1.85), (3.95, 1.70), (3.14, 1.40)]
    back_quills(c, L=0.46, r=0.058, rows=6, per=8, seed=2, skip=lambda a, z: any(abs(a - x) < 0.28 and abs(z - y) < 0.17 for x, y in busy))
    shroom(c, (0, 0.10, 2.92), (0, 0.02, 1), 0.60, 0.24, HEAD, HA, n=12, r=0.18, seed=0.4, seg=26)
    for k, (a, z) in enumerate(busy): p, nn = torso(c, a, z); shroom(c, p, nn + Z * 1.0, (0.27, 0.23, 0.30)[k], (0.40, 0.36, 0.44)[k], BACKB, AN, ('dome', 'bell', 'dome')[k], 'cap2' if k < 2 else 'cap', n=(6, 0, 6)[k], seed=k)
    pts = [(math.cos(k / 22 * TAU) * 0.49, 0.06 + math.sin(k / 22 * TAU) * 0.48, 1.97 + 0.03 * math.sin(k * 2.2)) for k in range(22)]; moss(c, pts, 0.135, 'near:Torso,Neck', (0, 0.1, 1.9))
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(3): shelf(c, ((1.00 + 0.17 * k) * s, 0.17, 1.98), (0, 0.15, 1), 0.23 - 0.03 * k, B, an, up=(0.75 * s, 0, 0.75))
        Bs, ans = shoulder(s, side)
        for k in range(5): a = (k - 2) * 0.55; quill(c, (0.62 * s, 0.15 + 0.20 * math.sin(a), 1.98 + 0.12 * math.cos(a)), (0.55 * s, math.sin(a), 0.9), 0.40, 0.058, Bs, ans)


def morel(c, at, up, R, H, bind, anchor=None, rib='rib', pit='pit', rows=6, per=9):
    """A tall cap full of pits, like a honeycomb that melted."""
    at = Vector(at); n, u, v = frame(up, up=Y)
    prof = lambda t: R * (0.62 + 0.62 * math.sin(math.pi * (0.18 + 0.66 * t))) * (1 if t < 0.82 else math.sqrt(max(0, 1 - ((t - 0.82) / 0.18) ** 2)) * 0.98 + 0.02) * 0.86
    turned(c, at, n, [(max(0.01, prof(k / 12)), H * k / 12) for k in range(13)], pit, bind, anchor, seg=22, name='cap', sharp=80)
    for j in range(rows + 1):
        t0 = 0.02 + 0.86 * j / rows
        for k in range(per):
            a = (k + 0.5 * (j % 2)) / per * TAU; P = lambda aa, t: at + (u * math.cos(aa) + v * math.sin(aa)) * prof(min(1, t)) * 1.02 + n * H * min(1, t)
            w = R * 0.062
            if j < rows:
                t1 = t0 + 0.86 / rows
                for e in (0.5, -0.5): c.add(sweep([P(a, t0), P(a + e * TAU / per * 0.62, lerp(t0, t1, 0.55)), P(a + e * TAU / per, t1)], w, ring=5, samples=1, name='rib'), rib, bind, anchor=anchor)
    top = at + n * H; ball_at(c, top - n * R * 0.10, R * 0.30, rib, bind, (1, 1, 0.6), 'tip', anchor=anchor, seg=12, rings=7, d=n)


def bramble(c, pts, r, bind, anchor=None, color='vine', thorn='thorn', n=9, size=0.12, seed=0.0):
    """A runner with thorns."""
    c.add(sweep(pts, r, ring=7, samples=5, name='vine'), color, bind, anchor=anchor); fine = [q for _, q in spline([Vector(p) for p in pts], 12)]
    for k in range(n):
        i = int((k + 0.5) / n * (len(fine) - 2)); p = fine[i]; f = (fine[i + 1] - p).normalized(); nn, u, v = frame(f, up=Z); a = k * 2.4 + seed; d = (u * math.cos(a) + v * math.sin(a) + f * 0.3).normalized()
        c.add(sweep([p, p + d * size], horn(r * 0.9), ring=5, samples=2, name='thorn'), thorn, bind, anchor=anchor)


def thornmorel(c):
    colors(c, fur='#6f4b33', face='#ead0a8', quill='#3b2a22', tip='#e8a24e', nose='#241613', ear='#6f4b33', inner='#d98e72', cheek='#df8468', cap='#b3301f', cap2='#dd7f24', gill='#f4dfb0', stalk='#e8d6b2', dot='#fbf4e4', moss='#557e3c', moss2='#7ba148', shelf='#a5542a', rib='#c08a4e', pit='#5a3a24', vine='#5d6b2e', thorn='#d9b04c', eye='#ffb52e')
    hedge_body(c, 1.15, r=0.235, paw=0.27, claw=0.052); hedge_head(c, '#d07a1c', big=1.06, brow='quill', cheek=False)
    hood(c, L=0.50, r=0.062, n=78, seed=1, skip=lambda d: d.z > 0.84)
    busy = [(2.35, 1.86), (3.95, 1.86), (2.75, 1.30), (3.60, 1.36)]
    back_quills(c, L=0.62, r=0.068, rows=6, per=7, seed=2, skip=lambda a, z: any(abs(a - x) < 0.26 and abs(z - y) < 0.16 for x, y in busy))
    ball_at(c, (0, 0.10, 2.93), 0.30, 'stalk', HEAD, (1, 1, 0.5), 'stalk', anchor=HA, seg=16)
    morel(c, (0, 0.10, 2.94), (0, 0.10, 1), 0.44, 0.96, HEAD, HA)
    for k, (a, z) in enumerate(busy): p, nn = torso(c, a, z); morel(c, p + (nn + Z).normalized() * 0.22, nn + Z * 1.0, 0.16 + 0.03 * (k % 2), 0.38, BACKB, AN, rows=3, per=7); c.add(sweep([p, p + (nn + Z).normalized() * 0.28], 0.075, ring=8, samples=1, name='stalk'), 'stalk', BACKB, anchor=AN)
    girdle_pts = [(math.cos(k / 14 * TAU) * 0.60, 0.05 + math.sin(k / 14 * TAU) * 0.62, 1.08 + 0.05 * math.sin(k * 1.7)) for k in range(15)]; bramble(c, girdle_pts, 0.045, 'near:Hips,Abdomen', (0, 0.1, 1.0), n=16, size=0.15)
    pts = [(math.cos(k / 22 * TAU) * 0.52, 0.06 + math.sin(k / 22 * TAU) * 0.51, 1.97 + 0.03 * math.sin(k * 2.2)) for k in range(22)]; moss(c, pts, 0.14, 'near:Torso,Neck', (0, 0.1, 1.9))
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        bramble(c, [((0.86 + 0.13 * k) * s, 0.17 + 0.262 * math.cos(k * 1.15), 1.83 + 0.262 * math.sin(k * 1.15)) for k in range(6)], 0.040, arm_weights(s, side), None, n=9, size=0.14, seed=s)
        Bs, ans = shoulder(s, side); ball_at(c, (0.62 * s, 0.15, 1.95), 0.30, 'quill', Bs, (1.05, 1, 0.8), 'shoulder', anchor=ans, seg=14, rings=9)
        for k in range(7): a = (k - 3) * 0.48; quill(c, (0.66 * s, 0.15 + 0.24 * math.sin(a), 2.00 + 0.14 * math.cos(a)), (0.62 * s, math.sin(a), 0.85), 0.58 - 0.05 * abs(k - 3), 0.072, Bs, ans)


def threads(c, at, d, L, bind, anchor=None, n=5, r=0.018, color='thread', bead='glow', spread=0.28, seed=0.0):
    """White threads of the wood wide web, hanging and forking, a bead of light at each end."""
    at, d = Vector(at), Vector(d).normalized()
    for k in range(n):
        e = (d + Vector(((rnd(k, seed) - 0.5), (rnd(k, seed + 1) - 0.5) * 0.7, (rnd(k, seed + 2) - 0.5) * 0.3)) * spread * 2).normalized(); l = L * (0.6 + 0.5 * rnd(k, seed + 3)); w = Vector((math.sin(k * 2.1 + seed), 0.4, 0)) * 0.05
        q = at + e * l * 0.45 + w; g = at + e * l; c.add(sweep([at, q, g - w * 0.5], [r * 1.3, r, r * 0.45], ring=5, samples=3, name='thread'), color, bind, anchor=anchor); ball_at(c, g - w * 0.5, r * 2.3, bead, bind, name='bead', anchor=anchor, seg=8, rings=6)
        f = q + (e + Vector((0.5 if k % 2 else -0.5, 0.1, 0))).normalized() * l * 0.32; c.add(sweep([q, f], [r * 0.8, r * 0.35], ring=4, samples=1, name='thread'), color, bind, anchor=anchor)


def myceliarch(c):
    colors(c, fur='#4d3830', face='#ecd6b4', quill='#2b2126', tip='#ffbe5a', nose='#1c1214', ear='#4d3830', inner='#c97f6a', cheek='#df8468', cap='#a42a22', cap2='#f09a2e', gill='#ffe0a0', stalk='#e8dcc4', dot='#fff6e0', moss='#3f6b4a', moss2='#5f8f5a', shelf='#8c4630', thread='#f0ead8', glow='#ffc04a', gold='#e0a43a')
    hedge_body(c, 1.20, r=0.25, paw=0.29, claw=0.058); hedge_head(c, '#ff9a1e', big=1.08, brow='quill', cheek=False)
    hood(c, L=0.56, r=0.064, n=78, seed=1, skip=lambda d: d.z > 0.72)
    busy = [(2.30, 1.90), (3.98, 1.90), (3.14, 1.62), (2.55, 1.28), (3.75, 1.28)]
    back_quills(c, L=0.72, r=0.072, rows=6, per=7, seed=2, skip=lambda a, z: any(abs(a - x) < 0.28 and abs(z - y) < 0.17 for x, y in busy))
    # the ring on its head: small lights round one old cap
    shroom(c, (0, 0.10, 2.90), (0, 0.03, 1), 0.66, 0.42, HEAD, HA, n=15, r=0.20, seed=0.4, seg=28)
    for k in range(9): a = k / 9 * TAU + 0.35; d = Vector((math.cos(a), math.sin(a), 0)); shroom(c, Vector((0, 0.10, 2.80)) + d * 0.42, d * 0.62 + Z, 0.150, 0.30 + 0.05 * (k % 2), HEAD, HA, 'funnel', 'cap2', 'glow', 'stalk', r=0.045, seg=14, gills=8)
    for k, (a, z) in enumerate(busy): p, nn = torso(c, a, z); shroom(c, p, nn + Z * 1.05, (0.28, 0.28, 0.40, 0.24, 0.24)[k], (0.52, 0.52, 0.66, 0.40, 0.40)[k], BACKB, AN, 'funnel' if k != 2 else 'dome', 'cap2' if k != 2 else 'cap', 'glow' if k != 2 else 'gill', n=9, r=0.085, seed=k)
    pts = [(math.cos(k / 24 * TAU) * 0.56, 0.06 + math.sin(k / 24 * TAU) * 0.55, 1.98 + 0.03 * math.sin(k * 2.2)) for k in range(24)]; moss(c, pts, 0.15, 'near:Torso,Neck', (0, 0.1, 1.9))
    for k in range(6): p, nn = torso(c, math.pi + (k - 2.5) * 0.42, 1.00); threads(c, p, nn * 0.9 - Z * 1.0, 0.72, HIPS, (0, 0.4, 1.0), n=3, seed=k)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); Bs, ans = shoulder(s, side)
        for k in range(3): shelf(c, ((0.98 + 0.18 * k) * s, 0.17, 2.00), (0, 0.15, 1), 0.27 - 0.035 * k, B, an, up=(0.75 * s, 0, 0.75))
        ball_at(c, (0.64 * s, 0.15, 1.96), 0.33, 'moss', Bs, (1.05, 1, 0.75), 'shoulder', anchor=ans, seg=14, rings=9)
        shroom(c, (0.70 * s, 0.15, 2.12), (0.42 * s, 0.05, 1), 0.36, 0.34, Bs, ans, 'funnel', 'cap2', 'glow', 'stalk', r=0.11, seg=22, gills=14)
        shroom(c, (0.94 * s, -0.02, 2.02), (0.80 * s, -0.3, 1), 0.20, 0.26, Bs, ans, 'funnel', 'cap2', 'glow', 'stalk', r=0.06, seg=16, gills=10)
        threads(c, (1.30 * s, 0.22, 1.62), (0.05 * s, 0.1, -1), 0.46, B, an, n=4, seed=s + 5)
    # the ring on the breast
    p, nn = torso(c, 0, 1.52, 0.30)
    for k in range(8): a = k / 8 * TAU; q, m = torso(c, 0.42 * math.sin(a), 1.44 + 0.27 * math.cos(a), 0.09); ball_at(c, q, 0.052, 'glow', TORSO, (1, 1, 0.6), 'ring', anchor=CHEST, seg=9, rings=6, d=m)


# ================================================================================================ badgers with ore in the face
def nugget(c, at, r, n, bind, anchor=None, color='ore', seed=0.0, flat=0.7):
    put(c.add(gem(r, 'nugget', detail=1, scale=(1.0 + 0.25 * rnd(seed, 1), 0.9, flat)), color, bind, anchor=anchor), at, n, roll=seed * 1.7)


def badger_head(c, iris='#5a3a22', big=1.0, ore=7, size=0.10, brow=False, fangs=0.0):
    b = big; ce = Vector((0, 0.04, 2.44)); rad = (0.60 * b, 0.54 * b, 0.475 * b)
    ball_at(c, ce, 1.0, 'white', HEAD, rad, 'skull', seg=24, rings=14)
    c.add(sweep([(0, -0.18, 2.36), (0, -0.50 * b, 2.32), (0, -0.78 * b, 2.30), (0, -0.93 * b, 2.30)], [0.42 * b, 0.325 * b, 0.235 * b, 0.175 * b], flat=0.86, up=Z, ring=18, samples=4, name='muzzle'), 'white', HEAD)
    ball_at(c, (0, -0.965 * b, 2.365), 0.125 * b, 'nose', HEAD, (1.25, 0.80, 0.80), 'nose', seg=14, rings=9)
    c.add(sweep([(0, -0.985 * b, 2.28), (0, -0.965 * b, 2.19)], [0.016, 0.014], ring=5, samples=1, name='mouth'), 'nose', HEAD)
    for s in (1, -1):
        c.add(sweep([(0, -0.965 * b, 2.19), (0.12 * s, -0.90 * b, 2.13), (0.28 * s, -0.64 * b, 2.14)], [0.014, 0.021, 0.007], ring=5, samples=4, name='mouth'), 'nose', HEAD)
        # the dark stripe, from the nose over the eye to the ear and down the neck
        way = [(0.155 * s * b, -0.80 * b, 2.42), (0.215 * s * b, -0.60 * b, 2.52), (0.30 * s * b, -0.41 * b, 2.645), (0.375 * s * b, -0.12, 2.80 * (1 if b == 1 else 1)), (0.40 * s * b, 0.22, 2.80), (0.38 * s * b, 0.46, 2.58), (0.32 * s, 0.52, 2.25)]
        c.add(sweep(way, [0.045 * b, 0.105 * b, 0.150 * b, 0.165 * b, 0.160 * b, 0.145, 0.10], flat=0.42, up=(0.75 * s, -0.40, 1), ring=12, samples=5, name='stripe'), 'stripe', HEAD)
        e = Vector((0.50 * s * b, 0.10, 2.80)); d = Vector((0.80 * s, -0.35, 0.60)).normalized()
        ball_at(c, e, 0.165 * b, 'white', HEAD, (1, 1, 0.42), 'ear', seg=14, rings=8, d=d); ball_at(c, e + d * 0.032, 0.125 * b, 'stripe', HEAD, (1, 1, 0.36), 'ear_in', seg=12, rings=7, d=d)
        for k in range(3): c.add(sweep([(0.50 * s * b, -0.06 + 0.12 * k, 2.26), (0.63 * s * b, 0.02 + 0.13 * k, 2.14 - 0.04 * k), (0.64 * s * b, 0.12 + 0.14 * k, 2.02 - 0.05 * k)], horn(0.10), flat=0.6, up=(s, 0, 0.3), ring=7, samples=3, name='tuft'), 'white', HEAD)
        if fangs: c.add(sweep([(0.15 * s, -0.82 * b, 2.17), (0.165 * s, -0.86 * b, 2.17 - fangs)], horn(0.035), ring=7, samples=2, name='fang'), 'fang', HEAD)
    new_eyes(c, (0.262 * b, -0.555 * b, 2.590), 0.142, 0.34, iris, big=0.86, lid='stripe' if brow else None)
    # the middle stripe: gold as it comes out of the mountain
    for k in range(ore):
        t = k / max(1, ore - 1); a = -0.62 + 1.85 * t; o = ce + Vector((0, rad[1] * math.sin(a), rad[2] * math.cos(a))); n = Vector((0, math.sin(a), math.cos(a)))
        for q in ((0,) if k % 2 == 0 else (-1, 1)): nugget(c, o + X * q * size * 0.75 + n * size * 0.12, size * (0.85 + 0.4 * rnd(k, q + 2)), n + X * q * 0.3, HEAD, HA, 'ore' if (k + q) % 3 else 'ore2', seed=k + q * 0.3)


def pick_claws(c, L=0.34, r=0.062, color='claw', n=4, curve=0.5, x=1.76, feet=True):
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(n):
            a = (k - (n - 1) / 2) * 0.50; d = Vector((0.95 * s, -0.28, math.sin(a) * 0.62)).normalized(); p = Vector((x * s, 0.10, 1.83 + 0.15 * math.sin(a) * 1.5)); l = L * (1.0 - 0.10 * abs(k - (n - 1) / 2))
            c.add(sweep([p - d * 0.06, p + d * l * 0.45 - Y * l * 0.04, p + d * l * 0.85 - Y * l * curve * 0.42, p + d * l - Y * l * curve * 0.85], [r * 1.05, r, r * 0.62, 0.006], flat=0.72, up=Z, ring=8, samples=3, name='claw'), color, B, anchor=an)
        if feet:
            for k in range(3): c.add(sweep([((0.21 + 0.14 * k) * s, -0.16, 0.10), ((0.20 + 0.15 * k) * s, -0.32, 0.07), ((0.20 + 0.15 * k) * s, -0.43, 0.02)], horn(r * 0.92), ring=7, samples=2, name='claw'), color, 'near:Foot.' + side)


def badger_body(c, big=1.0, r=0.24, paw=0.28):
    frog_base(c, 'fur', 'stripe', wide=0.86)
    c.scale((1.10 * big, 1.12 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, color='stripe', r=r, paw=paw, foot='stripe')
    c.add(sweep([(0, 0.44, 0.98), (0, 0.68, 0.98), (0, 0.90, 1.10)], [0.13, 0.165, 0.03], flat=0.8, up=Z, ring=11, samples=4, name='tail'), 'white', HIPS, anchor=(0, 0.4, 0.95))


def rock_pad(c, at, d, R, bind, anchor=None, n=6, seed=0.0, ore=3, color='rock', color2='rock2', thick=0.34):
    """Plates of rock lying on one another, gold between them."""
    at = Vector(at); nn, u, v = frame(d, up=Y)
    ball_at(c, at, R * 0.86, color2, bind, (1, 1, 0.62), 'rock', anchor=anchor, seg=14, rings=8, d=nn)
    for k in range(n):
        a = k / n * TAU + rnd(k, seed) * 0.4; e = 0.62 if k else 1.4; g = (nn * math.sin(e) + (u * math.cos(a) + v * math.sin(a)) * math.cos(e)).normalized(); q = R * (0.60 + 0.22 * rnd(k, seed + 1))
        put(c.add(slab(q, q * 0.90, R * thick, n=6, seed=k * 1.7 + seed), color if k % 2 else color2, bind, anchor=anchor), at + g * R * 0.62, g, roll=k * 1.1)
    for k in range(ore): a = k / ore * TAU + 0.7 + seed; g = (nn * 0.9 + (u * math.cos(a) + v * math.sin(a)) * 0.8).normalized(); nugget(c, at + g * R * 0.88, R * 0.24, g, bind, anchor, 'ore' if k % 2 else 'ore2', seed=k + seed)


def badgit(c):
    colors(c, fur='#8b8a90', white='#f4efe6', stripe='#2f2d36', nose='#26232b', ore='#f2b632', ore2='#ffd66a', claw='#d9cfc0', cheek='#eaa79a')
    chicken_ball(c, 'fur')
    eyes(c, *HEN_EYES, iris='#5a3a22', big=0.78)
    ball_at(c, (0, -0.36, 0.66), 0.64, 'white', BLOB, (1.12, 0.93, 1.0), 'face', seg=22, rings=13)
    c.add(sweep([(0, -0.78, 0.56), (0, -1.00, 0.54), (0, -1.12, 0.54)], [0.27, 0.20, 0.10], flat=0.86, up=Z, ring=14, samples=4, name='snout'), 'white', BLOB)
    ball_at(c, (0, -1.13, 0.60), 0.105, 'nose', BLOB, (1.25, 0.8, 0.8), 'nose'); mouth(c, (0, -1.02, 0.40), 0.12, 'nose', BLOB)
    for s in (1, -1):
        o = Vector((0, 0, 0.82)); way = []
        for x, y, z in ((0.50, -0.72, 0.36), (0.50, -0.55, 0.62), (0.50, -0.26, 0.86), (0.52, 0.10, 0.92), (0.54, 0.45, 0.76), (0.55, 0.80, 0.42), (0.52, 1.0, 0.05)): p, nn = c.surface(o, (x * s, y, z)); way.append(p + nn * 0.02)
        c.add(sweep(way, [0.10, 0.20, 0.215, 0.21, 0.20, 0.17, 0.08], flat=0.40, up=(0.7 * s, -0.5, 0.8), ring=12, samples=6, name='stripe'), 'stripe', BLOB)
        e = Vector((0.66 * s, 0.10, 1.36)); d = Vector((0.75 * s, -0.40, 0.60)).normalized(); ball_at(c, e, 0.21, 'white', TOP, (1, 1, 0.42), 'ear', seg=14, rings=8, d=d); ball_at(c, e + d * 0.04, 0.155, 'stripe', TOP, (1, 1, 0.36), 'ear_in', seg=12, rings=7, d=d)
        ball_at(c, on((0, -0.36, 0.66), (0.72, 0.60, 0.64), 0.98 * s, -0.22, 1.0), 0.10, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.8 * s, -0.55, -0.1))
        ball_at(c, (0.80 * s, -0.48, 0.38), 0.17, 'stripe', 'near:Head,Body', (0.9, 1.15, 0.9), 'paw', seg=14); ball_at(c, (0.42 * s, -0.44, 0.10), 0.20, 'stripe', 'near:Body', (0.95, 1.25, 0.60), 'foot', seg=14)
        for k in range(3): c.add(sweep([((0.74 + 0.07 * k) * s, -0.62, 0.40), ((0.73 + 0.08 * k) * s, -0.78, 0.36), ((0.72 + 0.08 * k) * s, -0.86, 0.28)], horn(0.040), ring=6, samples=2, name='claw'), 'claw', 'near:Head,Body')
        for k in range(3): c.add(sweep([((0.32 + 0.09 * k) * s, -0.62, 0.09), ((0.31 + 0.10 * k) * s, -0.78, 0.04)], horn(0.040), ring=6, samples=2, name='claw'), 'claw', 'near:Body')
    c.recolor('white', cells=[(0, 0)], fn=lambda p, i: p.z > 0.85 and p.y < 0.62 and abs(p.x) < 0.42)
    for k in range(5): t = k / 4; p, nn = c.surface((0, 0, 0.82), (0, -0.62 + 1.25 * t, 0.86)); nugget(c, p + nn * 0.05, 0.125 * (1.0 if k % 2 == 0 else 0.8), nn, TOP, None, 'ore' if k % 2 else 'ore2', seed=k)
    c.add(sweep([(0, 0.86, 0.56), (0, 1.10, 0.62), (0, 1.30, 0.80)], [0.15, 0.19, 0.03], flat=0.8, up=Z, ring=11, samples=4, name='tail'), 'white', 'near:Body')


def stripick(c):
    colors(c, fur='#7c7b84', white='#f3ede3', stripe='#2a2831', nose='#211f27', ore='#f0b02c', ore2='#ffd25e', claw='#cfc4b4', rock='#7a6f68', rock2='#5d544f')
    badger_body(c); badger_head(c, ore=6, size=0.095); pick_claws(c, 0.34, 0.060)
    for s, side in ((1, 'L'), (-1, 'R')): B, an = shoulder(s, side); rock_pad(c, (0.62 * s, 0.15, 1.96), (0.35 * s, 0, 1), 0.28, B, an, n=5, seed=s, ore=2)
    for k in range(6): p, nn = torso(c, math.pi, 1.98 - 0.17 * k); nugget(c, p + nn * 0.03, 0.085 + 0.02 * (k % 2), nn, BACKB, AN, 'ore' if k % 2 else 'ore2', seed=k)


def lodestripe(c):
    colors(c, fang='#fff6e4', fur='#66656f', white='#efe8dc', stripe='#25232c', nose='#1d1b22', ore='#eda826', ore2='#ffcf58', claw='#c4b7a4', rock='#6b605a', rock2='#4e4642', gold='#ffbf3c')
    badger_body(c, 1.08, r=0.26, paw=0.31); badger_head(c, '#b8781e', big=1.04, ore=8, size=0.115, brow=True, fangs=0.12); pick_claws(c, 0.46, 0.074)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); rock_pad(c, (0.64 * s, 0.15, 1.98), (0.40 * s, 0, 1), 0.35, B, an, n=7, seed=s, ore=4)
        Ba, ana = arm(s, side); rock_pad(c, (1.20 * s, 0.17, 1.98), (0.05 * s, 0.1, 1), 0.27, Ba, ana, n=6, seed=s + 2, ore=3)
        torso_seam(c, [(1.2 * s, 1.66), (1.6 * s, 1.36), (1.25 * s, 1.05)], 0.030, 'gold', seed=s); torso_seam(c, [(2.1 * s, 1.78), (1.6 * s, 1.36), (2.3 * s, 1.0)], 0.026, 'gold', seed=s + 3)
    for k in range(7):
        for q in ((0,) if k % 2 == 0 else (-1, 1)): p, nn = torso(c, math.pi + q * 0.17, 2.02 - 0.16 * k); nugget(c, p + nn * 0.04, 0.115 + 0.02 * (k % 3), nn, BACKB, AN, 'ore' if (k + q) % 2 else 'ore2', seed=k + q)


def crystals(c, at, d, size, n, bind, anchor=None, cols=('ore', 'ore2'), seed=0.0, spread=0.75, w=0.30, tip=0.4):
    at = Vector(at); nn, u, v = frame(d, up=Y)
    for k in range(n):
        a = k * 2.39996 + seed; q = math.sqrt(k / n) * spread; g = (nn + (u * math.cos(a) + v * math.sin(a)) * q).normalized(); L = size * (1.0 - 0.52 * k / n) * (0.85 + 0.3 * rnd(k, seed))
        put(c.add(crystal(L, L * w * (0.8 + 0.4 * rnd(k, seed + 1)), facets=6, tip=tip, base=0.78, name='crystal'), cols[k % len(cols)], bind, anchor=anchor), at + (u * math.cos(a) + v * math.sin(a)) * q * size * 0.24 - nn * size * 0.06, g, roll=k)


def mine(c, at, out, s, bind, anchor=None):
    """The mouth of a mine in the rock on its back: two props, a beam, dark behind them, and a cart of ore that never left."""
    at, f = Vector(at), Vector(out).normalized(); u = Z.cross(f).normalized(); up = f.cross(u).normalized()
    ball_at(c, at, s * 0.42, 'dark', bind, (0.86, 1.15, 0.30), 'mouth', anchor=anchor, seg=16, rings=7, d=f)
    for e in (1, -1): c.add(sweep([at + u * s * 0.40 * e - up * s * 0.50 + f * s * 0.10, at + u * s * 0.31 * e + up * s * 0.42 + f * s * 0.13], s * 0.075, ring=7, samples=1, name='prop'), 'wood', bind, anchor=anchor)
    c.add(sweep([at - u * s * 0.50 + up * s * 0.44 + f * s * 0.13, at + u * s * 0.50 + up * s * 0.46 + f * s * 0.13], s * 0.090, ring=7, samples=1, name='beam'), 'wood', bind, anchor=anchor)
    for e in (1, -1): c.add(sweep([at + u * s * 0.12 * e - up * s * 0.50 + f * s * 0.02, at + u * s * 0.17 * e - up * s * 0.66 + f * s * 0.40], s * 0.028, ring=5, samples=1, name='rail'), 'steel', bind, anchor=anchor)
    nugget(c, at - up * s * 0.34 + f * s * 0.20, s * 0.20, up, bind, anchor, 'ore', 1); nugget(c, at - up * s * 0.40 + u * s * 0.22 + f * s * 0.22, s * 0.13, up, bind, anchor, 'ore2', 2)


def delvadger(c):
    colors(c, fang='#fff6e4', fur='#54535e', white='#ece4d6', stripe='#201e27', nose='#18161c', ore='#e89f1e', ore2='#ffc94c', claw='#a9b3bc', rock='#5d544f', rock2='#423b38', gold='#ffb82e', wood='#8a5a34', dark='#0e0b0c', steel='#8d969e', moss='#5f8a42', moss2='#86ac50')
    badger_body(c, 1.16, r=0.285, paw=0.345); badger_head(c, '#e0921c', big=1.07, ore=9, size=0.13, brow=True, fangs=0.16); pick_claws(c, 0.66, 0.098, n=3, curve=0.75)
    # the hill on its back
    ball_at(c, (0, 0.66, 1.62), 0.62, 'rock2', BACKB, (1.02, 0.66, 1.0), 'hill', anchor=AN, seg=18, rings=12)
    for k, d in enumerate(fib(34, 1.3)):
        if d.y < -0.05 or (d.y > 0.55 and abs(d.x) < 0.52 and -0.55 < d.z < 0.42): continue
        g = Vector((d.x / 1.02, d.y / 0.66, d.z)).normalized(); q = 0.27 * (0.8 + 0.4 * rnd(k, 1)); put(c.add(slab(q, q * 0.9, 0.16, n=6, seed=k * 1.7), 'rock' if k % 2 else 'rock2', BACKB, anchor=AN), Vector((0, 0.66, 1.62)) + Vector((d.x * 1.02, d.y * 0.66, d.z)) * 0.60, g, roll=k * 1.1)
    mine(c, (0, 1.08, 1.56), (0, 1, 0.04), 0.62, BACKB, AN)
    crystals(c, (0.22, 0.62, 2.18), (0.25, 0.25, 1), 0.46, 5, BACKB, AN, seed=1); crystals(c, (-0.26, 0.66, 2.10), (-0.45, 0.3, 1), 0.36, 4, BACKB, AN, seed=2)
    moss(c, [(-0.05 + 0.13 * k, 0.72 + 0.04 * (k % 2), 2.20 - 0.03 * k * k) for k in range(4)], 0.09, BACKB, AN)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); rock_pad(c, (0.66 * s, 0.15, 2.00), (0.40 * s, 0, 1), 0.40, B, an, n=7, seed=s, ore=4); crystals(c, (0.72 * s, 0.15, 2.24), (0.55 * s, 0, 1), 0.34, 4, B, an, seed=s + 4)
        Ba, ana = arm(s, side); rock_pad(c, (1.20 * s, 0.17, 2.00), (0.05 * s, 0.1, 1), 0.33, Ba, ana, n=7, seed=s + 2, ore=4)
        torso_seam(c, [(1.1 * s, 1.66), (1.45 * s, 1.36), (1.15 * s, 1.05)], 0.034, 'gold', seed=s)
    girdle(c, (0, 0.05, 1.00), 0.085, 'wood', 'near:Hips,Abdomen', n=24, lift=0.03, flat=0.8, rivets='ore', size=0.045, every=3)


def motherlode(c):
    colors(c, fang='#fff6e4', fur='#3f3b47', white='#f3ead9', stripe='#1a1720', nose='#141218', ore='#f0a51e', ore2='#ffd25a', claw='#f6c040', rock='#4a4140', rock2='#332c2d', gold='#ffbe34', gem='#4fd0c0', gem2='#b06ae0', gem3='#ff6a5a', dark='#0e0b0c', steel='#8d969e')
    badger_body(c, 1.24, r=0.305, paw=0.375); badger_head(c, '#ffab1e', big=1.10, ore=0, brow=True, fangs=0.20); pick_claws(c, 0.80, 0.115, n=3, curve=0.75)
    # the vein that begins on its nose and never ends: crystals of gold from the brow to the tail
    ce = Vector((0, 0.04, 2.44))
    for k in range(9):
        t = k / 8; a = -0.70 + 2.05 * t; n = Vector((0, math.sin(a), math.cos(a))); L = 0.24 + 0.46 * math.sin(math.pi * min(1, t * 0.9 + 0.12))
        for q in (0, -1, 1): put(c.add(crystal(L * (1 if q == 0 else 0.62), 0.105 * (1 if q == 0 else 0.8), facets=6, tip=0.42, base=0.8, name='vein'), 'ore' if (k + q) % 2 else 'ore2', HEAD, anchor=HA), ce + n * 0.50 + X * q * 0.11, n + X * q * 0.45 + Vector((0, 0.35, 0.1)), roll=k + q)
    ball_at(c, (0, 0.66, 1.62), 0.62, 'rock2', BACKB, (1.05, 0.62, 1.05), 'hill', anchor=AN, seg=18, rings=12)
    for k, d in enumerate(fib(46, 1.3)):
        if d.y < -0.05: continue
        g = Vector((d.x / 1.05, d.y / 0.62, d.z / 1.05)).normalized(); p = Vector((0, 0.66, 1.62)) + Vector((d.x * 1.05, d.y * 0.62, d.z * 1.05)) * 0.60
        if k % 3 == 0: crystals(c, p, g + Z * 0.35, 0.50 + 0.24 * rnd(k, 3), 3, BACKB, AN, seed=k)
        elif k % 3 == 1: put(c.add(slab(0.25, 0.22, 0.17, n=6, seed=k * 1.7), 'rock', BACKB, anchor=AN), p, g, roll=k * 1.1)
        else: nugget(c, p + g * 0.06, 0.13, g, BACKB, AN, ('gem', 'gem2', 'gem3')[k % 9 // 3], seed=k)
    crystals(c, (0, 0.72, 2.12), (0, 0.40, 1), 0.95, 9, BACKB, AN, seed=3, spread=0.9, w=0.24)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); rock_pad(c, (0.68 * s, 0.15, 2.02), (0.40 * s, 0, 1), 0.45, B, an, n=8, seed=s, ore=3); crystals(c, (0.78 * s, 0.15, 2.30), (0.60 * s, 0, 1), 0.66, 7, B, an, seed=s + 4, w=0.26)
        nugget(c, (0.66 * s, -0.24, 2.10), 0.13, (0.2 * s, -1, 0.3), B, an, 'gem' if s > 0 else 'gem2', seed=2)
        Ba, ana = arm(s, side); rock_pad(c, (1.18 * s, 0.17, 2.02), (0.05 * s, 0.1, 1), 0.38, Ba, ana, n=8, seed=s + 2, ore=3); crystals(c, (1.14 * s, 0.17, 2.28), (0.15 * s, 0.2, 1), 0.36, 4, Ba, ana, seed=s + 7)
        for a0, a1, a2, sd in ((1.0, 1.4, 1.05, 0), (1.9, 1.4, 2.0, 3)): torso_seam(c, [(a0 * s, 1.72), (a1 * s, 1.38), (a2 * s, 1.02)], 0.040, 'gold', seed=s + sd)
    # its heart, a stone nobody has a name for
    p, nn = torso(c, 0, 1.56, 0.30); put(c.add(crystal(0.34, 0.17, facets=8, tip=0.6, base=0.6, name='heart'), 'gem', TORSO, anchor=CHEST), p - Z * 0.17 + nn * 0.0, Z, roll=0.2)
    for k in range(7): a = k / 7 * TAU; q = p + Vector((math.cos(a) * 0.24, 0.05, math.sin(a) * 0.27)); nugget(c, q, 0.075, FRONT, TORSO, CHEST, 'ore' if k % 2 else 'ore2', seed=k)


# ================================================================================================ platypuses of the still lake
def ripple(c, at, n, r, bind, anchor=None, rings=3, w=0.016, color='ring', squash=1.0, gap=0.30):
    """The sign of a drop that fell on the lake."""
    at = Vector(at); nn, u, v = frame(n)
    for k in range(rings): q = r * (1 - gap * k); loop(c, [at + u * math.cos(i / 26 * TAU) * q + v * math.sin(i / 26 * TAU) * q * squash for i in range(26)], w * (1 + 0.25 * k), color, bind, anchor, ring=5, flat=0.7, up=nn, name='ring')
    ball_at(c, at, r * 0.10, color, bind, (1, 1, 0.5), 'drop', anchor=anchor, seg=8, rings=5, d=nn)


def duck_bill(c, root, L, w, bind, thick=0.20, tilt=0.0, color='bill', under='bill2', smile=True, lift=0.0):
    """Broad and flat, a little spoon at the end, with a soft frill where it leaves the fur."""
    r = Vector(root); P = lambda t, z=0.0: r + Vector((0, -L * t, -tilt * L * t + lift * t * t + z))
    c.add(sweep([P(0), P(0.35), P(0.75), P(0.96), P(1.0)], [w * 0.80, w * 0.76, w, w * 0.72, w * 0.30], flat=thick, up=Z, ring=20, samples=5, name='bill'), color, bind)
    c.add(sweep([P(0.05, -w * 0.13), P(0.4, -w * 0.15), P(0.75, -w * 0.13), P(0.92, -w * 0.10)], [w * 0.66, w * 0.64, w * 0.80, w * 0.44], flat=thick * 0.75, up=Z, ring=18, samples=4, name='bill_low'), under, bind)
    c.add(sweep([P(-0.02) + Vector((0, 0, w * 0.02)), P(0.10)], [w * 0.90, w * 0.82], flat=thick * 1.7, up=Z, ring=18, samples=2, name='frill'), under, bind)
    for s in (1, -1):
        ball_at(c, P(0.80, w * thick * 0.90) + X * s * w * 0.20, w * 0.055, 'dark', bind, (1.3, 0.8, 0.5), 'nostril', seg=7, rings=5)
        if smile: c.add(sweep([P(0.72, -w * 0.03) + X * s * w * 0.99, P(0.30, 0.0) + X * s * w * 0.79, P(-0.02, w * 0.16) + X * s * w * 0.90], [0.012, 0.020, 0.007], ring=5, samples=4, name='mouth'), 'dark', bind)


def paddle(c, pts, w, bind=HIPS, anchor=(0, 0.4, 0.95), color='tail', hem='ring', thin=0.16, marks=4, rim=True):
    """The tail: broad, flat, crossed by ridges; its hem shines a little in the dark."""
    prof = lambda t: w * (0.34 + 0.66 * math.sin(math.pi * min(1, (t * 0.90 + 0.10)) ** 1.25) ** 0.75) * (1 if t < 0.94 else math.sqrt(max(0.0, 1 - ((t - 0.94) / 0.06) ** 2)) * 0.92 + 0.02)
    P = [Vector(p) for p in pts]; c.add(sweep(P, prof, flat=thin, up=Z, ring=18, samples=6, name='tail'), color, bind, anchor=anchor)
    fine = [q for _, q in spline(P, 14)]; m = len(fine) - 1
    side = lambda i: (fine[min(m, i + 1)] - fine[max(0, i - 1)]).normalized().cross(Z).normalized()
    if rim:
        for s in (1, -1): c.add(sweep([fine[i] + side(i) * s * prof(i / m) * 0.985 for i in range(int(m * 0.18), int(m * 0.97), max(1, m // 14))], 0.024, ring=6, samples=2, name='hem'), hem, bind, anchor=anchor)
    for k in range(marks):
        i = int(m * (0.32 + 0.56 * k / max(1, marks - 1))); f = (fine[min(m, i + 1)] - fine[i - 1]).normalized(); up = side(i).cross(f).normalized()
        if up.z < 0: up = -up
        q = prof(i / m); c.add(sweep([fine[i] + side(i) * x * q + up * (q * thin * math.sqrt(max(0, 1 - x * x)) + 0.004) - f * 0.10 * (1 - x * x) for x in (-0.86, -0.45, 0, 0.45, 0.86)], [0.010, 0.022, 0.024, 0.022, 0.010], ring=5, samples=3, name='ridge'), hem, bind, anchor=anchor)


def webs(c, color='web', claw='claw', r=0.25, hands=True):
    """Webbed hands and feet."""
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        if hands:
            for k in range(4):
                a = (k - 1.5) * 0.50; d = Vector((math.cos(a) * s, -0.10, math.sin(a))); p = Vector((1.60 * s, 0.15, 1.83)); c.add(sweep([p, p + d * r * 0.8, p + d * r * 1.55], [0.075, 0.070, 0.028], flat=0.75, up=Y, ring=8, samples=2, name='finger'), color, B, anchor=an)
                c.add(sweep([p + d * r * 1.45, p + d * r * 1.80 - Y * 0.05], horn(0.030), ring=6, samples=1, name='claw'), claw, B, anchor=an)
                if k < 3: b = a + 0.25; e = Vector((math.cos(b) * s, -0.10, math.sin(b))); c.add(sweep([p, p + e * r * 1.18], [0.07, 0.115], flat=0.20, up=Y, ring=8, samples=2, name='web'), color, B, anchor=an)
        for k in range(4):
            a = (k - 1.5) * 0.42 + 0.10 * s; d = Vector((math.sin(a), -math.cos(a), 0)); p = Vector((0.35 * s, -0.05, 0.085)); c.add(sweep([p, p + d * 0.22, p + d * 0.40 - Z * 0.03], [0.085, 0.075, 0.030], flat=0.70, up=Z, ring=8, samples=2, name='toe'), color, 'near:Foot.' + side)
            if k < 3: b = a + 0.21; e = Vector((math.sin(b), -math.cos(b), 0)); c.add(sweep([p, p + e * 0.32 - Z * 0.02], [0.08, 0.10], flat=0.26, up=Z, ring=8, samples=2, name='web'), color, 'near:Foot.' + side)


def platy_head(c, iris='#2f7f8f', big=1.0, L=0.72, w=0.40, brow=None, spots=3):
    b = big; ce = Vector((0, 0.04, 2.46)); rad = (0.56 * b, 0.54 * b, 0.49 * b)
    ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=14)
    ball_at(c, (0, -0.10, 2.27), 1.0, 'belly', HEAD, (0.47 * b, 0.46 * b, 0.31 * b), 'jaw', seg=20, rings=11)
    duck_bill(c, (0, -0.36 * b, 2.36), L * b, w * b, HEAD, tilt=0.10, lift=0.03)
    for s in (1, -1):
        ball_at(c, on(ce, rad, 0.42 * s, 0.66, 0.975), 0.080 * b, 'belly', HEAD, (1.05, 1, 0.35), 'spot', d=on((0, 0, 0), (1, 1, 1), 0.42 * s, 0.66), seg=12, rings=6)
        for k in range(spots): d = (1.45 + 0.40 * k) * s; ball_at(c, on(ce, rad, d, 0.42 - 0.16 * k, 1.0), 0.048 - 0.007 * k, 'ring', HEAD, (1, 1, 0.45), 'glow', d=on((0, 0, 0), (1, 1, 1), d, 0.42 - 0.16 * k), seg=9, rings=6)
        if brow: c.add(sweep([(0.12 * s, -0.51 * b, 2.71), (0.29 * s, -0.46 * b, 2.775), (0.45 * s, -0.27 * b, 2.74)], [0.03, 0.055, 0.015], flat=0.6, up=FRONT, ring=7, name='brow'), brow, HEAD)
    new_eyes(c, (0.275 * b, -0.440 * b, 2.595), 0.130, 0.40, iris, big=0.84)
    return ce, rad


def platy_body(c, big=1.0, r=0.21):
    frog_base(c, 'fur', 'belly', wide=0.88)
    c.scale((1.12 * big, 1.12 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, color='fur', r=r, paw=r * 0.98, foot='fur')


def drips(c, at, r, heights, bind, anchor=None, up=Z, color='lime', wet='lime2', seed=0.0):
    """Dripstone standing together, rings of pale and wet stone."""
    at = Vector(at); n, u, v = frame(up, up=Y)
    for k, h in enumerate(heights):
        a = k * 2.39996 + seed; q = r * 1.45 * math.sqrt(k) * 0.9 if k else 0.0; o = at + (u * math.cos(a) + v * math.sin(a)) * q; d = (n + (u * math.cos(a) + v * math.sin(a)) * 0.10 * (1 if k else 0)).normalized(); R = r * (1.0 if k == 0 else 0.62 + 0.24 * rnd(k, seed))
        prof = []
        for j in range(7): t = j / 6; prof.append((max(0.006, R * (1 - t) ** 0.72 * (1 + 0.10 * math.sin(j * 2.6 + k))), h * t - R * 0.2))
        turned(c, o, d, prof, color if k % 2 == 0 else wet, bind, anchor, seg=12, name='drip', sharp=80)


def icicles(c, line, L, r, bind, anchor=None, color='lime', wet='lime2', seed=0.0, down=(0, 0, -1)):
    """A curtain of stone that hangs from a hem."""
    d = Vector(down).normalized()
    for k, p in enumerate(line): p = Vector(p); l = L * (0.45 + 0.75 * rnd(k, seed)); c.add(sweep([p - d * r, p + d * l * 0.4, p + d * l], [r * 1.05, r * 0.72, 0.008], ring=8, samples=3, name='icicle'), color if k % 3 else wet, bind, anchor=anchor)


def rimpool(c, at, n, r, bind, anchor=None, wall=0.16, seed=0.0, m=12, water='water'):
    """A pool in a rim of stone, still as glass, one ring on it."""
    at = Vector(at); n, u, v = frame(n, up=Y)
    turned(c, at - n * wall, n, [(r * 0.66, 0), (r * 0.96, wall * 0.5), (r * 1.06, wall * 0.95), (r * 1.04, wall * 1.14), (r * 0.92, wall * 1.10), (r * 0.88, wall * 0.94)], 'lime', bind, anchor, seg=26, name='bowl', sharp=60)
    for k in range(m):
        a = (k + rnd(k, seed) * 0.4) / m * TAU; d = u * math.cos(a) + v * math.sin(a); p = at + d * r * 1.02; l = wall * (0.5 + 0.9 * rnd(k, seed + 2)); w = r * TAU / m * 0.42
        c.add(sweep([p + n * wall * 0.04, p - n * l * 0.6 + d * 0.012, p - n * l], [w, w * 0.82, w * 0.30], flat=0.5, up=d, ring=7, samples=2, name='drip'), 'lime' if k % 3 else 'lime2', bind, anchor=anchor)
    put(c.add(orb(r * 0.93, 'pool', seg=24, rings=6, scale=(1, 1, 0.05)), water, bind, anchor=anchor), at - n * wall * 0.02, n)
    ripple(c, at + n * r * 0.045 - n * wall * 0.02, n, r * 0.66, bind, anchor, rings=2, w=0.012, gap=0.45)


def plipus(c):
    colors(c, fur='#4f7f94', belly='#d9ece4', bill='#f0b45a', bill2='#d8903c', dark='#23323c', web='#f0b45a', claw='#fff2d8', tail='#3b6277', ring='#6af0e0', cheek='#f2a68c')
    chicken_ball(c, 'fur')
    eyes(c, *HEN_EYES, iris='#2f7f8f', big=0.80)
    ball_at(c, (0, -0.28, 0.40), 0.64, 'belly', BLOB, (1.08, 0.98, 0.64), 'belly', seg=20, rings=12)
    duck_bill(c, (0, -0.72, 0.52), 0.60, 0.42, BLOB, tilt=0.02, lift=0.05)
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.52), (0.80 * s, -0.46, 0)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.80 * s, -0.46, 0))
        for k in range(3):
            p, nn = c.surface((0, 0, 0.8), (0.42 * s, -0.10 + 0.42 * k, 0.9 - 0.12 * k)); ball_at(c, p, 0.060 - 0.008 * k, 'ring', TOP, (1, 1, 0.4), 'glow', d=nn, seg=9, rings=6)
            a = (k - 1) * 0.42; d = Vector((0.62 * s + math.sin(a) * 0.5, -0.78, 0)).normalized(); c.add(sweep([(0.42 * s, -0.36, 0.08), Vector((0.42 * s, -0.36, 0.08)) + d * 0.22, Vector((0.42 * s, -0.36, 0.05)) + d * 0.40], [0.10, 0.10, 0.03], flat=0.6, up=Z, ring=8, samples=2, name='toe'), 'web', 'near:Body')
            c.add(sweep([(0.86 * s, -0.24, 0.44), Vector((0.86 * s, -0.24, 0.44)) + Vector((0.62 * s, -0.45 + 0.35 * k, -0.35)).normalized() * 0.28], [0.095, 0.045], flat=0.6, up=Z, ring=8, samples=2, name='finger'), 'web', 'near:Head,Body')
        ball_at(c, (0.42 * s, -0.30, 0.11), 0.19, 'fur', 'near:Body', (1, 1.1, 0.65), 'foot', seg=14)
    p, nn = c.surface((0, 0, 0.42), (0, -1, -0.28))
    paddle(c, [(0, 0.70, 0.42), (0, 1.02, 0.40), (0, 1.40, 0.52), (0, 1.76, 0.80)], 0.36, 'near:Body', (0, 0.7, 0.45), marks=3)
    p, nn = c.surface((0, 0, 0.8), (0, 0.55, 0.85)); ripple(c, p + nn * 0.012, nn, 0.27, TOP, None, w=0.018)


def paddlepus(c):
    colors(c, fur='#41708a', belly='#d6e9e2', bill='#eeb052', bill2='#cf8636', dark='#1f2c36', web='#e6a448', claw='#fff2d8', tail='#30556c', ring='#62ecdc', cheek='#f2a68c')
    platy_body(c); platy_head(c); webs(c)
    paddle(c, [(0, 0.38, 0.96), (0, 0.78, 0.74), (0, 1.24, 0.70), (0, 1.70, 1.02)], 0.40)
    p, nn = torso(c, math.pi, 1.56, 0.012); ripple(c, p, nn, 0.27, BACKB, AN, w=0.019)
    for s in (1, -1): p, nn = torso(c, 1.55 * s, 1.30, 0.012); ripple(c, p, nn, 0.15, BACKB, AN, rings=2, w=0.016, gap=0.42)


def plashypus(c):
    colors(c, fur='#345f7c', belly='#cfe5e0', bill='#e9a647', bill2='#c67c30', dark='#1a2630', web='#dd9a40', claw='#fff2d8', tail='#274860', ring='#58e8d8', cheek='#f2a68c', lime='#e6d8bf', lime2='#c3b69e', water='#2fa7b4')
    platy_body(c, 1.08, r=0.225); platy_head(c, '#2f9aa0', big=1.04, L=0.78, w=0.44, brow='lime2'); webs(c, r=0.27)
    paddle(c, [(0, 0.38, 0.96), (0, 0.84, 0.72), (0, 1.36, 0.70), (0, 1.92, 1.10)], 0.50, marks=5)
    drips(c, (0, 0.12, 2.92), 0.155, (0.62, 0.38, 0.34, 0.30, 0.26), HEAD, HA, seed=0.4)
    p, nn = torso(c, math.pi, 1.62, 0.012); ripple(c, p, nn, 0.32, BACKB, AN, w=0.021)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); ball_at(c, (0.62 * s, 0.15, 1.95), 0.29, 'lime', B, (1.08, 1.02, 0.72), 'stone', anchor=an, seg=16, rings=9)
        icicles(c, [(0.62 * s + 0.30 * math.cos(a) * 1.05, 0.15 + 0.30 * math.sin(a), 1.92) for a in (k / 11 * TAU for k in range(11))], 0.26, 0.058, B, an, seed=s)
        p, nn = torso(c, 1.55 * s, 1.30, 0.012); ripple(c, p, nn, 0.17, BACKB, AN, rings=2, w=0.018, gap=0.42)


def fathompus(c):
    colors(c, fur='#254a68', belly='#c4dfdc', bill='#e29a3c', bill2='#b86e28', dark='#141d27', web='#d08d38', claw='#fff2d8', tail='#1b3650', ring='#4ee6d6', cheek='#f2a68c', lime='#dfd0b6', lime2='#b9ab92', water='#1f8fa2')
    platy_body(c, 1.16, r=0.245); platy_head(c, '#2fb8b0', big=1.07, L=0.82, w=0.48, brow='lime2'); webs(c, r=0.30)
    paddle(c, [(0, 0.40, 0.96), (0, 0.92, 0.70), (0, 1.52, 0.70), (0, 2.14, 1.20)], 0.60, marks=6)
    drips(c, (0, 0.14, 2.94), 0.17, (0.86, 0.52, 0.48, 0.42, 0.38, 0.34, 0.30), HEAD, HA, seed=0.4)
    # a pool on its back, where the drops fall
    ball_at(c, (0, 0.60, 1.72), 0.46, 'lime2', BACKB, (1.05, 0.80, 0.80), 'stone', anchor=AN, seg=16, rings=9)
    rimpool(c, (0, 0.66, 2.08), (0, 0.30, 1), 0.46, BACKB, AN, wall=0.24, m=15)
    for k in range(7): a = (k - 3) * 0.36; p, nn = torso(c, math.pi + a * 1.2, 1.44); icicles(c, [p + nn * 0.05], 0.44, 0.080, BACKB, AN, seed=k)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); ball_at(c, (0.64 * s, 0.15, 1.97), 0.34, 'lime', B, (1.08, 1.02, 0.70), 'stone', anchor=an, seg=16, rings=9); drips(c, (0.68 * s, 0.15, 2.18), 0.12, (0.48, 0.32, 0.28, 0.24), B, an, up=(0.45 * s, 0, 1), seed=s)
        icicles(c, [(0.64 * s + 0.36 * math.cos(a), 0.15 + 0.35 * math.sin(a), 1.93) for a in (k / 13 * TAU for k in range(13))], 0.36, 0.066, B, an, seed=s)
        Ba, ana = arm(s, side)
        for k in range(2): loop(c, [((1.04 + 0.20 * k) * s, 0.17 + math.cos(q) * 0.252, 1.83 + math.sin(q) * 0.252) for q in (i / 18 * TAU for i in range(18))], 0.024, 'ring', Ba, ana, ring=6, name='band')
        p, nn = torso(c, 1.50 * s, 1.30, 0.012); ripple(c, p, nn, 0.21, BACKB, AN, rings=3, w=0.018)


def tarnarch(c):
    colors(c, fur='#1c3654', belly='#bfe0de', bill='#f0a83c', bill2='#b4682a', dark='#0e1520', web='#d08d38', claw='#fff2d8', tail='#142740', ring='#54f2e2', cheek='#f2a68c', lime='#e9dcc4', lime2='#b7a88e', water='#1a8ca4', gold='#e3ab44')
    platy_body(c, 1.24, r=0.265); platy_head(c, '#38dccc', big=1.10, L=0.86, w=0.52, brow='lime2', spots=4); webs(c, r=0.33)
    # three tails: the middle one is the lake
    paddle(c, [(0, 0.42, 0.98), (0, 0.98, 0.72), (0, 1.66, 0.74), (0, 2.36, 1.36)], 0.70, marks=7)
    for s in (1, -1): paddle(c, [(0.16 * s, 0.40, 0.94), (0.52 * s, 0.84, 0.62), (0.96 * s, 1.30, 0.60), (1.36 * s, 1.72, 0.94)], 0.40, marks=4)
    # its crown: pools one above the other, and the oldest stone in the middle
    rimpool(c, (0, 0.12, 3.06), (0, 0.04, 1), 0.52, HEAD, HA, wall=0.26, m=16)
    drips(c, (0, 0.12, 3.04), 0.19, (1.02,), HEAD, HA)
    for k in range(6): a = k / 6 * TAU + 0.52; d = Vector((math.cos(a), math.sin(a), 0)); drips(c, Vector((0, 0.12, 3.02)) + d * 0.50, 0.105, (0.52 + 0.10 * (k % 2),), HEAD, HA, up=Z + d * 0.22, seed=k)
    ball_at(c, (0, 0.62, 1.70), 0.52, 'lime2', BACKB, (1.05, 0.78, 0.95), 'stone', anchor=AN, seg=16, rings=9)
    for k, (z, y, r) in enumerate(((2.16, 0.64, 0.46), (1.74, 0.92, 0.42), (1.32, 1.04, 0.38))): rimpool(c, (0.07 * (-1) ** k, y, z), (0, 0.16, 1), r, BACKB, AN, wall=0.24, seed=k, m=13)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); ball_at(c, (0.66 * s, 0.15, 1.98), 0.38, 'lime', B, (1.08, 1.02, 0.70), 'stone', anchor=an, seg=16, rings=9)
        rimpool(c, (0.74 * s, 0.13, 2.26), (0.22 * s, -0.05, 1), 0.36, B, an, wall=0.20, seed=s, m=12); drips(c, (1.00 * s, 0.20, 2.14), 0.115, (0.56, 0.34), B, an, up=(0.70 * s, 0.1, 1), seed=s)
        icicles(c, [(0.66 * s + 0.40 * math.cos(a), 0.15 + 0.39 * math.sin(a), 1.94) for a in (k / 14 * TAU for k in range(14))], 0.44, 0.070, B, an, seed=s)
        Ba, ana = arm(s, side)
        for k in range(3): loop(c, [((0.98 + 0.17 * k) * s, 0.17 + math.cos(q) * 0.272, 1.83 + math.sin(q) * 0.272) for q in (i / 18 * TAU for i in range(18))], 0.026, 'ring', Ba, ana, ring=6, name='band')
        p, nn = torso(c, 1.35 * s, 1.28, 0.012); ripple(c, p, nn, 0.22, BACKB, AN, rings=3, w=0.020)
    p, nn = torso(c, 0, 1.52, 0.27); ripple(c, p, nn, 0.24, TORSO, CHEST, rings=3, w=0.022)


# ================================================================================================ rabbits with a lamp
def rab_ear(c, root, path, w, bind=HEAD, outer='fur', inner='inner', tip=None, face=FRONT, bands=(), band_c='light', thin=0.30, anchor=None):
    """A long ear along `path` (offsets from the root); bands = heights at which a ring of light goes round it."""
    P = [Vector(root) + Vector(p) for p in path]; prof = lambda t: w * (0.50 + 0.50 * math.sin(math.pi * min(1.0, t * 0.80 + 0.14))) * (1 if t < 0.86 else math.sqrt(max(0.0, 1 - ((t - 0.86) / 0.14) ** 2)) * 0.97 + 0.03)
    c.add(sweep(P, prof, flat=thin, up=face, ring=14, samples=7, name='ear'), outer, bind, anchor=anchor)
    f = Vector(face).normalized(); fine = [q for _, q in spline(P, 14)]; m = len(fine) - 1
    pts = [fine[int(m * t)] + f * w * thin * 0.62 for t in (0.10, 0.28, 0.46, 0.64, 0.82)]; c.add(sweep(pts, lambda t: w * 0.62 * (0.35 + 0.65 * math.sin(math.pi * (0.12 + 0.80 * t))), flat=thin * 0.75, up=face, ring=10, samples=4, name='ear_in'), inner, bind, anchor=anchor)
    if tip: a = int(m * 0.80); c.add(sweep([fine[a], fine[(a + m) // 2], fine[m]], lambda t: prof(0.80 + 0.20 * t) * 1.045 + 0.004, flat=thin * 1.12, up=face, ring=14, samples=4, name='ear_tip'), tip, bind, anchor=anchor)
    for t in bands:
        i = int(m * t); d = (fine[min(m, i + 1)] - fine[i - 1]).normalized(); g = (f - d * f.dot(d)).normalized(); e = d.cross(g); q = prof(t) * 1.03
        loop(c, [fine[i] + e * math.cos(a) * q + g * math.sin(a) * q * thin * 1.10 for a in (k / 20 * TAU for k in range(20))], 0.030, band_c, bind, anchor, ring=6, name='band')


def seed_lamp(c, at, r, bind, anchor=None, up=Z, sepals=5, light='light', cup='cup', drop=False):
    """The lamp that grows on the stalk: a ball of light in a cup of small leaves."""
    at = Vector(at); n, u, v = frame(up, up=Y)
    ball_at(c, at, r, light, bind, (1, 1, 1.08), 'light', anchor=anchor, seg=18, rings=12, d=n)
    for k in range(sepals): a = k / sepals * TAU; d = u * math.cos(a) + v * math.sin(a); c.add(sweep([at - n * r * 1.04, at - n * r * 0.72 + d * r * 0.78, at - n * r * 0.05 + d * r * 1.10], leaf(r * 0.50, 0.42), flat=0.25, up=d, ring=8, samples=3, name='sepal'), cup, bind, anchor=anchor)
    ball_at(c, at - n * r * 1.02, r * 0.30, cup, bind, name='cup', anchor=anchor, seg=9, rings=6)


def stalk(c, pts, r, bind=HEAD, anchor=HA, color='cup', leaves=0):
    c.add(sweep(pts, lambda t: r * (1.35 - 0.60 * t), ring=9, samples=6, name='stalk'), color, bind, anchor=anchor)
    if leaves:
        fine = [q for _, q in spline([Vector(p) for p in pts], 12)]
        for k in range(leaves): i = int(len(fine) * (0.25 + 0.5 * k / leaves)); d = Vector((0.9 if k % 2 else -0.9, -0.1, 0.5)); c.add(sweep([fine[i], fine[i] + d * r * 2.2, fine[i] + d * r * 4.2 + Z * r], leaf(r * 1.3), flat=0.25, up=FRONT, ring=7, samples=3, name='leaf'), color, bind, anchor=anchor)


def rabbit_head(c, iris='#d08a1e', big=1.0, brow=None, tuft=True, cheekc='cheek'):
    b = big; ce = Vector((0, 0.03, 2.45)); rad = (0.55 * b, 0.53 * b, 0.50 * b)
    ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=14)
    ball_at(c, (0, -0.40 * b, 2.27), 1.0, 'cream', HEAD, (0.31 * b, 0.24 * b, 0.20 * b), 'muzzle', seg=18, rings=10)
    ball_at(c, (0, -0.635 * b, 2.36), 0.062 * b, 'nose', HEAD, (1.35, 0.75, 0.85), 'nose', seg=12, rings=7)
    c.add(sweep([(0, -0.648 * b, 2.32), (0, -0.640 * b, 2.235)], [0.013, 0.012], ring=5, samples=1, name='mouth'), 'dark', HEAD)
    for s in (1, -1):
        c.add(sweep([(0, -0.640 * b, 2.235), (0.075 * s, -0.625 * b, 2.195), (0.165 * s, -0.565 * b, 2.215)], [0.012, 0.017, 0.006], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        ball_at(c, on(ce, rad, 0.86 * s, -0.24, 0.985), 0.092, cheekc, HEAD, (1.15, 0.85, 0.30), 'cheek', d=(0.74 * s, -0.65, -0.18))
        for k in range(2): p = Vector((0.22 * s, -0.56 * b, 2.265 - 0.045 * k)); c.add(sweep([p, p + Vector((0.20 * s, -0.03, 0.02 - 0.05 * k)), p + Vector((0.40 * s, 0.04, 0.02 - 0.09 * k))], [0.010, 0.008, 0.003], ring=4, samples=2, name='whisker'), 'cream', HEAD)
        if brow: c.add(sweep([(0.12 * s, -0.505 * b, 2.70), (0.28 * s, -0.46 * b, 2.765), (0.43 * s, -0.28 * b, 2.73)], [0.025, 0.048, 0.012], flat=0.6, up=FRONT, ring=7, name='brow'), brow, HEAD)
    if tuft:
        for k in range(5): a = (k - 2) * 0.42; c.add(sweep([(0.12 * math.sin(a), -0.20, 2.88), (0.26 * math.sin(a), -0.30, 3.02 - 0.03 * abs(k - 2)), (0.40 * math.sin(a), -0.44, 3.06 - 0.05 * abs(k - 2))], horn(0.085), flat=0.75, up=FRONT, ring=8, samples=3, name='tuft'), 'cream', HEAD)
    new_eyes(c, (0.250 * b, -0.440 * b, 2.555), 0.145, 0.34, iris, big=0.86)
    return ce, rad


def rabbit_body(c, big=1.0, r=0.19, paw=0.225, foot=1.0, sock='cream'):
    frog_base(c, 'fur', 'cream', wide=0.80)
    if big != 1.0: c.scale((big, big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, color='fur', r=r, paw=paw, foot=sock)
    for s, side in ((1, 'L'), (-1, 'R')):
        ball_at(c, (0.35 * s, -0.12, 0.115), 0.205 * foot, sock, 'near:Foot.' + side, (0.92, 1.75, 0.60), 'foot', seg=16, rings=9)
        B, an = arm(s, side); ball_at(c, (1.66 * s, 0.17, 1.83), paw * 1.03, sock, B, (0.86, 1, 1), 'mitt', anchor=an, seg=16, rings=10)
    for k, d in enumerate(fib(20, 0.4)): ball_at(c, Vector((0, 0.56, 1.00)) + d * 0.13, 0.095, 'cream', HIPS, name='tail', anchor=(0, 0.4, 0.95), seg=8, rings=6)


def spark(c, at, n, size, bind, anchor=None, color='light', roll=0.0):
    """A small zigzag of lightning lying on the fur."""
    at = Vector(at); nn, u, v = frame(n); ob = lightning(size, size * 0.42, thickness=size * 0.12); m = Matrix((u, nn, v)).transposed().to_4x4() @ Matrix.Rotation(roll, 4, 'Y'); m.translation = at; ob.matrix_world = m; c.add(ob, color, bind, anchor=anchor)


def lampin(c):
    colors(c, fur='#f0d9a8', cream='#fdf3dc', inner='#f2a888', nose='#d9705e', dark='#6a4636', cheek='#f5a08a', light='#ffd34a', cup='#6f9a56', sock='#fdf3dc')
    chicken_ball(c, 'fur')
    eyes(c, *HEN_EYES, iris='#d08a1e', big=0.82)
    ball_at(c, (0, -0.30, 0.34), 0.60, 'cream', BLOB, (1.05, 0.98, 0.56), 'belly', seg=20, rings=12); ball_at(c, (0, -0.74, 0.52), 0.25, 'cream', BLOB, (1.25, 0.75, 0.78), 'muzzle', seg=16, rings=9)
    ball_at(c, (0, -0.945, 0.60), 0.060, 'nose', BLOB, (1.35, 0.75, 0.85), 'nose'); mouth(c, (0, -0.945, 0.475), 0.085, 'dark', BLOB)
    for s in (1, -1):
        rab_ear(c, (0.30 * s, 0.16, 1.40), [(0, 0, 0), (0.10 * s, 0.05, 0.32), (0.26 * s, 0.10, 0.68), (0.50 * s, 0.06, 0.92)], 0.185, TOP, tip='cream', face=(0.10 * s, -1, 0.1))
        p, nn = c.surface((0, 0, 0.50), (0.76 * s, -0.52, 0)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.76 * s, -0.52, 0))
        ball_at(c, (0.82 * s, -0.40, 0.40), 0.15, 'cream', 'near:Head,Body', (0.9, 1.1, 0.95), 'paw', seg=12); ball_at(c, (0.40 * s, -0.44, 0.10), 0.19, 'cream', 'near:Body', (0.90, 1.55, 0.58), 'foot', seg=14)
    for k, d in enumerate(fib(18, 0.4)): ball_at(c, Vector((0, 0.94, 0.50)) + d * 0.14, 0.10, 'cream', 'near:Body', name='tail', seg=8, rings=6)
    stalk(c, [(0, -0.02, 1.58), (0, -0.04, 1.86), (0, -0.22, 2.12), (0, -0.48, 2.16)], 0.045, TOP, (0, 0, 1.6), leaves=2); seed_lamp(c, (0, -0.60, 2.03), 0.17, TOP, (0, 0, 1.6), up=(0, -0.55, -0.85))


def glimlop(c):
    colors(c, fur='#e6c78c', cream='#fdf3dc', inner='#ef9f80', nose='#cf6452', dark='#5c3b2e', cheek='#f5a08a', light='#ffcf40', cup='#5f8c4c', sock='#fdf3dc')
    rabbit_body(c); rabbit_head(c)
    for s in (1, -1): rab_ear(c, (0.34 * s, 0.10, 2.80), [(0, 0, 0), (0.24 * s, 0.02, 0.16), (0.50 * s, 0.0, 0.0), (0.62 * s, -0.04, -0.36), (0.60 * s, -0.10, -0.72)], 0.19, face=(0.85 * s, -0.45, 0.35), tip='cream', bands=(0.52, 0.66))
    stalk(c, [(0, -0.02, 2.90), (0, -0.02, 3.18), (0, -0.22, 3.44), (0, -0.52, 3.46)], 0.045, leaves=2); seed_lamp(c, (0, -0.66, 3.32), 0.185, HEAD, HA, up=(0, -0.55, -0.85))
    for s in (1, -1): p, nn = torso(c, 1.75 * s, 1.40, 0.02); spark(c, p, nn, 0.34, BACKB, AN, roll=0.2 * s)


def cage_lamp(c, at, r, h, bind, anchor=None, metal='metal', light='light', up=Z, bars=6, cap=True):
    """A lantern: light between bars, a roof on it."""
    at = Vector(at); n, u, v = frame(up, up=Y)
    turned(c, at - n * h * 0.5, n, [(r * 0.70, -r * 0.18), (r * 1.14, -r * 0.10), (r * 1.14, r * 0.10), (r * 0.8, r * 0.14)], metal, bind, anchor, seg=16, name='base')
    c.add(sweep([at - n * h * 0.42, at - n * h * 0.1, at + n * h * 0.42], [r * 0.72, r * 0.86, r * 0.70], ring=14, samples=2, name='light'), light, bind, anchor=anchor)
    for k in range(bars): a = k / bars * TAU; d = u * math.cos(a) + v * math.sin(a); c.add(sweep([at + d * r * 0.98 - n * h * 0.45, at + d * r * 1.04, at + d * r * 0.98 + n * h * 0.45], r * 0.075, ring=5, samples=1, name='bar'), metal, bind, anchor=anchor)
    if cap: turned(c, at + n * h * 0.42, n, [(r * 1.22, 0), (r * 1.26, r * 0.10), (r * 0.70, r * 0.50), (r * 0.30, r * 0.64), (r * 0.26, r * 0.86), (0.01, r * 0.94)], metal, bind, anchor, seg=16, name='roof')


def lanterlop(c):
    colors(c, fur='#d6ae6a', cream='#fbefd4', inner='#e88f70', nose='#c05646', dark='#4c2f26', cheek='#f3977e', light='#ffca34', cup='#4f7a42', sock='#8a5230', metal='#7a4a2c', scarf='#2f7f7a', scarf2='#f0c04a')
    rabbit_body(c, 1.05, r=0.205, paw=0.245, foot=1.08); rabbit_head(c, '#e0921c', big=1.04, brow='sock')
    for s in (1, -1): rab_ear(c, (0.34 * s, 0.10, 2.82), [(0, 0, 0), (0.22 * s, 0.10, 0.34), (0.52 * s, 0.12, 0.42), (0.80 * s, 0.04, 0.12), (0.88 * s, -0.06, -0.36)], 0.205, face=(0.75 * s, -0.55, 0.30), tip='sock', bands=(0.42, 0.56, 0.70))
    stalk(c, [(0, -0.02, 2.92), (0, 0.04, 3.26), (0, -0.16, 3.62), (0, -0.52, 3.66), (0, -0.72, 3.52)], 0.055, color='metal'); cage_lamp(c, (0, -0.73, 3.24), 0.165, 0.34, HEAD, HA)
    loop(c, [(math.cos(k / 22 * TAU) * 0.44, 0.05 + math.sin(k / 22 * TAU) * 0.43, 1.95 + 0.05 * math.sin(k / 22 * TAU)) for k in range(22)], 0.115, 'scarf', 'near:Torso,Neck', (0, 0.1, 1.9), ring=8, flat=0.8, name='scarf')
    c.add(sweep([(0.16, 0.44, 1.94), (0.24, 0.62, 1.66), (0.34, 0.74, 1.30)], [0.10, 0.13, 0.15], flat=0.28, up=BACK, ring=10, samples=4, name='scarf'), 'scarf', BACKB, anchor=AN)
    for k in range(2): c.add(sweep([(0.30 + 0.03 * k, 0.70 + 0.03 * k, 1.46 - 0.11 * k), (0.31 + 0.03 * k, 0.715 + 0.03 * k, 1.42 - 0.11 * k)], 0.152, flat=0.30, up=BACK, ring=10, samples=1, name='stripe'), 'scarf2', BACKB, anchor=AN)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(2): loop(c, [((1.12 + 0.17 * k) * s, 0.17 + math.cos(q) * 0.205, 1.83 + math.sin(q) * 0.205) for q in (i / 18 * TAU for i in range(18))], 0.028, 'light', B, an, ring=6, name='band')
        p, nn = torso(c, 1.70 * s, 1.38, 0.02); spark(c, p, nn, 0.42, BACKB, AN, roll=0.2 * s)


def banded(c, pts, r0, r1, n, a, b, bind, anchor=None, name='band', ring=14):
    """A tower in two colours."""
    P = [Vector(p) for p in pts]; fine = [q for _, q in spline(P, 24)]; m = len(fine) - 1
    for k in range(n): i, j = int(m * k / n), int(m * (k + 1) / n); c.add(sweep([fine[i], fine[(i + j) // 2], fine[j]], [lerp(r0, r1, k / n), lerp(r0, r1, (k + 0.5) / n), lerp(r0, r1, (k + 1) / n)], ring=ring, samples=2, name=name), a if k % 2 else b, bind, anchor=anchor)


def lens(c, at, n, r, bind, anchor=None, rim='metal', light='light', rings=3):
    """The great lens of a lighthouse: rings of glass round an eye."""
    at = Vector(at); n = Vector(n).normalized()
    turned(c, at - n * r * 0.42, n, [(r * 0.60, 0), (r * 1.06, r * 0.20), (r * 1.16, r * 0.50), (r * 1.10, r * 0.60), (r * 0.96, r * 0.56)], rim, bind, anchor, seg=22, name='housing')
    ball_at(c, at + n * r * 0.08, r * 0.96, light, bind, (1, 1, 0.34), 'light', anchor=anchor, seg=20, rings=8, d=n)
    for k in range(rings): q = r * (0.86 - 0.26 * k); put(c.add(torus(q, r * 0.045, 'ring', seg=22, ring=6), 'glass', bind, anchor=anchor), at + n * r * (0.08 + 0.34 * math.sqrt(max(0, 1 - (q / (r * 0.96)) ** 2)) * 0.98), n)


def beaconhare(c):
    colors(c, fur='#c08f52', cream='#f9ecd2', inner='#dd8064', nose='#b04a3c', dark='#3c251f', cheek='#ec8a70', light='#ffc52c', cup='#4f7a42', sock='#f4efe2', metal='#5c6670', red='#c8402e', white='#f6f0e4', glass='#fff3c4', cloth='#2c4a66', cloth2='#3a6084')
    rabbit_body(c, 1.10, r=0.225, paw=0.27, foot=1.15); rabbit_head(c, '#f0a01c', big=1.06, brow='dark')
    # ears like towers, red and white
    for s in (1, -1):
        P = [(0.30 * s, 0.14, 2.80), (0.40 * s, 0.24, 3.24), (0.54 * s, 0.30, 3.70), (0.76 * s, 0.26, 4.12)]; prof = [0.185, 0.175, 0.165, 0.15]
        banded(c, P, 0.180, 0.135, 6, 'red', 'white', HEAD, HA); ball_at(c, P[-1], 0.150, 'light', HEAD, (1, 1, 1.05), 'light', anchor=HA, seg=16); put(c.add(torus(0.155, 0.030, 'rim', seg=18, ring=6), 'metal', HEAD, anchor=HA), Vector(P[-1]) - Vector((0.045 * s, 0, 0.075)), (0.45 * s, -0.05, 0.9))
        c.add(sweep([Vector(p) + Vector((-0.02 * s, -0.135, 0)) for p in P[:3]] + [Vector((0.63 * s, 0.165, 3.90))], [0.05, 0.10, 0.09, 0.02], flat=0.45, up=FRONT, ring=9, samples=4, name='ear_in'), 'inner', HEAD, anchor=HA)
    lens(c, (0, -0.42, 2.98), (0, -1, 0.42), 0.235, HEAD, HA); loop(c, [(math.cos(k / 24 * TAU) * 0.545, 0.04 + math.sin(k / 24 * TAU) * 0.525, 2.72 + 0.20 * math.sin(-k / 24 * TAU)) for k in range(24)], 0.045, 'metal', HEAD, HA, ring=7, flat=0.7, name='strap')
    # a keeper's short cloak
    loop(c, [(math.cos(k / 24 * TAU) * 0.48, 0.06 + math.sin(k / 24 * TAU) * 0.47, 1.97 + 0.04 * math.sin(k / 24 * TAU)) for k in range(24)], 0.10, 'cloth2', 'near:Torso,Neck', (0, 0.1, 1.9), ring=8, name='collar')
    for k in range(9): a = math.pi + (k - 4) * 0.30; p, nn = torso(c, a, 1.94); q, m = torso(c, a, 1.10); c.add(sweep([p + nn * 0.05, p.lerp(q, 0.5) + nn * 0.17, q + m * 0.26], [0.10, 0.16, 0.20], flat=0.24, up=nn, ring=9, samples=4, name='cloak'), 'cloth' if k % 2 else 'cloth2', BACKB, anchor=AN)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(3): c.add(sweep([((0.94 + 0.16 * k) * s, 0.17, 1.83), ((1.02 + 0.16 * k) * s, 0.17, 1.83)], 0.238, ring=16, samples=1, name='band'), 'red', B, anchor=an)
        Bs, ans = shoulder(s, side); lens(c, (0.66 * s, -0.02, 2.06), (0.45 * s, -0.75, 0.6), 0.17, Bs, ans, rings=2)
        p, nn = torso(c, 1.45 * s, 1.34, 0.02); spark(c, p, nn, 0.46, BACKB, AN, roll=0.2 * s)


def pharolop(c):
    colors(c, fur='#9d6b3c', cream='#f8ead0', inner='#d47458', nose='#a03f34', dark='#2f1c18', cheek='#e67e64', light='#ffc022', cup='#4f7a42', sock='#f4efe2', metal='#4a5560', red='#b8332a', white='#f7f1e6', glass='#fff3c4', cloth='#1f3a56', cloth2='#2c5274', gold='#e6ae3e', roof='#b8332a')
    rabbit_body(c, 1.16, r=0.245, paw=0.295, foot=1.22); rabbit_head(c, '#ffb01c', big=1.08, brow='dark', tuft=False)
    # the lantern room is its crown: gallery, glass, a red roof, a ball on top
    at = Vector((0, 0.10, 2.92)); turned(c, at, Z, [(0.34, -0.10), (0.40, 0.02), (0.52, 0.06), (0.52, 0.12), (0.34, 0.14)], 'metal', HEAD, HA, seg=26, name='gallery')
    for k in range(12): a = k / 12 * TAU; d = Vector((math.cos(a), math.sin(a), 0)); c.add(sweep([at + d * 0.49 + Z * 0.10, at + d * 0.49 + Z * 0.27], 0.014, ring=5, samples=1, name='rail'), 'metal', HEAD, anchor=HA)
    put(c.add(torus(0.49, 0.018, 'rail', seg=26, ring=6), 'gold', HEAD, anchor=HA), at + Z * 0.27, Z)
    turned(c, at, Z, [(0.30, 0.12), (0.33, 0.14), (0.33, 0.58), (0.30, 0.60)], 'light', HEAD, HA, seg=22, name='light')
    for k in range(3): put(c.add(torus(0.335, 0.016, 'ring', seg=24, ring=6), 'glass', HEAD, anchor=HA), at + Z * (0.24 + 0.12 * k), Z)
    for k in range(8): a = k / 8 * TAU + 0.2; d = Vector((math.cos(a), math.sin(a), 0)); c.add(sweep([at + d * 0.345 + Z * 0.13, at + d * 0.345 + Z * 0.60], 0.020, ring=5, samples=1, name='bar'), 'metal', HEAD, anchor=HA)
    turned(c, at + Z * 0.58, Z, [(0.43, 0), (0.44, 0.04), (0.30, 0.22), (0.12, 0.36), (0.07, 0.40), (0.06, 0.48), (0.01, 0.49)], 'roof', HEAD, HA, seg=24, name='roof'); ball_at(c, at + Z * 1.12, 0.080, 'gold', HEAD, name='ball', anchor=HA, seg=12)
    for s in (1, -1):
        P = [(0.40 * s, 0.14, 2.76), (0.66 * s, 0.30, 3.14), (0.94 * s, 0.40, 3.60), (1.30 * s, 0.38, 4.02)]; banded(c, P, 0.195, 0.150, 7, 'red', 'white', HEAD, HA)
        ball_at(c, P[-1], 0.175, 'light', HEAD, (1, 1, 1.05), 'light', anchor=HA, seg=16); put(c.add(torus(0.175, 0.034, 'rim', seg=18, ring=6), 'metal', HEAD, anchor=HA), Vector(P[-1]) - Vector((0.075 * s, 0, 0.075)), (0.7 * s, -0.05, 0.75))
        c.add(sweep([Vector(p) + Vector((-0.05 * s, -0.150, 0.02)) for p in P[:3]] + [Vector((1.10 * s, 0.24, 3.80))], [0.055, 0.11, 0.10, 0.02], flat=0.45, up=(0.2 * s, -1, 0.1), ring=9, samples=4, name='ear_in'), 'inner', HEAD, anchor=HA)
    loop(c, [(math.cos(k / 24 * TAU) * 0.52, 0.06 + math.sin(k / 24 * TAU) * 0.51, 1.98 + 0.04 * math.sin(k / 24 * TAU)) for k in range(24)], 0.12, 'cream', 'near:Torso,Neck', (0, 0.1, 1.9), ring=8, name='collar')
    for k in range(11):
        a = math.pi + (k - 5) * 0.27; p, nn = torso(c, a, 1.94); q, m = torso(c, a, 0.98); w = (k - 5) * 0.035
        c.add(sweep([p + nn * 0.06, p.lerp(q, 0.5) + nn * 0.21, q + m * 0.36 + X * w, q + m * 0.52 + X * w * 2 - Z * 0.34], [0.10, 0.17, 0.215, 0.20], flat=0.22, up=nn, ring=9, samples=4, name='cloak'), 'cloth' if k % 2 else 'cloth2', BACKB, anchor=AN)
        e = q + m * 0.52 + X * w * 2 - Z * 0.34; ball_at(c, e - Z * 0.02 + m * 0.02, 0.050, 'light', BACKB, name='bead', anchor=AN, seg=9, rings=6)
    girdle(c, (0, 0.05, 1.00), 0.060, 'gold', 'near:Hips,Abdomen', n=24, lift=0.03, flat=0.8)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(3): c.add(sweep([((0.92 + 0.17 * k) * s, 0.17, 1.83), ((1.005 + 0.17 * k) * s, 0.17, 1.83)], 0.262, ring=16, samples=1, name='band'), 'red' if k != 1 else 'white', B, anchor=an)
        put(c.add(torus(0.262, 0.030, 'band', seg=18, ring=6), 'gold', B, anchor=an), (1.42 * s, 0.17, 1.83), X)
        Bs, ans = shoulder(s, side); turned(c, (0.66 * s, 0.13, 1.98), (0.30 * s, 0, 1), [(0.30, -0.10), (0.34, 0.0), (0.30, 0.10), (0.20, 0.14)], 'metal', Bs, ans, seg=20, name='pad'); cage_lamp(c, Vector((0.66 * s, 0.13, 1.98)) + Vector((0.30 * s, 0, 1)).normalized() * 0.36, 0.17, 0.38, Bs, ans, up=(0.30 * s, 0, 1))
        p, nn = torso(c, 1.35 * s, 1.34, 0.02); spark(c, p, nn, 0.50, BACKB, AN, roll=0.2 * s)
    p, nn = torso(c, 0, 1.55, 0.30); lens(c, p, nn, 0.20, TORSO, CHEST, rim='gold')


HN, F = 'mon-blob-chicken', 'mon-big-frog'
DESIGNS = {
    'pincap': (HN, 'blob', pincap), 'sporquill': (F, 'big', sporquill), 'toadbristle': (F, 'big', toadbristle), 'thornmorel': (F, 'big', thornmorel), 'myceliarch': (F, 'big', myceliarch),
    'badgit': (HN, 'blob', badgit), 'stripick': (F, 'big', stripick), 'lodestripe': (F, 'big', lodestripe), 'delvadger': (F, 'big', delvadger), 'motherlode': (F, 'big', motherlode),
    'plipus': (HN, 'blob', plipus), 'paddlepus': (F, 'big', paddlepus), 'plashypus': (F, 'big', plashypus), 'fathompus': (F, 'big', fathompus), 'tarnarch': (F, 'big', tarnarch),
    'lampin': (HN, 'blob', lampin), 'glimlop': (F, 'big', glimlop), 'lanterlop': (F, 'big', lanterlop), 'beaconhare': (F, 'big', beaconhare), 'pharolop': (F, 'big', pharolop),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
