"""The four families of the Winding Vale (dex 172-191). Same tools and usage as designs.py:
python clockwork.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from designs import colors, X, Y, Z, FRONT, BACK, UP, DOWN
from desert import hide
from isles import eyes, chicken_ball, mouth, HEN_EYES, TORSO, HIPS, HEAD, BACKB, bird_body, bird_eyes, wing, tail_fan, bill, quill
from jungle import ball_at, new_eyes, stub, frog_base, elephant, block, arm_weights, AN, BLOB

TAU = math.tau


# ------------------------------------------------------------------------------------------------ parts of machines
def frame(n, up=Z):
    """Right and up on a face that looks along n."""
    n = Vector(n).normalized(); u = Vector(up); v = (u - n * u.dot(n))
    v = v.normalized() if v.length > 1e-3 else n.orthogonal().normalized()
    return n, v.cross(n).normalized(), v


def gear_mesh(R, r, teeth, deep, thick, name='gear'):
    """A cogwheel lying in the xy plane, with a round hole."""
    out, m = [], teeth * 4
    for k in range(teeth):
        for f, q in ((0.08, R - deep), (0.27, R), (0.63, R), (0.82, R - deep)):
            a = (k + f) / teeth * TAU; out.append((math.cos(a), math.sin(a), q))
    v = [(x * q, y * q, z) for z in (-thick / 2, thick / 2) for x, y, q in out] + [(x * r, y * r, z) for z in (-thick / 2, thick / 2) for x, y, q in out]
    f = []
    for i in range(m):
        j = (i + 1) % m
        f += [(i, j, m + j, m + i), (m + i, m + j, 3 * m + j, 3 * m + i), (2 * m + j, 2 * m + i, 3 * m + i, 3 * m + j), (j, i, 2 * m + i, 2 * m + j)]
    return mesh_obj(name, v, f, smooth_shade=False)


def wheel(c, at, n, R, color, hub, bind, anchor=None, teeth=12, thick=0.08, deep=None, hole=0.62, spokes=5, roll=0.0):
    """A cogwheel with spokes and a hub, facing along n."""
    at = Vector(at); n, u, v = frame(n)
    put(c.add(gear_mesh(R, R * hole, teeth, deep or R * 0.17, thick), color, bind, anchor=anchor), at, n, roll=roll)
    for k in range(spokes):
        a = k / spokes * TAU + 0.3; d = u * math.cos(a) + v * math.sin(a)
        c.add(sweep([at, at + d * R * (hole + 0.04)], [R * 0.13, R * 0.085], flat=min(1.0, thick / (R * 0.2)), up=n, ring=6, samples=2, name='spoke'), color, bind, anchor=anchor)
    ball_at(c, at, R * 0.22, hub, bind, (1, 1, max(0.5, thick / (R * 0.44) * 1.25)), 'hub', anchor=anchor, seg=10, rings=6, d=n)


def turned(c, at, axis, prof, color, bind, anchor=None, seg=20, name='turned', sharp=32):
    """Turned on a lathe: prof = [(radius, height), ...] along the axis; closed at both ends."""
    v, f, n = [], [], len(prof)
    for q, h in prof:
        for k in range(seg): a = k / seg * TAU; v.append((math.cos(a) * q, math.sin(a) * q, h))
    for i in range(n - 1):
        for k in range(seg): f.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    f.append(tuple(reversed(range(seg)))); f.append(tuple(range((n - 1) * seg, n * seg)))
    return put(c.add(mesh_obj(name, v, f, sharp=sharp), color, bind, anchor=anchor), at, axis)


def nut(c, at, n, r, h, color, bind, anchor=None, roll=0.3):
    return put(c.add(mesh_obj('nut', *hexagon(r, h), smooth_shade=False), color, bind, anchor=anchor), at, n, roll=roll)


def hexagon(r, h):
    v = [(math.cos(k / 6 * TAU) * q, math.sin(k / 6 * TAU) * q, z) for q, z in ((r, 0), (r, h * 0.8), (r * 0.8, h)) for k in range(6)]
    f = [(i * 6 + k, i * 6 + (k + 1) % 6, (i + 1) * 6 + (k + 1) % 6, (i + 1) * 6 + k) for i in range(2) for k in range(6)]
    return v, f + [tuple(range(12, 18))]


def loop(c, pts, r, color, bind, anchor=None, ring=6, name='band', flat=1.0, up=None):
    """A closed tube through the points."""
    pts = [Vector(p) for p in pts]; m = len(pts); v, f = [], []
    for i, p in enumerate(pts):
        d = (pts[(i + 1) % m] - pts[i - 1]).normalized(); n = Vector(up) if up else (p - sum(pts, Vector()) / m)
        n = (n - d * n.dot(d)).normalized(); b = d.cross(n)
        for k in range(ring): a = k / ring * TAU; v.append(p + n * math.cos(a) * r * flat + b * math.sin(a) * r)
    for i in range(m):
        for k in range(ring): j = (i + 1) % m; f.append((i * ring + k, i * ring + (k + 1) % ring, j * ring + (k + 1) % ring, j * ring + k))
    return c.add(mesh_obj(name, v, f), color, bind, anchor=anchor)


def girdle(c, centre, r, color, bind, normal=Z, n=22, flat=0.5, rivets=None, size=0.0, lift=0.0, every=2, only=None, limit=None):
    """A band that lies on the body all the way round, in the plane through `centre`; optional rivets on it."""
    N, u, v = frame(normal, up=Y if abs(Vector(normal).normalized().z) > 0.9 else Z); pts = []
    for k in range(n):
        a = k / n * TAU; d = u * math.cos(a) + v * math.sin(a); p, nn = c.surface(centre, d, only=only); p = p + d * lift; pts.append(Vector((max(-limit, min(limit, p.x)), p.y, p.z)) if limit else p)
    for _ in range(2): pts = [(pts[i - 1] + pts[i] * 2 + pts[(i + 1) % n]) / 4 for i in range(n)]
    loop(c, pts, r, color, bind, flat=flat, name='band')
    if rivets:
        ce = sum(pts, Vector()) / n
        for i in range(0, n, every): d = (pts[i] - ce).normalized(); ball_at(c, pts[i] + d * r * flat, size or r * 0.45, rivets, bind, (1, 1, 0.7), 'rivet', seg=6, rings=4, d=d)
    return pts


def key(c, at, d, size, color, bind, anchor=None, collar=None, loops=2, thick=0.095):
    """A wind-up key: a shaft and the wings to turn it by, standing upright when seen from behind."""
    at, d = Vector(at), Vector(d).normalized(); N, u, v = frame(d); face = v if loops == 2 else None
    turned(c, at, d, [(size * 0.17, 0), (size * 0.17, size * 0.10), (size * 0.09, size * 0.13), (size * 0.09, size * 0.62), (size * 0.15, size * 0.66), (size * 0.15, size * 0.84), (size * 0.05, size * 0.90)], collar or color, bind, anchor, seg=12, name='shaft')
    for k in range(loops):
        a = k / loops * TAU + (0 if loops == 2 else TAU / 4); w = u * math.cos(a) + v * math.sin(a)
        o = at + d * size * 0.92 + w * size * 0.48; f = d.cross(w).normalized()
        loop(c, [o + (w * math.cos(q) * 1.12 + d * math.sin(q) * 0.92) * size * 0.35 for q in (i / 16 * TAU for i in range(16))], size * thick, color, bind, anchor, ring=7, name='key')


def bolt(length, width, thick):
    """A hand of a clock in the shape of lightning, along +z, thickness along y."""
    w, L = width, length
    return outline([(-w * 0.30, -L * 0.16), (w * 0.34, -L * 0.10), (w * 0.20, L * 0.34), (w * 0.72, L * 0.36), (-w * 0.05, L), (-w * 0.02, L * 0.55), (-w * 0.66, L * 0.52)], thick, 'hand')


def lay(ob, at, right, up, normal):
    """Puts a flat shape from the xz plane onto a face: x = right, z = up, -y looks along the normal."""
    m = Matrix((right, -Vector(normal), up)).transposed().to_4x4(); m.translation = Vector(at); ob.matrix_world = m
    return ob


def dial(c, at, n, r, bind, anchor=None, rim='brass', face='cream', ink='ink', hands='spark', h=0.12, m=0.36, ticks=12, seg=24, thick=0.10, bold=1.0, crystal_rim=False):
    """A clock face: rim, plate, strokes and two hands of lightning."""
    at = Vector(at); n, u, v = frame(n)
    turned(c, at - n * r * thick, n, [(r * 0.96, 0), (r * 1.10, r * thick * 0.5), (r * 1.10, r * thick * 1.7), (r * 0.98, r * thick * 2.2), (r * 0.92, r * thick * 1.4)], rim, bind, anchor, seg=seg, name='rim')
    top = at + n * r * thick * 0.75
    put(c.add(orb(r * 0.95, 'plate', seg=seg, rings=6, scale=(1, 1, 0.06)), face, bind, anchor=anchor), top, n)
    top = top + n * r * 0.057
    for k in range(ticks):
        a = k / ticks * TAU; d = v * math.cos(a) + u * math.sin(a); big = k * 4 % ticks == 0
        c.add(sweep([top + d * r * (0.62 if big else 0.70) - n * r * 0.02, top + d * r * 0.84 - n * r * 0.035], r * (0.055 if big else 0.032) * bold, flat=0.6, up=n, ring=5, samples=1, name='tick'), ink, bind, anchor=anchor)
    for ang, L, w, lift in ((h * TAU, 0.52, 0.30, 0.02), (m * TAU, 0.78, 0.24, 0.05)):
        d = v * math.cos(ang) + u * math.sin(ang); q = (u * math.cos(ang) - v * math.sin(ang))
        lay(c.add(bolt(r * L, r * w, r * 0.05), hands, bind, anchor=anchor), top + n * r * lift, q, d, n)
    ball_at(c, top + n * r * 0.06, r * 0.10, rim, bind, (1, 1, 0.6), 'pin', anchor=anchor, seg=8, rings=5, d=n)
    return top


def helix(c, at, axis, R, H, turns, r, color, bind, anchor=None, ring=6, steps=11, taper=1.0, start=0.0, name='coil', shrink=None):
    """Wire wound round an axis: radius R (at the foot) to R * taper, height H."""
    at = Vector(at); n, u, v = frame(axis, up=Y); m = int(turns * steps); pts = []
    for i in range(m + 1):
        t = i / m; a = start + t * turns * TAU; q = lerp(R, R * taper, t); pts.append(at + n * H * t + (u * math.cos(a) + v * math.sin(a)) * q)
    c.add(sweep(pts, (lambda t: r * lerp(1, shrink, t)) if shrink else r, ring=ring, samples=1, name=name), color, bind, anchor=anchor)
    return pts


def coil_shell(c, at, axis, R, H, turns, bind, anchor=None, fat=None, copper='copper', copper2='copper2', core='core', tip=None, tip_color='spark', ring=9, wires=True):
    """A snail's shell that is a coil: one thick turn on the other up to the point, wound with bands of wire."""
    at = Vector(at); n, u, v = frame(axis, up=Y); fat = fat or H / turns * 0.62; steps = 14; m = int(turns * steps); pts = []; rad = []
    for i in range(m + 1):
        t = i / m; a = t * turns * TAU; q = R * (1 - t) ** 0.82 * 0.82 + R * 0.05; pts.append(at + n * H * t ** 0.86 + (u * math.cos(a) + v * math.sin(a)) * q); rad.append(lerp(fat, fat * 0.42, t))
    turned(c, at - n * fat * 0.6, n, [(R * 0.62, 0), (R * 0.88, fat * 0.5), (R * 0.70, H * 0.34), (R * 0.42, H * 0.62), (R * 0.10, H * 0.98)], core, bind, anchor, seg=18, name='core', sharp=60)
    size = lambda t: rad[min(m, int(t * m))]
    c.add(sweep(pts, lambda t: size(t) * smooth(min(1, t * 9) + 0.35), ring=ring, samples=1, name='shell'), copper, bind, anchor=anchor)
    if wires:
        k = 4
        while k < m - 3:
            d = (pts[k + 1] - pts[k - 1]).normalized(); put(c.add(torus(rad[k] * 1.0, rad[k] * 0.13, 'wire', seg=10, ring=4), copper2, bind, anchor=anchor), pts[k], d); k += 3
    if tip: ball_at(c, pts[-1] + n * tip * 0.6, tip, tip_color, bind, name='terminal', anchor=anchor)
    return pts, n


def limbs(c, color='skin', r=0.225, paw=0.27, claws=None, cuff=None, joint=None, foot='skin', nails=3, end=1.80, clawr=0.05):
    """Arms like turned metal legs of a toy: a smooth sleeve, a round paw, and round feet."""
    for s, side in ((1, 'L'), (-1, 'R')):
        stub(c, s, side, 1.50, 1.36); B = 'near:LowerArm.' + side; an = (1.25 * s, 0.17, 1.83)
        c.add(sweep([(0.42 * s, 0.17, 1.80), (0.74 * s, 0.17, 1.83), (1.06 * s, 0.17, 1.83), (1.38 * s, 0.17, 1.83), (1.58 * s, 0.17, 1.83)], [r * 1.10, r * 0.98, r * 0.94, r * 1.04, r * 1.0], ring=14, samples=4, name='sleeve'), color, arm_weights(s, side))
        ball_at(c, (1.64 * s, 0.17, 1.83), paw, color, B, (0.92, 1, 1), 'paw', anchor=an, seg=16, rings=10)
        if joint: ball_at(c, (0.60 * s, 0.17, 1.83), r * 1.32, joint, 'near:UpperArm.%s,Torso' % side, (0.8, 1, 1), 'joint', anchor=(0.55 * s, 0.15, 1.85), seg=16, rings=10)
        if cuff: put(c.add(torus(r * 1.06, r * 0.24, 'cuff', seg=18, ring=7), cuff, B, anchor=an), (1.36 * s, 0.17, 1.83), X)
        if claws:
            for k in range(nails):
                a = (k - (nails - 1) / 2) * 0.62; d = Vector((0.75 * s, -0.55 - 0.1 * math.cos(a), math.sin(a))).normalized(); p = Vector((1.64 * s, 0.17, 1.83)) + d * paw * 0.80
                c.add(sweep([p, p + d * clawr * 2.0 - Y * clawr * 0.3, p + d * clawr * 3.2 - Y * clawr * 1.6], horn(clawr), ring=7, samples=3, name='claw'), claws, B, anchor=an)
            for k in range(3): c.add(sweep([((0.21 + 0.14 * k) * s, -0.16, 0.10), ((0.20 + 0.15 * k) * s, -0.30, 0.06), ((0.20 + 0.15 * k) * s, -0.38, 0.03)], horn(clawr), ring=6, samples=2, name='claw'), claws, 'near:Foot.' + side)
        ball_at(c, (0.35 * s, 0.04, 0.16), 0.25, foot, 'near:Foot.' + side, (1, 1.08, 0.70), 'foot', seg=14)


# ================================================================================================ wind-up bears
def bear_face(c, iris, skin='skin', muzzle='cream', inner='inner', ear=0.21, eye=0.15, brow=None, ears=True, jaw=1.0):
    ball_at(c, (0, 0.0, 2.46), 0.60, skin, HEAD, (1.04, 0.94, 0.94), 'skull', seg=24, rings=15)
    ball_at(c, (0, -0.44, 2.27), 0.29, muzzle, HEAD, (1.05 * jaw, 0.95, 0.80), 'muzzle', seg=18, rings=11)
    ball_at(c, (0, -0.70, 2.37), 0.085, 'nose', HEAD, (1.35, 0.8, 0.9), 'nose', seg=12, rings=8)
    c.add(sweep([(0, -0.715, 2.31), (0, -0.715, 2.24)], 0.014, ring=5, samples=1, name='mouth'), 'nose', HEAD)
    for s in (1, -1):
        c.add(sweep([(0, -0.71, 2.24), (0.07 * s, -0.70, 2.19), (0.16 * s, -0.66, 2.21)], [0.014, 0.018, 0.008], ring=5, samples=3, name='mouth'), 'nose', HEAD)
        if ears:
            ball_at(c, (0.47 * s, 0.02, 2.92), ear, skin, HEAD, (1, 0.5, 1), 'ear', seg=16, rings=10)
            ball_at(c, (0.475 * s, -0.075, 2.92), ear * 0.62, inner, HEAD, (1, 0.35, 1), 'ear_in', seg=14, rings=8)
    new_eyes(c, (0.255, -0.525, 2.53), eye, 0.30, iris, big=0.78, lid=skin if brow else None)


def tincub(c):
    colors(c, skin='#e6a24a', cream='#fbeed2', red='#d94a3a', brass='#f3cf6a', inner='#f6d9a0', nose='#4a2a20', cheek='#ee7a58', steel='#c3ccd2')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#7d4722', big=0.76)
    # the seam where the two halves of the tin are pressed together
    girdle(c, (0, 0.02, 0.86), 0.035, 'brass', 'near:Head,Body,Head2,Head3', normal=X, n=30, flat=0.6)
    ball_at(c, (0, -0.76, 0.50), 0.32, 'cream', BLOB, (1.05, 0.72, 0.80), 'muzzle', seg=18, rings=11)
    ball_at(c, (0, -0.985, 0.60), 0.085, 'nose', BLOB, (1.4, 0.8, 0.9), 'nose')
    mouth(c, (0, -0.985, 0.44), 0.11, 'nose', BLOB)
    ball_at(c, (0, -0.44, 0.24), 0.52, 'cream', 'near:Body', (1.05, 0.95, 0.50), 'belly', seg=18, rings=10)
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.46), (0.74 * s, -0.55, 0)); ball_at(c, p, 0.12, 'cheek', BLOB, (1.1, 0.9, 0.22), 'cheek', d=(0.74 * s, -0.55, 0))
        ball_at(c, (0.62 * s, 0.05, 1.62), 0.33, 'skin', 'near:Head2,Head3', (1, 0.55, 1), 'ear', seg=18, rings=11)
        ball_at(c, (0.63 * s, -0.10, 1.62), 0.21, 'inner', 'near:Head2,Head3', (1, 0.36, 1), 'ear_in', seg=16, rings=8)
        ball_at(c, (0.92 * s, -0.30, 0.46), 0.20, 'red', 'near:Head,Body', (0.8, 1.1, 1), 'paw', seg=14)
        ball_at(c, (0.44 * s, -0.42, 0.13), 0.24, 'red', 'near:Body', (1, 1.25, 0.62), 'foot', seg=16)
        ball_at(c, (0.44 * s, -0.72, 0.13), 0.10, 'cream', 'near:Body', (1, 0.3, 1), 'pad', seg=10)
        nut(c, (0.90 * s, 0.05, 0.86), (s, 0, 0), 0.10, 0.08, 'brass', BLOB)
    # a bow tie of tin
    for s in (1, -1): put(c.add(crystal(0.24, 0.13, facets=6, tip=0.02, base=0.25, name='bow'), 'red', 'near:Head,Body'), (0, -0.90, 0.20), (s, -0.05, 0.12))
    ball_at(c, (0, -0.93, 0.20), 0.07, 'brass', 'near:Head,Body', name='knot')
    p, nn = c.surface((0, 0, 0.92), (0, 1, 0.05)); key(c, p - nn * 0.05, (0, 1, 0.12), 0.66, 'steel', 'near:Head,Head2', collar='brass')


def heart(c, at, n, size, color, bind, anchor=None):
    n, u, v = frame(n); at = Vector(at)
    pts = [(16 * math.sin(a) ** 3 / 17, (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 17) for a in (k / 18 * TAU for k in range(18))]
    lay(c.add(outline([(x * size, z * size) for x, z in pts], size * 0.30, 'heart', bevel=size * 0.07), color, bind, anchor=anchor), at, u, v, n)


def chest(c, z=1.55, x=0.0, centre=(0, 0, None)):
    p, n = c.surface((0, 0, z), (x, -1, 0)); return Vector((p.x, min(p.y, -0.33), z)), n


def keybruin(c):
    colors(c, skin='#dd8f3c', cream='#fbeed2', red='#d2432f', brass='#f3cf6a', inner='#f6d9a0', nose='#46261c', steel='#c7d0d6', joint='#a8622a', cheek='#ec7350')
    frog_base(c, 'skin', 'cream', wide=0.86)
    c.scale((1.06, 1.06, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen'])
    limbs(c, cuff='brass', joint='joint', foot='skin')
    bear_face(c, '#7d4722')
    for s, side in ((1, 'L'), (-1, 'R')):
        ball_at(c, (0.43 * s, -0.42, 2.30), 0.085, 'cheek', HEAD, (1.2, 0.5, 0.9), 'cheek', d=(0.7 * s, -0.7, 0))
        nut(c, (0.60 * s, 0.01, 2.44), (s, 0, 0.0), 0.075, 0.07, 'brass', HEAD)
        ball_at(c, (0.35 * s, -0.20, 0.17), 0.11, 'cream', 'near:Foot.' + side, (1, 0.35, 0.9), 'pad')
        ball_at(c, (1.86 * s, 0.10, 1.83), 0.13, 'cream', 'near:LowerArm.' + side, (0.45, 1, 1), 'pad', anchor=(1.25 * s, 0.17, 1.83))
    girdle(c, (0, 0.05, 1.05), 0.050, 'brass', 'near:Torso,Abdomen,Hips', n=22, rivets='brass', size=0.03, lift=0.03)
    # a red waistcoat of tin with a heart that has a keyhole in it
    heart(c, (0, -0.40, 1.52), (0, -1, 0.05), 0.20, 'red', TORSO, (0, -0.1, 1.5))
    ball_at(c, (0, -0.44, 1.56), 0.042, 'nose', TORSO, (1, 0.5, 1), 'keyhole', anchor=(0, -0.1, 1.5), seg=8, rings=5); c.add(sweep([(0, -0.455, 1.55), (0, -0.455, 1.46)], [0.016, 0.034], ring=6, samples=1, name='keyhole'), 'nose', TORSO, anchor=(0, -0.1, 1.5))
    for s in (1, -1): put(c.add(crystal(0.30, 0.15, facets=6, tip=0.02, base=0.25, name='bow'), 'red', 'near:Torso,Neck', anchor=(0, -0.1, 1.85)), (0, -0.46, 1.98), (s, -0.05, 0.10))
    ball_at(c, (0, -0.49, 1.98), 0.075, 'brass', 'near:Torso,Neck', name='knot', anchor=(0, -0.1, 1.85))
    c.add(sweep([(0, 0.40, 1.02), (0, 0.56, 1.06)], [0.10, 0.12], ring=9, samples=2, name='tail'), 'skin', HIPS)
    ball_at(c, (0, 0.58, 1.06), 0.13, 'skin', HIPS, name='tail')
    key(c, (0, 0.34, 1.66), (0, 1, 0.10), 0.72, 'steel', BACKB, AN, collar='brass')


def padlock(c, at, n, w, body, shackle, hole, bind, anchor):
    at = Vector(at); n, u, v = frame(n)
    m = Matrix((u, v, n)).transposed().to_4x4(); m.translation = at - n * w * 0.30
    ob = block(w, w * 0.84, w * 0.62, 'lock', 0.10); ob.matrix_world = m; c.add(ob, body, bind, anchor=anchor)
    pts = [at + u * math.cos(a) * w * 0.62 + v * (w * 0.80 + math.sin(a) * w * 0.86) for a in (k / 8 * math.pi for k in range(9))]
    c.add(sweep([pts[0] - v * w * 0.4] + pts + [pts[-1] - v * w * 0.4], w * 0.16, ring=9, samples=2, name='shackle'), shackle, bind, anchor=anchor)
    top = at + n * w * 0.33
    put(c.add(torus(w * 0.34, w * 0.07, 'plate', seg=16, ring=5), shackle, bind, anchor=anchor), top, n)
    ball_at(c, top + v * w * 0.10, w * 0.17, hole, bind, (1, 1, 0.3), 'keyhole', anchor=anchor, seg=10, rings=5, d=n)
    c.add(sweep([top + v * w * 0.05, top - v * w * 0.30], [w * 0.07, w * 0.13], flat=0.4, up=n, ring=6, samples=1, name='keyhole'), hole, bind, anchor=anchor)


def grizzlock(c):
    colors(c, skin='#5b6b7d', cream='#c9ced0', brass='#e3b04a', inner='#8f9aa5', nose='#23262d', steel='#d5dce0', joint='#39434f', iron='#39434f', red='#b8432f')
    frog_base(c, 'skin', 'iron', wide=0.90)
    c.scale((1.20, 1.14, 1.02), (0, 0.12, 1.5), bones=['Torso', 'Abdomen'])
    limbs(c, r=0.255, paw=0.32, claws='steel', cuff='brass', joint='joint', clawr=0.062)
    bear_face(c, '#e8a02a', brow=True, jaw=1.1, ear=0.20)
    # plates over the brow and down the nose, held by rivets
    c.add(sweep([(0, -0.60, 2.46), (0, -0.56, 2.70), (0, -0.30, 3.00), (0, 0.14, 3.05), (0, 0.46, 2.80)], [0.07, 0.13, 0.16, 0.16, 0.10], flat=0.30, up=(0, -0.6, 0.8), ring=10, samples=5, name='crest'), 'iron', HEAD)
    for y, z in ((-0.565, 2.70), (-0.36, 2.97), (0.02, 3.095), (0.32, 2.99)): ball_at(c, (0, y, z), 0.038, 'brass', HEAD, name='rivet', seg=7, rings=5)
    for s, side in ((1, 'L'), (-1, 'R')):
        c.add(sweep([(0.08 * s, -0.62, 2.68), (0.28 * s, -0.60, 2.73), (0.47 * s, -0.42, 2.70)], [0.05, 0.075, 0.03], flat=0.6, up=FRONT, ring=8, name='brow'), 'iron', HEAD)
        c.add(sweep([(0.10 * s, -0.66, 2.16), (0.11 * s, -0.71, 2.06)], horn(0.045), ring=6, samples=2, name='fang'), 'steel', HEAD)
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95)
        put(c.add(shell(0.46, 0.05, 0.12, 'pauldron', scale=(1.05, 1.0, 0.75)), 'iron', B, anchor=an), (0.62 * s, 0.14, 1.90), (0.55 * s, 0, 1))
        for k in range(5): a = k / 5 * TAU; d = Vector((0.55 * s, 0, 1)).normalized(); n, u, v = frame(d, up=Y); ball_at(c, Vector((0.62 * s, 0.14, 1.90)) + d * 0.16 + (u * math.cos(a) + v * math.sin(a)) * 0.42, 0.042, 'brass', B, name='rivet', anchor=an, seg=7, rings=5)
        for x in (1.02, 1.20): put(c.add(torus(0.262, 0.035, 'ring', seg=18, ring=6), 'steel', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (x * s, 0.17, 1.83), X)
        put(c.add(torus(0.215, 0.045, 'shackle', seg=16, ring=6), 'steel', 'near:LowerLeg.%s,Foot.%s' % (side, side)), (0.35 * s, 0.04, 0.38), Z)
    for z in (1.12, 1.78): girdle(c, (0, 0.05, z), 0.060, 'brass', BACKB, n=24, rivets='steel', size=0.036, lift=0.05, limit=0.62)
    padlock(c, (0, -0.62, 1.42), (0, -1, 0.02), 0.27, 'brass', 'steel', 'nose', TORSO, (0, -0.1, 1.45))
    # a chain runs from the lock over both shoulders
    for s in (1, -1):
        pts = [Vector((0.16 * s, -0.60, 1.68)), Vector((0.42 * s, -0.48, 1.88)), Vector((0.44 * s, 0.10, 2.10)), Vector((0.30 * s, 0.52, 1.80)), Vector((0.0, 0.62, 1.56))]
        path = [p for t, p in spline(pts, 5)]
        for i in range(0, len(path) - 1, 2):
            d = (path[min(len(path) - 1, i + 1)] - path[i]).normalized(); side_ = d.orthogonal().normalized() if i % 4 else d.cross(d.orthogonal()).normalized()
            put(c.add(torus(0.058, 0.020, 'link', seg=9, ring=5, scale=(1, 1, 1)), 'steel', 'near:Torso,Neck', anchor=(0.3 * s, 0.1, 1.9)), path[i], side_)
    key(c, (0, 0.44, 1.56), (0, 1, 0.10), 0.80, 'steel', BACKB, AN, collar='brass')


def ursprocket(c):
    colors(c, skin='#a9502f', cream='#e9c9a0', brass='#f0b63c', inner='#e0a070', nose='#2a1a1a', steel='#cdd5d8', joint='#4a3a38', iron='#3f3638', glass='#ffcf7a', copper='#d98249')
    frog_base(c, 'skin', None)
    c.scale((1.24, 1.16, 1.02), (0, 0.12, 1.5), bones=['Torso', 'Abdomen'])
    limbs(c, r=0.26, paw=0.33, claws='steel', cuff='brass', joint='joint', clawr=0.066)
    bear_face(c, '#ffb42e', brow=True, ears=False, jaw=1.1)
    ball_at(c, (0, 0.02, 1.40), 0.50, 'skin', TORSO, (1.14, 0.90, 1.24), 'barrel', seg=22, rings=14, anchor=(0, -0.1, 1.45))
    # the open chest: a ring of brass, darkness, and the wheels that run in it
    at = Vector((0, -0.44, 1.46)); n = Vector((0, -1, 0.10))
    turned(c, at - Vector(n).normalized() * 0.10, n, [(0.40, 0), (0.47, 0.03), (0.47, 0.13), (0.41, 0.17), (0.36, 0.13)], 'brass', TORSO, (0, -0.1, 1.45), seg=26, name='window')
    put(c.add(orb(0.40, 'dark', seg=20, rings=6, scale=(1, 1, 0.08)), 'iron', TORSO, anchor=(0, -0.1, 1.45)), at + n * 0.015, n)
    N, u, v = frame(n)
    for x, z, R, col, t in ((-0.13, 0.08, 0.215, 'copper', 13), (0.17, 0.15, 0.135, 'steel', 9), (0.10, -0.17, 0.165, 'glass', 11), (-0.20, -0.20, 0.10, 'steel', 8)):
        wheel(c, at + n * (0.075 + 0.02 * (R < 0.17)) + u * x + v * z, n, R, col, 'brass', TORSO, (0, -0.1, 1.45), teeth=t, thick=0.05, spokes=4, roll=x)
    for k in range(8): a = k / 8 * TAU + 0.2; ball_at(c, at + n * 0.075 + (u * math.cos(a) + v * math.sin(a)) * 0.445, 0.030, 'steel', TORSO, name='rivet', anchor=(0, -0.1, 1.45), seg=6, rings=4)
    for s, side in ((1, 'L'), (-1, 'R')):
        # ears that are sprockets, and a great one on each shoulder
        wheel(c, (0.50 * s, 0.02, 2.93), (0.25 * s, -1, 0.1), 0.25, 'brass', 'joint', HEAD, teeth=10, thick=0.09, spokes=4, hole=0.55)
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95)
        wheel(c, (0.80 * s, 0.14, 2.06), (0.80 * s, -0.25, 0.75), 0.46, 'brass', 'steel', B, an, teeth=14, thick=0.12, spokes=6)
        ball_at(c, (0.66 * s, 0.15, 1.92), 0.34, 'joint', B, (1, 1, 0.9), 'socket', anchor=an, seg=16, rings=10)
        for k in range(3): c.add(sweep([(0.44 * s, -0.30, 2.24 - 0.07 * k), (0.62 * s, -0.22, 2.18 - 0.09 * k), (0.76 * s, -0.06, 2.16 - 0.13 * k)], horn(0.085), flat=0.5, up=FRONT, ring=7, name='cheek'), 'copper' if k % 2 else 'skin', HEAD)
        c.add(sweep([(0.08 * s, -0.60, 2.68), (0.28 * s, -0.59, 2.73), (0.47 * s, -0.42, 2.72)], [0.05, 0.08, 0.03], flat=0.6, up=FRONT, ring=8, name='brow'), 'brass', HEAD)
        wheel(c, (1.40 * s, 0.17, 1.83), X, 0.35, 'copper', 'copper', 'near:LowerArm.' + side, (1.25 * s, 0.17, 1.83), teeth=14, thick=0.09, spokes=0, hole=0.70)
    # a chain of links round the hips, and the spine as a rack of teeth
    pts = girdle(c, (0, 0.05, 1.00), 0.045, 'joint', 'near:Hips,Abdomen', n=24, lift=0.06, flat=0.8)
    for i in range(0, 24, 2): put(c.add(block(0.062, 0.05, 0.07, 'link'), 'steel', 'near:Hips,Abdomen'), pts[i], (pts[i] - Vector((0, 0.05, 1.0))).normalized())
    for k in range(5): z = 2.02 - 0.24 * k; p, nn = c.surface((0, 0.2, z), (0, 1, 0.1)); put(c.add(block(0.13, 0.055, 0.14, 'tooth', 0.18), 'brass' if k % 2 == 0 else 'steel', BACKB, anchor=p), p - nn * 0.03, nn)
    key(c, (0, 0.52, 1.44), (0, 1, 0.12), 0.84, 'steel', BACKB, AN, collar='brass')


def scroll(c, at, n, size, color, bind, anchor=None, flip=1, turns=1.4, r=0.024):
    """A curl of gold wire laid on a face."""
    n, u, v = frame(n); at = Vector(at); pts = []
    for k in range(14):
        t = k / 13; a = t * turns * TAU; q = size * (1 - 0.72 * t); pts.append(at + (u * flip * math.cos(a) + v * math.sin(a)) * q + v * size * 0.3 * t)
    c.add(sweep(pts, lambda t: r * (1 - 0.35 * t), ring=6, samples=2, name='scroll'), color, bind, anchor=anchor)


def ursamaton(c):
    colors(c, skin='#2c3f7c', cream='#f3e6c6', brass='#f5c64a', inner='#f3e6c6', nose='#141a33', steel='#dfe6ee', joint='#1a2650', iron='#1a2650', glass='#8fe0ff', red='#c23a34', spark='#c23a34', ink='#141a33')
    frog_base(c, 'skin', None)
    c.scale((1.30, 1.20, 1.04), (0, 0.12, 1.5), bones=['Torso', 'Abdomen'])
    limbs(c, r=0.27, paw=0.35, claws='brass', cuff='brass', joint='joint', clawr=0.072)
    bear_face(c, '#5fd0ff', brow=True, jaw=1.12, ear=0.23)
    ball_at(c, (0, 0.02, 1.40), 0.53, 'skin', TORSO, (1.16, 0.90, 1.22), 'barrel', seg=22, rings=14, anchor=(0, -0.1, 1.45))
    # the great spring behind its window
    at = Vector((0, -0.47, 1.46)); n = Vector((0, -1, 0.10)).normalized(); N, u, v = frame(n); an0 = (0, -0.1, 1.45)
    turned(c, at - n * 0.10, n, [(0.44, 0), (0.52, 0.03), (0.52, 0.12), (0.45, 0.18), (0.39, 0.13)], 'brass', TORSO, an0, seg=28, name='window')
    put(c.add(orb(0.43, 'dark', seg=20, rings=6, scale=(1, 1, 0.08)), 'iron', TORSO, anchor=an0), at + n * 0.015, n)
    pts = [at + n * 0.085 + (u * math.cos(a) + v * math.sin(a)) * lerp(0.35, 0.05, k / 60) for k, a in ((k, k / 60 * 4.5 * TAU) for k in range(61))]
    c.add(sweep(pts, lambda t: 0.026, ring=6, samples=1, name='spring'), 'glass', TORSO, anchor=an0)
    ball_at(c, at + n * 0.08, 0.075, 'brass', TORSO, (1, 1, 0.7), 'arbor', anchor=an0, d=n)
    for k in range(12):
        a = k / 12 * TAU; d = u * math.cos(a) + v * math.sin(a); c.add(sweep([at + n * 0.085 + d * 0.455, at + n * 0.075 + d * 0.515], 0.020 if k % 3 else 0.034, ring=5, samples=1, name='tick'), 'ink', TORSO, anchor=an0)
    # a crown of teeth with a stone, and scrolls of gold on the enamel
    put(c.add(crown(0.36, 0.26, points=8, thickness=0.05, flare=1.18, band=0.45), 'brass', HEAD), (0, 0.05, 2.94), (0, 0.06, 1))
    put(c.add(gem(0.085, 'jewel', scale=(1, 0.7, 1.2)), 'red', HEAD), (0, -0.34, 3.03), Z)
    ball_at(c, (0, 0.05, 2.99), 0.30, 'red', HEAD, (1, 1, 0.72), 'cap', seg=16, rings=9)
    for s, side in ((1, 'L'), (-1, 'R')):
        put(c.add(torus(0.16, 0.022, 'ear_ring', seg=18, ring=6), 'brass', HEAD), (0.475 * s, -0.115, 2.92), Y)
        scroll(c, (0.42 * s, -0.375, 2.68), (0.62 * s, -0.75, 0.40), 0.075, 'brass', HEAD, flip=s, r=0.016)
        c.add(sweep([(0.07 * s, -0.62, 2.68), (0.26 * s, -0.60, 2.74), (0.46 * s, -0.42, 2.74), (0.60 * s, -0.16, 2.80)], [0.035, 0.05, 0.04, 0.012], flat=0.6, up=FRONT, ring=7, name='brow'), 'brass', HEAD)
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95); d = Vector((0.62 * s, -0.10, 1)).normalized()
        for k, (R, lift) in enumerate(((0.52, -0.06), (0.42, 0.10))):
            o = Vector((0.66 * s, 0.14, 1.92)) + d * lift; put(c.add(shell(R, 0.05, 0.11, 'pauldron', scale=(1.1, 1.0, 0.66)), 'skin' if k == 0 else 'cream', B, anchor=an), o, d)
            put(c.add(torus(R * 1.02, 0.035, 'edge', seg=24, ring=6, scale=(1.1, 1, 1)), 'brass', B, anchor=an), o + d * 0.03, d)
        dial(c, Vector((0.66 * s, 0.14, 1.92)) + d * 0.36, d, 0.19, B, an, hands='spark', h=0.90, m=0.12, seg=18)
        Ba = 'near:LowerArm.' + side; ana = (1.25 * s, 0.17, 1.83)
        for x in (1.00, 1.18): put(c.add(torus(0.275, 0.036, 'ring', seg=20, ring=6), 'brass', Ba, anchor=ana), (x * s, 0.17, 1.83), X)
        for k in range(4): a = k / 4 * TAU + 0.4; dd = Vector((0, math.cos(a), math.sin(a))); ball_at(c, Vector((1.09 * s, 0.17, 1.83)) + dd * 0.262, 0.052, 'red', Ba, (1, 1, 0.6), 'stud', anchor=ana, seg=8, rings=5, d=dd)
        put(c.add(torus(0.235, 0.05, 'anklet', seg=16, ring=6), 'brass', 'near:LowerLeg.%s,Foot.%s' % (side, side)), (0.35 * s, 0.04, 0.38), Z)
        scroll(c, (0.50 * s, -0.30, 1.98), (0.45 * s, -0.8, 0.4), 0.09, 'brass', 'near:Torso,Neck', (0.4 * s, 0, 1.9), flip=s, r=0.02)
    girdle(c, (0, 0.05, 0.98), 0.070, 'brass', 'near:Hips,Abdomen', n=26, rivets='red', size=0.045, lift=0.08)
    # the key of the great spring: four wings like a mill
    turned(c, (0, 0.48, 1.62), (0, 1, 0.14), [(0.40, 0), (0.44, 0.03), (0.44, 0.10), (0.30, 0.14), (0.28, 0.20), (0.14, 0.24)], 'cream', BACKB, AN, seg=22, name='boss')
    put(c.add(torus(0.43, 0.035, 'edge', seg=24, ring=6), 'brass', BACKB, anchor=AN), (0, 0.55, 1.63), (0, 1, 0.14))
    key(c, (0, 0.68, 1.65), (0, 1, 0.14), 0.92, 'brass', BACKB, AN, collar='steel', loops=4, thick=0.085)


# ================================================================================================ snails with a coil for a shell
def snail_face(c, iris, skin='skin', belly='belly', r=0.165, up=0.48, spread=0.34, tip='spark', lid=None):
    """A soft round head; the eyes stand on stalks, two feelers below them carry sparks."""
    ball_at(c, (0, -0.04, 2.38), 0.54, skin, HEAD, (1.0, 0.98, 0.90), 'skull', seg=24, rings=15)
    ball_at(c, (0, -0.30, 2.22), 0.36, belly, HEAD, (1.05, 0.90, 0.70), 'muzzle', seg=18, rings=11)
    mouth(c, (0, -0.625, 2.24), 0.13, 'dark', HEAD)
    for s in (1, -1):
        c.add(sweep([(0.18 * s, -0.10, 2.66), (0.26 * s, -0.14, 2.66 + up * 0.55), (spread * s, -0.20, 2.68 + up)], [0.17, 0.12, 0.13], ring=12, samples=4, name='stalk'), skin, HEAD)
        c.add(sweep([(0.24 * s, -0.52, 2.32), (0.36 * s, -0.76, 2.34), (0.44 * s, -0.86, 2.48)], [0.055, 0.035, 0.026], ring=7, samples=4, name='feeler'), skin, HEAD)
        ball_at(c, (0.445 * s, -0.87, 2.52), 0.052, tip, HEAD, name='tip', seg=9, rings=6)
        p = Vector((spread * s, -0.24, 2.74 + up)); ball_at(c, p, r * 1.16, skin, HEAD, (1, 0.9, 1), 'socket', seg=16, rings=10)
    new_eyes(c, (spread, -0.24 - r * 0.92, 2.74 + up), r, 0.14, iris, big=0.80, lid=lid)


def snail_body(c, big=1.0, mitts=True, foot='skin'):
    frog_base(c, 'skin', 'belly', wide=0.86)
    if big != 1.0: c.scale((big, big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    for s, side in ((1, 'L'), (-1, 'R')):
        stub(c, s, side, 1.50, 1.36); B = 'near:LowerArm.' + side; an = (1.25 * s, 0.17, 1.83)
        c.add(sweep([(0.42 * s, 0.17, 1.80), (0.80 * s, 0.17, 1.83), (1.20 * s, 0.17, 1.83), (1.56 * s, 0.17, 1.83), (1.76 * s, 0.17, 1.83)], [0.22, 0.185, 0.17, 0.20, 0.15], ring=13, samples=4, name='sleeve'), 'skin', arm_weights(s, side))
        if mitts:
            for k in range(3): a = (k - 1) * 0.75; ball_at(c, (1.80 * s, 0.10 - 0.02 * k, 1.83 + 0.13 * (k - 1)), 0.095, 'belly', B, (1.35, 0.9, 0.9), 'pad', anchor=an, d=(s, -0.3, math.sin(a)))
        ball_at(c, (0.35 * s, 0.02, 0.14), 0.26, foot, 'near:Foot.' + side, (1, 1.2, 0.58), 'foot', seg=14)
    # the frill of a snail's foot round the hips
    pts = []
    for k in range(32):
        a = k / 32 * TAU; w = 1 + 0.05 * math.cos(8 * a); pts.append((math.cos(a) * 0.56 * big * w, 0.06 + math.sin(a) * 0.48 * big * w, 0.92 + 0.045 * math.cos(8 * a + 1)))
    loop(c, pts, 0.10, 'belly', HIPS, (0, 0.05, 0.95), ring=8, flat=1.0, name='frill')


def ohmlet(c):
    colors(c, skin='#8ed6c6', belly='#f6f0d2', copper='#cf7440', copper2='#f2a765', core='#7c3f26', spark='#ffd945', dark='#2c4a4a', cheek='#f4a48e')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#c8761f', big=0.76)
    ball_at(c, (0, -0.34, 0.36), 0.58, 'belly', BLOB, (1.10, 1.0, 0.58), 'belly', seg=20, rings=12)
    mouth(c, (0, -0.915, 0.44), 0.13, 'dark', BLOB)
    pts = []
    for k in range(36): a = k / 36 * TAU; w = 1 + 0.045 * math.cos(9 * a); pts.append((math.cos(a) * 0.80 * w, 0.02 + math.sin(a) * 0.80 * w, 0.15 + 0.03 * math.cos(9 * a + 1)))
    loop(c, pts, 0.16, 'belly', 'near:Body', ring=8, name='frill')
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.44), (0.64 * s, -0.60, 0)); ball_at(c, p, 0.11, 'cheek', BLOB, (1.2, 0.8, 0.3), 'cheek', d=(0.64 * s, -0.60, 0))
        c.add(sweep([(0.26 * s, -0.42, 1.40), (0.38 * s, -0.62, 1.78), (0.60 * s, -0.72, 2.02)], [0.085, 0.05, 0.038], ring=8, samples=4, name='feeler'), 'skin', 'near:Head3,Head2')
        ball_at(c, (0.62 * s, -0.73, 2.06), 0.095, 'spark', 'near:Head3,Head2', name='tip')
    coil_shell(c, (0, 0.36, 1.16), (0, 0.42, 1), 0.74, 1.18, 3.2, 'near:Head2,Head3', (0, 0.3, 1.3), fat=0.25, tip=0.12)


def coilusk(c):
    colors(c, skin='#63c3b4', belly='#f2efcf', copper='#c4683a', copper2='#f0a562', core='#6f3823', spark='#ffd945', dark='#24403f')
    snail_body(c); snail_face(c, '#c8761f')
    pts, n = coil_shell(c, (0, 0.62, 1.40), (0, 0.55, 1), 0.70, 1.36, 3.6, BACKB, AN, fat=0.235, tip=0.11)
    for s in (1, -1): c.add(sweep([(0.30 * s, -0.36, 1.94), (0.46 * s, 0.0, 2.02), (0.40 * s, 0.42, 1.80)], 0.045, ring=7, name='strap'), 'copper2', 'near:Torso,Neck', anchor=(0.4 * s, 0.1, 1.9))
    ball_at(c, (0, -0.42, 1.90), 0.10, 'spark', 'near:Torso,Neck', (1, 0.5, 1), 'button', anchor=(0, -0.1, 1.85))
    loop(c, [(math.cos(k / 20 * TAU) * 0.40, 0.03 + math.sin(k / 20 * TAU) * 0.40, 1.95) for k in range(20)], 0.055, 'copper', 'near:Torso,Neck', (0, 0.1, 1.9), name='collar')


def magnet(c, at, up, front, size, bind, anchor=None, red='red', tips='steel'):
    """A horseshoe magnet, open upwards."""
    at = Vector(at); f, u, v = frame(front, up)
    arc = [at + (u * math.cos(a) + v * math.sin(a)) * size * 0.52 + v * size * 0.55 for a in (math.pi + k / 8 * math.pi for k in range(9))]
    left, right = arc[0], arc[-1]
    c.add(sweep([left + v * size * 0.40] + arc + [right + v * size * 0.40], size * 0.22, flat=0.72, up=f, ring=10, samples=2, name='magnet'), red, bind, anchor=anchor)
    for p in (left, right): c.add(sweep([p + v * size * 0.40, p + v * size * 0.74], [size * 0.225, size * 0.225], flat=0.74, up=f, ring=10, samples=1, name='pole'), tips, bind, anchor=anchor)


def spoon(c, at, d, face, size, color, bind, anchor):
    at, d = Vector(at), Vector(d).normalized(); c.add(sweep([at, at + d * size * 0.6, at + d * size], [0.022, 0.016, 0.022], ring=5, samples=2, name='spoon'), color, bind, anchor=anchor)
    put(c.add(orb(size * 0.17, 'bowl', seg=10, rings=6, scale=(0.72, 1, 0.3)), color, bind, anchor=anchor), at - d * size * 0.12, face)


def solenail(c):
    colors(c, skin='#3f9d9b', belly='#e9e7c4', copper='#b85c32', copper2='#f0a55c', core='#5f2f1f', spark='#ffd945', dark='#1d3638', red='#d8412f', steel='#d6dde0')
    snail_body(c, 1.08); snail_face(c, '#e08a22', lid='skin')
    pts, n = coil_shell(c, (0, 0.66, 1.34), (0, 0.50, 1), 0.82, 1.62, 4.2, BACKB, AN, fat=0.235)
    # two horseshoes hold everything that is made of iron
    magnet(c, pts[-1] - n * 0.06, n, FRONT, 0.40, BACKB, AN)
    for s, side in ((1, 'L'), (-1, 'R')):
        magnet(c, (0.60 * s, 0.10, 1.98), (0.55 * s, 0, 1), (0, -1, 0), 0.32, 'near:UpperArm.%s,Torso' % side, (0.5 * s, 0.15, 1.95))
        for x in (1.10, 1.24, 1.38): put(c.add(torus(0.195, 0.032, 'winding', seg=16, ring=6), 'copper2', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (x * s, 0.17, 1.83), X)
    # and this is what has stuck to it: nuts, a spoon, a key, nails
    B, A = BACKB, AN; q = lambda i, out=0.22: pts[i] + ((pts[i] - (Vector((0, 0.66, 1.34)) + n * (pts[i] - Vector((0, 0.66, 1.34))).dot(n))).normalized()) * out
    m = len(pts)
    for i, r in ((int(m * 0.10), 0.09), (int(m * 0.31), 0.075), (int(m * 0.44), 0.08), (int(m * 0.60), 0.06)):
        d = (q(i, 1) - q(i, 0)).normalized(); nut(c, q(i, 0.17), d, r, r * 0.8, 'steel', B, A)
    for i in (int(m * 0.17), int(m * 0.40)): d = (q(i, 1) - q(i, 0)).normalized(); spoon(c, q(i, 0.24), (0.25, 0.1, -1), d, 0.44, 'steel', B, A)
    for i, a in ((int(m * 0.24), 0.8), (int(m * 0.53), -0.6), (int(m * 0.05), 0.3)):
        d = (q(i, 1) - q(i, 0)).normalized(); w = Vector((math.sin(a), 0, math.cos(a))); w = (w - d * w.dot(d)).normalized(); o = q(i, 0.24)
        c.add(sweep([o - w * 0.17, o + w * 0.17], [0.012, 0.020], ring=5, samples=1, name='nail'), 'steel', B, anchor=A); ball_at(c, o + w * 0.17, 0.038, 'steel', B, (1, 1, 0.4), 'head', anchor=A, seg=8, rings=4, d=w)
    loop(c, [(math.cos(k / 20 * TAU) * 0.44, 0.03 + math.sin(k / 20 * TAU) * 0.42, 1.95) for k in range(20)], 0.06, 'copper2', 'near:Torso,Neck', (0, 0.1, 1.9), name='collar')
    ball_at(c, (0, -0.44, 1.88), 0.11, 'spark', 'near:Torso,Neck', (1, 0.5, 1), 'button', anchor=(0, -0.1, 1.85))


def bulb(c, at, up, size, bind, anchor=None, glass='spark', cap='brass'):
    at, up = Vector(at), Vector(up).normalized()
    turned(c, at, up, [(size * 0.42, 0), (size * 0.46, size * 0.12), (size * 0.40, size * 0.20), (size * 0.46, size * 0.28), (size * 0.40, size * 0.38), (size * 0.46, size * 0.46)], cap, bind, anchor, seg=12, name='cap')
    c.add(sweep([at + up * size * 0.44, at + up * size * 0.72, at + up * size * 1.15, at + up * size * 1.50, at + up * size * 1.60], [size * 0.38, size * 0.56, size * 0.66, size * 0.34, size * 0.05], ring=14, samples=3, name='bulb'), glass, bind, anchor=anchor)


def insulator(c, at, up, size, bind, anchor=None, color='china', n=3):
    prof = []
    for k in range(n): h = k * size * 0.42; w = size * (0.62 - 0.08 * k); prof += [(w * 0.55, h), (w, h + size * 0.10), (w * 0.92, h + size * 0.20), (w * 0.52, h + size * 0.32)]
    turned(c, at, up, prof + [(size * 0.12, n * size * 0.42)], color, bind, anchor, seg=16, name='insulator', sharp=70)
    return Vector(at) + Vector(up).normalized() * n * size * 0.42


def dynamollusk(c):
    colors(c, skin='#236f7e', belly='#dfe6c0', copper='#c9622f', copper2='#f6ae5e', core='#3a2320', spark='#ffe15a', dark='#12292f', red='#d8412f', steel='#c9d2d6', brass='#eab545', iron='#38444c')
    snail_body(c, 1.16); snail_face(c, '#ffab2e', lid='skin', up=0.54, spread=0.38)
    pts, n = coil_shell(c, (0, 0.70, 1.26), (0, 0.42, 1), 0.88, 1.84, 4.4, BACKB, AN, fat=0.25)
    # the stator: an iron ring round the shell with six wound poles
    o = Vector((0, 0.70, 1.26)) + n * 0.62; N, u, v = frame(n, up=Y)
    put(c.add(torus(1.04, 0.075, 'stator', seg=34, ring=8), 'iron', BACKB, anchor=AN), o, n)
    for k in range(7):
        a = k / 7 * TAU + 0.22; d = u * math.cos(a) + v * math.sin(a)
        if d.y < -0.55: continue
        p = o + d * 1.02; turned(c, p - d * 0.20, d, [(0.17, 0), (0.17, 0.05), (0.11, 0.06), (0.11, 0.32), (0.17, 0.33), (0.17, 0.38)], 'steel', BACKB, AN, seg=12, name='pole'); helix(c, p - d * 0.12, d, 0.135, 0.24, 4, 0.034, 'copper2', BACKB, AN, ring=5, steps=8)
    for s in (1, -1): c.add(sweep([o + X * 1.0 * s, (0.86 * s, 0.34, 1.62), (0.40 * s, 0.16, 1.66)], [0.055, 0.06, 0.05], ring=7, name='arm'), 'iron', BACKB, anchor=AN)
    bulb(c, pts[-1] - n * 0.04, n, 0.30, BACKB, AN)
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95)
        ball_at(c, (0.60 * s, 0.14, 1.94), 0.27, 'iron', B, (1, 1, 0.75), 'socket', anchor=an, seg=16, rings=9, d=(0.5 * s, 0, 1)); bulb(c, (0.66 * s, 0.13, 2.08), (0.42 * s, -0.1, 1), 0.27, B, an)
        for x in (1.02, 1.14, 1.26, 1.38): put(c.add(torus(0.20, 0.036, 'winding', seg=16, ring=6), 'copper2' if x != 1.14 else 'copper', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (x * s, 0.17, 1.83), X)
        nut(c, (0.55 * s, -0.12, 2.32), (s, -0.2, 0), 0.085, 0.08, 'brass', HEAD)
    # a gauge on the breast: how much light there is left
    at = Vector((0, -0.44, 1.60)); dial(c, at, (0, -1, 0.08), 0.24, TORSO, (0, -0.1, 1.45), ticks=9, h=0.12, m=0.88, rim='brass', face='belly', ink='dark', hands='red')
    loop(c, [(math.cos(k / 20 * TAU) * 0.48, 0.03 + math.sin(k / 20 * TAU) * 0.46, 1.96) for k in range(20)], 0.07, 'copper', 'near:Torso,Neck', (0, 0.1, 1.9), name='collar')


def galvanaut(c):
    colors(c, skin='#3b2a78', belly='#cfc4f2', copper='#e0742f', copper2='#ffc067', core='#241640', spark='#6ff2ff', dark='#160e33', china='#f3efe6', steel='#dfe3f0', brass='#f2bd4a')
    snail_body(c, 1.20, foot='skin'); snail_face(c, '#5fe9ff', lid='skin', up=0.60, spread=0.42, r=0.175)
    pts, n = coil_shell(c, (0, 0.74, 1.16), (0, 0.34, 1), 0.94, 2.10, 5.6, BACKB, AN, fat=0.235)
    # the tower on the shell: porcelain and a ring of steel, with lightning fixed to it on all sides
    top = insulator(c, pts[-1] - n * 0.10, n, 0.34, BACKB, AN)
    N, u, v = frame(n, up=Y)
    put(c.add(torus(0.36, 0.13, 'toroid', seg=26, ring=10), 'steel', BACKB, anchor=AN), top + n * 0.06, n)
    ball_at(c, top + n * 0.10, 0.20, 'spark', BACKB, name='terminal', anchor=AN, seg=16, rings=10)
    for k in range(6):
        a = k / 6 * TAU + 0.5; d = u * math.cos(a) + v * math.sin(a); g = (d + n * 0.35).normalized(); w = g.cross(n).normalized(); f = w.cross(g)
        lay(c.add(bolt(0.46 if k % 2 else 0.60, 0.26, 0.05), 'spark', BACKB, anchor=AN), top + n * 0.06 + d * 0.42, w, g, f)
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95); d = Vector((0.50 * s, 0, 1)).normalized()
        ball_at(c, (0.62 * s, 0.14, 1.94), 0.32, 'brass', B, (1, 1, 0.70), 'socket', anchor=an, seg=18, rings=9, d=d)
        e = insulator(c, Vector((0.62 * s, 0.14, 1.94)) + d * 0.18, d, 0.36, B, an, n=3); ball_at(c, e + d * 0.03, 0.11, 'spark', B, name='terminal', anchor=an)
        for e_ in (1, -1): w = Vector((0, 1, 0)); g = (d + Vector((0.7 * e_ * s, 0, 0))).normalized(); lay(c.add(bolt(0.34, 0.20, 0.04), 'spark', B, anchor=an), e + g * 0.08, g.cross(w).normalized(), g, w)
        Ba = 'near:LowerArm.' + side; ana = (1.25 * s, 0.17, 1.83)
        for k, x in enumerate((0.98, 1.14, 1.30, 1.46)): turned(c, ((x - 0.05) * s, 0.17, 1.83), (s, 0, 0), [(0.17, 0), (0.285 - 0.012 * k, 0.05), (0.265, 0.09), (0.17, 0.13)], 'china', Ba, ana, seg=18, name='insulator', sharp=70)
        put(c.add(torus(0.20, 0.04, 'ring', seg=16, ring=6), 'brass', Ba, anchor=ana), (1.60 * s, 0.17, 1.83), X)
        c.add(sweep([(0.18 * s, -0.42, 2.70), (0.30 * s, -0.28, 2.86), (0.36 * s, -0.02, 2.92)], [0.02, 0.045, 0.02], ring=6, name='mark'), 'spark', HEAD)
    loop(c, [(math.cos(k / 24 * TAU) * 0.52, 0.03 + math.sin(k / 24 * TAU) * 0.50, 1.97) for k in range(24)], 0.085, 'china', 'near:Torso,Neck', (0, 0.1, 1.9), name='collar')
    loop(c, [(math.cos(k / 24 * TAU) * 0.55, 0.03 + math.sin(k / 24 * TAU) * 0.53, 1.87) for k in range(24)], 0.045, 'brass', 'near:Torso,Neck', (0, 0.1, 1.9), name='collar')
    lay(c.add(bolt(0.50, 0.34, 0.07), 'spark', TORSO, anchor=(0, -0.1, 1.45)), (0, -0.46, 1.36), X, Z, FRONT)
    put(c.add(torus(0.33, 0.045, 'ring', seg=26, ring=7), 'brass', TORSO, anchor=(0, -0.1, 1.45)), (0, -0.40, 1.52), Y)


# ================================================================================================ rhinos that are locomotives
def stack(c, at, up, size, bind, anchor=None, color='iron', rim='brass', tall=1.0, seg=18):
    """A chimney with a flared head."""
    h = size * tall
    turned(c, at, up, [(size * 0.42, 0), (size * 0.40, h * 0.10), (size * 0.27, h * 0.20), (size * 0.27, h * 0.92), (size * 0.44, h * 1.22), (size * 0.50, h * 1.36), (size * 0.40, h * 1.42), (size * 0.30, h * 1.30)], color, bind, anchor, seg=seg, name='stack', sharp=40)
    up = Vector(up).normalized()
    for q, r in ((1.36, 0.50), (0.88, 0.285), (0.24, 0.285)): put(c.add(torus(size * r, size * 0.05, 'ring', seg=seg, ring=6), rim, bind, anchor=anchor), Vector(at) + up * h * q, up)


def drive(c, at, n, R, bind, anchor=None, color='red', rim='steel', hub='brass', spokes=8, thick=0.10):
    """A driving wheel: steel tyre, painted spokes, a hub with its pin."""
    at = Vector(at); n, u, v = frame(n)
    turned(c, at - n * thick / 2, n, [(R * 0.98, 0), (R, thick * 0.1), (R, thick * 0.9), (R * 0.98, thick), (R * 0.84, thick), (R * 0.84, thick * 0.3)], rim, bind, anchor, seg=24, name='tyre')
    put(c.add(torus(R * 0.80, R * 0.075, 'rim', seg=24, ring=6), color, bind, anchor=anchor), at + n * thick * 0.3, n)
    ball_at(c, at, R * 0.80, 'iron', bind, (1, 1, 0.05), 'back', anchor=anchor, seg=18, rings=4, d=n)
    for k in range(spokes):
        a = k / spokes * TAU; d = u * math.cos(a) + v * math.sin(a); c.add(sweep([at + n * thick * 0.35, at + d * R * 0.78 + n * thick * 0.3], [R * 0.075, R * 0.05], ring=5, samples=1, name='spoke'), color, bind, anchor=anchor)
    ball_at(c, at + n * thick * 0.4, R * 0.21, hub, bind, (1, 1, 0.6), 'hub', anchor=anchor, seg=12, rings=7, d=n)


def lamp(c, at, n, r, bind, anchor=None, rim='brass', light='light'):
    at = Vector(at); n = Vector(n).normalized()
    turned(c, at - n * r * 0.9, n, [(r * 0.55, 0), (r * 0.95, r * 0.35), (r, r * 1.0), (r * 1.14, r * 1.05), (r * 1.14, r * 1.25), (r * 0.92, r * 1.30)], rim, bind, anchor, seg=18, name='lamp')
    ball_at(c, at + n * r * 0.30, r * 0.90, light, bind, (1, 1, 0.34), 'light', anchor=anchor, seg=16, rings=7, d=n)


def rhino(c, big=1.0, iris='#e8902a', horn1=0.62, horn2=0.30, lid=None, muzzle=1.0, belly='belly', hornc='ivory', band=None):
    colors(c, crease=c.colors.get('crease', '#000000'))
    elephant(c, big, nails='iron', belly=belly)
    c.add(sweep([(0, -0.06, 2.42), (0, -0.50, 2.32), (0, -0.88, 2.20), (0, -1.04, 2.16), (0, -1.09, 2.15)], [0.46 * muzzle, 0.38 * muzzle, 0.335 * muzzle, 0.27 * muzzle, 0.10], flat=0.86, up=Z, ring=18, samples=5, name='muzzle'), 'skin', HEAD)
    c.add(sweep([(0, -0.30, 2.10), (0, -0.70, 2.04), (0, -0.96, 2.04), (0, -1.02, 2.06)], [0.34 * muzzle, 0.30 * muzzle, 0.21 * muzzle, 0.06], flat=0.60, up=Z, ring=14, samples=4, name='jaw'), belly, HEAD)
    p = Vector((0, -0.92, 2.42)); pts = [p, p + Vector((0, -0.14, 0.30)) * horn1 / 0.62, p + Vector((0, -0.06, 0.72)) * horn1 / 0.62, p + Vector((0, 0.12, 1.0)) * horn1 / 0.62]
    c.add(sweep(pts, horn(0.165, 0.62), ring=13, samples=5, name='horn'), hornc, HEAD)
    if band:
        for t, r in ((0.07, 0.165), (0.20, 0.150)):
            path = [q for _, q in spline(pts, 8)]; i = int(t * len(path)); put(c.add(torus(r, 0.028, 'horn_band', seg=18, ring=6), band, HEAD), path[i], path[i + 1] - path[i - 1] if i else pts[1] - pts[0])
    if horn2: q = Vector((0, -0.52, 2.62)); c.add(sweep([q, q + Vector((0, -0.05, 0.6)) * horn2, q + Vector((0, 0.10, 1.1)) * horn2], horn(0.115, 0.62), ring=11, samples=4, name='horn'), hornc, HEAD)
    for s in (1, -1):
        ball_at(c, (0.17 * s, -1.03, 2.23), 0.042, 'mouth', HEAD, (1, 1, 1.3), 'nostril', seg=8, rings=6)
        c.add(sweep([(0.04 * s, -1.075, 2.085), (0.21 * s, -0.98, 2.09), (0.32 * s, -0.66, 2.14)], [0.014, 0.022, 0.008], ring=6, samples=4, name='mouth'), 'mouth', HEAD)
        e = Vector((0.36 * s, 0.10, 2.84)); d = Vector((0.55 * s, 0.05, 1)).normalized()
        c.add(sweep([e, e + d * 0.18, e + d * 0.36, e + d * 0.44], [0.075, 0.125, 0.085, 0.01], flat=0.55, up=(0.2 * s, -1, 0.2), ring=11, samples=4, name='ear'), 'skin', HEAD)
        c.add(sweep([e + d * 0.10 - Y * 0.055, e + d * 0.22 - Y * 0.065, e + d * 0.36 - Y * 0.04], [0.03, 0.065, 0.02], flat=0.4, up=(0.2 * s, -1, 0.2), ring=8, samples=3, name='ear_in'), 'crease', HEAD)
    new_eyes(c, (0.375, -0.44, 2.54), 0.14, 0.52, iris, big=0.80, lid=lid)


def firebox(c, at, n, r, bind, anchor, door='iron', rim='brass', fire='fire', bars=4):
    """The round door of the boiler with the fire behind its bars."""
    at = Vector(at); n, u, v = frame(n)
    turned(c, at - n * 0.10, n, [(r * 1.0, 0), (r * 1.14, 0.03), (r * 1.14, 0.11), (r * 0.98, 0.15), (r * 0.78, 0.12)], door, bind, anchor, seg=22, name='door')
    put(c.add(orb(r * 0.82, 'fire', seg=18, rings=6, scale=(1, 1, 0.10)), fire, bind, anchor=anchor), at + n * 0.01, n)
    for k in range(bars):
        x = ((k + 0.5) / bars * 2 - 1) * r * 0.80; h = math.sqrt(max(0, (r * 0.80) ** 2 - x * x)); c.add(sweep([at + n * 0.045 + u * x - v * h, at + n * 0.045 + u * x + v * h], r * 0.075, ring=6, samples=1, name='bar'), door, bind, anchor=anchor)
    put(c.add(torus(r * 1.08, r * 0.09, 'ring', seg=24, ring=6), rim, bind, anchor=anchor), at + n * 0.03, n)


def catcher(c, at, w, h, d, n, color, bind, anchor=None, rim=None):
    """The plough in front of an engine: bars that meet in the middle."""
    at = Vector(at); top = [at + Vector((x * w, abs(x) * d, 0)) for x in (-1, 0, 1)]; low = [at + Vector((x * w * 1.12, abs(x) * d * 1.05 - d * 0.75, -h)) for x in (-1, 0, 1)]
    for row, r in ((top, 0.045), (low, 0.05)):
        for a, b in ((0, 1), (1, 2)): c.add(sweep([row[a], row[b]], r, ring=7, samples=1, name='rail'), rim or color, bind, anchor=anchor)
    for k in range(n):
        x = k / (n - 1) * 2 - 1; i = 0 if x < 0 else 1; t = (x + 1) if i == 0 else x
        c.add(sweep([top[i].lerp(top[i + 1], t), low[i].lerp(low[i + 1], t)], 0.034, ring=6, samples=1, name='slat'), color, bind, anchor=anchor)


def chugling(c):
    colors(c, skin='#d5513c', belly='#f7e3c0', iron='#3c4048', brass='#f2c454', steel='#c5ccd2', red='#f7e3c0', ivory='#f8ecd2', mouth='#52241f', light='#fff0a8', cheek='#f3927a')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#4b7fae', big=0.76)
    ball_at(c, (0, -0.66, 0.46), 0.42, 'belly', BLOB, (1.05, 0.86, 0.72), 'muzzle', seg=18, rings=11)
    mouth(c, (0, -1.03, 0.36), 0.12, 'mouth', BLOB)
    for s in (1, -1): ball_at(c, (0.13 * s, -1.01, 0.56), 0.036, 'mouth', BLOB, name='nostril', seg=7, rings=5)
    c.add(sweep([(0, -0.94, 0.70), (0, -1.10, 0.90), (0, -1.06, 1.14), (0, -0.98, 1.24)], horn(0.13, 0.6), ring=12, samples=4, name='horn'), 'ivory', BLOB)
    for z in (0.26, 1.26): girdle(c, (0, 0.02, z), 0.050, 'brass', 'near:Head,Body,Head2', n=26, flat=0.6, rivets='brass', size=0.028)
    stack(c, (0, 0.06, 1.62), (0, 0.06, 1), 0.52, 'near:Head3,Head2', (0, 0.05, 1.6), tall=1.1)
    for s in (1, -1):
        e = Vector((0.50 * s, 0.16, 1.44)); d = Vector((0.8 * s, 0.05, 0.8)).normalized()
        c.add(sweep([e, e + d * 0.22, e + d * 0.44, e + d * 0.54], [0.09, 0.16, 0.11, 0.01], flat=0.55, up=(0.2 * s, -1, 0.2), ring=11, samples=4, name='ear'), 'skin', 'near:Head2,Head3')
        c.add(sweep([e + d * 0.12 - Y * 0.07, e + d * 0.28 - Y * 0.085, e + d * 0.44 - Y * 0.05], [0.04, 0.085, 0.025], flat=0.4, up=(0.2 * s, -1, 0.2), ring=8, samples=3, name='ear_in'), 'belly', 'near:Head2,Head3')
        for y, R in ((-0.30, 0.25), (0.34, 0.30)): drive(c, (0.90 * s, y, R), (s, 0, 0), R, 'near:Body', color='red', spokes=6, thick=0.12)
        c.add(sweep([(0.99 * s, -0.32, 0.28), (0.99 * s, 0.34, 0.33)], 0.035, ring=6, samples=1, name='rod'), 'steel', 'near:Body')
        p, nn = c.surface((0, 0, 0.62), (0.80 * s, -0.42, 0)); ball_at(c, p, 0.10, 'cheek', BLOB, (1.1, 0.8, 0.3), 'cheek', d=(0.80 * s, -0.42, 0))
    lamp(c, (0, -0.84, 1.36), (0, -1, 0.12), 0.13, 'near:Head2,Head3')
    c.add(sweep([(0, 0.80, 0.58), (0, 1.04, 0.62), (0.03, 1.18, 0.44)], [0.07, 0.05, 0.035], ring=7, name='tail'), 'skin', 'near:Body'); ball_at(c, (0.03, 1.19, 0.40), 0.085, 'iron', 'near:Body', (0.8, 0.8, 1.3), 'tuft')


def boilhorn(c):
    colors(c, skin='#c2442f', belly='#f0d8b0', iron='#3a3e46', brass='#f0be4c', steel='#c5ccd2', ivory='#f6e9cc', mouth='#45201c', crease='#f0c9a0', leaf='#3a3e46', vein='#5a606a', fire='#ff9a2e', red='#f0d8b0')
    rhino(c, 1.02, '#4b7fae', horn1=0.52, horn2=0.0)
    girdle(c, (0, 0.05, 1.76), 0.050, 'brass', BACKB, n=24, rivets='brass', size=0.03, lift=0.04, limit=0.55)
    girdle(c, (0, 0.05, 1.00), 0.050, 'brass', BACKB, n=24, rivets='brass', size=0.03, lift=0.05)
    firebox(c, (0, -0.50, 1.40), (0, -1, 0.04), 0.25, TORSO, (0, -0.1, 1.45))
    stack(c, (0, 0.50, 1.80), (0, 0.42, 1), 0.56, BACKB, AN, tall=1.35)
    for s, side in ((1, 'L'), (-1, 'R')):
        put(c.add(torus(0.245, 0.05, 'cuff', seg=18, ring=7), 'brass', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (1.12 * s, 0.17, 1.83), X)
        nut(c, (0.60 * s, 0.05, 2.46), (s, 0, 0), 0.08, 0.06, 'brass', HEAD)
    c.add(sweep([(0.30, 0.44, 1.60), (0.48, 0.56, 1.30), (0.40, 0.52, 1.06)], 0.045, ring=7, name='pipe'), 'brass', BACKB, anchor=AN)
    c.add(sweep([(-0.30, 0.44, 1.60), (-0.48, 0.56, 1.30), (-0.40, 0.52, 1.06)], 0.045, ring=7, name='pipe'), 'brass', BACKB, anchor=AN)


def railceros(c):
    colors(c, skin='#8f2f2b', belly='#e6c79c', iron='#2f343c', brass='#eab544', steel='#cdd5da', ivory='#dfe5e8', mouth='#2c1414', crease='#dcae88', leaf='#2f343c', vein='#50565f', fire='#ff9a2e', red='#d8432e', light='#fff0a8')
    rhino(c, 1.12, '#ffb02e', horn1=0.70, horn2=0.0, lid='skin', band='brass')
    for z in (1.02, 1.78): girdle(c, (0, 0.05, z), 0.058, 'brass', BACKB, n=24, rivets='steel', size=0.034, lift=0.05, limit=0.60)
    firebox(c, (0, -0.55, 1.42), (0, -1, 0.04), 0.27, TORSO, (0, -0.1, 1.45), bars=5)
    lamp(c, (0, -0.42, 2.98), (0, -1, 0.10), 0.16, HEAD)
    catcher(c, (0, -0.94, 1.96), 0.30, 0.30, 0.36, 7, 'iron', HEAD, rim='red')
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95)
        ball_at(c, (0.62 * s, 0.15, 1.92), 0.31, 'iron', B, (1, 1, 0.9), 'socket', anchor=an, seg=16, rings=10)
        drive(c, (0.82 * s, 0.13, 2.04), (0.85 * s, -0.20, 0.62), 0.42, B, an)
        for x in (1.02, 1.44): put(c.add(torus(0.245, 0.045, 'cuff', seg=18, ring=7), 'steel', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (x * s, 0.17, 1.83), X)
        c.add(sweep([(1.02 * s, 0.17, 2.10), (1.44 * s, 0.17, 2.10)], 0.035, ring=6, samples=1, name='rod'), 'steel', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83))
        stack(c, (0.30 * s, 0.52, 1.86), (0.28 * s, 0.38, 1), 0.44, BACKB, AN, tall=1.5, seg=14)
    for k in range(4): z = 1.86 - 0.24 * k; p, nn = c.surface((0, 0.2, z), (0, 1, 0.1)); put(c.add(block(0.20, 0.09, 0.10, 'sleeper', 0.10), 'iron' if k % 2 else 'steel', BACKB, anchor=p), p - nn * 0.03, nn)


def piston(c, a, b, r, bind, anchor, tube='steel', sleeve='brass'):
    a, b = Vector(a), Vector(b); d = (b - a)
    turned(c, a, d, [(r, 0), (r * 1.15, d.length * 0.03), (r * 1.15, d.length * 0.08), (r, d.length * 0.10), (r, d.length * 0.52), (r * 1.15, d.length * 0.54), (r * 1.15, d.length * 0.60), (r * 0.5, d.length * 0.62)], sleeve, bind, anchor, seg=12, name='cylinder')
    c.add(sweep([a + d * 0.55, b], r * 0.48, ring=8, samples=1, name='rod'), tube, bind, anchor=anchor); ball_at(c, b, r * 0.85, sleeve, bind, name='pin', anchor=anchor, seg=9, rings=6)


def steamoceros(c):
    colors(c, skin='#4a5560', belly='#d2b48c', iron='#262b33', brass='#e9b13e', steel='#cdd5da', ivory='#e9edf0', mouth='#16181c', crease='#8f7560', leaf='#262b33', vein='#50565f', fire='#ff8a24', red='#cf3a2a', light='#fff0a8', cream='#f4ead2', ink='#26221f')
    rhino(c, 1.18, '#ff9a2e', horn1=0.86, horn2=0.0, lid='skin', band='brass', muzzle=1.04)
    for z in (1.02, 1.80): girdle(c, (0, 0.05, z), 0.065, 'red', BACKB, n=24, rivets='brass', size=0.038, lift=0.06, limit=0.64)
    firebox(c, (0, -0.60, 1.30), (0, -1, 0.02), 0.27, TORSO, (0, -0.1, 1.45), bars=5)
    for x in (-0.25, 0.25): dial(c, (x, -0.50, 1.72), (x * 0.8, -1, 0.25), 0.14, TORSO, (x, -0.1, 1.65), ticks=8, h=0.9, m=0.2, hands='red', seg=16)
    c.add(sweep([(0, -0.62, 2.66), (0, -0.34, 3.00), (0, 0.10, 3.10), (0, 0.44, 2.88)], [0.09, 0.15, 0.16, 0.09], flat=0.35, up=(0, -0.6, 0.8), ring=10, samples=5, name='crest'), 'red', HEAD)
    lamp(c, (0, -0.40, 3.10), (0, -1, 0.10), 0.17, HEAD)
    catcher(c, (0, -0.96, 1.96), 0.34, 0.34, 0.40, 9, 'iron', HEAD, rim='brass')
    # a boiler lies across the back under the chimneys
    turned(c, (-0.62, 0.66, 1.80), X, [(0.20, 0), (0.32, 0.05), (0.33, 0.10), (0.33, 1.14), (0.32, 1.19), (0.20, 1.24)], 'iron', BACKB, AN, seg=20, name='boiler')
    for x in (-0.50, -0.17, 0.17, 0.50): put(c.add(torus(0.335, 0.030, 'hoop', seg=20, ring=6), 'brass', BACKB, anchor=AN), (x, 0.66, 1.80), X)
    stack(c, (0, 0.70, 2.06), (0, 0.22, 1), 0.58, BACKB, AN, tall=1.45)
    for s, side in ((1, 'L'), (-1, 'R')):
        stack(c, (0.44 * s, 0.70, 2.04), (0.22 * s, 0.24, 1), 0.40, BACKB, AN, tall=1.35, seg=14)
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95)
        ball_at(c, (0.62 * s, 0.15, 1.92), 0.33, 'iron', B, (1, 1, 0.9), 'socket', anchor=an, seg=16, rings=10)
        drive(c, (0.86 * s, 0.12, 2.06), (0.85 * s, -0.24, 0.60), 0.48, B, an, spokes=9)
        Ba = 'near:LowerArm.' + side; ana = (1.25 * s, 0.17, 1.83)
        for x in (1.00, 1.46): put(c.add(torus(0.255, 0.05, 'cuff', seg=18, ring=7), 'red', Ba, anchor=ana), (x * s, 0.17, 1.83), X)
        for e in (1, -1): piston(c, (0.96 * s, 0.17 + 0.20 * e, 2.04), (1.50 * s, 0.17 + 0.20 * e, 2.04), 0.055, Ba, ana)


def colossteam(c):
    colors(c, skin='#23272f', belly='#8f2a22', iron='#14171c', brass='#f5bf42', steel='#dbe2e6', ivory='#f5bf42', mouth='#0c0d10', crease='#c23424', leaf='#c23424', vein='#f5bf42', fire='#ffa22c', red='#d23a26', light='#fff4bc', cream='#f6ecd2', ink='#26221f')
    rhino(c, 1.26, '#ffc53a', horn1=1.05, horn2=0.0, lid='skin', band='steel', muzzle=1.08)
    for z in (1.02, 1.82): girdle(c, (0, 0.05, z), 0.075, 'brass', BACKB, n=26, rivets='red', size=0.045, lift=0.07, limit=0.68)
    firebox(c, (0, -0.66, 1.42), (0, -1, 0.02), 0.34, TORSO, (0, -0.1, 1.45), bars=6)
    c.add(sweep([(0, -0.62, 2.68), (0, -0.34, 3.02), (0, 0.10, 3.12), (0, 0.46, 2.90)], [0.10, 0.18, 0.19, 0.10], flat=0.35, up=(0, -0.6, 0.8), ring=10, samples=5, name='crest'), 'brass', HEAD)
    lamp(c, (0, -0.42, 3.14), (0, -1, 0.08), 0.21, HEAD)
    catcher(c, (0, -0.98, 1.96), 0.40, 0.40, 0.46, 11, 'brass', HEAD, rim='red')
    turned(c, (-0.80, 0.72, 1.78), X, [(0.22, 0), (0.38, 0.06), (0.40, 0.12), (0.40, 1.48), (0.38, 1.54), (0.22, 1.60)], 'skin', BACKB, AN, seg=22, name='boiler')
    for x in (-0.66, -0.24, 0.24, 0.66): put(c.add(torus(0.405, 0.036, 'hoop', seg=22, ring=6), 'brass', BACKB, anchor=AN), (x, 0.72, 1.78), X)
    for s in (1, -1): put(c.add(torus(0.24, 0.05, 'end', seg=18, ring=6), 'red', BACKB, anchor=AN), (0.80 * s, 0.72, 1.78), X)
    stack(c, (0, 0.78, 2.10), (0, 0.16, 1), 0.74, BACKB, AN, tall=1.45, rim='brass')
    for s, side in ((1, 'L'), (-1, 'R')):
        stack(c, (0.40 * s, 0.78, 2.08), (0.16 * s, 0.18, 1), 0.46, BACKB, AN, tall=1.60, seg=14); stack(c, (0.70 * s, 0.76, 2.02), (0.36 * s, 0.18, 1), 0.36, BACKB, AN, tall=1.45, seg=12)
        # the whistle beside the great chimney
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95)
        ball_at(c, (0.64 * s, 0.15, 1.92), 0.36, 'iron', B, (1, 1, 0.9), 'socket', anchor=an, seg=16, rings=10)
        d = Vector((0.85 * s, -0.26, 0.58)); drive(c, (0.90 * s, 0.10, 2.08), d, 0.56, B, an, spokes=10, rim='brass', thick=0.12)
        Ba = 'near:LowerArm.' + side; ana = (1.25 * s, 0.17, 1.83)
        c.add(sweep([(0.98 * s, 0.17, 1.83), (1.10 * s, 0.17, 1.83), (1.46 * s, 0.17, 1.83), (1.58 * s, 0.17, 1.83)], [0.26, 0.32, 0.32, 0.27], ring=16, samples=2, name='sleeve'), 'red', Ba, anchor=ana)
        for x in (1.04, 1.52): put(c.add(torus(0.305, 0.045, 'cuff', seg=20, ring=7), 'brass', Ba, anchor=ana), (x * s, 0.17, 1.83), X)
        for k in range(4): a = k / 4 * TAU + TAU / 8; piston(c, (1.00 * s, 0.17 + 0.33 * math.cos(a), 1.83 + 0.33 * math.sin(a)), (1.56 * s, 0.17 + 0.33 * math.cos(a), 1.83 + 0.33 * math.sin(a)), 0.050, Ba, ana)
        put(c.add(torus(0.245, 0.05, 'anklet', seg=16, ring=6), 'brass', 'near:LowerLeg.%s,Foot.%s' % (side, side)), (0.35 * s, 0.04, 0.38), Z)
        c.add(sweep([(0.32 * s, -0.94, 2.32), (0.42 * s, -0.60, 2.44), (0.52 * s, -0.20, 2.46)], [0.02, 0.035, 0.02], ring=6, name='line'), 'brass', HEAD)


# ================================================================================================ birds that live in clocks
def roof(c, at, up, size, bind, anchor=None, tiles='roof', edge='edge', deep=1.0, rows=3, pitch=0.86, ridge=None):
    """A gabled roof worn as a hat: two slopes of shingles with carved edges, gable to the front."""
    at = Vector(at); up = Vector(up).normalized(); f = Vector((0, -1, 0)); f = (f - up * f.dot(up)).normalized(); r = f.cross(up) * -1
    top = at + up * size * pitch
    for s in (1, -1):
        d = (r * s * 1.0 - up * pitch); L = d.length * size; d.normalize(); nn = (r * s * pitch + up).normalized()
        for k in range(rows):
            a = top + d * L * (k / rows) * 1.0 + nn * size * 0.03 * k * 0.4; w, th = L / rows * 0.60, size * 0.075
            m = Matrix((f, d, nn)).transposed().to_4x4(); m.translation = a + d * L / rows * 0.5; ob = block(size * 0.62 * deep, w, th, 'shingle', 0.06); ob.matrix_world = m @ Matrix.Rotation(-0.10, 4, 'X'); c.add(ob, tiles if k % 2 == 0 else edge + '2', bind, anchor=anchor)
        for q in (1, -1): e = f * size * 0.66 * deep * q; c.add(sweep([top + e, top + e + d * L * 1.06], size * 0.055, flat=1.0, ring=6, samples=1, name='board'), edge, bind, anchor=anchor)
    c.add(sweep([top + f * size * 0.72 * deep + up * size * 0.04, top - f * size * 0.72 * deep + up * size * 0.04], size * 0.075, ring=7, samples=1, name='ridge'), ridge or edge, bind, anchor=anchor)
    return top, f


def pendulum(c, pts, r, bind, anchor=None, rod='brass', disc='brass', mark='spark', face=FRONT, back=True, ring=0.026):
    """A tail that is a pendulum: a rod and a heavy round bob."""
    c.add(sweep(pts, ring, ring=7, samples=4, name='rod'), rod, bind, anchor=anchor)
    end = Vector(pts[-1]); n = Vector(face).normalized()
    turned(c, end - n * r * 0.22, n, [(r * 0.72, 0), (r, r * 0.16), (r, r * 0.28), (r * 0.72, r * 0.44)], disc, bind, anchor, seg=20, name='bob')
    for e in (1, -1): lay(c.add(bolt(r * 1.10, r * 0.62, r * 0.10), mark, bind, anchor=anchor), end + n * r * 0.24 * e - Z * r * 0.42, Z.cross(n).normalized() * -e, Z, n * e)


def beak(c, at, size, bind, color='orange', open_=0.22, thin=0.62, inside='red'):
    at = Vector(at)
    c.add(sweep([at + Z * size * 0.06, at + Vector((0, -size * 0.6, size * (0.10 + open_ * 0.4))), at + Vector((0, -size * 1.15, size * (0.02 + open_ * 0.3)))], horn(size * 0.32, 0.62), flat=thin, up=Z, ring=10, samples=4, name='beak'), color, bind)
    c.add(sweep([at - Z * size * 0.10, at + Vector((0, -size * 0.5, -size * (0.14 + open_ * 0.4))), at + Vector((0, -size * 0.92, -size * (0.12 + open_ * 0.7)))], horn(size * 0.25, 0.62), flat=thin, up=Z, ring=10, samples=4, name='beak'), color, bind)
    if inside: ball_at(c, at + Vector((0, -size * 0.26, -size * 0.02)), size * 0.20, inside, bind, (0.9, 1.6, 0.8), 'tongue')


def cone_weight(c, at, size, bind, anchor, top):
    """A weight in the shape of a pine cone on its chain."""
    at, top = Vector(at), Vector(top); c.add(sweep([top, at], 0.016, ring=5, samples=2, name='chain'), 'brass', bind, anchor=anchor)
    turned(c, at, DOWN, [(size * 0.12, 0), (size * 0.40, size * 0.10), (size * 0.34, size * 0.30), (size * 0.46, size * 0.36), (size * 0.38, size * 0.62), (size * 0.44, size * 0.68), (size * 0.28, size * 0.98), (size * 0.32, size * 1.04), (size * 0.06, size * 1.40)], 'wood', bind, anchor, seg=10, name='cone')


def tickoo(c):
    colors(c, skin='#ffd658', cream='#fff4d2', roof='#8b4a2b', edge='#e9c08a', edge2='#a35a34', orange='#f58a34', red='#d8483a', brass='#eab545', ink='#4a2d20', spark='#3f7fd8', wood='#8b4a2b', cheek='#f7a35e', leaf='#6fa845')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#8a4a1c', big=0.76)
    c.scale((0.84, 0.92, 1.0), (0, 0, 1.0), ids=c.pick(fn=lambda p, i: p.z > 1.16 and p.y > -0.75))
    beak(c, (0, -0.86, 0.70), 0.32, BLOB)
    dial(c, (0, -0.86, 0.27), (0, -1, 0.02), 0.20, 'near:Body,Head', ticks=12, h=0.92, m=0.13, bold=1.2)
    top, f = roof(c, (0, 0.02, 1.13), (0, 0.04, 1), 1.04, 'near:Head3,Head2', (0, 0, 1.5), deep=1.02)
    heart(c, top + f * 0.98 - Z * 0.10, FRONT, 0.13, 'red', 'near:Head3,Head2', (0, 0, 1.5))
    for s in (1, -1):
        ball_at(c, c.surface((0, 0, 0.46), (0.72 * s, -0.56, 0))[0], 0.11, 'cheek', BLOB, (1.2, 0.8, 0.3), 'cheek', d=(0.72 * s, -0.56, 0))
        for k in range(3): c.add(sweep([(0.80 * s, 0.0 + 0.10 * k, 0.80 - 0.07 * k), (1.12 * s, 0.06 + 0.14 * k, 0.66 - 0.14 * k), (1.30 * s, 0.16 + 0.18 * k, 0.42 - 0.14 * k)], feather(0.17), flat=0.3, up=(0.4 * s, -0.8, 0.5), ring=9, name='wing'), 'skin' if k != 1 else 'orange', 'near:Head')
        for k in (-1, 0, 1): c.add(sweep([(0.34 * s, -0.36, 0.06), ((0.34 + 0.10 * k) * s, -0.66, 0.05), ((0.34 + 0.16 * k) * s, -0.82, 0.03)], [0.07, 0.055, 0.03], ring=7, samples=3, name='toe'), 'orange', 'near:Body')
    c.add(sweep([(0, 0.72, 0.62), (0, 0.98, 0.56)], [0.10, 0.05], ring=8, samples=2, name='tail'), 'skin', 'near:Body')
    pendulum(c, [(0, 0.90, 0.62), (0, 1.12, 0.54), (0.10, 1.22, 0.30)], 0.20, 'near:Body', (0, 0.8, 0.6), face=(0, 1, 0.1))


def clock_bird(c, big=1.0, face='back'):
    bird_body(c); quill(c)
    for i in range(len(c.v)):   # the square root of the old bill goes back into the head
        p = c.v[i]
        if p.z > 1.98 and p.y < -0.26 and abs(p.x) < 0.50: c.v[i] = Vector((p.x * 0.9, -0.26 + (p.y + 0.26) * 0.08, p.z))
    c.refresh()
    ball_at(c, (0, -0.32, 2.27), 0.34, face, HEAD, (1.05, 0.92, 0.82), 'chin', seg=18, rings=11)
    if big != 1.0: c.scale((big, big * 0.99, 1.0 + (big - 1) * 0.5), (0, 0.2, 1.4), bones=['Torso', 'Abdomen'])


def clockoo(c):
    colors(c, back='#e9b23c', white='#fff2cc', cream='#fff6dc', roof='#7d4128', edge='#edc78f', edge2='#97512f', orange='#ef7f2f', red='#d2402f', brass='#f3c552', ink='#43281c', spark='#2f74d0', dark='#8a4a2a', feet='#ef7f2f', wood='#7d4128', blue='#fff2cc')
    clock_bird(c); bird_eyes(c, '#7c3f1a')
    beak(c, (0, -0.60, 2.32), 0.36, HEAD)
    dial(c, (0, -0.37, 1.52), (0, -1, 0.04), 0.26, TORSO, (0, -0.1, 1.5), h=0.92, m=0.13)
    top, f = roof(c, (0, 0.02, 2.58), (0, 0.05, 1), 0.72, HEAD, deep=0.95)
    heart(c, top + f * 0.60 - Z * 0.09, FRONT, 0.10, 'red', HEAD)
    for s, side in ((1, 'L'), (-1, 'R')):
        wing(c, s, side, 7, 0.76, ('dark', 'back', 'back'), second='white')
        cone_weight(c, (0.72 * s, -0.06, 2.28), 0.16, HEAD, None, (0.70 * s, -0.04, 2.60))
    tail_fan(c, 5, 0.46, 'dark', 'back')
    pendulum(c, [(0, 0.40, 1.00), (0, 0.78, 0.86), (0.06, 1.00, 0.56)], 0.20, HIPS, (0, 0.4, 0.95), face=(0, 1, 0.35))


def pendulark(c):
    colors(c, back='#8f4a2f', white='#fbe6bd', cream='#fff2d2', orange='#f29a35', red='#d2402f', brass='#f3c552', ink='#3c2219', spark='#2f8be0', dark='#5a2c20', feet='#f29a35', gold='#f3c552', blue='#fbe6bd', roof='#5a2c20', edge='#f3c552', edge2='#73392a', teal='#e8b65a', wood='#5a2c20')
    clock_bird(c, 1.06); bird_eyes(c, '#e08a22')
    beak(c, (0, -0.60, 2.32), 0.40, HEAD, open_=0.12, inside=None)
    # a lark's crest of clock hands
    for k, (x, h) in enumerate(((0, 0.62), (0.16, 0.46), (-0.16, 0.46), (0.30, 0.30), (-0.30, 0.30))):
        d = Vector((x * 0.9, 0.55, 1)).normalized(); w = d.cross(Y).normalized() if abs(x) < 9 else X
        lay(c.add(bolt(h * 1.15, 0.20, 0.05), 'brass' if k else 'spark', HEAD), (x, 0.02 + 0.05 * k, 2.82 - abs(x) * 0.35), X, d, X.cross(d).normalized() * 1.0)
    dial(c, (0, -0.42, 1.54), (0, -1, 0.04), 0.32, TORSO, (0, -0.1, 1.5), h=0.83, m=0.05, seg=26)
    for s, side in ((1, 'L'), (-1, 'R')):
        wing(c, s, side, 8, 0.94, ('dark', 'back', 'gold'), second='teal')
        c.add(sweep([(0.34 * s, -0.38, 1.98), (0.52 * s, -0.10, 2.06), (0.42 * s, 0.30, 1.98)], 0.045, ring=7, name='chain'), 'brass', 'near:Torso,Neck', anchor=(0.4 * s, 0.1, 1.9))
        cone_weight(c, (0.40 * s, -0.42, 1.76), 0.17, 'near:Torso,Neck', (0.3 * s, -0.1, 1.85), (0.34 * s, -0.40, 1.98))
    c.add(sweep([(-0.34, -0.38, 1.98), (0, -0.47, 1.94), (0.34, -0.38, 1.98)], 0.045, ring=7, name='chain'), 'brass', 'near:Torso,Neck', anchor=(0, -0.1, 1.9))
    tail_fan(c, 7, 0.62, 'dark', 'gold')
    pendulum(c, [(0, 0.40, 1.04), (0, 0.90, 1.00), (0, 1.30, 0.62)], 0.30, HIPS, (0, 0.4, 0.95), face=(0, 1, 0.45), ring=0.034)


def bell(c, at, up, R, H, color, rim, bind, anchor=None, seg=26, cut=1.0):
    """A bell hanging from `at`, mouth down along -up."""
    d = -Vector(up).normalized()
    turned(c, at, d, [(R * 0.16, 0), (R * 0.44, H * 0.06), (R * 0.60, H * 0.16), (R * 0.66, H * 0.40), (R * 0.75, H * 0.66), (R * 0.90, H * 0.86), (R, H * 0.97), (R * 0.97, H), (R * 0.84, H * 0.97), (R * 0.5, H * 0.80)], color, bind, anchor, seg=seg, name='bell', sharp=50)
    for q, r in ((0.18, 0.61), (0.62, 0.74), (0.97, 1.0)): put(c.add(torus(R * r, R * 0.030, 'bell_ring', seg=seg, ring=6), rim, bind, anchor=anchor), Vector(at) + d * H * q, d)


def belfrook(c):
    colors(c, back='#2f3347', white='#6b7088', orange='#f0b13c', red='#e8583a', brass='#d99a3a', ink='#22202a', spark='#ffe25e', dark='#1c1e2c', feet='#f0b13c', gold='#f3c552', blue='#f3c552', teal='#59608a', cream='#fbecc4', wood='#1c1e2c')
    clock_bird(c, 1.08); bird_eyes(c, '#ffb52e', line='gold')
    # the grey face of a rook and its long bill
    c.add(sweep([(0, -0.46, 2.36), (0, -0.86, 2.36), (0, -1.16, 2.24), (0, -1.28, 2.14)], [0.17, 0.12, 0.06, 0.01], flat=0.8, up=Z, ring=12, samples=4, name='beak'), 'orange', HEAD)
    # it wears the bell of the tower
    bell(c, (0, 0.15, 2.06), (0, 0, 1), 1.0, 1.20, 'brass', 'gold', 'near:Torso,Abdomen,Hips', (0, 0.1, 1.5))
    for k in range(10):
        a = k / 10 * TAU; d = Vector((math.cos(a), math.sin(a), 0)); at = Vector((0, 0.15, 1.16)) + d * 0.80
        lay(c.add(bolt(0.17, 0.12, 0.05), 'spark', 'near:Torso,Abdomen,Hips', anchor=(0, 0.1, 1.5)), at, Z.cross(d) * -1, Z, d)
    dial(c, (0, -0.58, 1.60), (0, -1, 0.16), 0.24, 'near:Torso,Abdomen,Hips', (0, 0.1, 1.5), hands='red', h=0.97, m=0.03, seg=22)
    # a spire with four small ones on the head
    put(c.add(crystal(0.62, 0.20, facets=8, tip=0.72, base=1.15, name='spire'), 'dark', HEAD), (0, 0.06, 2.84), (0, 0.08, 1)); ball_at(c, (0, 0.115, 3.50), 0.065, 'gold', HEAD, name='finial')
    put(c.add(torus(0.24, 0.045, 'eaves', seg=8, ring=6), 'gold', HEAD), (0, 0.065, 2.90), (0, 0.08, 1))
    for k in range(4): a = k / 4 * TAU + TAU / 8; p = Vector((math.cos(a) * 0.33, 0.06 + math.sin(a) * 0.30, 2.76)); put(c.add(crystal(0.34, 0.075, facets=6, tip=0.72, base=1.1, name='spire'), 'dark', HEAD), p, (math.cos(a) * 0.25, math.sin(a) * 0.25 + 0.08, 1)); ball_at(c, p + Vector((math.cos(a) * 0.08, math.sin(a) * 0.08 + 0.03, 0.35)), 0.038, 'gold', HEAD, name='finial', seg=8, rings=5)
    for s, side in ((1, 'L'), (-1, 'R')):
        wing(c, s, side, 9, 1.02, ('dark', 'back', 'gold'), width=0.19, second='teal')
        for k in range(3): c.add(sweep([(0.42 * s, -0.02, 2.62 - 0.09 * k), (0.68 * s, 0.24, 2.66 - 0.14 * k), (0.84 * s, 0.56, 2.58 - 0.20 * k)], horn(0.085), flat=0.5, up=(s, 0, 0.4), ring=7, name='plume'), 'teal' if k == 1 else 'dark', HEAD)
    tail_fan(c, 7, 0.70, 'dark', 'teal')
    pendulum(c, [(0, 0.36, 0.98), (0, 0.66, 0.74), (0, 0.84, 0.44)], 0.19, HIPS, (0, 0.4, 0.95), face=(0, 1, 0.5), ring=0.05, disc='gold', mark='red')


def chronarch(c):
    colors(c, back='#f4ead2', white='#fffaf0', orange='#f0a92c', red='#2f5fc4', brass='#f2c044', ink='#1d2a56', spark='#2f5fc4', dark='#24346e', feet='#f0a92c', gold='#f2c044', blue='#f2c044', teal='#3f62b8', cream='#fffaf0', wood='#24346e', gem='#ff6a4a')
    clock_bird(c, 1.12); bird_eyes(c, '#3f8cf0', line='gold')
    bill(c, (0, -0.46, 2.36), 0.62, 0.20, HEAD, ['gold', 'orange'], droop=0.35, gape=False)
    ruff_ = [('gold', 0.50, 0.17), ('dark', 0.42, 0.13)]
    for j, (col, L, w) in enumerate(ruff_):
        for k in range(14): a = (k + 0.5 * j) / 14 * TAU; d = Vector((math.cos(a), math.sin(a), 0)); p = Vector((d.x * 0.34, 0.05 + d.y * 0.32, 2.06 + 0.05 * j)); c.add(sweep([p, p + d * L * 0.6 - Z * L * 0.28, p + d * L * 0.80 - Z * L * 0.80], feather(w * 0.72), flat=0.25, up=d + Z, ring=6, samples=2, name='collar'), col, 'near:Torso,Neck', anchor=(0, 0.1, 1.9))
    dial(c, (0, -0.44, 1.44), (0, -1, 0.04), 0.30, TORSO, (0, -0.1, 1.5), h=0.985, m=0.0, seg=26)
    # the great dial on the back, held by four arms of gold
    o = Vector((0, 0.74, 2.06)); R = 1.34; an = AN
    for r, t, col in ((R, 0.065, 'gold'), (R * 0.72, 0.040, 'gold'), (R * 0.86, 0.055, 'dark')): put(c.add(torus(r, t, 'halo', seg=44, ring=8), col, BACKB, anchor=an), o, Y)
    for k in range(12):
        a = k / 12 * TAU; d = Vector((math.sin(a), 0, math.cos(a)))
        if k % 3 == 0:
            lay(c.add(outline([(-0.11, 0), (0, -0.16), (0.11, 0), (0, 0.38)], 0.10, 'hour', bevel=0.02), 'gem' if k == 0 else 'gold', BACKB, anchor=an), o + d * (R + 0.06), Vector((math.cos(a), 0, -math.sin(a))), d, FRONT)
        else: ball_at(c, o + d * R, 0.095, 'gold', BACKB, (1, 0.8, 1), 'hour', anchor=an, seg=10, rings=7)
        c.add(sweep([o + d * R * 0.76, o + d * R * 0.96], 0.030 if k % 3 else 0.045, ring=6, samples=1, name='stroke'), 'white', BACKB, anchor=an)
    for ang, L, w in ((-0.62, 0.92, 0.26), (0.80, 1.22, 0.22)):
        d = Vector((math.sin(ang), 0, math.cos(ang))); lay(c.add(bolt(L, w, 0.06), 'spark', BACKB, anchor=an), o - Y * 0.10, Vector((math.cos(ang), 0, -math.sin(ang))), d, FRONT)
    ball_at(c, o - Y * 0.10, 0.12, 'gold', BACKB, name='pin', anchor=an)
    for k in range(4): a = k / 4 * TAU + TAU / 8; d = Vector((math.sin(a), 0, math.cos(a))); c.add(sweep([(d.x * 0.24, 0.40, 1.62 + d.z * 0.3), o + d * 0.52 + Y * 0.06, o + d * R * 0.72], [0.07, 0.05, 0.045], ring=7, samples=4, name='strut'), 'gold', BACKB, anchor=an)
    # a crown of three hands
    for k, (x, h) in enumerate(((0, 0.66), (0.20, 0.44), (-0.20, 0.44))):
        d = Vector((x * 1.5, 0.12, 1)).normalized(); lay(c.add(bolt(h, 0.24, 0.06), 'gold', HEAD), (x, -0.10 + abs(x) * 0.4, 2.86 - abs(x) * 0.25), X if x == 0 else d.cross(Y).normalized() * 1, d, FRONT)
    put(c.add(torus(0.34, 0.045, 'circlet', seg=24, ring=6, scale=(1, 0.98, 1)), 'gold', HEAD), (0, 0.0, 2.82), (0, 0.12, 1)); put(c.add(gem(0.075, 'jewel', scale=(1, 0.7, 1.3)), 'gem', HEAD), (0, -0.355, 2.80), Z)
    for s, side in ((1, 'L'), (-1, 'R')):
        wing(c, s, side, 10, 1.20, ('dark', 'back', 'gold'), width=0.20, second='teal')
        for k in range(4): x = 0.95 + 0.22 * k; ball_at(c, (x * s, 0.02, 1.90), 0.055, 'gem' if k % 2 else 'gold', 'near:LowerArm.' + side if x > 1.1 else 'near:UpperArm.' + side, (1, 0.6, 1), 'stud', anchor=(min(x, 1.45) * s, 0.17, 1.83), seg=8, rings=6)
    tail_fan(c, 9, 0.92, 'dark', 'gold', w=0.15)
    pendulum(c, [(0, 0.40, 1.04), (0, 1.00, 1.02), (0, 1.52, 0.62)], 0.32, HIPS, (0, 0.4, 0.95), face=(0, 1, 0.45), ring=0.04, mark='spark')


HN, F, B = 'mon-blob-chicken', 'mon-big-frog', 'mon-big-birb'
DESIGNS = {
    'tincub': (HN, 'blob', tincub), 'keybruin': (F, 'big', keybruin), 'grizzlock': (F, 'big', grizzlock), 'ursprocket': (F, 'big', ursprocket), 'ursamaton': (F, 'big', ursamaton),
    'ohmlet': (HN, 'blob', ohmlet), 'coilusk': (F, 'big', coilusk), 'solenail': (F, 'big', solenail), 'dynamollusk': (F, 'big', dynamollusk), 'galvanaut': (F, 'big', galvanaut),
    'chugling': (HN, 'blob', chugling), 'boilhorn': (F, 'big', boilhorn), 'railceros': (F, 'big', railceros), 'steamoceros': (F, 'big', steamoceros), 'colossteam': (F, 'big', colossteam),
    'tickoo': (HN, 'blob', tickoo), 'clockoo': (B, 'big', clockoo), 'pendulark': (B, 'big', pendulark), 'belfrook': (B, 'big', belfrook), 'chronarch': (B, 'big', chronarch),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
