"""The four families of Merrymoor (dex 252-271). Same tools and usage as designs.py:
python park.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from castles import *

PB, PF = 'near:Body', 'near:Head,Body'     # what follows the ball of a baby: below, and at the height of its face


# ================================================================================================ sewing
def ell(ce, rad):
    """A place on an egg: turn, height -> point and normal."""
    def f(a, e):
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); r = Vector(rad); return Vector(ce) + Vector((d.x * r.x, d.y * r.y, d.z * r.z)), Vector((d.x / r.x, d.y / r.y, d.z / r.z)).normalized()
    return f


def trunk(c, lift=0.0):
    far = {}
    def f(a, z):
        k = (round(a, 2), round(z, 2))
        if k not in far: far[k] = max((torso(c, a + i * 0.11, z + j * 0.05)[0] - Vector((0, 0.05, z + j * 0.05))).length for i in (-1, 0, 1) for j in (-1, 0, 1))
        d = Vector((math.sin(a), -math.cos(a), 0)); n = (torso(c, a, z)[1] + d * 1.5).normalized(); q = far[k] - 0.012; o = Vector((0, 0.05, z))
        if getattr(c, 'chest', None):   # a round chest in front of the trunk
            ce, r = c.chest; e, D = Vector(((o.x - ce[0]) / r[0], (o.y - ce[1]) / r[1], (o.z - ce[2]) / r[2])), Vector((d.x / r[0], d.y / r[1], 0)); A, B, C = D.dot(D), D.dot(e), e.dot(e) - 1; dis = B * B - A * C
            if dis > 0 and (-B + math.sqrt(dis)) / A > q: q = (-B + math.sqrt(dis)) / A; w = e + D * q; n = Vector((w.x / r[0], w.y / r[1], w.z / r[2])).normalized()
        return o + d * (q + lift), n
    return f


def ball_skin(c, o=(0, 0, 0.82)):
    """The skin of a baby without its eyes."""
    keep = set(c.islands()[0]); bvh = BVHTree.FromPolygons(c.v, [p for p in c.polys if all(v in keep for v in p)]); o = Vector(o)
    def f(a, e):
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); p, n, _, _ = bvh.ray_cast(o + d * 3, -d, 6); return (p, n) if p is not None and (p - o).length > 0.62 else bvh.find_nearest(o + d * 0.92)[:2]
    return f


def soft_skin(c, o=(0, 0, 0.82), wide=0.20):
    """The same, smoothed: large fields of colour lie on it without wrinkles."""
    f = ball_skin(c, o); o = Vector(o); keep = set(c.islands()[0]); bvh = BVHTree.FromPolygons(c.v, [p for p in c.polys if all(v in keep for v in p)]); far = {}
    def g(a, e):
        k = (round(a, 2), round(e, 2))
        if k not in far:
            q = []
            for i in (-2, -1, 0, 1, 2):
                for j in (-2, -1, 0, 1, 2):
                    A, E = a + i * wide / 2, e + j * wide / 2; d = Vector((math.sin(A) * math.cos(E), -math.cos(A) * math.cos(E), math.sin(E))); p = bvh.ray_cast(o + d * 3, -d, 6)[0]
                    if p is not None and (p - o).length > 0.62: q.append((p - o).length)
            q.sort(); far[k] = sum(q[len(q) // 2:]) / max(1, len(q) - len(q) // 2) if q else 0.82
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))); return o + d * far[k], d
    return g


def thread(c, a, b, n, r, color, bind, anchor=None):
    """One stitch: a short piece of yarn that goes in at a and comes out at b."""
    a, b, n = Vector(a), Vector(b), Vector(n); c.add(sweep([a - n * r, a.lerp(b, 0.2) + n * r * 1.2, a.lerp(b, 0.8) + n * r * 1.2, b - n * r], r, ring=4, samples=1, name='stitch'), color, bind, anchor=anchor)


def patch(c, f, u0, u1, v0, v1, color, bind, anchor=None, puff=0.045, st=4, r=0.013, th='thread', n=6, skew=0.0, base=0.004):
    """A cushion of cloth sewn onto the surface f, with stitches over its edge."""
    P = lambda i, j: f(lerp(u0, u1, i) + skew * (j - 0.5), lerp(v0, v1, j)); VV, FF = [], []
    for i in range(n + 1):
        for j in range(n + 1): p, nn = P(i / n, j / n); k = (1 - (2 * i / n - 1) ** 4) * (1 - (2 * j / n - 1) ** 4); VV.append(p + nn * (base + puff * k))
    for i in range(n):
        for j in range(n): q = i * (n + 1) + j; FF.append((q, q + n + 1, q + n + 2, q + 1))
    a, b, d = VV[0], VV[n * (n + 1)], VV[n]; nn = P(0.5, 0.5)[1]
    if (b - a).cross(d - a).dot(nn) < 0: FF = [tuple(reversed(q)) for q in FF]
    c.add(mesh_obj('patch', VV, FF, sharp=80), color, bind, anchor=anchor)
    if not st: return
    for k in range(st):
        t = (k + 0.5) / st
        for (i, j, x, y) in ((t, 0.0, 0, -1), (t, 1.0, 0, 1), (0.0, t, -1, 0), (1.0, t, 1, 0)):
            p, m = P(i, j); g = P(min(1, max(0, i - x * 0.13)), min(1, max(0, j - y * 0.13)))[0]; d = (p - g); d = d.normalized() if d.length > 1e-5 else Z; thread(c, p - d * 0.050 + m * (puff * 0.72 + r * 0.4), p + d * 0.042 + m * r * 0.5, m, r, th, bind, anchor)


def seam(c, f, way, color='thread', bind=BACKB, anchor=None, n=10, w=0.055, r=0.012, line=True):
    """A seam along stations of f, with cross stitches."""
    at = []
    for i in range(n + 1): t = i / n * (len(way) - 1); j = min(len(way) - 2, int(t)); k = t - j; at.append(f(lerp(way[j][0], way[j + 1][0], k), lerp(way[j][1], way[j + 1][1], k)))
    if line: c.add(sweep([p + m * r * 0.2 for p, m in at], r * 0.75, ring=5, samples=2, name='seam'), color, bind, anchor=anchor)
    for i in range(1, n): p, m = at[i]; d = (at[i + 1][0] - at[i - 1][0]).normalized(); e = m.cross(d); thread(c, p - e * w, p + e * w, m, r, color, bind, anchor)


def button(c, at, n, R, color, bind, anchor=None, th='thread', rim=True):
    """A coat button with four holes, sewn on crosswise."""
    at = Vector(at); nn, u, v = frame(n); turned(c, at, nn, [(R * 0.92, 0), (R, R * 0.10), (R * 0.98, R * 0.26), (R * 0.80, R * 0.30), (R * 0.72, R * 0.20), (0.01, R * 0.19)] if rim else [(R, 0), (R, R * 0.16), (0.01, R * 0.24)], color, bind, anchor, seg=18, name='button', sharp=50)
    for a in (0.785, 2.356): d = u * math.cos(a) + v * math.sin(a); c.add(sweep([at + nn * R * 0.16 - d * R * 0.34, at + nn * R * 0.30, at + nn * R * 0.16 + d * R * 0.34], R * 0.075, ring=5, samples=3, name='stitch'), th, bind, anchor=anchor)


def spool(c, at, d, R, H, bind, anchor=None, yarn='p1', wood='wood', turns=7):
    """A reel of thread."""
    at = Vector(at); n, u, v = frame(d, up=Y); turned(c, at, n, [(R * 0.98, 0), (R, H * 0.05), (R * 0.92, H * 0.15), (R * 0.60, H * 0.17), (R * 0.60, H * 0.83), (R * 0.92, H * 0.85), (R, H * 0.95), (R * 0.98, H), (R * 0.30, H * 1.0), (R * 0.28, H * 0.94)], wood, bind, anchor, seg=20, name='spool', sharp=40)
    for k in range(turns): put(c.add(torus(R * 0.70, H * 0.60 / turns * 0.62, 'yarn', seg=20, ring=6), yarn, bind, anchor=anchor), at + n * H * (0.21 + 0.58 * (k + 0.5) / turns), n)


def yarn_ball(c, at, R, color, bind, anchor=None, seed=0.0, turns=5):
    at = Vector(at); ball_at(c, at, R * 0.94, color, bind, name='yarn', anchor=anchor, seg=11, rings=7)
    for k in range(turns): d = Vector((math.sin(k * 2.1 + seed), math.cos(k * 1.3 + seed * 2), math.sin(k * 0.9 + seed * 3) + 0.3)).normalized(); put(c.add(torus(R * 0.93, R * 0.105, 'yarn', seg=14, ring=4), color, bind, anchor=anchor), at + d * R * 0.12, d)


def pin(c, at, d, L, head, bind, anchor=None, r=0.012, h=0.045):
    at, d = Vector(at), Vector(d).normalized(); c.add(sweep([at - d * 0.04, at + d * L], r, ring=5, samples=1, name='pin'), 'steel', bind, anchor=anchor); ball_at(c, at + d * L, h, head, bind, name='pinhead', anchor=anchor, seg=9, rings=6)


def cape_skin(c, z0, z1, spread, drop=0.0, lift=0.05, fold=0.0, folds=5):
    """The surface of a cloak that hangs from the shoulders: turn, share of the way down."""
    far = {}
    def reach(a, z):   # how far the trunk stands out there, without its little dents
        k = (round(a, 3), round(z, 3))
        if k not in far: far[k] = max((torso(c, a + i * 0.16, z + j * 0.10)[0] - Vector((0, 0.05, z + j * 0.10))).length for i in (-1, 0, 1) for j in (-1, 0, 1))
        return far[k]
    def f(a, t):
        z = lerp(z0, z1, t); d = Vector((math.sin(a), -math.cos(a), 0)); p = Vector((0, 0.05, z)) + d * reach(a, z); return p + d * (lift + spread * t ** 1.4 + fold * t * math.sin(a * folds * 2)) - Z * drop * t, (d + Z * 0.25).normalized()
    return f


def cape(c, z0, z1, arc, spread, out, lining, drop=0.0, hem=None, hemr=0.04, lift=0.05, fold=0.05, bind=BACKB, A=22, H=9, folds=5):
    f = cape_skin(c, z0, z1, spread, drop, lift, fold, folds); VV = [f(math.pi + lerp(-arc, arc, i / A), j / H) for i in range(A + 1) for j in range(H + 1)]; FF = [(q, q + 1, q + H + 2, q + H + 1) for i in range(A) for j in range(H) for q in (i * (H + 1) + j,)]
    for col, off in ((out, 0.0), (lining, -0.030)): ob = mesh_obj('cape', [p + n * off for p, n in VV], FF); mod(ob, 'SOLIDIFY', thickness=0.024, offset=0); c.add(ob, col, bind, anchor=AN)
    if hem:
        edge = [VV[j][0] for j in range(H + 1)] + [VV[i * (H + 1) + H][0] for i in range(1, A + 1)] + [VV[A * (H + 1) + H - j][0] for j in range(1, H + 1)]; c.add(sweep(edge, hemr, ring=7, samples=2, name='hem'), hem, bind, anchor=AN)
    return f


def quilt(c, z0, z1, arc, spread, nx, ny, cols, drop=0.0, back='p0', hem='thread', hemr=0.035, seed=0, puff=0.075, bind=BACKB, lift=0.05):
    """A bedspread of many squares, worn as a cloak."""
    f = cape(c, z0, z1, arc, spread, back, back, drop, hem, hemr, lift=lift, fold=0.0, bind=bind)
    for i in range(nx):
        for j in range(ny): patch(c, f, math.pi + lerp(-arc, arc, (i + 0.03) / nx), math.pi + lerp(-arc, arc, (i + 0.97) / nx), (j + 0.03) / ny, (j + 0.97) / ny, cols[(i * 2 + j * 3 + (i * j) % 2 + seed) % len(cols)], bind, AN, puff=puff, st=0, n=5, base=0.012)
    return f


# ================================================================================================ patchwork dogs
CLOTH = dict(plush='#e7c18f', belly='#fbeed8', p0='#8a5a6a', p1='#c94f4a', p2='#3f86b0', p3='#e6ae38', p4='#5f9a68', p5='#8d67ad', p6='#ee9a7c', thread='#4b3550', nose='#3f2c3a', cheek='#ef9c86', dark='#3a2834', inner='#f3d6b4')


def ear_cloth(c, P, w, color, inner, bind, anchor=None, thin=0.26, up=(1, -0.25, 0.4), th='thread', st=6):
    """A long soft ear, sewn round its edge."""
    P = [Vector(p) for p in P]; r = [w * 0.62, w * 0.92, w * 1.06, w * 0.72, 0.03][-len(P):] if len(P) <= 5 else w; c.add(sweep(P, r, flat=thin, up=up, ring=12, samples=5, name='ear'), color, bind, anchor=anchor)
    path = [p for _, p in spline(P, 10)]; n = Vector(up).normalized()
    if st:
        for k in range(st):
            i = int((0.14 + 0.72 * k / max(1, st - 1)) * (len(path) - 2)); d = (path[i + 1] - path[i]).normalized(); m = (n - d * n.dot(d)).normalized(); thread(c, path[i] + m * w * thin * 0.98 - d.cross(m) * 0.05, path[i] + m * w * thin * 0.98 + d.cross(m) * 0.05, m, 0.013, th, bind, anchor)


def dog_head(c, iris='#5a3a22', big=1.0, L=0.62, w=0.30, tip=0.20, ears=('p1', 'p2'), earL=0.95, earw=0.20, jowl=0.17, brow=None, eye=0.135, lid=None, tongue=False, nose=0.105, fur='plush'):
    b = big; ce = Vector((0, 0.05, 2.46)); rad = (0.52 * b, 0.51 * b, 0.47 * b); ball_at(c, ce, 1.0, fur, HEAD, rad, 'skull', seg=24, rings=15); y = lambda t: -0.22 - t * L * b
    c.add(sweep([(0, y(0), 2.40), (0, y(0.45), 2.33), (0, y(1.0), 2.31)], [0.40 * b, w * b, tip * b], flat=0.90, up=Z, ring=18, samples=5, name='snout'), 'belly', HEAD)
    ball_at(c, (0, y(1.0) - tip * 0.62 * b, 2.31 + tip * 0.70 * b), nose * b, 'nose', HEAD, (1.30, 0.80, 0.86), 'nose', seg=14, rings=9)
    for s in (1, -1):
        if jowl: ball_at(c, (0.105 * s * b, y(0.92), 2.25), jowl * b, 'belly', HEAD, (0.95, 1.05, 0.95), 'jowl', seg=16, rings=10)
        c.add(sweep([(0, y(1.0) - tip * 0.72 * b, 2.30), (0.075 * s * b, y(1.0) - tip * 0.72 * b, 2.215), (0.19 * s * b, y(0.80), 2.185)], [0.012, 0.018, 0.006], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        ball_at(c, on(ce, rad, 0.95 * s, -0.24, 0.985), 0.092, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.8 * s, -0.56, -0.15))
        col = ears[0 if s > 0 else 1]; q = 0.42 * s * b; ear_cloth(c, [(q, 0.06, 2.82), (q + 0.23 * s, 0.03, 2.80), (q + 0.33 * s, -0.02, 2.80 - earL * 0.42), (q + 0.31 * s, -0.07, 2.80 - earL * 0.78), (q + 0.28 * s, -0.09, 2.80 - earL)], earw * b, col, 'inner', HEAD, HA, up=(s, -0.30, 0.25))
        if brow: c.add(sweep([(0.09 * s, -0.49 * b, 2.71), (0.24 * s, -0.46 * b, 2.775), (0.40 * s, -0.32 * b, 2.73)], [0.028, 0.058, 0.014], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
    if tongue: c.add(sweep([(0.03, y(0.95), 2.17), (0.05, y(1.08), 2.08), (0.06, y(1.06), 1.94)], [0.07, 0.085, 0.045], flat=0.35, up=FRONT, ring=10, samples=4, name='tongue'), 'cheek', HEAD)
    new_eyes(c, (0.215 * b, -0.440 * b, 2.590), eye, 0.32, iris, big=0.90, lid=lid)
    return ell(ce, rad)


def dog_body(c, big=1.0, r=0.21, paw=0.235, wide=0.84, cuffs=None, cloth_r=1.12):
    frog_base(c, 'plush', 'belly', wide=wide); c.scale((1.02 * big, 1.05 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='plush', r=r, paw=paw, foot='plush')
    for (s, side), col in zip(((1, 'L'), (-1, 'R')), cuffs or ()):
        if not col: continue
        B, an = arm(s, side); c.add(sweep([(0.98 * s, 0.17, 1.83), (1.16 * s, 0.17, 1.83), (1.34 * s, 0.17, 1.83)], [r * cloth_r, r * cloth_r * 1.03, r * cloth_r * 1.05], ring=16, samples=3, name='sleeve'), col, B, anchor=an)
        for x in (0.99, 1.33):
            for k in range(9): a = k / 9 * TAU; q = r * cloth_r * 1.03; m = Vector((0, math.cos(a), math.sin(a))); p = Vector((x * s, 0.17, 1.83)) + m * q; thread(c, p - X * 0.045, p + X * 0.045, m, 0.012, 'thread', B, an)
    for s, side in ((1, 'L'), (-1, 'R')):
        for k in range(3): x = 0.35 + (k - 1) * 0.115; ball_at(c, (x * s, -0.225, 0.085), 0.075, 'belly', 'near:Foot.' + side, (1, 1.1, 0.95), 'toe', seg=9, rings=7)


def dog_tail(c, L=0.7, r=0.085, color='plush', tip='p3', up=1.0): c.add(sweep([(0, 0.42, 0.95), (0.04, 0.42 + 0.30 * L, 1.00), (0.08, 0.42 + 0.52 * L, 1.0 + 0.40 * L * up), (0.02, 0.42 + 0.46 * L, 1.0 + 0.78 * L * up)], [r * 1.2, r * 1.1, r, r * 0.6], ring=11, samples=5, name='tail'), color, HIPS, anchor=HIP); ball_at(c, (0.02, 0.42 + 0.46 * L, 1.0 + 0.78 * L * up), r * 1.25, tip, HIPS, name='tuft', anchor=HIP, seg=12, rings=8)


def stitchpup(c):
    colors(c, **CLOTH, tag='#f8ecc4', ribbon='#cf4450')
    chicken_ball(c, 'plush'); f = ball_skin(c)
    patch(c, f, 0.24, 1.18, -0.42, 0.62, 'p2', BLOB, st=5, puff=0.030, n=8)
    eyes(c, *HEN_EYES, iris='#5a3a22', big=0.88)
    ball_at(c, (0, -0.62, 0.50), 0.29, 'belly', BLOB, (1.22, 0.92, 0.80), 'muzzle', seg=18, rings=10); ball_at(c, (0, -0.885, 0.605), 0.085, 'nose', BLOB, (1.35, 0.75, 0.85), 'nose'); mouth(c, (0, -0.875, 0.44), 0.10, 'dark', BLOB); c.add(sweep([(0, -0.905, 0.56), (0, -0.895, 0.45)], 0.013, ring=5, samples=1, name='mouth'), 'dark', BLOB)
    patch(c, f, -1.75, -1.05, -0.30, 0.38, 'p1', BLOB, st=4, skew=0.10); patch(c, f, 2.75, 3.6, 0.10, 0.85, 'p3', BLOB, st=4); patch(c, f, 1.55, 2.25, -0.55, 0.10, 'p4', PF, st=4, skew=-0.10); seam(c, f, [(0.0, 0.78), (0.0, 1.35), (math.pi, 1.25), (math.pi, 0.95)], bind=TOP, n=12)
    for s, col in ((1, 'p1'), (-1, 'plush')):
        ear_cloth(c, [(0.42 * s, 0.05, 1.42), (0.80 * s, 0.00, 1.52), (1.05 * s, -0.08, 1.24), (1.10 * s, -0.12, 0.96), (1.06 * s, -0.13, 0.78)], 0.215, col, 'inner', TOP, (0.35 * s, 0, 1.3), up=(0.8 * s, -0.3, 0.55))
        p, nn = f(0.98 * s, -0.36); ball_at(c, p, 0.105, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=nn)
        ball_at(c, (0.80 * s, -0.42, 0.36), 0.155, 'plush', PF, (0.9, 1.15, 0.9), 'paw', seg=13); ball_at(c, (0.40 * s, -0.46, 0.10), 0.195, 'belly' if s > 0 else 'p6', PB, (0.95, 1.35, 0.62), 'foot', seg=14)
    c.add(sweep([(0, 0.78, 0.46), (0.04, 1.02, 0.60), (0.06, 1.08, 0.86)], [0.10, 0.10, 0.075], ring=10, samples=4, name='tail'), 'plush', PB); ball_at(c, (0.06, 1.08, 0.90), 0.12, 'p3', PB, name='tuft')
    # the ribbon of a prize, and the ticket that says what it cost
    o = Vector((-0.34, -0.10, 1.56)); ball_at(c, o, 0.085, 'ribbon', TOP, name='knot', anchor=(-0.3, 0, 1.4))
    for s in (1, -1): c.add(sweep([o, o + Vector((0.18 * s, -0.02, 0.15)), o + Vector((0.31 * s, -0.01, 0.06)), o + Vector((0.14 * s, 0, -0.03)), o], [0.03, 0.075, 0.085, 0.06, 0.03], flat=0.4, up=FRONT, ring=8, samples=4, name='bow'), 'ribbon', TOP, anchor=(-0.3, 0, 1.4))
    P = [o, o + Vector((-0.20, -0.16, -0.02)), o + Vector((-0.34, -0.22, -0.18))]; c.add(sweep(P, 0.012, ring=5, samples=4, name='string'), 'thread', TOP, anchor=(-0.3, 0, 1.4)); q = P[-1]; nn = Vector((-0.75, -0.62, 0.15)).normalized(); N, u, v = frame(nn)
    c.add(lay(outline([(-0.12, -0.36), (0.12, -0.36), (0.12, -0.06), (0.05, 0.02), (-0.05, 0.02), (-0.12, -0.06)], 0.022, 'tag'), q + nn * 0.02, u, v, nn), 'tag', TOP, anchor=(-0.3, 0, 1.4))
    for k in range(3): put(c.add(torus(0.036, 0.011, 'ring', seg=14, ring=5), 'p1', TOP, anchor=(-0.3, 0, 1.4)), q + nn * 0.04 - v * (0.12 + 0.085 * k), nn)


def patchund(c):
    colors(c, **CLOTH); dog_body(c, 0.92, r=0.19, paw=0.215, wide=0.74, cuffs=('p1', 'p4')); f = dog_head(c, L=0.92, w=0.245, tip=0.165, ears=('p2', 'p3'), earL=0.98, earw=0.205, jowl=0.115, tongue=True, nose=0.10); dog_tail(c, 0.95, 0.070, 'p5', 'p3')
    patch(c, f, 0.05, 0.75, 0.42, 1.05, 'p1', HEAD, HA, st=4, puff=0.030); patch(c, f, -2.4, -1.7, 0.05, 0.75, 'p4', HEAD, HA, st=4); patch(c, f, 2.2, 3.1, -0.25, 0.5, 'p5', HEAD, HA, st=4); t = trunk(c)
    for u0, u1, z0, z1, col, k in ((0.62, 1.42, 1.18, 1.72, 'p3', 0.1), (-1.50, -0.80, 0.98, 1.50, 'p1', -0.1), (1.70, 2.55, 1.00, 1.42, 'p2', 0), (2.65, 3.45, 1.42, 1.94, 'p6', 0.1), (-2.75, -1.95, 1.00, 1.46, 'p5', 0.1), (-2.55, -1.75, 1.52, 1.95, 'p4', 0), (1.75, 2.50, 1.48, 1.92, 'p1', 0)): patch(c, t, u0, u1, z0, z1, col, BACKB, AN, st=4, skew=k)
    b = lambda a, z: (lambda p, n: (p, n))(*torso(c, a, z)); seam(c, b, [(0, 1.90), (0.02, 1.45), (0, 1.00)], bind=TORSO, anchor=CHEST, n=9)
    loop(c, ring_pts(2.02, 0.43, 0.43, 24, 0.03), 0.055, 'p2', NECK, NK, ring=8, name='collar'); button(c, (0, -0.415, 1.98), (0, -1, -0.2), 0.105, 'p3', NECK, NK)
    p, n = torso(c, 1.0, 1.45); button(c, p + n * 0.045, n, 0.075, 'p2', TORSO, CHEST)


def quilthound(c):
    colors(c, **{**CLOTH, 'plush': '#d9ad7a', 'belly': '#f8e6c8'}, cap='#4a7fae', pom='#fbf3e2')
    dog_body(c, 1.16, r=0.235, paw=0.265, wide=0.92, cuffs=('p4', 'p1')); f = dog_head(c, '#6a4a2a', big=1.06, L=0.60, w=0.34, tip=0.25, ears=('p1', 'p3'), earL=1.24, earw=0.245, jowl=0.225, nose=0.125, lid='plush', eye=0.130, brow='belly'); dog_tail(c, 0.70, 0.10, 'plush', 'p1')
    q = quilt(c, 1.98, 0.86, 1.62, 0.40, 7, 5, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'belly'], drop=0.40, back='p0', hem='p3', hemr=0.050); patch(c, trunk(c), -0.50, 0.12, 1.16, 1.62, 'p2', TORSO, CHEST, st=5, puff=0.035); patch(c, f, -0.95, -0.25, 0.36, 0.95, 'p4', HEAD, HA, st=4, puff=0.028)
    for g in (1, -1):   # the corners are knotted on the chest
        p, n = q(math.pi + 1.62 * g, 1.0); [c.add(sweep([p, p - Z * 0.14 + Vector((0.05 * (k - 1), -0.02, 0)), p - Z * 0.26 + Vector((0.09 * (k - 1), -0.03, 0))], [0.032, 0.030, 0.034], ring=6, samples=2, name='tassel'), 'p3', BACKB, anchor=AN) for k in range(3)]; p, n = q(math.pi + 1.62 * g, 0.0); c.add(sweep([p, Vector((0.16 * -g * -1, -0.54, 1.90)), Vector((0, -0.60, 1.84))], [0.07, 0.075, 0.06], ring=9, samples=4, name='knot'), 'p1' if g > 0 else 'p2', NECK, anchor=NK)
    ball_at(c, (0, -0.62, 1.83), 0.105, 'p1', NECK, name='knot', anchor=NK)
    for g in (1, -1): c.add(sweep([(0, -0.62, 1.82), (0.10 * g, -0.68, 1.68), (0.16 * g, -0.66, 1.50)], [0.05, 0.085, 0.06], flat=0.4, up=FRONT, ring=8, samples=4, name='tail'), 'p2' if g > 0 else 'p1', NECK, anchor=NK)
    # a night cap
    c.add(sweep([(0, 0.10, 2.80), (0.02, 0.14, 3.06), (0.14, 0.30, 3.30), (0.42, 0.46, 3.30), (0.66, 0.52, 3.04)], [0.46, 0.36, 0.23, 0.13, 0.05], ring=18, samples=6, name='cap'), 'cap', HEAD, anchor=HA); loop(c, [(math.cos(k / 26 * TAU) * 0.47, 0.09 + math.sin(k / 26 * TAU) * 0.46, 2.80 + 0.05 * math.sin(k / 26 * TAU)) for k in range(26)], 0.075, 'pom', HEAD, HA, ring=9, name='brim'); yarn_ball(c, (0.70, 0.53, 2.94), 0.135, 'pom', HEAD, HA)


def cushion(c, s, side, R, color='p1', n=7, seed=0.0, plates=6):
    """A pin cushion on the shoulder, sewn into segments like a tomato."""
    B, an = shoulder(s, side); at = Vector((0.62 * s, 0.15, 1.97)); N, u, v = frame((0.55 * s, 0, 1), up=Y); ball_at(c, at, 1.0, color, B, (R, R, R * 0.74), 'cushion', anchor=an, seg=22, rings=12, d=N)
    for k in range(plates): a = k / plates * TAU; d = u * math.cos(a) + v * math.sin(a); c.add(sweep([at + N * R * 0.75, at + (N * 0.55 + d * 0.72) * R * 1.0, at + d * R * 1.02], 0.018, ring=5, samples=4, name='seam'), 'thread', B, anchor=an)
    for k in range(n): a = k * 2.4 + seed; e = 0.5 + 0.75 * rnd(k, seed); d = (N * math.sin(e) + (u * math.cos(a) + v * math.sin(a)) * math.cos(e)).normalized(); pin(c, at + d * R * 0.86, d, 0.17 + 0.10 * rnd(k, 3 + seed), ('p2', 'p3', 'belly', 'p4')[k % 4], B, an, h=0.040)


def needle(c, a, b, r, bind, anchor=None, th=None):
    """A sewing needle from the eye at a to the point at b."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); L = (b - a).length; put(c.add(torus(r * 1.75, r * 0.62, 'eye', seg=14, ring=6, scale=(0.72, 1.9, 1)), 'steel', bind, anchor=anchor), a, d.orthogonal(), scale=1.0); c.add(sweep([a + d * r * 2.4, a + d * L * 0.4, b - d * L * 0.22, b], [r * 1.05, r, r * 0.8, 0.003], ring=8, samples=2, name='needle'), 'steel', bind, anchor=anchor)


def mastitch(c):
    colors(c, **{**CLOTH, 'plush': '#b98a62', 'belly': '#edd6b4', 'p0': '#6d4652', 'thread': '#33222e', 'cheek': '#dd8a72'}, steel='#c9d2dc', wood='#a8713e')
    dog_body(c, 1.30, r=0.275, paw=0.325, wide=1.0, cuffs=('p2', 'p3')); f = dog_head(c, '#8a5a1e', big=1.14, L=0.42, w=0.40, tip=0.32, ears=('p5', 'p1'), earL=0.62, earw=0.21, jowl=0.265, nose=0.135, brow='dark', eye=0.125, lid='plush'); dog_tail(c, 0.5, 0.12, 'p4', 'plush')
    # the mouth: sewn up from cheek to cheek
    ce = Vector((0, -0.58, 2.22)); g = ell(ce, (0.40, 0.30, 0.20)); ball_at(c, ce, 1.0, 'belly', HEAD, (0.385, 0.285, 0.185), 'jaw', seg=20, rings=11); seam(c, ell(ce, (0.395, 0.297, 0.192)), [(-1.35, 0.16), (-0.6, -0.04), (0, 0.02), (0.6, -0.04), (1.35, 0.16)], bind=HEAD, n=15, w=0.085, r=0.020)
    t = trunk(c)
    for u0, u1, z0, z1, col, k in ((0.35, 1.30, 1.32, 1.86, 'p1', 0.1), (-1.35, -0.45, 1.02, 1.60, 'p4', -0.1), (1.65, 2.55, 1.05, 1.60, 'p3', 0), (2.65, 3.65, 1.40, 1.98, 'p5', 0.1), (-2.65, -1.75, 1.05, 1.60, 'p2', 0.1)): patch(c, t, u0, u1, z0, z1, col, BACKB if abs(u0) > 1.5 else TORSO, AN if abs(u0) > 1.5 else CHEST, st=5, skew=k, r=0.017)
    seam(c, t, [(0.0, 1.90), (-0.12, 1.50), (0.05, 1.00)], bind=TORSO, anchor=CHEST, n=9, w=0.085, r=0.018); seam(c, f, [(-0.5, 0.95), (-0.95, 0.55), (-1.25, 0.15)], bind=HEAD, anchor=HA, n=7, w=0.075, r=0.017)
    for s, side in ((1, 'L'), (-1, 'R')):
        cushion(c, s, side, 0.38, 'p1' if s > 0 else 'p2', n=8, seed=s); B, an = arm(s, side)
        for k in range(4): a = (k - 1.5) * 0.44; d = Vector((0.95 * s, -0.30, math.sin(a) * 0.62)).normalized(); p = Vector((1.78 * s, 0.10, 1.83 + 0.24 * math.sin(a))); needle(c, p, p + d * 0.46, 0.028, B, an)
    # a tape measure round its neck
    loop(c, ring_pts(2.02, 0.56, 0.55, 28, 0.05), 0.085, 'p3', NECK, NK, ring=8, flat=0.35, up=Z, name='tape'); [thread(c, Vector((math.sin(a) * 0.60, 0.06 - math.cos(a) * 0.59, 1.97 - 0.05 * math.cos(a) - 0.03)), Vector((math.sin(a) * 0.60, 0.06 - math.cos(a) * 0.59, 2.06 - 0.05 * math.cos(a))), Vector((math.sin(a), -math.cos(a), 0)), 0.011, 'dark', NECK, NK) for a in [k / 26 * TAU for k in range(26)]]
    c.add(sweep([(0.10, -0.50, 1.96), (0.16, -0.62, 1.72), (0.14, -0.64, 1.42)], [0.085, 0.085, 0.085], flat=0.16, up=FRONT, ring=8, samples=4, name='tape'), 'p3', NECK, anchor=NK)


def threadbaron(c):
    colors(c, **{**CLOTH, 'plush': '#efe0c6', 'belly': '#fffaf0', 'p0': '#5d2f4e', 'thread': '#3f2a4c', 'p1': '#b83a4a', 'p5': '#7a4f9c'}, steel='#dbe3ea', gold='#e9b43a', wood='#8f5a34', yarn='#f7eede', yarn2='#d8b26a')
    dog_body(c, 1.30, r=0.265, paw=0.300, wide=0.96, cuffs=('p5', 'p5'), cloth_r=1.16); f = dog_head(c, '#7a4a1a', big=1.12, L=0.60, w=0.32, tip=0.225, ears=('p5', 'p1'), earL=1.05, earw=0.255, jowl=0.20, nose=0.125, brow='yarn2', eye=0.135)
    quilt(c, 1.98, 0.80, 1.45, 0.66, 8, 6, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], drop=0.62, back='p0', hem='gold', hemr=0.050, seed=1); t = trunk(c)
    # a mane of skeins and balls of wool
    for j, (z, q, R) in enumerate(((1.90, 0.60, 0.175), (2.10, 0.60, 0.165))):
        for k in range(12): a = (k + 0.5 * j) / 12 * TAU; yarn_ball(c, (math.sin(a) * q, 0.07 - math.cos(a) * q, z + (0.05 if j == 0 else 0.02) * math.cos(a) * -1), R * (0.9 + 0.2 * rnd(k, j)), ('yarn', 'yarn2', 'yarn', 'p1', 'yarn', 'p2')[(k + 2 * j) % 6], NECK, NK, seed=k + j * 5, turns=4)
    for s in (1, -1):   # moustache and beard of yarn
        c.add(sweep([(0.05 * s, -1.02, 2.25), (0.26 * s, -1.02, 2.15), (0.50 * s, -0.92, 2.16), (0.64 * s, -0.84, 2.32), (0.54 * s, -0.84, 2.42)], [0.050, 0.082, 0.062, 0.038, 0.010], ring=9, samples=5, name='moustache'), 'yarn2', HEAD)
    for k in range(5): x = (k - 2) * 0.075; c.add(sweep([(x, -0.78, 2.08), (x * 1.3, -0.86, 1.88), (x * 0.9, -0.84, 1.66 + 0.07 * abs(k - 2))], [0.060, 0.062, 0.016], ring=8, samples=4, name='beard'), 'yarn' if k % 2 else 'yarn2', HEAD)
    # a monocle that used to be a button
    p = Vector((0.245, -0.63, 2.665)); d = Vector((0.32, -1, 0.03)).normalized(); put(c.add(torus(0.175, 0.030, 'monocle', seg=22, ring=7), 'gold', HEAD), p, d); c.add(sweep([p + X * 0.17, (0.62, -0.42, 2.44), (0.56, -0.46, 2.12)], 0.012, ring=5, samples=5, name='cord'), 'thread', HEAD)
    # the thimble hat with a crown of needles
    at = Vector((0, 0.10, 2.90)); up = Vector((0.06, 0.08, 1)).normalized(); turned(c, at, up, [(0.40, -0.05), (0.47, -0.03), (0.47, 0.06), (0.40, 0.08), (0.36, 0.36), (0.30, 0.56), (0.18, 0.66), (0.01, 0.69)], 'steel', HEAD, HA, seg=28, name='thimble'); N, u, v = frame(up, up=Y); put(c.add(torus(0.455, 0.045, 'band', seg=28, ring=7), 'gold', HEAD, anchor=HA), at + up * 0.02, up)
    for j in range(4):
        for k in range(14): a = (k + 0.5 * (j % 2)) / 14 * TAU; q = (0.392, 0.375, 0.350, 0.312)[j]; d = u * math.cos(a) + v * math.sin(a); ball_at(c, at + up * (0.16 + 0.115 * j) + d * q, 0.024, 'thread', HEAD, (1, 1, 0.4), 'dimple', anchor=HA, seg=7, rings=4, d=d)
    for k in range(8): a = k / 8 * TAU - math.pi / 2; d = Vector((math.cos(a), math.sin(a), 0)); q = at + d * 0.455 + up * 0.04; L = 0.40 if k % 2 == 0 else 0.26; c.add(sweep([q, q + (up + d * 0.18) * L], [0.026, 0.005], ring=7, samples=1, name='needle'), 'steel', HEAD, anchor=HA); ball_at(c, q, 0.050, ('p1', 'p3', 'p2', 'p4')[k % 4], HEAD, name='pearl', anchor=HA, seg=9, rings=6)
    for k in range(3): p, n = t(0.0, 1.62 - 0.24 * k); button(c, p + n * 0.02, n, 0.090, 'gold', TORSO, CHEST)
    for k, col in enumerate(('p1', 'p3', 'p2')): p, n = t(0.55, 1.70 - 0.02 * k - 0.17 * k); button(c, p + n * 0.02, n, 0.072, col, TORSO, CHEST)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); spool(c, (0.62 * s, 0.15, 1.98), (0.60 * s, 0, 1), 0.33, 0.42, B, an, yarn='p1' if s > 0 else 'p2')
    # the longest needle in the world, threaded
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.10, 1.83)); d = Vector((-0.12, -1, 0.10)).normalized(); needle(c, o - d * 0.42, o + d * 1.65, 0.050, B, an); c.add(sweep([o - d * 0.42, o - d * 0.62 + Vector((-0.12, 0, 0.10)), o - d * 0.50 + Vector((-0.34, 0, 0.02)), o - d * 0.10 + Vector((-0.30, 0, -0.16)), o + d * 0.10 + Vector((-0.10, 0, -0.10))], 0.022, ring=6, samples=6, name='yarn'), 'p1', B, anchor=an)
    P = [(0, 0.42, 0.95), (0.10, 0.92, 0.70), (0.30, 1.36, 0.86), (0.36, 1.50, 1.36), (0.16, 1.42, 1.74)]; path = [q for _, q in spline(P, 14)]
    for g in range(3): c.add(sweep([p + Vector((math.cos(i * 0.55 + g * TAU / 3), 0.4 * math.sin(i * 0.55 + g * TAU / 3), math.sin(i * 0.55 + g * TAU / 3))) * 0.075 for i, p in enumerate(path)], 0.072, ring=7, samples=1, name='braid'), ('yarn', 'p1', 'yarn2')[g], HIPS, anchor=HIP)
    yarn_ball(c, path[-1], 0.20, 'p3', HIPS, HIP)


# ================================================================================================ horses of the carousel
HORSE = dict(coat='#f7efe0', dapple='#e9dcc6', muzzle='#f3c9b4', hoof='#e2ae3c', nose='#7c4a48', dark='#33242c', cheek='#ef9c8a', inner='#f0b8a2', gold='#e8b33a', gem='#c8354a', gem2='#2f7fb8', gem3='#3f9f6e', pearl='#fdf6e8')


def curl(c, P, r, color, bind, anchor=None, flat=0.55, up=X, tip=0.012, name='lock', n=5):
    """One carved lock of hair that ends in a point."""
    c.add(sweep(P, lambda t: r * (0.55 + 0.45 * math.sin(math.pi * min(1, t * 1.6 + 0.12))) * (1 - t) ** 0.45 + tip, flat=flat, up=up, ring=9, samples=n, name=name), color, bind, anchor=anchor)


def mane(c, y0, z0, cols, n=7, L=0.42, r=0.10, side=0.16, z1=1.72, b=1.0, bind=HEAD, both=True, lift=0.0):
    """Carved locks from the brow over the neck, falling to both sides."""
    for k in range(n):
        t = k / (n - 1); a = lerp(-0.55, 2.05, t); o = Vector((0, 0.05 + 0.50 * b * math.sin(a), 2.47 + 0.47 * b * math.cos(a))) if a < 1.9 else Vector((0, 0.52 * b, 2.20)); nn = Vector((0, math.sin(a), math.cos(a)))
        for s in ((1, -1) if both else (1,)):
            q = L * (0.85 + 0.35 * math.sin(math.pi * t)); d = Vector((side * 2.1 * s, 0.24, 0)); P = [o - nn * 0.05, o + nn * (0.13 + lift) + d * 0.22 * q / 0.42, o + nn * 0.05 + d * 0.62 * q / 0.42 - Z * q * 0.22, o + d * 0.86 * q / 0.42 - Z * q * 0.72 + Y * 0.05, o + d * 0.66 * q / 0.42 - Z * q * 1.02 + Y * 0.12]; curl(c, P, r, cols[(k + (s < 0)) % len(cols)], bind, HA, up=(s, 0, 0.4))


def horse_head(c, iris='#3a5a7a', big=1.0, L=0.80, bridle='gem', eye=0.135, ear=0.19, nostril=1.0, brow=None, lid=None, coat='coat', forelock=None, gems=True, smile=True):
    b = big; ce = Vector((0, 0.05, 2.47)); rad = (0.475 * b, 0.51 * b, 0.47 * b); ball_at(c, ce, 1.0, coat, HEAD, rad, 'skull', seg=24, rings=15); y = lambda t: -0.20 - t * L * b
    c.add(sweep([(0, y(0), 2.44), (0, y(0.40), 2.33), (0, y(0.80), 2.225), (0, y(1.0), 2.20)], [0.40 * b, 0.285 * b, 0.215 * b, 0.170 * b], flat=0.95, up=Z, ring=18, samples=5, name='face'), coat, HEAD); ball_at(c, (0, y(0.93), 2.195), 0.235 * b, 'muzzle', HEAD, (1.02, 1.0, 0.86), 'muzzle', seg=18, rings=11)
    for s in (1, -1):
        p = Vector((0.115 * s * b, y(0.93) - 0.195 * b, 2.265)); ball_at(c, p, 0.055 * b * nostril, 'nose', HEAD, (1.0, 0.6, 1.25), 'nostril', seg=10, rings=7, d=(0.5 * s, -1, 0.25))
        if smile: c.add(sweep([(0, y(0.93) - 0.225 * b, 2.115), (0.11 * s * b, y(0.93) - 0.190 * b, 2.085), (0.225 * s * b, y(0.80), 2.140)], [0.012, 0.018, 0.006], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        ball_at(c, on(ce, rad, 0.98 * s, -0.26, 0.985), 0.092, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.8 * s, -0.56, -0.15))
        e = Vector((0.24 * s * b, 0.06, 2.86)); d = Vector((0.26 * s, -0.06, 1)).normalized(); c.add(sweep([e - d * 0.10, e + d * ear * 0.9 * b, e + d * ear * 2.05 * b], [0.075 * b, 0.115 * b, 0.010], flat=0.55, up=(0.3 * s, -1, 0.1), ring=10, samples=5, name='ear'), coat, HEAD, anchor=HA); c.add(sweep([e + d * 0.02 + FRONT * 0.045, e + d * ear * 0.95 * b + FRONT * 0.058, e + d * ear * 1.75 * b + FRONT * 0.02], [0.040 * b, 0.072 * b, 0.008], flat=0.35, up=(0.3 * s, -1, 0.1), ring=8, samples=4, name='ear_in'), 'inner', HEAD, anchor=HA)
        if brow: c.add(sweep([(0.09 * s, -0.47 * b, 2.73), (0.23 * s, -0.44 * b, 2.795), (0.38 * s, -0.31 * b, 2.75)], [0.026, 0.050, 0.013], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
    if bridle:   # straps: over the nose, up the cheeks, across the brow
        f = lambda t, a, q: Vector((math.sin(a) * q * b, y(t), lerp(2.44, 2.20, min(1, t * 1.1)) + math.cos(a) * q * b * 0.97)); nose = [f(0.56, k / 22 * TAU, 0.268) for k in range(22)]; loop(c, nose, 0.034 * b, bridle, HEAD, ring=7, name='strap')
        for s in (1, -1):
            c.add(sweep([f(0.56, 1.5 * s, 0.272), f(0.20, 1.45 * s, 0.385), on(ce, rad, 1.45 * s, 0.02, 1.02), on(ce, rad, 1.62 * s, 0.75, 1.03)], 0.032 * b, ring=7, samples=5, name='strap'), bridle, HEAD); ball_at(c, f(0.56, 1.5 * s, 0.285), 0.060 * b, 'gold', HEAD, (1, 1, 0.55), 'boss', seg=12, rings=7, d=X * s)
            ball_at(c, on(ce, rad, 1.46 * s, 0.16, 1.045), 0.080 * b, 'gold', HEAD, (1, 1, 0.45), 'rosette', seg=14, rings=7, d=(s, -0.1, 0.1)); ball_at(c, on(ce, rad, 1.46 * s, 0.16, 1.10), 0.046 * b, 'gem2', HEAD, (1, 1, 0.6), 'gem', seg=10, rings=6, d=(s, -0.1, 0.1))
        if gems: c.add(sweep([on(ce, rad, a, 0.60, 1.03) for a in (-1.45, -0.8, 0, 0.8, 1.45)], 0.034 * b, ring=7, samples=5, name='strap'), bridle, HEAD); ball_at(c, on(ce, rad, 0, 0.57, 1.06), 0.075 * b, 'gold', HEAD, (1, 1, 0.5), 'rosette', seg=12, rings=7, d=(0, -0.8, 0.55)); ball_at(c, on(ce, rad, 0, 0.57, 1.11), 0.046 * b, 'gem', HEAD, (1, 1, 0.6), 'gem', seg=10, rings=6, d=(0, -0.8, 0.55))
    new_eyes(c, (0.232 * b, -0.415 * b, 2.590), eye, 0.46, iris, big=0.90, lid=lid)
    return ell(ce, rad)


def horse_body(c, big=1.0, r=0.200, wide=0.88, coat='coat', socks=None, feather=None):
    frog_base(c, coat, None, wide=wide); c.belly = (0.50 * wide * big, 0.35 * big, 0.59); c.recolor('hoof', fn=lambda p, i: p.z < 0.24); c.scale((1.05 * big, 1.12 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); ball_at(c, (0, -0.03, 1.52), 0.50 * big, coat, TORSO, (1.0, 0.90, 1.0), 'chest', anchor=(0, -0.1, 1.5), seg=20, rings=13); c.chest = ((0, -0.03, 1.52), (0.50 * big, 0.45 * big, 0.50 * big)); limbs(c, color=coat, r=r, paw=0.205, foot='hoof')
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); F = 'near:Foot.%s,LowerLeg.%s' % (side, side); c.add(sweep([(1.58 * s, 0.17, 1.83), (1.74 * s, 0.17, 1.83), (1.92 * s, 0.17, 1.83)], [r * 1.02, r * 1.10, r * 1.32], ring=18, samples=3, name='hoof', sharp=60), 'hoof', B, anchor=an); put(c.add(torus(r * 1.06, r * 0.16, 'rim', seg=18, ring=6), socks or 'gold', B, anchor=an), (1.58 * s, 0.17, 1.83), X)
        c.add(sweep([(0.35 * s, -0.01, 0.30), (0.35 * s, -0.05, 0.16), (0.35 * s, -0.09, 0.02)], [0.185, 0.225, 0.275], flat=1.08, up=FRONT, ring=18, samples=3, name='hoof', sharp=60), 'hoof', 'near:Foot.' + side); put(c.add(torus(0.195, 0.034, 'rim', seg=18, ring=6), socks or 'gold', F), (0.35 * s, -0.005, 0.31), (0, 0.2, 1))
        if feather:
            for k in range(9): a = k / 9 * TAU; d = Vector((0, math.cos(a), math.sin(a))); o = Vector((1.40 * s, 0.17, 1.83)) + d * r * 0.86; curl(c, [o, o + d * 0.10 + X * s * 0.10, o + d * 0.13 + X * s * 0.26], 0.062, feather, B, an, up=d)


def horse_tail(c, cols, L=1.0, r=0.105, n=5):
    for k in range(n): x = (k - (n - 1) / 2) * 0.085; f = L * (1 - 0.10 * abs(k - (n - 1) / 2)); curl(c, [(x * 0.4, 0.40, 1.02), (x, 0.40 + 0.34 * f, 1.20), (x * 1.7, 0.40 + 0.66 * f, 0.92), (x * 2.2, 0.40 + 0.62 * f, 0.52), (x * 1.6 + 0.05, 0.40 + 0.86 * f, 0.26)], r, cols[k % len(cols)], HIPS, HIP, flat=0.75)


def saddle(c, cloth='gem', trim='gold', seat='seat', z0=1.92, z1=1.12, half=1.05, tassels=True, puff=0.02):
    """A cloth over the back with a gold edge, and a seat on it."""
    f = cape(c, z0, z1, half, 0.10, cloth, cloth, 0.0, trim, 0.042, lift=0.055, fold=0.0, A=16, H=7)
    ball_at(c, (0, 0.62, 1.60), 0.26, seat, BACKB, (1.0, 0.62, 0.95), 'seat', anchor=AN, seg=16, rings=10); c.add(sweep([(-0.22, 0.66, 1.84), (0, 0.72, 1.92), (0.22, 0.66, 1.84)], [0.05, 0.075, 0.05], ring=9, samples=4, name='pommel'), trim, BACKB, anchor=AN)
    if tassels:
        for k in range(7): a = math.pi + lerp(-half, half, (k + 0.5) / 7); p, n = f(a, 1.0); ball_at(c, p - Z * 0.04, 0.045, trim, BACKB, name='tassel', anchor=AN, seg=8, rings=6); c.add(sweep([p - Z * 0.06, p - Z * 0.22], [0.030, 0.050], ring=7, samples=1, name='tassel'), 'pearl', BACKB, anchor=AN)
    return f


def rods(c, at, z0, z1, r, bind, anchor=None, twist=2.6, knob=True, color='gold', ring='pearl'):
    """The twisted brass pole of the carousel."""
    x, y = at; c.add(sweep([(x, y, z0), (x, y, z1)], r * 0.70, ring=9, samples=1, name='pole'), color, bind, anchor=anchor); H = z1 - z0; m = int(H * 13)
    for g in range(2): c.add(sweep([(x + math.cos(i / m * H * twist * 2.2 + g * math.pi) * r * 0.62, y + math.sin(i / m * H * twist * 2.2 + g * math.pi) * r * 0.62, lerp(z0, z1, i / m)) for i in range(m + 1)], r * 0.46, ring=6, samples=1, name='twist'), color if g == 0 else ring, bind, anchor=anchor)
    if knob:
        for z, q in ((z0, 1.5), (z1, 1.6)): ball_at(c, (x, y, z), r * q, color, bind, name='knob', anchor=anchor, seg=14, rings=9)


def rocker(c, x, y0, y1, dip, r, color, bind, trim='gold', z=0.05):
    P = [(x, lerp(y0, y1, t), z + dip * (2 * t - 1) ** 2) for t in (0, 0.2, 0.4, 0.6, 0.8, 1.0)]; c.add(sweep(P, r, flat=1.35, up=Z, ring=10, samples=4, name='rocker'), color, bind)
    for q in (P[0], P[-1]): ball_at(c, q, r * 1.55, trim, bind, name='knob', seg=12, rings=8)


def whinnikin(c):
    colors(c, **{**HORSE, 'coat': '#f3dcb4', 'dapple': '#d9b98a', 'muzzle': '#f2c0a4'}, rocker='#c9434c', mane='#d9687e', mane2='#f09c98')
    chicken_ball(c, 'coat'); f = ball_skin(c); eyes(c, *HEN_EYES, iris='#4a6a8a', big=0.90)
    ball_at(c, (0, -0.74, 0.46), 0.33, 'muzzle', BLOB, (1.05, 0.92, 0.80), 'muzzle', seg=18, rings=11); mouth(c, (0, -1.02, 0.36), 0.11, 'dark', BLOB)
    for s in (1, -1):
        ball_at(c, (0.12 * s, -1.00, 0.545), 0.048, 'nose', BLOB, (1, 0.6, 1.25), 'nostril', seg=9, rings=6, d=(0.4 * s, -1, 0.2)); p, nn = f(0.98 * s, -0.36); ball_at(c, p, 0.105, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=nn)
        e = Vector((0.40 * s, -0.02, 1.46)); d = Vector((0.36 * s, -0.10, 1)).normalized(); c.add(sweep([e - d * 0.12, e + d * 0.18, e + d * 0.42], [0.11, 0.145, 0.012], flat=0.55, up=(0.3 * s, -1, 0.1), ring=10, samples=5, name='ear'), 'coat', TOP); c.add(sweep([e - d * 0.02 + FRONT * 0.05, e + d * 0.18 + FRONT * 0.075, e + d * 0.36 + FRONT * 0.03], [0.05, 0.090, 0.008], flat=0.35, up=(0.3 * s, -1, 0.1), ring=8, samples=4, name='ear_in'), 'inner', TOP)
        ball_at(c, (0.80 * s, -0.40, 0.40), 0.15, 'hoof', PF, (0.95, 1.05, 1.0), 'hoof', seg=13)
        for y in (-0.42, 0.42): c.add(sweep([(0.46 * s, y * 0.8, 0.26), (0.53 * s, y, 0.10)], [0.115, 0.135], ring=12, samples=2, name='leg'), 'coat', PB); c.add(sweep([(0.52 * s, y * 0.98, 0.15), (0.545 * s, y * 1.03, 0.05)], [0.140, 0.165], ring=12, samples=1, name='hoof', sharp=50), 'hoof', PB)
        rocker(c, 0.55 * s, -1.12, 1.12, 0.27, 0.060, 'rocker', PB, z=0.0)
        c.add(sweep([(0.85 * s, 0.30, 0.52), (0.86 * s, 0.0, 0.62)], 0.0, ring=4, samples=1, name='x'), 'coat', PB) if False else None
    for y in (-0.92, 0.92): c.add(sweep([(-0.55, y, 0.185), (0.55, y, 0.185)], 0.045, ring=9, samples=1, name='bar'), 'gold', PB)
    for k, (a, e, r) in enumerate(((1.9, 0.2, 0.11), (2.25, -0.15, 0.09), (2.2, 0.45, 0.075), (-1.85, 0.1, 0.10), (-2.3, 0.35, 0.115), (-2.1, -0.2, 0.07), (2.75, 0.05, 0.085), (-2.8, -0.05, 0.075))): p, nn = f(a, e); ball_at(c, p, r, 'dapple', BLOB, (1, 1, 0.16), 'dapple', seg=12, rings=5, d=nn)
    for k in range(6):
        a = lerp(-0.35, 1.75, k / 5); o = Vector((0, 0.80 * math.sin(a), 0.82 + 0.80 * math.cos(a))); nn = Vector((0, math.sin(a), math.cos(a)))
        for s in (1, -1): curl(c, [o - nn * 0.05, o + nn * 0.17 + X * 0.09 * s, o + nn * 0.10 + X * 0.26 * s, o + X * 0.33 * s - nn * 0.10 + Y * 0.06], 0.115, 'mane' if (k + (s > 0)) % 2 else 'mane2', TOP if k < 4 else BLOB, (0, 0, 1.4), up=nn)
    for s, L in ((1, 0.9), (-1, 0.8), (0.1, 1.15)): curl(c, [(0.07 * s, -0.10, 1.60), (0.10 * s, -0.42 * L, 1.70), (0.20 * s, -0.72 * L, 1.50), (0.15 * s, -0.84 * L, 1.24)], 0.12, 'mane' if s > 0.5 else 'mane2', TOP, (0, 0, 1.4), up=(0, -0.5, 1))
    for s in (1, 0, -1): curl(c, [(0.05 * s, 0.78, 0.62), (0.10 * s, 1.04, 0.72), (0.17 * s, 1.18, 0.48), (0.14 * s, 1.30, 0.30)], 0.10, 'mane' if s else 'mane2', PB, None, flat=0.8)
    loop(c, [f(k / 26 * TAU, 0.62 + 0.10 * math.cos(k / 26 * TAU))[0] for k in range(26)], 0.040, 'rocker', TOP, name='strap') if False else None


def rockolt(c):
    colors(c, **{**HORSE, 'coat': '#efe0c8', 'dapple': '#b7a48e'}, rocker='#c9434c', mane='#3f8fb8', mane2='#6fb6cf', seat='#a03a44')
    horse_body(c, 0.98, r=0.185); horse_head(c, L=0.72, bridle='rocker', gems=False); mane(c, 0, 0, ('mane', 'mane2'), n=6, L=0.36, r=0.095); horse_tail(c, ('mane', 'mane2'), 0.85, 0.090, 4); t = trunk(c)
    for s, side in ((1, 'L'), (-1, 'R')): rocker(c, 0.37 * s, -0.92, 0.80, 0.24, 0.062, 'rocker', 'near:Foot.' + side, z=-0.01)
    saddle(c, 'rocker', half=0.90, tassels=False)
    for k in range(14): s = 1 if k % 2 else -1; a = (0.65 + 0.70 * rnd(k, 3)) * s; p, n = t(a, 1.35 + 0.55 * rnd(k, 7)); ball_at(c, p, 0.040 + 0.045 * rnd(k, 5), 'dapple', TORSO, (1, 1, 0.18), 'dapple', anchor=CHEST, seg=10, rings=5, d=n); e = on((0, 0.05, 2.47), (0.475, 0.51, 0.47), (1.5 + 1.4 * rnd(k, 9)) * s, -0.4 + 0.8 * rnd(k, 11)); ball_at(c, e, 0.035 + 0.035 * rnd(k, 2), 'dapple', HEAD, (1, 1, 0.2), 'dapple', seg=9, rings=5, d=e - Vector((0, 0.05, 2.47)))
    girdle(c, (0, 0.05, 1.22), 0.048, 'gold', 'near:Torso,Hips,Abdomen', n=24, lift=0.045, flat=0.7); p, n = t(0, 1.72); button(c, p + n * 0.02, n, 0.10, 'gold', TORSO, CHEST, th='rocker')


def plumes_on(c, at, cols, L=0.62, w=0.12, n=3, bind=HEAD, anchor=HA, cup=0.075, lean=0.35):
    at = Vector(at); turned(c, at - Z * 0.06, (0, 0, 1), [(cup * 0.7, 0), (cup, 0.05), (cup * 1.15, 0.13), (cup * 0.9, 0.13)], 'gold', bind, anchor, seg=14, name='cup')
    for k in range(n): x = (k - (n - 1) / 2); d = Vector((0.24 * x, lean, 1)).normalized(); plume(c, at, d, L * (1 - 0.12 * abs(x)), w, cols[k % len(cols)], bind, anchor, up=(0, -1, 0.3), bend=(0.14 * x, 0.42, -0.10), flat=0.5)


def gallopole(c):
    colors(c, **{**HORSE, 'gem': '#b8324a', 'coat': '#f5e8d4'}, pinto='#b8693f', mane='#a8432f', mane2='#d8774a', seat='#7d2a3a', cloth='#2f7f9a', plume='#fdf6e8')
    horse_body(c, 1.08, r=0.210, feather='pearl'); horse_head(c, big=1.03, L=0.84, bridle='gem'); mane(c, 0, 0, ('mane', 'mane2'), n=7, L=0.46, r=0.108, b=1.03); horse_tail(c, ('mane', 'mane2'), 1.05, 0.105, 5); saddle(c, 'cloth', half=1.05)
    rods(c, (0, 0.76), 0.30, 3.62, 0.062, BACKB, AN); f = ell((0, 0.05, 2.47), (0.489, 0.525, 0.484)); [disc(c, f, a, e, w, h, 'pinto', HEAD, HA, lift=0.002 * k) for k, (a, e, w, h) in enumerate(((1.35, 0.25, 0.62, 0.52), (1.75, -0.15, 0.50, 0.45), (-2.1, 0.2, 0.55, 0.42), (-1.75, 0.45, 0.35, 0.34)))]; plumes_on(c, (0, -0.10, 2.98), ('plume', 'mane2', 'plume'), 0.48, 0.10)
    loop(c, ring_pts(1.98, 0.47, 0.47, 24, 0.05), 0.052, 'gem', NECK, NK, ring=8, name='collar'); t = trunk(c)
    for k, (a, z, w, h) in enumerate(((0.85, 1.42, 0.50, 0.24), (0.60, 1.20, 0.42, 0.20), (-1.05, 1.62, 0.42, 0.20), (-1.25, 1.42, 0.30, 0.16))): disc(c, t, a, z, w, h, 'pinto', TORSO, CHEST, lift=0.010 + 0.002 * k)
    for k in range(9): a = lerp(-1.25, 1.25, k / 8); p, n = t(a, 1.80 - 0.20 * math.cos(a * 1.2)); ball_at(c, p + n * 0.055, 0.058, 'gold' if k % 2 else 'gem2', TORSO, (1, 1, 0.7), 'jewel', anchor=CHEST, seg=10, rings=7, d=n)
    c.add(sweep([t(lerp(-1.3, 1.3, k / 10), 1.80 - 0.20 * math.cos(lerp(-1.3, 1.3, k / 10) * 1.2))[0] + Vector((0, -0.02, 0)) for k in range(11)], 0.050, flat=0.6, ring=8, samples=2, name='band'), 'gem', TORSO, anchor=CHEST)


def rose(c, at, n, R, color, bind, anchor=None, leaf='leaf'):
    at = Vector(at); nn, u, v = frame(n)
    for j, (m, q, h) in enumerate(((5, 0.62, 0.10), (4, 0.36, 0.26))):
        for k in range(m): a = (k + 0.5 * j) / m * TAU; d = u * math.cos(a) + v * math.sin(a); ball_at(c, at + d * R * q + nn * R * h, R * (0.46 - 0.10 * j), color, bind, (1, 1, 0.55), 'petal', anchor=anchor, seg=9, rings=6, d=(d + nn * (0.5 + j)).normalized())
    ball_at(c, at + nn * R * 0.42, R * 0.22, color, bind, name='heart', anchor=anchor, seg=8, rings=6)
    if leaf:
        for a in (0.4, 2.6): d = u * math.cos(a) - v * math.sin(a); c.add(sweep([at + d * R * 0.5, at + d * R * 1.0 + nn * R * 0.12, at + d * R * 1.45], [0.02, R * 0.30, 0.006], flat=0.3, up=nn, ring=7, samples=3, name='leaf'), leaf, bind, anchor=anchor)


def carousteed(c):
    colors(c, **{**HORSE, 'coat': '#f7ecd8', 'gem': '#8d2f7a', 'hoof': '#e9b53e'}, mane='#f0c04a', mane2='#fbe09a', seat='#5e2560', cloth='#5a3a94', plume='#b05aa8', plume2='#fdf6e8', leaf='#3f8a5a', rose='#d84a62')
    horse_body(c, 1.16, r=0.225, feather='mane2'); horse_head(c, '#5a3a8a', big=1.08, L=0.86, bridle='gem', brow='mane'); mane(c, 0, 0, ('mane', 'mane2'), n=8, L=0.60, r=0.125, side=0.18, b=1.08, lift=0.03); horse_tail(c, ('mane', 'mane2'), 1.28, 0.122, 6)
    f = saddle(c, 'cloth', z1=0.92, half=1.35); rods(c, (0, 0.82), 0.24, 3.80, 0.068, BACKB, AN); plumes_on(c, (0, -0.10, 3.04), ('plume', 'plume2', 'plume', 'plume2', 'plume'), 0.62, 0.115, n=5, cup=0.095); t = trunk(c)
    # a breast armour of scallops, and roses along the neck
    for j, (z, m, q) in enumerate(((1.34, 6, 1.15), (1.50, 7, 1.25), (1.66, 8, 1.35))):
        for k in range(m): a = lerp(-q, q, k / (m - 1)); p, n = t(a, z); ball_at(c, p + n * 0.045, 0.135, 'gold' if (k + j) % 2 else 'gem', TORSO, (1, 0.42, 1.0), 'scale', anchor=CHEST, seg=12, rings=8, d=(n.x * 0.2, 0, 1)) if False else put(c.add(orb(0.140, 'scale', seg=12, rings=8, scale=(1, 0.95, 0.34)), 'gold' if (k + j) % 2 else 'gem', TORSO, anchor=CHEST), p + n * (0.040 + 0.012 * j), (n + Z * 0.25).normalized())
    for k in range(7): a = lerp(-1.5, 1.5, k / 6); rose(c, (math.sin(a) * 0.54, 0.05 - math.cos(a) * 0.54, 1.93 - 0.05 * math.cos(a)), (math.sin(a), -math.cos(a), 0.35), 0.125, 'rose' if k % 2 == 0 else 'pearl', NECK, NK)
    for s in (1, -1): rose(c, on((0, 0.05, 2.47), (0.51, 0.55, 0.51), 1.75 * s, 0.62, 1.03), (s, 0.1, 0.7), 0.13, 'rose', HEAD, HA)
    for s, side in ((1, 'L'), (-1, 'R')): B, an = shoulder(s, side); turned(c, (0.60 * s, 0.15, 2.00), (0.55 * s, 0, 1), [(0.30, -0.10), (0.33, -0.02), (0.25, 0.12), (0.11, 0.19), (0.01, 0.20)], 'gold', B, an, seg=18, name='pad'); ball_at(c, Vector((0.60 * s, 0.15, 2.0)) + Vector((0.55 * s, 0, 1)).normalized() * 0.20, 0.075, 'gem2', B, (1, 1, 0.7), 'gem', anchor=an, seg=12, rings=8, d=(0.55 * s, 0, 1))


def merrygrand(c):
    colors(c, **{**HORSE, 'coat': '#faf0de', 'gem': '#b52f48', 'hoof': '#f0be48', 'gold': '#f0b93c'}, mane='#d84a62', mane2='#f0a03c', mane3='#f2cf52', mane4='#4fa07a', mane5='#3f86c0', mane6='#8a5ab0', seat='#7d2338', cloth='#a82c46', cloth2='#fff6e2', light='#ffe6a0', plume='#fdf6e8', leaf='#3f8a5a', pipe='#e3e8ee')
    R = ('mane', 'mane2', 'mane3', 'mane4', 'mane5', 'mane6'); horse_body(c, 1.22, r=0.240, feather='pearl'); horse_head(c, '#8a5a1a', big=1.12, L=0.88, bridle='gem', brow='gold'); mane(c, 0, 0, R, n=9, L=0.66, r=0.130, side=0.19, b=1.12, lift=0.03); horse_tail(c, R, 1.42, 0.125, 7); t = trunk(c)
    cape(c, 1.98, 0.86, 1.40, 0.42, 'cloth', 'cloth2', 0.35, 'gold', 0.052, folds=4)
    # the roof of a whole carousel, on its pole
    top = 3.62; rods(c, (0, 0.62), 0.42, top + 0.55, 0.075, BACKB, AN); C = Vector((0, 0.62, top)); m = 12; q = 1.02; VV = []; 
    for k in range(m):
        a0, a1 = k / m * TAU, (k + 1) / m * TAU; rows = []
        for j in range(5): u = j / 4; rr = lerp(q, 0.06, u); h = 0.52 * u ** 1.35; rows.append([C + Vector((math.cos(lerp(a0, a1, i / 3)) * rr, math.sin(lerp(a0, a1, i / 3)) * rr, h)) for i in range(4)])
        v = [p for row in rows for p in row]; F = [(j * 4 + i, j * 4 + i + 1, j * 4 + i + 5, j * 4 + i + 4) for j in range(4) for i in range(3)]; c.add(mesh_obj('roof', v, F), 'cloth' if k % 2 else 'cloth2', BACKB, anchor=AN)
        am = (a0 + a1) / 2; d = Vector((math.cos(am), math.sin(am), 0)); w = q * math.sin(math.pi / m); e = Vector((-d.y, d.x, 0)); b0 = C + d * q * math.cos(math.pi / m)
        c.add(lay(outline([(-w, -0.20), (w, -0.20), (w, 0.05), (w * 0.55, 0.10), (0, 0.22), (-w * 0.55, 0.10), (-w, 0.05)], 0.045, 'board'), b0 + d * 0.01, -e, Z, d), R[k % 6], BACKB, anchor=AN); ball_at(c, b0 + d * 0.045 + Z * 0.0, 0.085, 'gold', BACKB, (1, 1, 0.4), 'mirror', anchor=AN, seg=12, rings=6, d=d); ball_at(c, b0 + d * 0.060, 0.058, 'pipe', BACKB, (1, 1, 0.4), 'mirror', anchor=AN, seg=10, rings=5, d=d); ball_at(c, C + Vector((math.cos(a0) * q * 1.02, math.sin(a0) * q * 1.02, 0.10)), 0.058, 'light', BACKB, name='bulb', anchor=AN, seg=9, rings=6)
        c.add(sweep([b0 - e * w - Z * 0.20, b0 - Z * 0.34 + d * 0.02, b0 + e * w - Z * 0.20], [0.03, 0.06, 0.03], flat=0.4, up=d, ring=7, samples=4, name='scallop'), 'gold', BACKB, anchor=AN)
    c.add(mesh_obj('ceiling', [C + Vector((math.cos(k / 24 * TAU) * q * 0.96, math.sin(k / 24 * TAU) * q * 0.96, -0.02)) for k in range(24)] + [C + Z * 0.16], [((k + 1) % 24, k, 24) for k in range(24)]), 'cloth2', BACKB, anchor=AN); ball_at(c, C + Z * 0.60, 0.12, 'gold', BACKB, name='knob', anchor=AN)
    for k in range(6):   # six tiny horses under the roof
        a = (k + 0.5) / 6 * TAU; o = C + Vector((math.cos(a) * 0.80, math.sin(a) * 0.80, -0.50 - 0.10 * (k % 2))); f = Vector((-math.sin(a), math.cos(a), 0)); c.add(sweep([o + Z * 0.62, o - Z * 0.16], 0.014, ring=5, samples=1, name='rod'), 'gold', BACKB, anchor=AN)
        c.add(sweep([o - f * 0.13, o, o + f * 0.12 + Z * 0.02, o + f * 0.19 + Z * 0.14], [0.055, 0.060, 0.055, 0.040], ring=8, samples=3, name='pony'), 'coat', BACKB, anchor=AN); c.add(sweep([o + f * 0.17 + Z * 0.16, o + f * 0.30 + Z * 0.10], [0.045, 0.028], ring=7, samples=2, name='pony'), 'coat', BACKB, anchor=AN); c.add(sweep([o - f * 0.15 + Z * 0.03, o - f * 0.23 - Z * 0.02, o - f * 0.24 - Z * 0.12], [0.03, 0.03, 0.005], ring=6, samples=3, name='tail'), R[k], BACKB, anchor=AN); c.add(sweep([o + f * 0.06 + Z * 0.08, o + f * 0.13 + Z * 0.20, o + f * 0.20 + Z * 0.21], [0.03, 0.035, 0.01], ring=6, samples=3, name='mane'), R[k], BACKB, anchor=AN)
        for g, x in ((0.11, 0.12), (0.09, 0.05), (-0.11, -0.04), (-0.12, -0.16)): c.add(sweep([o + f * g, o + f * (g + x * 0.5) - Z * 0.10, o + f * (g + x) - Z * 0.15], [0.026, 0.022, 0.020], ring=5, samples=2, name='leg'), 'coat', BACKB, anchor=AN)
    # organ pipes on the shoulders, gems on the chest
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); N = Vector((0.45 * s, 0.10, 1)).normalized(); turned(c, (0.62 * s, 0.17, 1.98), N, [(0.31, -0.08), (0.34, 0.0), (0.31, 0.09), (0.01, 0.10)], 'gold', B, an, seg=18, name='pad')
        for k in range(5): x = (k - 2) * 0.115; H = 0.52 - 0.10 * abs(k - 2); o = Vector((0.62 * s, 0.17 + x, 2.04)); c.add(sweep([o, o + N * H], 0.050, ring=10, samples=1, name='pipe'), 'pipe', B, anchor=an); put(c.add(torus(0.050, 0.016, 'rim', seg=12, ring=5), 'gold', B, anchor=an), o + N * H, N); ball_at(c, o + N * (0.13) + X * 0.047 * s, 0.022, 'dark', B, (0.5, 1, 1), 'lip', anchor=an, seg=7, rings=5)
    for j, (z, m, w) in enumerate(((1.30, 5, 0.95), (1.46, 6, 1.10), (1.62, 7, 1.20), (1.78, 8, 1.30))):
        for k in range(m): a = lerp(-w, w, k / (m - 1)); p, n = t(a, z); put(c.add(orb(0.130, 'scale', seg=11, rings=7, scale=(1, 0.95, 0.34)), 'gold' if (k + j) % 2 else R[(k + j) % 6], TORSO, anchor=CHEST), p + n * (0.040 + 0.010 * j), (n + Z * 0.25).normalized())
    plumes_on(c, (0, -0.12, 3.06), ('plume', 'mane3', 'plume'), 0.34, 0.10, n=3, cup=0.095, lean=0.10); loop(c, ring_pts(2.00, 0.53, 0.53, 24, 0.05), 0.062, 'gem', NECK, NK, ring=8, name='collar')
    for k in range(9): a = lerp(-1.6, 1.6, k / 8); ball_at(c, (math.sin(a) * 0.58, 0.06 - math.cos(a) * 0.58, 2.00 - 0.05 * math.cos(a)), 0.058, 'light', NECK, name='bulb', anchor=NK, seg=9, rings=6)


# ================================================================================================ jesters out of a box
JEST = dict(skin='#f6c79a', nose='#d8392e', cheek='#ee7a5c', dark='#3a1c22', teeth='#fff8ea', gold='#f0b636', ca='#c9342f', cb='#f0a92e', cc='#5a2f7a', steel='#c6ccd6', flame='#ff8a2a', flame2='#ffd45a', wood='#a8643a')


def grin(c, f, w, e0, up, h, bind, teeth=8, anchor=None, lift=0.012):
    """A smile from ear to ear on the surface f: dark inside, a row of teeth on top."""
    def strip(t0, t1, q, color, name, n=16):
        VV, FF = [], []
        for i in range(n + 1):
            x = 2 * i / n - 1; a = w * x; top = e0 + up * x * x; H = h * (1 - x * x) ** 0.7 + 0.004
            for j in range(4): t = lerp(t0, t1, j / 3); p, nn = f(a, top - H * t); VV.append(p + nn * q)
        for i in range(n):
            for j in range(3): k = i * 4 + j; FF.append((k, k + 1, k + 5, k + 4))
        c.add(mesh_obj(name, VV, FF), color, bind, anchor=anchor)
    strip(0, 1, lift, 'dark', 'mouth'); strip(0.03, 0.34, lift + 0.010, 'teeth', 'teeth')
    c.add(sweep([(lambda p, n: p + n * (lift + 0.004))(*f(w * x, e0 + up * x * x)) for x in (-1.06, -0.8, -0.4, 0, 0.4, 0.8, 1.06)], [0.008, 0.017, 0.018, 0.018, 0.018, 0.017, 0.008], ring=6, samples=3, name='lip'), 'dark', bind, anchor=anchor)


def bell(c, at, R, bind, anchor=None, d=DOWN, color='gold'):
    at, d = Vector(at), Vector(d).normalized(); ball_at(c, at, R, color, bind, name='bell', anchor=anchor, seg=14, rings=9, d=d); put(c.add(torus(R * 1.0, R * 0.12, 'rim', seg=16, ring=5), color, bind, anchor=anchor), at, d); n = d.orthogonal().normalized(); c.add(sweep([at + d * R * 0.98 + n * R * 0.45, at + d * R * 1.03, at + d * R * 0.98 - n * R * 0.45], R * 0.10, ring=5, samples=3, name='slot'), 'dark', bind, anchor=anchor)


def fire(c, at, H, R, bind, anchor=None, lean=(0, 0, 0)):
    at = Vector(at); c.add(flame(at, H, R, lean, name='flame'), 'flame', bind, anchor=anchor); c.add(flame(at + FRONT * R * 0.35 - Z * R * 0.05, H * 0.62, R * 0.66, lean, name='flame'), 'flame2', bind, anchor=anchor)


def horned(c, P, r, color, bind=HEAD, anchor=HA, end='bell', R=0.085, stripes=None):
    """One horn of a fool's cap, with a bell or a flame at its end."""
    P = [Vector(p) for p in P]; rr = [r, r * 0.92, r * 0.66, r * 0.34, r * 0.24][:len(P)]; c.add(sweep(P, rr, ring=14, samples=5, name='horn'), color, bind, anchor=anchor); path = [p for _, p in spline(P, 10)]; d = (path[-1] - path[-3]).normalized()
    if stripes:
        for k in range(3): i = int((0.34 + 0.20 * k) * (len(path) - 2)); t = i / (len(path) - 1) * (len(P) - 1); j = min(len(P) - 2, int(t)); q = lerp(rr[j], rr[j + 1], t - j); put(c.add(torus(q * 0.98, 0.026, 'stripe', seg=16, ring=5), stripes, bind, anchor=anchor), path[i], path[i + 1] - path[i])
    if end == 'bell': bell(c, path[-1] + d * R * 0.8, R, bind, anchor, d=d)
    elif end == 'fire': put(c.add(torus(rr[-1] * 1.3, 0.024, 'rim', seg=14, ring=6), 'gold', bind, anchor=anchor), path[-1], d); fire(c, path[-1] - Z * 0.02, R * 5.2, R * 1.25, bind, anchor)
    elif end == 'coal': ball_at(c, path[-1] + d * R * 0.7, R * 1.15, 'dark', bind, name='coal', anchor=anchor, seg=9, rings=6); put(c.add(gem(R * 1.22, 'coal', detail=1), 'flame', bind, anchor=anchor), path[-1] + d * R * 0.7, d)


def jester_head(c, iris='#b8561e', big=1.0, z=2.46, w=0.80, smile=0.34, hood=('ca', 'cb'), nose=0.125, eye=0.140, brow='dark', lid=None, tuft=True, chin=0.0, hoodr=1.09):
    """A round painted face in a hood of two colours; the caller adds the horns."""
    b = big; ce = Vector((0, 0.02, z)); rad = (0.52 * b, 0.50 * b, 0.48 * b); ball_at(c, ce, 1.0, 'skin', HEAD, rad, 'skull', seg=26, rings=16); f = ell(ce, rad); grin(c, f, w, -0.30, 0.34, smile, HEAD); p, n = f(0, 0.00); ball_at(c, p + n * nose * 0.55 * b, nose * b, 'nose', HEAD, name='nose', seg=15, rings=10)
    if chin: c.add(sweep([f(0, -0.95)[0], f(0, -0.75)[0] + Vector((0, -0.10, -0.14)) * chin * 3, f(0, -0.60)[0] + Vector((0, -0.24, -0.10)) * chin * 3], [0.18 * b, 0.12 * b, 0.05 * b], ring=12, samples=4, name='chin'), 'skin', HEAD)
    for s in (1, -1):
        p, n = f(0.86 * s, -0.10); ball_at(c, p, 0.115 * b, 'cheek', HEAD, (1, 1, 0.34), 'cheek', seg=14, rings=7, d=n)
        if brow: c.add(sweep([f(0.20 * s, 0.74)[0] + FRONT * 0.03, f(0.46 * s, 0.84)[0] + FRONT * 0.03, f(0.78 * s, 0.66)[0] + FRONT * 0.02], [0.020, 0.042, 0.008], flat=0.7, up=FRONT, ring=7, samples=4, name='brow'), brow, HEAD)
    new_eyes(c, (0.205 * b, -0.440 * b, z + 0.115 * b), eye, 0.34, iris, big=0.88, lid=lid)
    # the hood: two halves round the face
    if hood:
        for s, col in ((1, hood[0]), (-1, hood[1])):
            VV, FF = [], []; A, H = 12, 14
            for i in range(A + 1):   # from the middle of the back round to the edge of the face
                for j in range(H + 1):
                    e = lerp(-1.25, 1.571, j / H); edge = 0.92 + 0.10 * math.cos(e * 1.3) if e < 0.95 else lerp(0.99, 0.0, smooth((e - 0.95) / 0.35)); a = lerp(math.pi, edge, i / A); d = Vector((math.sin(a) * math.cos(e) * s, -math.cos(a) * math.cos(e), math.sin(e))); VV.append(ce + Vector((d.x * rad[0], d.y * rad[1], d.z * rad[2])) * hoodr)
            for i in range(A):
                for j in range(H): q = i * (H + 1) + j; F = (q, q + 1, q + H + 2, q + H + 1); FF.append(F if s < 0 else tuple(reversed(F)))
            c.add(mesh_obj('hood', VV, FF), col, HEAD, anchor=HA); c.add(sweep([VV[A * (H + 1) + j] for j in range(H + 1)], 0.034 * b, ring=7, samples=2, name='hem'), 'gold', HEAD, anchor=HA)
    if tuft:
        for k in range(3): c.add(flame(f((k - 1) * 0.32, 0.92)[0] + FRONT * 0.02, 0.26 - 0.05 * abs(k - 1), 0.075, (0.05 * (k - 1), -0.05, 0), name='tuft'), 'flame' if k == 1 else 'flame2', HEAD, anchor=HA)
    return f


def ruffle(c, z, r, n, L, cols, bind=NECK, anchor=NK, dz=-0.10, bells=0.045, w=0.16, y=0.06):
    """The pointed collar of a fool, a bell on every point."""
    for k in range(n):
        a = k / n * TAU; d = Vector((math.sin(a), -math.cos(a), 0)); p = Vector((d.x * r, y + d.y * r, z)); q = p + d * L + Z * dz; c.add(sweep([p - d * 0.10, p.lerp(q, 0.45) + Z * 0.03, q], [w * 0.80, w, 0.015], flat=0.26, up=d * 0.3 + Z, ring=9, samples=4, name='point'), cols[k % len(cols)], bind, anchor=anchor)
        if bells: ball_at(c, q - Z * bells * 0.5, bells, 'gold', bind, name='bell', anchor=anchor, seg=9, rings=6)


def jester_body(c, big=1.0, cols=('ca', 'cb'), r=0.20, paw=0.225, diamonds=0, wide=0.86, shoes=True, cuffs=True, glove='skin'):
    frog_base(c, cols[0], None, wide=wide); c.belly = (0.45 * big, 0.33 * big, 0.58); c.recolor(cols[1], fn=lambda p, i: p.x < 0); c.scale((1.0 * big, 1.02 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    n0 = len(c.parts); limbs(c, color=cols[0], r=r, paw=paw, foot=cols[0])
    for q in c.parts[n0:]:   # left and right wear each other's colour
        x = q['obj'].matrix_world.translation.x if q['obj'].name.startswith(('paw', 'foot')) else sum(v.co.x for v in q['obj'].data.vertices)
        q['color'] = glove if q['obj'].name.startswith('paw') else cols[1] if x > 0 else cols[0]
    for s, side in ((1, 'L'), (-1, 'R')):
        col, other = (cols[1], cols[0]) if s > 0 else (cols[0], cols[1]); B, an = arm(s, side)
        if cuffs:
            for k in range(8): a = k / 8 * TAU; d = Vector((0, math.cos(a), math.sin(a))); o = Vector((1.38 * s, 0.17, 1.83)) + d * r * 0.95; c.add(sweep([o, o + d * 0.10 + X * s * 0.05, o + d * 0.17 + X * s * 0.16], [0.085, 0.080, 0.010], flat=0.35, up=X * s, ring=7, samples=3, name='cuff'), other, B, anchor=an); ball_at(c, o + d * 0.18 + X * s * 0.17, 0.030, 'gold', B, name='bell', anchor=an, seg=8, rings=5)
        if shoes:
            F = 'near:Foot.' + side; c.add(sweep([(0.35 * s, 0.14, 0.13), (0.36 * s, -0.16, 0.13), (0.39 * s, -0.42, 0.10), (0.42 * s, -0.62, 0.20), (0.42 * s, -0.58, 0.40), (0.41 * s, -0.46, 0.42)], [0.16, 0.185, 0.130, 0.080, 0.045, 0.025], ring=12, samples=5, name='shoe'), other, F); bell(c, (0.41 * s, -0.42, 0.42), 0.060, F, None, d=BACK); put(c.add(torus(0.185, 0.045, 'rim', seg=16, ring=6), 'gold', 'near:Foot.%s,LowerLeg.%s' % (side, side)), (0.35 * s, 0.05, 0.27), Z)
    if diamonds:
        t = trunk(c); m = diamonds
        for j in range(5):
            for k in range(m):
                a = (k + 0.5 * (j % 2)) / m * TAU; z = 0.98 + 0.20 * j; w, h = math.pi / m * 0.94, 0.19; VV, FF = [], []; N = 4
                for u in range(N + 1):
                    for v in range(N + 1): x, y = u / N, v / N; p, n = t(a + (x - y) * w, z + (x + y - 1) * h); VV.append(p + n * 0.016)
                for u in range(N):
                    for v in range(N): q = u * (N + 1) + v; FF.append((q, q + N + 1, q + N + 2, q + 1))
                if (VV[N * (N + 1)] - VV[0]).cross(VV[N] - VV[0]).dot(t(a, z)[1]) < 0: FF = [tuple(reversed(q)) for q in FF]
                g = math.cos(a) > 0; c.add(mesh_obj('diamond', VV, FF), ('cc', 'cb', 'ca')[(j + k) % 3], TORSO if g else BACKB, anchor=CHEST if g else AN)


def crate(c, W, z0, z1, cols, bind, anchor=None, at=(0, 0), t=0.07, star_=True, trim='gold', bottom=True):
    """The painted box: four panels, gold edges, a star on each side."""
    x0, y0 = at; H = z1 - z0
    for k in range(4):
        a = k * math.pi / 2; d = Vector((math.sin(a), -math.cos(a), 0)); e = Vector((math.cos(a), math.sin(a), 0)); o = Vector((x0, y0, z0)) + d * (W - t / 2); ob = mesh_obj('panel', [(-W, -t / 2, 0), (W, -t / 2, 0), (W, t / 2, 0), (-W, t / 2, 0), (-W, -t / 2, H), (W, -t / 2, H), (W, t / 2, H), (-W, t / 2, H)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], smooth_shade=False); c.add(lay(ob, o, e, Z, d), cols[k % 2], bind, anchor=anchor)
        for z in (z0 + 0.04, z1 - 0.01): c.add(sweep([Vector((x0, y0, z)) + d * W - e * W, Vector((x0, y0, z)) + d * W + e * W], 0.050, ring=8, samples=1, name='edge'), trim, bind, anchor=anchor)
        c.add(sweep([Vector((x0, y0, z0)) + d * W + e * W, Vector((x0, y0, z1)) + d * W + e * W], 0.055, ring=8, samples=1, name='edge'), trim, bind, anchor=anchor); ball_at(c, Vector((x0, y0, z1)) + d * W + e * W, 0.085, trim, bind, name='knob', anchor=anchor, seg=10, rings=7)
        if star_: R = min(H, W) * 0.62; c.add(lay(outline([(math.sin(i * math.pi / 5) * R * (1 if i % 2 == 0 else 0.45), math.cos(i * math.pi / 5) * R * (1 if i % 2 == 0 else 0.45)) for i in range(10)], 0.03, 'star'), Vector((x0, y0, (z0 + z1) / 2)) + d * (W + 0.012), e, Z, d), cols[2], bind, anchor=anchor)
    if bottom: c.add(put(block(W * 0.98, W * 0.98, 0.05, 'floor'), (x0, y0, z0)), cols[0], bind, anchor=anchor)


def boinglet(c):
    colors(c, **JEST, box='#2f7f96', box2='#3a95a8')
    chicken_ball(c, 'skin'); c.scale((0.90, 0.90, 1.0), (0, 0, 0.8)); f = ball_skin(c); eyes(c, HEN_EYES[0], HEN_EYES[1], (0.455, -0.333, 0.765), 0.330, 'rigid:Head', iris='#b8561e', big=0.88)
    p, n = c.surface((0, 0, 0.72), (0, -1, 0)); ball_at(c, p + Vector((0, -0.02, 0.02)), 0.115, 'nose', BLOB, name='nose', seg=14, rings=9); c.add(sweep([f(a, -0.30 + 0.16 * a * a * 5)[0] + FRONT * 0.012 for a in (-0.36, -0.18, 0, 0.18, 0.36)], [0.010, 0.026, 0.028, 0.026, 0.010], ring=6, samples=4, name='mouth'), 'dark', BLOB)
    for s in (1, -1): p, n = f(0.98 * s, -0.05); ball_at(c, p, 0.11, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=n)
    crate(c, 0.84, 0.02, 0.50, ('box', 'box2', 'cb'), PB)
    # the lid, which it holds shut and which keeps slipping
    N = Vector((-0.12, -0.10, 1)).normalized(); o = Vector((0.03, 0.05, 1.60)); k = N.to_track_quat('Z', 'Y').to_matrix(); e, d2 = k @ X, k @ Y; ob = block(0.80, 0.80, 0.12, 'lid'); put(c.add(ob, 'box', TOP, anchor=(0, 0, 1.4)), o, N)
    for i in range(4): a, b2 = [(1, 1), (-1, 1), (-1, -1), (1, -1)][i], [(-1, 1), (-1, -1), (1, -1), (1, 1)][i]; P0, P1 = [o + N * 0.06 + e * q[0] * 0.81 + d2 * q[1] * 0.81 for q in (a, b2)]; c.add(sweep([P0, P1], 0.052, ring=8, samples=1, name='edge'), 'gold', TOP, anchor=(0, 0, 1.4)); ball_at(c, P0, 0.085, 'gold', TOP, name='knob', anchor=(0, 0, 1.4), seg=10, rings=7)
    ball_at(c, o + N * 0.20, 0.13, 'ca', TOP, name='knob', anchor=(0, 0, 1.4), seg=14, rings=9); put(c.add(torus(0.13, 0.035, 'rim', seg=16, ring=6), 'gold', TOP, anchor=(0, 0, 1.4)), o + N * 0.13, N)
    for s in (1, -1):
        for i in range(3): ball_at(c, ((0.42 + 0.10 * i) * s, -0.86, 0.555), 0.066, 'teeth', PB, (0.9, 1.2, 1.0), 'finger', seg=9, rings=7)
        ball_at(c, (0.52 * s, -0.80, 0.50), 0.14, 'teeth', PB, (1.15, 0.8, 0.8), 'glove', seg=12, rings=8)
        for i in range(2): c.add(flame((0.62 * s - 0.10 * i * s, 0.02 + 0.10 * i, 1.32 - 0.06 * i), 0.26, 0.085, (0.16 * s, 0, -0.02), name='tuft'), 'flame' if i == 0 else 'flame2', TOP, anchor=(0.3 * s, 0, 1.3))
    c.add(sweep([(0.86, 0.10, 0.28), (1.06, 0.10, 0.28), (1.08, 0.10, 0.46), (1.22, 0.10, 0.48)], [0.036, 0.036, 0.036, 0.036], ring=8, samples=2, name='crank'), 'steel', PB); ball_at(c, (1.25, 0.10, 0.48), 0.075, 'ca', PB, name='knob', seg=11, rings=7)


def neck_spring(c, z0, z1, r, turns, w=0.036, color='steel'):
    """The spring where others have a neck; its lower end belongs to the trunk, its upper one to the head."""
    B = lambda p: (lambda t: {'Torso': 1 - t, 'Head': t})(smooth((p[2] - z0) / (z1 - z0))); helix(c, (0, 0.06, z0), (0, -0.02, 1), r, z1 - z0, turns, w, color, B, ring=7, steps=13, name='spring')


def shrink_head(c, k=0.42): c.scale((k, k, k), (0, 0.10, 2.10), bones=['Head']); c.recolor('dark', fn=lambda p, i: c.wsum(i, ['Head']) > 0.5)


def springjack(c):
    colors(c, **JEST); shrink_head(c) if False else None
    jester_body(c, 0.92, ('ca', 'cb'), r=0.18, paw=0.205); shrink_head(c); neck_spring(c, 1.98, 2.52, 0.21, 4.5); f = jester_head(c, z=2.84, w=0.74, smile=0.30, eye=0.155)
    for s, col in ((1, 'ca'), (-1, 'cb')): horned(c, [(0.20 * s, 0.10, 3.18), (0.44 * s, 0.12, 3.46), (0.78 * s, 0.10, 3.46), (0.94 * s, 0.06, 3.16)], 0.27, col, stripes='gold')
    ruffle(c, 1.98, 0.30, 8, 0.32, ('cb', 'ca')); t = trunk(c)
    for k in range(3): p, n = t(0, 1.66 - 0.25 * k); ball_at(c, p + n * 0.04, 0.080, 'gold', TORSO, name='pompom', anchor=CHEST, seg=12, rings=8)
    girdle(c, (0, 0.05, 1.05), 0.045, 'gold', 'near:Torso,Hips,Abdomen', n=24, lift=0.03, flat=0.7)


def jinglester(c):
    colors(c, **{**JEST, 'skin': '#f4bd8c'}, d='#2f7f96')
    jester_body(c, 1.04, ('ca', 'cc'), r=0.20, paw=0.225); shrink_head(c); neck_spring(c, 1.98, 2.36, 0.24, 3); f = jester_head(c, big=1.04, z=2.66, w=0.84, smile=0.38, eye=0.150, hood=('ca', 'cc'))
    horned(c, [(0.24, 0.08, 3.00), (0.56, 0.12, 3.32), (0.98, 0.10, 3.26), (1.14, 0.04, 2.90)], 0.28, 'ca', stripes='cb'); horned(c, [(-0.24, 0.08, 3.00), (-0.56, 0.12, 3.32), (-0.98, 0.10, 3.26), (-1.14, 0.04, 2.90)], 0.28, 'cc', stripes='cb')
    horned(c, [(0, 0.12, 3.02), (0.02, 0.20, 3.42), (0.06, 0.34, 3.70), (0.02, 0.44, 3.86)], 0.27, 'cb', end='fire', R=0.095, stripes='ca'); ruffle(c, 1.98, 0.32, 10, 0.44, ('cb', 'ca', 'cc')); ruffle(c, 1.90, 0.34, 10, 0.24, ('cc', 'cb'), bells=0, dz=-0.14)
    t = trunk(c)
    for k in range(10): a = k / 10 * TAU; p, n = t(a, 1.08); d = Vector((n.x, n.y, 0)).normalized(); q = p + d * 0.22 - Z * 0.34; c.add(sweep([p + n * 0.03, p.lerp(q, 0.5) + d * 0.05, q], [0.14, 0.15, 0.012], flat=0.24, up=d, ring=9, samples=4, name='skirt'), ('cb', 'ca', 'cc')[k % 3], HIPS, anchor=(0, 0.1, 1.0)); ball_at(c, q, 0.048, 'gold', HIPS, name='bell', anchor=(0, 0.1, 1.0), seg=9, rings=6)
    girdle(c, (0, 0.05, 1.10), 0.055, 'gold', 'near:Torso,Hips,Abdomen', n=24, lift=0.04, flat=0.7)
    for k in range(3): p, n = t(0, 1.72 - 0.21 * k); ball_at(c, p + n * 0.045, 0.085, 'cb', TORSO, name='pompom', anchor=CHEST, seg=12, rings=8)
    # a rattle with its own small face
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.10, 1.83)); d = Vector((0.10, -1, 0.05)).normalized(); c.add(sweep([o - d * 0.35, o + d * 0.62], 0.044, ring=9, samples=1, name='stick'), 'wood', B, anchor=an); q = o + d * 0.80; ball_at(c, q, 0.20, 'skin', B, name='mini', anchor=an, seg=14, rings=9)
    for s in (1, -1): c.add(sweep([q + d * 0.10 + Z * 0.08 * s, q + d * 0.26 + Z * 0.20 * s, q + d * 0.18 + Z * 0.38 * s], [0.13, 0.085, 0.02], ring=9, samples=4, name='horn'), 'ca' if s > 0 else 'cc', B, anchor=an); ball_at(c, q + d * 0.16 + Z * 0.40 * s, 0.05, 'gold', B, name='bell', anchor=an, seg=9, rings=6)


def harlecoil(c):
    colors(c, **{**JEST, 'skin': '#f1b484', 'cc': '#3f2a68', 'steel': '#d6dae2'})
    jester_body(c, 1.12, ('ca', 'cb'), r=0.205, paw=0.235, diamonds=9, shoes=True, cuffs=True, glove='teeth'); shrink_head(c); neck_spring(c, 1.98, 2.42, 0.26, 3.4, 0.042); f = jester_head(c, '#e08a1e', big=1.06, z=2.74, w=0.90, smile=0.38, hood=('cc', 'ca'), lid='skin')
    # half a mask over the eyes
    for s in (1, -1):
        way = [f(0.10 * s, 0.30), f(0.38 * s, 0.62), f(0.78 * s, 0.62), f(1.02 * s, 0.24), f(0.66 * s, -0.04), f(0.30 * s, 0.02), f(0.10 * s, 0.22)]; c.add(sweep([p + n * 0.018 for p, n in way], 0.030, ring=7, samples=4, name='mask'), 'cc', HEAD, anchor=HA)
    # five horns, a glowing coal in the hollow of each
    for k, (x, y, z, col) in enumerate(((1.12, 0.04, 2.98, 'cc'), (-1.12, 0.04, 2.98, 'ca'), (0.72, 0.16, 3.84, 'ca'), (-0.72, 0.16, 3.84, 'cc'), (0.0, 0.62, 3.92, 'cb'))):
        s = 1 if x > 0 else -1 if x < 0 else 0; o = Vector((0.24 * s, 0.10, 3.06)) if abs(x) > 1 else Vector((0.16 * s, 0.14, 3.12)); e = Vector((x, y, z)); m = o.lerp(e, 0.5) + (Vector((0, 0, 0.30)) if abs(x) > 1 else Vector((0.12 * s, 0.02, 0.02))); horned(c, [o, o.lerp(m, 0.55) + Z * 0.05, m, e], 0.23, col, end='coal', R=0.115, stripes='gold')
    ruffle(c, 1.98, 0.34, 12, 0.46, ('cc', 'cb', 'ca'))
    for s, side in ((1, 'L'), (-1, 'R')):   # springs round the arms
        B = arm_weights(s, side); helix(c, (0.72 * s, 0.17, 1.83), X * s, 0.255, 0.56, 4, 0.034, 'steel', B, ring=7, steps=13, name='spring'); Bh, an = arm(s, side); q = Vector((1.82 * s, -0.10, 1.83)); put(c.add(gem(0.150, 'coal', detail=1), 'flame', Bh, anchor=an), q, X); fire(c, q + FRONT * 0.03, 0.10, 0.05, Bh, an) if False else None
    girdle(c, (0, 0.05, 1.02), 0.055, 'gold', 'near:Torso,Hips,Abdomen', n=24, lift=0.04, flat=0.7)


def motleyrex(c):
    colors(c, **{**JEST, 'skin': '#f0b07e', 'ca': '#b8262c', 'cc': '#4a2a7c', 'gold': '#f4bd3c'}, fur='#fff8ea', tail='#2a2030', gem='#2f9f8a', velvet='#6a1626', box='#2f7f96', lining='#f0a92e')
    jester_body(c, 1.24, ('cc', 'ca'), r=0.245, paw=0.285, diamonds=9, glove='teeth'); shrink_head(c, 0.5); neck_spring(c, 1.96, 2.46, 0.32, 3.2, 0.052, 'gold'); f = jester_head(c, '#e0a01e', big=1.20, z=2.86, w=0.98, smile=0.42, hood=('cc', 'ca'), nose=0.130, eye=0.150, lid='skin', tuft=False)
    p, n = f(0.30, -0.33); ball_at(c, p + n * 0.02, 0.048, 'gold', HEAD, (1, 1, 0.5), 'tooth', seg=8, rings=5, d=n)
    for k, (P, col) in enumerate((([(0.34, 0.08, 3.20), (0.78, 0.12, 3.52), (1.26, 0.10, 3.40), (1.42, 0.04, 2.98)], 'cc'), ([(-0.34, 0.08, 3.20), (-0.78, 0.12, 3.52), (-1.26, 0.10, 3.40), (-1.42, 0.04, 2.98)], 'ca'), ([(0.22, 0.22, 3.30), (0.50, 0.32, 3.76), (0.88, 0.36, 4.02), (1.00, 0.34, 4.14)], 'cb'), ([(-0.22, 0.22, 3.30), (-0.50, 0.32, 3.76), (-0.88, 0.36, 4.02), (-1.00, 0.34, 4.14)], 'cb'), ([(0, 0.30, 3.30), (0, 0.44, 3.80), (0, 0.62, 4.16), (0, 0.66, 4.30)], 'cc'))): horned(c, P, 0.29, col, end='bell' if k < 2 else 'fire', R=0.125 if k < 2 else 0.115, stripes='gold')
    # the crown that used to belong to somebody else
    at = Vector((0, 0.02, 3.24)); up = Vector((0, 0.06, 1)).normalized(); turned(c, at, up, [(0.48, -0.06), (0.52, -0.05), (0.53, 0.09), (0.49, 0.09), (0.47, 0.0)], 'gold', HEAD, HA, seg=28, name='crown')
    for k in range(9): a = k / 9 * TAU - math.pi / 2; d = Vector((math.cos(a), math.sin(a), 0)); q = at + d * 0.515 + up * 0.08; c.add(sweep([q, q + up * 0.15 + d * 0.03, q + up * 0.31 + d * 0.05], [0.115, 0.085, 0.010], flat=0.30, up=d, ring=8, samples=3, name='point'), 'gold', HEAD, anchor=HA); ball_at(c, q + up * 0.34 + d * 0.05, 0.046, 'gem' if k % 2 else 'ca', HEAD, name='pearl', anchor=HA, seg=9, rings=6); ball_at(c, at + d * 0.53 + up * 0.02, 0.044, 'ca' if k % 2 else 'gem', HEAD, (1, 1, 0.7), 'gem', anchor=HA, seg=8, rings=6, d=d)
    f2 = cape(c, 1.98, 0.84, 1.42, 0.66, 'velvet', 'lining', 0.62, 'fur', 0.105, folds=5); [ermine_spot(c, (lambda p, n: p + n * 0.09)(*f2(math.pi + lerp(-1.3, 1.3, k / 8), 1.0)), f2(math.pi + lerp(-1.3, 1.3, k / 8), 1.0)[1], 0.12, BACKB, AN) for k in range(9)]
    ruffle(c, 2.02, 0.40, 12, 0.56, ('cb', 'ca', 'cc'), w=0.19, bells=0.060); ruffle(c, 1.92, 0.42, 12, 0.32, ('cc', 'cb', 'ca'), bells=0, dz=-0.16, w=0.18)
    for s, side in ((1, 'L'), (-1, 'R')):   # an open box on each shoulder, and something jumps out of it
        B, an = shoulder(s, side); o = Vector((0.80 * s, 0.17, 2.02)); W = 0.20
        for k in range(4): a = k * math.pi / 2; d = Vector((math.sin(a), -math.cos(a), 0)); e = Vector((math.cos(a), math.sin(a), 0)); c.add(sweep([o + d * W + Z * 0.0, o + d * W + Z * 0.28], [W * 1.0, W * 1.0], flat=0.16, up=d, ring=4, samples=1, name='panel', sharp=20, twist=0.0), 'box', B, anchor=an) if False else c.add(lay(outline([(-W, 0), (W, 0), (W, 0.30), (-W, 0.30)], 0.05, 'panel'), o + d * W, e, Z, d), 'box' if k % 2 else 'cb', B, anchor=an); c.add(sweep([o + d * W * 1.05 + e * W * 1.05, o + d * W * 1.05 + e * W * 1.05 + Z * 0.32], 0.034, ring=7, samples=1, name='edge'), 'gold', B, anchor=an); c.add(sweep([o + d * W * 1.08 + e * W + Z * 0.30, o + d * W * 1.08 - e * W + Z * 0.30], 0.032, ring=7, samples=1, name='edge'), 'gold', B, anchor=an)
        helix(c, o + Z * 0.12, (0.25 * s, 0, 1), 0.10, 0.44, 3.5, 0.024, 'steel', B, an, ring=6, steps=11, name='spring'); q = o + Vector((0.14 * s, 0, 0.66)); ball_at(c, q, 0.135, 'skin', B, name='mini', anchor=an, seg=12, rings=8); ball_at(c, q + FRONT * 0.135, 0.035, 'nose', B, name='nose', anchor=an, seg=8, rings=5)
        for g in (1, -1): ball_at(c, q + Vector((0.050 * g, -0.115, 0.045)), 0.020, 'dark', B, name='dot', anchor=an, seg=7, rings=5); c.add(sweep([q + Vector((0.03 * g, 0, 0.08)), q + Vector((0.13 * g, 0, 0.22)), q + Vector((0.23 * g, 0, 0.12))], [0.10, 0.060, 0.015], ring=8, samples=4, name='horn'), 'ca' if g > 0 else 'cc', B, anchor=an); ball_at(c, q + Vector((0.24 * g, 0, 0.10)), 0.032, 'gold', B, name='bell', anchor=an, seg=8, rings=5)
    girdle(c, (0, 0.05, 1.02), 0.068, 'gold', 'near:Torso,Hips,Abdomen', n=24, lift=0.045, flat=0.7)
    # the sceptre: a flame in a golden cage
    B, an = arm(-1, 'R'); o = Vector((-1.78, -0.14, 1.83)); d = Vector((1, -0.24, 0)).normalized(); c.add(sweep([o - d * 0.55, o + d * 1.10], 0.050, ring=10, samples=1, name='staff'), 'gold', B, anchor=an); helix(c, o - d * 0.45, d, 0.062, 1.35, 5, 0.018, 'ca', B, an, ring=5, steps=10, name='ribbon'); q = o + d * 1.32; ball_at(c, q, 0.155, 'flame', B, name='flame', anchor=an, seg=13, rings=9); ball_at(c, q + FRONT * 0.05, 0.12, 'flame2', B, name='flame', anchor=an, seg=11, rings=8)
    for k in range(5): a = k / 5 * TAU; e = d.cross(Z).normalized() * math.cos(a) + Z * math.sin(a); c.add(sweep([o + d * 1.10, q + e * 0.20, o + d * 1.56], 0.026, ring=6, samples=4, name='cage'), 'gold', B, anchor=an)
    ball_at(c, o + d * 1.60, 0.06, 'gold', B, name='knob', anchor=an, seg=10, rings=7)


# ================================================================================================ penguins who can do magic
PENG = dict(coat='#2b3a5c', coat2='#1f2a45', white='#fbf7ee', bill='#f2a33a', bill2='#d97f2a', foot='#ee9a34', cheek='#f3a08c', dark='#1d1c28', hat='#23222e', band='#c23a4a', bow='#c23a4a', gold='#ecb640', water='#5fb8e0', water2='#c4ecf8', star='#ffe08a')


def disc(c, f, a0, e0, w, h, color, bind, anchor=None, lift=0.014, n=26, m=5):
    """A round field of colour that lies on the surface f."""
    VV, FF = [f(a0, e0)[0] + f(a0, e0)[1] * lift], []
    for j in range(1, m + 1):
        for k in range(n): a = k / n * TAU; q = j / m; p, nn = f(a0 + math.cos(a) * w * q, e0 + math.sin(a) * h * q); VV.append(p + nn * (lift if j < m else -0.004))
    for k in range(n):
        g = (k + 1) % n; FF.append((0, 1 + k, 1 + g))
        for j in range(m - 1): b = 1 + j * n; FF.append((b + k, b + n + k, b + n + g, b + g))
    if (VV[1 + n // 4] - VV[0]).cross(VV[1] - VV[0]).dot(f(a0, e0)[1]) > 0: FF = [tuple(reversed(q)) for q in FF] if False else FF
    c.add(mesh_obj('field', VV, FF), color, bind, anchor=anchor)


def pen_head(c, iris='#2f6f98', big=1.0, brow=None, bill=0.40, eye=0.140, lid=None, tuft=None, cheeks=True, hook=0.0):
    b = big; ce = Vector((0, 0.04, 2.46)); rad = (0.52 * b, 0.51 * b, 0.48 * b); ball_at(c, ce, 1.0, 'coat', HEAD, rad, 'skull', seg=24, rings=15); f = ell(ce, rad)
    for s in (1, -1): ball_at(c, ce + Vector((0.185 * s * b, -0.150 * b, -0.045 * b)), 0.375 * b, 'white', HEAD, (0.98, 1.0, 1.04), 'face', seg=20, rings=13)
    ball_at(c, ce + Vector((0, -0.12 * b, -0.23 * b)), 0.36 * b, 'white', HEAD, (1.10, 0.98, 0.72), 'face', seg=18, rings=11); y = -0.46 * b; z = 2.40
    c.add(sweep([(0, y + 0.10, z + 0.015), (0, y - bill * 0.45 * b, z + 0.02), (0, y - bill * b, z - 0.05 - hook)], [0.165 * b, 0.105 * b, 0.018], flat=0.78, up=Z, ring=14, samples=5, name='bill'), 'bill', HEAD); c.add(sweep([(0, y + 0.10, z - 0.075), (0, y - bill * 0.40 * b, z - 0.075), (0, y - bill * 0.76 * b, z - 0.080)], [0.125 * b, 0.075 * b, 0.012], flat=0.55, up=Z, ring=12, samples=4, name='bill'), 'bill2', HEAD)
    for s in (1, -1):
        if cheeks: ball_at(c, ce + Vector((0.40 * s * b, -0.33 * b, -0.13 * b)), 0.090 * b, 'cheek', HEAD, (1.1, 0.85, 0.35), 'cheek', d=(0.72 * s, -0.68, -0.1))
        if brow: c.add(sweep([(0.09 * s * b, -0.53 * b, 2.71), (0.24 * s * b, -0.49 * b, 2.785), (0.42 * s * b, -0.32 * b, 2.74)], [0.028, 0.056, 0.013], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
    if tuft:
        for k in range(3): curl(c, [(0.04 * (k - 1), 0.02, 2.90), (0.08 * (k - 1), 0.02, 3.06), (0.14 * (k - 1), 0.12, 3.14)], 0.05, tuft, HEAD, HA)
    new_eyes(c, (0.205 * b, -0.470 * b, 2.575), eye, 0.30, iris, big=0.90, lid=lid)
    return f


def pen_body(c, big=1.0, r=0.195, flip=1.0, wide=1.0, hand='coat2'):
    frog_base(c, 'coat', 'white', wide=wide * 0.96); c.belly = (0.48 * big, 0.38 * big, 0.60); c.scale((1.12 * big, 1.12 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); ball_at(c, (0, -0.055, 1.42), 0.50 * big, 'white', TORSO, (0.98, 0.90, 1.16), 'belly', anchor=(0, -0.1, 1.45), seg=22, rings=14); c.chest = ((0, -0.055, 1.42), (0.49 * big, 0.45 * big, 0.58 * big)); limbs(c, color='coat', r=r, paw=0.18, foot='foot')
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); c.add(sweep([(1.24 * s, 0.17, 1.83), (1.50 * s, 0.16, 1.83), (1.78 * s, 0.14, 1.81), (2.00 * s, 0.11, 1.76)], [0.19 * flip, 0.255 * flip, 0.235 * flip, 0.07], flat=0.38, up=FRONT, ring=14, samples=5, name='flipper'), hand, B, anchor=an); F = 'near:Foot.' + side
        for k in range(3): a = (k - 1) * 0.50; d = Vector((math.sin(a) + 0.16 * s, -math.cos(a), 0)).normalized(); c.add(sweep([(0.35 * s, 0.0, 0.10), Vector((0.35 * s, -0.02, 0.085)) + d * 0.24, Vector((0.35 * s, -0.02, 0.05)) + d * 0.44], [0.125, 0.120, 0.045], flat=0.46, up=Z, ring=10, samples=4, name='toe'), 'foot', F)
        ball_at(c, (0.35 * s, -0.17, 0.065), 0.21, 'foot', F, (1.05, 1.05, 0.28), 'web', seg=14, rings=6)
    for k in range(3): c.add(sweep([((k - 1) * 0.10, 0.40, 0.92), ((k - 1) * 0.15, 0.62, 0.80), ((k - 1) * 0.18, 0.80, 0.70)], [0.10, 0.10, 0.012], flat=0.5, up=Z, ring=9, samples=4, name='tail'), 'coat2', HIPS, anchor=HIP)


def bow_tie(c, at, n, S, color, bind, anchor=None, knot='gold', dots=None):
    at = Vector(at); nn, u, v = frame(n)
    for s in (1, -1):
        c.add(sweep([at + u * s * S * 0.10, at + u * s * S * 0.55 + nn * S * 0.05, at + u * s * S * 1.02], [S * 0.16, S * 0.36, S * 0.50], flat=0.30, up=nn, ring=10, samples=4, name='bow'), color, bind, anchor=anchor)
        if dots:
            for q, w in ((0.50, 0.12), (0.72, -0.18), (0.84, 0.20)): ball_at(c, at + u * s * S * q + v * S * w + nn * S * 0.15, S * 0.055, dots, bind, (1, 1, 0.4), 'dot', anchor=anchor, seg=7, rings=4, d=nn)
    ball_at(c, at + nn * S * 0.07, S * 0.20, knot, bind, (1, 1.1, 0.8), 'knot', anchor=anchor, seg=11, rings=7, d=nn)


def top_hat(c, at, R, H, up=(0.06, 0.04, 1), color='hat', band='band', bind=HEAD, anchor=HA, brim=1.62, flare=1.10, gem=None, open_=None, bz=0.0):
    """A top hat with a curled brim and a silk band."""
    at, N = Vector(at), Vector(up).normalized(); prof = [(R * 0.96, -0.02), (R * brim * 0.97, 0.035), (R * brim, 0.075), (R * brim * 0.95, 0.085), (R * 1.02, 0.050), (R * 0.97, H * 0.45), (R * flare, H * 0.97)] + ([(R * flare * 0.97, H), (0.01, H)] if not open_ else [(R * flare * 1.0, H), (R * flare * 0.88, H), (R * 0.84, H * 0.80), (0.01, H * 0.80)])
    turned(c, at, N, prof, color, bind, anchor, seg=30, name='hat', sharp=50); n, u, v = frame(N, up=Y); put(c.add(torus(R * brim * 0.985, 0.030, 'brim', seg=30, ring=6), color, bind, anchor=anchor), at + N * 0.075, N)
    turned(c, at + N * 0.055, N, [(R * 1.035, 0), (R * 1.02, H * 0.26), (R * 0.9, H * 0.26)], band, bind, anchor, seg=30, name='band', sharp=60)
    if gem: p = at + N * (0.055 + H * 0.13) - v * R * 1.04; ball_at(c, p, R * 0.17, 'gold', bind, (1, 1, 0.5), 'setting', anchor=anchor, seg=14, rings=8, d=-v); ball_at(c, p - v * R * 0.05, R * 0.115, gem, bind, (1, 1, 0.6), 'gem', anchor=anchor, seg=12, rings=7, d=-v)
    return at + N * H, N


def star5(c, at, n, R, color, bind, anchor=None, thick=0.03, up=Z):
    nn, u, v = frame(n, up=up); c.add(lay(outline([(math.sin(i * math.pi / 5) * R * (1 if i % 2 == 0 else 0.45), math.cos(i * math.pi / 5) * R * (1 if i % 2 == 0 else 0.45)) for i in range(10)], thick, 'star'), Vector(at), u, v, nn), color, bind, anchor=anchor)


def wand(c, s, side, L=0.95, r=0.030, tip='white', orb_=None):
    B, an = arm(s, side); o = Vector((1.78 * s, -0.06, 1.82)); d = Vector((0.16 * s, -1, 0.16)).normalized(); a, b = o - d * 0.22, o + d * L; c.add(sweep([a, b], [r, r * 0.85], ring=9, samples=1, name='wand'), 'hat', B, anchor=an); c.add(sweep([b - d * 0.17, b + d * 0.02], r * 1.08, ring=9, samples=1, name='tip'), tip, B, anchor=an); c.add(sweep([a - d * 0.02, a + d * 0.10], r * 1.12, ring=9, samples=1, name='tip'), tip, B, anchor=an)
    if orb_: c.add(sweep([b + Z * 0.13, b + Z * 0.04 + d * 0.03, b - Z * 0.055 + d * 0.03], [0.004, 0.055, 0.075], ring=10, samples=4, name='drop'), orb_, B, anchor=an); ball_at(c, b - Z * 0.055 + d * 0.03, 0.075, orb_, B, name='drop', anchor=an, seg=10, rings=7)
    return b, d, B, an


def tuxlet(c):
    colors(c, **PENG)
    chicken_ball(c, 'coat'); f = soft_skin(c)
    for s in (1, -1): disc(c, f, 0.50 * s, 0.02, 0.60, 0.62, 'white', BLOB, lift=0.022 + 0.003 * s)
    disc(c, f, 0, -0.44, 1.02, 0.46, 'white', BLOB, lift=0.030); eyes(c, HEN_EYES[0], HEN_EYES[1], (0.485, -0.460, 0.800), 0.300, 'rigid:Head', iris='#2f6f98', big=0.90)
    new = [(s, Vector((0.485 * s, -0.500, 0.800))) for s in (1, -1)]; [ball_at(c, o, 0.285, 'eyewhite', BLOB, name='eye', seg=16, rings=10) for s, o in new]
    c.add(sweep([(0, -0.70, 0.66), (0, -0.90, 0.67), (0, -1.08, 0.60)], [0.150, 0.100, 0.016], flat=0.78, up=Z, ring=14, samples=5, name='bill'), 'bill', BLOB); c.add(sweep([(0, -0.70, 0.575), (0, -0.88, 0.575), (0, -0.99, 0.57)], [0.115, 0.070, 0.012], flat=0.55, up=Z, ring=12, samples=4, name='bill'), 'bill2', BLOB)
    for s in (1, -1):
        ball_at(c, (0.62 * s, -0.66, 0.50), 0.100, 'cheek', BLOB, (1.1, 0.85, 0.35), 'cheek', d=(0.68 * s, -0.72, -0.1)); c.add(sweep([(0.74 * s, 0.0, 0.78), (0.96 * s, -0.04, 0.60), (1.06 * s, -0.08, 0.34), (1.00 * s, -0.10, 0.16)], [0.10, 0.200, 0.175, 0.04], flat=0.36, up=X * s, ring=13, samples=5, name='flipper'), 'coat2', PF, anchor=(0.7 * s, 0, 0.6))
        for k in range(3): a = (k - 1) * 0.50; d = Vector((math.sin(a) + 0.16 * s, -math.cos(a), 0)).normalized(); c.add(sweep([(0.36 * s, -0.42, 0.09), Vector((0.36 * s, -0.44, 0.075)) + d * 0.22, Vector((0.36 * s, -0.44, 0.045)) + d * 0.38], [0.11, 0.105, 0.04], flat=0.46, up=Z, ring=9, samples=4, name='toe'), 'foot', PB)
    bow_tie(c, (0, -0.86, 0.24), (0, -1, -0.12), 0.255, 'bow', BLOB, None, dots='white'); p, n = f(math.pi, -0.35); c.add(sweep([(0, 0.72, 0.42), (0, 0.98, 0.36), (0, 1.14, 0.22)], [0.17, 0.13, 0.015], flat=0.5, up=Z, ring=10, samples=4, name='tail'), 'coat2', PB)
    for k in range(3): curl(c, [(0.04 * (k - 1), 0.0, 1.54), (0.11 * (k - 1), 0.0, 1.76), (0.20 * (k - 1), 0.12, 1.86)], 0.07, 'coat2', TOP, (0, 0, 1.4))


def wandwaddle(c):
    colors(c, **PENG); pen_body(c, 0.98); pen_head(c, tuft=None); at, N = top_hat(c, (0.20, 0.02, 2.88), 0.225, 0.36, (0.30, 0.02, 1)); bow_tie(c, (0, -0.545, 1.93), (0, -1, 0.05), 0.235, 'bow', NECK, NK, dots='white'); wand(c, -1, 'R', 0.80, orb_='water')
    t = trunk(c); [ball_at(c, (lambda p, n: p + n * 0.012)(*t(0, 1.60 - 0.22 * k)), 0.042, 'hat', TORSO, (1, 1, 0.6), 'stud', anchor=CHEST, seg=9, rings=6, d=FRONT) for k in range(3)]
    loop(c, ring_pts(1.99, 0.475, 0.475, 24, 0.03), 0.052, 'white', NECK, NK, ring=8, name='collar')


def lapels(c, col='coat2', q=0.62, z0=1.94, z1=1.10, lift=0.05, w=0.10, hem=None):
    """The turned-back edges of a tail coat."""
    t = trunk(c, lift)
    for s in (1, -1): P = [t(a * s, z)[0] for a, z in ((0.40, z0), (q * 0.72, lerp(z0, z1, 0.30)), (q, lerp(z0, z1, 0.62)), (q * 1.12, z1))]; c.add(sweep(P, [w * 0.9, w * 1.2, w * 0.9, w * 0.45], flat=0.30, up=FRONT, ring=9, samples=5, name='lapel'), col, TORSO, anchor=CHEST)


def cards(c, at, d, n, W, H, spread, bind, anchor=None, cols=('white',), pips=('band', 'hat')):
    """A fan of playing cards."""
    at = Vector(at); nn, u, v = frame(d, up=Z)
    for k in range(n):
        a = (k - (n - 1) / 2) * spread; r, w = u * math.cos(a) - v * math.sin(a), u * math.sin(a) + v * math.cos(a); o = at + w * H * 0.62 + nn * 0.012 * k; c.add(lay(outline([(-W, -H / 2 + W * 0.2), (-W * 0.8, -H / 2), (W * 0.8, -H / 2), (W, -H / 2 + W * 0.2), (W, H / 2 - W * 0.2), (W * 0.8, H / 2), (-W * 0.8, H / 2), (-W, H / 2 - W * 0.2)], 0.012, 'card'), o, r, w, nn), cols[k % len(cols)], bind, anchor=anchor)
        c.add(lay(outline([(0, H * 0.17), (W * 0.46, 0), (0, -H * 0.17), (-W * 0.46, 0)], 0.012, 'pip'), o + nn * 0.007, r, w, nn), pips[k % len(pips)], bind, anchor=anchor); c.add(lay(outline([(0, H * 0.17), (W * 0.46, 0), (0, -H * 0.17), (-W * 0.46, 0)], 0.012, 'pip'), o - nn * 0.007, r, w, nn), 'coat', bind, anchor=anchor)


def prestiguin(c):
    colors(c, **PENG, lining='#b8303f', cloak='#26253a'); pen_body(c, 1.08, r=0.205, flip=1.06); pen_head(c, big=1.04, brow='coat2'); top_hat(c, (0.05, 0.05, 2.86), 0.330, 0.62, (0.10, 0.03, 1)); f = cape(c, 1.98, 0.92, 1.38, 0.34, 'cloak', 'lining', 0.30, None, lift=0.05, folds=4)
    for s in (1, -1): c.add(sweep([(0.06 * s, 0.52, 2.10), (0.34 * s, 0.40, 2.16), (0.50 * s, 0.10, 2.12), (0.44 * s, -0.22, 1.96), (0.20 * s, -0.46, 1.86)], [0.13, 0.16, 0.16, 0.12, 0.05], flat=0.28, up=(s, 0, 0.2), ring=10, samples=5, name='collar'), 'lining', NECK, anchor=NK)
    bow_tie(c, (0, -0.575, 1.90), (0, -1, 0.05), 0.250, 'bow', NECK, NK); t = trunk(c)
    for k in range(3): p, n = t(0, 1.56 - 0.20 * k); ball_at(c, p + n * 0.012, 0.045, 'gold', TORSO, (1, 1, 0.6), 'stud', anchor=CHEST, seg=9, rings=6, d=n)
    B, an = arm(1, 'L'); cards(c, (1.80, -0.14, 1.83), (0.10, -1, 0.0), 5, 0.115, 0.36, 0.34, B, an) if False else cards(c, (1.86, -0.10, 1.80), (0, -1, 0), 5, 0.120, 0.38, 0.36, B, an); wand(c, -1, 'R', 0.92, orb_='water')


def illusquin(c):
    colors(c, **{**PENG, 'coat': '#27406a', 'coat2': '#1b2c4c'}, lining='#4fa8cf', cloak='#1f2747', ice='#a9def2', ice2='#e2f7fd', steel='#d3dbe4', wood='#9a5a34')
    pen_body(c, 1.14, r=0.215, flip=1.12); pen_head(c, '#3f8fc0', big=1.08, brow='coat2', bill=0.44, hook=0.02); at, N = top_hat(c, (0.04, 0.05, 2.88), 0.345, 0.74, (0.07, 0.03, 1), band='lining', gem='ice'); cape(c, 1.98, 0.86, 1.42, 0.46, 'cloak', 'lining', 0.42, 'ice2', 0.045, folds=5)
    for s in (1, -1): c.add(sweep([(0.06 * s, 0.56, 2.16), (0.38 * s, 0.44, 2.24), (0.58 * s, 0.10, 2.20), (0.50 * s, -0.24, 2.00), (0.22 * s, -0.50, 1.86)], [0.15, 0.19, 0.19, 0.14, 0.05], flat=0.26, up=(s, 0, 0.2), ring=10, samples=5, name='collar'), 'lining', NECK, anchor=NK)
    bow_tie(c, (0, -0.60, 1.90), (0, -1, 0.05), 0.260, 'lining', NECK, NK); t = trunk(c)
    # sawn in half, and put together again with ice
    for k in range(16):
        a = k / 16 * TAU; p, n = t(a, 1.20); d = Vector((n.x, n.y, 0)).normalized()
        for g in (1, -1): put(c.add(crystal(0.20 + 0.10 * rnd(k, g), 0.070, 5, 0.45, 0.8, name='ice'), 'ice' if (k + g) % 3 else 'ice2', 'near:Torso,Hips,Abdomen', anchor=(p.x * 0.8, p.y * 0.8, 1.2)), p - d * 0.02 + Z * 0.02 * g, (d * 0.75 + Z * 0.8 * g).normalized(), roll=k)
    loop(c, [t(k / 26 * TAU, 1.19)[0] + Vector((math.sin(k / 26 * TAU), -math.cos(k / 26 * TAU), 0)) * 0.0 for k in range(26)], 0.125, 'ice2', 'near:Torso,Hips,Abdomen', (0, 0.1, 1.2), ring=9, flat=0.45, name='ice')
    for z in (1.32, 1.06): loop(c, [t(k / 26 * TAU, z)[0] + Vector((math.sin(k / 26 * TAU), -math.cos(k / 26 * TAU), 0)) * 0.05 for k in range(26)], 0.045, 'gold', 'near:Torso,Hips,Abdomen', (0, 0.1, 1.2), ring=7, name='hoop')
    # the saw it was done with
    B, an = arm(-1, 'R'); o = Vector((-1.80, -0.12, 1.82)); d = Vector((-0.06, -1, 0.06)).normalized(); n, u, v = frame(d, up=Z); c.add(lay(outline([(-0.05, 0.10), (0.05, 0.10)] and [(0.0, -0.13)] + [(0.14 + 0.10 * i + (0.05 if j else 0), -0.13 - (0.055 if j else 0)) for i in range(11) for j in (0, 1)] + [(1.24, -0.13), (1.24, -0.03), (0.0, 0.13)], 0.022, 'saw'), o + d * 0.10, d, Z, X), 'steel', B, anchor=an); put(c.add(torus(0.115, 0.036, 'grip', seg=16, ring=7, scale=(1, 0.85, 1)), 'wood', B, anchor=an), o + d * 0.02, X)
    B, an = arm(1, 'L'); q = Vector((1.86, -0.16, 1.82))
    for k in range(5): a = (k - 2) * 0.42; put(c.add(crystal(0.36 - 0.05 * abs(k - 2), 0.075, 6, 0.45, 0.7, name='ice'), 'ice' if k % 2 else 'ice2', B, anchor=an), q, Vector((0.55, -math.cos(a), math.sin(a))), roll=k)


def mirabilord(c):
    colors(c, **{**PENG, 'coat': '#22315a', 'coat2': '#172242', 'hat': '#1c1f38', 'band': '#ecb640'}, lining='#7a4fb0', cloak='#1f2c66', steel='#dbe6f0', gem='#59c2ea', foam='#f2fcff', leaf='#4f9a55', lily='#f7b8c8', fish='#f08a3c', fish2='#fbb45a')
    pen_body(c, 1.24, r=0.235, flip=1.22); f = pen_head(c, '#7a5ac0', big=1.16, brow='coat2', bill=0.48, hook=0.03, eye=0.148); at, N = top_hat(c, (0, 0.04, 2.92), 0.400, 0.92, (0.03, 0.02, 1), gem='gem', open_=True, flare=1.18, brim=1.66)
    # the hat is full: a whole lake, as far as anybody remembers
    n, u, v = frame(N, up=Y); R = 0.400 * 1.18; ball_at(c, at - N * 0.03, R * 0.94, 'water', HEAD, (1, 1, 0.34), 'water', anchor=HA, seg=22, rings=10, d=N)
    for k, (a, L, w) in enumerate(((-0.95, 0.50, 0.21), (0.75, 0.66, 0.17), (2.7, 0.44, 0.22))):   # where it runs over
        e = u * math.cos(a) + v * math.sin(a); g = N.cross(e).normalized(); c.add(sweep([at + e * R * 0.62 + N * 0.10, at + e * R * 0.98 + N * 0.055, at + e * R * 1.10 - N * L * 0.40, at + e * R * 1.06 - N * L], [w * 0.9, w, w * 0.86, w * 0.52], flat=0.26, up=e + N * 0.35, ring=12, samples=6, name='water'), 'water', HEAD, anchor=HA)
        for x in (-0.5, 0.1, 0.6): c.add(sweep([at + e * R * 0.80 + N * 0.125 + g * w * x, at + e * R * 1.05 + N * 0.045 + g * w * x, at + e * R * 1.18 - N * L * (0.42 + 0.2 * x) + g * w * x * 0.8], [0.010, 0.022, 0.004], ring=6, samples=5, name='foam'), 'foam', HEAD, anchor=HA)
        for x in (-0.6, 0, 0.6): ball_at(c, at + e * R * 1.07 - N * (L + 0.03 + 0.05 * abs(x)) + g * w * x * 0.62, 0.050, 'foam', HEAD, name='foam', anchor=HA, seg=9, rings=6)
    for x, y in ((0.15, 0.10), (-0.19, 0.16)): put(c.add(torus(0.10, 0.010, 'ring', seg=20, ring=5), 'foam', HEAD, anchor=HA), at + N * 0.125 + u * x + v * y, N)
    # a water lily, and somebody who lived in the lake
    o = at + u * 0.20 - v * 0.17 + N * 0.125; ball_at(c, o, 0.140, 'leaf', HEAD, (1, 1, 0.14), 'pad', anchor=HA, seg=14, rings=6, d=N)
    for k in range(9): a = k / 9 * TAU; d = u * math.cos(a) + v * math.sin(a); c.add(sweep([o + N * 0.02, o + d * 0.055 + N * (0.07 + 0.03 * (k % 2)), o + d * (0.085 if k % 2 else 0.055) + N * 0.14], [0.018, 0.032, 0.004], flat=0.4, up=d, ring=7, samples=3, name='petal'), 'lily', HEAD, anchor=HA)
    o = at - u * 0.12 + v * 0.06; c.add(sweep([o, o + N * 0.20 - v * 0.02, o + N * 0.36 - v * 0.06], [0.125, 0.085, 0.045], flat=0.72, up=u, ring=11, samples=4, name='fish'), 'fish', HEAD, anchor=HA)
    for s in (1, -1): c.add(sweep([o + N * 0.33 - v * 0.05, o + N * 0.46 + u * 0.11 * s - v * 0.09, o + N * 0.56 + u * 0.23 * s - v * 0.10], [0.035, 0.085, 0.010], flat=0.28, up=v, ring=9, samples=4, name='fin'), 'fish2', HEAD, anchor=HA)
    q = cape(c, 1.98, 0.80, 1.50, 0.68, 'cloak', 'lining', 0.66, 'gold', 0.050, folds=6); [star5(c, (lambda p, n: p + n * 0.045)(*q(math.pi + a, z)), q(math.pi + a, z)[1], r, 'star', BACKB, AN, 0.02) for a, z, r in ((0, 0.42, 0.17), (-0.55, 0.62, 0.12), (0.58, 0.66, 0.13), (-0.28, 0.82, 0.09), (0.25, 0.20, 0.08), (0.95, 0.40, 0.10), (-0.98, 0.36, 0.11), (1.15, 0.78, 0.10), (-1.12, 0.76, 0.09), (0.08, 0.92, 0.07))]
    for s in (1, -1):
        c.add(sweep([(0.06 * s, 0.62, 2.22), (0.44 * s, 0.50, 2.36), (0.70 * s, 0.12, 2.34), (0.58 * s, -0.26, 2.06), (0.24 * s, -0.54, 1.88)], [0.18, 0.25, 0.25, 0.17, 0.05], flat=0.22, up=(s, 0, 0.2), ring=11, samples=5, name='collar'), 'lining', NECK, anchor=NK)
        c.add(sweep([(0.05 * s, -0.86, 2.345), (0.24 * s, -0.80, 2.26), (0.46 * s, -0.66, 2.30), (0.56 * s, -0.60, 2.46), (0.46 * s, -0.62, 2.52)], [0.038, 0.062, 0.046, 0.028, 0.008], ring=9, samples=6, name='moustache'), 'coat2', HEAD)
    p = Vector((0.238, -0.655, 2.660)); d = Vector((0.30, -1, 0.03)).normalized(); put(c.add(torus(0.180, 0.026, 'monocle', seg=22, ring=7), 'gold', HEAD), p, d); c.add(sweep([p + X * 0.17 - Z * 0.04, (0.62, -0.44, 2.36), (0.50, -0.50, 2.02)], 0.012, ring=5, samples=5, name='chain'), 'gold', HEAD)
    bow_tie(c, (0, -0.645, 1.90), (0, -1, 0.05), 0.285, 'white', NECK, NK, knot='gem'); t = trunk(c)
    for k in range(3): p, n = t(0, 1.58 - 0.20 * k); ball_at(c, p + n * 0.014, 0.052, 'gold', TORSO, (1, 1, 0.6), 'stud', anchor=CHEST, seg=9, rings=6, d=n)
    loop(c, [t(k / 28 * TAU, 1.02)[0] + Vector((math.sin(k / 28 * TAU), -math.cos(k / 28 * TAU), 0)) * 0.03 for k in range(28)], 0.085, 'lining', 'near:Torso,Hips,Abdomen', (0, 0.1, 1.0), ring=8, flat=0.5, name='sash'); star5(c, t(0.55, 1.62)[0] + t(0.55, 1.62)[1] * 0.03, t(0.55, 1.62)[1], 0.115, 'gold', TORSO, CHEST)
    # the staff: a swirl of water held by gold
    B, an = arm(-1, 'R'); o = Vector((-1.84, -0.16, 1.82)); d = Vector((1, -0.24, 0)).normalized(); c.add(sweep([o - d * 0.62, o + d * 1.10], 0.045, ring=10, samples=1, name='staff'), 'hat', B, anchor=an)
    for q2 in (-0.60, 0.30, 1.05): put(c.add(torus(0.052, 0.026, 'ring', seg=14, ring=6), 'gold', B, anchor=an), o + d * q2, d)
    e = o + d * 1.36; ball_at(c, e, 0.165, 'water', B, name='orb', anchor=an, seg=15, rings=10); helix(c, e - d * 0.22, d, 0.215, 0.46, 1.6, 0.034, 'water', B, an, ring=7, steps=12, name='swirl', shrink=0.4); helix(c, e - d * 0.22, d, 0.205, 0.46, 1.6, 0.030, 'foam', B, an, ring=7, steps=12, start=math.pi, name='swirl', shrink=0.4)
    for k in range(3): a = k / 3 * TAU; g = d.cross(Z).normalized() * math.cos(a) + Z * math.sin(a); c.add(sweep([o + d * 1.08, e - d * 0.14 + g * 0.15, e + g * 0.185], [0.034, 0.028, 0.008], ring=7, samples=4, name='claw'), 'gold', B, anchor=an)


DESIGNS = {
    'stitchpup': (HN, 'blob', stitchpup), 'patchund': (F, 'big', patchund), 'quilthound': (F, 'big', quilthound), 'mastitch': (F, 'big', mastitch), 'threadbaron': (F, 'big', threadbaron),
    'whinnikin': (HN, 'blob', whinnikin), 'rockolt': (F, 'big', rockolt), 'gallopole': (F, 'big', gallopole), 'carousteed': (F, 'big', carousteed), 'merrygrand': (F, 'big', merrygrand),
    'boinglet': (HN, 'blob', boinglet), 'springjack': (F, 'big', springjack), 'jinglester': (F, 'big', jinglester), 'harlecoil': (F, 'big', harlecoil), 'motleyrex': (F, 'big', motleyrex),
    'tuxlet': (HN, 'blob', tuxlet), 'wandwaddle': (F, 'big', wandwaddle), 'prestiguin': (F, 'big', prestiguin), 'illusquin': (F, 'big', illusquin), 'mirabilord': (F, 'big', mirabilord),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
