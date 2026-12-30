"""The four families of Pagewood (dex 272-291). Same tools and usage as designs.py:
python library.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from park import *

# ================================================================================================ leaves
MAPLE_L = ((0, 0), (0.09, 0.05), (0.40, 0.00), (0.33, 0.16), (0.60, 0.34), (0.39, 0.42), (0.44, 0.66), (0.17, 0.60), (0, 1.0))
OAK_L = ((0, 0), (0.09, 0.10), (0.24, 0.17), (0.15, 0.29), (0.33, 0.41), (0.19, 0.52), (0.31, 0.66), (0.17, 0.75), (0.16, 0.92), (0, 1.0))
BEECH_L = ((0, 0), (0.17, 0.14), (0.27, 0.36), (0.25, 0.58), (0.14, 0.82), (0, 1.0))
SHAPES = dict(maple=MAPLE_L, oak=OAK_L, beech=BEECH_L)


def lf(c, at, d, face, S, color, bind, anchor=None, kind='maple', fold=0.30, curl=0.10, thick=0.020, vein=None):
    """One leaf: folded along its rib, its tip bent over. `face` is the side that shows."""
    at, d, n = Vector(at), Vector(d).normalized(), Vector(face); n = n - d * n.dot(d); n = n.normalized() if n.length > 1e-3 else d.orthogonal().normalized(); u = d.cross(n); prof = SHAPES[kind]; VV, FF, up = [], [], 0.0
    P = lambda x, t: at + d * t * S + u * x * S + n * (-abs(x) * fold - curl * t * t) * S
    for x, t in prof: up = max(up, t); VV += [P(0, up), P(x, t), P(-x, t)]
    for i in range(len(prof) - 1):
        a, b = i * 3, i * 3 + 3
        for q in (((a, b, b + 1, a + 1)), ((a, a + 2, b + 2, b))):
            if i == 0: q = tuple(v for v in q if v not in (a + 1, a + 2))
            if i == len(prof) - 2: q = tuple(v for v in q if v not in (b + 1, b + 2))
            if len(q) > 2: FF.append(q)
    m = len(VV); VV = VV + [p - n * 0.012 for p in VV]; FF = FF + [tuple(m + v for v in reversed(q)) for q in FF]   # its back: the same leaf, a hair behind
    c.add(mesh_obj('leaf', VV, FF, smooth_shade=False), color, bind, anchor=anchor if anchor is not None else at)
    if vein: c.add(sweep([at - d * S * 0.16 + n * thick, at + d * S * 0.3 + n * thick, P(0, 0.86) + n * thick], [S * 0.030, S * 0.026, S * 0.008], ring=5, samples=2, name='rib'), vein, bind, anchor=anchor if anchor is not None else at)


REDS = ('l1', 'l2', 'l3', 'l4')      # dark red, red, orange, gold


def leaf_tail(c, P, R, rows, per, S, seed=0.0, bind=HIPS, anchor=HIP, kinds=('maple', 'oak'), prof=None, core='wood', shift=0.0, vein=False):
    """A tail that is a tree in October: leaves in rings round a bough, dark at the root, gold at the tip."""
    path = [Vector(p) for _, p in spline(P, 12)]; m = len(path) - 1; prof = prof or (lambda t: 0.42 + 0.58 * math.sin(math.pi * min(1, t * 1.15 + 0.10)) ** 0.8); c.add(sweep(P, [R * 0.30, R * 0.34, R * 0.30, R * 0.22, 0.03][-max(2, len(P)):] if len(P) <= 5 else R * 0.28, ring=9, samples=6, name='bough'), core, bind, anchor=anchor)
    for j in range(rows):
        t = (j + 0.2) / rows; i = min(m - 1, int(t * m)); p = path[i]; d = (path[i + 1] - path[max(0, i - 1)]).normalized(); N, u, v = frame(d, up=Y); q = prof(t); k = max(3, round(per * q))
        for g in range(k):
            a = (g + 0.5 * (j % 2)) / k * TAU + rnd(j, seed) * 0.5; e = u * math.cos(a) + v * math.sin(a); w = t + (rnd(g + j * 13, seed) - 0.5) * 0.45 + shift; col = REDS[max(0, min(3, int(w * 4)))]; lf(c, p + e * R * q * 0.55, e * 0.62 + d * 0.88, e * 0.85 - d * 0.45, S * (0.75 + 0.45 * rnd(g * 3 + j, seed + 2)) * (0.72 + 0.28 * q), col, bind, anchor, kinds[(g + j) % len(kinds)], vein='wood' if vein and (g + j) % 3 == 0 else None)
    p, d = path[m], (path[m] - path[m - 1]).normalized(); N, u, v = frame(d, up=Y)
    for g in range(4): a = g / 4 * TAU + 0.4; lf(c, p - d * S * 0.2, d + (u * math.cos(a) + v * math.sin(a)) * 0.45, u * math.cos(a) + v * math.sin(a), S * 1.05, 'l4', bind, anchor, kinds[0])


def leaf_collar(c, z, rx, ry, n, S, bind=NECK, anchor=NK, down=0.55, cols=REDS, seed=0.0, kinds=('maple', 'oak'), y=0.06, arc=math.pi):
    for k in range(n): a = -arc + (k + 0.5) / n * 2 * arc; d = Vector((math.sin(a), -math.cos(a), 0)); lf(c, Vector((d.x * rx, y + d.y * ry, z)), d - Z * down, d * down + Z, S * (0.85 + 0.35 * rnd(k, seed)), cols[int(rnd(k, seed + 1) * len(cols)) % len(cols)], bind, anchor, kinds[k % len(kinds)])


def acorn_cap(c, at, up, R, h, bind, anchor=None, color='cap', scale='cap2', rows=5, stalk=0.20, lean=(0.05, 0.05)):
    """The scaly little hat of an acorn."""
    at = Vector(at); N, u, v = frame(up, up=Y); prof = [(R * 0.80, -h * 0.10), (R, -h * 0.05), (R * 1.03, h * 0.08), (R * 0.95, h * 0.35), (R * 0.76, h * 0.66), (R * 0.42, h * 0.92), (0.01, h)]; turned(c, at, N, prof, color, bind, anchor, seg=26, name='cap', sharp=70)
    for j in range(rows):
        t = j / rows; q = (R * 1.02, R * 0.985, R * 0.87, R * 0.69, R * 0.42)[min(4, int(t * 5))]; z = h * (0.06, 0.26, 0.48, 0.70, 0.88)[min(4, int(t * 5))]; k = max(6, round(q / R * 17))
        for g in range(k): a = (g + 0.5 * (j % 2)) / k * TAU; e = u * math.cos(a) + v * math.sin(a); n = (e * (1 - t * 0.85) + N * (0.15 + t * 0.95)).normalized(); ball_at(c, at + e * q + N * z, R * 0.155, scale, bind, (1.05, 1.05, 0.42), 'scale', anchor=anchor, seg=7, rings=4, d=n)
    if stalk: c.add(sweep([at + N * h * 0.94, at + N * (h + stalk * 0.6), at + N * (h + stalk) + u * lean[0] + v * lean[1]], [R * 0.12, R * 0.085, R * 0.11], ring=8, samples=4, name='stalk'), 'wood', bind, anchor=anchor)


def chestnut(c, at, d, r, bind, anchor=None, glow=False):
    """A shining chestnut with its pale patch."""
    at = Vector(at); N, u, v = frame(d, up=Y); ball_at(c, at, r, 'nut', bind, (1.05, 0.96, 0.92), 'nut', anchor=anchor, seg=13, rings=9, d=N); ball_at(c, at - N * r * 0.55, r * 0.66, 'pale', bind, (1, 1, 0.62), 'patch', anchor=anchor, seg=11, rings=6, d=N); c.add(sweep([at + N * r * 0.80, at + N * r * 1.22], [r * 0.24, 0.006], ring=6, samples=2, name='tip'), 'pale', bind, anchor=anchor)
    if glow: c.add(sweep([at + N * r * 0.75 + u * r * 0.5, at + N * r * 0.95, at + N * r * 0.75 - u * r * 0.5], [0.004, r * 0.13, 0.004], ring=5, samples=3, name='split'), 'glow', bind, anchor=anchor)


def burr(c, at, d, r, bind, anchor=None, n=46, L=0.42, half=False, color='burr', seed=0.0):
    """The prickly coat of a chestnut."""
    at = Vector(at); N = Vector(d).normalized(); ball_at(c, at, r, color, bind, name='burr', anchor=anchor, seg=13, rings=9)
    for q in fib(n, seed):
        if half and q.dot(N) < -0.05: continue
        c.add(sweep([at + q * r * 0.88, at + q * r * (1 + L) + N * r * 0.05], [r * 0.10, 0.004], ring=4, samples=1, name='prickle'), 'burr2', bind, anchor=anchor)


# ================================================================================================ squirrels of October
SQ = dict(inner='#f0b79a', nose='#5a2a26', dark='#3a211c', cheek='#ef9076', tooth='#fffaf0', wood='#6e4426', cap='#8a5a30', cap2='#a8743e', nut='#7c3218', pale='#e6c492', burr='#8f9a3c', burr2='#b6b650', l1='#9c2618', l2='#c93c1c', l3='#ea7a1c', l4='#f6b62c', glow='#ffd25a', gold='#e9b23a', gem='#ffb02e', leaf='#7f8f34')


def sq_ear(c, s, b, at=(0.33, 0.06, 2.78), L=0.36, tuft=0.26, bind=HEAD, anchor=HA, w=0.125, color='fur'):
    e = Vector((at[0] * s * b, at[1], at[2])); d = Vector((0.34 * s, 0.05, 1)).normalized(); c.add(sweep([e - d * 0.08, e + d * L * 0.45, e + d * L], [w * b * 0.95, w * b, 0.022], flat=0.50, up=(0.35 * s, -1, 0), ring=12, samples=5, name='ear'), color, bind, anchor=anchor); c.add(sweep([e + FRONT * 0.045 + d * 0.02, e + d * L * 0.45 + FRONT * 0.052, e + d * L * 0.84 + FRONT * 0.012], [w * 0.50 * b, w * 0.60 * b, 0.010], flat=0.35, up=(0.35 * s, -1, 0), ring=9, samples=4, name='ear_in'), 'inner', bind, anchor=anchor)
    for k in range(3 if tuft else 0): o = e + d * L * (0.90 - 0.06 * k); curl(c, [o, o + d * tuft * 0.5 + Vector((0.03 * (k - 1), 0.02, 0)), o + d * tuft * (1.0 - 0.15 * k) + Vector((0.08 * (k - 1) + 0.05 * s, 0.05, 0))], 0.040, 'tuft', bind, anchor, up=FRONT, n=3)


def sq_head(c, iris='#4a2a1a', big=1.0, cheeks=1.0, tuft=0.26, brow=None, eye=0.142, lid=None, L=0.36, whisk=3):
    b = big; ce = Vector((0, 0.05, 2.47)); rad = (0.50 * b, 0.49 * b, 0.46 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=15); c.add(sweep([(0, -0.25 * b, 2.40), (0, -0.50 * b, 2.33), (0, -0.63 * b, 2.32)], [0.34 * b, 0.215 * b, 0.13 * b], flat=0.90, up=Z, ring=16, samples=4, name='snout'), 'fur', HEAD); ball_at(c, (0, -0.70 * b, 2.405), 0.066 * b, 'nose', HEAD, (1.35, 0.8, 0.85), 'nose', seg=12, rings=8)
    for s in (1, -1):
        ball_at(c, (0.20 * s * b * cheeks ** 0.75, -0.44 * b, 2.245), 0.185 * b * cheeks, 'cream', HEAD, (1.05, 0.95, 0.92), 'cheek_bag', seg=18, rings=11); ball_at(c, on(ce, rad, 0.98 * s, -0.16 + 0.10 * (cheeks - 1), 0.99), 0.090, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.8 * s, -0.56, -0.1)); sq_ear(c, s, b, L=L, tuft=tuft)
        c.add(lay(outline([(-0.034, -0.10), (0.034, -0.10), (0.040, 0.03), (-0.040, 0.03)], 0.030, 'tooth', bevel=0.008), Vector((0.040 * s * b, -0.655 * b, 2.215)), X, Z, FRONT), 'tooth', HEAD)
        c.add(sweep([(0, -0.700 * b, 2.33), (0.05 * s * b, -0.690 * b, 2.265), (0.15 * s * b, -0.640 * b, 2.250)], [0.011, 0.015, 0.005], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        for k in range(whisk): p = Vector((0.19 * s * b * cheeks, -0.62 * b, 2.29 - 0.04 * k)); c.add(sweep([p, p + Vector((0.18 * s, -0.02, 0.06 - 0.05 * k)), p + Vector((0.36 * s, 0.05, 0.06 - 0.10 * k))], [0.009, 0.007, 0.003], ring=4, samples=2, name='whisker'), 'dark', HEAD)
        if brow: c.add(sweep([(0.09 * s * b, -0.475 * b, 2.735), (0.24 * s * b, -0.445 * b, 2.80), (0.39 * s * b, -0.31 * b, 2.75)], [0.026, 0.055, 0.013], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
    new_eyes(c, (0.225 * b, -0.425 * b, 2.590), eye, 0.40, iris, big=0.92, lid=lid)
    return ce, rad


def sq_body(c, big=1.0, r=0.19, paw=0.21, wide=0.82, cuff=None):
    frog_base(c, 'fur', 'cream', wide=wide); c.scale((1.02 * big, 1.05 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='fur', r=r, paw=paw, foot='fur', cuff=cuff, claws='dark', clawr=0.026)
    for s, side in ((1, 'L'), (-1, 'R')):
        for k in range(3): ball_at(c, ((0.235 + 0.115 * k) * s, -0.215, 0.085), 0.072, 'cream', 'near:Foot.' + side, (1, 1.15, 0.95), 'toe', seg=9, rings=7)


def tail_path(L=1.0, x=0.10, back=0.0): return [(0, 0.40, 0.92), (x, 0.86 + back, 0.72), (x * 2.2, 1.12 + back, 1.05 + 0.25 * L), (x * 2.4, 0.98 + back, 1.35 + 0.95 * L), (x * 3.4, 1.22 + back, 1.40 + 1.55 * L)]


def conkit(c):
    colors(c, **SQ, fur='#c8662e', cream='#fbe9c8', tuft='#8a3c1a')
    chicken_ball(c, 'fur'); eyes(c, *HEN_EYES, iris='#4a2a1a', big=0.90); f = ball_skin(c)
    ball_at(c, (0, -0.34, 0.44), 0.56, 'cream', BLOB, (1.04, 0.98, 0.74), 'belly', seg=20, rings=12); ball_at(c, (0, -0.885, 0.63), 0.075, 'nose', BLOB, (1.35, 0.75, 0.85), 'nose')
    for s in (1, -1):
        ball_at(c, (0.135 * s, -0.80, 0.50), 0.155, 'cream', BLOB, (1.05, 0.8, 0.85), 'muzzle', seg=14, rings=9); c.add(lay(outline([(-0.040, -0.11), (0.040, -0.11), (0.046, 0.03), (-0.046, 0.03)], 0.032, 'tooth', bevel=0.008), Vector((0.046 * s, -0.915, 0.435)), X, Z, FRONT), 'tooth', BLOB); p, n = f(0.98 * s, -0.36); ball_at(c, p, 0.10, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=n)
        sq_ear(c, s, 1.0, (0.58, 0.02, 1.30), 0.40, 0.24, TOP, (0.4 * s, 0, 1.3), w=0.15); ball_at(c, (0.60 * s, -0.66, 0.30), 0.145, 'fur', PF, (0.9, 1.1, 0.95), 'paw', seg=13); ball_at(c, (0.40 * s, -0.46, 0.10), 0.19, 'fur', PB, (0.95, 1.40, 0.60), 'foot', seg=14)
    acorn_cap(c, (0, -0.10, 1.36), (0.02, -0.24, 1), 0.70, 0.44, TOP, (0, 0, 1.4), stalk=0.22); lf(c, (0.05, -0.20, 1.92), (0.75, -0.25, 0.42), (-0.2, -0.45, 1), 0.44, 'l3', TOP, (0, 0, 1.45), 'oak', vein='wood')
    leaf_tail(c, [(0, 0.74, 0.40), (0.06, 1.02, 0.44), (0.12, 1.16, 0.82), (0.16, 1.10, 1.22), (0.24, 1.24, 1.52)], 0.27, 8, 9, 0.38, seed=1, bind=PB, anchor=(0, 0.7, 0.45))


def chestnip(c):
    colors(c, **SQ, fur='#bd5826', cream='#fbe7c4', tuft='#7c3216')
    sq_body(c, 0.98); sq_head(c, cheeks=1.62, tuft=0.24, eye=0.138); c.scale(1.0, (0, 0, 0))
    # half a chestnut's coat for a hat, with the chestnuts still in it
    at = Vector((0, 0.10, 2.92)); turned(c, at, (0, 0.06, 1), [(0.38, -0.06), (0.43, 0.02), (0.41, 0.16), (0.36, 0.22), (0.30, 0.20), (0.01, 0.16)], 'burr', HEAD, HA, seg=22, name='shell', sharp=70)
    for k in range(34): a = k * 2.4; z = 0.02 + 0.16 * rnd(k, 3); e = Vector((math.cos(a), math.sin(a), 0.15 + 0.5 * z)); c.add(sweep([at + Vector((e.x * 0.40, e.y * 0.40, z)), at + Vector((e.x * 0.58, e.y * 0.58, z + 0.06 * rnd(k, 5)))], [0.030, 0.004], ring=4, samples=1, name='prickle'), 'burr2', HEAD, anchor=HA)
    for x, y, r, d in ((0.02, -0.12, 0.165, (0.1, -0.6, 1)), (-0.16, 0.10, 0.145, (-0.5, 0.1, 1)), (0.17, 0.13, 0.150, (0.5, 0.2, 1))): chestnut(c, at + Vector((x, y, 0.28)), d, r, HEAD, HA)
    # a satchel strap of leaves, and one chestnut always at hand
    leaf_collar(c, 2.00, 0.36, 0.36, 9, 0.34, seed=2); B, an = arm(-1, 'R'); chestnut(c, (-1.70, -0.13, 1.90), (0.1, -0.35, 1), 0.190, B, an)
    leaf_tail(c, tail_path(0.80, 0.13), 0.44, 13, 9, 0.50, seed=2, shift=-0.08)


def russetail(c):
    colors(c, **SQ, fur='#b04a1e', cream='#fae5c2', tuft='#742a12')
    sq_body(c, 1.06, r=0.205, paw=0.225); sq_head(c, '#7a4a16', big=1.04, cheeks=1.08, tuft=0.38, brow='tuft', L=0.42)
    leaf_collar(c, 2.02, 0.40, 0.40, 13, 0.42, seed=3); leaf_collar(c, 2.07, 0.33, 0.33, 9, 0.32, seed=5, cols=('l3', 'l4'))
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(8): a = k / 8 * TAU; m = Vector((0, math.cos(a), math.sin(a))); lf(c, Vector((1.26 * s, 0.17, 1.83)) + m * 0.19, Vector((0.9 * s, 0, 0)) + m * 0.34, m, 0.30, REDS[(k + (s < 0)) % 4], B, an, 'beech')
    for k in range(5): a = (k - 2) * 0.5; lf(c, Vector((math.sin(a) * 0.20, 0.02 + 0.10 * abs(k - 2), 2.90)), Vector((math.sin(a) * 0.8, 0.10, 1)), FRONT, 0.36 - 0.04 * abs(k - 2), ('l3', 'l4', 'l2')[k % 3], HEAD, HA, 'maple' if k == 2 else 'oak', vein='wood')
    leaf_tail(c, tail_path(1.12, 0.17, 0.05), 0.60, 17, 10, 0.58, seed=3)


def bark_plate(c, at, n, w, h, bind, anchor=None, up=Z, color='wood', edge='cap2', roll=0.0, curlr=0.16):
    """A piece of bark, bent, with ridges along it."""
    at = Vector(at); N, u, v = frame(n, up); VV, FF, A, H = [], [], 8, 4
    for i in range(A + 1):
        for j in range(H + 1): x, y = (i / A * 2 - 1), (j / H * 2 - 1); VV.append(at + u * x * w + v * (y * h * (1 - 0.22 * x * x + 0.10 * (rnd(i, w * 9) - 0.5))) + N * (curlr * (1 - x * x) + (0.030 if i % 2 else 0)))
    for i in range(A):
        for j in range(H): q = i * (H + 1) + j; FF.append((q, q + H + 1, q + H + 2, q + 1))
    ob = mesh_obj('bark', VV, FF, smooth_shade=False); mod(ob, 'SOLIDIFY', thickness=0.055, offset=0); c.add(ob, color, bind, anchor=anchor)


def autumnace(c):
    colors(c, **SQ, fur='#9a3a18', cream='#f8e0ba', tuft='#5c1f10', ember='#ff9a2a')
    sq_body(c, 1.14, r=0.225, paw=0.255, wide=0.90); sq_head(c, '#d8861e', big=1.08, cheeks=1.0, tuft=0.44, brow='l4', L=0.44)
    leaf_collar(c, 2.02, 0.46, 0.46, 15, 0.50, seed=4); leaf_collar(c, 2.08, 0.38, 0.38, 11, 0.38, seed=6, cols=('l3', 'l4'))
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for a in (0.4, 2.5, 4.6): m = Vector((0, math.cos(a), math.sin(a))); bark_plate(c, Vector((1.30 * s, 0.17, 1.83)) + m * 0.20, m, 0.17, 0.24, B, an, up=X, curlr=0.07)
        Bs, ans = shoulder(s, side); acorn_cap(c, (0.66 * s, 0.15, 1.96), (0.62 * s, -0.10, 1), 0.33, 0.24, Bs, ans, stalk=0.10); p, n = torso(c, 0.62 * s, 1.18); chestnut(c, p + n * 0.05, n, 0.115, TORSO, CHEST, glow=True)
        for k in range(3): a = (k - 1) * 0.45; d = Vector((0.95 * s, -0.42, math.sin(a) * 0.7)).normalized(); p = Vector((1.72 * s, 0.05, 1.83 + 0.18 * math.sin(a))); c.add(sweep([p, p + d * 0.24, p + d * 0.40 - Y * 0.05], [0.060, 0.045, 0.005], ring=6, samples=3, name='claw'), 'ember', B, anchor=an)
    for k in range(7): a = (k - 3) * 0.42; lf(c, Vector((math.sin(a) * 0.26, 0.04 + 0.07 * abs(k - 3), 2.90 - 0.02 * abs(k - 3))), Vector((math.sin(a) * 0.9, 0.12, 1)), FRONT, 0.46 - 0.05 * abs(k - 3), ('l4', 'l3', 'l2', 'l4')[abs(k - 3)], HEAD, HA, 'maple' if k == 3 else 'oak', vein='wood')
    chestnut(c, (0, -0.47, 2.90), (0, -0.4, 1), 0.085, HEAD, HA, glow=True); p, n = torso(c, 0, 1.18); chestnut(c, p + n * 0.05, n, 0.145, TORSO, CHEST, glow=True)
    leaf_tail(c, tail_path(1.28, 0.20, 0.10), 0.70, 19, 11, 0.64, seed=4, shift=0.05, vein=True)


def octoberon(c):
    colors(c, **SQ, fur='#852c12', cream='#f8e2bc', tuft='#46150c', ember='#ff9a2a', robe='#6a1a22')
    sq_body(c, 1.20, r=0.245, paw=0.275, wide=0.94, cuff='gold'); sq_head(c, '#ffb42a', big=1.12, cheeks=1.06, tuft=0.54, brow='l4', L=0.48, eye=0.138)
    # the mantle: three rows of leaves over a dark red cloak, an ermine of acorns
    f = cape(c, 1.96, 0.78, 1.45, 0.60, 'robe', 'l1', drop=0.60, hem='gold', hemr=0.050)
    for j in range(4):
        for k in range(11): a = math.pi + (k - 5 + 0.5 * (j % 2)) * 0.255; p, n = f(a, 0.16 + 0.22 * j); lf(c, p + n * 0.03, n * 0.42 - Z, n + Z * 0.3, 0.46, REDS[min(3, max(0, 3 - j + int(rnd(k + j * 11, 9) * 2)))], BACKB, AN, ('maple', 'oak')[(k + j) % 2])
    leaf_collar(c, 2.03, 0.52, 0.52, 17, 0.56, seed=5); leaf_collar(c, 2.10, 0.42, 0.42, 13, 0.42, seed=7, cols=('l3', 'l4'))
    # the crown: a wreath of twigs, golden leaves standing up, a chestnut that never stops roasting
    at = Vector((0, 0.08, 2.88))
    for g in range(2): loop(c, [at + Vector((math.cos(k / 30 * TAU) * (0.44 + 0.03 * math.sin(k * 1.3 + g * 2)), math.sin(k / 30 * TAU) * (0.43 + 0.03 * math.sin(k * 1.3 + g * 2)), 0.04 * math.cos(k * 1.3 + g * 3.1) + 0.02)) for k in range(30)], 0.042, 'wood', HEAD, HA, ring=7, name='wreath')
    for k in range(11): a = k / 11 * TAU - math.pi / 2; e = Vector((math.cos(a), math.sin(a), 0)); big = 1 if k in (0, 1, 10) else 0.8; lf(c, at + e * 0.44 + Z * 0.03, Z + e * 0.28, e, (0.60 if k == 0 else 0.46) * big, 'gold' if k % 2 == 0 else 'l3', HEAD, HA, 'maple' if k % 2 == 0 else 'oak', vein='wood'); q = (k + 0.5) / 11 * TAU - math.pi / 2; e = Vector((math.cos(q), math.sin(q), 0)); chestnut(c, at + e * 0.475 + Z * 0.05, e + Z * 0.5, 0.062, HEAD, HA) if k % 2 else None
    chestnut(c, at + Vector((0, -0.49, 0.03)), (0, -1, 0.5), 0.105, HEAD, HA, glow=True)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); Bs, ans = shoulder(s, side); burr(c, (0.70 * s, 0.15, 1.99), (0.6 * s, -0.1, 1), 0.27, Bs, ans, n=60, L=0.50, seed=s)
        for g in range(3): chestnut(c, Vector((0.70 * s, 0.15, 1.99)) + Vector((0.55 * s, -0.55 + 0.35 * g, 0.62)).normalized() * 0.27, (0.55 * s, -0.55 + 0.35 * g, 0.62), 0.105, Bs, ans, glow=True)
        c.add(sweep([(0.02 * s, -0.79, 2.25), (0.22 * s, -0.86, 2.16), (0.42 * s, -0.78, 2.18), (0.52 * s, -0.70, 2.30)], [0.035, 0.055, 0.040, 0.008], ring=8, samples=4, name='moustache'), 'cream', HEAD)
    for k in range(3): p, n = torso(c, 0, 1.70 - 0.27 * k); chestnut(c, p + n * 0.04, n, 0.100, TORSO, CHEST, glow=True)
    # the sceptre: a bough with an acorn of embers
    B, an = arm(-1, 'R'); o = Vector((-1.76, -0.16, 1.83)); u = Vector((0.80, -0.08, 0.60)).normalized(); w = u.cross(Y).normalized(); c.add(sweep([o - u * 1.10, o - u * 0.4 + w * 0.03, o + u * 0.3 - w * 0.03, o + u * 0.92], [0.050, 0.062, 0.055, 0.075], ring=8, samples=5, name='bough'), 'wood', B, anchor=an); q = o + u * 1.12; ball_at(c, q + u * 0.10, 0.19, 'ember', B, (0.92, 0.92, 1.25), 'acorn', anchor=an, seg=16, rings=11, d=u); c.add(sweep([q + u * 0.31, q + u * 0.44], [0.05, 0.006], ring=6, samples=2, name='tip'), 'glow', B, anchor=an); acorn_cap(c, q + u * 0.04, -u, 0.215, 0.17, B, an, rows=4, stalk=0)
    for k in range(5): a = k / 5 * TAU; e = w * math.cos(a) + Y * math.sin(a); lf(c, o + u * 0.86, e * 0.9 + u * 0.25, u, 0.36, ('l2', 'l4', 'l3')[k % 3], B, an, 'oak')
    leaf_tail(c, tail_path(1.42, 0.26, 0.16), 0.80, 20, 12, 0.70, seed=5, shift=0.10, vein=True); leaf_tail(c, [(0, 0.44, 0.90), (-0.30, 0.95, 0.66), (-0.78, 1.20, 1.00), (-0.98, 1.16, 1.62), (-1.24, 1.30, 2.12)], 0.50, 12, 10, 0.54, seed=8)


# ================================================================================================ deer whose antlers are boughs
DEER = dict(muzzle='#f6e4cc', hoof='#4a3428', nose='#3a2626', dark='#30201c', cheek='#ec9a80', inner='#f3c4ac', spot='#fdf3df', bark='#6a4a30', bark2='#86623e', moss='#7f9440', moss2='#9cae52', l1='#9e2a1c', l2='#cc4420', l3='#e98422', l4='#f2ba34', bud='#93a944', bud2='#b5c662', gold='#e3b03c', egg='#a8d3d8', berry='#cf2f30')


def deer_head(c, iris='#4a2f1e', big=1.0, L=0.70, ear=1.0, brow=None, eye=0.138, lid=None, blaze=True):
    b = big; ce = Vector((0, 0.05, 2.47)); rad = (0.465 * b, 0.49 * b, 0.46 * b); ball_at(c, ce, 1.0, 'coat', HEAD, rad, 'skull', seg=24, rings=15); y = lambda t: -0.20 - t * L * b
    c.add(sweep([(0, y(0), 2.43), (0, y(0.45), 2.32), (0, y(0.85), 2.245), (0, y(1.0), 2.235)], [0.385 * b, 0.250 * b, 0.175 * b, 0.13 * b], flat=0.94, up=Z, ring=18, samples=5, name='face'), 'coat', HEAD); ball_at(c, (0, y(0.90), 2.190), 0.185 * b, 'muzzle', HEAD, (1.05, 1.05, 0.80), 'muzzle', seg=17, rings=10); ball_at(c, (0, y(1.0) - 0.105 * b, 2.300), 0.088 * b, 'nose', HEAD, (1.35, 0.85, 0.92), 'nose', seg=14, rings=9)
    for s in (1, -1):
        c.add(sweep([(0, y(0.95) - 0.190 * b, 2.235), (0.06 * s * b, y(0.95) - 0.175 * b, 2.165), (0.165 * s * b, y(0.82) - 0.06 * b, 2.170)], [0.011, 0.016, 0.006], ring=5, samples=4, name='mouth'), 'dark', HEAD); ball_at(c, on(ce, rad, 0.98 * s, -0.24, 0.985), 0.090, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.8 * s, -0.56, -0.15))
        e = Vector((0.36 * s * b, 0.10, 2.72)); d = Vector((1.0 * s, 0.02, 0.36)).normalized(); q = 0.56 * ear * b; n = Vector((0.10 * s, -1, 0.35)); c.add(sweep([e - d * 0.06, e + d * q * 0.45, e + d * q * 0.80, e + d * q], [0.075 * b, 0.150 * b * ear, 0.095 * b * ear, 0.010], flat=0.42, up=n, ring=12, samples=5, name='ear'), 'coat', HEAD, anchor=HA); nn = n.normalized() * 0.048; c.add(sweep([e + d * 0.03 + nn, e + d * q * 0.46 + nn * 1.25, e + d * q * 0.88 + nn * 0.5], [0.030 * b, 0.095 * b * ear, 0.010], flat=0.30, up=n, ring=9, samples=4, name='ear_in'), 'inner', HEAD, anchor=HA)
        if brow: c.add(sweep([(0.09 * s, -0.455 * b, 2.735), (0.23 * s, -0.425 * b, 2.795), (0.38 * s, -0.30 * b, 2.75)], [0.026, 0.050, 0.013], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
        for k in range(2): ball_at(c, on(ce, rad, (0.18 + 0.20 * k) * s, 0.80 - 0.10 * k, 0.99), 0.045, 'spot', HEAD, (1, 1, 0.25), 'spot', seg=9, rings=5, d=on((0, 0, 0), (1, 1, 1), (0.18 + 0.20 * k) * s, 0.80))
    if blaze: c.add(sweep([(0, y(0.05), 2.735), (0, y(0.32), 2.590), (0, y(0.62), 2.435)], [0.02, 0.055, 0.02], flat=0.35, up=(0, -0.6, 1), ring=8, samples=4, name='blaze'), 'spot', HEAD)
    new_eyes(c, (0.228 * b, -0.405 * b, 2.590), eye, 0.46, iris, big=0.92, lid=lid)


def deer_body(c, big=1.0, r=0.185, wide=0.80, spots_=14, tail=1.0, seed=0.0):
    horse_body(c, big, r=r, wide=wide, socks='spot'); ball_at(c, (0, -0.20, 1.50), 0.36 * big, 'muzzle', TORSO, (0.86, 0.90, 1.10), 'bib', anchor=CHEST, seg=18, rings=11)
    for k in range(spots_): a = math.pi + (rnd(k, seed) - 0.5) * 3.7; z = 0.98 + 0.92 * ((k * 0.618 + seed) % 1); p, n = torso(c, a, z); ball_at(c, p, 0.060 * (0.7 + 0.6 * rnd(k, seed + 2)), 'spot', BACKB, (1, 1, 0.25), 'spot', anchor=AN, seg=9, rings=5, d=n)
    o = Vector((0, 0.44 + 0.06 * big, 1.02)); c.add(sweep([o, o + Vector((0, 0.18, 0.10)) * tail, o + Vector((0, 0.27, 0.30)) * tail], [0.10, 0.145 * tail, 0.02], ring=11, samples=5, name='tail'), 'coat', HIPS, anchor=HIP); c.add(sweep([o - Z * 0.05 + Y * 0.02, o + Vector((0, 0.17, -0.02)) * tail, o + Vector((0, 0.31, 0.22)) * tail], [0.07, 0.115 * tail, 0.02], ring=10, samples=5, name='tail'), 'spot', HIPS, anchor=HIP)


def neck_mane(c, n=11, L=0.40, r=0.075, cols=('mane', 'mane2'), z=1.98, q=0.38):
    for j in range(3):
        for k in range(n): a = (k - (n - 1) / 2) / n * TAU + 0.14 * j; d = Vector((math.sin(a), -math.cos(a), 0)); w = 1 if math.cos(a) > 0 else 0.7; o = Vector((d.x * q, 0.06 + d.y * q, z - 0.10 + 0.11 * j)); curl(c, [o, o + d * 0.11 - Z * L * 0.35, o + d * 0.09 - Z * L * w * (1.0 - 0.18 * j)], r * 1.55, cols[(k + j) % len(cols)], NECK, NK, up=d, n=4, flat=0.42)


def bough(c, P, r, tines, bind=HEAD, anchor=HA, leaves=6, S=0.30, cols=REDS, kinds=('oak', 'maple'), seed=0.0, tip=True, along=3):
    """An antler that has never quite decided not to be a branch: tines = [(place along, direction, length)]."""
    path = [Vector(p) for _, p in spline(P, 10)]; m = len(path) - 1; c.add(sweep(P, lambda t: r * (1 - 0.72 * t), ring=9, samples=6, name='bough'), 'bark', bind, anchor=anchor); ends = [(path[m], (path[m] - path[m - 2]).normalized())] if tip else []
    for k in range(4): p = path[int((0.12 + 0.2 * k) * m)]; ball_at(c, p + Vector((rnd(k, seed) - 0.5, rnd(k, seed + 1) - 0.5, 0)) * r * 1.3, r * 0.42, 'bark2', bind, name='knot', anchor=anchor, seg=7, rings=5)
    for i, (t, d, L) in enumerate(tines): p = path[int(t * m)]; d = Vector(d).normalized(); w = r * (1 - 0.72 * t) * 0.78; b = Vector((0.12 * (rnd(i, seed) - 0.5), 0, 0.14)); e = p + d * L + b * L; c.add(sweep([p, p + d * L * 0.5 - b * L * 0.4, e], [w, w * 0.72, w * 0.28], ring=7, samples=4, name='tine'), 'bark', bind, anchor=anchor); ends.append((e, (d + b * 1.2).normalized()))
    for i, (p, d) in enumerate(ends):
        N, u, v = frame(d, up=Y)
        for g in range(leaves): a = g / leaves * TAU + seed + i; e = u * math.cos(a) + v * math.sin(a); lf(c, p - d * S * (0.10 + 0.55 * rnd(g + i * 7, seed)), d * (0.35 + 0.5 * rnd(g, seed + i)) + e, d * 0.8 - e * 0.35, S * (0.80 + 0.45 * rnd(g + i * 5, seed + 3)), cols[int(rnd(g + i * 11, seed + 4) * len(cols)) % len(cols)], bind, anchor, kinds[(g + i) % len(kinds)])
        lf(c, p - d * S * 0.15, d, (0, -1, 0.1), S * 1.05, cols[(i + 1) % len(cols)], bind, anchor, kinds[i % len(kinds)])
    for k in range(along): p = path[int((0.35 + 0.5 * k / max(1, along)) * m)]; a = k * 2.2 + seed; lf(c, p, (math.cos(a), math.sin(a) * 0.6, 0.35), (0, -0.4, 1), S * 0.85, cols[k % len(cols)], bind, anchor, kinds[k % len(kinds)])
    return path, ends


def fawnel(c):
    colors(c, **DEER, coat='#cc8c54')
    chicken_ball(c, 'coat'); eyes(c, *HEN_EYES, iris='#4a2f1e', big=0.92); f = ball_skin(c); ball_at(c, (0, -0.34, 0.42), 0.55, 'muzzle', BLOB, (1.02, 0.98, 0.70), 'belly', seg=20, rings=12); ball_at(c, (0, -0.74, 0.52), 0.215, 'muzzle', BLOB, (1.18, 0.90, 0.80), 'muzzle', seg=16, rings=10); ball_at(c, (0, -0.925, 0.60), 0.082, 'nose', BLOB, (1.35, 0.75, 0.85), 'nose'); mouth(c, (0, -0.925, 0.46), 0.085, 'dark', BLOB)
    for s in (1, -1):
        p, n = f(0.98 * s, -0.36); ball_at(c, p, 0.10, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=n); e = Vector((0.60 * s, 0.05, 1.24)); d = Vector((1.0 * s, 0.0, 0.18)).normalized(); up = Vector((0.1 * s, -1, 0.45)); c.add(sweep([e - d * 0.08, e + d * 0.30, e + d * 0.54, e + d * 0.68], [0.10, 0.20, 0.13, 0.012], flat=0.40, up=up, ring=12, samples=5, name='ear'), 'coat', TOP, anchor=(0.4 * s, 0, 1.25)); nn = up.normalized() * 0.065; c.add(sweep([e + d * 0.04 + nn, e + d * 0.31 + nn * 1.25, e + d * 0.58 + nn * 0.5], [0.045, 0.125, 0.012], flat=0.30, up=up, ring=9, samples=4, name='ear_in'), 'inner', TOP, anchor=(0.4 * s, 0, 1.25))
        # legs that each have an opinion
        for y, x, out, bn in ((-0.42, 0.34, 0.15, PF), (0.36, 0.38, -0.07, PB)): c.add(sweep([(x * s, y, 0.42), ((x + 0.07) * s, y - 0.04, 0.22), ((x + out) * s, y - 0.02, 0.10)], [0.13, 0.085, 0.10], ring=10, samples=4, name='leg'), 'coat', PB, anchor=(x * s, y, 0.2)); c.add(sweep([((x + out) * s, y - 0.02, 0.12), ((x + out + 0.01) * s, y - 0.05, 0.0)], [0.105, 0.135], ring=12, samples=2, name='hoof', sharp=60), 'hoof', PB, anchor=(x * s, y, 0.2))
        P = [(0.22 * s, 0.02, 1.58), (0.27 * s, 0.0, 1.74), (0.33 * s, -0.01, 1.86)]; c.add(sweep(P, [0.060, 0.050, 0.035], ring=8, samples=4, name='twig'), 'bark', TOP, anchor=(0.2 * s, 0, 1.5))
        for g in range(3): a = (g - 1) * 0.9; lf(c, P[-1], (math.sin(a) + 0.4 * s, 0.0, math.cos(a)), (0, -1, 0.3), 0.26, ('bud', 'bud2', 'l4')[g], TOP, (0.2 * s, 0, 1.5), 'beech')
    for k in range(11): a = math.pi + (rnd(k, 1) - 0.5) * 3.4; p, n = f(a, -0.25 + 1.15 * ((k * 0.618) % 1)); ball_at(c, p, 0.085 * (0.7 + 0.5 * rnd(k, 2)), 'spot', BLOB, (1, 1, 0.22), 'spot', seg=9, rings=5, d=n)
    for k in range(3): ball_at(c, *(lambda p: (p,))(f((k - 1) * 0.34, 1.02 - 0.06 * abs(k - 1))[0]), 0.062, 'spot', BLOB, (1, 1, 0.22), 'spot', seg=9, rings=5, d=f((k - 1) * 0.34, 1.02)[1])
    c.add(sweep([(0, 0.76, 0.62), (0, 0.98, 0.72), (0, 1.04, 0.94)], [0.10, 0.135, 0.02], ring=11, samples=4, name='tail'), 'spot', PB, anchor=(0, 0.7, 0.5))


def brackbuck(c):
    colors(c, **DEER, coat='#b87a46', mane='#d3a271', mane2='#e2b98a')
    deer_body(c, 0.96, r=0.175); deer_head(c, ear=1.05)
    for s in (1, -1): bough(c, [(0.17 * s, 0.10, 2.84), (0.27 * s, 0.12, 3.08), (0.36 * s, 0.10, 3.34)], 0.066, [(0.45, (0.8 * s, -0.25, 0.6), 0.20)], leaves=4, S=0.25, cols=('bud', 'l4', 'bud2', 'l3'), seed=1 + s, along=0)
    neck_mane(c, 9, 0.32, 0.066)


def branchorn(c):
    colors(c, **DEER, coat='#a2683c', mane='#c4925f', mane2='#d6aa78')
    deer_body(c, 1.06, r=0.20, spots_=16, seed=2); deer_head(c, '#6a4a22', big=1.05, brow='muzzle'); neck_mane(c, 13, 0.46, 0.085)
    for s in (1, -1): bough(c, [(0.18 * s, 0.12, 2.84), (0.42 * s, 0.20, 3.14), (0.72 * s, 0.20, 3.42), (0.86 * s, 0.10, 3.80)], 0.085, [(0.22, (0.25 * s, -0.8, 0.65), 0.34), (0.55, (0.95 * s, -0.10, 0.45), 0.34), (0.70, (-0.35 * s, 0.05, 1), 0.34)], leaves=6, S=0.30, seed=2 + s, along=3)
    for k in range(5): a = (k - 2) * 0.62; lf(c, torso(c, a, 1.62 - 0.04 * abs(k - 2), 0.12)[0] + Z * 0.14, Vector((math.sin(a) * 0.4, -math.cos(a) * 0.4, -1)), Vector((math.sin(a), -math.cos(a), 0.3)), 0.36, REDS[k % 4], NECK, NK, ('maple', 'oak')[k % 2])


def nest(c, at, R, bind, anchor=None, eggs=3, bird=True):
    at = Vector(at)
    for k in range(17): a = k * 2.4; q = R * (0.80 + 0.22 * rnd(k, 1)); z = (rnd(k, 2) - 0.45) * R * 0.45; p = at + Vector((math.cos(a) * q, math.sin(a) * q, z)); d = Vector((-math.sin(a), math.cos(a), 0.25 * (rnd(k, 3) - 0.5))); c.add(sweep([p - d * R * 0.62 - Vector((math.cos(a), math.sin(a), 0)) * R * 0.18, p, p + d * R * 0.62 - Vector((math.cos(a), math.sin(a), 0)) * R * 0.18], R * 0.075, ring=5, samples=2, name='straw'), ('bark2', 'l4', 'bark')[k % 3], bind, anchor=anchor)
    turned(c, at - Z * R * 0.35, Z, [(R * 0.45, 0), (R * 0.95, R * 0.35), (R * 0.90, R * 0.58), (R * 0.70, R * 0.45), (0.01, R * 0.25)], 'bark2', bind, anchor, seg=16, name='nest')
    for k in range(eggs): a = k / max(1, eggs) * TAU + 0.6; ball_at(c, at + Vector((math.cos(a) * R * 0.42, math.sin(a) * R * 0.42, R * 0.12)), R * 0.26, 'egg', bind, (1, 1, 1.3), 'egg', anchor=anchor, seg=10, rings=7)
    if bird:   # who lives there
        o = at + Vector((0, 0.02, R * 0.55)); ball_at(c, o, R * 0.44, 'berry', bind, (1, 1.15, 0.95), 'robin', anchor=anchor, seg=13, rings=9); ball_at(c, o + Vector((0, -R * 0.18, R * 0.40)), R * 0.30, 'bark2', bind, name='robin', anchor=anchor, seg=12, rings=8); c.add(sweep([o + Vector((0, -R * 0.44, R * 0.40)), o + Vector((0, -R * 0.64, R * 0.36))], [R * 0.08, 0.004], ring=6, samples=1, name='bill'), 'gold', bind, anchor=anchor); c.add(sweep([o + Vector((0, R * 0.36, R * 0.05)), o + Vector((0, R * 0.92, R * 0.30))], [R * 0.16, R * 0.12], flat=0.3, up=Z, ring=7, samples=2, name='tail'), 'bark', bind, anchor=anchor)
        for s in (1, -1): ball_at(c, o + Vector((s * R * 0.16, -R * 0.42, R * 0.48)), R * 0.055, 'dark', bind, name='eye', anchor=anchor, seg=7, rings=5); ball_at(c, o + Vector((s * R * 0.38, R * 0.06, R * 0.02)), R * 0.30, 'bark', bind, (0.4, 1.1, 0.8), 'wing', anchor=anchor, seg=9, rings=6)


def moss_back(c, n=30, seed=0.0, z0=0.98, z1=2.02, wide=1.5, r=0.14):
    for k in range(n): a = math.pi + (rnd(k, seed) - 0.5) * 2 * wide; z = lerp(z0, z1, (k * 0.618 + seed) % 1); p, nn = torso(c, a, z); ball_at(c, p, r * (0.7 + 0.7 * rnd(k, seed + 1)), 'moss' if k % 3 else 'moss2', BACKB, (1, 1, 0.45), 'moss', anchor=AN, seg=9, rings=6, d=nn)


def stagrove(c):
    colors(c, **DEER, coat='#895430', mane='#b58455', mane2='#cba070', cap='#c8402a', gill='#f4e2c4', stalk='#efe0c4', dot='#fbf0dc')
    deer_body(c, 1.16, r=0.225, spots_=8, seed=3); deer_head(c, '#a8762a', big=1.08, brow='spot', lid='coat'); neck_mane(c, 15, 0.62, 0.10); moss_back(c, 34, 3)
    for s in (1, -1):
        path, ends = bough(c, [(0.19 * s, 0.13, 2.85), (0.50 * s, 0.26, 3.16), (0.95 * s, 0.26, 3.46), (1.16 * s, 0.12, 3.96)], 0.115, [(0.16, (0.20 * s, -0.85, 0.60), 0.44), (0.42, (0.55 * s, -0.55, 0.75), 0.42), (0.60, (1.0 * s, 0.05, 0.40), 0.46), (0.76, (-0.45 * s, 0.05, 1), 0.44)], leaves=8, S=0.36, seed=3 + s, along=5)
        if s > 0: nest(c, path[int(0.52 * len(path))] + Vector((-0.06, -0.02, 0.17)), 0.27, HEAD, HA)
        else: shroom(c, path[int(0.45 * len(path))] + Vector((0.0, -0.02, 0.05)), (0.1, -0.2, 1), 0.13, 0.16, HEAD, HA); shroom(c, path[int(0.62 * len(path))] + Vector((0.0, -0.02, 0.04)), (-0.25, -0.2, 1), 0.10, 0.13, HEAD, HA)
    for s, side in ((1, 'L'), (-1, 'R')):
        Bs, ans = shoulder(s, side)
        for k in range(9): a = k * 2.4; ball_at(c, Vector((0.64 * s, 0.15, 2.02)) + Vector((math.cos(a) * 0.16, math.sin(a) * 0.16, 0.04 * math.sin(a * 2))), 0.125, 'moss' if k % 2 else 'moss2', Bs, name='moss', anchor=ans, seg=9, rings=6)
        for g in range(3): lf(c, (0.72 * s, 0.05 + 0.10 * g, 2.08), (0.9 * s, -0.4 + 0.4 * g, 0.2), Z, 0.32, REDS[(g + 1) % 4], Bs, ans, 'oak')


def antlerion(c):
    colors(c, **DEER, coat='#734629', mane='#a87a4e', mane2='#c49a6a', cap='#c8402a', gill='#f4e2c4', stalk='#efe0c4', dot='#fbf0dc', wood='#9a6a3c', light='#ffd878')
    deer_body(c, 1.26, r=0.255, spots_=6, seed=4); deer_head(c, '#e0a530', big=1.12, brow='spot', lid='coat'); neck_mane(c, 17, 0.74, 0.115); moss_back(c, 44, 4, r=0.16)
    # the wood on its head: two crowns that nearly meet
    for s in (1, -1):
        path, ends = bough(c, [(0.20 * s, 0.13, 2.85), (0.56 * s, 0.30, 3.20), (1.10 * s, 0.32, 3.50), (1.42 * s, 0.18, 4.05)], 0.145, [(0.12, (0.18 * s, -0.85, 0.62), 0.52), (0.30, (-0.10 * s, 0.10, 1), 0.62), (0.42, (0.55 * s, -0.65, 0.62), 0.50), (0.55, (0.10 * s, 0.30, 1), 0.66), (0.66, (1.0 * s, -0.05, 0.30), 0.56), (0.80, (-0.45 * s, 0.05, 1), 0.52)], leaves=10, S=0.42, seed=4 + s, along=7)
        if s > 0: nest(c, path[int(0.40 * len(path))] + Vector((0.0, -0.08, 0.20)), 0.29, HEAD, HA)
        else:   # a bird house with a lit window
            p = path[int(0.62 * len(path))]; q = p - Z * 0.52; c.add(sweep([p, q + Z * 0.22], 0.012, ring=5, samples=1, name='cord'), 'bark2', HEAD, anchor=HA); put(c.add(block(0.28, 0.26, 0.30, 'house', cut=0.02), 'wood', HEAD, anchor=HA), q - Z * 0.16, Z)
            for g in (1, -1): c.add(lay(outline([(-0.23, 0), (0.23, 0), (0.23, 0.034), (-0.23, 0.034)], 0.40, 'roof'), q + Vector((0.085 * g, 0, 0.185)), Vector((0.80, 0, -0.60 * g)), Vector((0.60 * g, 0, 0.80)), FRONT), 'berry', HEAD, anchor=HA)
            ball_at(c, q + Vector((0, -0.132, 0.02)), 0.062, 'light', HEAD, (1, 1, 0.3), 'window', anchor=HA, seg=12, rings=6, d=FRONT); c.add(sweep([q + Vector((0, -0.12, -0.08)), q + Vector((0, -0.21, -0.08))], 0.012, ring=5, samples=1, name='perch'), 'bark', HEAD, anchor=HA)
        for t, k in ((0.24, 0.15), (0.50, 0.12), (0.34, 0.11)): shroom(c, path[int(t * len(path))] + Vector((0.0, -0.08, 0.06)), (0.15 * s, -0.4, 1), k, k * 1.25, HEAD, HA)
    # a mantle of leaves, a wreath with red berries
    f = cape_skin(c, 1.98, 0.86, 0.50, 0.42, 0.06, 0.0)
    for j in range(5):
        for k in range(12): a = math.pi + (k - 5.5 + 0.5 * (j % 2)) * 0.235; p, n = f(a, 0.06 + 0.20 * j); lf(c, p + n * 0.05, n * 0.40 - Z, n + Z * 0.3, 0.50, REDS[int(rnd(k + j * 12, 6) * 4) % 4], BACKB, AN, ('maple', 'oak')[(k + j) % 2])
    leaf_collar(c, 1.92, 0.60, 0.58, 16, 0.44, seed=9, down=0.8)
    for k in range(18): a = k / 18 * TAU; d = Vector((math.sin(a), -math.cos(a), 0)); ball_at(c, Vector((d.x * 0.60, 0.06 + d.y * 0.60, 1.95 + 0.03 * (k % 2))), 0.055, 'berry', NECK, name='berry', anchor=NK, seg=9, rings=6)
    for s, side in ((1, 'L'), (-1, 'R')):
        Bs, ans = shoulder(s, side); at = Vector((0.68 * s, 0.15, 2.00))
        for k in range(12): a = k * 2.4; q = 0.08 + 0.015 * k; ball_at(c, at + Vector((math.cos(a) * q, math.sin(a) * q, 0.10 - 0.012 * k)), 0.145, 'moss' if k % 2 else 'moss2', Bs, name='moss', anchor=ans, seg=9, rings=6)
        shroom(c, at + Vector((0.05 * s, -0.10, 0.16)), (0.3 * s, -0.4, 1), 0.17, 0.20, Bs, ans); shroom(c, at + Vector((0.14 * s, 0.12, 0.10)), (0.6 * s, 0.1, 1), 0.12, 0.15, Bs, ans)


# ================================================================================================ dragons folded out of one sheet
PAPER = dict(dark='#33353f', cheek='#f0a090', line='#cfc6b2')


def hull(c, pts, color, bind, anchor=None, name='fold'):
    """The faceted solid round a few corners: what paper does when it is folded well."""
    bm = bmesh.new(); vs = [bm.verts.new(Vector(p)) for p in pts]; bmesh.ops.convex_hull(bm, input=vs); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); return c.add(from_bmesh(name, bm, smooth_shade=False), color, bind, anchor=anchor)


def both(c, pts, color, bind, anchor=None, name='fold'):
    for s in (1, -1): hull(c, [(p[0] * s, p[1], p[2]) for p in pts], color, bind(s) if callable(bind) and not isinstance(bind, str) else bind, anchor and (anchor[0] * s, anchor[1], anchor[2]), name)


def sheet2(c, VV, FF, front, back, bind, anchor=None, thick=0.016, gap=0.011):
    """A folded sheet with two colours: white in front, printed behind."""
    VV = [Vector(v) for v in VV]; nn = [Vector() for _ in VV]
    for q in FF:
        n = (VV[q[1]] - VV[q[0]]).cross(VV[q[2]] - VV[q[0]])
        for i in q: nn[i] += n
    nn = [n.normalized() if n.length > 1e-9 else Z for n in nn]
    for col, g in ((front, gap), (back, -gap)): ob = mesh_obj('sheet', [v + n * g for v, n in zip(VV, nn)], FF, smooth_shade=False); mod(ob, 'SOLIDIFY', thickness=thick, offset=0); c.add(ob, col, bind, anchor=anchor)


def pleats(c, root, tips, n, deep, bands, back, bind, anchor=None, inner=0.07, notch=0.0, thick=0.016):
    """A fan: strips folded up and down between the root and a row of tips. n = the side it shows, bands = [(to, colour)]."""
    root, n = Vector(root), Vector(n).normalized(); m = len(tips); at = lambda i, t: root + (Vector(tips[i]) - root) * t * (1 - (notch if i % 2 else 0) * max(0, t - 0.5) * 2) + n * deep * (1 if i % 2 else -1) * (0.25 + 0.75 * t); a = inner
    for b, col in bands:
        VV = [p for i in range(m) for p in (at(i, a), at(i, b))]; FF = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(m - 1)]
        if m > 1 and (VV[1] - VV[0]).cross(VV[3] - VV[0]).dot(n) < 0: FF = [tuple(reversed(f)) for f in FF]
        sheet2(c, VV, FF, col, back, bind, anchor, thick); a = b


def arc_tips(root, d0, d1, L, n, belly=0.0):
    """Tips of a fan that opens from d0 to d1; L = length or function of 0..1."""
    root, d0, d1 = Vector(root), Vector(d0).normalized(), Vector(d1).normalized(); w = math.acos(max(-1, min(1, d0.dot(d1)))); out = []
    for i in range(n): t = i / (n - 1); d = (d0 * math.sin((1 - t) * w) + d1 * math.sin(t * w)) / math.sin(w); out.append(root + d * (L(t) if callable(L) else L))
    return out


def lines(c, pts, r, color, bind, anchor=None): c.add(sweep(pts, r, ring=4, samples=1, name='crease'), color, bind, anchor=anchor)


def rings_of(c, levels, seg, color, bind, anchor=None, rot=0.0, name='fold'):
    """A folded lantern: rings of corners, every second one turned by half a step so that triangles come out."""
    VV, FF = [], []; m = len(levels)
    for j, (z, rx, ry, y) in enumerate(levels):
        for k in range(seg): a = (k + 0.5 * (j % 2)) / seg * TAU + rot; VV.append((math.sin(a) * rx, y - math.cos(a) * ry, z))
    for j in range(m - 1):
        for k in range(seg):
            a, b, e, f = j * seg + k, j * seg + (k + 1) % seg, (j + 1) * seg + k, (j + 1) * seg + (k + 1) % seg; FF += [(a, b, e), (b, f, e)] if j % 2 == 0 else [(a, b, f), (a, f, e)]
    FF.append(tuple(reversed(range(seg)))); FF.append(tuple(range((m - 1) * seg, m * seg))); ob = mesh_obj(name, VV, FF, smooth_shade=False); return c.add(ob, color, bind, anchor=anchor)


def ori_head(c, iris='#2f5f8c', big=1.0, L=0.80, horn=0.55, horns=1, frill=5, fr=0.44, brow='red', eye=0.128, beard=0.0, crest=True, lid=None):
    b = big; Q = lambda x, y, z: (x * b, y * b if y < 0 else y, 2.47 + (z - 2.47) * b)
    hull(c, [Q(0, 0.02, 2.98), Q(0.30, -0.22, 2.86), Q(-0.30, -0.22, 2.86), Q(0.50, 0.06, 2.56), Q(-0.50, 0.06, 2.56), Q(0.40, -0.26, 2.36), Q(-0.40, -0.26, 2.36), Q(0, 0.56, 2.56), Q(0.26, 0.40, 2.22), Q(-0.26, 0.40, 2.22), Q(0, -0.42, 2.76), Q(0.22, -0.38, 2.16), Q(-0.22, -0.38, 2.16)], 'paper', HEAD)
    y = -0.30 - L; hull(c, [Q(0, -0.36, 2.74), Q(0.26, -0.34, 2.48), Q(-0.26, -0.34, 2.48), Q(0.20, -0.34, 2.32), Q(-0.20, -0.34, 2.32), Q(0, y, 2.46), Q(0.115, y + 0.10, 2.40), Q(-0.115, y + 0.10, 2.40), Q(0, y + 0.02, 2.33)], 'paper', HEAD); hull(c, [Q(0.21, -0.30, 2.30), Q(-0.21, -0.30, 2.30), Q(0, -0.30, 2.12), Q(0, y + 0.16, 2.285), Q(0.09, y + 0.24, 2.285), Q(-0.09, y + 0.24, 2.285), Q(0, y + 0.22, 2.21)], 'red', HEAD)
    for s in (1, -1):
        hull(c, [Q(0.045 * s, y + 0.03, 2.50), Q(0.075 * s, y + 0.15, 2.50), Q(0.055 * s, y + 0.07, 2.445), Q(0.10 * s, y + 0.13, 2.440)], 'red', HEAD); hull(c, [Q(0.05 * s, -0.46, 2.775), Q(0.42 * s, -0.14, 2.84), Q(0.36 * s, -0.33, 2.735), Q(0.10 * s, -0.52, 2.685), Q(0.40 * s, -0.20, 2.95)], brow, HEAD)
        for k in range(horns): e = Vector(Q((0.22 + 0.12 * k) * s, 0.10 + 0.14 * k, 2.88 - 0.06 * k)); d = Vector(((0.30 + 0.30 * k) * s, 0.55, 0.95 - 0.35 * k)).normalized(); q = horn * (1 - 0.25 * k) * b; hull(c, [e + X * 0.10, e - X * 0.10, e - Y * 0.10, e + Y * 0.08, e + d * q * 0.55 + X * 0.07 * s, e + d * q * 0.55 + Y * 0.05, e + d * q + Vector((0.08 * s, -0.04, 0.10)) * b], 'red' if k == 0 else 'blue', HEAD, HA)
        if frill: r = Q(0.44 * s, 0.10, 2.46); pleats(c, r, arc_tips(r, (0.55 * s, 0.30, 0.95), (0.70 * s, 0.10, -0.75), lambda t: fr * b * (0.85 + 0.25 * math.sin(math.pi * t)), frill), (0.25 * s, -1, 0.1), 0.045, [(0.74, 'paper'), (1.0, 'red')], 'blue', HEAD, HA)
        for k in range(1): ball_at(c, Q(0.375 * s, -0.285, 2.44), 0.070, 'cheek', HEAD, (1.1, 0.8, 0.3), 'cheek', d=(0.72 * s, -0.68, -0.1))
    if beard: hull(c, [Q(0.10, -0.62, 2.20), Q(-0.10, -0.62, 2.20), Q(0, -0.45, 2.18), Q(0, -0.74 , 2.18 - beard), Q(0, -0.86, 2.22)], 'blue', HEAD)
    new_eyes(c, (0.245 * b, -0.395 * b, 2.600), eye, 0.42, iris, big=0.92, lid=lid)


def ori_body(c, big=1.0, r=0.16, belly='red', wide=1.0, foot='paper', cuff='red', seg=8):
    frog_base(c, 'paper', None, wide=0.7); c.scale((0.86 * big, 0.86 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); b = big; w = wide * b
    rings_of(c, [(0.84, 0.30 * w, 0.30 * b, 0.06), (1.06, 0.55 * w, 0.50 * b, 0.05), (1.40, 0.60 * w, 0.54 * b, 0.03), (1.72, 0.50 * w, 0.46 * b, 0.04), (2.00, 0.32 * w, 0.32 * b, 0.06), (2.14, 0.22 * w, 0.22 * b, 0.06)], seg, 'paper', TORSO, CHEST)
    # the front of the sheet is folded over: printed plates down the belly
    for k in range(4): z = 1.80 - 0.23 * k; q = (0.24, 0.31, 0.32, 0.26)[k] * w; y = (-0.40, -0.52, -0.535, -0.46)[k] * b; hull(c, [(q, y + 0.12, z + 0.11), (-q, y + 0.12, z + 0.11), (0, y - 0.03, z + 0.12), (0, y - 0.09, z - 0.17), (q * 0.55, y + 0.02, z - 0.03), (-q * 0.55, y + 0.02, z - 0.03)], belly if k % 2 == 0 else 'paper', TORSO, CHEST)
    for s, side in ((1, 'L'), (-1, 'R')):
        stub(c, s, side, 1.50, 1.36); B, an = arm(s, side); O = Vector((0, 0.17, 1.83)); c.add(sweep([(0.36 * s, 0.17, 1.80), (0.80 * s, 0.17, 1.83), (1.12 * s, 0.17, 1.83)], [r * 1.35, r * 1.05, r * 0.86], ring=4, samples=2, name='sleeve', smooth_shade=False), 'paper', arm_weights(s, side)); hull(c, [Vector((1.04 * s, 0, 0)) + O + e * r * 0.95 for e in (Y, -Y, Z, -Z)] + [Vector((1.40 * s, 0, 0)) + O + (e + f).normalized() * r * 1.55 for e in (Y, -Y) for f in (Z, -Z)] + [Vector((1.50 * s, 0, 0)) + O], 'paper', B, an); hull(c, [Vector((1.40 * s, 0, 0)) + O + (e + f).normalized() * r * 1.42 for e in (Y, -Y) for f in (Z, -Z)] + [Vector((1.56 * s, 0, 0)) + O + e * r * 0.95 for e in (Y, -Y, Z, -Z)], cuff, B, an)
        for k in range(3): a = (k - 1) * 0.55; d = Vector((0.95 * s, -0.40, math.sin(a) * 0.9)).normalized(); p = Vector((1.56 * s, 0.10, 1.83 + 0.12 * math.sin(a) * 1.6)); hull(c, [p + Y * 0.09, p - Y * 0.07, p + Z * 0.075, p - Z * 0.075, p + d * 0.36 * b], 'paper', B, an)
        F = 'near:Foot.' + side; hull(c, [(0.17 * s, 0.24, 0.0), (0.53 * s, 0.24, 0.0), (0.35 * s, 0.10, 0.42), (0.14 * s, -0.16, 0.0), (0.56 * s, -0.16, 0.0), (0.35 * s, -0.20, 0.20)], foot, F)
        for k in range(3): x = (0.19 + 0.16 * k) * s; hull(c, [(x - 0.08, -0.10, 0.0), (x + 0.08, -0.10, 0.0), (x, -0.12, 0.13), (x + 0.03 * (k - 1) * s, -0.46, 0.0)], cuff if k % 2 else 'paper', F)
        L_ = 'near:LowerLeg.%s,UpperLeg.%s' % (side, side); hull(c, [(0.12 * s, 0.10, 0.84), (0.56 * s, 0.08, 0.86), (0.34 * s, -0.20, 0.84), (0.34 * s, 0.32, 0.84), (0.20 * s, 0.02, 0.34), (0.50 * s, 0.02, 0.34), (0.35 * s, -0.13, 0.36), (0.35 * s, 0.20, 0.36)], 'paper', L_)


def ori_tail(c, P, n, r, bind=HIPS, anchor=HIP, cols=('paper', 'red'), tip='fan', fan=0.5, bands=None):
    """A chain of folded links, each stuck into the next, with a fan at the end."""
    path = [Vector(p) for _, p in spline(P, 14)]; m = len(path) - 1
    for k in range(n):
        t0, t1 = k / n, (k + 1.25) / n; a, b = path[int(t0 * m)], path[min(m, int(t1 * m))]; d = (b - a).normalized(); N, u, v = frame(d, up=Z if abs(d.z) < 0.9 else Y); q = r * (1 - 0.62 * t0); o = a + d * (b - a).length * 0.30; hull(c, [a - d * 0.02, b] + [o + (u * math.cos(g) + v * math.sin(g)) * q for g in (0, 1.571, 3.142, 4.712)], cols[k % len(cols)], bind, anchor)
    if tip == 'fan': p, d = path[m], (path[m] - path[m - 3]).normalized(); s = Vector((1, 0, 0)); pleats(c, p - d * 0.10, arc_tips(p - d * 0.10, d * 0.35 - s, d * 0.35 + s, lambda t: fan * (0.80 + 0.35 * math.sin(math.pi * t)), 9), (d.cross(s)), 0.045, bands or [(0.70, 'paper'), (1.0, 'red')], 'blue', bind, anchor)


def spine_folds(c, n=5, h=0.22, color='red', z0=1.98, z1=1.02):
    for k in range(n): t = k / (n - 1); z = lerp(z0, z1, t); y = 0.06 + (0.36, 0.46, 0.55, 0.58, 0.52, 0.46)[min(5, int(t * 5.99))]; q = h * (0.65 + 0.5 * math.sin(math.pi * t)); hull(c, [(0.05, y - 0.10, z), (-0.05, y - 0.10, z), (0, y - 0.05, z + 0.15), (0, y - 0.05, z - 0.13), (0, y + q, z - 0.10)], color, BACKB, AN)


def crane_wing(c, s, root, tip, W, col='paper', back='red', bind=TORSO, anchor=AN):
    """The wing of a folded crane: three long triangles."""
    r, t = Vector((root[0] * s, root[1], root[2])), Vector((tip[0] * s, tip[1], tip[2])); d = t - r; VV = [r + Z * W * 0.35, r.lerp(t, 0.45) + Z * W * 0.34, t, r.lerp(t, 0.62) - Z * W * 0.42 + Y * 0.05, r.lerp(t, 0.30) - Z * W * 0.72 + Y * 0.10, r - Z * W * 0.55 + Y * 0.02, r.lerp(t, 0.30) - Z * W * 0.10 - Y * 0.10, r.lerp(t, 0.62) - Z * 0.02 - Y * 0.06]
    FF = [(0, 6, 1), (1, 6, 7), (1, 7, 2), (2, 7, 3), (3, 7, 6), (3, 6, 4), (4, 6, 5), (5, 6, 0)]; FF = [tuple(reversed(f)) for f in FF] if s > 0 else FF; sheet2(c, VV, FF, col, back, bind, anchor)


def creaslet(c):
    colors(c, **PAPER, paper='#fbf6ea', red='#dd4a3c', blue='#35689a', ink='#4a5a78')
    chicken_ball(c, 'paper'); eyes(c, *HEN_EYES, iris='#35689a', big=0.90); hull(c, [(math.sin(a) * math.cos(e) * 0.93, -math.cos(a) * math.cos(e) * 0.93, 0.82 + math.sin(e) * 0.90) for e, n, g in ((-0.95, 5, 0), (-0.40, 8, 0.4), (0.18, 8, 0.0), (0.75, 6, 0.26)) for a in [(k + g) / n * TAU for k in range(n)]] + [(0, 0, 1.76)], 'paper', BLOB)
    hull(c, [(0.16, -0.76, 0.62), (-0.16, -0.76, 0.62), (0, -0.78, 0.74), (0, -1.10, 0.60), (0.11, -0.84, 0.49), (-0.11, -0.84, 0.49)], 'paper', BLOB); hull(c, [(0.12, -0.78, 0.49), (-0.12, -0.78, 0.49), (0, -0.98, 0.50), (0, -0.78, 0.40)], 'red', BLOB)
    for s in (1, -1):
        ball_at(c, (0.045 * s, -1.03, 0.645), 0.020, 'dark', BLOB, seg=6, rings=4); p, n = c.surface((0, 0, 0.62), (0.82 * s, -0.52, 0.0)); ball_at(c, p + n * 0.09, 0.095, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=n)
        e = Vector((0.34 * s, 0.04, 1.50)); hull(c, [e + X * 0.13, e - X * 0.13, e - Y * 0.12, e + Y * 0.10, e + Vector((0.16 * s, 0.14, 0.44))], 'red', TOP, (0.3 * s, 0, 1.45)); crane_wing(c, s, (0.66, 0.24, 0.98), (1.62, 0.46, 1.46), 0.62, bind='near:Head,Body', anchor=(0.6 * s, 0.2, 0.9))
        hull(c, [(0.22 * s, -0.20, 0.0), (0.56 * s, -0.20, 0.0), (0.38 * s, -0.24, 0.26), (0.34 * s, -0.78, 0.0), (0.50 * s, -0.66, 0.0)], 'red', PB)
    # what it used to be: a shopping list. Three things are ticked off
    for k in range(4):
        y, z = 0.905 - 0.03 * abs(k - 1), 1.02 - 0.17 * k; lines(c, [(-0.02, y, z), (0.30, y - 0.05, z)], 0.014, 'ink', BLOB); lines(c, [(-0.24, y - 0.01, z + 0.02), (-0.18, y, z - 0.03), (-0.09, y + 0.01, z + 0.07)], 0.013, 'red', BLOB) if k < 3 else None
    hull(c, [(0.10, 0.02, 1.70), (-0.10, 0.02, 1.70), (0, -0.14, 1.70), (0, 0.22, 1.66), (0, 0.12, 2.04)], 'blue', TOP, (0, 0, 1.6)); ori_tail(c, [(0, 0.80, 0.52), (0, 1.12, 0.52), (0, 1.36, 0.78), (0, 1.42, 1.06)], 4, 0.16, PB, (0, 0.7, 0.5), fan=0.34)


def foldrake(c):
    colors(c, **PAPER, paper='#fbf6ec', red='#cf3c36', blue='#2f5488', ink='#4a5a78')
    ori_body(c, 0.94); ori_head(c, '#2f5f8c', frill=5, fr=0.36, horn=0.50); spine_folds(c, 5, 0.18)
    for s in (1, -1): crane_wing(c, s, (0.18, 0.44, 1.72), (1.72, 0.74, 2.62), 0.80)
    ori_tail(c, [(0, 0.44, 1.00), (0.06, 0.92, 0.66), (0.16, 1.40, 0.72), (0.18, 1.66, 1.18)], 6, 0.20, fan=0.46)


def fan_wing(c, s, root, d0, d1, L, n, deep, bands, back='blue', bind=TORSO, anchor=AN, rib='red', notch=0.05):
    r = Vector((root[0] * s, root[1], root[2])); f = lambda d: (d[0] * s, d[1], d[2]); tips = arc_tips(r, f(d0), f(d1), L, n); pleats(c, r, tips, (0.10 * s, -1, 0.05), deep, bands, back, bind, anchor, notch=notch)
    for e in (0, -1): c.add(sweep([r, tips[e]], [0.050, 0.022], ring=4, samples=1, name='rib', smooth_shade=False), rib, bind, anchor=anchor)
    ball_at(c, r - Y * 0.05, 0.085, rib, bind, (1, 1, 0.5), 'pin', anchor=anchor, seg=10, rings=6, d=FRONT)


def pleatwing(c):
    colors(c, **PAPER, paper='#faf4e6', red='#bf3034', blue='#2b4a7c', gold='#e3b340', ink='#4a5a78')
    ori_body(c, 1.04, r=0.172, belly='red'); ori_head(c, '#d89a2a', big=1.05, L=0.86, frill=7, fr=0.50, horn=0.64, horns=2, brow='gold'); spine_folds(c, 6, 0.24)
    for s in (1, -1): fan_wing(c, s, (0.20, 0.50, 1.74), (0.30, 0.12, 1), (1.0, 0.22, -0.42), lambda t: 1.55 + 0.30 * math.sin(math.pi * t), 15, 0.060, [(0.42, 'paper'), (0.50, 'gold'), (0.80, 'paper'), (1.0, 'red')])
    ori_tail(c, [(0, 0.46, 1.00), (0.08, 1.00, 0.62), (0.22, 1.54, 0.70), (0.24, 1.84, 1.26)], 7, 0.23, cols=('paper', 'red', 'paper', 'gold'), fan=0.62, bands=[(0.62, 'paper'), (0.72, 'gold'), (1.0, 'red')])


def war_hat(c, z, W, H, color, back, trim, bind=HEAD, anchor=HA, y=0.08, horns=0.75):
    """The hat every child can fold: a peak, a brim turned up, two long corners."""
    P = lambda x, d, h: Vector((x * W, y + d, z + h * H)); hull(c, [P(-0.98, 0.02, 0.0), P(0.98, 0.02, 0.0), P(0, -0.52, 0.02), P(0, 0.50, 0.02), P(-0.10, 0, 1.0), P(0.10, 0, 1.0), P(-0.55, -0.30, 0.0), P(0.55, -0.30, 0.0), P(-0.55, 0.30, 0.0), P(0.55, 0.30, 0.0)], color, bind, anchor); hull(c, [P(-0.86, -0.12, -0.02), P(0.86, -0.12, -0.02), P(0, -0.60, -0.04), P(0, -0.40, 0.62), P(-0.40, -0.36, 0.28), P(0.40, -0.36, 0.28), P(0, -0.30, 0.0)], back, bind, anchor); hull(c, [P(-0.30, -0.50, 0.02), P(0.30, -0.50, 0.02), P(0, -0.645, -0.02), P(0, -0.47, 0.44), P(0, -0.38, 0.05)], trim, bind, anchor)
    for s in (1, -1):
        if horns: hull(c, [P(0.62 * s, -0.24, 0.02), P(0.96 * s, 0.02, 0.0), P(0.74 * s, 0.10, 0.10), P(0.80 * s, -0.16, 0.34), P(0.96 * s, -0.12, 0.60 + horns * 0.5) + X * 0.18 * s, P(0.84 * s, -0.14, 1.0 + horns) + X * 0.10 * s], trim, bind, anchor)


def origon(c):
    colors(c, **PAPER, paper='#fcf6ea', red='#ae2834', blue='#263e70', gold='#e6b43c', ink='#4a5a78')
    ori_body(c, 1.14, r=0.195, belly='blue', cuff='gold'); ori_head(c, '#e8a62a', big=1.09, L=0.88, frill=7, fr=0.56, horn=0.0, horns=0, brow='red', beard=0.42); spine_folds(c, 6, 0.30, 'blue'); war_hat(c, 2.86, 0.66, 0.56, 'red', 'blue', 'gold')
    # shoulder plates folded in steps, a knotted cord
    for s, side in ((1, 'L'), (-1, 'R')):
        Bs, ans = shoulder(s, side)
        for k in range(4): x, z = (0.52 + 0.13 * k) * s, 2.10 - 0.115 * k; hull(c, [(x - 0.12 * s, -0.20, z + 0.08), (x - 0.12 * s, 0.50, z + 0.08), (x + 0.21 * s, -0.24, z - 0.10), (x + 0.21 * s, 0.54, z - 0.10), (x + 0.02 * s, -0.22, z + 0.10), (x + 0.02 * s, 0.52, z + 0.10), (x + 0.20 * s, 0.15, z - 0.16)], ('red', 'gold', 'red', 'blue')[k], Bs, ans)
        fan_wing(c, s, (0.22, 0.54, 1.78), (0.18, 0.12, 1), (1.0, 0.24, -0.55), lambda t: 1.75 + 0.45 * math.sin(math.pi * t), 17, 0.068, [(0.34, 'paper'), (0.40, 'gold'), (0.74, 'paper'), (0.80, 'gold'), (1.0, 'blue')], back='red'); crane_wing(c, s, (0.20, 0.62, 1.40), (1.70, 0.92, 0.92), 0.62, 'paper', 'blue')
    for k in range(5): a = math.pi + (k - 2) * 0.50; p, n = torso(c, a, 1.02, 0.16); r = p; pleats(c, r, arc_tips(r, n * 0.35 - Z + n.cross(Z) * 0.6, n * 0.35 - Z - n.cross(Z) * 0.6, 0.56, 7), n + Z * 0.3, 0.035, [(0.72, 'paper'), (1.0, 'red')], 'blue', BACKB, AN)
    ori_tail(c, [(0, 0.48, 1.00), (0.10, 1.06, 0.58), (0.28, 1.66, 0.66), (0.32, 2.02, 1.30)], 8, 0.27, cols=('paper', 'blue', 'paper', 'red'), fan=0.74, bands=[(0.56, 'paper'), (0.66, 'gold'), (1.0, 'red')])


def folded_star(c, at, n, R, bind, anchor=None, cols=('red', 'gold'), k=8, deep=0.28):
    """A ball of folded points."""
    at = Vector(at); N, u, v = frame(n, up=Y)
    for g in range(k): a = g / k * TAU; e, f = u * math.cos(a) + v * math.sin(a), u * math.cos(a + math.pi / k) + v * math.sin(a + math.pi / k); h = u * math.cos(a - math.pi / k) + v * math.sin(a - math.pi / k); hull(c, [at + e * R, at + f * R * 0.46, at + h * R * 0.46, at + N * R * deep, at - N * R * deep * 0.5], cols[g % len(cols)], bind, anchor)


def thousandfold(c):
    colors(c, **PAPER, paper='#fdf8ee', red='#a01e2e', blue='#1f3566', gold='#ecba40', gold2='#f7dc8a', ink='#4a5a78')
    ori_body(c, 1.24, r=0.215, belly='red', cuff='gold', seg=10); ori_head(c, '#ffb42e', big=1.13, L=0.92, frill=9, fr=0.68, horn=0.86, horns=2, brow='gold', beard=0.56); spine_folds(c, 6, 0.36, 'gold')
    # a ruff of pleats and the star on its brow
    for q, R, z, cols in ((0.30, 0.74, 2.02, [(0.62, 'paper'), (0.72, 'gold'), (1.0, 'red')]), (0.24, 0.56, 2.12, [(0.70, 'paper'), (1.0, 'gold')])):
        for s in (1, -1): r = Vector((0, 0.08, z)); m = 15; VV = [r + Vector((s * math.sin(a), -math.cos(a), 0)) * R for a in [lerp(0.02, math.pi - 0.02, i / (m - 1)) for i in range(m)]]; pleats(c, r - Z * 0.02, [p - Z * 0.14 for p in VV], Z, 0.055, cols, 'blue', NECK, NK, inner=q / R)
    folded_star(c, (0, -0.42, 3.05), (0, -1, 0.35), 0.24, HEAD, HA, ('gold', 'red')); hull(c, [(0.20, -0.20, 2.94), (-0.20, -0.20, 2.94), (0, -0.40, 2.92), (0, 0.10, 2.98), (0, -0.16, 3.62)], 'red', HEAD, HA); [hull(c, [(0.26 * s, -0.12, 2.92), (0.10 * s, -0.24, 2.94), (0.18 * s, 0.10, 2.95), (0.30 * s, -0.10, 3.40)], 'gold', HEAD, HA) for s in (1, -1)]
    for s, side in ((1, 'L'), (-1, 'R')):
        Bs, ans = shoulder(s, side); folded_star(c, (0.68 * s, 0.14, 2.08), (0.55 * s, -0.10, 1), 0.50, Bs, ans, ('red', 'gold', 'paper'), k=9, deep=0.42); folded_star(c, (0.71 * s, 0.13, 2.18), (0.55 * s, -0.10, 1), 0.27, Bs, ans, ('blue', 'gold2'), k=8, deep=0.5)
        fan_wing(c, s, (0.24, 0.58, 1.86), (0.06, 0.14, 1), (1.0, 0.24, -0.20), lambda t: 2.10 + 0.50 * math.sin(math.pi * t), 19, 0.072, [(0.28, 'paper'), (0.33, 'gold'), (0.62, 'paper'), (0.68, 'gold'), (0.88, 'red'), (1.0, 'gold2')]); fan_wing(c, s, (0.22, 0.68, 1.46), (1.0, 0.26, 0.05), (0.42, 0.30, -1), lambda t: 1.45 + 0.25 * math.sin(math.pi * t), 13, 0.060, [(0.42, 'paper'), (0.50, 'gold'), (0.84, 'blue'), (1.0, 'gold2')], back='red', rib='gold')
        B, an = arm(s, side); r = (1.36 * s, 0.17, 1.83); VV = [Vector(r) + Vector((0.10 * s, math.cos(a), math.sin(a))) * 0.44 for a in [i / 14 * TAU for i in range(15)]]; pleats(c, r, VV, (-s, 0, 0), 0.040, [(0.74, 'paper'), (1.0, 'red')], 'gold', B, an, inner=0.42)
    for k in range(7): a = math.pi + (k - 3) * 0.42; p, n = torso(c, a, 1.04, 0.20); pleats(c, p, arc_tips(p, n * 0.42 - Z + n.cross(Z) * 0.6, n * 0.42 - Z - n.cross(Z) * 0.6, 0.74, 7), n + Z * 0.3, 0.040, [(0.62, 'paper' if k % 2 else 'red'), (0.72, 'gold'), (1.0, 'red' if k % 2 else 'blue')], 'gold2', BACKB, AN)
    ori_tail(c, [(0, 0.50, 1.00), (0.12, 1.12, 0.54), (0.34, 1.80, 0.62), (0.40, 2.24, 1.36)], 10, 0.31, cols=('paper', 'red', 'gold', 'paper', 'blue', 'gold'), fan=0.96, bands=[(0.44, 'paper'), (0.52, 'gold'), (0.84, 'red'), (1.0, 'gold2')])


# ================================================================================================ bats whose wings are an open book
BAT = dict(page='#fbf2da', page2='#eadcb8', ink='#4c4660', dark='#241c30', inner='#e8a0a4', nose='#d98a94', cheek='#e88a98', tooth='#fffaf0', brass='#d9a93e', gold='#e9b840')


def wing_bind(s, side, k=0.42):
    def f(p):
        t = smooth((abs(p[0]) - 0.30) / 1.5) * k; return {'Torso': 1 - t, 'UpperArm.' + side: t}
    return f


def book_wing(c, s, side, W, H, at=(0.05, 0.50, 1.62), rise=0.42, back=0.30, cover='cover', edge='cover2', lines_=7, corner=None, boss=None, points=3, marks=(), thick=0.055, bind=None, anchor=AN, bone='fur', claw='brass', initial=None, frame_=None, r=0.050, sway=0.0):
    """Half of an open book: the board of the cover behind, a few leaves with torn edges, and the arm of a bat along the top."""
    bind = bind or wing_bind(s, side); o = Vector((at[0] * s, at[1], at[2])); d = Vector((math.cos(back) * s, math.sin(back), 0)); n = Vector((math.sin(back) * s, -math.cos(back), 0))
    top = lambda x: H * 0.5 + rise * x ** 1.3; low = lambda x, dip: -H * 0.5 + rise * 0.55 * x + dip * abs(math.sin(math.pi * points * x)) ** 0.7
    place = lambda x, z, f: o + d * x * W + Z * z + n * f; swell = lambda x: 0.20 * W * 0.5 * math.sin(math.pi * min(1, x * 1.25 + 0.04)) ** 0.8 * (1 - 0.55 * x)
    A, M = 6 * points, 4
    for lay_, (sh, q, col) in enumerate(((0.96, 0.02, 'page2'), (0.93, 0.05, 'page'), (0.90, 0.08, 'page2'), (0.87, 0.11, 'page'))):   # the leaves
        VV, FF = [], []
        for i in range(A + 1):
            x = i / A; X_ = x * sh
            for j in range(M + 1): zz = lerp(low(x, H * 0.16) + 0.035 * lay_, top(X_) - 0.045 - 0.012 * lay_, j / M); VV.append(place(X_, zz, swell(X_) * (0.25 + lay_ * 0.25) + q))
        for i in range(A):
            for j in range(M): k = i * (M + 1) + j; FF.append((k, k + M + 1, k + M + 2, k + 1) if s > 0 else (k, k + 1, k + M + 2, k + M + 1))
        ob = mesh_obj('page', VV, FF); mod(ob, 'SOLIDIFY', thickness=0.018, offset=0); c.add(ob, col, bind, anchor=anchor)
    f = lambda x, z: place(x, z, swell(x) + 0.125)
    for j in range(lines_):   # the lines, in words
        z0 = lerp(H * 0.40, -H * 0.26, j / max(1, lines_ - 1)); x = 0.12 if not (initial and j < 2) else 0.34; k = 0
        while x < 0.80: w = 0.05 + 0.09 * rnd(k + j * 9, W); e = min(0.82, x + w); up = rise * 0.80 * ((x + e) / 2) ** 1.3; c.add(sweep([f(x, z0 + up), f((x + e) / 2, z0 + up), f(e, z0 + up)], H * 0.013, flat=0.5, up=n, ring=4, samples=1, name='word'), 'ink', bind, anchor=anchor); x = e + 0.035; k += 1
    if initial: ball_at(c, f(0.21, H * 0.35), H * 0.085, initial, bind, (1, 1, 0.25), 'initial', anchor=anchor, seg=4, rings=3, d=n)
    # the board
    VV, FF, m = [], [], 8
    for i in range(m + 1): x = i / m; VV += [place(x * 1.02, low(x, 0) - 0.05, -0.04 - 0.02 * math.sin(math.pi * x)), place(x * 1.02, top(x) + 0.03, -0.04 - 0.02 * math.sin(math.pi * x))]
    for i in range(m): k = i * 2; FF.append((k, k + 2, k + 3, k + 1) if s > 0 else (k, k + 1, k + 3, k + 2))
    ob = mesh_obj('board', VV, FF, sharp=40); mod(ob, 'SOLIDIFY', thickness=thick, offset=0); mod(ob, 'BEVEL', width=0.012, segments=1); c.add(ob, cover, bind, anchor=anchor)
    rim = [place(0.06, low(0.06, 0) - 0.02, -0.095)] + [place(x, low(x, 0) - 0.02, -0.105) for x in (0.5, 0.97)] + [place(0.97, top(0.97), -0.105)] + [place(x, top(x), -0.105) for x in (0.5, 0.06)]; [c.add(sweep([a, b], 0.020, ring=5, samples=1, name='tooling'), edge, bind, anchor=anchor) for a, b in zip(rim, rim[1:])]
    if corner:
        for x, z, g in ((1.0, top(1.0), -1), (1.0, low(1.0, 0) - 0.05, 1)): q = place(x * 1.02, z + 0.03 * (g < 0), -0.04); u = -d * 0.30 * W * 0.55; v = Z * g * 0.30 * H * 0.6 + u * -rise * 0.0; hull(c, [q + e + n * h for e in (d * 0.03, u, v, (u + v) * 0.30) for h in (0.055, -0.065)], corner, bind, anchor); ball_at(c, q + (u + v) * 0.28 - n * 0.075, 0.045 * H, corner, bind, name='stud', anchor=anchor, seg=9, rings=6); ball_at(c, q + d * 0.02, 0.050 * H, corner, bind, name='stud', anchor=anchor, seg=9, rings=6)
    if boss: p = place(0.52, (top(0.52) + low(0.52, 0)) / 2, -0.075); turned(c, p, -n, [(0.19 * H, 0), (0.20 * H, 0.03), (0.13 * H, 0.05), (0.08 * H, 0.09), (0.01, 0.10)], boss, bind, anchor, seg=20, name='boss')
    if frame_:
        P = [place(x, z, swell(x) + 0.128) for x, z in ((0.08, -H * 0.36 + 0.05), (0.08, H * 0.45), (0.45, H * 0.44 + rise * 0.30), (0.84, H * 0.43 + rise * 0.72))]; c.add(sweep(P, H * 0.012, ring=4, samples=3, name='frame'), frame_, bind, anchor=anchor)
    # the arm along the upper edge with the thumb at the wrist
    P = [place(0.0, H * 0.34, 0.05), place(0.30, top(0.30) + 0.03, 0.07), place(0.64, top(0.64) + 0.05, 0.05), place(1.0, top(1.0) + 0.05, 0.0)]; c.add(sweep(P, [r * 1.9, r * 1.35, r * 1.1, r * 0.6], ring=9, samples=5, name='arm'), bone, bind, anchor=anchor); w = place(0.64, top(0.64) + 0.06, 0.05); c.add(sweep([w, w + Z * 0.14 + n * 0.05, w + Z * 0.20 + n * 0.15], [r * 0.9, r * 0.6, 0.004], ring=7, samples=4, name='thumb'), claw, bind, anchor=anchor)
    for k, (x, col) in enumerate(marks): p = place(x, low(x, 0) + 0.10, swell(x) + 0.10); e = Vector((0.05 * s, -0.03, -1)); c.add(sweep([p, p + e * H * 0.30, p + e * H * 0.52 + d * 0.05], [H * 0.050, H * 0.052, H * 0.056], flat=0.14, up=n, ring=6, samples=3, name='ribbon'), col, bind, anchor=anchor)


def spine_of(c, H, at=(0, 0.50, 1.62), color='cover', band='cover2', r=0.13, n=4):
    """The back of the book, with its raised bands."""
    o = Vector(at) + Y * 0.05; c.add(sweep([o - Z * H * 0.54, o, o + Z * H * 0.54], r, flat=0.75, up=Y, ring=12, samples=3, name='spine'), color, BACKB, anchor=AN)
    for k in range(n): z = lerp(-0.40, 0.40, k / (n - 1)) * H; put(c.add(torus(r * 0.99, r * 0.19, 'band', seg=16, ring=6), band, BACKB, anchor=AN), o + Z * z, Z, scale=(1, 0.78, 1))


def bat_ear(c, s, b, at=(0.30, 0.06, 2.76), L=0.66, w=0.20, bind=HEAD, anchor=HA, out=0.45, rib=True, dog=None):
    """A big thin ear; `dog` = a corner turned down, as people do with pages."""
    e = Vector((at[0] * s * b, at[1], at[2])); d = Vector((out * s, 0.02, 1)).normalized(); up = Vector((0.12 * s, -1, 0.05)); q = L * b; c.add(sweep([e - d * 0.08, e + d * q * 0.40, e + d * q * 0.76, e + d * q], [w * b * 0.80, w * b, w * b * 0.60, 0.014], flat=0.32, up=up, ring=13, samples=5, name='ear'), 'fur', bind, anchor=anchor); nn = FRONT * w * b * 0.30; c.add(sweep([e + d * 0.02 + nn, e + d * q * 0.42 + nn * 1.08, e + d * q * 0.86 + nn * 0.4], [w * b * 0.42, w * b * 0.68, 0.012], flat=0.20, up=up, ring=10, samples=4, name='ear_in'), 'inner', bind, anchor=anchor)
    if rib:
        for k in range(3): p = e + d * q * (0.24 + 0.17 * k) + nn * 1.28; u = d.cross(FRONT) * w * b * 0.44; c.add(sweep([p - u, p - Z * 0.02, p + u], [0.005, 0.011, 0.005], ring=4, samples=2, name='rib'), 'nose', bind, anchor=anchor)
    if dog: p = e + d * q * 0.80 + X * s * w * b * 0.30 - nn * 0.2; hull(c, [p + X * s * 0.10, p + d * 0.16, p - X * s * 0.10 - d * 0.10, p + nn * 0.9], dog, bind, anchor)


def bat_head(c, iris='#c8861e', big=1.0, ears=0.66, w=0.20, fang=0.10, brow=None, eye=0.150, lid=None, out=0.45, dog=None, peak=False, tuft=True, smile=1.0):
    b = big; ce = Vector((0, 0.05, 2.46)); rad = (0.52 * b, 0.49 * b, 0.47 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=15); ball_at(c, (0, -0.42 * b, 2.30), 0.215 * b, 'muzzle', HEAD, (1.25, 0.85, 0.80), 'muzzle', seg=18, rings=10)
    ball_at(c, (0, -0.615 * b, 2.365), 0.070 * b, 'nose', HEAD, (1.45, 0.7, 0.8), 'nose', seg=12, rings=8); c.add(sweep([(0, -0.60 * b, 2.38), (0, -0.605 * b, 2.47), (0, -0.555 * b, 2.54)], [0.055 * b, 0.045 * b, 0.005], flat=0.4, up=FRONT, ring=8, samples=3, name='nose_leaf'), 'nose', HEAD)
    for s in (1, -1):
        c.add(sweep([(0, -0.610 * b, 2.27), (0.12 * s * b, -0.600 * b, 2.215), (0.27 * s * b, -0.500 * b, 2.265 + 0.03 * smile)], [0.012, 0.017, 0.005], ring=5, samples=4, name='mouth'), 'dark', HEAD); c.add(sweep([(0.115 * s * b, -0.600 * b, 2.225), (0.115 * s * b, -0.625 * b, 2.225 - fang * b)], [0.030 * b, 0.003], ring=7, samples=2, name='fang'), 'tooth', HEAD); ball_at(c, on(ce, rad, 0.98 * s, -0.22, 0.985), 0.090, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.8 * s, -0.56, -0.15)); bat_ear(c, s, b, L=ears, w=w, out=out, dog=dog if s > 0 else None)
        if brow: c.add(sweep([(0.07 * s * b, -0.465 * b, 2.715), (0.24 * s * b, -0.440 * b, 2.800), (0.43 * s * b, -0.27 * b, 2.80)], [0.030, 0.056, 0.010], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
    if tuft:
        for k in range(5): x = (k - 2) * 0.09; o = Vector((x * b, -0.14, 2.88)); curl(c, [o, o + Vector((x * 0.4, -0.10, 0.16)), o + Vector((x * 1.2, -0.22, 0.20 - 0.02 * abs(k - 2)))], 0.055, 'fur2', HEAD, HA, n=3)
    if peak: [curl(c, [(0.02 * s, -0.18, 2.92), (0.15 * s, -0.36, 2.88), (0.10 * s, -0.475, 2.77), (0.0, -0.50, 2.68)], 0.10, 'fur2', HEAD, HA, up=FRONT, n=4) for s in (1, -1)]
    new_eyes(c, (0.232 * b, -0.415 * b, 2.590), eye, 0.40, iris, big=0.92, lid=lid)


def bat_body(c, big=1.0, r=0.165, paw=0.19, wide=0.80, ruff_=9, ruffL=0.34):
    frog_base(c, 'fur', 'muzzle', wide=wide); c.scale((0.98 * big, 1.0 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='fur', r=r, paw=paw, foot='fur2', claws='claw', clawr=0.032)
    for j in range(2):
        for k in range(ruff_): a = (k - (ruff_ - 1) / 2) / ruff_ * 5.0 + 0.15 * j; d = Vector((math.sin(a), -math.cos(a), 0)); o = Vector((d.x * 0.36 * big, 0.06 + d.y * 0.36 * big, 1.98 + 0.08 * j)); curl(c, [o, o + d * 0.16 - Z * ruffL * 0.35, o + d * 0.14 - Z * ruffL * (1 - 0.25 * j)], 0.075 * big, ('ruff', 'fur2')[j], NECK, NK, up=d, n=4)


def leaflit(c):
    colors(c, **BAT, fur='#8674ac', fur2='#6c5a94', muzzle='#efe6dc', cover='#4f90c0', cover2='#f3e6c0', mark='#dd4a4a')
    chicken_ball(c, 'fur'); eyes(c, *HEN_EYES, iris='#d8962a', big=0.92); f = ball_skin(c); ball_at(c, (0, -0.34, 0.42), 0.55, 'muzzle', BLOB, (1.02, 0.98, 0.70), 'belly', seg=20, rings=12); ball_at(c, (0, -0.885, 0.585), 0.070, 'nose', BLOB, (1.45, 0.75, 0.8), 'nose'); mouth(c, (0, -0.895, 0.44), 0.11, 'dark', BLOB)
    for s, side in ((1, 'L'), (-1, 'R')):
        c.add(sweep([(0.075 * s, -0.905, 0.435), (0.075 * s, -0.925, 0.34)], [0.028, 0.003], ring=7, samples=2, name='fang'), 'tooth', BLOB); p, n = f(0.98 * s, -0.36); ball_at(c, p, 0.10, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=n); bat_ear(c, s, 1.0, (0.44, 0.04, 1.32), 0.86, 0.30, TOP, (0.35 * s, 0, 1.35), out=0.70, dog='page' if s > 0 else None)
        book_wing(c, s, side, 1.36, 0.92, at=(0.04, 0.80, 1.02), rise=0.50, back=0.20, lines_=6, bind='near:Head,Body', anchor=(0.2 * s, 0.75, 0.9), points=2, r=0.040); ball_at(c, (0.38 * s, -0.46, 0.09), 0.165, 'fur2', PB, (0.95, 1.30, 0.62), 'foot', seg=13); ball_at(c, (0.74 * s, -0.46, 0.40), 0.12, 'fur', PF, (0.9, 1.1, 0.95), 'paw', seg=12)
        for k in range(2): c.add(sweep([((0.32 + 0.12 * k) * s, -0.64, 0.07), ((0.31 + 0.14 * k) * s, -0.74, 0.02)], [0.030, 0.004], ring=6, samples=2, name='claw'), 'dark', PB)
    c.add(sweep([(0, 0.88, 0.50), (0, 0.90, 1.00), (0, 0.88, 1.50)], 0.10, flat=0.75, up=Y, ring=10, samples=3, name='spine'), 'cover', 'near:Head,Body', anchor=(0, 0.75, 0.9)); c.add(sweep([(0.03, 0.92, 0.46), (0.07, 0.99, 0.28), (0.05, 1.05, 0.12)], [0.060, 0.062, 0.066], flat=0.15, up=Y, ring=6, samples=3, name='ribbon'), 'mark', 'near:Head,Body', anchor=(0, 0.75, 0.9))
    for k in range(5): x = (k - 2) * 0.10; o = Vector((x, -0.08, 1.60 - 0.02 * abs(k - 2))); curl(c, [o, o + Vector((x * 0.4, -0.10, 0.14)), o + Vector((x * 1.2, -0.24, 0.16))], 0.060, 'fur2', TOP, (0, 0, 1.5), n=3)


def folibat(c):
    colors(c, **BAT, fur='#6e5c98', ruff='#8f7eb8', fur2='#54447c', muzzle='#e8ddd2', cover='#339484', cover2='#f0e0b0', mark='#dd5a3a', mark2='#e9b840', claw='#2a2036')
    bat_body(c, 0.92); bat_head(c, '#dc9a2c', ears=0.70, dog='page')
    for s, side in ((1, 'L'), (-1, 'R')): book_wing(c, s, side, 1.42, 1.16, rise=0.40, lines_=7, marks=((0.12, 'mark'),) if s > 0 else (), initial='mark')
    spine_of(c, 1.16)


def paperbat(c):
    colors(c, **BAT, fur='#5a4a80', ruff='#7d6ca6', fur2='#40345f', muzzle='#ded0c8', cover='#c23c36', cover2='#f2d890', mark='#2f7fa8', mark2='#e9b840', claw='#221a2e', candle='#fff4da', wick='#ffb93a')
    bat_body(c, 1.02, r=0.18, paw=0.205, ruff_=11, ruffL=0.42); bat_head(c, '#e8a32a', big=1.05, ears=0.84, w=0.225, fang=0.13, brow='fur2', dog='page')
    for s, side in ((1, 'L'), (-1, 'R')): book_wing(c, s, side, 1.78, 1.36, rise=0.56, lines_=8, points=4, marks=((0.12, 'mark'), (0.22, 'mark2')) if s > 0 else (), initial='mark', frame_='cover')
    spine_of(c, 1.36, r=0.145)
    # a reading lamp, for telling stories at night: a candle in a brass holder
    B, an = arm(-1, 'R'); UPR = Vector((0.80, -0.05, 0.60)).normalized(); o = Vector((-1.66, -0.14, 1.83)) + UPR * 0.20; turned(c, o, UPR, [(0.20, 0), (0.21, 0.035), (0.10, 0.045), (0.085, 0.14), (0.01, 0.14)], 'brass', B, an, seg=18, name='holder'); c.add(sweep([o + UPR * 0.10, o + UPR * 0.38], 0.062, ring=10, samples=1, name='candle'), 'candle', B, anchor=an); c.add(sweep([o + UPR * 0.38, o + UPR * 0.47, o + UPR * 0.58], [0.028, 0.040, 0.004], ring=8, samples=3, name='flame'), 'wick', B, anchor=an); put(c.add(torus(0.065, 0.016, 'ring', seg=12, ring=6), 'brass', B, anchor=an), o + UPR * 0.05 - Y * 0.24, X)


def clasp(c, a, b, bind, anchor=None, w=0.10, color='leather', metal='brass'):
    """A leather strap with a brass buckle."""
    a, b = Vector(a), Vector(b); mid = a.lerp(b, 0.5) + FRONT * 0.07; c.add(sweep([a, mid, b], w, flat=0.22, up=FRONT, ring=8, samples=5, name='strap'), color, bind, anchor=anchor); c.add(lay(outline([(-0.11, -0.12), (0.11, -0.12), (0.11, 0.12), (-0.11, 0.12)], 0.05, 'buckle', bevel=0.02), mid + FRONT * 0.035, X, Z, FRONT), metal, bind, anchor=anchor); ball_at(c, mid + FRONT * 0.075, 0.035, 'dark', bind, name='hole', anchor=anchor, seg=8, rings=5)


def hardbat(c):
    colors(c, **BAT, fur='#483a64', ruff='#6c5c8c', fur2='#30264a', muzzle='#d6c6c0', cover='#7a2c26', cover2='#d8a83c', leather='#5a2420', mark='#2f7fa8', mark2='#e9b840', claw='#d8c8a0')
    bat_body(c, 1.12, r=0.215, paw=0.245, wide=0.92, ruff_=13, ruffL=0.46); bat_head(c, '#f0ac2c', big=1.08, ears=0.78, w=0.235, fang=0.17, brow='fur2', lid='fur')
    for s, side in ((1, 'L'), (-1, 'R')):
        book_wing(c, s, side, 2.02, 1.62, at=(0.05, 0.54, 1.62), rise=0.58, lines_=9, points=4, corner='brass', boss='brass', thick=0.085, marks=((0.12, 'mark'),) if s > 0 else ((0.30, 'mark2'),), initial='cover', frame_='cover', r=0.060); B, an = arm(s, side)
        # forearms bound in leather, brass at the elbows
        c.add(sweep([(1.02 * s, 0.17, 1.83), (1.22 * s, 0.17, 1.83), (1.42 * s, 0.17, 1.83)], [0.245, 0.260, 0.275], ring=16, samples=3, name='binding'), 'cover', B, anchor=an); [put(c.add(torus(0.262, 0.030, 'band', seg=20, ring=6), 'cover2', B, anchor=an), (x * s, 0.17, 1.83), X) for x in (1.05, 1.22, 1.39)]
        Bs, ans = shoulder(s, side); q = Vector((0.66 * s, 0.15, 2.02)); hull(c, [q + Vector((0.30 * s, -0.30, -0.10)), q + Vector((0.30 * s, 0.30, -0.10)), q + Vector((-0.16 * s, -0.28, 0.12)), q + Vector((-0.16 * s, 0.28, 0.12)), q + Vector((0.16 * s, 0, 0.26)), q + Vector((0.42 * s, 0, 0.04))], 'brass', Bs, ans); [ball_at(c, q + Vector((0.24 * s, y, 0.05)), 0.055, 'cover', Bs, name='stud', anchor=ans, seg=9, rings=6) for y in (-0.17, 0.17)]
    spine_of(c, 1.66, at=(0, 0.56, 1.62), r=0.185, n=5); p = [torso(c, a, 1.22, 0.05)[0] for a in (-0.95, 0.95)]; clasp(c, p[0], p[1], TORSO, CHEST, 0.105); p = [torso(c, a, 1.60, 0.05)[0] for a in (-0.85, 0.85)]; clasp(c, p[0], p[1], TORSO, CHEST, 0.085)


def vampyrus(c):
    colors(c, **{**BAT, 'muzzle': '#d4c6cc'}, fur='#37294f', ruff='#5a4a7a', fur2='#1f1732', cover='#241a3c', cover2='#e4b440', leather='#5a1c2a', lining='#a8242e', mark='#b8262e', mark2='#e9b840', claw='#e4b440', gem='#e02c3c', silver='#cfd6e4', plume='#f6efe0')
    bat_body(c, 1.18, r=0.225, paw=0.250, wide=0.90, ruff_=11, ruffL=0.40); bat_head(c, '#ff4a3a', big=1.10, ears=0.98, w=0.245, fang=0.20, brow='fur2', lid='fur', tuft=False, peak=True, out=0.40)
    for s, side in ((1, 'L'), (-1, 'R')):
        book_wing(c, s, side, 2.40, 1.96, at=(0.05, 0.62, 1.66), rise=0.80, back=0.24, lines_=10, points=5, corner='gold', boss='gold', thick=0.09, marks=((0.12, 'mark'), (0.24, 'mark2')) if s > 0 else ((0.16, 'mark'),), initial='mark', frame_='gold', r=0.070, claw='gold')
        for k in range(3): h = 0.40 - 0.10 * k; q = Vector(((0.26 + 0.12 * k) * s, 0.36 - 0.14 * k, 2.02)); VV = [q, q + Vector((0.34 * s, 0.04 - 0.10 * k, -0.02)), q + Vector((0.52 * s, 0.10 - 0.16 * k, 0.66 + h)), q + Vector((0.10 * s, 0.22 - 0.02 * k, 0.80 + h * 0.6))]; sheet2(c, VV, [(0, 1, 2, 3) if s > 0 else (0, 3, 2, 1)], 'page' if k < 2 else 'lining', 'lining' if k < 2 else 'cover', NECK, NK, thick=0.022, gap=0.016)
        B, an = arm(s, side); c.add(sweep([(1.10 * s, 0.17, 1.83), (1.30 * s, 0.17, 1.83), (1.46 * s, 0.17, 1.83)], [0.235, 0.275, 0.330], ring=18, samples=3, name='sleeve', sharp=60), 'lining', B, anchor=an); put(c.add(torus(0.325, 0.036, 'hem', seg=22, ring=6), 'gold', B, anchor=an), (1.46 * s, 0.17, 1.83), X)
        for k in range(8): a = k / 8 * TAU; m = Vector((0, math.cos(a), math.sin(a))); o = Vector((1.44 * s, 0.17, 1.83)) + m * 0.20; hull(c, [o + m * 0.02, o + Vector((0.18 * s, 0, 0)) + m * 0.16 + Vector((0, -math.sin(a), math.cos(a))) * 0.09, o + Vector((0.18 * s, 0, 0)) + m * 0.16 - Vector((0, -math.sin(a), math.cos(a))) * 0.09, o + Vector((0.20 * s, 0, 0)) + m * 0.02], 'page', B, an)
    spine_of(c, 2.00, at=(0, 0.66, 1.64), r=0.21, n=6, band='gold'); f = cape(c, 1.96, 0.74, 1.10, 0.34, 'cover', 'lining', drop=0.45, hem='gold', hemr=0.040, lift=0.03)
    # a waistcoat, a jabot of pages, a brooch
    for k in range(4): p, n = torso(c, 0, 1.80 - 0.10 * k, 0.08); w = 0.20 - 0.022 * k; pleats(c, p + Z * 0.08, arc_tips(p + Z * 0.08, (-1, -0.25, -0.75), (1, -0.25, -0.75), w + 0.08, 7), FRONT, 0.026, [(0.80, 'page'), (1.0, 'page2')], 'page2', NECK, NK)
    p, n = torso(c, 0, 1.92, 0.20); turned(c, p, (0, -1, 0.1), [(0.13, 0), (0.135, 0.03), (0.10, 0.05), (0.01, 0.05)], 'gold', NECK, NK, seg=18, name='brooch'); ball_at(c, p + FRONT * 0.05, 0.085, 'gem', NECK, (1, 1, 0.5), 'gem', anchor=NK, seg=12, rings=7, d=FRONT)
    for k in range(3): p, n = torso(c, 0, 1.34 - 0.17 * k); button(c, p + n * 0.01, n, 0.058, 'gold', TORSO, CHEST, th='dark')
    # a monocle on a chain, and the quill with which it puts the better word back
    q = Vector((0.262, -0.625, 2.635)); d = Vector((0.36, -1, 0.03)).normalized(); put(c.add(torus(0.185, 0.026, 'monocle', seg=24, ring=7), 'gold', HEAD), q, d); c.add(sweep([q + X * 0.18, (0.62, -0.44, 2.36), (0.50, -0.44, 2.08)], 0.011, ring=5, samples=5, name='chain'), 'gold', HEAD)
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.14, 1.83)); u = Vector((0.62, -0.20, 0.78)).normalized(); c.add(sweep([o - u * 0.34, o + u * 0.30, o + u * 1.30], [0.012, 0.024, 0.008], ring=6, samples=2, name='shaft'), 'plume', B, anchor=an); c.add(sweep([o - u * 0.34, o - u * 0.50], [0.026, 0.003], ring=6, samples=1, name='nib'), 'gold', B, anchor=an); c.add(sweep([o + u * 0.24, o + u * 0.70 + X * 0.04, o + u * 1.12 + X * 0.02, o + u * 1.46 - X * 0.12], [0.02, 0.17, 0.15, 0.01], flat=0.10, up=FRONT, ring=10, samples=5, name='feather'), 'mark', B, anchor=an)


HN, F = 'mon-blob-chicken', 'mon-big-frog'
DESIGNS = {
    'conkit': (HN, 'blob', conkit), 'chestnip': (F, 'big', chestnip), 'russetail': (F, 'big', russetail), 'autumnace': (F, 'big', autumnace), 'octoberon': (F, 'big', octoberon),
    'fawnel': (HN, 'blob', fawnel), 'brackbuck': (F, 'big', brackbuck), 'branchorn': (F, 'big', branchorn), 'stagrove': (F, 'big', stagrove), 'antlerion': (F, 'big', antlerion),
    'creaslet': (HN, 'blob', creaslet), 'foldrake': (F, 'big', foldrake), 'pleatwing': (F, 'big', pleatwing), 'origon': (F, 'big', origon), 'thousandfold': (F, 'big', thousandfold),
    'leaflit': (HN, 'blob', leaflit), 'folibat': (F, 'big', folibat), 'paperbat': (F, 'big', paperbat), 'hardbat': (F, 'big', hardbat), 'vampyrus': (F, 'big', vampyrus),
}
if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
