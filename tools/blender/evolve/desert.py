"""The four desert families (dex 112-131). Same tools and usage as designs.py:
python desert.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from designs import colors, cluster, ruff, flower, X, Y, Z, FRONT, BACK, UP, DOWN

TORSO = 'near:Torso,Abdomen'
HIPS = 'near:Hips'
HEAD = 'rigid:Head'


def hide(c, ids, at):
    """Tucks a piece of the body away inside it."""
    at = Vector(at)
    for i in ids: c.v[i] = at + (c.v[i] - at) * 0.02
    c.refresh()


def plume(c, root, path, r, base, tip, bind, cut=0.68, flat=1.0, up=(0, 0, 1), ring=10):
    """A bushy tail: a thick sweep whose end has another colour, with a jagged edge between the two."""
    pts = [Vector(root) + Vector(p) for p in path]
    prof = lambda t: r * (0.30 + 0.70 * math.sin(math.pi * min(1, t * 1.15) ** 0.85)) * (1 if t < 0.80 else max(0.0, (1 - t) / 0.20) ** 0.6)
    c.add(sweep(pts, prof, flat=flat, up=up, ring=ring, samples=7, name='tail'), base, bind, anchor=root)
    ends = spline(pts, 12)
    keep = [p for t, p in ends if t >= cut]
    c.add(sweep(keep, lambda u: prof(cut + (1 - cut) * u) * 1.05 + (0.012 if u < 0.97 else 0), flat=flat, up=up, ring=ring, samples=3, name='tail_tip'), tip, bind, anchor=root)
    a = keep[0]; d = (keep[1] - keep[0]).normalized(); s = d.orthogonal().normalized()
    for k in range(6):
        q = Matrix.Rotation(k / 6 * math.tau, 3, d) @ s
        w = prof(cut)
        c.add(sweep([a + q * w * 0.9 + d * r * 0.2, a + q * w * 0.99 - d * r * 0.25, a + q * w * 0.93 - d * r * 0.62], horn(r * 0.24), flat=0.4, up=q, ring=6, samples=3, name='tail_tooth'), tip, bind, anchor=root)


def ear(c, at, tip, w, outer, inner, bind, face=FRONT):
    # short-haired: the ear is a colour of its own (one shade off), so that the long coat of the body stops at it
    h = c.colors[outer]; outer = c.color('ear', h[:-2] + '%02x' % max(0, int(h[-2:], 16) - 2))
    at, tip = Vector(at), Vector(tip)
    mid = at.lerp(tip, 0.5) + (at - Vector((0, at.y, at.z - 0.3))).normalized() * w * 0.12
    c.add(sweep([at, mid, tip], leaf(w, 0.34), flat=0.34, up=face, ring=10, samples=6, name='ear'), outer, bind, anchor=at)
    f = Vector(face) * w * 0.24
    c.add(sweep([at + f * 0.7 + (tip - at) * 0.06, mid + f, at.lerp(tip, 0.88) + f * 0.5], leaf(w * 0.66, 0.36), flat=0.22, up=face, ring=8, samples=5, name='ear_in'), inner, bind, anchor=at)


def sun(c, at, normal, r, disc, ray, bind, n=8, depth=0.2, anchor=None, long=0.55):
    """A round boss with rays."""
    at, normal = Vector(at), Vector(normal).normalized()
    put(c.add(orb(r, 'sun', seg=16, rings=8, scale=(1, 1, depth)), disc, bind, anchor=anchor or at), at, normal)
    put(c.add(torus(r * 0.98, r * 0.14, 'sun_rim', seg=18, ring=6), ray, bind, anchor=anchor or at), at, normal)
    side = normal.orthogonal().normalized()
    for k in range(n):
        d = Matrix.Rotation(k / n * math.tau, 3, normal) @ side
        ln = r * long * (1.3 if k % 2 == 0 else 0.85)
        c.add(sweep([at + d * r * 0.95, at + d * (r + ln * 0.5), at + d * (r + ln)], horn(r * 0.26), flat=0.4, up=normal, ring=6, samples=2, name='ray'), ray, bind, anchor=anchor or at)


def bolt(c, at, d, length, w, color, bind, roll=0.0, anchor=None):
    put(c.add(lightning(length, w), color, bind, anchor=anchor or at), at, d, roll=roll)


def eyes(c, white_cell, at, r, bind, iris='#2a2330', glow=None, lid=None):
    """Bright eyes with a big round pupil and a glint, instead of the pack's sleepy grey ones."""
    colors(c, eyewhite='#fbf7ea', pupil='#231c26', iris=iris, glint='#ffffff')
    c.recolor('eyewhite', cells=[white_cell])
    c.recolor('pupil', cells=[(white_cell[0] - 2, white_cell[1])])
    for s in (1, -1):
        o = Vector((at[0] * s, at[1], at[2]))
        d = Vector((0.16 * s, -1, 0.02)).normalized()
        put(c.add(orb(r * 0.70, 'iris', seg=14, rings=6, scale=(1, 1, 0.26)), 'iris', bind), o + d * r * 0.86, d)
        put(c.add(orb(r * 0.46, 'pupil', seg=12, rings=6, scale=(1, 1, 0.24)), 'pupil', bind), o + d * r * 0.98, d)
        put(c.add(orb(r * 0.17, 'glint', seg=8, rings=5, scale=(1, 1, 0.4)), 'glint', bind), o + d * r * 1.03 + Vector((0.20 * r, 0, 0.26 * r)), d)


CAT_EYES = ((8, 0), (0.465, -0.685, 0.64), 0.255, 'rigid:Head')
DOG_EYES = ((6, 0), (0.57, -0.705, 0.715), 0.215, 'rigid:Head')
WIZ_EYES = ((6, 0), (0.57, -0.705, 0.76), 0.215, 'rigid:Head')
HARE_EYES = ((6, 0), (0.335, -0.325, 2.275), 0.165, HEAD)
REX_EYES = ((6, 0), (0.38, -0.315, 2.515), 0.168, HEAD)
APE_EYES = ((8, 0), (0.335, -0.335, 2.325), 0.165, HEAD)


# ================================================================================================ desert fox
def dunekit(c):
    colors(c, sand='#e2a653', cream='#f8e6bf', rose='#e8875c', brown='#7a4a2b', nose='#3a2622', teal='#3fb6b0')
    eyes(c, *CAT_EYES, iris='#8a4a22')
    c.recolor('sand', cells=[(0, 0)]); c.recolor('cream', cells=[(2, 0)]); c.recolor('cream', cells=[(4, 0)])
    c.recolor('nose', cells=[(2, 0)], fn=lambda p, i: p.y < -0.87 and abs(p.x) < 0.12 and p.z > 0.56)
    for s in (1, -1):
        ear(c, (0.50 * s, -0.08, 1.42), (1.10 * s, -0.02, 2.62), 0.44, 'sand', 'rose', 'rigid:Head3')
        for k in range(3):   # cheek fur
            z = 0.42 + k * 0.13
            c.add(sweep([(0.72 * s, -0.42, z), (0.95 * s, -0.36, z - 0.02), (1.12 * s, -0.24, z - 0.06 + k * 0.03)], horn(0.11), flat=0.5, up=FRONT, ring=6, name='cheek'), 'cream', 'rigid:Head')
        c.add(put(orb(0.09, 'brow', seg=8, rings=5, scale=(1.3, 0.4, 0.8)), (0.42 * s, -0.83, 1.02), Z), 'brown', 'rigid:Head')
    for k, (x, h) in enumerate([(0, 0.34), (0.13, 0.24), (-0.13, 0.24)]):
        c.add(sweep([(x, -0.42, 1.66), (x * 1.6, -0.56, 1.68 + h * 0.6), (x * 2.2, -0.50, 1.70 + h)], horn(0.09), ring=6, name='tuft'), 'cream', 'rigid:Head3')
    plume(c, (0, 0.66, 0.45), [(0, 0, 0), (0.18, 0.42, 0.06), (0.30, 0.72, 0.42), (0.16, 0.80, 0.95)], 0.31, 'sand', 'cream', 'near:Body,Head', cut=0.66)


def fox_body(c, sand, cream, brown, rose):
    """The hare's long-legged body turned into a desert fox: wide ears, a snout, socks."""
    BODY, LIGHT = (0, 0), (2, 0)
    c.recolor('sand', cells=[BODY])
    c.recolor('cream', cells=[LIGHT])
    face = c.island(lambda lo, hi, ce, ids: hi.y < -0.4 and abs(ce.x) < 0.05 and len(ids) < 150)
    hide(c, face, (0, -0.3, 2.1))
    for s, side in ((1, 'L'), (-1, 'R')):
        bones = ['Ear1.' + side, 'Ear2.' + side, 'Ear3.' + side]
        lo, hi, ce = c.bounds(c.pick(bones=bones, min_w=0.5))
        c.scale((2.2, 1.5, 1.0), (0.36 * s, ce.y, 2.5), bones=bones)
    # every ear stands: the hare's bent one is covered by the same new shell on both sides
    for s, side in ((1, 'L'), (-1, 'R')):
        ids = c.pick(bones=['Ear1.' + side, 'Ear2.' + side, 'Ear3.' + side], min_w=0.4)
        hide(c, ids, (0.22 * s, -0.12, 2.45))
        ear(c, (0.26 * s, -0.1, 2.5), (0.66 * s, 0.0, 3.62), 0.33, 'sand', 'rose', HEAD)
    c.recolor('brown', bones=['Foot.L', 'Foot.R', 'LowerLeg.L', 'LowerLeg.R'], cells=[BODY], fn=lambda p, i: p.z < 0.42)
    c.recolor('brown', cells=[BODY], fn=lambda p, i: abs(p.x) > 1.35)
    # snout
    c.add(sweep([(0, -0.32, 2.10), (0, -0.62, 2.05), (0, -0.92, 2.02), (0, -1.02, 2.02)], [0.27, 0.225, 0.13, 0.06], flat=0.82, up=Z, ring=12, samples=4, name='snout'), 'cream', HEAD)
    c.add(sweep([(0, -0.40, 2.20), (0, -0.66, 2.165), (0, -0.94, 2.09)], [0.17, 0.135, 0.07], flat=0.7, up=Z, ring=10, samples=4, name='snout_top'), 'sand', HEAD)
    c.add(put(orb(0.075, 'nose', seg=10, rings=7, scale=(1.15, 1, 0.85)), (0, -1.02, 2.075), Z), 'nose', HEAD)
    for s in (1, -1):
        for k in range(3):
            z = 2.16 - k * 0.13
            c.add(sweep([(0.42 * s, -0.2, z), (0.60 * s, -0.16, z - 0.03), (0.76 * s + 0.0, -0.06, z - 0.09)], horn(0.10), flat=0.45, up=FRONT, ring=6, name='cheek'), 'cream', HEAD)
    # white chest fur
    for k, (x, z, l) in enumerate([(0, 1.72, 0.36), (0.16, 1.76, 0.28), (-0.16, 1.76, 0.28), (0.08, 1.56, 0.28), (-0.08, 1.56, 0.28)]):
        at, n = c.surface((x, 0, z), FRONT)
        c.add(sweep([at + n * -0.05 + Z * 0.06, at + n * 0.07 - Z * l * 0.4, at + n * 0.05 - Z * l], leaf(0.12, 0.3), flat=0.4, up=FRONT, ring=7, name='chest'), 'cream', TORSO, anchor=at)


def duneflit(c):
    colors(c, sand='#dc9b45', cream='#f8e6bf', rose='#e07d55', brown='#6d4228', nose='#33211f', teal='#35a9a6', gold='#f1c04a')
    eyes(c, *HARE_EYES, iris='#8a4a22')
    fox_body(c, 'sand', 'cream', 'brown', 'rose')
    plume(c, (0, 0.34, 0.86), [(0, 0, 0), (0.12, 0.42, -0.10), (0.24, 0.80, 0.16), (0.16, 0.94, 0.66)], 0.25, 'sand', 'cream', HIPS)
    neck = Vector((0, 0.04, 1.93))
    put(c.add(torus(0.36, 0.10, 'scarf', seg=18, ring=8), 'teal', 'near:Torso,Neck', anchor=neck), neck, (0, -0.15, 1))
    c.add(sweep([(0.16, 0.36, 1.92), (0.30, 0.62, 1.85), (0.26, 0.92, 1.62), (0.40, 1.10, 1.52)], [0.11, 0.14, 0.13, 0.05], flat=0.2, up=(0, 0.2, 1), ring=8, name='scarf_tail'), 'teal', 'near:Torso,Neck', anchor=neck)


def miravix(c):
    colors(c, sand='#cf8a3e', cream='#fbeecb', rose='#3fb9bd', brown='#4e3350', nose='#2b1d25', teal='#2fc0bd', gold='#f3c14b', violet='#7a5aa6')
    eyes(c, *HARE_EYES, iris='#1f9aa0')
    fox_body(c, 'sand', 'cream', 'brown', 'rose')
    for s in (1, -1):
        plume(c, (0.05 * s, 0.34, 0.86), [(0, 0, 0), (0.34 * s, 0.40, -0.05), (0.66 * s, 0.66, 0.30), (0.72 * s, 0.72, 0.88)], 0.24, 'sand', 'teal', HIPS)
        # heat-haze markings on thighs and shoulders
        for z, x in ((0.98, 0.45), (1.62, 0.36)):
            at, n = c.surface((0.2 * s, 0.1, z), (s, -0.35, 0))
            put(c.add(torus(0.10, 0.026, 'swirl', seg=16, ring=6), 'teal', 'near', anchor=at), at + n * 0.005, n)
    at, n = c.surface((0, 0, 1.78), FRONT)
    put(c.add(gem(0.11, 'mirage_stone', scale=(1, 0.6, 1.35)), 'teal', TORSO, anchor=at), at + n * 0.08, Z)
    put(c.add(torus(0.13, 0.03, 'setting', seg=14, ring=6, scale=(1, 1.3, 1)), 'gold', TORSO, anchor=at), at + n * 0.05, n)
    neck = Vector((0, 0.04, 1.93))
    put(c.add(torus(0.36, 0.05, 'collar', seg=18, ring=8), 'gold', 'near:Torso,Neck', anchor=neck), neck, (0, -0.15, 1))
    put(c.add(gem(0.07, 'brow', scale=(0.8, 0.5, 1.3)), 'teal', HEAD), (0, -0.50, 2.56), Z)


def mirathane(c):
    miravix(c)
    colors(c, sand='#a9653a', cream='#fdf0d2', rose='#36c6c9', brown='#3b2b55', teal='#36d0c8')
    # a third tail, a mantle of silk and long ear tassels
    plume(c, (0, 0.36, 0.92), [(0, 0, 0), (0, 0.5, 0.05), (0, 0.80, 0.5), (0, 0.72, 1.15)], 0.24, 'sand', 'teal', HIPS)
    for s in (1, -1):
        for k in range(4):
            a = 0.15 + k * 0.42
            r0 = Vector((math.cos(a) * 0.40 * s, 0.05 + math.sin(a) * 0.34, 1.86))
            c.add(sweep([r0, r0 + Vector((0.20 * s * math.cos(a), 0.18 * math.sin(a) + 0.05, -0.22)), r0 + Vector((0.27 * s * math.cos(a), 0.26 * math.sin(a) + 0.12, -0.66 - 0.08 * k))], leaf(0.17, 0.45), flat=0.2, up=(math.cos(a) * s, math.sin(a), 0.2), ring=8, name='mantle'), 'violet', 'near:Torso,Neck', anchor=(0, 0.2, 1.8))
            c.add(sweep([r0 + Vector((0.23 * s * math.cos(a), 0.2 * math.sin(a) + 0.08, -0.42)), r0 + Vector((0.285 * s * math.cos(a), 0.27 * math.sin(a) + 0.13, -0.68 - 0.08 * k))], leaf(0.09, 0.6), flat=0.3, up=(math.cos(a) * s, math.sin(a), 0.2), ring=6, name='mantle_hem'), 'gold', 'near:Torso,Neck', anchor=(0, 0.2, 1.8))
        put(c.add(torus(0.10, 0.028, 'ear_ring', seg=14, ring=6), 'gold', HEAD), (0.52 * s, -0.1, 3.02), (0.8 * s, 0, 0.5))
        c.add(sweep([(0.30 * s, -0.46, 2.52), (0.44 * s, -0.46, 2.62), (0.62 * s, -0.36, 2.70)], horn(0.05), flat=0.5, up=FRONT, ring=6, name='brow_mark'), 'teal', HEAD)


def mirasolar(c):
    miravix(c)
    colors(c, sand='#f4dfae', cream='#fffaf0', rose='#f2a03c', brown='#c0713a', teal='#ffb52e', gold='#ffd25a', violet='#e2603a', nose='#4a2a22', aqua='#35c9c4')
    # a fan of tails that opens like a sunrise
    for k, a in enumerate((-0.95, 0.0, 0.95)):
        plume(c, (0, 0.38, 0.95), [(0, 0, 0), (0.40 * math.sin(a), 0.46, 0.10), (0.92 * math.sin(a), 0.70, 0.62), (1.05 * math.sin(a), 0.62, 1.25 + 0.25 * math.cos(a))], 0.23, 'sand', 'violet', HIPS, cut=0.72)
    # the sun disc it carries between the shoulders: small, so the view from behind stays open
    sun(c, (0, 0.62, 1.95), (0, 1, 0.15), 0.27, 'gold', 'teal', 'near:Torso,Neck', n=12, anchor=(0, 0.3, 1.8), long=0.7)
    ruff(c, (0, 0.06, 1.86), 0.40, 0.36, 0.15, 12, 'cream', 'near:Torso,Neck', tilt=0.05, anchor=(0, 0.1, 1.85))
    for s in (1, -1):
        c.add(sweep([(0.24 * s, -0.46, 2.52), (0.42 * s, -0.48, 2.66), (0.66 * s, -0.36, 2.82)], horn(0.06), flat=0.5, up=FRONT, ring=6, name='brow_mark'), 'violet', HEAD)
        for k in range(3):   # a tiara of small rays
            c.add(sweep([(0.06 * s + 0.11 * s * k, -0.42, 2.60), (0.08 * s + 0.15 * s * k, -0.48, 2.80 - 0.04 * k), (0.09 * s + 0.18 * s * k, -0.44, 3.02 - 0.11 * k)], horn(0.055), flat=0.6, up=FRONT, ring=6, name='tiara'), 'gold', HEAD)
        # flowing cuffs of light
        for z in (0.42,):
            put(c.add(torus(0.25, 0.05, 'anklet', seg=14, ring=6), 'gold', 'near:LowerLeg.' + ('L' if s > 0 else 'R'), anchor=(0.35 * s, 0.2, z)), (0.35 * s, 0.2, z), Z)


# ================================================================================================ stone lizard
def slab(w, d, h, name='slab', n=7, seed=0):
    """A flat, broken piece of layered rock lying on z = 0."""
    verts, faces = [], []
    for k in range(n):
        a = k / n * math.tau
        r = 0.86 + 0.16 * math.sin(k * 2.7 + seed) + 0.06 * math.sin(k * 5.1 + seed * 2)
        verts.append((math.cos(a) * w * r, math.sin(a) * d * r, 0))
    for k in range(n):
        x, y, _ = verts[k]
        verts.append((x * 0.93, y * 0.93, h))
    for k in range(n): faces.append((k, (k + 1) % n, n + (k + 1) % n, n + k))
    faces.append(tuple(range(n, 2 * n))); faces.append(tuple(reversed(range(n))))
    return mesh_obj(name, verts, faces, smooth_shade=False)


def mesa(c, at, normal, w, d, layers, bind, anchor=None, seed=0):
    """A small table mountain: slabs of alternating rock, each a little narrower."""
    at, normal = Vector(at), Vector(normal).normalized()
    h = 0.0
    for k, (color, thick, k_w) in enumerate(layers):
        put(c.add(slab(w * k_w, d * k_w, thick, n=8, seed=seed + k * 0.6), color, bind, anchor=anchor or at), at + normal * h, normal, roll=0.13 * k + seed)
        h += thick * 0.96
    return at + normal * h


def scutlet(c):
    colors(c, clay='#c8683c', pale='#f0cf9c', slate='#7d4a3a', band='#e2a468', nose='#4a2a22', green='#6f9a4a')
    eyes(c, *DOG_EYES, iris='#5d7d2f')
    c.recolor('clay', cells=[(0, 0)]); c.recolor('clay', cells=[(2, 0)]); c.recolor('pale', cells=[(2, 0)], fn=lambda p, i: p.z < 0.80)
    ears = c.island(lambda lo, hi, ce, ids: len(ids) == 42)
    hide(c, ears, (0, 0, 1.2))
    nose = c.island(lambda lo, hi, ce, ids: len(ids) == 117)
    c.scale((1.7, 1.15, 0.9), (0, -0.8, 0.42), ids=nose)
    for i in nose: c.paint[i] = 'pale'
    for s in (1, -1): c.add(put(orb(0.035, 'nostril', seg=6, rings=4), (0.12 * s, -0.97, 0.52), Z), 'nose', 'rigid:Head')
    # plates over head and back, like fallen slabs
    for k, (y, z, ny, w) in enumerate([(-0.42, 1.60, -0.45, 0.30), (0.02, 1.80, 0.05, 0.38), (0.48, 1.52, 0.7, 0.36), (0.76, 1.08, 1.3, 0.30)]):
        at, n = c.surface((0, 0, 1.0), (0, y, z - 1.0))
        mesa(c, at - n * 0.05, n, w, w * 0.8, [('slate', 0.10, 1.0), ('band', 0.07, 0.8), ('slate', 0.08, 0.62)], 'near', anchor=at, seed=k)
    for s in (1, -1):
        for k, (y, z) in enumerate([(-0.18, 1.46), (0.30, 1.30)]):
            at, n = c.surface((0, 0, 0.9), (0.9 * s, y, z - 0.9))
            c.add(sweep([at - n * 0.06, at + n * 0.20 + Z * 0.05, at + n * 0.40 + Z * 0.20], horn(0.13), ring=7, name='side_horn'), 'pale', 'near', anchor=at)
    c.add(sweep([(0, 0.62, 0.30), (0.10, 1.02, 0.14), (0.32, 1.36, 0.20), (0.44, 1.58, 0.38)], [0.32, 0.24, 0.14, 0.03], ring=10, name='tail'), 'clay', 'near:Body', anchor=(0, 0.7, 0.3))
    for k, (x, y, z, r) in enumerate([(0.05, 0.90, 0.44, 0.13), (0.18, 1.16, 0.36, 0.10)]):
        put(c.add(slab(r, r, 0.12, seed=k), 'slate', 'near:Body', anchor=(0, 0.7, 0.3)), (x, y, z - 0.05), (0.1, 0.5, 1))


def rex_body(c):
    """The dinosaur in canyon colours; its back fins become slabs of rock."""
    c.recolor('clay', cells=[(0, 0)]); c.recolor('clay', cells=[(2, 0)])
    eyes(c, *REX_EYES, iris='#d9951f')
    fins = c.island(lambda lo, hi, ce, ids: len(ids) == 57)
    hide(c, fins, (0, 0.1, 1.6))
    no_tongue(c)

    c.recolor('dark', cells=[(0, 0)], fn=lambda p, i: p.z < 0.28)
    c.recolor('dark', cells=[(0, 0)], fn=lambda p, i: abs(p.x) > 1.5)
    # a pale belly made of plates
    for k, z in enumerate((1.58, 1.36, 1.14, 0.94)):
        at, n = c.surface((0, 0, z), FRONT)
        c.add(put(orb(0.30 - 0.02 * abs(k - 1), 'belly', seg=14, rings=6, scale=(1.15, 0.36, 0.46)), at + n * -0.05, Z), 'pale', 'near:Torso,Abdomen,Hips', anchor=at)



def back_slabs(c, n, size, layers):
    for k in range(n):
        t = k / max(1, n - 1)
        z = lerp(2.05, 0.95, t)
        at, nn = c.surface((0, 0.15, z), (0, 1, 0.35 * (1 - t)))
        w = size * (0.75 + 0.5 * math.sin(math.pi * (0.25 + 0.6 * t)))
        mesa(c, at - nn * 0.05, nn + Z * 0.35, w, w * 0.6, layers, 'near:Torso,Abdomen,Hips', anchor=at, seed=k)


def stone_tail(c, r, length, color='clay', plates='slate'):
    root = Vector((0, 0.34, 0.82))
    pts = [root, root + Vector((0, 0.45, -0.32)), root + Vector((0.12, 0.45 + length * 0.4, -0.52)), root + Vector((0.34, 0.45 + length * 0.75, -0.42)), root + Vector((0.46, 0.45 + length, -0.12))]
    c.add(sweep(pts, [r, r * 0.84, r * 0.6, r * 0.36, r * 0.08], ring=12, samples=6, name='tail'), color, HIPS, anchor=root)
    path = spline(pts, 4)
    for k in range(3, len(path) - 2, 2):
        t, p = path[k]
        put(c.add(slab(r * 0.7 * (1 - t * 0.6), r * 0.5 * (1 - t * 0.6), r * 0.75, seed=k), plates, HIPS, anchor=root), p + Z * r * (0.80 - t * 0.6), (0, 0.55, 1))
    return pts


def gritjaw(c):
    colors(c, clay='#c9703c', pale='#efcb95', slate='#6f4034', band='#dd9d62', dark='#74392a', green='#6f9a4a', tooth='#fff3d8')
    rex_body(c)
    back_slabs(c, 4, 0.26, [('slate', 0.10, 1.0), ('band', 0.07, 0.8), ('slate', 0.09, 0.6)])
    stone_tail(c, 0.25, 0.75)
    at, n = c.surface((0, -0.2, 2.5), (0, -0.25, 1))
    mesa(c, at - n * 0.05, n, 0.33, 0.27, [('slate', 0.10, 1.0), ('band', 0.07, 0.82), ('slate', 0.08, 0.62)], HEAD)
    for s in (1, -1):
        c.add(sweep([(0.20 * s, -0.86, 1.92), (0.24 * s, -1.00, 2.00), (0.24 * s, -1.04, 2.16)], horn(0.06), ring=6, name='tusk'), 'tooth', HEAD)


def canyodon(c):
    colors(c, clay='#a3452f', pale='#f0c88e', slate='#5e362f', band='#e0a05f', dark='#5b2c26', green='#6f9a4a', tooth='#fff3d8', cream='#f3dcb4')
    rex_body(c)
    L = [('slate', 0.12, 1.0), ('band', 0.08, 0.84), ('clay', 0.10, 0.7), ('cream', 0.06, 0.52)]
    back_slabs(c, 5, 0.30, L)
    stone_tail(c, 0.29, 0.95)
    for s in (1, -1):
        at, n = c.surface((0.34 * s, 0.12, 1.75), (0.5 * s, 0.1, 1))
        mesa(c, at - n * 0.06, (0.55 * s, 0.1, 1), 0.27, 0.27, L, 'near:Torso,Neck', anchor=(0.2 * s, 0.15, 1.75), seed=2 * s)
        c.add(sweep([(0.34 * s, -0.10, 2.66), (0.56 * s, -0.04, 2.86), (0.62 * s, -0.18, 3.10)], horn(0.13), ring=8, name='horn'), 'cream', HEAD)
        c.add(sweep([(0.24 * s, -0.84, 1.90), (0.34 * s, -1.04, 1.98), (0.33 * s, -1.12, 2.24)], horn(0.08), ring=7, name='tusk'), 'tooth', HEAD)
    at, n = c.surface((0, -0.2, 2.5), (0, -0.2, 1))
    mesa(c, at - n * 0.06, n, 0.36, 0.30, [('slate', 0.10, 1.0), ('band', 0.08, 0.8), ('slate', 0.12, 0.55)], HEAD)
    at, n = c.surface((0, -0.7, 2.2), (0, -0.75, 0.8))
    c.add(sweep([at - n * 0.05, at + Vector((0, -0.10, 0.14)), at + Vector((0, -0.10, 0.36))], horn(0.11), ring=7, name='nose_horn'), 'cream', HEAD)


def little_cactus(c, at, s, bind, anchor):
    at = Vector(at)
    c.add(sweep([at - Z * 0.03, at + Z * s * 0.5, at + Z * s], lambda t: s * 0.17 * (1 if t < 0.8 else math.sqrt(max(0.01, 1 - ((t - 0.8) / 0.2) ** 2))), ring=8, name='cactus'), 'green', bind, anchor=anchor)
    for d in (1, -1):
        c.add(sweep([at + Z * s * 0.4, at + Vector((d * s * 0.32, 0, s * 0.45)), at + Vector((d * s * 0.34, 0, s * 0.78))], [s * 0.10, s * 0.11, s * 0.06], ring=7, name='cactus_arm'), 'green', bind, anchor=anchor)
    c.add(put(orb(s * 0.1, 'bloom', seg=7, rings=5), at + Z * s, Z), 'bloom', bind, anchor=anchor)


def no_tongue(c):
    hide(c, c.island(lambda lo, hi, ce, ids: len(ids) == 133), (0, -0.4, 2.0))


def mesaurus(c):
    canyodon(c)
    colors(c, clay='#c08a4e', slate='#8a3f2c', band='#f0c183', dark='#7a4630', pale='#fae3b4', green='#5f8f43', bloom='#ee5f7b', cream='#f7e2ba')
    # a whole table mountain on the shoulders, with something growing on it
    base = Vector((0, 0.46, 1.86))
    top = mesa(c, base, (0, 0.55, 1), 0.64, 0.46, [('slate', 0.15, 1.0), ('band', 0.09, 0.92), ('clay', 0.13, 0.84), ('cream', 0.06, 0.78), ('slate', 0.12, 0.7), ('band', 0.05, 0.66)], 'near:Torso,Neck', anchor=(0, 0.3, 1.8), seed=1)
    little_cactus(c, top + Vector((-0.12, 0, -0.02)), 0.36, 'near:Torso,Neck', (0, 0.3, 1.8))
    little_cactus(c, top + Vector((0.20, 0.02, -0.02)), 0.24, 'near:Torso,Neck', (0, 0.3, 1.8))
    for s in (1, -1):
        side = 'L' if s > 0 else 'R'
        put(c.add(slab(0.24, 0.24, 0.20, n=8, seed=s), 'slate', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82)), (1.30 * s, 0.17, 1.82), (s, 0, 0))
        put(c.add(slab(0.255, 0.255, 0.07, n=8, seed=s), 'band', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82)), (1.37 * s, 0.17, 1.82), (s, 0, 0))
        c.add(sweep([(0.40 * s, -0.30, 1.98), (0.62 * s, -0.42, 1.92), (0.72 * s, -0.62, 2.04)], horn(0.11), ring=7, name='jaw_horn'), 'cream', HEAD)


def stratarex(c):
    canyodon(c)
    colors(c, clay='#5d3340', slate='#2f2229', band='#e0803a', dark='#2a1a20', cream='#ffe9bd', green='#5f8f43', bloom='#ee5f7b', glow='#ffb13d', pale='#f3c47f')
    L = [('slate', 0.13, 1.0), ('band', 0.08, 0.9), ('clay', 0.12, 0.8), ('glow', 0.05, 0.74), ('slate', 0.13, 0.66)]
    top = mesa(c, (0, 0.46, 1.84), (0, 0.6, 1), 0.60, 0.42, L, 'near:Torso,Neck', anchor=(0, 0.3, 1.8), seed=1)
    # hoodoos: pillars of rock with a hat, in a crown over the brow and along the ridge
    def hoodoo(at, h, w, bind, lean=(0, 0, 1), anchor=None):
        at, lean = Vector(at), Vector(lean).normalized()
        z = 0
        for k, (color, part, wide) in enumerate([('slate', 0.26, 1.0), ('band', 0.14, 0.8), ('clay', 0.26, 0.62), ('cream', 0.10, 0.66), ('slate', 0.20, 1.02)]):
            put(c.add(slab(w * wide, w * wide, h * part, n=7, seed=k), color, bind, anchor=anchor or at), at + lean * z, lean, roll=k * 0.5)
            z += h * part * 0.97
    for k, a in enumerate((-1.05, -0.52, 0, 0.52, 1.05)):
        x = math.sin(a) * 0.40
        at, n = c.surface((x * 0.8, -0.2, 2.45), (x * 0.9, 0.15, 1))
        hoodoo(at - Z * 0.05, 0.46 + 0.26 * math.cos(a), 0.12, HEAD, lean=(math.sin(a) * 0.55, 0.12, 1))
    for s in (1, -1):
        hoodoo(top + Vector((0.24 * s, 0.02, -0.08)), 0.44, 0.13, 'near:Torso,Neck', lean=(0.3 * s, 0.35, 1), anchor=(0, 0.3, 1.8))
        c.add(sweep([(0.40 * s, -0.30, 2.00), (0.68 * s, -0.46, 1.92), (0.84 * s, -0.74, 2.10)], horn(0.13), ring=8, name='jaw_horn'), 'cream', HEAD)
        side = 'L' if s > 0 else 'R'
        for k, (color, w, h, off) in enumerate([('slate', 0.27, 0.22, 0.0), ('glow', 0.25, 0.05, 0.21), ('slate', 0.25, 0.12, 0.25)]):
            put(c.add(slab(w, w, h, n=8, seed=s + k), color, 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82)), ((1.20 + off) * s, 0.17, 1.82), (s, 0, 0))
    # a glowing seam down the chest
    for k, z in enumerate((1.70, 1.47, 1.25, 1.04)):
        at, n = c.surface((0, 0, z), FRONT)
        put(c.add(gem(0.09 - 0.01 * k, 'seam', scale=(1.2, 0.5, 0.8)), 'glow', TORSO, anchor=at), at + n * 0.09, Z)


# ================================================================================================ sun monkey
def tail_curl(c, root, r, color, tip, bind, length=1.0, fire=0.3, colors2=('flame', 'glow')):
    root = Vector(root)
    pts = [root, root + Vector((0.10, 0.36, -0.08)) * length, root + Vector((0.40, 0.72, 0.08)) * length, root + Vector((0.62, 0.76, 0.52)) * length, root + Vector((0.42, 0.62, 0.90)) * length]
    c.add(sweep(pts, [r, r * 0.9, r * 0.8, r * 0.75, r * 0.7], ring=8, samples=6, name='tail'), color, bind, anchor=root)
    end = pts[-1]
    c.add(put(orb(r * 1.5, 'tail_end', seg=10, rings=7), end, Z), tip, bind, anchor=root)
    c.add(flame(end + Z * r * 0.6, fire, fire * 0.36, name='tail_flame'), colors2[0], bind, anchor=root)
    c.add(flame(end + Z * r * 0.9 - Y * 0.02, fire * 0.62, fire * 0.24, name='tail_core'), colors2[1], bind, anchor=root)


def toastail(c):
    colors(c, fur='#b5642f', face='#f8d9a4', dark='#6b3a22', flame='#f0742a', glow='#ffd154', nose='#4a2a22')
    eyes(c, *DOG_EYES, iris='#a5521c')
    c.recolor('fur', cells=[(0, 0)]); c.recolor('fur', cells=[(2, 0)]); c.recolor('face', cells=[(2, 0)], fn=lambda p, i: p.z < 0.80)
    ears = c.island(lambda lo, hi, ce, ids: len(ids) == 42)
    hide(c, ears, (0, 0, 1.0))
    nose = c.island(lambda lo, hi, ce, ids: len(ids) == 117)
    c.scale((1.25, 1.1, 0.95), (0, -0.8, 0.40), ids=nose)
    for i in nose: c.paint[i] = 'face'
    # heart-shaped face, round ears, a cowlick like a small flame
    for s in (1, -1):
        c.add(put(orb(0.33, 'face', seg=16, rings=8, scale=(1.0, 0.30, 1.1)), (0.30 * s, -0.70, 0.86), Z), 'face', 'rigid:Head')
        c.add(put(orb(0.30, 'ear', seg=14, rings=8, scale=(1, 0.45, 1.05)), (1.00 * s, -0.06, 1.06), Z), 'fur', 'rigid:Head2')
        c.add(put(orb(0.20, 'ear_in', seg=12, rings=7, scale=(1, 0.45, 1.05)), (1.01 * s, -0.17, 1.05), Z), 'face', 'rigid:Head2')
        c.add(put(orb(0.032, 'nostril', seg=6, rings=4), (0.07 * s, -0.97, 0.56), Z), 'nose', 'rigid:Head')
    for k, (x, h, r) in enumerate([(0, 0.66, 0.17), (0.20, 0.44, 0.13), (-0.20, 0.44, 0.13)]):
        c.add(flame((x, -0.12, 1.64 - abs(x) * 0.4), h, r, lean=(x * 0.8, 0.12, 0), name='cowlick'), 'flame', 'rigid:Head3')
    c.add(flame((0, -0.20, 1.68), 0.40, 0.11, name='cowlick_core'), 'glow', 'rigid:Head3')
    tail_curl(c, (0, 0.62, 0.34), 0.11, 'fur', 'dark', 'near:Body', 1.0, 0.42)


def monkey_body(c):
    c.recolor('fur', cells=[(0, 0)]); c.recolor('face', cells=[(2, 0)]); c.recolor('face', cells=[(4, 0)])
    c.recolor('fur', cells=[(2, 0)], fn=lambda p, i: p.z < 1.9 and p.y > -0.3 and abs(p.x) < 1.2)
    c.recolor('dark', fn=lambda p, i: p.z < 0.24)
    c.recolor('dark', fn=lambda p, i: abs(p.x) > 1.45)
    # a pale belly
    at, n = c.surface((0, 0, 1.35), FRONT)
    c.add(put(orb(0.36, 'belly', seg=16, rings=8, scale=(0.95, 0.40, 1.15)), at + n * -0.10, Z), 'face', 'near:Torso,Abdomen', anchor=at)


def mane(c, n, r, height, colorA, colorB, tilt=0.0, bind=HEAD):
    """Tongues of fire round the face, longer at the top."""
    for k in range(n):
        a = lerp(-2.25, 2.25, k / (n - 1))
        d = Vector((math.sin(a), 0, math.cos(a)))
        at = Vector((0, 0.06, 2.42)) + Vector((d.x * r * 1.12, 0, d.z * r * 0.92))
        h = height * (0.62 + 0.38 * math.cos(a * 0.7)) * (1.0 if k % 2 == 0 else 0.76)
        for color, f, off in ((colorA, 1.0, 0.0), (colorB, 0.58, -0.09)):
            c.add(sweep([at - d * 0.14 + Y * off, at + d * h * 0.4 + Vector((d.z, 0, -d.x)) * h * 0.12 + Y * (off + 0.06), at + d * h * f + Y * (0.16 + off)], lambda t, h=h, f=f: h * 0.27 * f * (1 - t) ** 0.7 * (0.7 + 0.5 * math.sin(math.pi * t)), flat=0.55, up=Y, ring=8, samples=4, name='mane'), color, bind)


def blazoon(c):
    colors(c, fur='#a4552a', face='#f6d39a', dark='#5a3120', flame='#ee6a26', glow='#ffce4e', gold='#eebb48')
    eyes(c, *APE_EYES, iris='#c4561a')
    monkey_body(c)
    for k, (x, h) in enumerate([(0, 0.62), (0.18, 0.42), (-0.18, 0.42)]):
        c.add(flame((x, -0.05, 2.86 - abs(x) * 0.3), h, 0.14, lean=(x, 0.15, 0), name='crest'), 'flame', HEAD)
    c.add(flame((0, -0.12, 2.90), 0.36, 0.09, name='crest_core'), 'glow', HEAD)
    tail_curl(c, (0, 0.34, 0.86), 0.10, 'fur', 'dark', HIPS, 0.95, 0.42)
    for s in (1, -1):
        side = 'L' if s > 0 else 'R'
        put(c.add(torus(0.18, 0.05, 'band', seg=14, ring=6), 'gold', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82)), (1.36 * s, 0.17, 1.82), X)


def scorchimp(c):
    colors(c, fur='#8f3f22', face='#f7cd8f', dark='#45251d', flame='#f0601f', glow='#ffc53e', gold='#f0b93f', red='#c9341f')
    eyes(c, *APE_EYES, iris='#c4561a')
    monkey_body(c)
    mane(c, 13, 0.62, 0.62, 'flame', 'glow')
    tail_curl(c, (0, 0.34, 0.86), 0.12, 'fur', 'dark', HIPS, 1.05, 0.56)
    neck = Vector((0, 0.05, 1.93))
    put(c.add(torus(0.40, 0.09, 'collar', seg=18, ring=8), 'red', 'near:Torso,Neck', anchor=neck), neck, (0, -0.15, 1))
    at, n = c.surface((0, 0, 1.72), FRONT)
    sun(c, at + n * 0.06, n, 0.14, 'glow', 'gold', TORSO, n=8, depth=0.4)
    for s in (1, -1):
        side = 'L' if s > 0 else 'R'
        for x in (1.22, 1.42):
            put(c.add(torus(0.19, 0.05, 'band', seg=14, ring=6), 'gold', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82)), (x * s, 0.17, 1.82), X)


def solarilla(c):
    colors(c, fur='#6f2c1d', face='#f6c583', dark='#321a18', flame='#ef4f1a', glow='#ffbf35', gold='#f4c04a', red='#b32a1b', white='#fff0cf')
    eyes(c, *APE_EYES, iris='#c4561a')
    monkey_body(c)
    for s, side in ((1, 'L'), (-1, 'R')):   # a heavy upper body
        c.scale((1.0, 1.5, 1.5), (0.8 * s, 0.17, 1.82), bones=['UpperArm.' + side, 'LowerArm.' + side], power=1.0)
    c.scale((1.16, 1.12, 1.0), (0, 0.15, 1.6), bones=['Torso'])
    mane(c, 15, 0.64, 0.74, 'flame', 'glow')
    tail_curl(c, (0, 0.34, 0.86), 0.14, 'fur', 'dark', HIPS, 1.1, 0.66)
    at, n = c.surface((0, 0, 1.66), FRONT)
    sun(c, at + n * 0.05, n, 0.24, 'glow', 'gold', TORSO, n=12, depth=0.35)
    for s in (1, -1):
        side = 'L' if s > 0 else 'R'
        put(c.add(shell(0.36, 0.1, 0.16, 'pauldron', scale=(1, 1, 0.9)), 'gold', 'near:Torso,Neck', anchor=(0.3 * s, 0.15, 1.8)), (0.50 * s, 0.17, 1.98), (0.8 * s, 0, 0.8))
        c.add(sweep([(0.66 * s, 0.17, 2.22), (0.80 * s, 0.17, 2.42), (0.84 * s, 0.17, 2.66)], horn(0.10), ring=7, name='spike'), 'white', 'near:Torso,Neck', anchor=(0.3 * s, 0.15, 1.8))
        c.add(sweep([(1.02 * s, 0.17, 1.82), (1.28 * s, 0.17, 1.82), (1.54 * s, 0.17, 1.82)], [0.27, 0.31, 0.28], ring=12, name='bracer'), 'gold', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82))
        put(c.add(gem(0.12, 'bracer_gem'), 'flame', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82)), (1.28 * s, 0.17, 2.12), Z)


def helioking(c):
    solarilla(c)
    colors(c, fur='#fff0d0', face='#f3b86f', dark='#7a2c18', flame='#ff6a1c', glow='#ffd04a', gold='#ffc93f', red='#c4301b', white='#fffaf0')
    # the corona: a ring of rays standing behind the head
    ce = Vector((0, 0.34, 2.52))
    put(c.add(torus(0.92, 0.055, 'corona', seg=32, ring=8), 'gold', HEAD), ce, Y)
    for k in range(16):
        a = k / 16 * math.tau
        if math.cos(a) < -0.72: continue
        d = Vector((math.sin(a), 0, math.cos(a)))
        ln = 0.52 if k % 2 == 0 else 0.30
        c.add(sweep([ce + d * 0.90, ce + d * (0.92 + ln * 0.5), ce + d * (0.94 + ln)], horn(0.11), flat=0.45, up=Y, ring=6, samples=2, name='corona_ray'), 'gold' if k % 2 == 0 else 'flame', HEAD)
    # brow band and royal sash
    put(c.add(crown(0.34, 0.34, 6, flare=1.2), 'gold', HEAD), (0, -0.08, 2.84), (0, -0.1, 1))
    put(c.add(gem(0.09, 'crown_gem', scale=(1, 0.6, 1.3)), 'flame', HEAD), (0, -0.46, 2.92), Z)
    hip = Vector((0, 0.18, 1.0))
    put(c.add(torus(0.47, 0.08, 'belt', seg=20, ring=8, scale=(1, 0.92, 1)), 'gold', HIPS, anchor=hip), hip, Z)
    for s in (1, 0, -1):
        c.add(sweep([(0.18 * s, -0.27, 0.98), (0.21 * s, -0.36, 0.72), (0.22 * s, -0.33, 0.40 + 0.08 * abs(s))], leaf(0.16, 0.5), flat=0.18, up=FRONT, ring=8, name='sash'), 'red', HIPS, anchor=(0, -0.2, 0.95))
        if s: put(c.add(torus(0.27, 0.06, 'anklet', seg=14, ring=6), 'gold', 'near:LowerLeg.' + ('L' if s > 0 else 'R'), anchor=(0.35 * s, 0.2, 0.42)), (0.35 * s, 0.2, 0.40), Z)


# ================================================================================================ mask of the sandstorm
def swirl(c, centre, r, turns, thick, color, bind, rise=0.3, start=0.0, taper=True):
    """A band of driven sand winding round the body."""
    ce = Vector(centre)
    n = int(10 * turns) + 1
    pts = [ce + Vector((math.cos(start + k / 10 * math.tau) * r * (1 + 0.10 * k / n), math.sin(start + k / 10 * math.tau) * r * (1 + 0.10 * k / n), rise * k / n)) for k in range(n)]
    c.add(sweep(pts, (lambda t: thick * math.sin(math.pi * (0.06 + 0.92 * t)) ** 0.6) if taper else thick, flat=0.5, up=Z, ring=7, samples=3, name='swirl'), color, bind, anchor=ce)


def hexlet(c):
    colors(c, hat='#4a3a78', band='#d99a45', body='#e3c086', bolt='#ffe04a', dark='#2d2450', eye='#ffe9a0')
    eyes(c, *WIZ_EYES, iris='#e0a51e')
    c.recolor('hat', cells=[(0, 0)]); c.recolor('band', cells=[(2, 0)])
    c.recolor_extra((0, 0), 'body'); c.recolor_extra((2, 0), 'band')
    bolt(c, (0, -0.80, 1.36), (0.12, 0.30, 1), 0.52, 0.30, 'bolt', 'rigid:Head3')
    swirl(c, (0, 0, 0.10), 0.98, 1.5, 0.085, 'band', 'rigid:Body', rise=0.26)
    for s in (1, -1):
        bolt(c, (1.02 * s, 0, 1.22), (s, 0, 0.55), 0.42, 0.20, 'bolt', 'rigid:Head3')
    top = (0.02, 0.55, 2.50)
    lo, hi, ce = c.bounds(c.pick(fn=lambda p, i: p.z > 2.45))
    c.add(put(orb(0.13, 'bead', seg=10, rings=7), (ce.x, ce.y, hi.z), Z), 'bolt', 'rigid:Head3')


def dusthex(c):
    colors(c, hat='#3f3270', band='#c98536', body='#d9b277', bolt='#ffe04a', dark='#241c42', copper='#c9743a')
    eyes(c, *WIZ_EYES, iris='#e0a51e')
    c.recolor('hat', cells=[(0, 0)]); c.recolor('copper', cells=[(2, 0)])
    c.recolor_extra((0, 0), 'body'); c.recolor_extra((2, 0), 'copper')
    c.scale((1.18, 1.18, 1.30), (0, 0, 1.0), ids=c.pick(fn=lambda p, i: p.z > 0.98))
    # a mask painted on the brim, and hands of sand that hover at its sides
    for s in (1, -1):
        bolt(c, (0.30 * s, -1.05, 1.34), (0.25 * s, 0.42, 1), 0.48, 0.22, 'bolt', 'rigid:Head3')
        bolt(c, (1.20 * s, 0, 1.24), (s, 0, 0.7), 0.60, 0.26, 'bolt', 'rigid:Head3')
        c.add(blob([((1.30 * s, -0.42, 0.56), 0.17), ((1.36 * s, -0.58, 0.60), 0.10), ((1.24 * s, -0.60, 0.50), 0.10), ((1.40 * s, -0.52, 0.46), 0.09)], resolution=0.07, name='hand'), 'body', 'rigid:Body')
        put(c.add(torus(0.15, 0.045, 'bracelet', seg=12, ring=6), 'copper', 'rigid:Body'), (1.30 * s, -0.30, 0.55), Y)
    c.add(put(orb(0.18, 'heart', seg=12, rings=8, scale=(1, 0.5, 1)), (0, -1.02, 1.42), Z), 'copper', 'rigid:Head3')
    swirl(c, (0, 0, 0.08), 1.04, 2.4, 0.11, 'band', 'rigid:Body', rise=0.42)
    swirl(c, (0, 0, 0.02), 1.16, 1.2, 0.07, 'body', 'rigid:Body', rise=0.22, start=2.4)


def idol_body(c):
    c.recolor('skin', cells=[(0, 0)]); c.recolor('mask', cells=[(2, 0)]); c.recolor('trim', cells=[(4, 0)]); c.recolor('plume', cells=[(6, 0)])


def drum(c, at, normal, r, bind, anchor):
    at, normal = Vector(at), Vector(normal).normalized()
    c.add(sweep([at - normal * r * 0.5, at, at + normal * r * 0.5], [r * 0.86, r, r * 0.86], ring=16, samples=3, name='drum'), 'copper', bind, anchor=anchor)
    for e in (1, -1):
        put(c.add(orb(r * 0.84, 'drum_skin', seg=16, rings=5, scale=(1, 1, 0.12)), 'cream', bind, anchor=anchor), at + normal * e * r * 0.5, normal)
        put(c.add(torus(r * 0.86, r * 0.09, 'drum_rim', seg=16, ring=6), 'gold', bind, anchor=anchor), at + normal * e * r * 0.48, normal)


def maskvolt(c):
    colors(c, skin='#4a3f86', mask='#e8c480', trim='#d07b36', plume='#ffd83f', bolt='#ffe04a', copper='#c8713a', gold='#f0bd45', cream='#fbe8bd', dark='#2b2350', sand='#d9b277')
    idol_body(c)
    for s in (1, -1):
        side = 'L' if s > 0 else 'R'
        # painted lightning under the eyes
        bolt(c, (0.36 * s, -0.60, 2.06), (0.1 * s, 0.0, -1), 0.30, 0.14, 'bolt', HEAD, roll=math.pi)
        put(c.add(torus(0.20, 0.055, 'band', seg=14, ring=6), 'copper', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82)), (1.36 * s, 0.17, 1.82), X)
        bolt(c, (0.60 * s, -0.12, 2.62), (0.9 * s, 0, 0.7), 0.52, 0.22, 'bolt', HEAD)
    hip = Vector((0, 0.18, 0.92))
    swirl(c, (0, 0.18, 0.55), 0.66, 1.8, 0.09, 'sand', HIPS, rise=0.42)


def stormidol(c):
    maskvolt(c)
    colors(c, skin='#3b3478', mask='#edd092', trim='#c9672f', plume='#ffcf33', dark='#211b40')
    # two small thunder drums at the shoulders and a collar of cloud
    ruff(c, (0, 0.08, 1.90), 0.42, 0.38, 0.17, 11, 'sand', 'near:Torso,Neck', tilt=0.05, anchor=(0, 0.1, 1.85))
    for s in (1, -1):
        a = (0.3 * s, 0.2, 1.8)
        c.add(sweep([(0.36 * s, 0.34, 1.80), (0.62 * s, 0.52, 2.00), (0.86 * s, 0.50, 2.30)], [0.07, 0.06, 0.05], ring=7, name='arm'), 'gold', 'near:Torso,Neck', anchor=a)
        drum(c, (0.94 * s, 0.48, 2.52), (0.5 * s, -1, 0.1), 0.26, 'near:Torso,Neck', a)
    for s in (1, -1):
        for k, (x, h) in enumerate([(0.82, 0.75), (0.60, 1.0)]):
            c.add(sweep([(0.34 * s, 0.12, 2.80), (x * 0.7 * s, 0.16, 2.80 + h * 0.6), (x * s, 0.10, 2.80 + h)], feather(0.15), flat=0.25, up=FRONT, ring=8, name='feather'), 'copper' if k == 0 else 'skin', HEAD)


def thunderidol(c):
    maskvolt(c)
    colors(c, skin='#2c2866', mask='#ffe3a0', trim='#e07a2e', plume='#fff0a8', dark='#17132f', gold='#ffd04a', copper='#d9793a', bolt='#fff06a', sky='#63b8ff', sand='#b9a0d8')
    ruff(c, (0, 0.08, 1.90), 0.45, 0.40, 0.19, 12, 'sand', 'near:Torso,Neck', tilt=0.05, anchor=(0, 0.1, 1.85))
    # a half ring of drums, as the storm is heard from every side
    for k, a in enumerate((-1.2, -0.45, 0.45, 1.2)):
        p = Vector((math.sin(a) * 1.18, 0.50, 2.05 + math.cos(a) * 1.02))
        drum(c, p, (math.sin(a) * 0.3, -1, 0.1), 0.24, 'near:Torso,Neck', (0, 0.3, 1.8))
    pts = [Vector((math.sin(a) * 1.0, 0.56, 2.02 + math.cos(a) * 0.86)) for a in [lerp(-1.75, 1.75, k / 12) for k in range(13)]]
    c.add(sweep(pts, 0.055, ring=8, samples=3, name='yoke'), 'gold', 'near:Torso,Neck', anchor=(0, 0.3, 1.8))
    for s in (1, -1):
        bolt(c, (math.sin(1.75) * 1.0 * s, 0.56, 1.86), (0.5 * s, 0, -1), 0.62, 0.28, 'bolt', 'near:Torso,Neck', anchor=(0, 0.3, 1.8))
        for k, (x, h) in enumerate([(0.98, 0.70), (0.74, 1.05), (0.42, 1.25)]):
            c.add(sweep([(0.30 * s, 0.10, 2.78), (x * 0.72 * s, 0.14, 2.78 + h * 0.6), (x * s, 0.04, 2.78 + h)], feather(0.15), flat=0.25, up=FRONT, ring=8, name='feather'), ('sky', 'trim', 'plume')[k], HEAD)
        side = 'L' if s > 0 else 'R'
        c.add(sweep([(1.04 * s, 0.17, 1.82), (1.28 * s, 0.17, 1.82), (1.50 * s, 0.17, 1.82)], [0.22, 0.26, 0.23], ring=12, name='bracer'), 'gold', 'near:LowerArm.' + side, anchor=(1.35 * s, 0.17, 1.82))
    put(c.add(gem(0.15, 'third_eye', scale=(1, 0.5, 1.4)), 'sky', HEAD), (0, -0.62, 2.74), Z)
    swirl(c, (0, 0.18, 0.20), 0.80, 2.2, 0.12, 'sand', HIPS, rise=0.75, start=1.0)


DESIGNS = {
    'dunekit': ('mon-blob-cat', 'blob', dunekit), 'duneflit': ('mon-big-bunny', 'big', duneflit), 'miravix': ('mon-big-bunny', 'big', miravix),
    'mirathane': ('mon-big-bunny', 'big', mirathane), 'mirasolar': ('mon-big-bunny', 'big', mirasolar),
    'scutlet': ('mon-blob-dog', 'blob', scutlet), 'gritjaw': ('mon-big-dino', 'big', gritjaw), 'canyodon': ('mon-big-dino', 'big', canyodon),
    'mesaurus': ('mon-big-dino', 'big', mesaurus), 'stratarex': ('mon-big-dino', 'big', stratarex),
    'toastail': ('mon-blob-dog', 'blob', toastail), 'blazoon': ('mon-big-monkroose', 'big', blazoon), 'scorchimp': ('mon-big-monkroose', 'big', scorchimp),
    'solarilla': ('mon-big-monkroose', 'big', solarilla), 'helioking': ('mon-big-monkroose', 'big', helioking),
    'hexlet': ('mon-blob-wizard', 'blob', hexlet), 'dusthex': ('mon-blob-wizard', 'blob', dusthex), 'maskvolt': ('mon-big-tribal', 'big', maskvolt),
    'stormidol': ('mon-big-tribal', 'big', stormidol), 'thunderidol': ('mon-big-tribal', 'big', thunderidol),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
