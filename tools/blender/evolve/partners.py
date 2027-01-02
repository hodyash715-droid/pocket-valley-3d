"""The four partners on Dr. Maren's table (dex 312-331) and everything they grow into: the leaf pangolin, the forge ox, the
river hippo and the thunder kangaroo. Modelled whole, like the dinosaurs, on the skeletons of starterrig.py. Usage as designs.py:
python partners.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dinos import *

FL, FR = 'rigid:LowerArm.L', 'rigid:LowerArm.R'
side_ = lambda s: 'L' if s > 0 else 'R'


def radii(k, **more): return {**{n: r * k for n, r in dict(Body=0.54, Abdomen=0.52, Torso=0.44, Neck=0.28, Head=0.34, Body2=0.30, Body3=0.20, Body4=0.13, UpperLeg=0.30, LowerLeg=0.15, Foot=0.15, UpperArm=0.13, LowerArm=0.12).items()}, **more}


def finish(c, P, R, grip, belly, H, h, jaw=None, base='skin', bel='cream', low=-9, tris=6400, voxel=0.046, soft=5, more=()):
    """Melts the pieces into one hide with a pale belly and gives the head a jaw of its own. more = further areas for dress()."""
    me = melt(P, voxel, soft, tris); f = surface(me); have = {b.name.split('.')[0] for b in c.arm.data.bones}; w = with_head(near_bones(c, {n: r for n, r in R.items() if n in have}), grip); under_ = under(*belly)
    dress(c, me, base, list(more) + [(bel, lambda p, n: min(under_(p, n), (p.z - low) * 0.5))], w)
    if jaw:
        pts, r, flat = jaw; jm = melt([tube([H(*p) for p in pts], [q * h for q in r], flat=flat, up=Z, ring=18)], 0.030, 3, 900, 'jaw'); dress(c, jm, bel, [('mouth', lambda p, n: (n.z - 0.62) * 0.2)], lambda p: {'Jaw': 1.0}, 'jaw')
    f.H, f.w, f.h = H, w, h; return f


def nostrils(c, f, x, y, z, r, d=(0.5, -1, 0.3), color='dark'):
    for s in (1, -1): p, n = f(f.H(x * s, y, z), (d[0] * s, d[1], d[2])); ball_at(c, p - n * r * 0.2, r, color, HD, (1, 1.4, 0.5), 'nostril', seg=10, rings=6, d=n)


def cheeks(c, f, x, y, z, r):
    for s in (1, -1): p, n = f(f.H(x * s, y, z), (1.0 * s, -0.55, -0.1)); ball_at(c, p, r, 'cheek', HD, (1.1, 0.85, 0.3), 'cheek', d=n)


def cap(c, at, d, r, L, color, bind, tip=0.01, bend=0.0):
    at, d = Vector(at), Vector(d).normalized(); return c.add(sweep([at - d * r * 0.3, at + d * L * 0.5, at + d * L + Z * bend], [r, r * 0.72, tip], ring=10, samples=4, name='cap'), color, bind)


# ================================================================================================ thunder: the kangaroo
TH = dict(cream='#fbf1e2', dark='#1e2244', navy='#39407e', volt='#ffe14a', copper='#c9743c', copper2='#e8a468', mouth='#a03a50', tongue='#ee8090', cheek='#c9a6e8', pink='#eeb4c4', claw='#242a50', glass='#8ff0ff', glove='#f0a832', cloud='#e4e6f4', cloud2='#ffffff')


def roo_ear(c, s, at, L, w, out=0.34, rim='copper', bind=HD):
    """Long spoons, round at the end, with a wire of copper along the rim: it hears thunder before there is any."""
    at = Vector(at); d = Vector((out * s, 0.10, 1)).normalized(); face = Vector((0.30 * s, -1, 0.15)); face = (face - d * face.dot(d)).normalized(); P = [at - d * 0.05, at + d * L * 0.30, at + d * L * 0.68 + X * s * L * 0.05, at + d * L + X * s * L * 0.16]; u = d.cross(face)
    prof = lambda k: lambda t: k * w * (0.40 + 0.68 * smooth(t / 0.55)) * (1.0 if t < 0.66 else math.sqrt(max(0.0, 1 - ((t - 0.66) / 0.34) ** 2)) + 0.004)
    c.add(sweep(P, prof(1.0), flat=0.34, up=face, ring=16, samples=7, name='ear'), 'skin', bind); c.add(sweep([p + face * w * 0.17 - d * L * 0.02 for p in P], prof(0.74), flat=0.30, up=face, ring=12, samples=6, name='inner'), 'pink', bind)
    if rim:
        path = spline(P, 7); E = [p + u * e * prof(1.0)(t) * 0.98 for e in (1, -1) for t, p in (path[5:] if e > 0 else list(reversed(path[5:])))]; c.add(sweep(E, w * 0.085, ring=6, samples=1, name='wire'), rim, bind)


def smile(c, f, pts, r=0.011):
    """A mouth that turns up at its ends: pts = [(x, y, z)] on the head, from the middle outwards."""
    for s in (1, -1):
        P = []
        for _, (x, y, z) in spline(pts, 6): p, n = f(f.H(x * s, y, z), (0.9 * s if x > 0.03 else 0.0, -0.8, -0.05)); P.append(p + n * 0.004)
        c.add(sweep(P, [r, r, r * 0.4], ring=6, samples=1, name='smile'), 'dark', HD)


def zig(c, at, d, face, L, W, bind, color='volt', t=None, kinks=3):
    at, d, face = Vector(at), Vector(d).normalized(), Vector(face); face = (face - d * face.dot(d)).normalized(); ob = lightning(L, W, thickness=t or W * 0.4, kinks=kinks); mod(ob, 'BEVEL', width=W * 0.06, segments=1); u = face.cross(d) * -1
    ob.matrix_world = Matrix.Translation(at) @ Matrix((u, face * -1, d)).transposed().to_4x4(); c.add(ob, color, bind)


def bolt_mark(c, f, pts, r, color='volt'):
    """A zigzag painted on the coat: pts = [(o, d)], on both sides."""
    for s in (1, -1): bolt_line(c, f, s, pts, r, color)


def roo(c, baby=False, big=1.0, h=1.0, arm=1.0, leg=1.0, tail=1.0, face=0.44, skin_areas=(), tris=6600, sock=True):
    """Pear-shaped, on two long feet; its tail is its third leg."""
    tuck(c); b = big
    if baby:
        HC = Vector((0, -0.12, 1.44)); H = lambda x, y, z: HC + Vector((x, y, z)) * h; k = 0.62
        P = [tube([(0, 0.06, 0.40), (0, 0.10, 0.60), (0, 0.04, 0.86), (0, 0.00, 1.06), (0, -0.04, 1.24)], [0.26, 0.345, 0.275, 0.205, 0.20], ring=22), tube([(0, 0.16, 0.58), (0, 0.42, 0.50), (0, 0.72, 0.38), (0, 1.00, 0.34), (0, 1.34, 0.46)], [0.25, 0.150, 0.088, 0.066, 0.045], ring=16)]
        P += two(lambda s: [bean((0.235 * s, 0.00, 0.50), 0.185, (0.78, 1.15, 1.1)), tube([(0.29 * s, -0.14, 0.40), (0.30 * s, 0.04, 0.24), (0.29 * s, 0.15, 0.12)], [0.11, 0.075, 0.070]), tube([(0.29 * s, 0.16, 0.085), (0.295 * s, -0.10, 0.085), (0.31 * s, -0.40, 0.075)], [0.075, 0.088, 0.080], flat=0.80, up=Z),
                            tube([(0.17 * s, -0.03, 1.00), (0.33 * s, -0.19, 0.82), (0.27 * s, -0.39, 0.80)], [0.095, 0.072, 0.066]), bean((0.265 * s, -0.43, 0.80), 0.082)])
        bel = ([((0, 0.02, 0.44), (0, -1, -0.3)), ((0, 0.10, 0.62), (0, -1, 0)), ((0, 0.00, 1.06), (0, -1, 0)), ((0, -0.10, 1.26), (0, -1, -0.8)), (H(0, -0.1, -0.1), (0, -0.6, -1)), (H(0, -face - 0.1, -0.1), (0, -0.2, -1))], (0.8, 0.95, 0.9, 0.95, 1.0, 1.1), 0.24); R = radii(0.60, Head=0.36)
        grip = lambda p: smooth((p.z - 1.15 - 0.15 * p.y) / 0.12); r0 = 0.40
    else:
        HC = Vector((0, -0.40, 2.74)); H = lambda x, y, z: HC + Vector((x, y, z)) * h; k = 1.0
        P = [tube([(0, 0.20, 1.02), (0, 0.20, 1.34), (0, 0.08, 1.74), (0, -0.04, 2.08), (0, -0.14, 2.38), (0, -0.28, 2.66)], [0.36 * b, 0.505 * b, 0.43 * b, 0.40 * b, 0.235 * b, 0.20], ring=24), bean((0, -0.10, 2.06), 0.36 * b, (1.14, 0.90, 0.92)),
             tube([(0, 0.30, 1.30), (0, 0.72, 1.12), (0, 1.16, 0.78), (0, 1.68, 0.44), (0, 2.26, 0.34)], [0.42 * b, 0.30 * tail, 0.205 * tail, 0.140 * tail, 0.085 * tail], ring=18)]
        P += two(lambda s: [bean((0.36 * s, 0.04, 1.20), 0.335 * leg, (0.80, 1.20, 1.12)), tube([(0.47 * s, -0.20, 1.02), (0.49 * s, 0.10, 0.72), (0.48 * s, 0.38, 0.40), (0.48 * s, 0.34, 0.16)], [0.215 * leg, 0.140 * leg, 0.100 * leg, 0.115 * leg]), tube([(0.48 * s, 0.36, 0.13), (0.49 * s, -0.10, 0.125), (0.52 * s, -0.56, 0.10)], [0.115 * leg, 0.140 * leg, 0.120 * leg], flat=0.78, up=Z),
                            bean((0.34 * s, -0.10, 2.14), 0.175 * arm * b), tube([(0.33 * s, -0.10, 2.12), (0.51 * s, -0.31, 1.78), (0.37 * s, -0.72, 1.89)], [0.150 * arm, 0.120 * arm, 0.100 * arm]), bean((0.36 * s, -0.79, 1.90), 0.135 * arm)])
        bel = ([((0, 0.16, 1.05), (0, -1, -0.3)), ((0, 0.16, 1.40), (0, -1, 0)), ((0, -0.04, 2.08), (0, -1, 0)), ((0, -0.20, 2.42), (0, -1, -0.5)), (H(0, -0.1, -0.1), (0, -0.6, -1)), (H(0, -face - 0.14, -0.1), (0, -0.2, -1))], (0.8, 0.92, 0.85, 0.95, 1.0, 1.1), 0.33 * b); R = radii(1.0)
        grip = lambda p: smooth((p.z - 2.50 - 0.25 * (p.y + 0.3)) / 0.16); r0 = 0.33
    P += [bean(H(0, 0, 0.02), r0 * h, (0.98, 1.02, 0.95)), tube([H(0, -0.10, -0.03), H(0, -face * 0.62, -0.085), H(0, -face, -0.105)], [r0 * 0.74 * h, r0 * 0.56 * h, r0 * 0.42 * h], flat=0.84, up=Z)]
    q = r0 / 0.33; socks = [('navy', lambda p, n: max(min(0.33 * k ** 1.4 - p.z, 1) if abs(p.x) > 0.14 * k and p.y < 0.5 * k else -1, -0.60 * k + 0.02 - p.y if abs(p.x) > 0.16 and p.z < 2.15 * (k if not baby else 0.45) and not baby else -1))] if sock else []
    f = finish(c, P, R, grip, bel, H, h, ([(0, -0.10, -0.19 * q), (0, -face * 0.6, -0.205 * q), (0, -face + 0.03, -0.190 * q)], [r0 * 0.46, r0 * 0.42, r0 * 0.30], 0.42), tris=tris, voxel=0.030 if baby else 0.046, more=list(skin_areas) + socks)
    ball_at(c, H(0, -face - r0 * 0.40, -0.055), r0 * 0.20 * h, 'dark', HD, (1.25, 0.8, 0.8), 'nose', seg=14, rings=9); f.baby = baby; f.k = k; smile(c, f, ((0.0, -face * 1.1, -0.155 * q), (0.07 * q, -face * 0.9, -0.165 * q), (0.16 * q, -face * 0.62, -0.125 * q), (0.22 * q, -face * 0.40, -0.065 * q)), 0.011 * q); return f


def toes_of(c, f, L=0.13, r=0.044):
    k = f.k
    for s in (1, -1):
        for i in (-1, 0, 1): x, y, z = ((0.31, -0.45, 0.075) if f.baby else (0.52, -0.64, 0.095)); claw(c, (x * s + 0.075 * k * i, y - (0.02 if i == 0 else 0), z), (0.1 * i, -1, -0.06), L * k, r * k, 'claw', 'rigid:Foot.' + side_(s))


def wraps(c, f, n=3, r=0.120, color='copper', band='copper2'):
    """Coils of copper round the forearms."""
    a, b_ = ((0.33, -0.19, 0.82), (0.27, -0.39, 0.80)) if f.baby else ((0.51, -0.31, 1.78), (0.37, -0.72, 1.89))
    for s in (1, -1):
        A, B = Vector((a[0] * s, a[1], a[2])), Vector((b_[0] * s, b_[1], b_[2])); d = (B - A).normalized()
        for i in range(n): put(c.add(torus(r, r * 0.24, 'coil', seg=20, ring=7), color if i % 2 == 0 else band, 'rigid:LowerArm.' + side_(s)), A.lerp(B, 0.36 + 0.46 * i / max(1, n - 1)), d)


def mitts(c, f, R, color='glove', cuff='cream', knuckle='navy'):
    for s in (1, -1):
        B = 'rigid:LowerArm.' + side_(s); o = Vector((0.36 * s, -0.82, 1.905)); d = Vector((-0.20 * s, -1, 0.20)).normalized(); ball_at(c, o + d * R * 0.45, R, color, B, (1.0, 1.06, 1.12), 'mitt', seg=20, rings=14, d=d); ball_at(c, o + d * R * 0.45 - X * s * R * 0.72 + Z * R * 0.35, R * 0.42, color, B, (0.8, 0.8, 1.3), 'thumb', seg=12, rings=8, d=d)
        put(c.add(torus(R * 0.80, R * 0.20, 'cuff', seg=22, ring=8), cuff, B), o - d * R * 0.42, d)
        if knuckle: zig(c, o + d * R * 0.45 + (d + X * s * 0.55 + Z * 0.25).normalized() * R * 1.06 + Z * R * 0.55, (0.10 * s, -0.10, -1), d + X * s * 0.55 + Z * 0.25, R * 0.95, R * 0.42, B, knuckle, t=R * 0.14)


def tail_cloud(c, f, R, cols=('cloud', 'cloud2'), coil=True, sparks=0):
    """The tail ends in a small cloud, and the copper below it leads the current away."""
    at, d = (Vector((0, 1.34, 0.50)), Vector((0, 0.45, 1)).normalized()) if f.baby else (Vector((0, 2.26, 0.40)), Vector((0, 0.9, 0.5)).normalized()); B = 'rigid:Body4'; o = at + d * R * 0.75
    balls = [(o, R * 0.80)] + [(o + Vector((math.cos(a) * R * 0.62, math.sin(a) * R * 0.55, R * (0.10 * math.sin(3 * a) - 0.05))), R * 0.56) for a in (k / 6 * TAU for k in range(6))] + [(o + Z * R * 0.62 + Y * R * 0.1, R * 0.55)]
    for q, r in balls: ball_at(c, q, r * 1.04, cols[0], B, name='puff', seg=14, rings=10)
    ball_at(c, o + Z * R * 0.80, R * 0.46, cols[1], B, (1, 1, 0.8), 'top'); ball_at(c, o + Vector((R * 0.5, R * 0.2, R * 0.42)), R * 0.38, cols[1], B, (1, 1, 0.8), 'top'); ball_at(c, o + Vector((-R * 0.5, R * 0.1, R * 0.42)), R * 0.38, cols[1], B, (1, 1, 0.8), 'top')
    if coil:
        a, b = ((0, 1.08, 0.36), (0, 1.28, 0.43)) if f.baby else ((0, 1.84, 0.41), (0, 2.14, 0.36))
        for i in range(4): put(c.add(torus(0.062 if f.baby else 0.128 - 0.008 * i, 0.017 if f.baby else 0.027, 'coil', seg=18, ring=6), 'copper' if i % 2 == 0 else 'copper2', B), Vector(a).lerp(Vector(b), i / 3), Vector(b) - Vector(a))


def pouch(c, f, w=0.27, cell=0.0, trim='copper'):
    """The pouch, and what it keeps in it."""
    z, y = (0.70, 0.10) if f.baby else (1.58, 0.12); P = []
    for i in range(9): a = (i / 8 - 0.5) * 2; p, n = f((a * w, y, z - 0.16 * w * (1 - a * a) / 0.27 * 1.0), (a * 0.75, -1, 0.05)); P.append(p + n * 0.012)
    c.add(sweep(P, [w * 0.06, w * 0.13, w * 0.14, w * 0.13, w * 0.06], ring=8, samples=3, name='lip'), 'cream', f.w)
    if cell:
        p, n = f((0, y, z), (0, -1, 0.1)); o = p + n * cell * 0.20 + Z * cell * 0.15; ball_at(c, o, cell, 'glass', f.w, (1, 1, 1.0), 'cell', seg=18, rings=12); put(c.add(torus(cell * 1.0, cell * 0.13, 'ring', seg=22, ring=7), trim, f.w), o, Vector((0, -0.25, 1))); zig(c, o - Z * cell * 0.55 - Y * cell * 1.02, (0.1, 0, 1), (0, -1, 0), cell * 1.0, cell * 0.60, f.w, 'volt', t=cell * 0.2, kinks=2)


def tuft_hair(c, at, rows, color, bind=HD):
    for dx, L, r in rows: c.add(sweep([Vector(at) + X * dx * 0.3, Vector(at) + Vector((dx * 0.8, -0.03, L * 0.55)), Vector(at) + Vector((dx * 1.5, 0.10, L))], [r, r * 0.72, 0.005], flat=0.6, up=Y, ring=8, samples=4, name='hair'), color, bind)


def jerbolt(c):
    colors(c, **TH, skin='#a9aef0')
    f = roo(c, baby=True, face=0.36); eye_pair(c, 0.250, -0.38, 1.49, 0.125, 0.50, '#d98a1a', big=0.80); H = f.H
    for s in (1, -1): roo_ear(c, s, H(0.20 * s, 0.03, 0.30), 0.72, 0.155, 0.38)
    toes_of(c, f); pouch(c, f, 0.17); tail_cloud(c, f, 0.20); tuft_hair(c, H(0, -0.08, 0.36), ((-0.07, 0.13, 0.05), (0, 0.20, 0.055), (0.07, 0.13, 0.05)), 'navy')
    bolt_mark(c, f, [((0, 0.24, 0.62), (1, 0.35, 0.3)), ((0, 0.10, 0.52), (1, 0, 0.05)), ((0, 0.16, 0.44), (1, 0.15, -0.1)), ((0, 0.02, 0.36), (1, 0, -0.3))], 0.024, 'volt')


def wattaby(c):
    colors(c, **TH, skin='#8c93e6')
    f = roo(c, big=0.90, h=1.16, arm=0.92, leg=0.96, face=0.42); H = f.H; eye_pair(c, 0.235, -0.665, 2.84, 0.126, 0.60, '#e0921a', brow='navy', big=0.80)
    for s in (1, -1): roo_ear(c, s, H(0.16 * s, 0.05, 0.26), 0.74, 0.140, 0.34)
    toes_of(c, f); pouch(c, f, 0.24, 0.11); wraps(c, f, 3, 0.120); tail_cloud(c, f, 0.25); tuft_hair(c, H(0, -0.06, 0.28), ((-0.10, 0.16, 0.06), (0, 0.28, 0.070), (0.10, 0.16, 0.06)), 'navy')
    bolt_mark(c, f, [((0, 0.42, 1.42), (1, 0.4, 0.35)), ((0, 0.16, 1.26), (1, 0, 0.05)), ((0, 0.26, 1.10), (1, 0.15, -0.1)), ((0, 0.00, 0.94), (1, -0.1, -0.1))], 0.038, 'volt')


def voltaroo(c):
    colors(c, **TH, skin='#6a70cc')
    f = roo(c, big=1.0, h=1.10, arm=1.12, leg=1.04, tail=1.08, face=0.46); H = f.H; eye_pair(c, 0.222, -0.655, 2.825, 0.108, 0.62, '#f0a82a', brow='navy', big=0.80)
    for s in (1, -1): roo_ear(c, s, H(0.16 * s, 0.05, 0.25), 0.84, 0.145, 0.40)
    toes_of(c, f, 0.17, 0.052); pouch(c, f, 0.28, 0.145); wraps(c, f, 3, 0.140); mitts(c, f, 0.205); tail_cloud(c, f, 0.32)
    tuft_hair(c, H(0, -0.04, 0.26), ((-0.15, 0.20, 0.06), (-0.06, 0.34, 0.07), (0.06, 0.38, 0.07), (0.15, 0.22, 0.06)), 'volt')
    bolt_mark(c, f, [((0, 0.46, 1.46), (1, 0.4, 0.4)), ((0, 0.14, 1.28), (1, 0, 0.05)), ((0, 0.28, 1.12), (1, 0.15, -0.1)), ((0, -0.02, 0.92), (1, -0.1, -0.1))], 0.046)
    for s in (1, -1): bolt_line(c, f, s, [((0, 0.05, 2.20), (1, 0.9, 0.4)), ((0, 0.04, 2.02), (0.5, 1, 0)), ((0, 0.06, 1.90), (1, 0.8, 0)), ((0, 0.10, 1.70), (0.5, 1, 0))], 0.040)


def storm_ruff(c, f, n, R, z=2.26, rx=0.34, ry=0.30, cols=('storm', 'storm2'), seed=0.0, r=0.17, front=0.55):
    """A thunderhead worn round the shoulders."""
    balls = []
    for i in range(n):
        a = lerp(front, TAU - front, i / (n - 1)) - math.pi / 2; q = r * (0.85 + 0.45 * rnd(i, seed)); balls.append(((math.cos(a) * rx * R, -0.10 + math.sin(a) * ry * R, z + 0.07 * (rnd(i, seed + 3) - 0.5) + 0.05 * math.sin(a)), q))
    for o, q in balls: ball_at(c, o, q * 1.02, cols[0], 'rigid:Torso', (1, 1, 0.9), 'puff', seg=14, rings=10)
    for i, (o, q) in enumerate(balls[::2]): ball_at(c, Vector(o) + Vector((0, 0, q * 0.62)), q * 0.70, cols[1], 'rigid:Torso', (1, 1, 0.8), 'cloudtop', seg=12, rings=8)


def boomeroo(c):
    colors(c, **TH, skin='#474c9e', storm='#8d93b8', storm2='#c9cde4')
    f = roo(c, big=1.12, h=1.04, arm=1.34, leg=1.14, tail=1.20, face=0.48, tris=7000); H = f.H; eye_pair(c, 0.215, -0.645, 2.805, 0.098, 0.64, '#ffc83a', brow='navy', big=0.80)
    for s in (1, -1): roo_ear(c, s, H(0.16 * s, 0.05, 0.25), 0.86, 0.145, 0.50)
    toes_of(c, f, 0.20, 0.060); pouch(c, f, 0.32, 0.17); wraps(c, f, 3, 0.165); mitts(c, f, 0.265); tail_cloud(c, f, 0.38, ('storm', 'storm2'))
    storm_ruff(c, f, 13, 1.25, seed=2)
    for s in (1, -1):
        for i, (x, y, L) in enumerate(((0.44, 0.02, 0.50), (0.34, 0.22, 0.42))): zig(c, (x * s, y, 2.30), (0.55 * s, 0.35, 1), (0.2 * s, -1, 0.3), L, L * 0.48, 'rigid:Torso', t=0.06)
    tuft_hair(c, H(0, -0.04, 0.26), ((-0.18, 0.24, 0.06), (-0.08, 0.42, 0.075), (0.02, 0.50, 0.08), (0.11, 0.40, 0.075), (0.19, 0.24, 0.06)), 'volt')
    bolt_mark(c, f, [((0, 0.50, 1.50), (1, 0.4, 0.4)), ((0, 0.14, 1.30), (1, 0, 0.05)), ((0, 0.30, 1.12), (1, 0.15, -0.1)), ((0, -0.04, 0.90), (1, -0.1, -0.1))], 0.054)


def marsupiter(c):
    colors(c, **{**TH, 'cream': '#fbe9cc', 'copper': '#e8b43c', 'copper2': '#ffe08a', 'pink': '#f0b9a0'}, skin='#e9c69a', b1='#b8552c', b2='#d98b4e', b3='#8c3a2a', spot='#e0452c', spot2='#ff8a5a', storm='#4a4f8e', storm2='#8e96cc', ring='#f4dca4', ring2='#c99a5c')
    # the bands of the great planet run round it
    def band(z0, z1, wob): return lambda p, n: (min(p.z + 0.035 * math.sin(p.x * 9 + p.y * 7 + wob) - z0, z1 - p.z - 0.035 * math.sin(p.x * 9 + p.y * 7 + wob)) if p.z > 0.55 and abs(p.y) < 0.9 and p.z < 2.4 and abs(p.x) < 0.62 and p.y > -0.60 else -1)
    def tband(y0, y1): return lambda p, n: min(p.y - y0, y1 - p.y) if p.z < 1.3 else -1
    f = roo(c, big=1.20, h=1.04, arm=1.46, leg=1.22, tail=1.30, face=0.48, tris=7000, skin_areas=[('b1', band(1.60, 1.76, 0)), ('b3', band(1.34, 1.42, 1)), ('b2', band(1.10, 1.24, 2)), ('b1', band(0.84, 0.94, 3)), ('b2', band(1.94, 2.04, 1.5)), ('b1', tband(0.98, 1.12)), ('b2', tband(1.24, 1.34)), ('b3', tband(1.50, 1.62)), ('b2', tband(1.76, 1.84))]); H = f.H
    eye_pair(c, 0.215, -0.645, 2.805, 0.098, 0.64, '#ff9a2a', brow='navy', big=0.80)
    for s in (1, -1): roo_ear(c, s, H(0.16 * s, 0.05, 0.25), 0.94, 0.150, 0.52); put(c.add(torus(0.105, 0.026, 'earring', seg=18, ring=7), 'copper', HD), H(0.16 * s, 0.05, 0.25) + Vector((0.16 * s, 0.03, 0.27)), (0.5 * s, 0.1, 1))
    toes_of(c, f, 0.22, 0.066); pouch(c, f, 0.34, 0.20); wraps(c, f, 3, 0.180); mitts(c, f, 0.300); tail_cloud(c, f, 0.44, ('storm', 'storm2'))
    storm_ruff(c, f, 14, 1.36, seed=5, r=0.18)
    for s in (1, -1): p, n = f((0.40 * s, 0.16, 1.28), (1.0 * s, 0.1, 0.25)); ball_at(c, p - n * 0.01, 0.17, 'spot', f.w, (1.0, 1.35, 0.20), 'spot', seg=18, rings=8, d=n); ball_at(c, p + n * 0.012, 0.10, 'spot2', f.w, (1.0, 1.4, 0.22), 'spot', seg=14, rings=6, d=n)
    # its ring
    at = Vector((0, 1.02, 0.92)); d = Vector((0.25, 0.62, -0.42)).normalized()
    for R_, r_, col in ((0.44, 0.045, 'ring'), (0.54, 0.040, 'ring2'), (0.625, 0.030, 'ring')): put(c.add(torus(R_, r_, 'ring', seg=40, ring=6, scale=(1, 1, 0.30)), col, 'rigid:Body2'), at, d)
    # a crown of lightning
    for i in range(7): a = (i - 3) * 0.36; L = (0.30, 0.42, 0.54, 0.68, 0.54, 0.42, 0.30)[i]; zig(c, H(math.sin(a) * 0.26, 0.02, 0.24 + 0.06 * math.cos(a)), (math.sin(a) * 0.9, 0.12, 1), (0, -1, 0.1), L, L * 0.44, HD, t=0.055)
    put(c.add(torus(0.285, 0.040, 'circlet', seg=30, ring=8), 'copper', HD), H(0, 0.0, 0.215), (0, -0.22, 1)); ball_at(c, H(0, -0.30, 0.165), 0.062, 'spot', HD, (1, 1, 0.7), 'gem', d=(0, -1, 0.35))


# ================================================================================================ four legs: the forge ox and the river hippo
def grazer(c, baby=False, big=1.0, h=1.0, leg=1.0, taild=1.0, hump=0.0, head=(), HC=None, base='skin', bel='cream', areas=(), jaw=None, tris=6800, taper=0.0, neckr=0.34, hoof=True, fat=1.0):
    """Barrel on four legs. head(H, h) gives the pieces of the head."""
    tuck(c); b = big
    if baby:
        HC = Vector(HC or (0, -0.66, 1.16)); H = lambda x, y, z: HC + Vector((x, y, z)) * h; k = 0.62
        P = [tube([(0, 0.70, 0.74), (0, 0.46, 0.75), (0, 0.08, 0.72), (0, -0.24, 0.78), H(0, 0.06, -0.06)], [0.20 * b, 0.345 * b, 0.385 * b * fat, 0.33 * b, 0.25 * b], ring=22), tube([(0, 0.66, 0.84), (0, 0.90, 0.74), (0, 1.08, 0.60), (0, 1.24, 0.46)], [0.10, 0.052, 0.036, 0.030], ring=12)]
        P += two(lambda s: [tube([(0.18 * s, 0.42, 0.70), (0.285 * s, 0.38, 0.42), (0.30 * s, 0.40, 0.20), (0.30 * s, 0.38, 0.03)], [0.205 * leg, 0.155 * leg, 0.120 * leg, 0.135 * leg]), tube([(0.17 * s, -0.24, 0.68), (0.285 * s, -0.24, 0.40), (0.30 * s, -0.29, 0.18), (0.30 * s, -0.31, 0.03)], [0.190 * leg, 0.145 * leg, 0.115 * leg, 0.130 * leg])])
        bel_ = ([((0, 0.8, 0.72), -Z), ((0, 0.45, 0.72), -Z), ((0, 0.0, 0.72), -Z), ((0, -0.28, 0.80), (0, -0.7, -1)), (H(0, -0.1, -0.1), (0, -0.4, -1)), (H(0, -0.7, -0.1), (0, -0.1, -1))], (0.0, 0.5, 0.9, 0.9, 0.9, 0.9), 0.23); R = radii(0.60, Head=0.40, Neck=0.22, ForeUp=0.17, ForeLow=0.12, Paw=0.12)
        grip = lambda p: smooth((-p.y - 0.34 + (p.z - 1.0) * 0.5) / 0.14); low = 0.44
    else:
        HC = Vector(HC or (0, -1.20, 1.50)); H = lambda x, y, z: HC + Vector((x, y, z)) * h; k = 1.0
        P = [tube([(0, 1.06, 1.20), (0, 0.84, 1.28), (0, 0.50, 1.28), (0, 0.06, 1.30 + hump * 0.5), (0, -0.36, 1.36 + hump), (0, -0.78, 1.40 + hump * 0.6), H(0, 0.08, 0)], [0.24 * b, 0.44 * b, 0.55 * b, 0.62 * b * fat, (0.60 + hump * 0.5) * b, 0.46 * b, neckr], ring=26), tube([(0, 0.98, 1.34), (0, 1.34, 1.24), (0, 1.66, 1.02), (0, 2.02, 0.94), (0, 2.46, 0.98)], [0.17 * taild, 0.105 * taild, 0.072 * taild, 0.056 * taild, 0.050 * taild], ring=14)]
        P += two(lambda s: [tube([(0.27 * s, 0.62, 1.26), (0.44 * s, 0.50, 0.90), (0.505 * s, 0.56, 0.52), (0.50 * s, 0.64, 0.24), (0.50 * s, 0.60, 0.04)], [0.36 * leg, 0.28 * leg, 0.180 * leg, 0.155 * leg, 0.185 * leg], ring=16), tube([(0.26 * s, -0.46, 1.24), (0.45 * s, -0.46, 0.86), (0.505 * s, -0.42, 0.52), (0.485 * s, -0.55, 0.24), (0.485 * s, -0.60, 0.04)], [0.36 * leg, 0.275 * leg, 0.175 * leg, 0.150 * leg, 0.180 * leg], ring=16)])
        bel_ = ([((0, 1.1, 1.24), -Z), ((0, 0.6, 1.28), -Z), ((0, 0.0, 1.30), -Z), ((0, -0.5, 1.34), (0, -0.4, -1)), ((0, -0.95, 1.40), (0, -0.4, -1)), (H(0, -0.1, -0.02), -Z), (H(0, -0.8, -0.1), -Z)], (0.0, 0.55, 0.90, 0.9, 0.9, 0.9, 0.9), 0.38 * b); R = {**radii(1.0), **QR}
        grip = lambda p: smooth((-p.y - 0.92) / 0.20); low = 0.76
    P += head(H, h); f = finish(c, P, R, grip, bel_, H, h, jaw, base, bel, low, tris, 0.032 if baby else 0.046, 5, areas); f.baby = baby; f.k = k; f.leg = leg; return f


def feet_at(f):
    """(bone, x, y) of all four, and how thick the leg is there."""
    for s in (1, -1):
        for F, y in ((('Foot', 0.38), ('Paw', -0.31)) if f.baby else (('Foot', 0.60), ('Paw', -0.60))): yield 'rigid:%s.%s' % (F, side_(s)), (0.30 if f.baby else 0.495) * s, y, (0.135 if f.baby else 0.185) * f.leg


def skull(top, muzzle, face, drop, wide=1.0, lip=0.0):
    """Head of a grazer: round above, a broad nose in front."""
    return lambda H, h: [bean(H(0, 0, 0.02), top * h, (1.0, 1.04, 0.95)), tube([H(0, -0.08, 0.0), H(0, -face * 0.55, drop * 0.5), H(0, -face, drop)], [top * 0.86 * h, lerp(top, muzzle, 0.6) * 0.94 * h, muzzle * h], flat=0.80, up=Z)] + two(lambda s: bean(H(muzzle * 0.45 * wide * s, -face, drop + 0.02), muzzle * 0.74 * h, (1.0, 0.9, 0.95)))


# ---- the forge ox
FO = dict(cream='#f0d2a4', dark='#241a1c', mouth='#8c2f3a', tongue='#e07a80', iron='#3d4049', iron2='#686d7c', glow='#ff8a1e', glow2='#ffd04a', coal='#2b2528', nose='#4a2f30', gold='#e8b23a', horn='#4a4046', cheek='#f09a6a')


def hooves(c, f, color='coal', ring=None, glow=None):
    for B, x, y, r in feet_at(f):
        turned(c, (x, y, -0.005), Z, [(r * 1.34, 0), (r * 1.36, r * 0.25), (r * 1.06, r * 0.98), (0.01, r * 1.0)], color, B, seg=20, name='hoof', sharp=40); c.add(sweep([(x, y - r * 1.42, 0.0), (x, y - r * 1.30, r * 0.5), (x, y - r * 1.06, r * 0.95)], r * 0.10, ring=5, samples=2, name='cleft'), glow or 'dark', B)
        if ring: put(c.add(torus(r * 1.10, r * 0.17, 'shoe', seg=22, ring=7), ring, B), (x, y, r * 1.02), Z)


def hot_horn(c, f, s, pts, r, base='horn', hot=0.55, ring=None):
    """A horn that has been in the fire with its point first."""
    P = [f.H(x * s, y, z) for x, y, z in pts]; path = spline(P, 8); n = len(path); m = int(n * hot); R = lambda t: r * (1 - t) ** 0.72 + 0.004
    for a, b_, col, grow in ((0, m + 1, base, 1.0), (m, n, 'glow', 1.0), (int(lerp(m, n, 0.62)), n, 'glow2', 1.06)): seg = path[a:b_]; c.add(sweep([p for _, p in seg], [R(t) * grow for t, _ in seg], ring=14, samples=1, name='horn'), col, HD)
    if ring: t, p = path[2]; put(c.add(torus(R(t) * 1.10, r * 0.26, 'collar', seg=20, ring=8), ring, HD), p, path[3][1] - path[1][1])
    for t, p in (path[m], ): put(c.add(torus(R(t) * 1.02, r * 0.10, 'ash', seg=16, ring=5), 'dark', HD), p, path[m + 1][1] - path[m - 1][1])


def lock(c, p, d, L, r, cols, bind, droop=0.35, tipc=None, seed=0.0, tipat=0.64):
    """One lock of the mane, dark at the root; its tip smoulders."""
    p, d = Vector(p), Vector(d).normalized(); sd = Vector((rnd(seed, 1) - 0.5, rnd(seed, 2) - 0.5, 0)) * L * 0.30; P = [p - d * r * 0.8, p + d * L * 0.40 + sd * 0.5, p + d * L * 0.76 - Z * L * droop * 0.45 + sd, p + d * L * 0.96 - Z * L * droop + sd * 0.4]; path = spline(P, 5); R = lambda t: r * (0.72 + 0.5 * math.sin(math.pi * min(1, t / 0.7))) * (1 - t) ** 0.85 + 0.003
    c.add(sweep([q for _, q in path], [R(t) for t, _ in path], flat=0.52, up=Z, ring=9, samples=1, name='lock'), cols, bind)
    if tipc: m = int(len(path) * tipat); seg = path[m:]; c.add(sweep([q for _, q in seg], [R(t) * 1.07 for t, _ in seg], flat=0.55, up=Z, ring=9, samples=1, name='ember'), tipc, bind)


def mane(c, f, rows, cols, tips, droop=0.5, seed=0.0, r=0.10, up=0.25):
    """Rings of locks round neck and shoulders: rows = [(y, z, count, length, how far round)]."""
    i = 0
    for q, (y, z, n, L, arc) in enumerate(rows):
        for k in range(n):
            a = ((k + 0.5 * (q % 2)) / max(1, n - 1) - 0.5) * 2 * arc
            if abs(a) > arc * 1.02: continue
            p, nn = f((0, y, z), (math.sin(a), 0, math.cos(a))); w = f.w(p); lock(c, p, nn * 0.55 + Vector((0, 0.72, up * math.cos(a))), L * (0.85 + 0.35 * rnd(i, seed)), r * (0.85 + 0.3 * rnd(i, seed + 4)), cols[i % len(cols)], (lambda q_, w=w: w), droop * (0.5 + 0.8 * abs(math.sin(a))), tips[i % len(tips)] if tips else None, seed=seed + i); i += 1


def beard(c, f, n, L, cols, tips, r=0.06):
    for k in range(n): x = (k / max(1, n - 1) - 0.5) * 2; p, nn = f(f.H(0.12 * x, -0.14, -0.1), (0.35 * x, -0.15, -1)); lock(c, p, (0.25 * x, 0.05, -1), L * (1 - 0.35 * abs(x)), r, cols[k % len(cols)], HD, 0.1, tips[k % len(tips)] if tips else None, seed=k)


def forelock(c, f, n, L, cols, tips, r=0.07, z=0.26, y=-0.06, fwd=-0.9):
    for k in range(n): x = (k / max(1, n - 1) - 0.5) * 2 if n > 1 else 0; p, nn = f(f.H(0.17 * x, y, z), (0.5 * x, -0.2, 1)); lock(c, p, (0.5 * x, fwd, 0.55), L * (1 - 0.2 * abs(x)), r, cols[k % len(cols)], HD, 0.42, tips[k % len(tips)] if tips and k % 2 else None, seed=k * 1.7)


def ox_ears(c, f, L, w, at=(0.28, 0.06, 0.06)):
    for s in (1, -1):
        p = f.H(at[0] * s, at[1], at[2]); d = Vector((1.0 * s, 0.12, -0.10)).normalized(); P = [p - d * 0.06, p + d * L * 0.5 + Z * L * 0.06, p + d * L - Z * L * 0.06]; c.add(sweep(P, [w * 0.5, w, w * 0.86, 0.01], flat=0.45, up=(0, -0.6, 1), ring=12, samples=5, name='ear'), 'skin', HD); c.add(sweep([q + Vector((0, -w * 0.30, w * 0.02)) for q in P], [w * 0.2, w * 0.62, w * 0.50, 0.005], flat=0.4, up=(0, -1, 0.3), ring=10, samples=5, name='inner'), 'cream', HD)


def ox_nose(c, f, face, drop, w, h_, ring=None):
    p, n = f(f.H(0, -face, drop + 0.05), (0, -1, 0.35)); ball_at(c, p - n * 0.01, w * f.h, 'nose', HD, (1.5, 0.80, 0.42), 'nose', seg=18, rings=10, d=n)
    for s in (1, -1): ball_at(c, p + n * w * f.h * 0.33 + X * s * w * f.h * 0.72, w * f.h * 0.22, 'dark', HD, (1, 1.2, 0.6), 'nostril', seg=9, rings=6, d=n + X * s * 0.4)
    if ring: q = p + n * 0.02 - Z * w * f.h * 0.9; put(c.add(torus(w * f.h * 0.72, w * f.h * 0.13, 'nosering', seg=24, ring=7), ring, HD), q, (0, 1, 0.25))


def ox_tail(c, f, L, r, tips, n=5):
    at = Vector((0, 1.22, 0.48)) if f.baby else Vector((0, 2.42, 0.98)); d = Vector((0, 0.5, -0.7)) if f.baby else Vector((0, 1, 0.1))
    for k in range(n): a = k / n * TAU; lock(c, at, d.normalized() + Vector((math.cos(a) * 0.35, 0, math.sin(a) * 0.35)), L, r, 'mane', 'rigid:Body4', 0.2, tips, seed=k)


def iron_plate(c, f, o, d, R, bind=None, scale=(1, 1.25, 1), rim='iron2', bolts=5, mark=None):
    p, n = f(o, d); w = f.w(p); B = bind or (lambda q, w=w: w); put(c.add(shell(R * 1.5, 0.74, 0.10, 'plate', seg=22, rings=12, scale=scale), 'iron', B), p - n * R * 0.10, n); N, u, v = frame(n)
    for k in range(bolts): a = k / bolts * TAU + 0.4; ball_at(c, p + n * R * 0.17 + (u * math.cos(a) * scale[0] + v * math.sin(a) * scale[1]) * R * 0.70, R * 0.10, rim, B, (1, 1, 0.7), 'rivet', seg=8, rings=5, d=n)
    if mark: put(c.add(torus(R * 0.34, R * 0.07, 'mark', seg=20, ring=6), mark, B), p + n * R * 0.37, n)


def cracks(c, f, rows, r, color='glow'):
    """Lines where the fire inside shows through the coat: rows of [(o, d)]."""
    for pts in rows: bolt_mark(c, f, pts, r, color)


def coalf(c):
    colors(c, **FO, skin='#a8623a', mane='#5a3026')
    f = grazer(c, True, head=skull(0.40, 0.235, 0.44, -0.12), jaw=([(0, -0.10, -0.235), (0, -0.30, -0.27), (0, -0.48, -0.27)], [0.19, 0.19, 0.15], 0.42)); H = f.H; eye_pair(c, 0.285, -0.905, 1.27, 0.118, 0.60, '#c8641a', big=0.80)
    ox_nose(c, f, 0.48, -0.12, 0.085, 0.05); ox_ears(c, f, 0.34, 0.095, (0.33, 0.06, 0.06)); hooves(c, f); ox_tail(c, f, 0.22, 0.045, 'glow'); smile(c, f, ((0, -0.62, -0.225), (0.12, -0.58, -0.235), (0.24, -0.42, -0.19), (0.29, -0.30, -0.14)), 0.013)
    for s in (1, -1): hot_horn(c, f, s, ((0.19, -0.02, 0.28), (0.25, -0.03, 0.40), (0.25, -0.05, 0.50)), 0.072, hot=0.40)
    forelock(c, f, 5, 0.27, ('mane',), ('glow',), 0.070, 0.34, -0.10); mane(c, f, ((-0.22, 0.9, 3, 0.24, 0.6), (-0.02, 0.9, 3, 0.22, 0.5)), ('mane',), ('glow',), 0.4, 1, 0.062)


def kilnox(c):
    colors(c, **FO, skin='#8f4e30', mane='#43241f', mane2='#57302a')
    f = grazer(c, big=0.92, leg=0.94, hump=0.06, h=1.10, head=skull(0.345, 0.205, 0.50, -0.20), jaw=([(0, -0.08, -0.25), (0, -0.32, -0.315), (0, -0.52, -0.325)], [0.17, 0.17, 0.13], 0.42)); H = f.H; eye_pair(c, 0.272, -1.46, 1.61, 0.112, 0.62, '#e07a1a', brow='mane', big=0.80)
    ox_nose(c, f, 0.53, -0.19, 0.082, 0.05); ox_ears(c, f, 0.36, 0.095); hooves(c, f, glow='glow'); ox_tail(c, f, 0.36, 0.070, 'glow'); smile(c, f, ((0, -0.70, -0.285), (0.10, -0.66, -0.295), (0.20, -0.48, -0.25), (0.245, -0.34, -0.19)), 0.014)
    for s in (1, -1): hot_horn(c, f, s, ((0.20, 0.0, 0.22), (0.38, -0.03, 0.30), (0.47, -0.10, 0.46), (0.45, -0.16, 0.60)), 0.086, hot=0.48)
    forelock(c, f, 6, 0.34, ('mane', 'mane2'), ('glow',), 0.085); beard(c, f, 4, 0.30, ('mane',), ('glow',)); mane(c, f, ((-0.74, 1.40, 7, 0.36, 1.9), (-0.52, 1.38, 7, 0.40, 1.7), (-0.28, 1.36, 6, 0.40, 1.3)), ('mane', 'mane2'), ('glow', 'glow', 'glow2'), 0.55, 2, 0.100)


def forgehorn(c):
    colors(c, **FO, skin='#7a3e2c', mane='#33201f', mane2='#4a2a26')
    f = grazer(c, big=1.02, leg=1.04, hump=0.14, h=1.08, head=skull(0.345, 0.210, 0.52, -0.21), HC=(0, -1.22, 1.50), jaw=([(0, -0.08, -0.25), (0, -0.34, -0.325), (0, -0.54, -0.335)], [0.17, 0.17, 0.13], 0.42)); H = f.H; eye_pair(c, 0.262, -1.475, 1.615, 0.098, 0.64, '#ff9a2a', brow='mane', big=0.80)
    ox_nose(c, f, 0.55, -0.20, 0.085, 0.05, ring='iron2'); ox_ears(c, f, 0.38, 0.098); hooves(c, f, 'iron', 'iron2', 'glow'); ox_tail(c, f, 0.44, 0.085, 'glow', 6); smile(c, f, ((0, -0.72, -0.295), (0.10, -0.68, -0.305), (0.20, -0.50, -0.265), (0.245, -0.36, -0.21)), 0.014)
    for s in (1, -1): hot_horn(c, f, s, ((0.20, 0.0, 0.22), (0.46, -0.02, 0.26), (0.64, -0.14, 0.42), (0.66, -0.26, 0.64), (0.60, -0.32, 0.80)), 0.108, hot=0.50, ring='iron2')
    iron_plate(c, f, H(0, -0.20, 0.22), (0, -0.75, 1), 0.155, HD, (1, 1.2, 1), bolts=4)
    forelock(c, f, 7, 0.34, ('mane', 'mane2'), ('glow',), 0.085, y=0.02); beard(c, f, 5, 0.42, ('mane',), ('glow', 'glow2')); mane(c, f, ((-0.78, 1.46, 9, 0.42, 2.1), (-0.58, 1.46, 9, 0.48, 1.9), (-0.34, 1.44, 8, 0.50, 1.5), (-0.06, 1.40, 6, 0.46, 1.0)), ('mane', 'mane2'), ('glow', 'glow', 'glow2'), 0.55, 3, 0.115)
    for s in (1, -1): iron_plate(c, f, (0, 0.55, 1.28), (1.0 * s, 0, 0.45), 0.24, mark='glow')


def anvilhorn(c):
    colors(c, **FO, skin='#5c3030', mane='#2a1b1e', mane2='#45241f', mane3='#8a3418')
    f = grazer(c, big=1.10, leg=1.14, hump=0.20, h=1.08, head=skull(0.350, 0.215, 0.53, -0.21), HC=(0, -1.24, 1.52), jaw=([(0, -0.08, -0.25), (0, -0.34, -0.33), (0, -0.55, -0.34)], [0.17, 0.17, 0.13], 0.42), tris=7000); H = f.H; eye_pair(c, 0.262, -1.50, 1.635, 0.092, 0.66, '#ffb02a', brow='mane', big=0.82)
    ox_nose(c, f, 0.56, -0.20, 0.088, 0.05, ring='glow'); ox_ears(c, f, 0.38, 0.098); hooves(c, f, 'iron', 'glow', 'glow'); ox_tail(c, f, 0.50, 0.095, 'glow', 7); smile(c, f, ((0, -0.73, -0.30), (0.10, -0.69, -0.31), (0.20, -0.51, -0.27), (0.245, -0.37, -0.215)), 0.014)
    for s in (1, -1): hot_horn(c, f, s, ((0.20, 0.0, 0.20), (0.52, 0.00, 0.20), (0.80, -0.14, 0.36), (0.86, -0.34, 0.62), (0.76, -0.46, 0.84)), 0.130, hot=0.50, ring='iron2')
    # the anvil on its shoulders
    p, n = f((0, -0.20, 1.5), (0, 0.15, 1)); w = f.w(p); B = lambda q, w=w: w; o = p - n * 0.10; turned(c, o, Z, [(0.36, 0), (0.36, 0.10), (0.22, 0.18), (0.22, 0.26), (0.34, 0.34), (0.01, 0.34)], 'iron', B, seg=4, name='foot', sharp=20)
    ob = c.add(block(0.23, 0.36, 0.125, 'anvil', cut=0.03), 'iron', B); ob.matrix_world = Matrix.Translation(o + Z * 0.40); c.add(sweep([o + Vector((0, -0.34, 0.40)), o + Vector((0, -0.58, 0.42)), o + Vector((0, -0.84, 0.47))], [0.145, 0.105, 0.012], flat=0.72, up=Z, ring=14, samples=5, name='beak'), 'iron2', B); ob = c.add(block(0.19, 0.30, 0.018, 'hot', cut=0.01), 'glow', B); ob.matrix_world = Matrix.Translation(o + Z * 0.525)
    forelock(c, f, 7, 0.36, ('mane', 'mane3'), ('glow',), 0.090, y=0.04); beard(c, f, 6, 0.52, ('mane', 'mane3'), ('glow', 'glow2'), 0.070); mane(c, f, ((-0.82, 1.50, 11, 0.46, 2.2), (-0.62, 1.52, 11, 0.54, 2.0), (-0.38, 1.50, 10, 0.56, 1.7), (-0.10, 1.46, 8, 0.52, 1.35)), ('mane', 'mane3', 'mane2'), ('glow', 'glow', 'glow2'), 0.55, 4, 0.125)
    for s in (1, -1): iron_plate(c, f, (0, 0.55, 1.28), (1.0 * s, 0, 0.40), 0.29, mark='glow'); iron_plate(c, f, (0, 0.10, 1.28), (1.0 * s, 0, 0.10), 0.22, bolts=4)
    cracks(c, f, [[((0, 0.86, 1.28), (1, 0.2, -0.1)), ((0, 0.74, 1.10), (1, 0, -0.2)), ((0, 0.60, 1.00), (1, 0, -0.1)), ((0, 0.62, 0.84), (1, 0, 0))]], 0.030)


def hearthrone(c):
    colors(c, **{**FO, 'iron': '#2f323c', 'iron2': '#e0a83a'}, skin='#3e2628', mane='#8f2412', mane2='#c93c12', mane3='#e8641a', red='#c93c12')
    f = grazer(c, big=1.18, leg=1.22, hump=0.24, h=1.08, head=skull(0.355, 0.220, 0.54, -0.21), HC=(0, -1.26, 1.54), jaw=([(0, -0.08, -0.25), (0, -0.34, -0.335), (0, -0.56, -0.345)], [0.17, 0.17, 0.13], 0.42), tris=7000, bel='mane'); H = f.H; eye_pair(c, 0.265, -1.53, 1.655, 0.088, 0.66, '#ffd552', brow='mane2', big=0.84)
    ox_nose(c, f, 0.57, -0.20, 0.090, 0.05, ring='gold'); ox_ears(c, f, 0.38, 0.098); hooves(c, f, 'iron', 'gold', 'glow'); ox_tail(c, f, 0.62, 0.110, 'glow2', 8); smile(c, f, ((0, -0.74, -0.305), (0.10, -0.70, -0.315), (0.20, -0.52, -0.275), (0.245, -0.38, -0.22)), 0.014)
    for s in (1, -1): hot_horn(c, f, s, ((0.20, 0.02, 0.18), (0.58, 0.04, 0.14), (0.94, -0.12, 0.30), (1.04, -0.36, 0.62), (0.90, -0.52, 0.92)), 0.152, hot=0.48, ring='gold')
    # a brazier between the horns, and the hearth fire in it
    at = H(0, 0.06, 0.30); turned(c, at, (0, -0.10, 1), [(0.13, 0), (0.10, 0.04), (0.17, 0.09), (0.255, 0.20), (0.275, 0.25), (0.235, 0.25), (0.20, 0.17), (0.01, 0.14)], 'iron', HD, seg=26, name='bowl', sharp=45); put(c.add(torus(0.262, 0.026, 'rim', seg=28, ring=7), 'gold', HD), at + Vector((0, -0.025, 0.25)), (0, -0.10, 1))
    for k in range(8): a = k / 8 * TAU; c.add(flame(at + Vector((math.cos(a) * 0.14, math.sin(a) * 0.14 - 0.02, 0.17)), 0.34 + 0.14 * rnd(k, 3), 0.085, (math.cos(a) * 0.06, math.sin(a) * 0.05, 0)), ('red', 'glow')[k % 2], HD)
    for k in range(4): a = k / 4 * TAU + 0.5; c.add(flame(at + Vector((math.cos(a) * 0.05, math.sin(a) * 0.05 - 0.02, 0.18)), 0.50 + 0.10 * rnd(k, 5), 0.090), ('glow', 'glow2')[k % 2], HD)
    forelock(c, f, 7, 0.38, ('mane', 'mane2'), ('glow2',), 0.090, y=-0.06); beard(c, f, 7, 0.60, ('mane', 'mane2', 'mane3'), ('glow', 'glow2'), 0.078); mane(c, f, ((-0.86, 1.54, 12, 0.52, 2.3), (-0.66, 1.56, 12, 0.62, 2.1), (-0.42, 1.54, 12, 0.66, 1.9), (-0.14, 1.50, 10, 0.64, 1.6), (0.14, 1.44, 7, 0.56, 1.15)), ('mane', 'mane2', 'mane3'), ('glow', 'glow2', 'glow2'), 0.50, 5, 0.135, up=0.35)
    for s in (1, -1): iron_plate(c, f, (0, 0.62, 1.28), (1.0 * s, 0, 0.42), 0.32, mark='glow'); iron_plate(c, f, (0, -0.44, 1.10), (1.0 * s, -0.1, -0.25), 0.26, mark='glow', bolts=6)
    cracks(c, f, [[((0, 0.90, 1.28), (1, 0.2, -0.1)), ((0, 0.78, 1.06), (1, 0, -0.2)), ((0, 0.62, 0.98), (1, 0, -0.1)), ((0, 0.64, 0.78), (1, 0, 0))], [((0, 0.36, 1.40), (1, 0, 0.1)), ((0, 0.22, 1.24), (1, 0, -0.1)), ((0, 0.30, 1.10), (1, 0, -0.3)), ((0, 0.14, 0.98), (1, 0, -0.5))]], 0.032)


# ---- the river hippo
RI = dict(cream='#f6cdd0', dark='#243250', mouth='#c8566a', tongue='#f09aa4', tooth='#fff8e6', water='#3fb4ea', water2='#8fdcf6', foam='#f4fcff', stone='#8a94a0', stone2='#aeb6bd', moss='#5f9a3e', leaf='#3f9a52', leaf2='#6fbe58', vein='#b8e08a', lotus='#ff7cb8', lotus2='#ffa6d2', lotus3='#ffd0e8', pollen='#ffd24a', reed='#7ca03a', cat='#6f4426', nail='#f4e6d8', gold='#e8b23a', cheek='#f58aa0')


def snout(top, w, face, drop, tall=1.0):
    """The great square mouth of a hippo: narrow between the eyes, broad in front."""
    return lambda H, h: [bean(H(0, 0, 0.02), top * h, (1.0, 1.05, 0.92)), tube([H(0, -0.06, 0.0), H(0, -face * 0.50, drop * 0.4), H(0, -face, drop)], [top * 0.84 * h, top * 0.74 * h, w * 0.95 * h], flat=0.72 * tall, up=Z)] + two(lambda s: [bean(H(w * 0.52 * s, -face - 0.02, drop - 0.01), w * 0.72 * h, (0.95, 0.92, 0.98 * tall)), bean(H(w * 0.46 * s, -face - 0.06, drop + w * 0.56 * tall), w * 0.33 * h, (1, 1.05, 0.9))])


def hippo_face(c, f, w, face, drop, tall=1.0, tusk=0.0, tr=0.045, ear=0.10):
    H = f.H; h = f.h
    for s in (1, -1):
        p, n = f(H(w * 0.46 * s, -face - 0.06, drop + w * 0.6), (0.25 * s, -0.35, 1)); ball_at(c, p - n * 0.008, w * 0.15 * h, 'dark', HD, (1, 1.35, 0.5), 'nostril', seg=10, rings=6, d=n)
        o = H(0.24 * s, 0.10, 0.27); d = Vector((0.55 * s, 0.1, 1)).normalized(); ball_at(c, o + d * ear * 0.5, ear, 'skin', HD, (1, 0.62, 1.15), 'ear', seg=14, rings=10, d=d); ball_at(c, o + d * ear * 0.62 - Y * ear * 0.38, ear * 0.62, 'cream', HD, (1, 0.5, 1.15), 'inner', seg=12, rings=8, d=d)
        if tusk: q = H(w * 0.92 * s, -face - 0.10, drop - w * 0.62 * tall); c.add(sweep([q - Z * 0.03, q + Vector((0.05 * s, -0.05, tusk * 0.55)) * h, q + Vector((0.015 * s, -0.07, tusk)) * h], [tr, tr * 0.82, 0.008], ring=10, samples=5, name='tusk'), 'tooth', JW)


def nails(c, f):
    for B, x, y, r in feet_at(f):
        for k in range(3): a = (k - 1) * 0.66; ball_at(c, (x + math.sin(a) * r * 1.06, y - math.cos(a) * r * 1.06, r * 0.34), r * 0.36, 'nail', B, (1, 0.60, 0.95), 'nail', seg=10, rings=7)


def pad(c, at, n, R, bind, color='leaf', notch=0.5, turn=0.0, thick=0.022):
    """A lily pad with its slit and a rim that stands up a little."""
    N, u, v = frame(n, up=Y); at = Vector(at); m = 22; VV, FF = [at + N * thick, at - N * 0.004], []
    for wall, lift in ((0, 1), (1, 0)):
        for q, z in ((0.55, 0.0), (0.92, 0.10), (1.0, 0.24)):
            for k in range(m + 1): a = turn + lerp(notch / 2, TAU - notch / 2, k / m); VV.append(at + (u * math.cos(a) + v * math.sin(a)) * R * q * (1 - 0.05 * math.cos(5 * a)) + N * (z * R * 0.5 + (thick if lift else -0.004)))
    M = m + 1; r = lambda wall, i, k: 2 + wall * 3 * M + i * M + k
    for wall in (0, 1):
        for k in range(m):
            FF.append((wall, r(wall, 0, k), r(wall, 0, k + 1)) if wall == 0 else (1, r(1, 0, k + 1), r(1, 0, k)))
            for i in (0, 1): q = (r(wall, i, k), r(wall, i + 1, k), r(wall, i + 1, k + 1), r(wall, i, k + 1)); FF.append(q if wall == 0 else tuple(reversed(q)))
    for k in range(m): FF.append((r(0, 2, k), r(1, 2, k), r(1, 2, k + 1), r(0, 2, k + 1)))
    for k in (0, m):
        E0 = [0] + [r(0, i, k) for i in range(3)]; E1 = [1] + [r(1, i, k) for i in range(3)]
        for i in range(3): q = (E0[i], E1[i], E1[i + 1], E0[i + 1]); FF.append(q if k == 0 else tuple(reversed(q)))
    c.add(mesh_obj('pad', VV, FF, sharp=50), color, bind)
    for k in range(7): a = turn + lerp(notch * 0.8, TAU - notch * 0.8, k / 6); e = u * math.cos(a) + v * math.sin(a); c.add(sweep([at + N * (thick + 0.002), at + e * R * 0.86 + N * (thick + R * 0.035)], [0.010, 0.004], ring=4, samples=2, name='vein'), 'vein', bind)


def lotus(c, at, n, R, bind, rings=3):
    """A water lily, open."""
    N, u, v = frame(n, up=Y); at = Vector(at)
    for r in range(rings):
        m, o, L = ((7, 1.36, 1.0), (6, 0.60, 0.80), (4, 0.28, 0.66))[r]
        for k in range(m): a = (k + 0.5 * (r % 2)) / m * TAU; e = u * math.cos(a) + v * math.sin(a); petal(c, at + e * R * 0.10 * (3 - r) + N * R * 0.04 * r, e * math.sin(o) + N * math.cos(o), N * math.sin(o) - e * math.cos(o), R * L, R * 0.31 * L, ('lotus', 'lotus2', 'lotus3')[r], bind, 0.35, -0.12, tip=0.9, thick=R * 0.05, A=4, M=5)
    ball_at(c, at + N * R * 0.22, R * 0.17, 'pollen', bind, (1, 1, 0.8), 'heart', d=N)


def pool(c, f, y, R, long=1.25, stones=12, seed=0.0, rim=0.10, z=1.35):
    """A pond in the hollow of its back, with stones round it. Returns its middle and its level."""
    p, n = f((0, y, z), (0, 0, 1)); w = f.w(p); B = lambda q, w=w: w; o = p + Z * 0.015; put(c.add(orb(R, 'pond', seg=28, rings=8, scale=(1, long, 0.10)), 'water', B), o + Z * 0.02, Z); put(c.add(orb(R * 0.60, 'light', seg=22, rings=6, scale=(1, long, 0.05)), 'water2', B), o + Vector((-R * 0.12, -R * 0.1, 0.02 + R * 0.082)), Z)
    for k in range(stones): a = k / stones * TAU; q = f.near((math.cos(a) * R * 1.02, o.y + math.sin(a) * R * long * 1.02, o.z))[0]; s_ = rim * (0.85 + 0.5 * rnd(k, seed)); put(c.add(gem(s_, 'stone', 2, (1.15, 0.95, 0.80)), ('stone', 'stone2', 'moss')[int(rnd(k, seed + 7) * 2.99)], B), (q.x, q.y, lerp(q.z, o.z, 0.55) + s_ * 0.15), Z + Vector((rnd(k, 1) - 0.5, rnd(k, 2) - 0.5, 0)) * 0.5, roll=k)
    return o, B


def fall(c, f, s, y, a0, a1, W, foam=True, n=7, z=1.32, seed=0.0):
    """Water that runs down its flank over the hide, and breaks into foam at the end."""
    for j in range(5):
        x = (j / 4 - 0.5) * 2; P = []
        for k in range(n + 1): t = k / n; a = lerp(a0, a1 * (1 - 0.10 * abs(x) * rnd(j, seed)), t); p, nn = f((0, y + x * W * (0.80 + 0.28 * t), z), (math.sin(a) * s, 0, math.cos(a))); P.append(p + nn * (0.018 + 0.010 * math.sin(k * 1.9 + j)))
        c.add(sweep(P, [W * 0.30, W * 0.33, W * 0.36, W * 0.36, W * 0.28], flat=0.18, up=(s, 0, 0.6), ring=8, samples=2, name='fall'), ('water', 'water2', 'water', 'water2', 'water')[j], f.w)
        if foam: q = P[-1]; ball_at(c, q, W * 0.34, 'foam', f.w, (1, 1, 0.8), 'foam', seg=11, rings=7); ball_at(c, q + Vector((0.03 * s, W * 0.25, W * 0.16)), W * 0.22, 'foam', f.w, name='foam', seg=9, rings=6)
        if j % 2: c.add(sweep([p_ + Vector((0.012 * s, 0, 0.006)) for p_ in P[1:-1]], W * 0.05, ring=5, samples=2, name='streak'), 'foam', f.w)


def reeds(c, f, y, x, n, L, seed=0.0, cats=True):
    for k in range(n):
        p, nn = f((x + (rnd(k, seed) - 0.5) * 0.20, y + (rnd(k, seed + 1) - 0.5) * 0.24, 1.3), (x * 1.4, 0, 1)); w = f.w(p); B = lambda q, w=w: w; d = Vector((x * 0.5 + (rnd(k, seed + 2) - 0.5) * 0.5, 0.15 + (rnd(k, seed + 3) - 0.5) * 0.4, 1)).normalized(); l = L * (0.75 + 0.5 * rnd(k, seed + 4))
        if cats and k % 2 == 0: c.add(sweep([p, p + d * l], 0.014, ring=5, samples=2, name='stem'), 'reed', B); c.add(sweep([p + d * l * 0.66, p + d * l * 0.70, p + d * l * 0.92, p + d * l * 0.96], [0.01, 0.042, 0.042, 0.01], ring=9, samples=2, name='cattail'), 'cat', B)
        else: c.add(sweep([p, p + d * l * 0.6, p + d * l + Vector((d.x, d.y, 0)) * l * 0.25], [0.030, 0.026, 0.003], flat=0.25, up=Y, ring=6, samples=4, name='blade'), ('reed', 'leaf2')[k % 2], B)


def spots(c, f, rows, r, color='spot'): freckles(c, f, rows, color, r)


def river_tail(c, f, R):
    at = Vector((0, 1.24, 0.47)) if f.baby else Vector((0, 2.44, 0.98)); ball_at(c, at, R, 'water', 'rigid:Body4', (1, 1, 1.35), 'drop', d=(0, 0.6, 0.6), seg=14, rings=10); c.add(sweep([at + Vector((0, R * 0.5, R * 0.6)), at + Vector((0, R * 1.5, R * 1.8))], [R * 0.72, 0.006], ring=12, samples=4, name='drop'), 'water', 'rigid:Body4')


def hippuddle(c):
    colors(c, **RI, skin='#8fb0ea', spot='#a9c4f2')
    f = grazer(c, True, big=1.08, leg=1.06, h=1.0, head=snout(0.39, 0.285, 0.40, -0.10), jaw=([(0, -0.08, -0.25), (0, -0.34, -0.285), (0, -0.50, -0.27)], [0.20, 0.255, 0.215], 0.40)); H = f.H; eye_pair(c, 0.245, -0.915, 1.325, 0.112, 0.50, '#2f6fae', big=0.80)
    hippo_face(c, f, 0.285, 0.40, -0.10, ear=0.095); nails(c, f); river_tail(c, f, 0.060); cheeks(c, f, 0.30, -0.18, -0.12, 0.070); smile(c, f, ((0, -0.68, -0.225), (0.16, -0.66, -0.225), (0.28, -0.52, -0.19), (0.325, -0.34, -0.14)), 0.013)
    pad(c, H(0, 0.06, 0.365), (0.05, -0.05, 1), 0.34, HD, turn=-math.pi / 2 - 0.3); lotus(c, H(0.10, 0.10, 0.395), (0.15, -0.05, 1), 0.155, HD, 2); spots(c, f, ((0.46, 0.5), (0.20, 0.9), (-0.06, 0.45), (0.50, 1.1)), 0.050)


def pondamus(c):
    colors(c, **RI, skin='#6f94dc', spot='#8caae8')
    f = grazer(c, big=1.0, leg=0.96, taild=0.9, h=1.06, HC=(0, -1.16, 1.42), head=snout(0.345, 0.270, 0.50, -0.16), jaw=([(0, -0.06, -0.24), (0, -0.40, -0.325), (0, -0.60, -0.315)], [0.18, 0.240, 0.205], 0.42), fat=1.04); H = f.H; eye_pair(c, 0.218, -1.395, 1.60, 0.106, 0.52, '#2f6fae', big=0.80, brow='spot')
    hippo_face(c, f, 0.270, 0.50, -0.16, tusk=0.16, tr=0.040); nails(c, f); river_tail(c, f, 0.085); cheeks(c, f, 0.28, -0.24, -0.16, 0.070); smile(c, f, ((0, -0.77, -0.275), (0.15, -0.75, -0.275), (0.265, -0.60, -0.24), (0.305, -0.38, -0.18)), 0.014)
    o, B = pool(c, f, 0.10, 0.36, 1.25, 12, 2, 0.085); pad(c, o + Vector((0.13, 0.16, 0.065)), Z, 0.19, B, turn=1); pad(c, o + Vector((-0.14, -0.18, 0.065)), Z, 0.15, B, 'leaf2', turn=3); lotus(c, o + Vector((-0.10, 0.12, 0.07)), Z, 0.20, B)
    pad(c, H(0.0, 0.06, 0.315), (0.05, -0.05, 1), 0.25, HD, turn=-math.pi / 2); spots(c, f, ((0.74, 0.9), (0.42, 1.25), (-0.30, 1.2), (-0.46, 0.7), (0.86, 0.3)), 0.075); reeds(c, f, 0.60, 0.16, 3, 0.36, 1)


def rivermaw(c):
    colors(c, **RI, skin='#4f76c8', spot='#6b8eda')
    f = grazer(c, big=1.10, leg=1.06, taild=1.0, h=1.10, HC=(0, -1.18, 1.44), head=snout(0.340, 0.285, 0.53, -0.16, 1.05), jaw=([(0, -0.06, -0.25), (0, -0.42, -0.345), (0, -0.64, -0.335)], [0.18, 0.255, 0.225], 0.44), fat=1.05); H = f.H; eye_pair(c, 0.222, -1.43, 1.635, 0.094, 0.54, '#3fc0d8', big=0.80, brow='spot')
    hippo_face(c, f, 0.285, 0.53, -0.16, 1.05, tusk=0.27, tr=0.052); nails(c, f); river_tail(c, f, 0.105); smile(c, f, ((0, -0.81, -0.295), (0.16, -0.79, -0.295), (0.28, -0.63, -0.26), (0.32, -0.40, -0.20)), 0.014)
    o, B = pool(c, f, 0.08, 0.42, 1.30, 14, 4, 0.105); pad(c, o + Vector((0.16, 0.24, 0.07)), Z, 0.21, B, turn=1); lotus(c, o + Vector((-0.10, 0.20, 0.075)), Z, 0.25, B)
    for s in (1, -1): fall(c, f, s, 0.10, 0.62, 1.72, 0.20, seed=s)
    for s in (1, -1): reeds(c, f, 0.66, 0.24 * s, 4, 0.46, 3 + s)
    pad(c, H(0.03, 0.08, 0.315), (0.05, -0.05, 1), 0.25, HD, turn=-math.pi / 2); spots(c, f, ((0.80, 0.95), (0.56, 1.30), (-0.34, 1.25), (-0.50, 0.75)), 0.085)


def boulders(c, f, rows, seed=0.0):
    """River stones that have settled on it: rows = [(y, angle, size)]."""
    for k, (y, a, r) in enumerate(rows):
        for s in (1, -1): p, n = f((0, y, 1.32), (math.sin(a) * s, 0, math.cos(a))); w = f.w(p); B = lambda q, w=w: w; put(c.add(gem(r, 'boulder', 2, (1.1, 1.25, 0.62)), 'stone' if k % 2 else 'stone2', B), p + n * r * 0.12, n, roll=k * 1.3 * s); ball_at(c, p + n * r * 0.42 + Z * r * 0.16, r * 0.66, 'moss', B, (1.1, 1.2, 0.45), 'moss', seg=12, rings=7, d=n + Z * 0.6)


def torrentusk(c):
    colors(c, **RI, skin='#365aa8', spot='#5076c4')
    f = grazer(c, big=1.18, leg=1.16, taild=1.1, h=1.12, HC=(0, -1.20, 1.46), head=snout(0.340, 0.295, 0.55, -0.16, 1.08), jaw=([(0, -0.06, -0.25), (0, -0.44, -0.36), (0, -0.67, -0.35)], [0.18, 0.265, 0.235], 0.46), fat=1.05, tris=7000); H = f.H; eye_pair(c, 0.224, -1.46, 1.665, 0.088, 0.56, '#5fe0e8', big=0.82, brow='spot')
    hippo_face(c, f, 0.295, 0.55, -0.16, 1.08, tusk=0.44, tr=0.068); nails(c, f); river_tail(c, f, 0.125); smile(c, f, ((0, -0.84, -0.305), (0.16, -0.82, -0.305), (0.29, -0.66, -0.27), (0.33, -0.42, -0.21)), 0.014)
    o, B = pool(c, f, 0.06, 0.48, 1.34, 15, 6, 0.120); lotus(c, o + Vector((-0.14, 0.26, 0.08)), Z, 0.28, B); lotus(c, o + Vector((0.18, 0.02, 0.08)), Z, 0.20, B); pad(c, o + Vector((0.16, 0.34, 0.075)), Z, 0.22, B, turn=1)
    for s in (1, -1): fall(c, f, s, 0.22, 0.62, 1.80, 0.20, seed=s); fall(c, f, s, -0.30, 0.66, 1.66, 0.14, seed=s + 3); reeds(c, f, 0.76, 0.26 * s, 5, 0.52, 3 + s)
    boulders(c, f, ((0.72, 1.25, 0.20), (-0.62, 0.95, 0.19), (-0.02, 1.85, 0.0001))[:2])
    for x, y, r in ((0.0, 0.10, 0.17), (0.19, 0.16, 0.12), (-0.19, 0.16, 0.12)): put(c.add(gem(r, 'boulder', 2, (1.1, 1.1, 0.75)), 'stone2' if x else 'stone', HD), H(x, y, 0.315 - abs(x) * 0.25), Z, roll=x * 5)
    ball_at(c, H(0, 0.10, 0.43), 0.13, 'moss', HD, (1.15, 1.15, 0.45), 'moss'); spots(c, f, ((0.92, 0.9), (-0.50, 1.35)), 0.09)


def cataramus(c):
    colors(c, **{**RI, 'water': '#25a6e6'}, skin='#27407e', spot='#3f62ac')
    f = grazer(c, big=1.26, leg=1.24, taild=1.2, h=1.14, HC=(0, -1.22, 1.48), head=snout(0.340, 0.305, 0.57, -0.16, 1.10), jaw=([(0, -0.06, -0.25), (0, -0.46, -0.37), (0, -0.70, -0.36)], [0.18, 0.275, 0.245], 0.46), fat=1.06, tris=7000); H = f.H; eye_pair(c, 0.226, -1.49, 1.695, 0.086, 0.58, '#8ff4f0', big=0.84, brow='spot')
    hippo_face(c, f, 0.305, 0.57, -0.16, 1.10, tusk=0.60, tr=0.082); nails(c, f); river_tail(c, f, 0.145); smile(c, f, ((0, -0.87, -0.315), (0.16, -0.85, -0.315), (0.30, -0.69, -0.28), (0.34, -0.44, -0.22)), 0.014)
    for s in (1, -1): q = H(0.305 * 0.92 * s, -0.67, -0.16 - 0.305 * 0.62 * 1.10 + 0.10); put(c.add(torus(0.080, 0.020, 'band', seg=18, ring=6), 'gold', JW), q, Z)
    # the spring rises on its shoulders, fills a basin and goes over the edge on both sides
    o, B = pool(c, f, 0.14, 0.52, 1.30, 16, 8, 0.135); p, n = f((0, -0.52, 1.4), (0, 0, 1)); w = f.w(p); B2 = lambda q, w=w: w
    for k, (x, y, r, z) in enumerate(((0.0, -0.52, 0.27, 0.06), (0.25, -0.44, 0.20, 0.0), (-0.25, -0.44, 0.20, 0.0), (0.10, -0.60, 0.20, 0.24), (-0.12, -0.56, 0.18, 0.22), (0.0, -0.50, 0.17, 0.40))): put(c.add(gem(r, 'rock', 2, (1.1, 1.0, 0.85)), ('stone', 'stone2')[k % 2], B2), (x, y, p.z + z), Z, roll=k)
    for j in range(5): x = (j - 2) * 0.062; c.add(sweep([(x * 0.7, -0.48, p.z + 0.55), (x, -0.36, p.z + 0.52), (x * 1.2, -0.26, p.z + 0.34), (x * 1.3, -0.20, p.z + 0.05)], [0.045, 0.052, 0.050, 0.050], ring=8, samples=4, name='spring'), ('water', 'water2')[j % 2], B2); ball_at(c, (x * 1.5, -0.18, p.z + 0.07), 0.070, 'foam', B2, name='foam', seg=10, rings=7)
    ball_at(c, (0.14, -0.58, p.z + 0.44), 0.12, 'moss', B2, (1.2, 1.1, 0.5), 'moss'); ball_at(c, (-0.24, -0.46, p.z + 0.17), 0.14, 'moss', B2, (1.1, 1.1, 0.5), 'moss')
    lotus(c, o + Vector((-0.20, 0.36, 0.09)), Z, 0.30, B); lotus(c, o + Vector((0.22, 0.20, 0.09)), Z, 0.24, B); pad(c, o + Vector((0.18, 0.48, 0.085)), Z, 0.22, B, turn=1)
    for s in (1, -1): fall(c, f, s, 0.36, 0.60, 1.86, 0.19, seed=s); fall(c, f, s, -0.06, 0.60, 1.80, 0.19, seed=s + 3); reeds(c, f, 0.88, 0.26 * s, 5, 0.52, 3 + s)
    boulders(c, f, ((0.84, 1.20, 0.22), (-0.66, 1.15, 0.24)))
    # the queen of all water lilies on its head
    pad(c, H(0, 0.06, 0.325), (0, -0.08, 1), 0.33, HD, turn=math.pi / 2); lotus(c, H(0, 0.06, 0.365), (0, -0.10, 1), 0.36, HD)


# ================================================================================================ the leaf pangolin
PA = dict(cream='#f3e3b8', dark='#33301f', mouth='#a8485a', tongue='#f08a98', claw='#f6ecd0', cheek='#f0a48a', vein='#dcf0a8', bud='#c86ad0', bud2='#9a48c0', bud3='#e8a0ea', gold='#e8c24a')


def bracts(c, f, rows, cols, size, tipc=None, seed=0.0, lift=0.20, flat=0.55, bind=None, wide=0.56):
    """Scales that are leaves, in rings from the tail to the head, each ring over the one behind: rows = [(o, towards the head, count, arc, scale)]."""
    i = 0
    for q, (o, ax, n, arc, k_) in enumerate(rows):
        ax = Vector(ax).normalized(); o = Vector(o); up = (Z - ax * Z.dot(ax)).normalized(); sd = ax.cross(up)
        for k in range(n):
            a = ((k + (0.5 if q % 2 else 0.0)) / max(1, n - 1) - 0.5) * 2 * arc
            if a > arc * 1.01: continue
            d = up * math.cos(a) + sd * math.sin(a); p, nn = f(o, d); w = f.w(p); b_ = bind or (lambda z_, w=w: w); L = size * k_ * (0.94 + 0.14 * rnd(i, seed)); t = (-ax + nn * lift).normalized(); col = cols[(q + (i % 2 if len(cols) > 2 else 0)) % len(cols)]
            petal(c, p - nn * 0.010 + ax * L * 0.18, t, nn, L, L * wide, col, b_, -0.34, 0.16, tip=1.0, thick=0.020, A=4, M=4, peak=0.50)
            if tipc: petal(c, p - nn * 0.022 + ax * L * 0.14, t, nn, L * 1.05, L * wide * 1.04, tipc, b_, -0.34, 0.16, tip=1.0, thick=0.014, A=4, M=4, peak=0.50)
            i += 1


def thistle(c, at, d, R, bind, n=60, cup=True, cols=('bud', 'bud2', 'bud3'), leafc=('leaf', 'leaf2'), L=1.0, seed=0.0, spread=0.9):
    """The flower of an artichoke: a green cup of scales and a brush of purple threads."""
    at = Vector(at); N, u, v = frame(d, up=Y)
    for k in range(n): q = math.sqrt((k + 0.5) / n); a = k * 2.39996 + seed; e = u * math.cos(a) + v * math.sin(a); s = at + e * R * 0.62 * q + N * R * 0.35; t = (N + e * spread * q ** 1.5).normalized(); l = R * L * (1.15 - 0.30 * q + 0.18 * rnd(k, seed)); c.add(sweep([s, s + t * l * 0.6, s + t * l + e * l * 0.10 * q], [R * 0.060, R * 0.052, 0.004], ring=5, samples=2, name='thread'), cols[k % len(cols)], bind)
    if cup:
        ball_at(c, at + N * R * 0.12, R * 0.66, leafc[0], bind, (1, 1, 0.85), 'cup', seg=14, rings=9, d=N)
        for r in range(3):
            for k in range(8): a = (k + 0.5 * (r % 2)) / 8 * TAU; e = u * math.cos(a) + v * math.sin(a); o = (0.35, 0.55, 0.85)[r]; petal(c, at + e * R * (0.60 - 0.10 * (r == 2)) + N * R * (0.20 - 0.22 * r), N * math.cos(o * 0.8) + e * math.sin(o * 0.8), e, R * 0.66, R * 0.30, leafc[r % 2], bind, -0.3, -0.1, tip=1.0, A=4, M=4, peak=0.45)


def pango(c, baby=False, big=1.0, h=1.0, arm=1.0, leg=1.0, tail=1.0, face=0.70, tris=6400):
    """Small head, long nose, a tail as heavy as the rest, hands like two shovels."""
    tuck(c); b = big
    if baby:
        HC = Vector((0, -0.12, 1.36)); H = lambda x, y, z: HC + Vector((x, y, z)) * h; k = 0.62; r0 = 0.355
        P = [tube([(0, 0.06, 0.38), (0, 0.10, 0.58), (0, 0.05, 0.84), (0, 0.00, 1.04), (0, -0.04, 1.20)], [0.27, 0.36, 0.30, 0.225, 0.21], ring=22), tube([(0, 0.12, 0.60), (0, 0.42, 0.52), (0, 0.72, 0.40), (0, 1.02, 0.34), (0, 1.34, 0.42)], [0.30, 0.235, 0.165, 0.115, 0.050], ring=18)]
        P += two(lambda s: [tube([(0.18 * s, 0.10, 0.50), (0.28 * s, -0.02, 0.34), (0.29 * s, 0.08, 0.14)], [0.185, 0.130, 0.105]), bean((0.29 * s, 0.00, 0.075), 0.112, (1.05, 1.45, 0.72)), tube([(0.17 * s, -0.03, 0.98), (0.33 * s, -0.19, 0.81), (0.27 * s, -0.37, 0.78)], [0.100, 0.080, 0.080]), bean((0.265 * s, -0.41, 0.78), 0.092)])
        bel = ([((0, 1.3, 0.42), -Z), ((0, 0.4, 0.5), -Z), ((0, 0.06, 0.55), (0, -1, -0.6)), ((0, 0.08, 0.68), (0, -1, 0)), ((0, 0.00, 1.04), (0, -1, 0)), ((0, -0.10, 1.22), (0, -1, -0.8)), (H(0, -0.1, -0.05), (0, -0.9, -0.55)), (H(0, -face - 0.1, -0.1), (0, -0.2, -1))], (0.7, 0.8, 1.0, 1.1, 1.05, 1.1, 1.45, 2.2), 0.30); R = radii(0.62, Head=0.36, Body2=0.22, Body3=0.15)
        grip = lambda p: smooth((p.z - 1.12 - 0.15 * p.y) / 0.12)
    else:
        HC = Vector((0, -0.92, 2.14)); H = lambda x, y, z: HC + Vector((x, y, z)) * h; k = 1.0; r0 = 0.285
        P = [tube([(0, 0.56, 1.30), (0, 0.20, 1.34), (0, -0.16, 1.44), (0, -0.50, 1.66), (0, -0.74, 1.90), H(0, 0.06, -0.03)], [0.44 * b, 0.53 * b, 0.52 * b, 0.43 * b, 0.29 * b, 0.235], ring=24), tube([(0, 0.20, 1.34), (0, 0.66, 1.34), (0, 1.22, 1.18), (0, 1.82, 1.04), (0, 2.46, 1.06)], [0.48 * b, 0.42 * tail, 0.31 * tail, 0.20 * tail, 0.075 * tail], ring=20)]
        P += two(lambda s: [tube([(0.28 * s, 0.22, 1.32), (0.44 * s, 0.00, 1.06), (0.50 * s, -0.14, 0.82)], [0.34 * leg, 0.29 * leg, 0.19 * leg]), tube([(0.50 * s, -0.14, 0.82), (0.50 * s, 0.16, 0.56), (0.50 * s, 0.24, 0.30), (0.50 * s, 0.12, 0.12)], [0.19 * leg, 0.150 * leg, 0.140 * leg, 0.150 * leg]), bean((0.50 * s, -0.02, 0.10), 0.165 * leg, (1.10, 1.45, 0.66)),
                            tube([(0.28 * s, -0.54, 1.62), (0.45 * s, -0.77, 1.22), (0.39 * s, -1.06, 1.13)], [0.185 * arm, 0.140 * arm, 0.125 * arm]), bean((0.385 * s, -1.11, 1.12), 0.150 * arm)])
        bel = ([((0, 2.4, 1.06), -Z), ((0, 0.9, 1.26), -Z), ((0, 0.2, 1.34), -Z), ((0, -0.20, 1.44), (0, -0.5, -1)), ((0, -0.56, 1.70), (0, -1, -0.7)), ((0, -0.80, 1.96), (0, -1, -0.7)), (H(0, -0.05, 0.0), (0, -0.8, -0.8)), (H(0, -face, -0.1), (0, -0.2, -1))], (0.7, 0.85, 0.95, 0.95, 1.0, 1.1, 1.5, 2.3), 0.40 * b); R = {**radii(1.0), 'Body2': 0.40, 'Body3': 0.28, 'Body4': 0.17, 'UpperArm': 0.16, 'LowerArm': 0.14}
        grip = lambda p: smooth(((-p.y - 0.72) * 0.75 + (p.z - 1.94) * 0.66) / 0.16)
    q = r0 / 0.33; P += [bean(H(0, 0, 0.02), r0 * h, (0.98, 1.06, 0.94)), tube([H(0, -0.06, -0.01), H(0, -face * 0.45, -0.07), H(0, -face * 0.82, -0.13), H(0, -face, -0.145)], [r0 * 0.84 * h, r0 * 0.56 * h, r0 * 0.34 * h, r0 * 0.26 * h], flat=0.90, up=Z)]
    f = finish(c, P, R, grip, bel, H, h, ([(0, -0.10, -0.155 * q), (0, -face * 0.5, -0.215 * q), (0, -face + 0.07, -0.235 * q)], [r0 * 0.42, r0 * 0.30, r0 * 0.18], 0.45), tris=tris, voxel=0.032 if baby else 0.046); f.baby = baby; f.k = k
    ball_at(c, H(0, -face - r0 * 0.20, -0.115), r0 * 0.21 * h, 'dark', HD, (1.15, 0.8, 0.8), 'nose', seg=14, rings=9); return f


def digging(c, f, L, r, color='claw'):
    k = f.k
    for s in (1, -1):
        o = Vector((0.265 * s, -0.45, 0.77)) if f.baby else Vector((0.385 * s, -1.20, 1.11))
        for i, l in ((-1, 0.80), (0, 1.0), (1, 0.80)): d = Vector((0.22 * i - 0.12 * s, -1, -0.12)).normalized(); at = o + X * i * r * 1.45; c.add(sweep([at - d * r, at + d * L * l * 0.5 + Z * L * 0.06, at + d * L * l - Z * L * 0.16], [r, r * 0.86, 0.006], flat=1.2, ring=9, samples=4, name='claw'), color, 'rigid:LowerArm.' + side_(s))
        x, y, z = ((0.29, -0.13, 0.07) if f.baby else (0.50, -0.22, 0.085))
        for i in (-1, 0, 1): claw(c, (x * s + 0.085 * k * i, y, z), (0.12 * i, -1, -0.05), 0.13 * k, 0.046 * k, color, 'rigid:Foot.' + side_(s))


BACKROWS = [((0, 2.34, 1.06), (0, -1, 0), 3, 1.2, 0.62), ((0, 2.10, 1.05), (0, -1, 0.02), 4, 1.5, 0.74), ((0, 1.84, 1.05), (0, -1, 0.1), 5, 1.6, 0.86), ((0, 1.58, 1.10), (0, -1, 0.2), 5, 1.65, 0.94), ((0, 1.30, 1.17), (0, -1, 0.22), 6, 1.65, 1.0), ((0, 1.02, 1.24), (0, -1, 0.22), 7, 1.65, 1.04), ((0, 0.74, 1.31), (0, -1, 0.1), 7, 1.65, 1.08), ((0, 0.46, 1.34), (0, -1, 0.05), 8, 1.60, 1.10),
            ((0, 0.18, 1.36), (0, -1, 0.15), 8, 1.55, 1.12), ((0, -0.08, 1.42), (0, -1, 0.35), 8, 1.50, 1.10), ((0, -0.32, 1.54), (0, -1, 0.65), 7, 1.50, 1.04), ((0, -0.52, 1.68), (0, -0.8, 0.85), 7, 1.45, 0.94), ((0, -0.68, 1.84), (0, -0.7, 0.9), 6, 1.40, 0.80)]


def headscales(c, f, size, cols, tipc=None, rows=3):
    H = f.H
    for q, (y, z, n, arc, k_) in enumerate(((0.16, 0.0, 5, 1.35, 0.95), (0.02, 0.0, 5, 1.20, 0.86), (-0.12, -0.02, 4, 0.95, 0.72), (-0.24, -0.04, 3, 0.55, 0.58))[:rows]): bracts(c, f, [(H(0, y, z), (0, -1, 0.25), n, arc, k_)], cols[q % len(cols):] + cols[:q % len(cols)], size, tipc, seed=q, lift=0.28, bind=HD)


def limbscales(c, f, size, cols, tipc=None):
    for s in (1, -1):
        for (o, d, B) in (((0.44, 0.04, 1.12), (1, 0.1, 0.35), 'rigid:UpperLeg.'), ((0.47, -0.06, 0.94), (1, -0.1, 0.1), 'rigid:UpperLeg.'), ((0.40, 0.20, 1.22), (1, 0.5, 0.5), 'rigid:UpperLeg.'), ((0.36, -0.64, 1.44), (1, -0.2, 0.4), 'rigid:UpperArm.'), ((0.42, -0.74, 1.28), (1, -0.1, 0.2), 'rigid:UpperArm.')):
            p, n = f((o[0] * s, o[1], o[2]), (d[0] * s, d[1], d[2])); L = size * (0.95 if 'Leg' in B else 0.72)
            for m, col in ((1.0, cols[0]), (1.06, tipc)):
                if col: petal(c, p + Z * L * 0.28 - n * (0.01 if m == 1 else 0.024), Vector((0, 0.30, -1)) + n * 0.25, n, L * m, L * 0.56 * m, col, B + side_(s), -0.34, -0.1, tip=1.0, thick=0.02, A=4, M=4, peak=0.5)


def pango_smile(c, f, face):
    q = f.h and (0.355 if f.baby else 0.285) / 0.33; smile(c, f, ((0, -face * 1.02, -0.20 * q), (0.05 * q, -face * 0.80, -0.19 * q), (0.11 * q, -face * 0.52, -0.155 * q), (0.19 * q, -face * 0.30, -0.10 * q)), 0.012 * q)


def panglet(c):
    colors(c, **PA, skin='#c9bb7c', leaf='#8fcc54', leaf2='#b2de72')
    f = pango(c, True, face=0.54); H = f.H; eye_pair(c, 0.235, -0.365, 1.44, 0.116, 0.52, '#5a3a1e', big=0.82); digging(c, f, 0.14, 0.036); cheeks(c, f, 0.22, -0.16, -0.10, 0.060); pango_smile(c, f, 0.54)
    bracts(c, f, [((0, 1.22, 0.40), (0, -1, -0.1), 3, 1.2, 0.60), ((0, 1.02, 0.36), (0, -1, 0.05), 4, 1.5, 0.78), ((0, 0.80, 0.38), (0, -1, 0.2), 5, 1.6, 0.92), ((0, 0.58, 0.46), (0, -1, 0.3), 5, 1.6, 1.0), ((0, 0.36, 0.56), (0, -1, 0.5), 6, 1.6, 1.08), ((0, 0.18, 0.66), (0, -0.5, 1), 6, 1.5, 1.10), ((0, 0.10, 0.84), (0, -0.2, 1), 6, 1.45, 1.05), ((0, 0.03, 1.02), (0, -0.2, 1), 5, 1.35, 0.9)], ('leaf', 'leaf2'), 0.34, seed=1)
    headscales(c, f, 0.27, ('leaf2', 'leaf'), rows=4)
    # one curl of a shoot that is not sure yet where up is
    o = H(0, 0.02, 0.34); c.add(sweep([o - Z * 0.06, o + Vector((0, 0.01, 0.14)), o + Vector((0.07, 0.0, 0.25)), o + Vector((0.15, 0, 0.20)), o + Vector((0.11, 0, 0.13))], [0.036, 0.030, 0.024, 0.018, 0.006], ring=8, samples=5, name='shoot'), 'leaf', HD)
    for s in (1, -1): big_leaf(c, o + Z * 0.08, (0.8 * s, -0.1, 0.7), (0, -0.5, 1), 0.20, 0.065, 'leaf2', 'vein', HD, veins=0)


def pangleaf(c):
    colors(c, **PA, skin='#b5a866', leaf='#6fb848', leaf2='#93cf60')
    f = pango(c, big=0.92, h=1.18, arm=0.94, leg=0.94, tail=0.92, face=0.66); H = f.H; eye_pair(c, 0.208, -1.215, 2.215, 0.100, 0.56, '#6a4420', big=0.82, brow='leaf'); digging(c, f, 0.26, 0.050); cheeks(c, f, 0.19, -0.18, -0.08, 0.056); pango_smile(c, f, 0.66)
    bracts(c, f, BACKROWS, ('leaf', 'leaf2'), 0.46, seed=2); headscales(c, f, 0.34, ('leaf2', 'leaf'), rows=4); limbscales(c, f, 0.38, ('leaf2',))
    for k in range(5): a = k / 5 * TAU; petal(c, (math.cos(a) * 0.05, 2.44 + 0.02, 1.07 + math.sin(a) * 0.05), (math.cos(a) * 0.35, 1, 0.25 + math.sin(a) * 0.35), (math.cos(a), 0, math.sin(a)), 0.30, 0.10, ('leaf2', 'bud3')[k % 2], 'rigid:Body4', -0.5, 0.2, tip=1, A=4, M=4)
    ball_at(c, (0, 2.52, 1.09), 0.10, 'bud', 'rigid:Body4', (0.85, 0.85, 1.25), 'bud'); ball_at(c, (0, 2.60, 1.13), 0.055, 'bud3', 'rigid:Body4', name='bud')


def artigolin(c):
    colors(c, **PA, skin='#a39a6c', leaf='#4f9a4c', leaf2='#74b45c', edge='#a868c8')
    f = pango(c, big=1.02, h=1.16, arm=1.10, leg=1.04, tail=1.06, face=0.68); H = f.H; eye_pair(c, 0.204, -1.215, 2.205, 0.088, 0.58, '#b8741e', big=0.82, brow='leaf'); digging(c, f, 0.36, 0.060); pango_smile(c, f, 0.68)
    bracts(c, f, BACKROWS, ('leaf', 'leaf2'), 0.50, 'edge', seed=3, lift=0.22); headscales(c, f, 0.36, ('leaf2', 'leaf'), 'edge', rows=4); limbscales(c, f, 0.46, ('leaf2',), 'edge')
    thistle(c, (0, 2.50, 1.10), (0, 1, 0.42), 0.20, 'rigid:Body4', 34, seed=1)


def thistlord(c):
    colors(c, **PA, skin='#8f8a78', leaf='#35784a', leaf2='#56975a', edge='#b45ad0')
    f = pango(c, big=1.12, h=1.14, arm=1.30, leg=1.14, tail=1.18, face=0.70, tris=7000); H = f.H; eye_pair(c, 0.204, -1.218, 2.204, 0.084, 0.60, '#e0a02a', big=0.84, brow='leaf'); digging(c, f, 0.46, 0.072, 'claw'); pango_smile(c, f, 0.70)
    bracts(c, f, BACKROWS, ('leaf', 'leaf2'), 0.55, 'edge', seed=4, lift=0.25); headscales(c, f, 0.38, ('leaf2', 'leaf'), 'edge', rows=4); limbscales(c, f, 0.54, ('leaf2',), 'edge')
    thistle(c, (0, 2.50, 1.10), (0, 1, 0.55), 0.29, 'rigid:Body4', 64, seed=1)
    for s in (1, -1): p, n = f((0.20 * s, -0.46, 1.66), (1.0 * s, -0.1, 0.9)); w = f.w(p); thistle(c, p - n * 0.02, n + Z * 0.5, 0.18, (lambda q, w=w: w), 34, seed=s)


def cynarch(c):
    colors(c, **{**PA, 'claw': '#ffe6a0'}, skin='#6f6c80', leaf='#1f5a4a', leaf2='#3a7d5c', edge='#d070e8', vein2='#d070e8')
    f = pango(c, big=1.20, h=1.16, arm=1.44, leg=1.22, tail=1.28, face=0.72, tris=7000); H = f.H; eye_pair(c, 0.206, -1.225, 2.205, 0.080, 0.62, '#ffc84a', big=0.84, brow='leaf2'); digging(c, f, 0.56, 0.082); pango_smile(c, f, 0.72)
    bracts(c, f, BACKROWS, ('leaf', 'leaf2'), 0.60, 'edge', seed=5, lift=0.28); headscales(c, f, 0.36, ('leaf2', 'leaf'), 'edge', rows=4); limbscales(c, f, 0.60, ('leaf2',), 'edge')
    thistle(c, (0, 2.50, 1.12), (0, 1, 0.62), 0.38, 'rigid:Body4', 90, seed=1)
    for s in (1, -1): p, n = f((0.22 * s, -0.48, 1.66), (1.0 * s, -0.1, 0.8)); w = f.w(p); thistle(c, p - n * 0.02, n + Z * 0.5, 0.235, (lambda q, w=w: w), 46, seed=s)
    # a collar of great bracts, and the flower itself for a crown
    for r, (m, L, o) in enumerate(((11, 0.56, 1.20), (10, 0.46, 0.86))):
        N = Vector((0, -0.62, 0.78)).normalized(); _, u, v = frame(N, up=Z)
        for k in range(m):
            a = ((k + 0.5 * r) / m - 0.5) * 2 * 2.35
            if abs(a) > 2.3: continue
            e = v * math.cos(a) + u * math.sin(a); p = Vector((0, -0.74, 1.90)) + e * 0.27; d = e * math.sin(o) + N * math.cos(o); g = N * math.sin(o) - e * math.cos(o)
            petal(c, p, d, g, L, L * 0.36, ('leaf2', 'leaf')[r], 'rigid:Neck', 0.35, 0.10, tip=1.0, A=5, M=5, peak=0.5); petal(c, p - g * 0.012, d, g, L * 1.07, L * 0.385, 'edge', 'rigid:Neck', 0.35, 0.10, tip=1.0, thick=0.012, A=5, M=5, peak=0.5)
    thistle(c, H(0, 0.05, 0.25), (0, 0.10, 1), 0.25, HD, 80, seed=3, L=1.15, spread=0.8)


DN = {'calf': 'mon-big-calf', 'joey': 'mon-big-joey', 'pup': 'mon-big-pup', 'roo': 'mon-big-roo', 'pango': 'mon-big-pango', 'quad': 'mon-big-quaddino'}
DESIGNS = {
    'panglet': ('pup', panglet), 'pangleaf': ('pango', pangleaf), 'artigolin': ('pango', artigolin), 'thistlord': ('pango', thistlord), 'cynarch': ('pango', cynarch),
    'coalf': ('calf', coalf), 'kilnox': ('quad', kilnox), 'forgehorn': ('quad', forgehorn), 'anvilhorn': ('quad', anvilhorn), 'hearthrone': ('quad', hearthrone),
    'hippuddle': ('calf', hippuddle), 'pondamus': ('quad', pondamus), 'rivermaw': ('quad', rivermaw), 'torrentusk': ('quad', torrentusk), 'cataramus': ('quad', cataramus),
    'jerbolt': ('joey', jerbolt), 'wattaby': ('roo', wattaby), 'voltaroo': ('roo', voltaroo), 'boomeroo': ('roo', boomeroo), 'marsupiter': ('roo', marsupiter),
}
if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, DN[source] + '.glb')); fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
