"""The four families of Mount Mumble (dex 192-211). Same tools and usage as designs.py:
python volcano.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from designs import colors, X, Y, Z, FRONT, BACK, UP, DOWN
from desert import hide, slab
from isles import eyes, chicken_ball, mouth, HEN_EYES, TORSO, HIPS, HEAD, BACKB
from jungle import ball_at, new_eyes, stub, frog_base, block, arm_weights, on, zigzag, AN, BLOB
from clockwork import frame, turned, loop, girdle, helix, limbs, hexagon

TAU = math.tau
CHEST = (0, -0.1, 1.45)
TOP = 'near:Head2,Head3'


def rnd(k, seed=0.0):
    """The same small whim every time: 0..1."""
    q = math.sin(k * 12.9898 + seed * 78.233) * 43758.5453; return q - math.floor(q)


def arm(s, side): return 'near:LowerArm.' + side, (1.25 * s, 0.17, 1.83)


def shoulder(s, side): return 'near:UpperArm.%s,Torso' % side, (0.5 * s, 0.15, 1.95)


def fib(n, seed=0.0):
    """Points spread evenly over a ball."""
    for k in range(n):
        z = 1 - 2 * (k + 0.5) / n; q = math.sqrt(1 - z * z); a = k * 2.39996 + seed; yield Vector((math.cos(a) * q, math.sin(a) * q, z))


def crack(c, pts, r, color, bind, anchor=None):
    """A seam in the crust with the melt showing: a crooked line, thick in the middle."""
    n = len(pts) - 1
    for i in range(n):
        f = lambda t: r * (0.35 + 0.65 * math.sin(math.pi * min(1, max(0, t)))); c.add(sweep([pts[i], pts[i + 1]], [f(i / n), f((i + 1) / n)], ring=5, samples=1, name='seam'), color, bind, anchor=anchor)


def seam_on(c, ce, rad, way, r, color, bind, anchor=None, k=1.0, seed=0.0, n=6):
    """A crack along (turn, height) stations on an ellipsoid."""
    pts = [];
    for i in range(n + 1):
        t = i / n * (len(way) - 1); j = min(len(way) - 2, int(t)); f = t - j; w = 0.085 if 0 < i < n else 0
        a = lerp(way[j][0], way[j + 1][0], f) + (rnd(i, seed) - 0.5) * 2 * w; e = lerp(way[j][1], way[j + 1][1], f) + (rnd(i, seed + 7) - 0.5) * 2 * w; pts.append(on(ce, rad, a, e, k))
    crack(c, pts, r, color, bind, anchor)
    return pts


def torso(c, a, z, lift=0.0):
    """The skin of the trunk at a turn (0 = front) and a height; the arms do not get in the way."""
    if not hasattr(c, '_trunk'):
        keep = set(c.pick(bones=['Torso', 'Abdomen', 'Hips'], min_w=0.7)); c._trunk = BVHTree.FromPolygons(c.v, [p for p in c.polys if all(v in keep for v in p)])
    d = Vector((math.sin(a), -math.cos(a), 0)); o = Vector((0, 0.05, z)); p, n, _, _ = c._trunk.ray_cast(o + d * 3, -d, 6)
    if p is None: p, n, _, _ = c._trunk.find_nearest(o + d)
    return p + d * lift, n


def torso_seam(c, way, r, color='lava', seed=0.0, n=7):
    """A glowing crack along (turn, height) stations on the trunk."""
    pts = []
    for i in range(n + 1):
        t = i / n * (len(way) - 1); j = min(len(way) - 2, int(t)); f = t - j; w = 1 if 0 < i < n else 0
        pts.append(torso(c, lerp(way[j][0], way[j + 1][0], f) + (rnd(i, seed) - 0.5) * 0.26 * w, lerp(way[j][1], way[j + 1][1], f) + (rnd(i, seed + 7) - 0.5) * 0.10 * w, 0.004)[0])
    crack(c, pts, r, color, BACKB, AN)


def cooled(c, o, R, bind, anchor=None, n=16, melt='lava', color='crust', seed=0.0, scale=(1.05, 1.0, 0.82), low=-0.55, big=0.60):
    """A shoulder of melt under plates that have already set; it only glows between them."""
    o = Vector(o); ball_at(c, o, R * 0.95, melt, bind, scale, 'heat', anchor=anchor, seg=16, rings=10)
    for k, d in enumerate(fib(n, seed)):
        if d.z < low: continue
        p = o + Vector((d.x * scale[0], d.y * scale[1], d.z * scale[2])) * R; nn = Vector((d.x / scale[0], d.y / scale[1], d.z / scale[2])).normalized(); q = R * big * (0.86 + 0.24 * rnd(k, seed + 1))
        put(c.add(slab(q, q * 0.92, R * 0.24, n=6, seed=k * 1.7 + seed), color, bind, anchor=anchor), p - nn * R * 0.13, nn, roll=k * 1.1)


def hoofs(c, color='skin', hoof='hoof', r=0.22, cuff=None, wide=0.27, foot='skin', cloven=True):
    """Smooth sleeves for the arms, cloven hoofs at the ends of arms and legs."""
    for s, side in ((1, 'L'), (-1, 'R')):
        stub(c, s, side, 1.50, 1.36); B, an = arm(s, side)
        c.add(sweep([(0.42 * s, 0.17, 1.80), (0.74 * s, 0.17, 1.83), (1.06 * s, 0.17, 1.83), (1.38 * s, 0.17, 1.83), (1.56 * s, 0.17, 1.83)], [r * 1.12, r * 1.0, r * 0.94, r * 0.98, r * 1.04], ring=14, samples=4, name='sleeve'), color, arm_weights(s, side))
        for e in ((1, -1) if cloven else (0,)):
            c.add(sweep([(1.48 * s, 0.17, 1.83 + 0.05 * e), (1.62 * s, 0.15, 1.83 + 0.105 * e), (1.82 * s, 0.13, 1.83 + 0.115 * e), (1.87 * s, 0.13, 1.83 + 0.115 * e)], [wide * 0.52, wide * 0.62, wide * 0.56, wide * 0.30], flat=1.0, ring=12, samples=2, name='hoof'), hoof, B, anchor=an)
            ball_at(c, ((0.35 + 0.115 * e) * s, -0.09, 0.115), 0.165, hoof, 'near:Foot.' + side, (0.80, 1.25, 0.72), 'hoof', seg=12, rings=8)
        if cuff: put(c.add(torus(r * 1.10, r * 0.26, 'cuff', seg=18, ring=7), cuff, B, anchor=an), (1.44 * s, 0.17, 1.83), X)
        ball_at(c, (0.35 * s, 0.08, 0.24), 0.225, foot, 'near:Foot.' + side, (1, 1.0, 0.85), 'pastern', seg=14)


# ================================================================================================ bathing capybaras
def capy_head(c, iris='#5a3a22', skin='skin', chin='cream', sleepy=0.0, big=1.0):
    """A long blunt head: high deep-set eyes, a broad flat nose, small round ears far back."""
    b = big
    ball_at(c, (0, 0.06, 2.48), 0.54 * b, skin, HEAD, (1.0, 1.0, 0.92), 'skull', seg=22, rings=14)
    c.add(sweep([(0, 0.02, 2.44), (0, -0.36, 2.44), (0, -0.70 * b, 2.36), (0, -0.90 * b, 2.32), (0, -0.975 * b, 2.31), (0, -1.0 * b, 2.31)], [0.50 * b, 0.445 * b, 0.40 * b, 0.36 * b, 0.27 * b, 0.10 * b], flat=0.88, up=Z, ring=20, samples=4, name='muzzle'), skin, HEAD)
    c.add(sweep([(0, -0.26, 2.14), (0, -0.62, 2.06), (0, -0.84 * b, 2.08), (0, -0.93 * b, 2.13)], [0.40 * b, 0.36 * b, 0.27 * b, 0.07], flat=0.52, up=Z, ring=16, samples=4, name='jaw'), chin, HEAD)
    ball_at(c, (0, -0.955 * b, 2.47), 0.155 * b, 'nose', HEAD, (1.35, 0.52, 0.72), 'nose', seg=14, rings=9)
    c.add(sweep([(0, -1.005 * b, 2.40), (0, -1.01 * b, 2.23)], [0.020, 0.016], ring=5, samples=1, name='mouth'), 'nose', HEAD)
    for s in (1, -1):
        ball_at(c, (0.085 * s, -1.02 * b, 2.475), 0.034, 'dark', HEAD, (1.2, 0.6, 1), 'nostril', seg=7, rings=5)
        c.add(sweep([(0, -1.0 * b, 2.225), (0.14 * s * b, -1.005 * b, 2.18), (0.28 * s * b, -0.965 * b, 2.20), (0.385 * s * b, -0.84 * b, 2.29)], [0.018, 0.023, 0.020, 0.007], ring=5, samples=3, name='mouth'), 'nose', HEAD)
        e = Vector((0.36 * s * b, 0.24, 2.86)); d = Vector((0.55 * s, 0.22, 1)).normalized()
        c.add(sweep([e, e + d * 0.10, e + d * 0.20, e + d * 0.25], [0.09, 0.125, 0.09, 0.02], flat=0.55, up=(0.25 * s, -1, 0.1), ring=11, samples=3, name='ear'), skin, HEAD)
        c.add(sweep([e + d * 0.05 - Y * 0.05, e + d * 0.12 - Y * 0.06, e + d * 0.19 - Y * 0.04], [0.03, 0.065, 0.02], flat=0.4, up=(0.25 * s, -1, 0.1), ring=8, samples=2, name='ear_in'), 'nose', HEAD)
        for k in range(3): c.add(sweep([(0.40 * s, -0.20 + 0.10 * k, 2.22 - 0.02 * k), (0.53 * s, -0.08 + 0.12 * k, 2.10 - 0.05 * k), (0.55 * s, 0.06 + 0.13 * k, 1.98 - 0.05 * k)], horn(0.10), flat=0.6, up=(s, 0, 0.3), ring=7, samples=3, name='tuft'), skin, HEAD)
    e = Vector((0.285 * b, -0.47 * b, 2.48 + 0.235 * b)); new_eyes(c, e, 0.150, 0.34, iris, down=0.06, big=0.84, lid=None)
    for s in (1, -1):   # content: the lids are half way down
        d = Vector((0.34 * s, -1, 0.06)).normalized(); o = Vector((e.x * s, e.y, e.z)) - d * 0.0825; n = (Z * (1.0 - sleepy) - d * (0.50 - 3.0 * sleepy) + X * s * 0.42).normalized()
        put(c.add(shell(0.170, 0.10, 0.10, 'lid', seg=16, rings=10, subsurf=0), skin, HEAD), o + n * 0.018 - d * 0.004, n)


def citrus(c, at, r, bind, anchor=None, up=Z, peel='citrus', leaf_='leaf'):
    """A yuzu with its little green star and one leaf."""
    at = Vector(at); up = Vector(up).normalized()
    ball_at(c, at, r, peel, bind, (1, 1, 0.86), 'citrus', anchor=anchor, seg=18, rings=11, d=up)
    for k in range(5):
        a = k / 5 * TAU; n, u, v = frame(up, up=Y); d = u * math.cos(a) + v * math.sin(a); c.add(sweep([at + up * r * 0.80, at + up * r * 0.86 + d * r * 0.16, at + up * r * 0.80 + d * r * 0.34], [r * 0.09, r * 0.10, 0.004], flat=0.4, up=up, ring=5, samples=1, name='star'), leaf_, bind, anchor=anchor)
    c.add(sweep([at + up * r * 0.8, at + up * r * 1.08], r * 0.07, ring=5, samples=1, name='stalk'), leaf_, bind, anchor=anchor)
    q = at + up * r * 1.02; c.add(sweep([q, q + Vector((0.45, 0.1, 0.32)) * r, q + Vector((0.95, 0.15, 0.28)) * r], leaf(r * 0.30), flat=0.25, up=up, ring=8, samples=3, name='leaf'), leaf_, bind, anchor=anchor)


def towel(c, r=0.44, z=1.95, color='towel', stripe='band', low=1.28, thick=0.11, y=-0.44):
    """A bath towel round the neck with both ends hanging over the breast."""
    loop(c, [(math.cos(k / 22 * TAU) * r, 0.05 + math.sin(k / 22 * TAU) * r * 0.96, z + 0.05 * math.sin(k / 22 * TAU)) for k in range(22)], thick, color, 'near:Torso,Neck', (0, 0.1, 1.9), ring=8, flat=0.8, name='towel')
    for s in (1, -1):
        pts = [Vector((0.16 * s, y + 0.02, z - 0.02)), Vector((0.24 * s, y - 0.06, z - 0.26)), Vector((0.26 * s, y - 0.07, low))]
        c.add(sweep(pts, [0.12, 0.135, 0.14], flat=0.28, up=FRONT, ring=10, samples=4, name='towel'), color, TORSO, anchor=CHEST)
        d = (pts[2] - pts[1]).normalized()
        for k in range(2): q = pts[2] - d * (0.07 + 0.075 * k); c.add(sweep([q, q + d * 0.036], 0.146, flat=0.34, up=FRONT, ring=10, samples=1, name='stripe'), stripe, TORSO, anchor=CHEST)
        for k in range(5): q = pts[2] + X * (k - 2) * 0.052; c.add(sweep([q, q + Vector((0, 0, -0.07))], [0.016, 0.008], ring=4, samples=1, name='fringe'), color, TORSO, anchor=CHEST)


def tub(c, at, axis, r, h, bind, anchor=None, wood='wood', hoop='hoop', water='water', staves=14):
    """A wooden bath bucket with hoops, full to the brim."""
    at = Vector(at); n, u, v = frame(axis, up=Y)
    turned(c, at, n, [(r * 0.86, 0), (r, h), (r * 0.90, h * 1.0), (r * 0.88, h * 0.86)], wood, bind, anchor, seg=staves, name='tub', sharp=20)
    for t in (0.22, 0.74): put(c.add(torus(r * lerp(0.875, 1.0, t) + 0.006, r * 0.065, 'hoop', seg=22, ring=6, scale=(1, 1, 1.3)), hoop, bind, anchor=anchor), at + n * h * t, n)
    if water: put(c.add(orb(r * 0.89, 'water', seg=20, rings=6, scale=(1, 1, 0.10)), water, bind, anchor=anchor), at + n * h * 0.88, n)
    return at + n * h * 0.94


def warm_marks(c, a0, z0=1.36, n=3, gap=0.30, high=0.46, r=0.034, color='ember'):
    """The sign of a hot bath in the fur: wavy lines side by side."""
    for i in range(n):
        a = a0 + (i - (n - 1) / 2) * gap; long = high * (1.0 if n % 2 and i == n // 2 else 0.76)
        c.add(sweep([torso(c, a + 0.085 * math.sin(t * TAU), z0 + (t - 0.5) * long, 0.006)[0] for t in (q / 8 for q in range(9))], lambda t: r * (0.35 + 0.65 * math.sin(math.pi * t)), ring=6, samples=2, name='wave'), color, BACKB, anchor=AN)


def capy_body(c, big=1.0, sock='sock', r=0.235, paw=0.275):
    frog_base(c, 'skin', 'cream', wide=0.86)
    c.scale((1.08 * big, 1.10 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, r=r, paw=paw, claws='nose', clawr=0.042, foot=sock)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); c.add(sweep([(1.24 * s, 0.17, 1.83), (1.40 * s, 0.17, 1.83), (1.62 * s, 0.17, 1.83), (1.88 * s, 0.17, 1.83), (1.93 * s, 0.17, 1.83)], [r * 0.96, r * 1.12, paw * 1.04, paw * 0.62, 0.05], ring=14, samples=3, name='sock'), sock, B, anchor=an)
    ball_at(c, (0, 0.50, 1.02), 0.12, 'skin', HIPS, name='tail')


def capybub(c):
    colors(c, skin='#b8824e', cream='#f0dcb8', nose='#5b3722', dark='#33211a', citrus='#f5a623', leaf='#6f9a3a', cheek='#e8895a', sock='#8a5a34', ember='#f0862c')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#6b4326', big=0.76)
    c.add(sweep([(0, -0.40, 0.72), (0, -0.78, 0.68), (0, -0.98, 0.63), (0, -1.05, 0.62)], [0.44, 0.40, 0.31, 0.12], flat=0.84, up=Z, ring=18, samples=4, name='muzzle'), 'skin', BLOB)
    ball_at(c, (0, -0.72, 0.42), 0.36, 'cream', BLOB, (1.05, 0.80, 0.52), 'jaw', seg=18, rings=10)
    ball_at(c, (0, -1.03, 0.76), 0.125, 'nose', BLOB, (1.4, 0.55, 0.74), 'nose')
    c.add(sweep([(0, -1.065, 0.70), (0, -1.055, 0.52)], [0.018, 0.015], ring=5, samples=1, name='mouth'), 'nose', BLOB)
    for s in (1, -1):
        c.add(sweep([(0, -1.05, 0.52), (0.13 * s, -1.02, 0.47), (0.27 * s, -0.91, 0.50)], [0.015, 0.020, 0.007], ring=5, samples=3, name='mouth'), 'nose', BLOB)
        ball_at(c, (0.07 * s, -1.09, 0.765), 0.028, 'dark', BLOB, (1.2, 0.6, 1), 'nostril', seg=7, rings=5)
        e = Vector((0.56 * s, 0.22, 1.42)); d = Vector((0.75 * s, 0.15, 0.9)).normalized()
        c.add(sweep([e, e + d * 0.15, e + d * 0.30, e + d * 0.37], [0.13, 0.175, 0.125, 0.03], flat=0.55, up=(0.25 * s, -1, 0.1), ring=11, samples=3, name='ear'), 'skin', TOP)
        c.add(sweep([e + d * 0.10 - Y * 0.07, e + d * 0.20 - Y * 0.085, e + d * 0.29 - Y * 0.05], [0.04, 0.09, 0.025], flat=0.4, up=(0.25 * s, -1, 0.1), ring=8, samples=2, name='ear_in'), 'nose', TOP)
        p, nn = c.surface((0, 0, 0.52), (0.80 * s, -0.46, 0)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.80 * s, -0.46, 0))
        ball_at(c, (0.90 * s, -0.26, 0.42), 0.17, 'sock', 'near:Head,Body', (0.8, 1.15, 0.95), 'paw', seg=14)
        ball_at(c, (0.42 * s, -0.40, 0.11), 0.23, 'sock', 'near:Body', (1, 1.25, 0.60), 'foot', seg=16)
    for k in range(5): a = (k - 2) * 0.32; p, nn = c.surface((0, 0, 0.8), (0.55 * math.sin(a), -0.42, 0.95)); c.add(sweep([p - nn * 0.04, p + nn * 0.10 - Y * 0.03, p + nn * 0.13 - Y * 0.13], horn(0.075), flat=0.6, up=nn, ring=6, samples=3, name='fringe'), 'sock', TOP)
    citrus(c, (0, 0.02, 1.86), 0.30, TOP, (0, 0.05, 1.6))


def simmerbara(c):
    colors(c, skin='#a56f3e', cream='#f0dcb8', nose='#4c2e1e', dark='#2c1b16', citrus='#f5a01e', leaf='#6f9a3a', sock='#6f4527', ember='#f28a2c', towel='#f4efe4', band='#3aa7a4')
    capy_body(c); capy_head(c)
    towel(c)
    citrus(c, (0, 0.10, 3.12), 0.215, HEAD)
    warm_marks(c, math.pi, 1.42, gap=0.34, high=0.50, r=0.040)


def hot_stones(c, at, sizes, bind, anchor=None, lean=(0.0, 0.0), cols=('stone', 'stone2'), glow='ember', seed=0.0):
    """River stones on top of one another, each hot underneath."""
    p = Vector(at)
    for k, r in enumerate(sizes):
        h = r * 0.50; p = p + Vector((lean[0] + (rnd(k, seed) - 0.5) * 0.10 * r / 0.2, lean[1] + (rnd(k, seed + 3) - 0.5) * 0.08 * r / 0.2, h))
        d = Vector(((rnd(k, seed + 5) - 0.5) * 0.24, (rnd(k, seed + 9) - 0.5) * 0.24, 1))
        ball_at(c, p, r, cols[k % len(cols)], bind, (1.0, 0.92, 0.52), 'stone', anchor=anchor, seg=16, rings=9, d=d)
        if glow: ball_at(c, p - Z * h * 0.92, r * 0.62, glow, bind, (1, 1, 0.22), 'heat', anchor=anchor, seg=14, rings=5)
        p = p + Vector((0, 0, h * 0.86))
    return p


def capyburn(c):
    colors(c, skin='#8a5630', cream='#f2dfbc', nose='#3f2418', dark='#24150f', citrus='#f59a1a', leaf='#6b9538', sock='#57331c', ember='#ff8a26', towel='#f4efe4', band='#e2622a', wood='#b5793f', hoop='#d9a24a', water='#59d0cc', stone='#6b625c', stone2='#8b8078')
    capy_body(c, 1.08, r=0.25, paw=0.295); capy_head(c, '#6b4326', sleepy=0.10)
    towel(c, r=0.47, y=-0.48)
    # a folded towel on the head, a tub on its back with fruit in it, a ladle
    for k in range(3): c.add(block(0.30 - 0.012 * k, 0.21, 0.045, 'fold', 0.12), 'towel' if k != 1 else 'band', HEAD, anchor=(0, 0.1, 2.9)); put(c.parts[-1]['obj'], (0, 0.10, 3.00 + 0.085 * k), (0, 0.05, 1))
    top = tub(c, (0, 0.62, 1.12), (0, 0.18, 1), 0.44, 0.70, BACKB, AN)
    for x, y, r in ((-0.15, 0.62, 0.15), (0.17, 0.80, 0.14), (0.10, 0.52, 0.12)): citrus(c, (x, y + 0.08, top.z + 0.03), r, BACKB, AN)
    for s, side in ((1, 'L'), (-1, 'R')):
        c.add(sweep([(0.30 * s, -0.40, 1.96), (0.50 * s, -0.02, 2.08), (0.42 * s, 0.40, 1.86)], 0.055, flat=0.5, up=(s, 0, 1), ring=8, name='strap'), 'hoop', 'near:Torso,Neck', anchor=(0.4 * s, 0.1, 1.9))
        warm_marks(c, s * 1.72, 1.24, gap=0.27, high=0.40, r=0.034)
        B, an = arm(s, side)
        for k in range(3): loop(c, [((1.02 + 0.10 * k + 0.02 * math.sin(3 * q)) * s, 0.17 + math.cos(q) * 0.248, 1.83 + math.sin(q) * 0.248) for q in (i / 18 * TAU for i in range(18))], 0.020, 'ember', B, an, ring=5, name='wave')


def geysabara(c):
    colors(c, skin='#6e4228', cream='#f2e0c0', nose='#331b12', dark='#1d110c', citrus='#f59a1a', leaf='#6b9538', sock='#432415', ember='#ff7a1c', towel='#f4efe4', band='#c23a24', wood='#a86c36', hoop='#d9a24a', water='#59d0cc', stone='#5d5653', stone2='#857b75')
    capy_body(c, 1.15, r=0.262, paw=0.315); capy_head(c, '#8a5a2a', sleepy=0.14, big=1.03)
    hot_stones(c, (0, 0.10, 2.90), (0.40, 0.34, 0.29, 0.245, 0.20, 0.16, 0.12), HEAD, (0, 0.1, 2.9))
    towel(c, r=0.50, y=-0.52, stripe='band')
    # a rope belt with a wooden tag, and tubs on the shoulders
    pts = girdle(c, (0, 0.05, 1.02), 0.065, 'towel', 'near:Hips,Abdomen', n=24, lift=0.05, flat=0.9)
    c.add(sweep([(0.0, -0.55, 1.02), (0.02, -0.62, 0.78)], 0.03, ring=6, samples=2, name='cord'), 'towel', HIPS, anchor=(0, -0.3, 1.0))
    turned(c, (0.02, -0.66, 0.66), FRONT, [(0.12, 0), (0.13, 0.02), (0.13, 0.05), (0.11, 0.06)], 'wood', HIPS, (0, -0.3, 1.0), seg=14, name='tag')
    for k in range(3): x = 0.02 + (k - 1) * 0.055; c.add(sweep([(x + 0.02 * math.sin(t * TAU), -0.725, 0.61 + 0.10 * t) for t in (0, .25, .5, .75, 1)], 0.010, ring=5, samples=1, name='wave'), 'ember', HIPS, anchor=(0, -0.3, 1.0))
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); d = Vector((0.34 * s, 0, 1)).normalized()
        top = tub(c, (0.64 * s, 0.14, 1.98), d, 0.30, 0.34, B, an, staves=12); citrus(c, top + Vector((0.05 * s, -0.06, 0.02)), 0.115, B, an)
        warm_marks(c, s * 1.95, 1.32, gap=0.28, high=0.46, r=0.040)
        Ba, ana = arm(s, side)
        for k in range(3): loop(c, [((0.98 + 0.11 * k + 0.02 * math.sin(3 * q)) * s, 0.17 + math.cos(q) * 0.262, 1.83 + math.sin(q) * 0.262) for q in (i / 18 * TAU for i in range(18))], 0.023, 'ember', Ba, ana, ring=5, name='wave')
    hot_stones(c, (0, 0.62, 1.72), (0.26, 0.21, 0.16), BACKB, AN, lean=(0, 0.02), seed=4)


def spring(c, at, n, r, bind, anchor=None, rim='sinter', rings=('rust', 'gold', 'lime', 'aqua', 'deep'), wall=0.16, drips=12, seed=0.0):
    """A hot spring in its bowl of sinter: rust at the rim, then yellow, green, turquoise, and blue in the middle."""
    at = Vector(at); n, u, v = frame(n, up=Y)
    turned(c, at - n * wall, n, [(r * 0.72, 0), (r * 0.98, wall * 0.55), (r * 1.06, wall * 0.95), (r * 1.05, wall * 1.12), (r * 0.94, wall * 1.10), (r * 0.88, wall * 0.98)], rim, bind, anchor, seg=26, name='bowl', sharp=60)
    for k, col in enumerate(rings):
        q = r * (0.95 - 0.165 * k); put(c.add(orb(q, 'ring', seg=24, rings=6, scale=(1, 1, 0.05)), col, bind, anchor=anchor), at + n * (0.0 + 0.012 * k + (0.95 * r - q) * 0.05), n)
    for k in range(drips):
        a = (k + rnd(k, seed) * 0.5) / drips * TAU; d = u * math.cos(a) + v * math.sin(a); p = at + d * r * 1.02 + n * wall * 0.02; L = wall * (0.25 + 0.80 * rnd(k, seed + 2)); w = r * TAU / drips * 0.47
        c.add(sweep([p + n * wall * 0.06 - d * w * 0.4, p + d * 0.02 - n * L * 0.55, p + d * 0.03 - n * L, p + d * 0.02 - n * (L + w * 0.55)], [w, w * 0.96, w * 0.88, w * 0.52], flat=0.42, up=d, ring=7, samples=2, name='drip'), rim if k % 3 else 'stain', bind, anchor=anchor)


def thermarch(c):
    colors(c, skin='#553424', cream='#f6e8cc', nose='#25130d', dark='#160c08', citrus='#f59a1a', leaf='#6b9538', sock='#331b10', ember='#ff7a1c', towel='#f8f1e2', band='#2fa8a0', wood='#a86c36', hoop='#e0b04e', stone='#5a5350', stone2='#8b817a', sinter='#dcc9a8', stain='#d2ab7a', rust='#c4531d', gold='#f0a832', lime='#b9d05e', aqua='#3fc7c0', deep='#1b7fb4', water='#3fc7c0')
    capy_body(c, 1.22, r=0.275, paw=0.335); capy_head(c, '#2f9e98', sleepy=0.14, big=1.06)
    # the first of all hot springs, with somebody's fruit in it
    spring(c, (0, 0.10, 3.10), Z, 0.60, HEAD, (0, 0.1, 2.9), wall=0.24, drips=16)
    for x, y, r in ((0.20, -0.12, 0.10), (-0.24, 0.16, 0.115), (0.06, 0.34, 0.085)): citrus(c, (x, 0.08 + y, 3.17), r, HEAD, (0, 0.1, 2.9))
    towel(c, r=0.54, y=-0.57, thick=0.12)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side)
        ball_at(c, (0.64 * s, 0.15, 1.92), 0.36, 'stone', B, (1.05, 1.0, 0.75), 'rock', anchor=an, seg=14, rings=8)
        spring(c, (0.74 * s, 0.12, 2.22), (0.16 * s, -0.10, 1), 0.36, B, an, wall=0.18, drips=10, seed=s)
        spring(c, (0.98 * s, -0.12, 2.06), (0.24 * s, -0.20, 1), 0.20, B, an, wall=0.13, drips=7, seed=s + 3, rings=('rust', 'gold', 'aqua'))
        warm_marks(c, s * 1.75, 1.28, gap=0.26, high=0.46, r=0.042)
        Ba, ana = arm(s, side)
        for k in range(3): loop(c, [((1.00 + 0.12 * k + 0.022 * math.sin(3 * q)) * s, 0.17 + math.cos(q) * 0.276, 1.83 + math.sin(q) * 0.276) for q in (i / 18 * TAU for i in range(18))], 0.026, 'ember', Ba, ana, ring=5, name='wave')
    # terraces down its back
    for k, (z, y, r) in enumerate(((1.92, 0.62, 0.40), (1.56, 0.80, 0.36), (1.20, 0.90, 0.32))): spring(c, (0.05 * (-1) ** k, y, z), (0, 0.12, 1), r, BACKB, AN, wall=0.17, drips=11, seed=k + 5, rings=('rust', 'gold', 'lime', 'aqua'))
    girdle(c, (0, 0.05, 1.00), 0.070, 'towel', 'near:Hips,Abdomen', n=24, lift=0.02, flat=0.9)


# ================================================================================================ axolotls out of the lava
def gill(c, root, d, L, bind, anchor=None, n=6, r=0.050, hair=0.24, up=Z, bend=0.25, stalk='gill', plume='ember', tip='glow', ring=5):
    """One of the six feathers beside the head: a soft stalk with filaments on both sides."""
    root, d, up = Vector(root), Vector(d).normalized(), Vector(up); up = (up - d * up.dot(d)).normalized(); side = d.cross(up).normalized()
    path = [root - d * 0.06, root + d * L * 0.34 - up * L * bend * 0.10, root + d * L * 0.70 + up * L * bend * 0.35, root + d * L + up * L * bend]
    c.add(sweep(path, [r * 1.35, r * 1.1, r * 0.8, r * 0.25], ring=8, samples=4, name='gill'), stalk, bind, anchor=anchor)
    fine = [q for _, q in spline(path, 10)]
    for k in range(n):
        t = 0.24 + 0.76 * k / (n - 1); i = min(len(fine) - 2, int(t * (len(fine) - 1))); p = fine[i]; f = (fine[i + 1] - fine[max(0, i - 1)]).normalized(); h = hair * (0.62 + 0.55 * math.sin(math.pi * min(1, t * 0.92)))
        for w in (up, -up, side * 0.9) if k % 2 == 0 else (up, -up, -side * 0.9):
            e = (w + f * 0.62).normalized(); c.add(sweep([p, p + e * h * 0.55 + f * h * 0.08, p + e * h * 0.92 + f * h * 0.34], [r * 0.52, r * 0.46, r * 0.10], ring=ring, samples=2, name='plume'), plume if (k + (w is up)) % 3 else tip, bind, anchor=anchor)
    ball_at(c, path[-1], r * 0.72, tip, bind, name='tip', anchor=anchor, seg=8, rings=6)


def six_gills(c, L, at=(0.52, 0.10, 2.40), bind=HEAD, anchor=None, n=6, r=0.05, hair=0.24, rows=3, spread=0.62, back=0.30, more=0, **kw):
    for s in (1, -1):
        for k in range(rows):
            e = (k - (rows - 1) / 2) * spread; d = Vector((s * math.cos(e), back + 0.06 * abs(k - 1), math.sin(e) + 0.22))
            gill(c, (at[0] * s * (1 - 0.10 * abs(e)), at[1] + 0.02 * k, at[2] + 0.24 * math.sin(e)), d, L * (1.0 if k == (rows - 1) // 2 else 0.88), bind, anchor, n=n, r=r, hair=hair, up=Vector((0, 0, 1)) if e >= -0.1 else Vector((0, 0, -1)), **kw)


def axo_head(c, iris, w=1.0, r=0.150, skin='skin', belly='belly', smile=1.0):
    """A broad flat head with small bright eyes wide apart and a smile from one side to the other."""
    ce, rad = Vector((0, -0.05, 2.38)), (0.68 * w, 0.545, 0.475)
    ball_at(c, ce, 1.0, skin, HEAD, rad, 'skull', seg=26, rings=16)
    ball_at(c, (0, -0.11, 2.235), 1.0, belly, HEAD, (0.60 * w, 0.505, 0.345), 'jaw', seg=24, rings=13)
    c.add(sweep([on((0, -0.095, 2.26), (0.625 * w, 0.535, 0.40), a, -0.10 + 0.30 * (abs(a) / 1.05) ** 2.2 * smile, 1.012) for a in (-1.05, -0.78, -0.45, -0.15, 0.15, 0.45, 0.78, 1.05)], lambda t: 0.024 * (0.35 + 0.65 * math.sin(math.pi * t)), ring=6, samples=3, name='mouth'), 'dark', HEAD)
    for s in (1, -1):
        ball_at(c, on(ce, rad, 0.16 * s, 0.16, 1.0), 0.022, 'dark', HEAD, name='nostril', seg=6, rings=4)
        ball_at(c, on(ce, rad, 0.98 * s, -0.02, 0.985), 0.075, 'cheek', HEAD, (1.2, 0.8, 0.35), 'cheek', d=(0.82 * s, -0.55, 0))
        p = on(ce, rad, 0.66 * s, 0.50, 0.90); ball_at(c, p, r * 1.22, skin, HEAD, name='socket', seg=16, rings=10)
    p = on(ce, rad, 0.66, 0.50, 0.90); new_eyes(c, (p.x + 0.045, p.y - r * 0.72, p.z + 0.02), r, 0.42, iris, big=0.80)
    return ce, rad


def fin_tail(c, pts, r, h, bind=HIPS, anchor=(0, 0.4, 0.95), skin='skin', fin_='fin', edge='glow', thin=0.10, ring=10):
    """A swimmer's tail: a tapering core in a tall thin fin with a bright hem."""
    c.add(sweep(pts, lambda t: r * (1 - t) ** 0.75 + 0.012, ring=ring, samples=4, name='tail'), skin, bind, anchor=anchor)
    if edge: c.add(sweep(pts, lambda t: h * 1.10 * (0.40 + 0.60 * math.sin(math.pi * min(1, t * 0.95 + 0.12)) ** 0.8) * (1 if t < 0.97 else 0.55), flat=thin * 0.55, up=X, ring=14, samples=5, name='hem'), edge, bind, anchor=anchor)
    c.add(sweep(pts, lambda t: h * (0.40 + 0.60 * math.sin(math.pi * min(1, t * 0.95 + 0.12)) ** 0.8) * (1 if t < 0.97 else 0.5), flat=thin, up=X, ring=14, samples=5, name='fin'), fin_, bind, anchor=anchor)


def back_fin(c, h, bind=BACKB, z0=2.02, z1=0.98, color='fin', edge='glow', n=7):
    pts = []
    for k in range(n): z = lerp(z0, z1, k / (n - 1)); p, nn = c.surface((0, 0.2, z), (0, 1, 0.05)); pts.append(p)
    c.add(sweep([p + Y * 0.02 for p in pts], lambda t: h * 1.12 * (0.45 + 0.55 * math.sin(math.pi * (t * 0.8 + 0.12))), flat=0.05, up=X, ring=12, samples=3, name='hem'), edge, bind, anchor=AN)
    c.add(sweep(pts, lambda t: h * (0.45 + 0.55 * math.sin(math.pi * (t * 0.8 + 0.12))), flat=0.10, up=X, ring=12, samples=3, name='fin'), color, bind, anchor=AN)


def axo_body(c, big=1.0, r=0.19, paw=0.215):
    frog_base(c, 'skin', 'belly', wide=0.80)
    if big != 1.0: c.scale((big, big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, r=r, paw=paw, foot='skin')
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(4):   # soft round fingers, warm at the tips
            a = (k - 1.5) * 0.52; d = Vector((math.cos(a) * s, -0.16, math.sin(a))).normalized(); p = Vector((1.64 * s, 0.16, 1.83)) + d * paw * 0.70
            c.add(sweep([p, p + d * 0.10, p + d * 0.19], [0.062, 0.050, 0.052], ring=8, samples=2, name='finger'), 'skin', B, anchor=an); ball_at(c, p + d * 0.195, 0.058, 'ember', B, name='finger_tip', anchor=an, seg=8, rings=6)
        for k in range(3): c.add(sweep([((0.23 + 0.12 * k) * s, -0.14, 0.08), ((0.20 + 0.15 * k) * s, -0.31, 0.07)], [0.07, 0.055], ring=7, samples=2, name='toe'), 'skin', 'near:Foot.' + side); ball_at(c, ((0.20 + 0.15 * k) * s, -0.32, 0.07), 0.058, 'ember', 'near:Foot.' + side, name='toe_tip', seg=8, rings=6)


def arm_seams(c, r=0.022, R=0.20, x0=0.70, x1=1.42, color='lava', n=2):
    for s, side in ((1, 'L'), (-1, 'R')):
        for q in range(n):
            a0 = 0.9 + q * TAU / n + 0.4 * s; pts = []
            for i in range(6): t = i / 5; a = a0 + (rnd(i, q + s) - 0.5) * 0.9; pts.append(Vector((lerp(x0, x1, t) * s, 0.17 - math.cos(a) * R, 1.83 + math.sin(a) * R)))
            crack(c, pts, r, color, arm_weights(s, side))


def smolotl(c):
    colors(c, skin='#4a4048', belly='#f2c6ab', gill='#b8483a', ember='#ff7a2c', glow='#ffc24a', fin='#e8622a', dark='#2a2026', cheek='#ff8a5c', lava='#ff9a34')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#d97a22', big=0.76)
    ball_at(c, (0, -0.30, 0.38), 0.62, 'belly', BLOB, (1.10, 1.0, 0.60), 'belly', seg=20, rings=12)
    c.add(sweep([(x, -0.92 + 0.42 * abs(x) ** 1.7, 0.40 + 0.50 * abs(x) ** 2.0) for x in (-0.44, -0.28, -0.10, 0.10, 0.28, 0.44)], lambda t: 0.030 * (0.35 + 0.65 * math.sin(math.pi * t)), ring=6, samples=3, name='mouth'), 'dark', BLOB)
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.50), (0.76 * s, -0.50, 0)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.2, 0.8, 0.3), 'cheek', d=(0.76 * s, -0.50, 0))
        ball_at(c, (0.86 * s, -0.30, 0.30), 0.13, 'skin', 'near:Head,Body', (1, 1.1, 0.8), 'paw', seg=12); ball_at(c, (0.93 * s, -0.40, 0.29), 0.065, 'ember', 'near:Head,Body', name='toe_tip', seg=8, rings=6)
        for k in range(3): p, nn = c.surface((0, 0, 0.8), (0.5 * s * (0.4 + 0.3 * k), -0.12 + 0.35 * k, 1)); ball_at(c, p, 0.055 - 0.008 * k, 'lava', TOP, (1, 1, 0.4), 'freckle', d=nn, seg=9, rings=6)
        for k, (e, L) in enumerate(((0.82, 0.62), (0.22, 0.74), (-0.38, 0.60))):
            gill(c, (0.70 * s, 0.24, 0.98 + 0.30 * math.sin(e)), (s * math.cos(e), 0.30, math.sin(e) + 0.15), L, BLOB, n=5, r=0.070, hair=0.27, up=Z if e > 0 else -Z)
    fin_tail(c, [(0, 0.74, 0.46), (0, 1.06, 0.44), (0.05, 1.40, 0.58), (0.10, 1.66, 0.82)], 0.20, 0.34, 'near:Body', (0, 0.7, 0.45))
    p = [c.surface((0, 0.1, 0.8), (0, math.sin(a), math.cos(a)))[0] for a in (0.1, 0.45, 0.8, 1.15, 1.45)]; c.add(sweep(p, lambda t: 0.16 * math.sin(math.pi * (0.15 + 0.8 * t)), flat=0.14, up=X, ring=10, samples=3, name='fin'), 'fin', TOP)


def kindlotl(c):
    colors(c, skin='#3d3238', belly='#f4bfa0', gill='#a63c30', ember='#ff6a22', glow='#ffc443', fin='#dd5423', dark='#21181c', cheek='#ff7f4c', lava='#ff9430')
    axo_body(c); ce, rad = axo_head(c, '#e07a1c')
    six_gills(c, 0.72, n=7, r=0.055, hair=0.24)
    back_fin(c, 0.18)
    fin_tail(c, [(0, 0.36, 1.00), (0, 0.80, 0.78), (0.05, 1.24, 0.72), (0.14, 1.62, 0.98)], 0.20, 0.32)
    for s in (1, -1):
        for k in range(3): ball_at(c, on(ce, rad, s * (2.0 + 0.42 * k), 0.62 - 0.1 * k, 0.99), 0.045, 'lava', HEAD, (1, 1, 0.5), 'freckle', seg=8, rings=6, d=on((0, 0, 0), (1, 1, 1), s * (2.0 + 0.42 * k), 0.62))
        torso_seam(c, [(1.5 * s, 1.62), (2.2 * s, 1.36), (1.8 * s, 1.08)], 0.024, seed=s)


def crust(c, ce, rad, dirs, size, bind, anchor=None, color='crust', seed=0.0, thick=0.10, k=1.0):
    """Plates of cooled lava on the skin."""
    for i, (a, e) in enumerate(dirs):
        p = on(ce, rad, a, e, k); n = (p - Vector(ce)); n = Vector((n.x / rad[0] ** 2, n.y / rad[1] ** 2, n.z / rad[2] ** 2)).normalized(); q = size * (0.75 + 0.5 * rnd(i, seed))
        put(c.add(slab(q, q * 0.86, thick * (0.8 + 0.5 * rnd(i, seed + 1)), n=6, seed=i * 1.7 + seed), color, bind, anchor=anchor), p - n * thick * 0.45, n, roll=i * 1.1)


def blazolotl(c):
    colors(c, skin='#332930', belly='#f6b48c', gill='#93302a', ember='#ff5a1a', glow='#ffc23c', fin='#d2431b', dark='#1a1216', cheek='#ff7242', lava='#ff8c28', crust='#211a1f')
    axo_body(c, 1.10, r=0.205, paw=0.235); ce, rad = axo_head(c, '#f08a1e', w=1.05)
    six_gills(c, 0.92, n=8, r=0.062, hair=0.29)
    back_fin(c, 0.24)
    fin_tail(c, [(0, 0.38, 1.00), (0, 0.88, 0.74), (0.06, 1.40, 0.70), (0.20, 1.84, 1.10)], 0.23, 0.40)
    arm_seams(c, 0.022, 0.208)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); cooled(c, (0.60 * s, 0.14, 1.92), 0.31, B, an, seed=s)
        torso_seam(c, [(1.45 * s, 1.62), (2.0 * s, 1.36), (1.5 * s, 1.05)], 0.028, seed=s); torso_seam(c, [(2.75 * s, 1.85), (2.0 * s, 1.36), (2.6 * s, 1.05)], 0.024, seed=s + 3)
        seam_on(c, ce, rad, [(1.9 * s, 0.1), (2.3 * s, 0.6), (2.0 * s, 1.0)], 0.022, 'lava', HEAD, seed=s + 4)
    crust(c, ce, rad, [(2.6, 0.85), (3.6, 0.9), (3.14, 0.4), (0.0, 1.30)], 0.17, HEAD, k=0.99, thick=0.08)


def lava_flower(c, at, n, size, bind, anchor=None, petals=6, a='ember', b='glow', core='lava', layers=2):
    """Lava that burst open and stayed that way: petals of melt with a dark hem."""
    at = Vector(at); n, u, v = frame(n, up=Y)
    for q in range(layers):
        for k in range(petals):
            ang = (k + 0.5 * q) / petals * TAU; d = u * math.cos(ang) + v * math.sin(ang); L = size * (1.0 - 0.32 * q); lift = 0.30 + 0.45 * q
            c.add(sweep([at, at + d * L * 0.5 + n * L * lift * 0.35, at + d * L * 0.95 + n * L * lift * 1.1], leaf(L * 0.36, 0.55), flat=0.20, up=n, ring=8, samples=3, name='petal'), a if q == 0 else b, bind, anchor=anchor)
    ball_at(c, at + n * size * 0.16, size * 0.22, core, bind, name='core', anchor=anchor, seg=10, rings=7)


def magmolotl(c):
    colors(c, skin='#2b2229', belly='#f8a878', gill='#7e2621', ember='#ff4c14', glow='#ffbe36', fin='#c93616', dark='#150e12', cheek='#ff6636', lava='#ff8420', crust='#1b1519')
    axo_body(c, 1.16, r=0.215, paw=0.25); ce, rad = axo_head(c, '#ff9a22', w=1.08)
    six_gills(c, 1.06, n=9, r=0.068, hair=0.32)
    back_fin(c, 0.28)
    # the four tails, each prettier than the one before
    for x, z, h, L in ((0.0, 0.10, 0.36, 1.0), (0.34, 0.0, 0.30, 0.90), (-0.34, 0.0, 0.30, 0.90), (0.0, -0.26, 0.26, 0.78)):
        fin_tail(c, [(x * 0.3, 0.40, 1.00 + z * 0.4), (x * 1.0, 0.40 + 0.46 * L, 0.80 + z), (x * 1.9, 0.40 + 0.96 * L, 0.76 + z * 1.6), (x * 2.7, 0.40 + 1.38 * L, 1.12 + z * 2.0)], 0.17, h, ring=8)
    arm_seams(c, 0.025, 0.218, n=3)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); cooled(c, (0.62 * s, 0.14, 1.92), 0.34, B, an, seed=s)
        lava_flower(c, (0.70 * s, 0.13, 2.20), (0.35 * s, -0.1, 1), 0.26, B, an)
        torso_seam(c, [(1.40 * s, 1.62), (1.95 * s, 1.36), (1.45 * s, 1.02)], 0.032, seed=s); torso_seam(c, [(2.75 * s, 1.88), (1.95 * s, 1.36), (2.65 * s, 1.02)], 0.028, seed=s + 2)
        seam_on(c, ce, rad, [(1.9 * s, 0.1), (2.3 * s, 0.6), (2.0 * s, 1.05)], 0.026, 'lava', HEAD, seed=s + 4)
    crust(c, ce, rad, [(2.5, 0.85), (3.7, 0.9), (3.14, 0.4), (0.25, 1.25), (-0.5, 1.15)], 0.17, HEAD, k=0.99, thick=0.09)


def crater_ring(c, at, n, R, h, bind, anchor=None, rock='crust', melt='lava', hot='glow', m=11, seed=0.0, spill=5):
    """A small crater: a broken rim, the lake of melt inside it, tongues that run over."""
    at = Vector(at); n, u, v = frame(n, up=Y)
    for k in range(m):
        a = k / m * TAU; d = u * math.cos(a) + v * math.sin(a); hh = h * (0.75 + 0.55 * rnd(k, seed)); g = (n + d * 0.22).normalized()
        put(c.add(crystal(hh, R * 0.36, facets=5, tip=0.30, base=1.0, name='rim'), rock, bind, anchor=anchor), at + d * R - n * h * 0.25, g, roll=k * 0.9)
    put(c.add(orb(R * 0.98, 'lake', seg=20, rings=6, scale=(1, 1, 0.12)), melt, bind, anchor=anchor), at + n * h * 0.22, n)
    ball_at(c, at + n * h * 0.27, R * 0.52, hot, bind, (1, 1, 0.16), 'heart', anchor=anchor, seg=16, rings=6, d=n)
    for k in range(spill):
        a = (k + 0.5 + rnd(k, seed + 5) * 0.3) / spill * TAU; d = u * math.cos(a) + v * math.sin(a); p = at + d * R * 0.92 + n * h * 0.36
        c.add(sweep([p, p + d * R * 0.48 - n * h * 0.10, p + d * R * 0.62 - n * h * (0.7 + 0.5 * rnd(k, seed))], [R * 0.13, R * 0.12, R * 0.05], ring=7, samples=3, name='flow'), melt, bind, anchor=anchor)


def volcaxol(c):
    colors(c, skin='#241c23', belly='#fa9c64', gill='#6b1d1b', ember='#ff3e10', glow='#ffc53a', fin='#bd2a10', dark='#110b0f', cheek='#ff5a2c', lava='#ff7c18', crust='#18131a')
    axo_body(c, 1.22, r=0.225, paw=0.265); ce, rad = axo_head(c, '#ffab2a', w=1.12, r=0.165)
    six_gills(c, 1.22, n=10, r=0.074, hair=0.36, rows=4, spread=0.50, at=(0.56, 0.12, 2.42))
    crater_ring(c, (0, 0.10, 2.80), (0, 0.05, 1), 0.34, 0.26, HEAD, (0, 0.1, 2.8), m=10)
    back_fin(c, 0.32)
    for x, z, h, L in ((0.0, 0.12, 0.40, 1.08), (0.36, 0.0, 0.32, 0.96), (-0.36, 0.0, 0.32, 0.96)):
        fin_tail(c, [(x * 0.3, 0.42, 1.00 + z * 0.4), (x * 1.0, 0.42 + 0.50 * L, 0.80 + z), (x * 2.0, 0.42 + 1.02 * L, 0.80 + z * 1.6), (x * 3.0, 0.42 + 1.42 * L, 1.26 + z * 2.0)], 0.19, h, ring=8)
    arm_seams(c, 0.028, 0.228, n=3)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); cooled(c, (0.66 * s, 0.14, 1.94), 0.41, B, an, n=20, seed=s, big=0.53)
        lava_flower(c, (0.78 * s, 0.12, 2.28), (0.35 * s, -0.1, 1), 0.34, B, an, petals=7)
        torso_seam(c, [(1.35 * s, 1.62), (1.95 * s, 1.36), (1.40 * s, 1.00)], 0.036, seed=s); torso_seam(c, [(2.80 * s, 1.90), (1.95 * s, 1.36), (2.70 * s, 1.00)], 0.032, seed=s + 2)
        seam_on(c, ce, rad, [(1.35 * s, 0.35), (1.0 * s, 0.75), (0.7 * s, 1.1)], 0.026, 'lava', HEAD, seed=s + 4)
        Ba, ana = arm(s, side); crust(c, (1.24 * s, 0.17, 1.83), (0.20, 0.245, 0.245), [(0, 0.7), (2.1, 0.5), (-2.1, 0.4), (3.1, 0.9), (0.2, -0.7)], 0.12, Ba, ana, seed=s + 2)
    lava_flower(c, (0, -0.50, 1.96), (0, -1, 0.35), 0.20, 'near:Torso,Neck', (0, -0.1, 1.85), petals=7)


# ================================================================================================ hogs of pumice, scoria, glass and basalt
def hog_head(c, iris, tusk=0.0, skin='skin', snout='snout', ears='ear', big=1.0, brow=True, tuskc='ivory', ear_in='snout', lift=0.0):
    b = big
    ball_at(c, (0, 0.02, 2.46), 0.56 * b, skin, HEAD, (1.02, 0.96, 0.93), 'skull', seg=22, rings=14)
    c.add(sweep([(0, -0.14, 2.36), (0, -0.46, 2.32), (0, -0.74 * b, 2.27), (0, -0.90 * b, 2.27)], [0.44 * b, 0.35 * b, 0.275 * b, 0.265 * b], flat=0.92, up=Z, ring=18, samples=4, name='muzzle'), skin, HEAD)
    turned(c, (0, -0.86 * b, 2.27), (0, -1, 0.08), [(0.24 * b, 0), (0.285 * b, 0.03), (0.285 * b, 0.10), (0.24 * b, 0.135), (0.18 * b, 0.125)], snout, HEAD, seg=20, name='snout', sharp=60)
    for s in (1, -1):
        ball_at(c, (0.095 * s * b, -1.00 * b, 2.285), 0.055 * b, 'dark', HEAD, (0.85, 0.5, 1.25), 'nostril', seg=9, rings=6)
        c.add(sweep([(0.02 * s, -0.86 * b, 2.02), (0.17 * s, -0.76 * b, 2.02), (0.33 * s, -0.52 * b, 2.12)], [0.016, 0.022, 0.007], ring=6, samples=4, name='mouth'), 'dark', HEAD)
        e = Vector((0.36 * s * b, 0.06, 2.80 + lift)); d = Vector((0.80 * s, -0.10, 0.72)).normalized(); f = Vector((0.55 * s, -0.75, -0.30))
        path = [e, e + d * 0.20, e + d * 0.36 + f * 0.05, e + d * 0.42 + f * 0.22]
        c.add(sweep(path, [0.13, 0.185, 0.13, 0.01], flat=0.30, up=(0.25 * s, -1, 0.25), ring=11, samples=4, name='ear'), ears, HEAD)
        q = Vector((0.02 * s, -0.052, 0.012)); c.add(sweep([e + d * 0.09 + q, e + d * 0.22 + q, e + d * 0.345 + f * 0.05 + q], [0.05, 0.115, 0.05], flat=0.22, up=(0.25 * s, -1, 0.25), ring=9, samples=3, name='ear_in'), ear_in, HEAD)
        if tusk: p = Vector((0.225 * s * b, -0.70 * b, 2.10)); c.add(sweep([p, p + Vector((0.16 * s, -0.10, 0.02)) * tusk, p + Vector((0.24 * s, -0.14, 0.30)) * tusk, p + Vector((0.17 * s, -0.10, 0.60)) * tusk], horn(0.070 + 0.030 * tusk, 0.62), ring=10, samples=5, name='tusk'), tuskc, HEAD)
        if brow: c.add(sweep([(0.10 * s, -0.55 * b, 2.68), (0.28 * s, -0.51 * b, 2.75), (0.46 * s, -0.33 * b, 2.74)], [0.045, 0.070, 0.02], flat=0.65, up=FRONT, ring=8, name='brow'), skin, HEAD)
    new_eyes(c, (0.265 * b, -0.475 * b, 2.575), 0.130, 0.40, iris, big=0.80, lid=skin if brow else None)


def pores(c, ce, rad, spots, bind, anchor=None, color='hole', k=1.0, seed=0.0, size=0.05):
    """Bubbles that burst when the stone cooled: small dark hollows with a rim."""
    for i, (a, e) in enumerate(spots):
        p = on(ce, rad, a, e, k); n = p - Vector(ce); n = Vector((n.x / rad[0] ** 2, n.y / rad[1] ** 2, n.z / rad[2] ** 2)).normalized(); r = size * (0.65 + 0.8 * rnd(i, seed))
        ball_at(c, p, r, color, bind, (1, 1, 0.22), 'hole', anchor=anchor, seg=9, rings=5, d=n)


def curl_tail(c, root=(0, 0.46, 1.02), size=1.0, color='skin', bind=HIPS, anchor=None):
    helix(c, root, (0, 1, 0.12), 0.075 * size, 0.34 * size, 1.6, 0.038 * size, color, bind, anchor, ring=7, steps=9, taper=0.8, name='tail', shrink=0.4)


def bristles(c, kind='scoria', n=9, h=0.26, w=0.085, rows=3, bind_head=HEAD, z0=2.0, z1=1.0, mix=('bristle', 'bristle2'), facets=5, spread=0.17, crown_=True, lean=0.55, seed=0.0, hy=0.0, tip=0.55):
    """A mane from the brow down the back: shards of stone standing on end."""
    if crown_:
        for k in range(6):
            t = k / 5; a = -0.55 + 1.75 * t; o = Vector((0, 0.04 + 0.54 * math.sin(a), 2.46 + 0.50 * math.cos(a))); nn = Vector((0, math.sin(a), math.cos(a)))
            for q in range(-1, 2):
                L = h * (0.9 + 0.5 * math.sin(math.pi * min(1, t + 0.15))) * (1.0 if q == 0 else 0.76) * (0.85 + 0.3 * rnd(k * 3 + q, seed)); d = (nn + Vector((0.42 * q, lean * 0.5, 0))).normalized()
                put(c.add(crystal(L, w * (1 if q == 0 else 0.85), facets=facets, tip=tip, base=0.8, name='bristle'), mix[(k + q) % len(mix)], bind_head, anchor=(0, 0.1, 2.6)), o + X * spread * 0.8 * q - nn * 0.05, d, roll=k + q)
    for k in range(n):
        z = lerp(z0, z1, k / (n - 1))
        for q in range(-(rows // 2), rows // 2 + 1):
            p, nn = c.surface((spread * q, 0.2, z), (0.28 * q, 1, 0.06)); L = h * (1.15 - 0.35 * k / n) * (1.0 if q == 0 else 0.80) * (0.85 + 0.3 * rnd(k * 5 + q, seed + 1)); d = (nn + Vector((0.22 * q, 0, lean))).normalized()
            put(c.add(crystal(L, w * (1 if q == 0 else 0.86), facets=facets, tip=tip, base=0.8, name='bristle'), mix[(k + q) % len(mix)], BACKB, anchor=p), p - nn * 0.05, d, roll=k * 0.7 + q)


def hog_body(c, big=1.0, r=0.235, belly='belly', wide=0.28):
    frog_base(c, 'skin', belly, wide=0.86)
    c.scale((1.10 * big, 1.10 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    hoofs(c, r=r, wide=wide)


def pumiglet(c):
    colors(c, skin='#c2b9ae', belly='#e2dad0', snout='#f0b4a4', hole='#8f857b', dark='#5a453f', cheek='#eb9c8c', hoof='#7a7069', ear='#c2b9ae')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#6a7f96', big=0.76)
    turned(c, (0, -0.84, 0.56), (0, -1, 0.04), [(0.26, 0), (0.29, 0.05), (0.29, 0.13), (0.245, 0.17), (0.19, 0.16)], 'snout', BLOB, seg=20, name='snout', sharp=60)
    mouth(c, (0, -0.90, 0.24), 0.13, 'dark', BLOB)
    ball_at(c, (0, -0.36, 0.30), 0.54, 'belly', 'near:Body,Head', (1.05, 1.0, 0.52), 'belly', seg=18, rings=10)
    for s in (1, -1):
        ball_at(c, (0.095 * s, -1.01, 0.575), 0.050, 'dark', BLOB, (0.85, 0.5, 1.25), 'nostril', seg=9, rings=6)
        e = Vector((0.50 * s, 0.08, 1.40)); d = Vector((0.72 * s, -0.05, 0.85)).normalized(); f = Vector((0.5 * s, -0.8, -0.25)); path = [e, e + d * 0.24, e + d * 0.42 + f * 0.08, e + d * 0.46 + f * 0.30]
        c.add(sweep(path, [0.16, 0.225, 0.15, 0.01], flat=0.30, up=(0.25 * s, -1, 0.25), ring=11, samples=4, name='ear'), 'skin', TOP)
        q = Vector((0.02 * s, -0.062, 0.015)); c.add(sweep([e + d * 0.10 + q, e + d * 0.26 + q, e + d * 0.41 + f * 0.08 + q], [0.06, 0.14, 0.06], flat=0.22, up=(0.25 * s, -1, 0.25), ring=9, samples=3, name='ear_in'), 'snout', TOP)
        p, nn = c.surface((0, 0, 0.50), (0.76 * s, -0.50, 0)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.76 * s, -0.50, 0))
        for y, x in ((-0.44, 0.40), (0.36, 0.46)): ball_at(c, (x * s, y, 0.08), 0.18, 'hoof', 'near:Body', (0.95, 1.1, 0.75), 'hoof', seg=12)
    # the bubbles in the stone
    for k, d in enumerate(fib(72, 0.7)):
        if d.z < -0.35 or (d.y < -0.45 and d.z < 0.62): continue
        p, nn = c.surface((0, 0, 0.82), d); r = 0.030 + 0.075 * rnd(k, 2) ** 1.6; ball_at(c, p - nn * 0.004, r, 'hole', BLOB if d.z < 0.55 else TOP, (1, 1, 0.20), 'hole', seg=11, rings=5, d=nn)
    helix(c, (0, 0.86, 0.72), (0, 1, 0.15), 0.10, 0.34, 1.5, 0.050, 'snout', 'near:Body', None, ring=7, steps=9, taper=0.8, name='tail', shrink=0.4)


def scorihog(c):
    colors(c, skin='#9a4a34', belly='#e8b09a', snout='#eba892', hole='#6b2d20', dark='#43201a', hoof='#4a3430', ear='#7e3827', ivory='#f3e6cf', bristle='#7a2c20', bristle2='#b8492e')
    hog_body(c); hog_head(c, '#d9a03a', tusk=0.42, brow=False)
    bristles(c, n=7, h=0.38, w=0.105, rows=3, lean=0.75)
    for s in (1, -1):
        for k, (a, z) in enumerate(((1.25, 1.55), (1.55, 1.36), (1.20, 1.22), (1.95, 1.50), (1.85, 1.16), (1.45, 1.04), (2.15, 1.30))): p, nn = torso(c, a * s, z); ball_at(c, p, 0.045 + 0.03 * rnd(k, s), 'hole', BACKB, (1, 1, 0.22), 'hole', anchor=AN, seg=9, rings=5, d=nn)
        pores(c, (0, 0.02, 2.46), (0.571, 0.537, 0.521), [(1.4 * s, -0.1), (1.75 * s, 0.2), (1.6 * s, -0.4)], HEAD, seed=s + 2, size=0.045)
    curl_tail(c)


def shard(c, at, d, L, w, bind, anchor=None, color='glass', roll=0.0, edge=None):
    put(c.add(crystal(L, w, facets=5, tip=0.42, base=0.72, name='shard', skew=0.35), color, bind, anchor=anchor), at, d, roll=roll)


def hogsidian(c):
    colors(c, skin='#3a3741', belly='#b89a94', snout='#c79a96', hole='#24222a', dark='#1c1a20', hoof='#1e1c24', ear='#2e2c36', ivory='#e9e2ee', glass='#17131f', glass2='#3b2a66', bristle='#17131f', bristle2='#3b2a66', gem='#7a5cc0')
    hog_body(c, 1.06, r=0.25, wide=0.295); hog_head(c, '#a98ae8', tusk=0.66, tuskc='glass')
    bristles(c, n=6, h=0.42, w=0.125, rows=3, facets=5, spread=0.20, tip=0.45)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side)
        ball_at(c, (0.60 * s, 0.15, 1.92), 0.30, 'skin', B, (1.05, 1, 0.8), 'shoulder', anchor=an, seg=14, rings=9)
        for k, (dx, dy, L) in enumerate(((0.55, -0.45, 0.36), (0.80, 0.10, 0.50), (0.45, 0.55, 0.40), (0.15, 0.0, 0.46))): d = Vector((dx * s, dy, 1)).normalized(); shard(c, Vector((0.60 * s, 0.15, 1.92)) + d * 0.16, d, L, 0.13, B, an, 'glass' if k % 2 else 'glass2', roll=k)
        Ba, ana = arm(s, side)
        for k in range(3): a = -0.3 + k * 1.15; d = Vector((0.35 * s, -math.cos(a), math.sin(a))).normalized(); shard(c, Vector((1.16 * s, 0.17, 1.83)) + d * 0.18, d, 0.24, 0.085, Ba, ana, 'glass', roll=k)
        # the mirror on the flank
        p, nn = c.surface((0, 0.05, 1.42), (1.0 * s, 0.55, 0.05)); put(c.add(orb(0.24, 'mirror', seg=6, rings=4, scale=(1, 1.35, 0.16)), 'glass2', BACKB, anchor=AN), p, nn)
    curl_tail(c)


def pillar(c, at, d, L, r, bind, anchor=None, color='basalt', cap='basalt2', roll=0.0):
    """A six-sided column of basalt, as straight as a ruler."""
    v, f = hexagon(r, L); at = Vector(at)
    put(c.add(mesh_obj('pillar', v, f, smooth_shade=False), color, bind, anchor=anchor), at, d, roll=roll)
    if cap: n = Vector(d).normalized(); w = [(math.cos(k / 6 * TAU) * r * 0.80, math.sin(k / 6 * TAU) * r * 0.80, 0) for k in range(6)]; put(c.add(mesh_obj('cap', w + [(x * 0.94, y * 0.94, 0.012) for x, y, _ in w], [tuple(range(6, 12))] + [(k, (k + 1) % 6, 6 + (k + 1) % 6, 6 + k) for k in range(6)], smooth_shade=False), cap, bind, anchor=anchor), at + n * L, d, roll=roll)


def honeycomb(rings=1):
    out = [(0.0, 0.0)]
    for q in range(1, rings + 1):
        for k in range(6):
            a, b = (k / 6 * TAU, (k + 1) / 6 * TAU)
            for j in range(q): t = j / q; out.append((lerp(math.cos(a), math.cos(b), t) * q, lerp(math.sin(a), math.sin(b), t) * q))
    return out


def pillars(c, at, d, r, bind, anchor=None, rings=1, h=0.4, seed=0.0, slope=0.35, hot=None, roll=0.0, sink=0.12):
    """A clump of columns, the tallest in the middle; between them it can glow."""
    at = Vector(at); n, u, v = frame(d, up=Y); step = r * 1.76
    if hot: ball_at(c, at + n * h * 0.12, r * (1.3 + 1.5 * rings), hot, bind, (1, 1, 0.24), 'heat', anchor=anchor, seg=14, rings=6, d=n)
    for k, (x, y) in enumerate(honeycomb(rings)):
        a = roll; x, y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a); q = math.hypot(x, y)
        L = h * max(0.30, 1 - slope * q) * (0.80 + 0.36 * rnd(k, seed)) + sink; pillar(c, at + (u * x + v * y) * step - n * sink, n, L, r * 0.97, bind, anchor, 'basalt' if (k * 7 + 1) % 3 else 'basalt3', roll=0.0)


def warthrock(c):
    colors(c, skin='#4a4547', belly='#b8a090', snout='#c4958a', hole='#2e2a2c', dark='#1e1a1c', hoof='#262224', ear='#3b3638', ivory='#efe3cf', basalt='#3a3638', basalt2='#59524f', basalt3='#2f2b2e', ember='#ff7428', lava='#ff7428', bristle='#262224', bristle2='#3a3638')
    hog_body(c, 1.12, r=0.26, wide=0.31); hog_head(c, '#ff9a3c', tusk=0.92, big=1.03)
    bristles(c, n=2, h=0.40, w=0.11, rows=1, z0=2.0, z1=1.9)
    pillars(c, (0, 0.58, 1.62), (0, 0.62, 1), 0.150, BACKB, AN, rings=2, h=0.78, slope=0.24, hot='lava', sink=0.22, seed=3)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); ball_at(c, (0.62 * s, 0.15, 1.92), 0.32, 'skin', B, (1.05, 1, 0.8), 'shoulder', anchor=an, seg=14, rings=9)
        pillars(c, (0.70 * s, 0.14, 2.10), (0.50 * s, 0.05, 1), 0.115, B, an, rings=1, h=0.44, hot='lava', seed=s, roll=0.3)
        Ba, ana = arm(s, side); put(c.add(torus(0.275, 0.045, 'cuff', seg=6, ring=6), 'basalt', Ba, anchor=ana), (1.10 * s, 0.17, 1.83), X); put(c.add(torus(0.275, 0.030, 'heat', seg=18, ring=6), 'ember', Ba, anchor=ana), (1.20 * s, 0.17, 1.83), X)
        for x, z in ((0.30, 2.42), (0.42, 2.30)): ball_at(c, (x * s, -0.62 + (x - 0.3) * 1.5, z - 0.10), 0.055, 'snout', HEAD, name='wart', seg=8, rings=6)
    curl_tail(c, (0, 0.52, 0.92))


def cottage(c, at, d, s, bind, anchor, wall, face=FRONT):
    """A little house with a roof of turf, for the village on its back."""
    n, u, v = frame(d, up=-Vector(face)); f = -v; at = Vector(at)   # f looks out over the slope
    m = Matrix((u, f, n)).transposed().to_4x4(); m.translation = at - n * s * 0.05
    ob = block(s * 0.34, s * 0.44, s * 0.66, 'house', 0.0); ob.matrix_world = m; c.add(ob, wall, bind, anchor=anchor)
    for e in (1, -1):   # two slopes of turf, steep, with white boards at the gable
        d = (u * e - n * 0.95).normalized(); nn = (u * e * 0.95 + n).normalized(); m = Matrix((d, f, nn) if e > 0 else (d, -f, nn)).transposed().to_4x4(); m.translation = at + n * s * 0.86 + u * s * 0.20 * e
        ob = block(s * 0.32, s * 0.52, s * 0.05, 'roof', 0.04); ob.matrix_world = m; c.add(ob, 'turf', bind, anchor=anchor)
        for q in (1, -1): o = at + n * s * 1.10 + f * s * 0.52 * q; c.add(sweep([o + d * s * 0.02, o + d * s * 0.66], s * 0.045, ring=5, samples=1, name='board'), 'ivory', bind, anchor=anchor)
    g = at + n * s * 0.60 + f * s * 0.12; put(c.add(crystal(s * 0.44, s * 0.46, facets=4, tip=0.98, base=1.0, name='gable'), wall, bind, anchor=anchor), g - n * s * 0.08, n, roll=0.785)
    fr = at + f * s * 0.425; ball_at(c, fr + n * s * 0.30, s * 0.15, 'window', bind, (0.8, 1.3, 0.25), 'door', anchor=anchor, seg=8, rings=5, d=f)


def eruptusk(c):
    colors(c, skin='#332e31', belly='#c8a48c', snout='#c99a8c', hole='#1e1a1c', dark='#141113', hoof='#1b1719', ear='#282427', ivory='#f6ead4', basalt='#2c282b', basalt2='#4b4441', basalt3='#221f22', ember='#ff5a1e', lava='#ff6a1c', glow='#ffc23c', crust='#252124', bristle='#1b1719', bristle2='#2c282b', turf='#7f9a3e', red='#b8402c', teal='#2f8a86', window='#ffd97a', ochre='#d9992e', rock='#5b5051')
    hog_body(c, 1.20, r=0.28, wide=0.33); hog_head(c, '#ffb03c', tusk=1.30, big=1.06)
    bristles(c, n=2, h=0.44, w=0.12, rows=1, z0=2.02, z1=1.95)
    # the mountain on its back, with its crater and the village that was built while it slept
    at = Vector((0, 0.76, 1.72)); n = Vector((0, 0.42, 1)).normalized(); N, u, v = frame(n, up=Y); K = 1.22
    turned(c, at, n, [(0.56 * K, -0.40 * K), (0.70 * K, -0.12 * K), (0.67 * K, 0.06 * K), (0.60 * K, 0.17 * K), (0.42 * K, 0.18 * K)], 'turf', BACKB, AN, seg=15, name='meadow', sharp=60)
    turned(c, at, n, [(0.60 * K, 0.02), (0.56 * K, 0.16 * K), (0.45 * K, 0.36 * K), (0.35 * K, 0.60 * K), (0.28 * K, 0.84 * K), (0.20 * K, 0.86 * K)], 'rock', BACKB, AN, seg=13, name='mountain', sharp=18)
    crater_ring(c, at + n * 0.82 * K, n, 0.235 * K, 0.20 * K, BACKB, AN, rock='rock', m=9, seed=2, spill=0)
    for k in range(5):
        a = (k + 0.2) / 5 * TAU; pts = []
        for j, (q, h) in enumerate(((0.27, 0.86), (0.375, 0.60), (0.49, 0.34), (0.625, 0.08))): w = a + (rnd(j, k) - 0.5) * 0.42; pts.append(at + (u * math.cos(w) + v * math.sin(w)) * q * 1.01 * K + n * h * K)
        c.add(sweep(pts, [0.060, 0.056, 0.060, 0.026], ring=7, samples=3, name='flow'), 'lava', BACKB, anchor=AN)
    for k, (a, q, h, col, sz) in enumerate(((1.75, 0.60, 0.17, 'red', 0.30), (2.60, 0.60, 0.17, 'teal', 0.28), (0.85, 0.60, 0.17, 'ochre', 0.28), (0.10, 0.61, 0.16, 'red', 0.26), (3.35, 0.61, 0.16, 'ochre', 0.26), (4.3, 0.61, 0.16, 'red', 0.24), (5.2, 0.61, 0.16, 'teal', 0.24))):
        d = u * math.cos(a) + v * math.sin(a); cottage(c, at + d * q * K + n * (h * K - 0.03), n * 0.95 + d * 0.22, sz, BACKB, AN, col, face=d)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); cooled(c, (0.66 * s, 0.15, 1.93), 0.40, B, an, n=18, seed=s, big=0.56)
        pillars(c, (0.74 * s, 0.13, 2.16), (0.50 * s, 0.0, 1), 0.105, B, an, rings=2, h=0.52, slope=0.26, seed=s, roll=0.3)
        Ba, ana = arm(s, side)
        for x in (1.04, 1.24): put(c.add(torus(0.300, 0.050, 'cuff', seg=6, ring=6), 'basalt', Ba, anchor=ana), (x * s, 0.17, 1.83), X)
        put(c.add(torus(0.292, 0.034, 'heat', seg=18, ring=6), 'ember', Ba, anchor=ana), (1.14 * s, 0.17, 1.83), X)
        put(c.add(torus(0.17, 0.045, 'ring', seg=16, ring=6), 'glow', HEAD), (0.40 * s, -0.78, 2.18), (0.5 * s, -0.6, 0.6))
        torso_seam(c, [(1.25 * s, 1.60), (1.6 * s, 1.36), (1.3 * s, 1.04)], 0.034, seed=s); torso_seam(c, [(1.6 * s, 1.36), (2.2 * s, 1.25), (2.4 * s, 1.02)], 0.028, seed=s + 2)
    curl_tail(c, (0, 0.56, 0.90))


# ================================================================================================ rams with a fleece of stone
def fleece(c, ce, rad, n, r, bind, anchor=None, cols=('wool', 'wool2', 'wool3'), seed=0.0, skip=None, squash=0.72, seg=9, rings=6, name='wool', size=None):
    """Stones for wool, close together all over an ellipsoid."""
    for k, d in enumerate(fib(n, seed)):
        if skip and skip(d): continue
        p = Vector(ce) + Vector((d.x * rad[0], d.y * rad[1], d.z * rad[2])); nn = Vector((d.x / rad[0], d.y / rad[1], d.z / rad[2])).normalized(); q = r * (0.80 + 0.45 * rnd(k, seed))
        ball_at(c, p, q, cols[int(rnd(k, seed + 3) * len(cols)) % len(cols)], bind, (1.0, 0.90, squash), name, anchor=anchor, seg=seg, rings=rings, d=nn)


def curl(c, s, at, R, r0, turns, out, color, bind=HEAD, ridges=0, ridge='ridge', start=-0.35, taper=0.52, rise=0.0, tip=None, ring=12, glow=None):
    """A ram's horn: up from the brow, round behind the ear, and forward again."""
    at = Vector(at); m = int(turns * 14); pts = []
    for i in range(m + 1):
        t = i / m; a = start + t * turns * TAU; q = R * (1 - taper * t); pts.append(Vector((at.x + s * out * t ** 1.3, at.y + math.sin(a) * q, at.z + math.cos(a) * q + rise * t)))
    rad = lambda t: r0 * (1 - 0.90 * t ** 1.35)
    c.add(sweep(pts, lambda t: max(0.008, rad(t)), ring=ring, samples=2, name='horn'), color, bind)
    for k in range(ridges):
        t = 0.04 + 0.80 * k / max(1, ridges - 1); i = min(m - 1, int(t * m)); d = (pts[i + 1] - pts[max(0, i - 1)]).normalized(); g = glow and k % 2
        put(c.add(torus(rad(i / m) * (1.0 if not g else 0.985), rad(i / m) * (0.15 if not g else 0.10), 'ridge', seg=ring, ring=5), glow if g else ridge, bind), pts[i], d)
    return pts


def ram_head(c, iris, skin='face', big=1.0, ears='face', nose='nose', brow=False):
    """A long gentle face, ears held out to the side."""
    b = big
    ball_at(c, (0, 0.02, 2.48), 0.52 * b, skin, HEAD, (0.98, 0.96, 0.95), 'skull', seg=22, rings=14)
    c.add(sweep([(0, -0.12, 2.42), (0, -0.44, 2.30), (0, -0.70 * b, 2.17), (0, -0.82 * b, 2.11), (0, -0.87 * b, 2.09)], [0.42 * b, 0.33 * b, 0.255 * b, 0.21 * b, 0.07], flat=0.94, up=Z, ring=18, samples=4, name='muzzle'), skin, HEAD)
    ball_at(c, (0, -0.875 * b, 2.185), 0.105 * b, nose, HEAD, (1.25, 0.62, 0.80), 'nose', seg=12, rings=8)
    c.add(sweep([(0, -0.905 * b, 2.12), (0, -0.885 * b, 2.02)], [0.015, 0.013], ring=5, samples=1, name='mouth'), nose, HEAD)
    for s in (1, -1):
        c.add(sweep([(0, -0.885 * b, 2.02), (0.10 * s, -0.85 * b, 1.985), (0.21 * s, -0.72 * b, 2.03)], [0.013, 0.018, 0.006], ring=5, samples=3, name='mouth'), nose, HEAD)
        e = Vector((0.44 * s * b, 0.02, 2.52)); d = Vector((1.0 * s, -0.12, -0.18)).normalized()
        c.add(sweep([e, e + d * 0.18, e + d * 0.36, e + d * 0.50], [0.075, 0.125, 0.095, 0.01], flat=0.38, up=(0, -1, 0.45), ring=10, samples=4, name='ear'), ears, HEAD)
        q = Vector((0, -0.042, 0.018)); c.add(sweep([e + d * 0.10 + q, e + d * 0.24 + q, e + d * 0.40 + q], [0.03, 0.075, 0.02], flat=0.3, up=(0, -1, 0.45), ring=8, samples=3, name='ear_in'), 'inner', HEAD)
        if brow: c.add(sweep([(0.08 * s, -0.55 * b, 2.66), (0.26 * s, -0.51 * b, 2.74), (0.44 * s, -0.32 * b, 2.72)], [0.04, 0.062, 0.02], flat=0.65, up=FRONT, ring=8, name='brow'), skin, HEAD)
    new_eyes(c, (0.265 * b, -0.45 * b, 2.555), 0.135, 0.42, iris, big=0.80, lid=skin if brow else None)


def ram_body(c, big=1.0, r=0.205, wide=0.25, belly='face'):
    frog_base(c, 'skin', belly, wide=0.80)
    c.scale((1.04 * big, 1.04 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    hoofs(c, r=r, wide=wide, color='leg', foot='leg')


def coat(c, n, r, big=1.0, cols=('wool', 'wool2', 'wool3'), hot=None, front=-2.0, seed=0.0, squash=0.72, arms=True, cap=True, rad=(0.60, 0.56, 0.62)):
    """The fleece: body, shoulders, a tuft between the horns."""
    ce = Vector((0, 0.10, 1.44)); R = tuple(q * big for q in rad[:2]) + (rad[2],)
    if hot: ball_at(c, ce, 1.0, hot, BACKB, tuple(q * 1.0 for q in R), 'heat', anchor=AN, seg=22, rings=14)
    else: ball_at(c, ce, 1.0, cols[0], BACKB, tuple(q * 0.95 for q in R), 'fleece', anchor=AN, seg=20, rings=12)
    fleece(c, ce, R, n, r, BACKB, AN, cols, seed, skip=lambda d: d.y < front and abs(d.x) < 0.62 and d.z < 0.72 or d.z < -0.86 or d.z > 0.90, squash=squash)
    if arms:
        for s, side in ((1, 'L'), (-1, 'R')):
            B, an = shoulder(s, side); o = Vector((0.62 * s, 0.16, 1.90)); q = 0.31 * big
            if hot: ball_at(c, o, q * 1.0, hot, B, (1.08, 1.0, 0.92), 'heat', anchor=an, seg=16, rings=10)
            fleece(c, o, (q * 1.08, q, q * 0.92), 26, r * 0.88, B, an, cols, seed + s, skip=lambda d: d.z < -0.55, squash=squash)
    if cap: fleece(c, (0, 0.05, 2.50), (0.55, 0.55, 0.53), 40, r * 0.80, HEAD, None, cols, seed + 5, skip=lambda d: d.z < 0.10 or (d.y < -0.42 and d.z < 0.66) or (abs(d.x) > 0.55 and d.y < 0.2), squash=squash)


def pebblamb(c):
    colors(c, skin='#a39d96', face='#eee3d4', wool='#a39d96', wool2='#bdb6ad', wool3='#857f79', nose='#6a5a52', inner='#e8b7a4', hoof='#5c5650', cheek='#f0a890', leg='#d8cbb9')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#5f7d62', big=0.76)
    ball_at(c, (0, -0.52, 0.60), 0.47, 'face', BLOB, (1.18, 0.86, 0.95), 'face', seg=20, rings=12)
    ball_at(c, (0, -0.86, 0.52), 0.21, 'face', BLOB, (1.05, 0.72, 0.80), 'muzzle', seg=14, rings=9)
    ball_at(c, (0, -1.005, 0.60), 0.070, 'nose', BLOB, (1.4, 0.7, 0.85), 'nose'); mouth(c, (0, -0.99, 0.455), 0.10, 'nose', BLOB)
    for s in (1, -1):
        e = Vector((0.80 * s, -0.04, 1.08)); d = Vector((1.0 * s, -0.14, -0.10)).normalized()
        c.add(sweep([e, e + d * 0.18, e + d * 0.36, e + d * 0.50], [0.09, 0.15, 0.11, 0.01], flat=0.38, up=(0, -1, 0.45), ring=10, samples=4, name='ear'), 'face', BLOB)
        q = Vector((0, -0.052, 0.022)); c.add(sweep([e + d * 0.10 + q, e + d * 0.25 + q, e + d * 0.41 + q], [0.04, 0.09, 0.025], flat=0.3, up=(0, -1, 0.45), ring=8, samples=3, name='ear_in'), 'inner', BLOB)
        ball_at(c, (0.50 * s, -0.80, 0.44), 0.085, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.62 * s, -0.75, 0))
        for y, x in ((-0.44, 0.38), (0.36, 0.42)): ball_at(c, (x * s, y, 0.08), 0.17, 'hoof', 'near:Body', (0.95, 1.1, 0.80), 'hoof', seg=12)
    for k, d in enumerate(fib(92, 0.4)):
        if d.z < -0.45 or (d.y < -0.30 and d.z < 0.34): continue
        p, nn = c.surface((0, 0, 0.82), d); q = 0.150 + 0.065 * rnd(k, 2); ball_at(c, p + nn * 0.02, q, ('wool', 'wool2', 'wool3')[int(rnd(k, 5) * 3)], BLOB if d.z < 0.45 else TOP, (1, 0.9, 0.72), 'wool', seg=9, rings=6, d=nn)
    ball_at(c, (0, 0.94, 0.62), 0.17, 'wool2', 'near:Body', (0.85, 1, 1.0), 'tail', seg=10)


def basalamb(c):
    colors(c, skin='#6e6864', face='#e9ddcd', wool='#6e6864', wool2='#867f79', wool3='#57514e', nose='#5a4a44', inner='#dda891', hoof='#3e3a38', leg='#d3c4b1', horn='#a08f78', ridge='#84745f', moss='#8aa045')
    ram_body(c); ram_head(c, '#7f9a4e')
    coat(c, 62, 0.170)
    for s in (1, -1): curl(c, s, (0.30 * s, 0.14, 2.66), 0.29, 0.140, 0.80, 0.34, 'horn', ridges=6)
    ball_at(c, (0, 0.60, 1.06), 0.15, 'wool2', HIPS, (0.85, 1, 1.1), 'tail')
    # what grows on the roofs it mows
    for k, (a, e) in enumerate(((2.6, 0.75), (3.5, 0.55), (4.1, 0.9))): p = on((0, 0.10, 1.44), (0.72, 0.68, 0.74), a, e); ball_at(c, p, 0.085, 'moss', BACKB, (1.2, 1, 0.45), 'moss', anchor=AN, seg=9, rings=6, d=p - Vector((0, 0.1, 1.44)))


def ramparock(c):
    colors(c, skin='#524c4a', face='#e2d2be', wool='#524c4a', wool2='#6a6360', wool3='#403b3a', nose='#4a3b36', inner='#cf9c82', hoof='#2c2827', leg='#c6b49d', horn='#4a4341', ridge='#c8864a', copper='#c8864a', moss='#7f9440')
    ram_body(c, 1.08, r=0.225, wide=0.27); ram_head(c, '#d9a13e', big=1.03, brow=True)
    coat(c, 62, 0.185, big=1.08)
    for s, side in ((1, 'L'), (-1, 'R')):
        curl(c, s, (0.30 * s, 0.18, 2.62), 0.36, 0.165, 0.98, 0.46, 'horn', ridges=9)
        Ba, ana = arm(s, side); put(c.add(torus(0.235, 0.050, 'cuff', seg=16, ring=6), 'copper', Ba, anchor=ana), (1.40 * s, 0.17, 1.83), X)
        for k, (a, e) in enumerate(((s * 1.9, 0.55), (s * 2.5, 0.95))): p = on((0, 0.10, 1.44), (0.78, 0.73, 0.74), a, e); ball_at(c, p, 0.095, 'moss', BACKB, (1.2, 1, 0.45), 'moss', anchor=AN, seg=9, rings=6, d=p - Vector((0, 0.1, 1.44)))
    # a path of flat steps up its back
    for k in range(5): z = 1.02 + 0.22 * k; p = on((0, 0.10, 1.44), (0.72, 0.69, 0.74), math.pi, (z - 1.44) / 0.74 * 1.05); put(c.add(slab(0.20, 0.12, 0.09, n=6, seed=k), 'copper' if k % 2 else 'wool2', BACKB, anchor=AN), p + Y * 0.06, Z, roll=0.2 * k)
    ball_at(c, (0, 0.66, 1.00), 0.16, 'wool2', HIPS, (0.85, 1, 1.1), 'tail')


def obsidram(c):
    colors(c, skin='#3a3638', face='#e0ceb8', wool='#3a3638', wool2='#4d484a', wool3='#2b282a', nose='#3a2c29', inner='#c88b70', hoof='#17131c', leg='#4d484a', horn='#17121f', ridge='#46336f', ember='#e8642a', lava='#ff7a2c', glass='#17121f', glass2='#46336f')
    ram_body(c, 1.12, r=0.235, wide=0.285); ram_head(c, '#ff9440', big=1.05, brow=True)
    coat(c, 60, 0.168, big=1.13, hot='lava', seed=1.0, squash=0.55)
    for s, side in ((1, 'L'), (-1, 'R')):
        curl(c, s, (0.31 * s, 0.20, 2.62), 0.44, 0.195, 1.15, 0.46, 'horn', ridges=8, ring=7)
        B, an = shoulder(s, side)
        for k, (dx, dy, L) in enumerate(((0.75, -0.30, 0.36), (0.85, 0.30, 0.42), (0.30, 0.05, 0.46))): d = Vector((dx * s, dy, 1)).normalized(); shard(c, Vector((0.62 * s, 0.16, 1.90)) + d * 0.28, d, L, 0.115, B, an, 'glass' if k % 2 else 'glass2', roll=k)
        Ba, ana = arm(s, side)
        put(c.add(torus(0.245, 0.034, 'heat', seg=18, ring=6), 'lava', Ba, anchor=ana), (1.38 * s, 0.17, 1.83), X); put(c.add(torus(0.245, 0.055, 'cuff', seg=8, ring=5), 'glass', Ba, anchor=ana), (1.28 * s, 0.17, 1.83), X)
    for k in range(4): p = on((0, 0.10, 1.44), (0.68, 0.66, 0.66), math.pi, 0.95 - 0.42 * k); d = (p - Vector((0, 0.1, 1.44)) + Z * 0.30).normalized(); shard(c, p - d * 0.05, d, 0.46 - 0.05 * k, 0.13, BACKB, AN, 'glass' if k % 2 else 'glass2', roll=k)
    ball_at(c, (0, 0.70, 0.98), 0.17, 'wool2', HIPS, (0.85, 1, 1.1), 'tail')


def bell(c, at, r, bind, anchor=None, color='gold'):
    at = Vector(at); turned(c, at, DOWN, [(r * 0.20, 0), (r * 0.52, r * 0.10), (r * 0.62, r * 0.55), (r * 0.78, r * 1.10), (r * 1.0, r * 1.38), (r * 0.94, r * 1.46), (r * 0.80, r * 1.38)], color, bind, anchor, seg=18, name='bell', sharp=50)
    put(c.add(torus(r * 0.22, r * 0.07, 'eye', seg=12, ring=5), color, bind, anchor=anchor), at + Z * r * 0.18, X); ball_at(c, at - Z * r * 1.50, r * 0.22, 'hoof', bind, name='clapper', anchor=anchor, seg=9, rings=6)


def calderam(c):
    colors(c, skin='#282426', face='#e6d2ba', wool='#282426', wool2='#3b3637', wool3='#1d1a1c', nose='#2c201e', inner='#c07d60', hoof='#120f12', leg='#3b3637', horn='#1f1a1d', ridge='#4a4140', ember='#ff6a24', lava='#ff6a1c', glow='#ffc23c', crust='#241f22', gold='#e8b23c', band='#b8402c')
    ram_body(c, 1.18, r=0.25, wide=0.30); ram_head(c, '#ffb23a', big=1.08, brow=True)
    coat(c, 64, 0.176, big=1.22, hot='lava', seed=2.0, squash=0.52)
    # the crater between the horns, full to the brim
    crater_ring(c, (0, 0.16, 2.98), (0, 0.10, 1), 0.33, 0.28, HEAD, (0, 0.1, 2.9), m=11, seed=1, spill=4)
    for s, side in ((1, 'L'), (-1, 'R')):
        curl(c, s, (0.33 * s, 0.24, 2.60), 0.54, 0.235, 1.30, 0.62, 'horn', ridges=13, glow='lava', ring=11)
        Ba, ana = arm(s, side)
        crust(c, (1.22 * s, 0.17, 1.83), (0.24, 0.265, 0.265), [(0, 0.6), (2.0, 0.5), (-2.0, 0.4), (3.1, 0.8), (0.2, -0.6), (0.9, 0.0), (-0.9, 0.1)], 0.14, Ba, ana, seed=s + 2); put(c.add(torus(0.262, 0.036, 'heat', seg=18, ring=6), 'lava', Ba, anchor=ana), (1.42 * s, 0.17, 1.83), X)
    # the shepherd's belt with the great bell
    loop(c, [(math.cos(k / 24 * TAU) * 0.55, 0.06 + math.sin(k / 24 * TAU) * 0.56, 1.92 - 0.06 * math.cos(k / 24 * TAU - 1.5 * math.pi)) for k in range(24)], 0.075, 'band', 'near:Torso,Neck', (0, 0.1, 1.9), ring=8, flat=0.6, name='belt')
    for k in range(9): a = math.pi * (1.08 + 0.84 * k / 8); ball_at(c, (math.cos(a) * 0.60, 0.06 + math.sin(a) * 0.61, 1.89), 0.034, 'gold', 'near:Torso,Neck', name='stud', anchor=(0, 0.1, 1.9), seg=7, rings=5)
    bell(c, (0, -0.66, 1.76), 0.21, TORSO, CHEST)
    crater_ring(c, (0, 0.74, 1.98), (0, 0.75, 1), 0.27, 0.24, BACKB, AN, m=9, seed=4, spill=4)
    ball_at(c, (0, 0.78, 0.98), 0.18, 'wool2', HIPS, (0.85, 1, 1.1), 'tail')


HN, F = 'mon-blob-chicken', 'mon-big-frog'
DESIGNS = {
    'capybub': (HN, 'blob', capybub), 'simmerbara': (F, 'big', simmerbara), 'capyburn': (F, 'big', capyburn), 'geysabara': (F, 'big', geysabara), 'thermarch': (F, 'big', thermarch),
    'smolotl': (HN, 'blob', smolotl), 'kindlotl': (F, 'big', kindlotl), 'blazolotl': (F, 'big', blazolotl), 'magmolotl': (F, 'big', magmolotl), 'volcaxol': (F, 'big', volcaxol),
    'pumiglet': (HN, 'blob', pumiglet), 'scorihog': (F, 'big', scorihog), 'hogsidian': (F, 'big', hogsidian), 'warthrock': (F, 'big', warthrock), 'eruptusk': (F, 'big', eruptusk),
    'pebblamb': (HN, 'blob', pebblamb), 'basalamb': (F, 'big', basalamb), 'ramparock': (F, 'big', ramparock), 'obsidram': (F, 'big', obsidram), 'calderam': (F, 'big', calderam),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
