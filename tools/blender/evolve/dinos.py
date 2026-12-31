"""The four families of Yesterdale (dex 292-311). First stages sit in what is left of their egg (the pack's round hen);
all others are modelled whole on the skeletons of dinorig.py, with the tools of dinobody.py. Usage as designs.py:
python dinos.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from library import *
from dinobody import *
from jungle import big_leaf

HD, JW = 'rigid:Head', 'rigid:Jaw'
W4 = lambda *k: lambda t: _v(k, t)


def _v(k, t):
    x = t * (len(k) - 1); i = min(len(k) - 2, int(x)); return k[i] + (k[i + 1] - k[i]) * smooth(x - i)


def claw(c, at, d, L, r, color, bind, down=0.35):
    at, d = Vector(at), Vector(d).normalized(); c.add(sweep([at - d * r, at + d * L * 0.45 + Z * 0.02, at + d * L - Z * L * down], [r, r * 0.92, 0.004], ring=8, samples=3, name='claw'), color, bind, anchor=at)


def tooth(c, at, d, L, r, bind, color='tooth', flat=0.7):
    at, d = Vector(at), Vector(d).normalized(); c.add(sweep([at - d * r * 0.8, at + d * L * 0.5, at + d * L], [r, r * 0.72, 0.004], flat=flat, ring=7, samples=2, name='tooth'), color, bind)


def round_eyes(c, x, y, z, r, look, iris, bind, up=0.05, lid='skin', big=0.92, slit=False, wide=0.0, fine=1):
    """Eyeballs with iris and pupil lying clean on top of each other, and a lid of skin over them; `wide` opens it further."""
    colors(c, eyewhite='#fbf7ea', pupil='#1b1a22', iris=iris, glint='#ffffff'); S = 6 * fine
    for s in (1, -1):
        d = Vector((look * s, -1, up)).normalized(); o = Vector((x * s, y, z)) - d * r * 0.55
        put(c.add(orb(r, 'eye', seg=16 + S, rings=10 + S // 2), 'eyewhite', bind), o, d); put(c.add(orb(r * big, 'iris', seg=16 + S, rings=6, scale=(1, 1, 0.26)), 'iris', bind), o + d * r * 0.86, d)
        put(c.add(orb(r * big * 0.62, 'pupil', seg=14 + S, rings=6, scale=(0.55 if slit else 1, 1, 0.16)), 'pupil', bind), o + d * r * 1.045, d); put(c.add(orb(r * 0.18, 'glint', seg=10, rings=5, scale=(1, 1, 0.4)), 'glint', bind), o + d * r * 1.12 + Vector((0.20 * r, 0, 0.27 * r)), d)
        if lid: put(c.add(shell(r * 1.10, 0.34, 0.10, 'lid', seg=16 + S, rings=8, subsurf=0), lid, bind), o + (Z * 0.80 - d * (0.35 + wide)).normalized() * r * 0.36, Z * 0.86 - d * (0.30 + wide))


def eye_pair(c, x, y, z, r, look, iris, up=0.05, lid='skin', big=0.92, brow=None, slit=False, wide=0.22):
    """Big round eyes with a lid of skin, as all of this valley has them."""
    round_eyes(c, x, y, z, r, look, iris, HD, up, lid, big, slit, wide)
    if brow:
        for s in (1, -1): d = Vector((look * s, -1, up)).normalized(); o = Vector((x * s, y, z)) - d * r * 0.55; u = Vector((s * -d.y, s * d.x * 1.0, 0)).normalized(); c.add(sweep([o + Z * r * 1.05 - u * r * 1.0 + d * r * 0.62, o + Z * r * 1.32 + d * r * 0.55 + u * r * 0.1, o + Z * r * 0.92 + u * r * 1.12 + d * r * 0.10], [r * 0.20, r * 0.36, r * 0.14], ring=9, samples=4, name='brow'), brow, HD)


def spots_on(c, f, rows, color, bind, thin=0.30):
    """Flat scales lying on the skin: rows = [(o, d, r)]."""
    for o, d, r in rows:
        p, n = f(o, d); ball_at(c, p, r, color, bind, (1, 1.15, thin), 'scale', seg=11, rings=6, d=n)


# ================================================================================================ the tyrant: small arms, amber
JR = dict(Body=0.56, Abdomen=0.56, Torso=0.48, Neck=0.36, Head=0.34, Body2=0.34, Body3=0.22, Body4=0.14, UpperLeg=0.30, LowerLeg=0.17, Foot=0.15, UpperArm=0.10, LowerArm=0.08)
AMB = dict(amber='#f59a1c', amber2='#ffc040', amber3='#d96f0e', mouth='#a03240', tongue='#e8707c', tooth='#fff8e6', dark='#3a2420', claw='#f3e6c8', fernc='#7a4a10')


def amber(c, at, d, size, n, bind, anchor=None, seed=0.0, spread=0.55, cols=('amber', 'amber2', 'amber3')):
    """Lumps of amber as they came out of the tree: pointed drops with cut faces."""
    N, u, v = frame(d, up=Y); at = Vector(at)
    for k in range(n):
        a = k * 2.4 + seed; q = 0 if k == 0 else spread * (0.55 + 0.45 * rnd(k, seed)); e = (N + (u * math.cos(a) + v * math.sin(a)) * q).normalized(); L = size * (1 if k == 0 else 0.46 + 0.30 * rnd(k, seed + 4))
        put(c.add(crystal(L, L * 0.30, 6, 0.42, 0.72, 'amber', 0.15), cols[k % len(cols)], bind, anchor=anchor if anchor is not None else at), at - e * L * 0.10 + (u * math.cos(a) + v * math.sin(a)) * q * size * 0.30, e, roll=a)


def under(path, width, xmax=0.34, soft=0.25):
    """The pale side: path = [(middle of the body, which way its belly looks)], width = how far round it goes (radians, one for each point)."""
    A = [(Vector(p), Vector(d).normalized()) for p, d in path]
    def f(p, n):
        p = Vector(p); best = None
        for i in range(len(A) - 1):
            a, b = A[i][0], A[i + 1][0]; t = max(0.0, min(1.0, (p - a).dot(b - a) / (b - a).length_squared)); q = p - a.lerp(b, t); L = q.length_squared
            if best is None or L < best[0]: best = (L, i, t, q, (b - a).normalized())
        _, i, t, q, ax = best; D = A[i][1].lerp(A[i + 1][1], t); q = q - ax * q.dot(ax); D = D - ax * D.dot(ax); ang = q.angle(D, 0.0) if q.length > 1e-4 and D.length > 1e-4 else 0.0
        return min(soft * (lerp(width[i], width[i + 1], t) - ang), xmax - abs(p.x))
    return f


def with_head(w, grip):
    """Bone weights w, but everything grip(p) (0..1) says goes with the head alone."""
    def f(p):
        k = grip(Vector(p))
        if k <= 0: return w(p)
        if k >= 1: return {'Head': 1.0}
        d = {a: b * (1 - k) for a, b in w(p).items()}; t = sum(d.values()) / (1 - k); d['Head'] = d.get('Head', 0) + k * t; return d
    return f


def tuck(c):
    """The beads of the skeleton go inside the body."""
    for i in range(len(c.v)):
        b = max(c.w[i], key=c.w[i].get); o = c.bone('Body') if b == 'Root' else (c.bone(b) + c.tip(b)) / 2; c.v[i] = o + (c.v[i] - (c.bone(b) + c.tip(b)) / 2) * 0.12
    c.rebind([i for i in range(len(c.v)) if 'Root' in c.w[i]], 'Body'); c.refresh()


def tyrant(c, big=1.0, head=1.0, leg=1.0, taild=1.0, snout=0.88, belly='cream', jawtall=1.0, arms=1.0, muzzle_top=0.0, tris=6400, teeth='tooth', tl=1.0):
    """Body, head with a jaw of its own, legs and the famous arms. Returns the skin for putting things on."""
    tuck(c); b, h = big, head; HC = Vector((0, -1.02, 2.40))
    H = lambda x, y, z: HC + Vector((x, y, z)) * h
    P = [tube([(0, 2.36, 1.72), (0, 1.72, 1.58), (0, 1.14, 1.56), (0, 0.60, 1.60), (0, 0.20, 1.60), (0, -0.24, 1.62), (0, -0.62, 1.80), (0, -0.88, 2.10), H(0, 0.04, -0.02)], [0.035, 0.12 * taild, 0.215 * taild, 0.35 * b, 0.47 * b, 0.50 * b, 0.43 * b, 0.335 * b, 0.32 * h], ring=22),
         bean((0, -0.30, 1.52), 0.46 * b, (1.0, 1.15, 0.92)), bean((0, 0.30, 1.62), 0.44 * b, (1.08, 1.1, 1)),
         bean(H(0, 0.02, 0.06), 0.40 * h, (1.0, 1.0, 0.90)),
         tube([H(0, 0.0, 0.03), H(0, -0.42, 0.02), H(0, -snout, 0.0 + muzzle_top)], [0.35 * h, 0.285 * h, 0.225 * h], flat=0.74, up=Z)]
    P += two(lambda s: [bean(H(0.215 * s, -0.10, -0.03), 0.24 * h, (0.9, 1.15, 0.95)), bean(H(0.105 * s, -snout + 0.03, 0.075 + muzzle_top), 0.095 * h, (1, 1.2, 0.8))])                # cheeks, nostrils' hills
    P += two(lambda s: [tube([(0.26 * s, 0.24, 1.60), (0.40 * s, 0.10, 1.34), (0.50 * s, -0.17, 0.98)], [0.34 * leg, 0.33 * leg, 0.185 * leg]), tube([(0.50 * s, -0.17, 0.98), (0.505 * s, 0.10, 0.72), (0.50 * s, 0.29, 0.44)], [0.19 * leg, 0.165 * leg, 0.115 * leg]),
                        tube([(0.50 * s, 0.30, 0.45), (0.50 * s, 0.15, 0.24), (0.50 * s, 0.0, 0.10)], [0.115 * leg, 0.11 * leg, 0.125 * leg]), bean((0.50 * s, 0.03, 0.09), 0.15 * leg, (1.25, 1.3, 0.62))]
             + [tube([(0.50 * s, 0.02, 0.10), (0.50 * s + 0.15 * (k - 1), -0.16, 0.10), (0.50 * s + 0.19 * (k - 1), -0.31 - (0.05 if k == 1 else 0), 0.075)], [0.10 * leg, 0.088 * leg, 0.070 * leg]) for k in range(3)])
    P += two(lambda s: [tube([(0.24 * s, -0.68, 1.74), (0.345 * s, -0.80, 1.62), (0.40 * s, -0.92, 1.44)], [0.13 * arms, 0.105 * arms, 0.075 * arms]), tube([(0.40 * s, -0.92, 1.44), (0.375 * s, -1.05, 1.42), (0.34 * s, -1.15, 1.46)], [0.075 * arms, 0.065 * arms, 0.062 * arms])])
    me = melt(P, 0.046, 5, tris); f = surface(me)
    grip = lambda p: smooth(((-p.y - 0.84) * 0.75 + (p.z - 2.22) * 0.66) / 0.20)
    w = with_head(near_bones(c, JR), grip)
    bel = under([((0, 2.3, 1.7), -Z), ((0, 1.1, 1.56), -Z), ((0, 0.45, 1.6), -Z), ((0, -0.2, 1.62), (0, -0.25, -1)), ((0, -0.62, 1.80), (0, -1, -0.8)), ((0, -0.9, 2.12), (0, -1, -0.5)), ((0, -1.05, 2.40), (0, -0.7, -1)), ((0, -1.9, 2.40), (0, 0, -1))], (0.5, 0.75, 0.80, 0.86, 0.80, 0.85, 0.9, 0.0), 0.33 * b + 0.03)
    dress(c, me, 'skin', [(belly, lambda p, n: min(bel(p, n), (p.z - 1.02) * 0.5))], w)
    # the lower jaw, with everything that belongs into a mouth
    y0, y1 = -0.02, -snout + 0.05; r0, r1 = 0.270 * h, 0.190 * h
    J = [tube([H(0, y0, -0.20), H(0, -0.40, -0.245 * jawtall), H(0, y1, -0.225)], [r0, 0.235 * h, r1], flat=0.44, up=Z, ring=18)]; jm = melt(J, 0.034, 3, 1300, 'jaw'); dress(c, jm, 'skin', [('mouth', lambda p, n: (n.z - 0.62) * 0.2), (belly, lambda p, n: (-n.z - 0.10) * 0.2)], lambda p: {'Jaw': 1.0}, 'jaw')
    c.add(sweep([H(0, -0.10, -0.125), H(0, -0.45, -0.130), H(0, y1 + 0.10, -0.115)], [0.12 * h, 0.115 * h, 0.05 * h], flat=0.38, up=Z, ring=12, samples=5, name='tongue'), 'tongue', JW)
    for s in (1, -1):
        for k in range(6):
            t = k / 5; y = lerp(-0.26, -snout + 0.045, t); x = lerp(0.262, 0.150, t ** 1.4); L = (0.085, 0.115, 0.092, 0.120, 0.100, 0.112)[k] * h * tl; tooth(c, H(x * s, y, -0.125 + muzzle_top * t), (0.10 * s, -0.10, -1), L, 0.040 * h, HD, teeth)
        for k in range(4): t = (k + 0.5) / 4; y = lerp(-0.30, -snout + 0.10, t); x = lerp(0.215, 0.120, t ** 1.3); tooth(c, H(x * s, y, -0.165), (0.05 * s, -0.05, 1), 0.075 * h, 0.032 * h, JW, teeth)
        p, n = f(H(0.12 * s, -snout + 0.05, 0.10 + muzzle_top), (0.62 * s, -0.75, 0.75)); ball_at(c, p - n * 0.012, 0.034 * h, 'dark', HD, (1, 1.5, 0.5), 'nostril', d=n)
        B = 'rigid:Foot.' + ('L' if s > 0 else 'R')
        for k in range(3): claw(c, (0.50 * s + 0.195 * (k - 1), -0.34 - (0.05 if k == 1 else 0), 0.085), (0.12 * (k - 1), -1, -0.05), 0.15, 0.052, 'claw', B)
        A = 'rigid:LowerArm.' + ('L' if s > 0 else 'R')
        for k in (-1, 1): claw(c, (0.34 * s + 0.030 * k, -1.17, 1.47), (0.25 * k - 0.1 * s, -1, 0.15), 0.10, 0.026, 'claw', A)
    f.H = H; f.w = w; return f


def back_row(c, f, n, y0, y1, size, bind_of=None, seed=0.0, k=3, x=0.0, spread=0.55, prof=None):
    """Amber along the spine, tallest over the shoulders."""
    for i in range(n):
        t = i / max(1, n - 1); y = lerp(y0, y1, t); p, nn = f((x, y, 1.5), (0, 0, 1) if x == 0 else (x * 1.6, 0, 1)); s = size * (prof(t) if prof else math.sin(math.pi * (0.18 + 0.74 * t)) ** 0.8); w = f.w(p); b = max(w, key=w.get); amber(c, p - nn * 0.02, nn * 0.9 + Vector((0, 0.42, 0)), s, k, 'rigid:' + b, seed=seed + i, spread=spread)


def stripes(c, f, ys, r, color, reach=1.05, o=(0, 0, 1.62), zz=None):
    for i, y in enumerate(ys):
        for s in (1, -1):
            pts = []
            for k in range(6):
                a = 0.10 + k / 5 * reach * (1 if i % 2 else 0.80); z = zz(y) if zz else o[2]; p, n = f((0, y + 0.05 * math.sin(k * 1.3), z), (math.sin(a) * s, 0.10, math.cos(a))); pts.append(p + n * 0.002)
            c.add(sweep(pts, [0.008, r * 0.8, r, r * 0.9, r * 0.6, 0.006], flat=0.45, up=(s, 0, 0.4), ring=7, samples=3, name='stripe'), color, f.w)


def egg(c, tall=-0.16, R=1.02, n=11, color='shell', inner='shell2', spots=None, seed=0.0, bind=PB):
    """The lower half of an eggshell with a broken rim; its baby still sits in it."""
    VV, FF, m, rows = [], [], n * 4, 7
    for wall in (0, 1):
        for j in range(rows + 1):
            for k in range(m):
                a = k / m * TAU; q = k * n / m; zz = 0.16 * (1 - 2 * abs((q % 1) - 0.5)) + 0.10 * (rnd(int(q), seed) - 0.5); t = j / rows; h = -0.50 + (t * (0.52 + tall * 0.5 + (zz if j == rows else zz * 0.35 * t))); r = R * math.sqrt(max(0.02, 1 - (h / 1.20 - 0.02) ** 2)) * (0.985 if wall else 1.03) * (0.55 + 0.45 * min(1, (t * 3.2 + 0.15)))
                VV.append(Vector((math.cos(a) * r, 0.02 + math.sin(a) * r, 0.52 + h * 1.02)))
    N = (rows + 1) * m
    for wall in (0, 1):
        for j in range(rows):
            for k in range(m): q = (wall * N + j * m + k, wall * N + j * m + (k + 1) % m, wall * N + (j + 1) * m + (k + 1) % m, wall * N + (j + 1) * m + k); FF.append(q if wall == 0 else tuple(reversed(q)))
    for k in range(m): a, b = rows * m + k, rows * m + (k + 1) % m; FF.append((a, b, N + b, N + a))
    FF.append(tuple(reversed(range(m)))); outer = mesh_obj('egg', VV, FF, sharp=50); f = surface(outer.data); c.add(outer, color, bind, anchor=(0, 0, 0.3)); on_ = lambda a, z: f((0, 0.02, z), (math.cos(a), math.sin(a), 0))
    if spots:
        for k in range(16): p, nn = on_(k * 2.4 + seed, 0.15 + 0.20 * rnd(k, seed + 2)); ball_at(c, p, 0.050 + 0.050 * rnd(k, seed + 5), spots, bind, (1, 1.2, 0.18), 'speckle', anchor=(0, 0, 0.3), seg=10, rings=5, d=nn)
    return on_


def egg_cap(c, at, up, R, color='shell', bind=TOP, seed=1.0, spots=None, n=9):
    """The other half, worn as a hat."""
    N, u, v = frame(up, up=Y); VV, FF, m, rows = [], [], n * 4, 5; at = Vector(at)
    for wall in (0, 1):
        for j in range(rows + 1):
            for k in range(m): a = k / m * TAU; q = k * n / m; zz = 0.24 * (1 - 2 * abs((q % 1) - 0.5)) + 0.12 * (rnd(int(q), seed) - 0.5); t = j / rows; e = lerp(0.02 - zz * 0.6 if j == 0 else 0.02, math.pi / 2 * 0.985, t); r = R * (1 if wall == 0 else 0.93); VV.append(at + (u * math.cos(a) + v * math.sin(a)) * r * math.cos(e) + N * r * 1.12 * math.sin(e))
    M = (rows + 1) * m
    for wall in (0, 1):
        for j in range(rows):
            for k in range(m): q = (wall * M + j * m + k, wall * M + j * m + (k + 1) % m, wall * M + (j + 1) * m + (k + 1) % m, wall * M + (j + 1) * m + k); FF.append(q if wall == 0 else tuple(reversed(q)))
        FF.append(tuple(wall * M + rows * m + k for k in range(m)) if wall == 0 else tuple(reversed([M + rows * m + k for k in range(m)])))
    for k in range(m): FF.append((k, M + k, M + (k + 1) % m, (k + 1) % m))
    c.add(mesh_obj('eggcap', VV, FF, sharp=50), color, bind, anchor=(0, 0, 1.4))
    if spots:
        for k in range(7): a = k * 2.4 + seed; e = 0.45 + 0.9 * rnd(k, seed + 3); d = (u * math.cos(a) + v * math.sin(a)) * math.cos(e) + N * math.sin(e); ball_at(c, at + (u * math.cos(a) + v * math.sin(a)) * R * math.cos(e) + N * R * 1.12 * math.sin(e), 0.05 + 0.05 * rnd(k, seed + 6), spots, bind, (1, 1.2, 0.2), 'speckle', anchor=(0, 0, 1.4), seg=10, rings=5, d=d)


def baby(c, iris, snout=0.15, big=0.92, cheek='cheek', smile=True):
    """The round one everybody starts as: eyes, a small snout, two hands over the rim of the shell."""
    chicken_ball(c, 'skin'); f = ball_skin(c); hide(c, c.island(lambda lo, hi, ce, ids: abs(abs(ce.x) - 0.505) < 0.12 and abs(ce.z - 0.765) < 0.12 and len(ids) < 700), (0, 0, 0.8)); round_eyes(c, 0.44, -0.66, 0.86, 0.255, 0.46, iris, BLOB, 0.04, big=big, wide=0.45, fine=2)
    ball_at(c, (0, -0.82, 0.60), snout * 1.45, 'skin', BLOB, (1.35, 0.95, 0.78), 'snout', seg=18, rings=11)
    for s in (1, -1):
        ball_at(c, (0.075 * s, -0.82 - snout * 1.10, 0.66), 0.024, 'dark', BLOB, (1, 0.6, 1.2), 'nostril', seg=8, rings=5); p, n = f(0.98 * s, -0.24); ball_at(c, p, 0.10, cheek, BLOB, (1.1, 0.8, 0.3), 'cheek', d=n)
        if smile: c.add(sweep([(0, -0.80 - snout * 1.28, 0.545), (0.10 * s, -0.80 - snout * 1.18, 0.525), (0.20 * s, -0.78 - snout * 0.85, 0.565)], [0.012, 0.015, 0.006], ring=5, samples=4, name='mouth'), 'dark', BLOB)
    return f


def paws(c, z=0.80, color='skin', x=0.46, y=-0.86, r=0.125, clawc=None):
    for s in (1, -1):
        ball_at(c, (x * s, y, z), r, color, PF, (1.15, 1.0, 0.85), 'paw', seg=13)
        for k in range(3 if clawc else 0): claw(c, (x * s + 0.07 * (k - 1), y - r * 0.8, z - 0.02), (0.15 * (k - 1), -1, -0.5), 0.085, 0.030, clawc, PF)


def resnip(c):
    colors(c, **AMB, skin='#b4cc54', cream='#f6efc8', shell='#f7ecd2', shell2='#e8d8b4', speck='#c98a3a', cheek='#f09a6a', brow='#86a03a')
    baby(c, '#e08a1a', snout=0.17); egg(c, spots='speck', seed=1); paws(c, 0.44, clawc='claw')
    for s in (1, -1): tooth(c, (0.105 * s, -0.985, 0.55), (0, -0.1, -1), 0.085, 0.034, BLOB)
    amber(c, (0, 0.02, 1.58), (0, 0.10, 1), 0.46, 5, TOP, (0, 0, 1.45), seed=1); amber(c, (0, 0.50, 1.40), (0, 0.6, 1), 0.28, 3, TOP, (0, 0.2, 1.4), seed=3)
    c.add(sweep([(0, 0.95, 0.60), (0, 1.22, 0.70), (0, 1.40, 0.98)], [0.20, 0.13, 0.02], ring=12, samples=5, name='tail'), 'skin', PB, anchor=(0, 0.7, 0.45))


def ambite(c):
    colors(c, **AMB, skin='#9cbb48', cream='#f4ecc4', stripe='#64842f', brow='#6e8f38')
    f = tyrant(c, 0.94, 1.26, 1.02, 1.0, 0.74); eye_pair(c, 0.300, -1.36, 2.66, 0.158, 0.52, '#e08a1a', brow='brow')
    stripes(c, f, (1.35, 0.95, 0.55, 0.15, -0.25), 0.050, 'stripe')
    back_row(c, f, 5, 1.10, -0.45, 0.32, seed=1, k=2)
    p, n = f((0, -1.02, 2.5), (0, 0.35, 1)); amber(c, p - n * 0.02, (0, 0.35, 1), 0.38, 4, HD, seed=2)


def bolt_line(c, f, s, pts, r, color='volt'):
    """A zigzag that lies on the skin: pts = [(o, d)]."""
    for (o, d), (o2, d2) in zip(pts, pts[1:]):
        P = []
        for k in range(6): t = k / 5; q, e = Vector(o).lerp(Vector(o2), t), Vector(d).normalized().lerp(Vector(d2).normalized(), t); p, n = f((q.x * s, q.y, q.z), (e.x * s, e.y, e.z)); P.append(p + n * 0.004)
        c.add(sweep(P, [r * 0.55, r * 1.1, r, r * 0.9, r * 0.8, r * 0.5], flat=0.55, up=(s, 0, 0.3), ring=6, samples=2, name='volt'), color, f.w)


def brow_amber(c, f, H, n=4, size=0.20, h=1.0, seed=0.0):
    for s in (1, -1):
        for k in range(n): t = k / (n - 1); p, nn = f(H(0.24 * s, lerp(-0.34, 0.22, t), 0.24), (0.8 * s, 0, 1)); amber(c, p - nn * 0.02, nn + Vector((0.3 * s, 0.5, 0.2)), size * (0.7 + 0.5 * math.sin(math.pi * (t * 0.8 + 0.1))), 2, HD, seed=seed + k + s)


def gnashock(c):
    colors(c, **AMB, skin='#5a9a4a', cream='#f2e8bc', stripe='#2f6b38', brow='#2f6b38', volt='#ffd84a')
    f = tyrant(c, 1.02, 1.16, 1.06, 1.08, 0.86, tl=1.15); eye_pair(c, 0.262, -1.36, 2.625, 0.128, 0.56, '#f0a01e', brow='brow')
    stripes(c, f, (1.55, 1.20, 0.85, 0.50), 0.052, 'stripe')
    for s in (1, -1): bolt_line(c, f, s, [((0, 0.62, 1.60), (1, 0.1, 0.45)), ((0, 0.34, 1.50), (1, 0, 0.05)), ((0, 0.20, 1.72), (1, 0, 0.55)), ((0, -0.10, 1.56), (1, 0, 0.0)), ((0, -0.26, 1.80), (1, 0, 0.55)), ((0, -0.56, 1.74), (1, -0.1, 0.1))], 0.036)
    back_row(c, f, 7, 1.55, -0.60, 0.46, seed=2, k=3); brow_amber(c, f, f.H, 3, 0.24, seed=1)
    p, n = f((0, -1.02, 2.6), (0, 0.5, 1)); amber(c, p - n * 0.02, (0, 0.55, 1), 0.40, 4, HD, seed=4)


def voltooth(c):
    colors(c, **{**AMB, 'tooth': '#ffcf5a'}, skin='#2f7a6a', cream='#efe2b4', stripe='#1b4f4a', brow='#174640', volt='#ffd84a')
    f = tyrant(c, 1.12, 1.18, 1.12, 1.18, 0.92, jawtall=1.12, tl=1.55, arms=1.25); eye_pair(c, 0.262, -1.37, 2.635, 0.118, 0.58, '#ffb02a', brow='brow')
    stripes(c, f, (1.70, 1.38, 1.06, 0.74), 0.058, 'stripe')
    for s in (1, -1):
        bolt_line(c, f, s, [((0, 0.70, 1.60), (1, 0.1, 0.50)), ((0, 0.40, 1.46), (1, 0, 0.0)), ((0, 0.22, 1.74), (1, 0, 0.60)), ((0, -0.10, 1.54), (1, 0, -0.05)), ((0, -0.28, 1.84), (1, 0, 0.60)), ((0, -0.60, 1.74), (1, -0.1, 0.1))], 0.044)
        p, n = f((0.50 * s, -0.17, 1.0), (0.5 * s, -1, 0.1)); amber(c, p - n * 0.03, n + Z * 0.4, 0.26, 3, 'rigid:LowerLeg.' + ('L' if s > 0 else 'R'), seed=s)
        # two great teeth of amber
        c.add(sweep([f.H(0.20 * s, -0.70, -0.10), f.H(0.245 * s, -0.74, -0.32), f.H(0.225 * s, -0.80, -0.50)], [0.070, 0.058, 0.006], ring=8, samples=4, name='fang'), 'amber2', HD)
    for x in (0.16, -0.16): back_row(c, f, 7, 1.60, -0.62, 0.50, seed=3 + x, k=3, x=x)
    brow_amber(c, f, f.H, 4, 0.30, seed=2); p, n = f((0, -0.98, 2.6), (0, 0.6, 1)); amber(c, p - n * 0.02, (0, 0.7, 1), 0.52, 5, HD, seed=4)


def inclusion(c, at, d, face, L, bind):
    """A small fern that has been asleep in the amber for forty million years: it lies just under the face of the stone."""
    at, d, face = Vector(at), Vector(d).normalized(), Vector(face).normalized(); u = d.cross(face).normalized(); c.add(sweep([at, at + d * L], [0.012, 0.005], ring=4, samples=2, name='stem'), 'fernc', bind)
    for k in range(5): t = 0.12 + 0.16 * k; w = L * 0.30 * (1 - t * 0.8); [c.add(sweep([at + d * L * t, at + d * L * (t + 0.10) + u * e * w], [0.013, 0.004], ring=4, samples=1, name='leaflet'), 'fernc', bind) for e in (1, -1)]


def tyramber(c):
    colors(c, **{**AMB, 'tooth': '#ffd36a'}, skin='#22455a', cream='#eedcae', stripe='#132c40', brow='#10283a', volt='#ffd84a', gold='#e8b23a')
    f = tyrant(c, 1.22, 1.22, 1.20, 1.28, 0.96, jawtall=1.18, tl=1.45, arms=1.65, tris=7000); H = f.H; eye_pair(c, 0.262, -1.385, 2.655, 0.112, 0.60, '#ffc23a', brow='brow')
    stripes(c, f, (1.80, 1.50, 1.20, 0.90), 0.062, 'stripe')
    for s in (1, -1):
        bolt_line(c, f, s, [((0, 0.76, 1.60), (1, 0.1, 0.55)), ((0, 0.44, 1.44), (1, 0, 0.0)), ((0, 0.24, 1.76), (1, 0, 0.65)), ((0, -0.10, 1.52), (1, 0, -0.05)), ((0, -0.30, 1.88), (1, 0, 0.65)), ((0, -0.66, 1.74), (1, -0.1, 0.1))], 0.050)
        S = 'L' if s > 0 else 'R'; p, n = f((0.50 * s, -0.17, 1.0), (0.5 * s, -1, 0.1)); amber(c, p - n * 0.03, n + Z * 0.4, 0.34, 4, 'rigid:LowerLeg.' + S, seed=s)
        c.add(sweep([H(0.20 * s, -0.74, -0.10), H(0.255 * s, -0.78, -0.34), H(0.230 * s, -0.86, -0.56)], [0.080, 0.066, 0.006], ring=8, samples=4, name='fang'), 'amber2', HD)
        put(c.add(torus(0.120, 0.032, 'bangle', seg=18, ring=7), 'gold', 'rigid:LowerArm.' + S), (0.366 * s, -1.06, 1.435), (-0.3 * s, -1, 0.2))      # it cannot reach the crown, but bangles it can manage
        for k in range(3): p, n = f((0.40 * s, lerp(0.42, -0.02, k / 2), 1.44), (1, 0.4 - 0.4 * k, 0.45) if s > 0 else (-1, 0.4 - 0.4 * k, 0.45)); amber(c, p - n * 0.03, n + Z * 0.5, 0.26 - 0.04 * k, 2, f.w, seed=k + s)
    for x in (0.20, -0.20): back_row(c, f, 8, 1.75, -0.66, 0.60, seed=3 + x, k=3, x=x)
    back_row(c, f, 5, 0.90, -0.50, 0.84, seed=9, k=1, spread=0.3)
    for y in (0.52, 0.12, -0.26):
        p, n = f((0, y, 1.5), (0, 0, 1))
        for s in (1, -1): inclusion(c, p + n * 0.16 + X * s * 0.165, (0, 0.30, 1), (s, 0, 0.1), 0.36, f.w)
    # a crown that grew by itself
    for k in range(9):
        a = (k - 4) * 0.50; p, n = f(H(0, -0.02, 0.10), (math.sin(a), 0.10 - 0.45 * math.cos(a), 0.95 if abs(k - 4) < 4 else 0.55)); amber(c, p - n * 0.03, n * 0.7 + Vector((math.sin(a) * 0.35, 0.55, 0.9)), 0.62 - 0.055 * abs(k - 4) - 0.05 * (k % 2), 3, HD, seed=k, spread=0.42)


# ================================================================================================ the long-neck: knitted from head to foot
LR = dict(Body=0.62, Abdomen=0.62, Torso=0.56, Neck=0.36, Neck2=0.24, Neck3=0.22, Neck4=0.22, Head=0.28, Body2=0.36, Body3=0.22, Body4=0.13, UpperLeg=0.27, LowerLeg=0.21, Foot=0.17, ForeUp=0.25, ForeLow=0.20, Paw=0.17)
NP = [(0, -0.42, 1.76), (0, -0.78, 1.98), (0, -1.03, 2.32), (0, -1.15, 2.72), (0, -1.20, 3.16), (0, -1.20, 3.58)]
WOOL = dict(cream='#f4ead2', dark='#33343f', cheek='#f0a0a0', nail='#e6dcc4', mouth='#a83c4a', tongue='#ea7c86', red='#d23b3b', white='#fbf4e6', gold='#f0b63a', teal='#2f9a94', rose='#ea7f9a', plum='#6f3a6e', wood='#a8703c')


def knit_ring(c, at, axis, R, r, color, bind, n=15, flat=1.35, m=None):
    """One round of thick knitting: the stitches stand up as a row of plaits."""
    at = Vector(at); N, u, v = frame(axis, up=Y); m = m or round(n * 2.5); q = 6; VV, FF = [], []
    for i in range(m):
        a = i / m * TAU; e = u * math.cos(a) + v * math.sin(a)
        for k in range(q): b = k / q * TAU; rr = r * (1 + 0.20 * math.cos(n * a + 2.2 * math.sin(b))); VV.append(at + e * (R + rr * math.cos(b)) + N * rr * math.sin(b) * flat)
    for i in range(m):
        for k in range(q): FF.append((i * q + k, ((i + 1) % m) * q + k, ((i + 1) % m) * q + (k + 1) % q, i * q + (k + 1) % q))
    c.add(mesh_obj('knit', VV, FF), color, bind)


def along(pts, t):
    P = [p for _, p in spline(pts, 14)]; x = t * (len(P) - 1); i = min(len(P) - 2, int(x)); return P[i].lerp(P[i + 1], x - i), (P[i + 1] - P[i]).normalized()


def wraps(c, f, t0, t1, cols, step=0.082, fat=0.056, more=0.02):
    """A scarf wound round the neck, from t0 (chest) to t1 (chin)."""
    L = sum((Vector(a) - Vector(b)).length for a, b in zip(NP, NP[1:])); n = max(2, round((t1 - t0) * L / step))
    for k in range(n):
        t = lerp(t0, t1, (k + 0.5) / n); p, d = along(NP, t); R = f.neck(t) + more + 0.012 * math.sin(k * 2.1); w = f.w(p); knit_ring(c, p, d + Vector((0.05 * math.sin(k * 1.7), 0, 0)), R, fat, cols[k % len(cols)], (lambda q, w=w: w), n=max(11, round(R * 52)))


def scarf_end(c, f, pts, w, cols, bind=None, fringe=5, face=X, rows=None):
    """The end that hangs down: stripes, ribs and a fringe."""
    P = [p for _, p in spline(pts, 12)]; m = len(P) - 1; rows = rows or max(4, round(m / 5)); b = bind or f.w
    for k in range(rows): i, j = int(m * k / rows), int(m * (k + 1) / rows); c.add(sweep([P[i], P[(i + j) // 2], P[j]], [w * 0.97, w, w * 0.97], flat=0.26, up=face, ring=12, samples=2, name='scarf'), cols[k % len(cols)], b)
    for k in range(rows * 2): i = int(m * (k + 0.5) / rows / 2); d = (P[min(m, i + 1)] - P[max(0, i - 1)]).normalized(); s = d.cross(Vector(face)).normalized(); [c.add(sweep([P[i] - s * w * 0.84 + Vector(face) * e * w * 0.17, P[i] + Vector(face) * e * w * 0.27, P[i] + s * w * 0.84 + Vector(face) * e * w * 0.17], [w * 0.05, w * 0.085, w * 0.05], ring=5, samples=3, name='rib'), cols[int(k / 2) % len(cols)], b) for e in (1, -1)]
    d = (P[-1] - P[-2]).normalized(); s = d.cross(Vector(face)).normalized()
    for k in range(fringe): o = P[-1] + s * w * lerp(-0.8, 0.8, k / (fringe - 1)); c.add(sweep([o - d * 0.02, o + d * w * 0.55 + s * 0.02 * (k - 2), o + d * w * 1.0 + s * 0.03 * (k - 2)], [w * 0.15, w * 0.17, w * 0.06], ring=6, samples=3, name='fringe'), cols[(rows - 1) % len(cols)] if k % 2 else cols[rows % len(cols)], b)


def longneck(c, big=1.0, head=1.0, leg=1.0, neckr=1.0, taild=1.0, tris=6600, belly='cream'):
    tuck(c); b, h = big, head; HC = Vector((0, -1.24, 3.62)); H = lambda x, y, z: HC + Vector((x, y, z)) * h
    neck = lambda t: _v((0.44 * b, 0.34 * b, 0.225 * neckr, 0.190 * neckr, 0.178 * neckr, 0.185 * neckr), t)
    P = [tube([(0, 2.92, 1.12), (0, 2.24, 1.10), (0, 1.64, 1.28), (0, 1.06, 1.50), (0, 0.62, 1.60)], [0.03, 0.095 * taild, 0.17 * taild, 0.31 * taild, 0.50 * b], ring=20), tube([(0, 0.92, 1.54), (0, 0.55, 1.60), (0, 0.10, 1.62), (0, -0.34, 1.66), NP[1]], [0.36 * b, 0.55 * b, 0.60 * b, 0.53 * b, 0.33 * b], ring=22),
         tube(NP, [neck(k / 5) for k in range(6)], ring=18), bean(H(0, 0.0, 0.02), 0.285 * h, (1.0, 1.06, 0.95)), tube([H(0, 0, -0.02), H(0, -0.28, -0.045), H(0, -0.52, -0.075)], [0.265 * h, 0.235 * h, 0.190 * h], flat=0.78, up=Z)]
    P += two(lambda s: [bean(H(0.075 * s, -0.40, 0.095), 0.085 * h, (1, 1.2, 0.8)),
                        tube([(0.26 * s, 0.64, 1.58), (0.44 * s, 0.52, 1.10), (0.50 * s, 0.56, 0.66), (0.50 * s, 0.62, 0.26), (0.50 * s, 0.58, 0.04)], [0.36 * leg, 0.29 * leg, 0.205 * leg, 0.185 * leg, 0.215 * leg], ring=16),
                        tube([(0.24 * s, -0.42, 1.56), (0.42 * s, -0.42, 1.10), (0.485 * s, -0.42, 0.66), (0.47 * s, -0.55, 0.26), (0.47 * s, -0.60, 0.04)], [0.33 * leg, 0.265 * leg, 0.19 * leg, 0.175 * leg, 0.205 * leg], ring=16)])
    me = melt(P, 0.048, 5, tris); f = surface(me); w = with_head(near_bones(c, LR), lambda p: smooth((p.z - 3.40 + (-p.y - 1.2) * 0.5) / 0.16))
    bel = under([((0, 2.9, 1.1), -Z), ((0, 1.6, 1.28), -Z), ((0, 0.8, 1.56), -Z), ((0, 0.0, 1.62), -Z), ((0, -0.5, 1.72), (0, -0.7, -1)), (NP[2], (0, -1, -0.5)), (NP[4], (0, -1, 0)), ((0, -1.22, 3.52), (0, -1, -0.8)), ((0, -1.9, 3.52), (0, 0, -1))], (0.5, 0.72, 0.80, 0.86, 0.86, 0.85, 0.8, 0.9, 0.0), 0.36 * b)
    dress(c, me, 'skin', [(belly, lambda p, n: min(bel(p, n), (p.z - 1.0) * 0.5))], w)
    jm = melt([tube([H(0, -0.06, -0.175), H(0, -0.30, -0.200), H(0, -0.49, -0.190)], [0.205 * h, 0.190 * h, 0.155 * h], flat=0.40, up=Z)], 0.030, 3, 900, 'jaw'); dress(c, jm, 'skin', [('mouth', lambda p, n: (n.z - 0.62) * 0.2), (belly, lambda p, n: (-n.z + 0.35) * 0.2)], lambda p: {'Jaw': 1.0}, 'jaw')
    c.add(sweep([H(0, -0.14, -0.105), H(0, -0.32, -0.110), H(0, -0.44, -0.110)], [0.085 * h, 0.085 * h, 0.04 * h], flat=0.35, up=Z, ring=10, samples=4, name='tongue'), 'tongue', JW)
    for s in (1, -1):
        p, n = f(H(0.080 * s, -0.42, 0.10), (0.5 * s, -0.75, 0.7)); ball_at(c, p - n * 0.008, 0.026 * h, 'dark', HD, (1, 1.4, 0.5), 'nostril', d=n); p, n = f(H(0.17 * s, -0.22, -0.07), (1.0 * s, -0.7, -0.1)); ball_at(c, p, 0.060 * h, 'cheek', HD, (1.1, 0.85, 0.3), 'cheek', d=n)
        for F, y0, x0 in (('Foot', 0.58, 0.50), ('Paw', -0.60, 0.47)):
            for k in range(3): a = (k - 1) * 0.62; ball_at(c, (x0 * s + math.sin(a) * 0.205 * leg, y0 - math.cos(a) * 0.205 * leg, 0.075), 0.070 * leg, 'nail', 'rigid:%s.%s' % (F, 'L' if s > 0 else 'R'), (1, 0.62, 1), 'nail', seg=10, rings=7)
    f.H, f.w, f.neck, f.leg = H, w, neck, leg; return f


def warmers(c, f, cols, rows=4, legs=('Foot', 'Paw'), z0=0.24, fat=0.050):
    for s in (1, -1):
        for F in legs:
            for k in range(rows):
                z = z0 + k * 0.078; y = _v((0.60, 0.615, 0.58, 0.55), min(1, (z - 0.1) / 0.6)) if F == 'Foot' else _v((-0.575, -0.55, -0.50, -0.43), min(1, (z - 0.1) / 0.6)); x = 0.50 if F == 'Foot' else 0.475; R = (0.190 + 0.03 * max(0, z - 0.4)) * f.leg * (1 if F == 'Foot' else 0.94); p = Vector((x * s, y, z)); w = f.w(p); knit_ring(c, p, (0, 0.05, 1), R + 0.012, fat, cols[k % len(cols)], (lambda q, w=w: w), n=12)


def pompom(c, at, r, color, color2, bind, n=34):
    ball_at(c, at, r * 0.72, color, bind, name='pom', seg=12, rings=8)
    for k, d in enumerate(fib(n)): c.add(sweep([Vector(at) + d * r * 0.5, Vector(at) + d * r * (0.95 + 0.12 * (k % 3))], [r * 0.17, r * 0.10], ring=5, samples=1, name='yarn'), color if k % 3 else color2, bind)


def woolly_hat(c, H, cols, tall=0.42, R=0.262, tilt=0.26, rows=5):
    d = Vector((0, tilt, 1)).normalized()
    for k in range(rows): t = k / rows; e = t * math.pi / 2; knit_ring(c, H(0, 0.055 + tilt * tall * t, 0.215 + tall * math.sin(e) * 0.88), d, R * math.cos(e * 0.94), 0.056, cols[k % len(cols)], HD, n=max(8, round(16 * math.cos(e * 0.94))))
    ball_at(c, H(0, 0.055 + tilt * tall * 0.6, 0.215 + tall * 0.40), 0.20, cols[0], HD, (1, 1, 1.05), 'hat', seg=14, rings=9)
    pompom(c, H(0, 0.055 + tilt * tall, 0.215 + tall * 0.98 + 0.07), 0.125, 'white', cols[0], HD)


def blanket(c, f, y0, y1, a, cols, stitch='white', thick=0.05, rows=6):
    """A knitted saddlecloth over the back, in stripes, with a zigzag along the hem."""
    for r in range(rows):
        VV, FF, A, M = [], [], 22, 3
        for i in range(M + 1):
            for k in range(A + 1): t = (r + i / M) / rows; y = lerp(y0, y1, t); q = lerp(-a, a, k / A); p, n = f((0, y, 1.60), (math.sin(q), 0, math.cos(q))); VV.append(p + n * (thick * 0.55 + 0.016 * math.cos(k * TAU / 2 + i * 2.0)))
        for i in range(M):
            for k in range(A): g = i * (A + 1) + k; FF.append((g, g + 1, g + A + 2, g + A + 1))
        ob = mesh_obj('cloth', VV, FF); mod(ob, 'SOLIDIFY', thickness=thick, offset=0); c.add(ob, cols[r % len(cols)], f.w)
    for s in (1, -1):
        for k in range(rows * 2 + 1): y = lerp(y0, y1, k / rows / 2); p, n = f((0, y, 1.60), (math.sin(a) * s, 0, math.cos(a))); c.add(sweep([p + n * 0.03, p + n * 0.03 - Z * 0.09, p + n * 0.02 - Z * 0.16], [0.026, 0.030, 0.012], ring=6, samples=2, name='fringe'), stitch, f.w)


def back_humps(c, f, ys, r, color, bindw=None):
    for k, y in enumerate(ys): p, n = f((0, y, 1.5), (0, 0, 1)); ball_at(c, p, r * (0.75 + 0.35 * math.sin(math.pi * (k + 0.5) / len(ys))), color, f.w, (0.8, 1.15, 0.55), 'hump', seg=11, rings=7, d=n)


def freckles(c, f, rows, color, r=0.06):
    for k, (y, a) in enumerate(rows):
        for s in (1, -1): p, n = f((0, y, 1.60), (math.sin(a) * s, 0, math.cos(a))); ball_at(c, p, r * (0.8 + 0.5 * rnd(k, 3)), color, f.w, (1, 1.2, 0.22), 'freckle', seg=11, rings=6, d=n)


def necklet(c):
    colors(c, **WOOL, skin='#8fcbd6', shell='#f4f1e4', shell2='#dfdcc8', speck='#7fb0c0', spot='#6fb2c2')
    # it grows a neck first, and everything else later
    chicken_ball(c, 'skin'); hide(c, c.island(lambda lo, hi, ce, ids: abs(abs(ce.x) - 0.505) < 0.12 and abs(ce.z - 0.765) < 0.12 and len(ids) < 700), (0, 0, 0.6)); c.scale((0.86, 0.86, 0.62), (0, 0, 0)); egg(c, spots='speck', seed=3); B = BLOB
    P = [(0, 0.10, 0.70), (0, 0.06, 1.05), (0, 0.0, 1.42), (0, -0.06, 1.80)]; h = 1.0; H = lambda x, y, z: Vector((0, -0.10, 2.02)) + Vector((x, y, z)) * h
    me = melt([tube(P, [0.42, 0.25, 0.20, 0.22], ring=18), bean(H(0, 0, 0.02), 0.40, (1.0, 1.0, 0.95)), tube([H(0, -0.05, -0.05), H(0, -0.36, -0.09), H(0, -0.60, -0.10)], [0.33, 0.27, 0.215], flat=0.78, up=Z)], 0.05, 5, 2600); f = surface(me)
    dress(c, me, 'skin', [('cream', lambda p, n: min((-n.y + 0.1) * 0.3 if p.z < 1.80 else min(-n.z - 0.45, -0.12 - p.y) * 0.3, 0.17 - abs(p.x) if p.z < 1.8 else 9))], lambda p: {'Head': 1.0}, 'neck')
    round_eyes(c, 0.265, -0.33, 2.14, 0.190, 0.50, '#5a3a22', B, 0.04, wide=0.45, fine=2)
    for s in (1, -1):
        p, n = f(H(0.09 * s, -0.55, 0.0), (0.5 * s, -0.8, 0.7)); ball_at(c, p - n * 0.008, 0.030, 'dark', B, (1, 1.3, 0.5), 'nostril', d=n); p, n = f(H(0.25 * s, -0.22, -0.13), (1.0 * s, -0.8, -0.1)); ball_at(c, p, 0.078, 'cheek', B, (1.1, 0.85, 0.3), 'cheek', d=n)
        q = [f(H(x * s, -0.50, -0.17), (x * 3.4 * s, -1, z)) for x, z in ((0.0, -0.10), (0.08, -0.12), (0.17, 0.0))]; c.add(sweep([a + b * 0.004 for a, b in q], [0.013, 0.016, 0.006], ring=5, samples=4, name='mouth'), 'dark', B)
    for k in range(4): t = 0.20 + 0.15 * k; p, d = along(P, t); knit_ring(c, p, d, 0.335 - 0.030 * k, 0.066, ('red', 'white')[k % 2], B, n=16)
    pts = [(0.30, -0.12, 1.10), (0.46, -0.34, 0.98), (0.52, -0.62, 0.74), (0.52, -0.86, 0.46)]; F = lambda: None; F.w = B; scarf_end(c, F, pts, 0.125, ('red', 'white'), face=(0.5, -0.6, 0.6))
    egg_cap(c, H(0.04, 0.10, 0.25), (0.14, 0.24, 1), 0.31, seed=2, spots='speck', n=8, bind=B); paws(c, 0.46, x=0.40)
    c.add(sweep([(0, 0.80, 0.50), (0, 1.22, 0.56), (0, 1.52, 0.88)], [0.20, 0.12, 0.02], ring=12, samples=5, name='tail'), 'skin', PB, anchor=(0, 0.7, 0.45))


def mufflong(c):
    colors(c, **WOOL, skin='#6fb4cc', spot='#4c93b0', brow='#4c93b0')
    f = longneck(c, 0.94, 1.38, 1.02, 1.05); eye_pair(c, 0.235, -1.40, 3.80, 0.150, 0.50, '#5a3a22')
    wraps(c, f, 0.30, 0.62, ('red', 'white')); scarf_end(c, f, [(0.34, -0.84, 2.18), (0.50, -0.70, 1.98), (0.60, -0.55, 1.68), (0.60, -0.46, 1.34)], 0.13, ('white', 'red'))
    back_humps(c, f, (1.5, 1.2, 0.9, 0.6, 0.3, 0.0, -0.3), 0.10, 'spot'); freckles(c, f, ((0.75, 0.55), (0.50, 0.95), (0.20, 0.55), (-0.05, 1.0), (-0.28, 0.6)), 'spot', 0.075)
    for k in range(3): curl(c, [Vector(f.H(0.04 * (k - 1), 0.0, 0.24)), Vector(f.H(0.08 * (k - 1), 0.03, 0.40)), Vector(f.H(0.17 * (k - 1), -0.02, 0.50 - 0.05 * abs(k - 1)))], 0.045, 'spot', HD, up=FRONT, n=4)


def scarvosaur(c):
    colors(c, **WOOL, skin='#4f86b4', spot='#33628c', brow='#33628c')
    f = longneck(c, 1.02, 1.22, 1.06, 1.0, 1.05); eye_pair(c, 0.222, -1.385, 3.76, 0.138, 0.50, '#7a4a1e')
    wraps(c, f, 0.24, 0.74, ('gold', 'gold', 'red', 'white', 'red')); scarf_end(c, f, [(0.36, -0.70, 2.08), (0.56, -0.52, 1.90), (0.70, -0.32, 1.58), (0.70, -0.22, 1.18)], 0.15, ('gold', 'red', 'white', 'red')); scarf_end(c, f, [(-0.34, -0.74, 2.10), (-0.52, -0.62, 1.94), (-0.66, -0.50, 1.64)], 0.14, ('red', 'gold'))
    warmers(c, f, ('red', 'white', 'gold'), rows=3); back_humps(c, f, [1.7 - 0.27 * k for k in range(8)], 0.115, 'spot'); freckles(c, f, ((0.85, 0.7), (0.62, 1.15), (0.36, 0.62), (0.12, 1.12), (-0.12, 0.68), (1.35, 0.8)), 'spot', 0.085)
    for s in (1, -1): c.add(sweep([f.H(0.13 * s, 0.04, 0.24), f.H(0.17 * s, 0.06, 0.42)], [0.050, 0.038], ring=8, samples=2, name='horn'), 'skin', HD); ball_at(c, f.H(0.175 * s, 0.062, 0.45), 0.070, 'spot', HD, name='knob')


def needles(c, H, k=1.0):
    for s in (1, -1): a, b = H(0.26 * s, 0.24, 0.20), H(-0.34 * s, 0.10, 0.62 * k); c.add(sweep([a, b], [0.024, 0.024], ring=7, samples=1, name='needle'), 'wood', HD); ball_at(c, b, 0.052, 'gold', HD, name='knob', seg=10, rings=7)


def purladon(c):
    colors(c, **WOOL, skin='#5a6aa8', spot='#3e4b82', brow='#3e4b82')
    f = longneck(c, 1.10, 1.14, 1.12, 1.02, 1.12); eye_pair(c, 0.212, -1.40, 3.725, 0.130, 0.52, '#c8781e')
    wraps(c, f, 0.20, 0.84, ('teal', 'white', 'teal', 'gold')); scarf_end(c, f, [(0.40, -0.66, 2.06), (0.62, -0.44, 1.90), (0.78, -0.20, 1.56), (0.78, -0.08, 1.10)], 0.17, ('teal', 'gold', 'teal', 'white')); scarf_end(c, f, [(-0.38, -0.70, 2.08), (-0.60, -0.50, 1.92), (-0.75, -0.34, 1.60), (-0.76, -0.26, 1.28)], 0.16, ('gold', 'teal', 'white', 'teal'))
    warmers(c, f, ('teal', 'white'), rows=5); blanket(c, f, 0.86, -0.12, 0.98, ('teal', 'gold', 'teal', 'white', 'teal', 'gold')); back_humps(c, f, (2.2, 1.95, 1.7, 1.45, 1.2), 0.11, 'spot')
    needles(c, f.H); woolly_hat(c, f.H, ('teal', 'white', 'teal', 'gold', 'teal'), 0.36)


def brontowool(c):
    colors(c, **{**WOOL, 'red': '#c8323c'}, skin='#7a6f8e', spot='#584e6e', brow='#4c4462')
    f = longneck(c, 1.20, 1.10, 1.22, 1.06, 1.22, tris=7000); eye_pair(c, 0.206, -1.40, 3.715, 0.126, 0.52, '#e09a2a')
    wraps(c, f, 0.17, 0.90, ('red', 'white', 'red', 'gold', 'plum', 'gold')); scarf_end(c, f, [(0.44, -0.62, 2.06), (0.70, -0.36, 1.92), (0.86, -0.06, 1.56), (0.86, 0.06, 0.98)], 0.20, ('red', 'white', 'gold', 'plum', 'gold', 'white')); scarf_end(c, f, [(-0.44, -0.62, 2.06), (-0.70, -0.38, 1.92), (-0.86, -0.12, 1.56), (-0.86, -0.02, 1.08)], 0.20, ('plum', 'gold', 'white', 'red', 'white', 'gold'))
    warmers(c, f, ('red', 'gold', 'plum', 'gold', 'white'), rows=6); blanket(c, f, 1.02, -0.26, 1.08, ('red', 'gold', 'plum', 'white', 'plum', 'gold'), rows=8)
    # even the end of the tail has got something on
    for k in range(6): t = k / 5; p = Vector((0, lerp(2.10, 2.72, t), lerp(1.12, 1.10, t))); w = f.w(p); knit_ring(c, p, (0, 1, 0), lerp(0.135, 0.070, t), 0.050, ('red', 'white', 'gold')[k % 3], (lambda q, w=w: w), n=11)
    pompom(c, (0, 2.98, 1.12), 0.19, 'red', 'white', 'rigid:Body4'); needles(c, f.H, 1.15); woolly_hat(c, f.H, ('red', 'gold', 'plum', 'gold', 'red', 'white'), 0.50, rows=6)
    # balls of wool for the way
    for s in (1, -1):
        p, n = f((0, 0.62, 1.60), (0.95 * s, 0, 0.62)); q = p + n * 0.16; ball_at(c, q, 0.19, 'teal' if s > 0 else 'rose', f.w, name='wool', seg=14, rings=9)
        for k in range(6): d = Vector((math.sin(k * 1.3), math.cos(k * 2.1), math.sin(k * 0.7 + 1))).normalized(); put(c.add(torus(0.185, 0.020, 'yarn', seg=18, ring=5), 'white' if k % 3 == 0 else ('teal' if s > 0 else 'rose'), f.w), q, d)


# ================================================================================================ the three-horn: its frill is a flower
QR = dict(Body=0.62, Abdomen=0.62, Torso=0.58, Neck=0.44, Head=0.36, Body2=0.36, Body3=0.23, Body4=0.14, UpperLeg=0.27, LowerLeg=0.20, Foot=0.17, ForeUp=0.25, ForeLow=0.19, Paw=0.17)
FLO = dict(cream='#f1ecc8', dark='#2c3a34', cheek='#f29aa0', nail='#e8dfc0', mouth='#a83c4a', tongue='#ea7c86', horn='#fbf1d6', beak='#cdbd8c', leaf='#5fae4a', leaf2='#8fce5a', vein='#d8f0a0', thorn='#c23a54', pollen='#ffd24a')


def quadruped(c, big=1.0, leg=1.0, taild=1.0, arch=0.0, HC=(0, -1.22, 1.46), h=1.0, face=0.60, tris=6600, belly='cream', drop=-0.15, neckr=0.40, fat=1.0, belly_to=0.9):
    """Barrel on four pillars with a low head. The head points forward and down, ending where the beak begins."""
    tuck(c); b = big; HC = Vector(HC); H = lambda x, y, z: HC + Vector((x, y, z)) * h
    P = [tube([(0, 2.58, 1.02), (0, 2.02, 1.02), (0, 1.52, 1.12), (0, 1.00, 1.24 + arch * 0.6), (0, 0.60, 1.28 + arch)], [0.03, 0.105 * taild, 0.185 * taild, 0.33 * taild, 0.54 * b], ring=20), tube([(0, 0.95, 1.24 + arch * 0.6), (0, 0.56, 1.30 + arch), (0, 0.08, 1.30 + arch * 0.8), (0, -0.40, 1.30 + arch * 0.2), (0, -0.82, 1.34), H(0, 0.10, 0)], [0.37 * b, 0.57 * b * fat, 0.62 * b * fat, 0.56 * b, 0.42 * b, neckr], ring=24),
         bean(H(0, 0.0, 0.02), 0.36 * h, (1.05, 1.05, 0.96)), tube([H(0, 0.02, 0.0), H(0, -face * 0.5, drop * 0.45), H(0, -face, drop)], [0.345 * h, 0.265 * h, 0.165 * h], flat=0.90, up=Z)]
    P += two(lambda s: [bean(H(0.20 * s, -0.10, -0.05), 0.20 * h, (0.9, 1.1, 0.9)),
                        tube([(0.26 * s, 0.62, 1.28), (0.45 * s, 0.50, 0.92), (0.505 * s, 0.54, 0.54), (0.50 * s, 0.64, 0.24), (0.50 * s, 0.60, 0.04)], [0.36 * leg, 0.30 * leg, 0.20 * leg, 0.18 * leg, 0.21 * leg], ring=16),
                        tube([(0.24 * s, -0.46, 1.22), (0.44 * s, -0.46, 0.86), (0.505 * s, -0.42, 0.54), (0.485 * s, -0.55, 0.24), (0.485 * s, -0.60, 0.04)], [0.33 * leg, 0.265 * leg, 0.185 * leg, 0.17 * leg, 0.20 * leg], ring=16)])
    me = melt(P, 0.046, 5, tris); f = surface(me); fwd = (Vector((0, -1.0, HC.z)) - HC)
    w = with_head(near_bones(c, QR), lambda p: smooth((-p.y - 0.94) / 0.20))
    bel = under([((0, 2.5, 1.02), -Z), ((0, 1.5, 1.12), -Z), ((0, 0.8, 1.26), -Z), ((0, 0.0, 1.30), -Z), ((0, -0.6, 1.32), (0, -0.5, -1)), ((0, -0.95, 1.36), (0, -0.4, -1)), (H(0, -0.1, -0.02), -Z), (H(0, -face, drop), -Z)], (0.5, 0.72, 0.80, 0.86, 0.9, 0.9, 0.9, 0.9), 0.36 * b)
    dress(c, me, 'skin', [(belly, lambda p, n: min(bel(p, n), (p.z - 0.72) * 0.5))], w)
    # beak above, beak below
    y = -face; c.add(sweep([H(0, y + 0.10, drop + 0.035), H(0, y - 0.05, drop + 0.022), H(0, y - 0.135, drop - 0.045), H(0, y - 0.150, drop - 0.135)], [0.166 * h, 0.135 * h, 0.078 * h, 0.010], flat=0.86, up=Z, ring=14, samples=5, name='beak'), 'beak', HD)
    jm = melt([tube([H(0, 0.02, drop * 0.3 - 0.20), H(0, y * 0.5, drop * 0.6 - 0.17), H(0, y + 0.02, drop - 0.10)], [0.20 * h, 0.17 * h, 0.105 * h], flat=0.42, up=Z)], 0.030, 3, 800, 'jaw'); dress(c, jm, belly, [('mouth', lambda p, n: (n.z - 0.62) * 0.2)], lambda p: {'Jaw': 1.0}, 'jaw'); c.add(sweep([H(0, y + 0.10, drop - 0.10), H(0, y - 0.03, drop - 0.10), H(0, y - 0.10, drop - 0.09)], [0.108 * h, 0.084 * h, 0.012], flat=0.45, up=Z, ring=12, samples=4, name='beak2'), 'beak', JW)
    for s in (1, -1):
        p, n = f(H(0.10 * s, y * 0.92, drop + 0.10), (0.8 * s, -0.35, 0.6)); ball_at(c, p - n * 0.006, 0.027 * h, 'dark', HD, (1, 1.4, 0.5), 'nostril', d=n); p, n = f(H(0.20 * s, -0.20, -0.10), (1.0 * s, -0.7, -0.15)); ball_at(c, p, 0.066 * h, 'cheek', HD, (1.1, 0.85, 0.3), 'cheek', d=n)
        for F, y0, x0 in (('Foot', 0.60, 0.50), ('Paw', -0.60, 0.485)):
            for k in range(3): a = (k - 1) * 0.62; ball_at(c, (x0 * s + math.sin(a) * 0.200 * leg, y0 - math.cos(a) * 0.200 * leg, 0.075), 0.072 * leg, 'nail', 'rigid:%s.%s' % (F, 'L' if s > 0 else 'R'), (1, 0.62, 1), 'nail', seg=10, rings=7)
    f.H, f.w, f.leg = H, w, leg; return f


def petal(c, at, d, face, L, W, color, bind, cup=0.25, bend=0.20, tip=0.0, thick=0.022, A=8, M=7, peak=0.62):
    """A real petal: hollow in the middle, its rim bent outwards. `face` is the side that shows."""
    at, d = Vector(at), Vector(d).normalized(); n = Vector(face); n = (n - d * n.dot(d)).normalized(); u = d.cross(n); VV, FF = [], []
    for wall in (0, 1):
        for j in range(M + 1):
            t = j / M; ww = W * (0.30 + 0.70 * math.sin(math.pi / 2 * min(1, t / peak))) * (1.0 if t < peak else math.sqrt(max(0.0, 1 - ((t - peak) / (1 - peak + tip * 0.2)) ** 2.4)) + 0.02)
            for i in range(A + 1): x = i / A * 2 - 1; VV.append(at + d * L * (t - 0.05 * x * x * t + (tip * 0.14 * (1 - abs(x)) ** 2 if j == M else 0)) + u * x * ww + n * (W * cup * (x * x * (1 - 0.4 * t) - 0.35) * math.sin(math.pi * min(1, t * 0.8 + 0.1)) - L * bend * max(0, t - 0.35) ** 2 * 1.6) - n * thick * wall)
    N = (M + 1) * (A + 1)
    for wall in (0, 1):
        for j in range(M):
            for i in range(A): q = (j * (A + 1) + i, j * (A + 1) + i + 1, (j + 1) * (A + 1) + i + 1, (j + 1) * (A + 1) + i); q = tuple(wall * N + v for v in q); FF.append(tuple(reversed(q)) if wall == 0 else q)
    rim = [i for i in range(A + 1)] + [j * (A + 1) + A for j in range(1, M + 1)] + [M * (A + 1) + i for i in range(A - 1, -1, -1)] + [j * (A + 1) for j in range(M - 1, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]): FF.append((a, b, N + b, N + a))
    ob = mesh_obj('petal', VV, FF); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); [setattr(p, 'use_smooth', True) for p in ob.data.polygons]; ob.data.set_sharp_from_angle(angle=math.radians(60)); c.add(ob, color, bind)


def frill(c, f, at, N, rows, gap=0.62, bind=HD):
    """The flower round the head: rows = [(petals, start, length, width, colour(s), how far open, cup, bend)], outermost first."""
    N, u, v = frame(N, up=Z); at = f.H(*at)
    for r, (n, r0, L, W, cols, open_, cup, bend) in enumerate(rows):
        for k in range(n):
            a = (k + 0.5 * (r % 2)) / n * TAU - math.pi
            if abs(a) > math.pi - gap: continue
            e = v * math.cos(a) + u * math.sin(a); q = 1.0 - 0.22 * max(0, abs(a) - 1.3); petal(c, at + e * r0 - N * 0.05 * (len(rows) - r), e * math.sin(open_) + N * math.cos(open_), N * math.sin(open_) - e * math.cos(open_), L * q, W * q, cols if isinstance(cols, str) else cols[k % len(cols)], bind, cup, bend)


def horns(c, f, brow, nose, r=0.07, x=0.17, y=-0.16, color='horn', ring_=None, up=0.75, fwd=-0.75):
    for s in (1, -1):
        p, n = f(f.H(x * s, y, 0.2), (0.5 * s, -0.25, 1)); d = Vector((0.18 * s, fwd, up)).normalized(); P = [p - d * 0.06, p + d * brow * 0.5 + Z * brow * 0.03, p + d * brow + Z * brow * 0.16]; c.add(sweep(P, [r * 1.05, r * 0.72, 0.006], ring=11, samples=5, name='horn'), color, HD)
        if ring_: put(c.add(torus(r * 1.08, r * 0.34, 'collar', seg=16, ring=6), ring_, HD), p + d * 0.01, d)
    if nose: p, n = f(f.H(0, -0.42, 0.2), (0, -0.4, 1)); d = Vector((0, -0.45, 1)).normalized(); c.add(sweep([p - d * 0.05, p + d * nose * 0.5, p + d * nose + BACK * nose * 0.12], [r * 0.95, r * 0.62, 0.006], ring=10, samples=4, name='horn'), color, HD)


def leaf_end(c, f, n=3, L=0.46, w=0.15, up=0.4):
    """The tail ends in leaves."""
    for k in range(n): a = (k - (n - 1) / 2) * 0.62; big_leaf(c, (0, 2.46, 1.02), (math.sin(a), math.cos(a), up), (0, -0.4, 1), L * (1 - 0.18 * abs(k - (n - 1) / 2)), w, 'leaf' if k % 2 else 'leaf2', 'vein', 'rigid:Body4', veins=0)


def leaf_back(c, f, ys, L, w, seed=0.0, per=2, spread=0.7):
    """A row of leaves along the spine, lying back like tiles."""
    for i, y in enumerate(ys):
        for k in range(per): q = (k - (per - 1) / 2) * spread; p, n = f((0, y, 1.4), (math.sin(q), 0, math.cos(q))); big_leaf(c, p - n * 0.02, n * 0.55 + Vector((math.sin(q) * 0.3, 1, 0)), n + Vector((0, -0.6, 0)), L * (0.8 + 0.3 * rnd(i * 3 + k, seed)), w, ('leaf', 'leaf2')[(i + k) % 2], 'vein', f.w, veins=0)


def vine_leg(c, f, s, F, turns=1.6, r=0.026, z0=0.16, z1=0.86, thorns=True):
    P = []; m = 12
    for k in range(m + 1): t = k / m; z = lerp(z0, z1, t); a = t * turns * TAU + (0 if s > 0 else math.pi); p, n = f((0.50 * s, 0.60 if F == 'Foot' and z < 0.3 else 0.53 if F == 'Foot' else -0.55 if z < 0.3 else -0.46, z), (math.cos(a), math.sin(a), 0), 0.6); P.append(p + n * 0.012)
    c.add(sweep(P, [r, r, r * 0.6], ring=6, samples=3, name='vine'), 'leaf', f.w)
    for k in range(1, m, 2):
        o = P[k]; d = Vector((o.x - 0.50 * s, o.y - (0.55 if F == 'Foot' else -0.50), 0.02)).normalized()
        if thorns: c.add(sweep([o, o + d * 0.09 + Z * 0.02], [r * 1.0, 0.003], ring=5, samples=1, name='thorn'), 'thorn', f.w)


def budhorn(c):
    colors(c, **FLO, skin='#86c9a0', shell='#fbeef0', shell2='#ecd8d8', speck='#ea94a8', bud='#f07aa0', bud2='#f7a8bf')
    f = baby(c, '#3a5a3a', snout=0.15); egg(c, spots='speck', seed=5); paws(c, 0.44)
    for s in (1, -1): p, n = f(0.36 * s, 0.62); c.add(sweep([p - n * 0.04, p + n * 0.12 + Z * 0.05, p + n * 0.16 + Z * 0.17], [0.075, 0.055, 0.006], ring=10, samples=4, name='horn'), 'horn', BLOB)
    c.add(sweep([(0, -0.93, 0.70), (0, -1.12, 0.62), (0, -1.14, 0.50)], [0.13, 0.085, 0.01], flat=0.85, up=Z, ring=12, samples=4, name='beak'), 'beak', BLOB)
    # a bud that has not made up its mind yet
    at = Vector((0, 0.10, 1.52))
    for k in range(5): a = k / 5 * TAU; e = Vector((math.cos(a), math.sin(a), 0)); petal(c, at + e * 0.10, e * 0.20 + Z, -e, 0.62, 0.24, 'bud' if k % 2 else 'bud2', TOP, 0.55, -0.42, tip=0.8)
    for k in range(6): a = (k + 0.5) / 6 * TAU; e = Vector((math.cos(a), math.sin(a), 0)); big_leaf(c, at + e * 0.10, e * 0.9 + Z * 0.55, Z - e * 0.3, 0.42, 0.13, 'leaf', 'vein', TOP, anchor=(0, 0, 1.45), veins=0)
    c.add(sweep([(0, 0.95, 0.60), (0, 1.22, 0.66), (0, 1.40, 0.90)], [0.20, 0.12, 0.02], ring=12, samples=5, name='tail'), 'skin', PB, anchor=(0, 0.7, 0.45)); big_leaf(c, (0, 1.36, 0.86), (0, 0.4, 1), (0, -1, 0.3), 0.34, 0.12, 'leaf2', 'vein', PB, anchor=(0, 0.7, 0.45), veins=0)


FN = (0, -0.80, 0.60)


def frillip(c):
    colors(c, **FLO, skin='#6cc094', spot='#48a078', p1='#f07aa0', p2='#f9b6c8')
    f = quadruped(c, 0.94, 1.0, 1.0, h=1.22, face=0.54); eye_pair(c, 0.245, -1.475, 1.60, 0.150, 0.62, '#3f6a3a')
    frill(c, f, (0, 0.10, 0.10), FN, [(6, 0.20, 0.50, 0.23, 'p1', 1.12, 0.35, -0.05), (6, 0.18, 0.42, 0.20, 'p2', 0.90, 0.40, -0.10)])
    horns(c, f, 0.22, 0.12, 0.062); leaf_end(c, f); leaf_back(c, f, (1.05, 0.72, 0.40, 0.08), 0.34, 0.11, seed=1, per=1)
    freckles(c, f, ((0.70, 0.95), (0.40, 1.25), (0.12, 0.90), (-0.15, 1.2)), 'spot', 0.070)


def tripetal(c):
    colors(c, **FLO, skin='#4fae92', spot='#2f8674', brow='#2f8674', p1='#e85a92', p2='#f58ab2', p3='#fbc2d2')
    f = quadruped(c, 1.02, 1.06, 1.05, h=1.14, face=0.58); eye_pair(c, 0.228, -1.462, 1.585, 0.124, 0.62, '#c8821e', brow='brow')
    frill(c, f, (0, 0.12, 0.08), FN, [(8, 0.24, 0.62, 0.25, 'p1', 1.22, 0.32, 0.12), (8, 0.22, 0.50, 0.22, 'p2', 1.02, 0.36, 0.02), (7, 0.18, 0.36, 0.17, 'p3', 0.80, 0.40, -0.05)])
    horns(c, f, 0.42, 0.20, 0.070); leaf_end(c, f, 5, 0.52, 0.15); leaf_back(c, f, (1.35, 1.05, 0.75, 0.45, 0.15, -0.15), 0.40, 0.13, seed=2, per=2)
    freckles(c, f, ((0.74, 1.05), (0.44, 1.35), (0.12, 1.02), (-0.16, 1.3), (1.10, 0.9)), 'spot', 0.078)


def dahliatops(c):
    colors(c, **FLO, skin='#2f8f8a', spot='#1f6a6c', brow='#1f5f62', p1='#c93a7e', p2='#e4559a', p3='#f585b4', p4='#fcc3d4')
    f = quadruped(c, 1.10, 1.12, 1.12, h=1.12, face=0.60); eye_pair(c, 0.224, -1.458, 1.580, 0.112, 0.64, '#e09a2a', brow='brow')
    frill(c, f, (0, 0.16, 0.08), FN, [(14, 0.28, 0.72, 0.17, 'p1', 1.36, 0.55, 0.10), (13, 0.27, 0.62, 0.155, 'p2', 1.20, 0.60, 0.04), (12, 0.25, 0.50, 0.140, 'p3', 1.02, 0.62, 0.0), (10, 0.22, 0.36, 0.120, 'p4', 0.82, 0.62, 0.0)])
    horns(c, f, 0.60, 0.26, 0.080, ring_='pollen'); leaf_end(c, f, 5, 0.60, 0.17); leaf_back(c, f, (1.60, 1.30, 1.00, 0.70, 0.40, 0.10, -0.20), 0.46, 0.14, seed=3, per=3, spread=0.55)
    for k, (y, a) in enumerate(((0.55, 1.12), (0.16, 1.02), (-0.18, 1.16), (0.88, 1.0))):
        for s in (1, -1): p, n = f((0, y, 1.35), (math.sin(a) * s, 0, math.cos(a))); frame_ = n; [petal(c, p + n * 0.01, (frame(n)[1] * math.cos(q / 7 * TAU + r * 0.4) + frame(n)[2] * math.sin(q / 7 * TAU + r * 0.4)) * (1 - 0.25 * r) + n * (0.35 + 0.45 * r), n, 0.17 - 0.05 * r, 0.050, ('p2', 'p4')[r], f.w, 0.5, 0.0, A=4, M=4) for r in (0, 1) for q in range(7)]


def rose_at(c, at, n, R, cols, bind, turns=3, green=True):
    """A rose: petals wound round each other, wide open outside, shut in the middle."""
    at = Vector(at); N, u, v = frame(n, up=Y); k = 0
    for r in range(turns):
        t = r / max(1, turns - 1); m = (6, 5, 4, 3)[min(3, r)]
        for q in range(m): a = (q + 0.5 * (r % 2)) / m * TAU; e = u * math.cos(a) + v * math.sin(a); o = lerp(1.15, 0.20, t); petal(c, at + e * R * lerp(0.24, 0.06, t) + N * R * 0.05 * r, e * math.sin(o) + N * math.cos(o), N * math.sin(o) - e * math.cos(o), R * lerp(0.86, 0.62, t), R * lerp(0.50, 0.32, t), cols[min(r, len(cols) - 1)], bind, 0.55, lerp(0.30, -0.15, t), A=6, M=5); k += 1
    if green:
        for q in range(5): a = q / 5 * TAU + 0.3; e = u * math.cos(a) + v * math.sin(a); big_leaf(c, at - N * R * 0.02, e + N * 0.10, N, R * 1.05, R * 0.24, 'leaf', 'vein', bind, veins=0)


def tricerosa(c):
    colors(c, **{**FLO, 'horn': '#ffe9b0', 'leaf': '#2f8a4c', 'leaf2': '#4fae5a'}, skin='#2a5f74', spot='#1c4456', brow='#173a4a', p1='#a81c3c', p2='#cf2a48', p3='#e84a62', p4='#f67f8e', gold='#e8b23a')
    f = quadruped(c, 1.20, 1.22, 1.20, h=1.12, face=0.62, tris=7000); eye_pair(c, 0.224, -1.462, 1.580, 0.106, 0.64, '#f0b23a', brow='brow')
    frill(c, f, (0, 0.20, 0.10), FN, [(9, 0.32, 0.92, 0.40, 'p1', 1.40, 0.34, 0.34), (9, 0.30, 0.78, 0.36, 'p2', 1.22, 0.38, 0.26), (8, 0.27, 0.62, 0.31, 'p3', 1.02, 0.42, 0.16), (7, 0.23, 0.44, 0.24, 'p4', 0.80, 0.46, 0.05)])
    horns(c, f, 0.86, 0.34, 0.094, ring_='gold'); leaf_end(c, f, 5, 0.66, 0.19); rose_at(c, (0, 2.42, 1.10), (0, 0.45, 1), 0.27, ('p2', 'p3', 'p4'), 'rigid:Body4', green=False)
    leaf_back(c, f, (1.80, 1.52, 1.24, 0.96, 0.68, 0.40, 0.12, -0.16), 0.50, 0.15, seed=4, per=3, spread=0.62)
    for y, a, R in ((0.78, 0.0, 0.34), (0.22, 0.0, 0.40), (-0.24, 0.42, 0.28), (-0.24, -0.42, 0.28), (0.50, 0.72, 0.27), (0.50, -0.72, 0.27), (1.24, 0.0, 0.26)): p, n = f((0, y, 1.38), (math.sin(a), 0, math.cos(a))); w = f.w(p); rose_at(c, p + n * 0.02, n, R, ('p1', 'p2', 'p3', 'p4'), (lambda q, w=w: w), turns=4 if R > 0.3 else 3)
    for s in (1, -1): vine_leg(c, f, s, 'Foot'); vine_leg(c, f, s, 'Paw')


# ================================================================================================ the plate-back: the good china
CHI = dict(china='#fdfcf8', blue='#2a55b0', blue2='#6f96dc', gold='#e0ab3a', silver='#d5dbe2', tea='#a85a24', cream='#fbf6ea', dark='#26304a', cheek='#f2a3a8', nail='#e9edf4', mouth='#a83c4a', tongue='#ea7c86')


def sprig(c, at, n, size, color, bind, up=Z, n_=5):
    """A small painted flower."""
    N, u, v = frame(n, up); at = Vector(at)
    for k in range(n_): a = k / n_ * TAU + 0.3; e = u * math.sin(a) + v * math.cos(a); ball_at(c, at + e * size * 0.50, size * 0.34, color, bind, (1, 1.25, 0.12), 'brush', seg=9, rings=5, d=N)
    ball_at(c, at, size * 0.20, 'gold' if 'gold' in c.colors else color, bind, (1, 1, 0.25), 'heart', seg=8, rings=5, d=N)


def dinner_plate(c, at, up, n, R, bind, rim='blue', art=6, gold=False, thick=0.055):
    """A plate standing on its edge, painted on both sides."""
    at = Vector(at); N, u, v = frame(n, up); o = at + v * R * 0.82
    turned(c, o - N * thick, N, [(0.01, 0.0), (R * 0.55, 0.0), (R * 0.64, thick * 0.35), (R * 0.97, thick * 0.55), (R, thick), (R * 0.97, thick * 1.45), (R * 0.64, thick * 1.65), (R * 0.55, thick * 2), (0.01, thick * 2)], 'china', bind, seg=30, name='plate', sharp=60)
    for s in (1, -1):
        z = lambda q, s=s: N * s * (thick * (1.0 if q < 0.60 else 0.64 - 0.10 * (q - 0.64)))
        put(c.add(torus(R * 0.955, R * 0.030, 'rim', seg=32, ring=6), 'gold' if gold else rim, bind), o + z(0.95) * 0.70, N); put(c.add(torus(R * 0.60, R * 0.017, 'line', seg=28, ring=5), rim, bind), o + z(0.60) * 0.95, N)
        for k in range(art * 2): a = k / (art * 2) * TAU; e = u * math.sin(a) + v * math.cos(a); ball_at(c, o + e * R * 0.78 + z(0.78), R * (0.075 if k % 2 else 0.050), rim if k % 2 else 'blue2', bind, (1, 1.0, 0.22), 'dab', seg=8, rings=4, d=N)
        for k in range(art): a = k / art * TAU + 0.26; e = u * math.sin(a) + v * math.cos(a); c.add(sweep([o + e * R * 0.12 + z(0.3), o + e * R * 0.32 + z(0.3), o + e * R * 0.50 + z(0.3)], leaf(R * 0.085, 0.6), flat=0.22, up=N, ring=6, samples=2, name='brush'), rim if k % 2 == 0 else 'blue2', bind)
        ball_at(c, o + z(0.0), R * 0.095, 'gold' if gold else rim, bind, (1, 1, 0.22), 'heart', seg=10, rings=5, d=N)


def cup(c, at, up, R, H, bind, handle=True, tea=True, rim='blue', side=X, gold=False, foot=True):
    at = Vector(at); N, u, v = frame(up, Y); turned(c, at, N, [(R * 0.46, 0), (R * 0.50, H * 0.06), (R * 0.44, H * 0.12), (R * 0.72, H * 0.34), (R * 0.93, H * 0.68), (R * 1.02, H), (R * 0.95, H), (R * 0.85, H * 0.70), (0.01, H * 0.62)], 'china', bind, seg=30, name='cup', sharp=60)
    put(c.add(torus(R * 0.985, R * 0.035, 'rim', seg=32, ring=6), 'gold' if gold else rim, bind), at + N * H, N); put(c.add(torus(R * 0.60, R * 0.022, 'line', seg=28, ring=5), rim, bind), at + N * H * 0.24, N)
    if tea: ball_at(c, at + N * H * 0.74, R * 0.87, 'tea', bind, (1, 1, 0.03), 'tea', seg=24, rings=4, d=N)
    if handle: s = Vector(side); c.add(sweep([at + s * R * 0.88 + N * H * 0.76, at + s * R * 1.42 + N * H * 0.86, at + s * R * 1.50 + N * H * 0.50, at + s * R * 0.72 + N * H * 0.32], [R * 0.085, R * 0.075, R * 0.075, R * 0.065], ring=8, samples=6, name='handle'), 'gold' if gold else 'china', bind)


def table_spoon(c, at, d, face, L, bind, fork=False, color='silver'):
    at, d = Vector(at), Vector(d).normalized(); N = Vector(face); N = (N - d * N.dot(d)).normalized(); u = d.cross(N); c.add(sweep([at - d * 0.04, at + d * L * 0.40, at + d * L * 0.66], [L * 0.060, L * 0.036, L * 0.045], flat=0.55, up=N, ring=8, samples=3, name='stem'), color, bind)
    if fork:
        c.add(sweep([at + d * L * 0.62, at + d * L * 0.74], [L * 0.05, L * 0.105], flat=0.30, up=N, ring=10, samples=3, name='fork'), color, bind)
        for k in (-1, 0, 1): c.add(sweep([at + d * L * 0.72 + u * k * L * 0.080, at + d * L * 0.90 + u * k * L * 0.095, at + d * L * 1.06 + u * k * L * 0.085], [L * 0.026, L * 0.024, 0.004], ring=6, samples=2, name='tine'), color, bind)
    else: put(c.add(orb(L * 0.20, 'bowl', seg=14, rings=8, scale=(0.66, 0.24, 1.0)), color, bind), at + d * L * 0.82, d)


def plated(c, f, rows, x=0.13, lean=0.24, gold=False, art=6, rim='blue'):
    """Plates in two rows, left and right by turns: rows = [(y, radius)]."""
    for k, (y, R) in enumerate(rows): s = 1 if k % 2 else -1; p, n = f((0, y, 1.35), (x * 1.6 * s, 0, 1)); w = f.w(p); dinner_plate(c, p - n * 0.02, (lean * s * 0.6, 0.10, 1), (1, 0.16 * s, 0), R, (lambda q, w=w: w), gold=gold, art=art, rim=rim)


def cutlery(c, f, n, L, forks=False):
    for k in range(n):
        for s in (1, -1): y = 2.42 - 0.26 * k; p, nn = f((0, y, 1.04), (0.9 * s, 0, 0.75)); table_spoon(c, p, (0.95 * s, 0.35, 0.75), (0, 1, -0.2), L * (1 - 0.06 * k), 'rigid:Body4', fork=forks and k % 2 == 0)


def painted(c, f, rows, size, color='blue'):
    for k, (y, a) in enumerate(rows):
        for s in (1, -1): p, n = f((0, y, 1.32), (math.sin(a) * s, 0, math.cos(a))); sprig(c, p, n, size * (0.85 + 0.3 * rnd(k, 2)), color, f.w)


def tendril(c, f, s, pts, r=0.022, color='blue', leaves=True):
    """A painted vine on the glaze: pts = [(y, angle)]."""
    P = []
    for (y, a), (y2, a2) in zip(pts, pts[1:]):
        for k in range(4): t = k / 4; p, n = f((0, lerp(y, y2, t), 1.32), (math.sin(lerp(a, a2, t)) * s, 0, math.cos(lerp(a, a2, t)))); P.append((p + n * 0.002, n))
    c.add(sweep([p for p, _ in P], [r * 0.5, r, r, r * 0.5], flat=0.4, up=P[0][1], ring=6, samples=2, name='brush'), color, f.w)
    for k in range(2, len(P) - 1, 3):
        p, n = P[k]; d = (P[k + 1][0] - p).normalized(); u = d.cross(n)
        for e in (1, -1): c.add(sweep([p, p + (d * 0.6 + u * e) * r * 2.6, p + (d * 0.9 + u * e) * r * 5.0], leaf(r * 1.5, 0.45), flat=0.25, up=n, ring=6, samples=2, name='brush'), 'blue2' if e > 0 else color, f.w)


def sippling(c):
    colors(c, **CHI, skin='#9fc3ec', shell='#fdfcf8', shell2='#eef2f8', speck='#2a55b0', beak='#d9c79a')
    f = baby(c, '#2f4a7a', snout=0.13); on_ = egg(c, spots=None, seed=7, n=13, R=1.03); paws(c, 0.44)
    # half egg, half teacup: a handle has already grown on it, and somebody has painted it
    c.add(sweep([(0.92, 0.05, 0.40), (1.30, 0.05, 0.48), (1.42, 0.05, 0.20), (1.12, 0.05, -0.02), (0.86, 0.05, 0.08)], [0.075, 0.070, 0.070, 0.065, 0.075], ring=9, samples=6, name='handle'), 'shell', PB, anchor=(0, 0, 0.3))
    for k in range(8): a = k / 8 * TAU + 0.24; p, nn = on_(a, 0.20); sprig(c, p, nn, 0.13, 'speck', PB); p, nn = on_(a + TAU / 16, 0.22); ball_at(c, p, 0.042, 'blue2', PB, (1, 1, 0.3), 'dab', anchor=(0, 0, 0.3), seg=8, rings=4, d=nn)
    for k, (y, R) in enumerate(((-0.05, 0.20), (0.34, 0.27), (0.68, 0.21))): dinner_plate(c, (0.05 * (1 if k % 2 else -1), y, 1.50 - 0.10 * k * k), (0, 0.35 * k, 1), (1, 0, 0), R, TOP if k < 2 else 'near:Head', art=5, thick=0.040)
    c.add(sweep([(0, -0.90, 0.64), (0, -1.04, 0.58), (0, -1.06, 0.48)], [0.115, 0.080, 0.01], flat=0.85, up=Z, ring=12, samples=4, name='beak'), 'beak', BLOB)
    c.add(sweep([(0, 0.95, 0.60), (0, 1.24, 0.66), (0, 1.44, 0.90)], [0.20, 0.12, 0.02], ring=12, samples=5, name='tail'), 'skin', PB, anchor=(0, 0.7, 0.45))


SH = dict(HC=(0, -1.20, 1.24), drop=-0.10, neckr=0.30)


def cuppasaur(c):
    colors(c, **CHI, skin='#8ab2e6', spot='#5f8acb', beak='#d9c79a')
    f = quadruped(c, 0.96, 1.0, 1.0, arch=0.10, h=1.16, face=0.56, **SH); eye_pair(c, 0.232, -1.44, 1.37, 0.146, 0.62, '#2f4a7a')
    plated(c, f, ((1.36, 0.19), (0.98, 0.26), (0.56, 0.32), (0.12, 0.30), (-0.30, 0.24)), art=5); cutlery(c, f, 2, 0.40); freckles(c, f, ((0.80, 1.1), (0.45, 1.35), (0.10, 1.1), (-0.2, 1.35)), 'spot', 0.075)
    cup(c, f.H(0.02, 0.06, 0.30), (0.10, 0.12, 1), 0.27, 0.36, HD, side=(1, 0.1, 0))      # its helmet, and it is never quite empty


def stegosaucer(c):
    colors(c, **CHI, skin='#5f8ed8', spot='#3f69b4', brow='#33589c', beak='#d9c79a')
    f = quadruped(c, 1.04, 1.06, 1.08, arch=0.14, h=1.06, face=0.58, **SH); eye_pair(c, 0.212, -1.42, 1.355, 0.122, 0.62, '#c8821e', brow='brow')
    plated(c, f, ((1.62, 0.18), (1.30, 0.25), (0.94, 0.34), (0.52, 0.42), (0.10, 0.40), (-0.28, 0.30), (-0.62, 0.21)), art=6); cutlery(c, f, 2, 0.52, forks=True); painted(c, f, ((0.86, 1.05), (0.46, 1.3), (0.08, 1.05), (-0.26, 1.3)), 0.16, 'china')
    for s in (1, -1): put(c.add(torus(0.215 * 1.06, 0.030, 'saucer', seg=22, ring=6), 'china', 'rigid:Foot.' + ('L' if s > 0 else 'R')), (0.50 * s, 0.62, 0.22), Z); put(c.add(torus(0.205 * 1.06, 0.030, 'saucer', seg=22, ring=6), 'china', 'rigid:Paw.' + ('L' if s > 0 else 'R')), (0.485 * s, -0.57, 0.22), Z)
    for k in range(3): dinner_plate(c, f.H(0, 0.22 - 0.16 * k, 0.26 - 0.02 * k), (0, 0.5 - 0.35 * k, 1), (1, 0, 0), 0.10 + 0.02 * k, HD, art=4, thick=0.030)


def delftadon(c):
    colors(c, **CHI, skin='#2f58b8', spot='#24469a', brow='#1b3680', beak='#e6d3a0')
    f = quadruped(c, 1.12, 1.12, 1.14, arch=0.18, h=1.02, face=0.60, **SH); eye_pair(c, 0.206, -1.41, 1.350, 0.112, 0.62, '#e8a42a', brow='brow')
    plated(c, f, ((1.86, 0.17), (1.56, 0.24), (1.22, 0.34), (0.82, 0.45), (0.38, 0.52), (-0.06, 0.46), (-0.44, 0.34), (-0.76, 0.22)), art=7); cutlery(c, f, 3, 0.58, forks=True)
    for s in (1, -1): tendril(c, f, s, ((1.55, 1.0), (1.20, 1.35), (0.85, 0.85), (0.50, 1.35), (0.15, 0.85), (-0.20, 1.30), (-0.52, 0.90)), 0.026, 'china')
    painted(c, f, ((1.02, 1.12), (0.68, 1.15), (0.33, 1.12), (-0.02, 1.12), (-0.36, 1.12)), 0.17, 'china'); cup(c, f.H(0, 0.10, 0.27), (0, 0.16, 1), 0.23, 0.30, HD, side=(0, 1, 0.1))
    for s in (1, -1):
        for F, y in (('Foot', 0.60), ('Paw', -0.57)): S = 'L' if s > 0 else 'R'; [put(c.add(torus(0.232 - 0.004 * k, 0.018, 'band', seg=22, ring=5), 'china', 'rigid:%s.%s' % (F, S)), (0.495 * s, y, 0.20 + 0.075 * k), Z) for k in (0, 1)]


def porcelarch(c):
    colors(c, **CHI, skin='#fdfdfb', spot='#dfe8f6', brow='#1f3f92', beak='#e6c46a', deep='#1f3f92')
    f = quadruped(c, 1.22, 1.22, 1.24, arch=0.22, h=1.04, face=0.62, belly='deep', tris=7000, **SH); eye_pair(c, 0.210, -1.42, 1.355, 0.108, 0.62, '#e8b23a', brow='brow')
    plated(c, f, ((2.02, 0.17), (1.74, 0.24), (1.42, 0.35), (1.02, 0.48), (0.54, 0.60), (0.04, 0.56), (-0.40, 0.42), (-0.76, 0.27)), gold=True, art=8, rim='deep'); cutlery(c, f, 3, 0.70, forks=True)
    for s in (1, -1): tendril(c, f, s, ((1.85, 1.0), (1.45, 1.40), (1.05, 0.85), (0.68, 1.40), (0.30, 0.80), (-0.08, 1.40), (-0.42, 0.85), (-0.68, 1.2)), 0.030, 'deep')
    painted(c, f, ((1.25, 1.12), (0.86, 1.15), (0.48, 1.10), (0.10, 1.10), (-0.26, 1.12), (-0.58, 1.05)), 0.19, 'deep')
    # the lid of the great teapot for a crown, and the spout in front of it
    at = f.H(0, 0.10, 0.30); N = Vector((0, 0.10, 1)).normalized(); turned(c, at - N * 0.03, N, [(0.30, 0), (0.33, 0.03), (0.30, 0.07), (0.24, 0.14), (0.13, 0.20), (0.055, 0.22), (0.05, 0.26), (0.01, 0.27)], 'china', HD, seg=30, name='lid', sharp=60); put(c.add(torus(0.322, 0.028, 'rim', seg=30, ring=6), 'gold', HD), at, N); ball_at(c, at + N * 0.30, 0.080, 'gold', HD, name='knob', seg=14, rings=9)
    for k in range(8): a = k / 8 * TAU; e = Vector((math.cos(a), math.sin(a), 0)); ball_at(c, at + e * 0.225 + N * 0.115, 0.048, 'deep' if k % 2 else 'blue2', HD, (1, 1.2, 0.25), 'dab', seg=9, rings=5, d=e * 0.7 + N)
    for s in (1, -1):
        for F, y in (('Foot', 0.60), ('Paw', -0.57)):
            S = 'L' if s > 0 else 'R'; [put(c.add(torus(0.252 - 0.004 * k, 0.022, 'band', seg=24, ring=6), 'gold' if k != 1 else 'deep', 'rigid:%s.%s' % (F, S)), (0.495 * s, y, 0.18 + 0.075 * k), Z) for k in (0, 1, 2)]
        p, n = f((0.0, 0.62, 1.25), (1.0 * s, 0, 0.05)); cup(c, p + n * 0.02 - Z * 0.02, (0.55 * s, 0, 1), 0.15, 0.20, f.w, side=(0, 1, 0), gold=True)     # guests may come at any time


DN = {'q': 'mon-big-quaddino', 'l': 'mon-big-longdino', 'j': 'mon-big-jawdino', 'h': HN}
DESIGNS = {
    'resnip': ('h', resnip), 'ambite': ('j', ambite), 'gnashock': ('j', gnashock), 'voltooth': ('j', voltooth), 'tyramber': ('j', tyramber),
    'necklet': ('h', necklet), 'mufflong': ('l', mufflong), 'scarvosaur': ('l', scarvosaur), 'purladon': ('l', purladon), 'brontowool': ('l', brontowool),
    'budhorn': ('h', budhorn), 'frillip': ('q', frillip), 'tripetal': ('q', tripetal), 'dahliatops': ('q', dahliatops), 'tricerosa': ('q', tricerosa),
    'sippling': ('h', sippling), 'cuppasaur': ('q', cuppasaur), 'stegosaucer': ('q', stegosaucer), 'delftadon': ('q', delftadon), 'porcelarch': ('q', porcelarch),
}
if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, DN[source] + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
