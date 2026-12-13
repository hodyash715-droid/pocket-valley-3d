"""Evolved creature designs. Each function reshapes one existing model into its next form.
Usage: python designs.py <models dir> <out dir> <species id> [...]   (writes <id>.json and <id>.blend)"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
FRONT, BACK, UP, DOWN = -Y, Y, Z, -Z


def colors(c, **table):
    for name, value in table.items(): c.color(name, value)



# ------------------------------------------------------------------------------------------ shared pieces
def flower(c, at, normal, size, petal, centre, bind, n=6, cup=0.35, anchor=None):
    """A blossom: petals around a round centre, facing along `normal`."""
    at, normal = Vector(at), Vector(normal).normalized()
    side = normal.orthogonal().normalized()
    for k in range(n):
        d = Matrix.Rotation(k / n * math.tau, 3, normal) @ side
        pts = [at, at + d * size * 0.5 + normal * size * cup * 0.6, at + d * size + normal * size * cup * 0.25]
        c.add(sweep(pts, leaf(size * 0.3, 0.45), flat=0.22, up=normal, ring=6, samples=4, name='petal'), petal, bind, anchor=anchor or at)
    c.add(put(orb(size * 0.24, 'flower_centre', seg=8, rings=6), at + normal * size * 0.14), centre, bind, anchor=anchor or at)


def cluster(c, at, normal, size, color_a, color_b, bind, n=5, spread=0.55, anchor=None, facets=6):
    """A bunch of crystals growing out of one spot."""
    at, normal = Vector(at), Vector(normal).normalized()
    side = normal.orthogonal().normalized()
    put(c.add(crystal(size, size * 0.22, facets), color_a, bind, anchor=anchor or at), at - normal * size * 0.12, normal)
    for k in range(n - 1):
        d = Matrix.Rotation(k / (n - 1) * math.tau + 0.4, 3, normal) @ side
        s = size * (0.45 + 0.2 * ((k * 7) % 3) / 2)
        put(c.add(crystal(s, s * 0.24, facets), color_b if k % 2 == 0 else color_a, bind, anchor=anchor or at),
            at + d * size * 0.15 - normal * size * 0.1, normal + d * spread, roll=k * 1.3)


def ruff(c, centre, rx, ry, r, n, color, bind, tilt=0.0, anchor=None, res=0.1, lumpy=0.18):
    """A puffy collar (fur, cloud, moss) made of merged balls on an ellipse."""
    centre = Vector(centre)
    balls = []
    for k in range(n):
        a = k / n * math.tau
        balls.append((centre + Vector((math.cos(a) * rx, math.sin(a) * ry, math.sin(a) * tilt + (lumpy * r if k % 2 else -lumpy * r))), r * (1.0 if k % 2 else 0.84)))
    return c.add(blob(balls, resolution=res, name='ruff'), color, bind, anchor=anchor or centre)


def head_box(c, w=0.6):
    return c.bounds(c.pick(bones=['Head'], min_w=w))


FINGERS = ['Pinky1', 'Pinky2', 'Pinky3', 'Middle1', 'Middle2', 'Middle3', 'Index1', 'Index2', 'Index3', 'Thumb1', 'Thumb2']


# ------------------------------------------------------------------------------------------ Infernarch (Infernox, stage 3)
def infernarch(c):
    colors(c, obsidian='#3a2a33', magma='#e0521a', glow='#f6b42c', bone='#d8ccb4', ash='#1d181d', ember='#a3281a')
    RED, DARK = (2, 5), (3, 5)
    c.recolor('obsidian', cells=[RED])
    c.recolor('ember', cells=[RED], fn=lambda p, i: abs(p.x) > 1.25)
    c.recolor('magma', cells=[RED], fn=lambda p, i: abs(p.x) > 1.6)
    c.recolor('ember', cells=[RED], bones=['Foot.L', 'Foot.R', 'LowerLeg.L', 'LowerLeg.R'], fn=lambda p, i: p.z < 0.45)
    c.recolor('magma', cells=[RED], bones=['Foot.L', 'Foot.R'], fn=lambda p, i: p.z < 0.2)

    # wings: wider, with glowing membranes
    wings = c.island(lambda lo, hi, ce, ids: lo.y > 0.3 and len(ids) > 300)
    for i in wings: c.paint[i] = 'ash' if c.cell[i] == RED else 'magma'
    for s in (1, -1):
        ids = [i for i in wings if c.v[i].x * s > 0]
        c.scale((1.55, 1.3, 1.5), (0.32 * s, 0.45, 1.75), ids=ids)

    # horns: longer, bone white; the halo turns into a burning crown
    horns = c.island(lambda lo, hi, ce, ids: len(ids) == 79)
    for i in horns: c.paint[i] = 'bone'
    for s in (1, -1):
        ids = [i for i in horns if c.v[i].x * s > 0]
        lo, hi, ce = c.bounds(ids)
        c.scale(1.45, (ce.x, ce.y + 0.1, lo.z), ids=ids)
    halo = c.island(lambda lo, hi, ce, ids: lo.z > 2.6 and len(ids) > 100)
    for i in halo: c.paint[i] = 'glow'
    lo, hi, ce = c.bounds(halo)
    for k in range(7):
        a = k / 7 * math.tau + 0.2
        at = Vector((ce.x + math.cos(a) * 0.36, ce.y + math.sin(a) * 0.32, ce.z))
        h = 0.34 + 0.12 * (k % 2)
        c.add(flame(at, h, 0.085, lean=(math.cos(a) * 0.05, math.sin(a) * 0.05, 0), name='crown_flame'), 'magma', 'rigid:Head')
        c.add(flame(at + Z * 0.02, h * 0.55, 0.05, name='crown_core'), 'glow', 'rigid:Head')

    # great swept horns from the temples
    head = c.bone('Head') + Vector((0, 0, 0.35))
    def temple(s, mx):
        at, n = c.surface(head, (s, 0.15, 0.25))
        pts = [at - n * 0.08, at + Vector((0.3 * s, 0.12, 0.1)), at + Vector((0.55 * s, 0.4, 0.32)), at + Vector((0.5 * s, 0.75, 0.7)), at + Vector((0.28 * s, 0.9, 1.05))]
        c.add(sweep(pts, [0.19, 0.17, 0.13, 0.08, 0.0], ring=8, samples=6, name='ram_horn'), 'ash', 'rigid:Head')
    sides(temple)

    # molten shards on the shoulders (they stay with the torso, so they stand up whatever the arms do)
    def shoulder(s, mx):
        for k, (x, y, tilt, size) in enumerate([(0.36, 0.2, 0.5, 1.0), (0.5, 0.3, 0.9, 0.7), (0.3, 0.36, 0.2, 0.75)]):
            at, n = c.surface((x * s, y, 1.7), (0.25 * s, 0.1, 1))
            put(c.add(crystal(0.5 * size, 0.12 * size, facets=5, name='shard'), 'magma' if k % 2 == 0 else 'glow', 'near:Torso,Neck', anchor=at),
                at - Z * 0.08, (tilt * s, 0.25, 1), roll=k * 0.7)
    sides(shoulder)

    # spikes down the spine, and a barbed tail
    for k, z in enumerate([2.0, 1.72, 1.44, 1.16]):
        at, n = c.surface((0, 0.2, z), (0, 1, 0.15))
        ln = 0.34 - 0.03 * k
        c.add(sweep([at - n * 0.05, at + Vector((0, ln * 0.7, ln * 0.45)), at + Vector((0, ln, ln))], horn(0.09), ring=6, name='spine'), 'bone', 'near', anchor=at)
    root, n = c.surface((0, 0.2, 0.8), (0, 1, -0.1))
    tail = [root - n * 0.1, root + Vector((0, 0.45, -0.25)), root + Vector((0.25, 0.95, -0.3)), root + Vector((0.55, 1.25, 0.05)), root + Vector((0.5, 1.4, 0.5))]
    c.add(sweep(tail, [0.15, 0.12, 0.09, 0.07, 0.05], ring=8, name='tail'), 'obsidian', 'near:Hips', anchor=root)
    tip = Vector(tail[-1])
    c.add(sweep([tip - Z * 0.02, tip + Vector((-0.04, 0.05, 0.22)), tip + Vector((-0.1, 0.1, 0.5))], leaf(0.2, 0.3), flat=0.3, up=(0, 1, 0.2), ring=8, name='tail_barb'), 'magma', 'near:Hips', anchor=root)

    # a burning core in the belly
    at, n = c.surface((0, 0, 1.2), FRONT)
    put(c.add(gem(0.17, 'core', detail=1, scale=(1, 0.45, 1.15)), 'glow', 'near', anchor=at), at + n * 0.01, Z)
    put(c.add(torus(0.22, 0.04, 'core_ring', seg=14, ring=6, scale=(1, 1.15, 1)), 'ash', 'near', anchor=at), at - n * 0.02, n)


# ------------------------------------------------------------------------------------------ Duskreaver (Hushblade, stage 3)
def duskreaver(c):
    colors(c, night='#1d2247', crimson='#9c1f30', steel='#4b5270', gold='#e0a92a', scarlet='#c9323f')
    SUIT, WRAP = (2, 11), (4, 11)
    c.recolor('night', cells=[SUIT])
    c.recolor('crimson', cells=[WRAP])
    c.recolor('crimson', cells=[(4, 11), (2, 11)], fn=lambda p, i: False)
    lo, hi, ce = head_box(c)
    top = hi.z

    # a scarf wound round the neck, two long tails streaming behind
    neck = Vector((0, 0.05, 1.98))
    put(c.add(torus(0.5, 0.16, 'scarf', seg=18, ring=8, scale=(1.0, 0.95, 1.0)), 'crimson', 'near:Torso,Neck', anchor=neck), neck, (0, -0.12, 1))
    for s, drop, length in ((1, 0.0, 1.9), (-1, 0.25, 1.5)):
        root = neck + Vector((0.22 * s, 0.42, 0.0))
        pts = [root, root + Vector((0.15 * s, 0.4, 0.1)), root + Vector((0.3 * s, length * 0.5, -0.15 - drop)),
               root + Vector((0.12 * s, length * 0.8, 0.12 - drop)), root + Vector((0.34 * s, length, -0.25 - drop))]
        c.add(sweep(pts, lambda t: 0.17 * (0.55 + 0.6 * smooth(t / 0.3)) * (1 - 0.25 * smooth((t - 0.75) / 0.25)), flat=0.13, up=(0, 0, 1),
                    ring=8, samples=7, twist=0.9 * s, name='scarf_tail'), 'crimson', 'near:Torso,Neck', anchor=neck)

    # a golden crescent crest on the brow
    brow, n = c.surface((0, 0, top - 0.42), FRONT)
    put(c.add(gem(0.12, 'crest_gem', scale=(1, 0.5, 1.2)), 'scarlet', 'rigid:Head'), brow + n * 0.02, Z)
    def crest(s, mx):
        pts = [brow + Vector((0.04 * s, -0.02, 0.05)), brow + Vector((0.3 * s, -0.06, 0.2)), brow + Vector((0.52 * s, 0.0, 0.52)), brow + Vector((0.5 * s, 0.1, 0.95))]
        c.add(sweep(pts, lambda t: 0.1 * math.sin(math.pi * (0.12 + 0.88 * t) ** 0.8) + 0.012 * (1 - t), flat=0.3, up=FRONT, ring=8, samples=7, name='crest'), 'gold', 'rigid:Head')
    sides(crest)

    # layered shoulder guards and bracers
    def guard(s, mx):
        bone = 'UpperArm.L' if s > 0 else 'UpperArm.R'
        j = c.bone(bone)
        for k, (dx, r) in enumerate([(0.12, 0.34), (0.36, 0.28)]):
            at = j + Vector((dx * s, 0.0, 0.1 - 0.05 * k))
            put(c.add(shell(r, cut=0.1, thickness=0.14, name='guard', scale=(1.25, 1.0, 0.8)), 'steel', 'rigid:' + bone), at, (0.45 * s, 0, 1))
            put(c.add(torus(r * 1.0, 0.035, 'guard_trim', seg=16, ring=6, scale=(1.25, 1.0, 1)), 'gold', 'rigid:' + bone), at + Vector((0.01 * s, 0, 0.02)), (0.45 * s, 0, 1))
        low = 'LowerArm.L' if s > 0 else 'LowerArm.R'
        a, b = c.bone(low), c.tip(low)
        for t in (0.35, 0.75):
            put(c.add(torus(0.2, 0.05, 'bracer', seg=14, ring=6), 'gold' if t > 0.5 else 'steel', 'rigid:' + low), a.lerp(b, t), b - a)
    sides(guard)

    # a great throwing star between the blades on the back
    back, n = c.surface((0, 0.2, 1.45), BACK)
    star = []
    for k in range(8):
        a = k / 8 * math.tau
        r = 0.62 if k % 2 == 0 else 0.2
        star.append((math.sin(a) * r, math.cos(a) * r))
    put(c.add(outline(star, 0.07, 'star'), 'steel', 'near:Torso', anchor=back), back + Vector((0, 0.36, 0)), Z, roll=0.0)
    put(c.add(orb(0.1, 'star_hub', seg=10, rings=6, scale=(1, 0.6, 1)), 'gold', 'near:Torso', anchor=back), back + Vector((0, 0.4, 0)), Z)

    # sash knot and a red tassel at the belt
    belt, n = c.surface((0.3, 0, 1.0), (0.4, -1, 0))
    put(c.add(orb(0.1, 'knot', seg=8, rings=6), 'crimson', 'near', anchor=belt), belt + n * 0.03, Z)
    for k, dx in enumerate((0.0, 0.1)):
        pts = [belt + n * 0.04, belt + Vector((0.05 + dx, -0.12, -0.3)), belt + Vector((0.08 + dx * 1.5, -0.06, -0.62))]
        c.add(sweep(pts, [0.06, 0.07, 0.03], flat=0.3, up=FRONT, ring=6, name='tassel'), 'crimson', 'near', anchor=belt)


# ------------------------------------------------------------------------------------------ Frostitan (Glaciape, stage 3)
def frostitan(c):
    colors(c, deep='#2a5587', ice='#86d3ea', frost='#d6f1fa', glacier='#3f9ccc', snow='#b9c1cc')
    FUR, SKIN = (2, 14), (3, 14)
    c.recolor('deep', cells=[SKIN])
    c.recolor('snow', cells=[FUR])
    # heavier arms and fists
    for s in (1, -1):
        arm = [i for i in c.island(lambda lo, hi, ce, ids: len(ids) > 400 and abs(ce.x) > 0.8) if c.v[i].x * s > 0]
        c.scale((1.0, 1.28, 1.28), (0, 0.04, 1.82), ids=arm)
        c.scale(1.3, (1.65 * s, 0.04, 1.82), ids=[i for i in arm if abs(c.v[i].x) > 1.65])
    lo, hi, ce = head_box(c)

    # crown of ice on the head
    top = Vector((0, ce.y + 0.1, hi.z - 0.12))
    for k in range(7):
        a = (k - 3) / 3 * 1.15
        at, n = c.surface((math.sin(a) * 0.3, top.y, hi.z - 0.5), (math.sin(a) * 0.9, 0.25, 1))
        size = 0.62 - 0.11 * abs(k - 3)
        put(c.add(crystal(size, size * 0.2, 6, name='crown_ice'), 'ice' if k % 2 else 'frost', 'rigid:Head'), at - n * 0.08, (math.sin(a) * 0.75, 0.3, 1), roll=k)

    # a mane of thick fur over the shoulders
    ruff(c, (0, 0.12, 1.98), 0.62, 0.52, 0.27, 12, 'frost', 'near:Torso,Neck', tilt=0.08)

    # glacier growing out of the back, and shards on the shoulders
    back, n = c.surface((0, 0.1, 1.6), (0, 1, 0.25))
    cluster(c, back, (0, 0.8, 0.75), 1.15, 'ice', 'glacier', 'near:Torso', n=7, spread=0.6)
    low, n = c.surface((0, 0.1, 1.15), (0, 1, 0.0))
    cluster(c, low, (0, 1, 0.3), 0.6, 'glacier', 'ice', 'near:Abdomen,Torso', n=4, spread=0.7)
    def arm(s, mx):
        bone = 'LowerArm.L' if s > 0 else 'LowerArm.R'
        a, b = c.bone(bone), c.tip(bone)
        for k, t in enumerate((0.15, 0.45, 0.75)):
            p = a.lerp(b, t)
            at, n = c.surface(p, (0, 0.55, 1))
            size = 0.42 - 0.07 * k
            put(c.add(crystal(size, size * 0.26, 5, name='arm_ice'), 'ice' if k != 1 else 'frost', 'rigid:' + bone), at - n * 0.08, (0.35 * s, 0.5, 1), roll=k * 1.1)
        sh, n = c.surface((0.42 * s, 0.15, 1.75), (0.3 * s, 0.15, 1))
        cluster(c, sh, (0.5 * s, 0.2, 1), 0.5, 'frost', 'ice', 'near:Torso,Neck', n=3, spread=0.6)
    sides(arm)

    # icicle beard
    chin, n = c.surface((0, ce.y, lo.z + 0.28), (0, -1, -0.55))
    for k, dx in enumerate((-0.2, -0.07, 0.07, 0.2)):
        size = 0.3 if k in (1, 2) else 0.22
        put(c.add(crystal(size, 0.06, 5, tip=0.6, name='icicle'), 'frost', 'rigid:Head'), chin + Vector((dx, 0.03, 0.02)), (dx * 0.3, -0.25, -1))


# ------------------------------------------------------------------------------------------ Whorlbloom (Vinewhorl, stage 3)
def whorlbloom(c):
    colors(c, indigo='#43307f', lime='#93cf3a', pink='#ee6aa3', yolk='#f6cf45', leafy='#3f9648', rose='#c83f7c')
    BODY, VINE, SPOT = (2, 0), (3, 0), (1, 0)
    c.recolor('indigo', cells=[BODY])
    c.recolor('lime', cells=[VINE])
    belly = c.island(lambda lo, hi, ce, ids: len(ids) == 178)
    for i in belly: c.paint[i] = 'pink'
    vines = c.pick(cells=[VINE])
    lo, hi, ce = c.bounds(vines)
    c.scale(1.18, (0, ce.y, lo.z + 0.3), ids=vines)
    vines_pts = [c.v[i] for i in vines]

    # blossoms open at the tip of every tendril
    def tips(s, mx):
        upper = max((p for p in vines_pts if p.x * s > 0.1), key=lambda p: p.z)
        outer = max((p for p in vines_pts if p.x * s > 0 and p.z < lo.z + 0.9), key=lambda p: p.x * s)
        flower(c, upper + Vector((0, -0.05, 0.02)), (0.25 * s, -0.75, 0.6), 0.36, 'pink', 'yolk', 'rigid:Head', n=6)
        flower(c, outer + Vector((0.02 * s, -0.04, 0)), (0.6 * s, -0.75, 0.2), 0.27, 'rose', 'yolk', 'rigid:Head', n=5)
    sides(tips)

    # a collar of petals, and a great bloom on the belly
    for k in range(10):
        a = k / 10 * math.tau + 0.31
        d = Vector((math.cos(a), math.sin(a), 0))
        at, n = c.surface((0, 0.05, 1.93), d)
        root = Vector((d.x * 0.28, 0.05 + d.y * 0.25, 1.98))
        pts = [root, root + d * 0.5 + Z * 0.02, root + d * 0.95 - Z * 0.3]
        c.add(sweep(pts, leaf(0.27, 0.5), flat=0.2, up=Z, ring=6, samples=5, name='collar_petal'), 'pink' if k % 2 else 'rose', 'near:Torso,Neck', anchor=(0, 0.05, 1.9))
    blo, bhi, bce = c.bounds(belly)
    at, n = c.surface(bce, FRONT)
    flower(c, at + n * 0.03, n, 0.42, 'rose', 'yolk', 'near:Abdomen,Torso,Body', n=7, cup=0.2)

    # leaves trailing from the back, vine bracelets with a bud
    back, n = c.surface((0, 0.1, 1.5), BACK)
    for k, (dx, ln) in enumerate(((-0.3, 1.2), (0.0, 1.55), (0.3, 1.2))):
        root = back + Vector((dx * 0.6, -0.05, 0.1))
        pts = [root, root + Vector((dx * 0.6, 0.45, -0.1)), root + Vector((dx * 1.3, 0.75, -ln * 0.55)), root + Vector((dx * 1.6, 0.6, -ln))]
        c.add(sweep(pts, leaf(0.3, 0.45), flat=0.14, up=BACK, ring=8, samples=6, name='back_leaf'), 'leafy', 'near:Torso,Abdomen', anchor=back)
    def wrist(s, mx):
        bone = 'LowerArm.L' if s > 0 else 'LowerArm.R'
        a, b = c.bone(bone), c.tip(bone)
        for t in (0.55, 0.8):
            put(c.add(torus(0.17, 0.045, 'vine_ring', seg=14, ring=6), 'lime', 'rigid:' + bone), a.lerp(b, t), b - a)
        p = a.lerp(b, 0.68)
        at, n = c.surface(p, (0, 0, 1))
        flower(c, at, (0, -0.2, 1), 0.2, 'pink', 'yolk', 'rigid:' + bone, n=5)
    sides(wrist)


# ------------------------------------------------------------------------------------------ Squallfang (Zapfang, stage 3)
def squallfang(c):
    colors(c, navy='#22408f', gold='#f0bf2e', cyan='#49cdea', storm='#56637f', amber='#ee8420', pale='#dfe9f2')
    BODY, WHITE, BEAK = (2, 1), (3, 1), (4, 1)
    c.recolor('navy', cells=[BODY])
    c.recolor('amber', cells=[BEAK])
    lo, hi, ce = head_box(c)
    c.recolor('gold', cells=[WHITE], fn=lambda p, i: p.z > 2.15)

    # antlers of lightning, and a low mane of storm cloud
    def antler(s, mx):
        at, n = c.surface((0.3 * s, ce.y + 0.1, hi.z - 0.6), (0.45 * s, 0.1, 1))
        put(c.add(lightning(1.15, 0.36, 'antler', thickness=0.13), 'gold', 'rigid:Head'), at - Z * 0.12, (0.5 * s, 0.25, 1), roll=math.pi / 2 if s > 0 else -math.pi / 2)
    sides(antler)
    ruff(c, (0, 0.2, 1.84), 0.6, 0.5, 0.23, 11, 'storm', 'near:Torso,Neck', tilt=0.2)

    # dorsal fins from the crown down the back
    for k, (z, size) in enumerate(((hi.z - 0.5, 0.5), (2.35, 0.62), (1.7, 0.6), (1.35, 0.48), (1.02, 0.36))):
        at, n = c.surface((0, 0.25, z), (0, 1, 0.1))
        pts = [at - n * 0.08 + Z * 0.12, at + Vector((0, size * 0.55, size * 0.3)), at + Vector((0, size * 0.95, size * 0.75))]
        c.add(sweep(pts, fin(size * 0.42), flat=0.16, up=X, ring=8, samples=5, name='dorsal'), 'cyan', 'near', anchor=at)

    # a long tail ending in a bolt
    root, n = c.surface((0, 0.2, 0.72), (0, 1, -0.05))
    tail = [root - n * 0.1, root + Vector((0, 0.5, -0.2)), root + Vector((-0.3, 1.0, -0.15)), root + Vector((-0.55, 1.35, 0.3)), root + Vector((-0.4, 1.5, 0.75))]
    c.add(sweep(tail, [0.17, 0.13, 0.09, 0.06, 0.04], ring=8, name='tail'), 'navy', 'near:Hips', anchor=root)
    put(c.add(lightning(0.75, 0.34, 'tail_bolt'), 'gold', 'near:Hips', anchor=root), Vector(tail[-1]) - Z * 0.05, (0.15, 0.25, 1), roll=math.pi / 2)

    # fins along the forearms, a bolt on the chest
    def arm(s, mx):
        bone = 'LowerArm.L' if s > 0 else 'LowerArm.R'
        a, b = c.bone(bone), c.tip(bone)
        for k, t in enumerate((0.1, 0.5)):
            p = a.lerp(b, t)
            at, n = c.surface(p, (0, 1, 0.2))
            size = 0.5 - 0.12 * k
            pts = [at - n * 0.06, at + Vector((0.12 * s, size * 0.6, 0.05)), at + Vector((0.35 * s, size, 0.1))]
            c.add(sweep(pts, fin(size * 0.4), flat=0.16, up=Z, ring=8, samples=5, name='arm_fin'), 'cyan', 'rigid:' + bone)
    sides(arm)
    chest, n = c.surface((0, 0, 1.45), FRONT)
    put(c.add(lightning(0.5, 0.26, 'chest_bolt', thickness=0.06), 'gold', 'near', anchor=chest), chest + n * 0.0 + Z * 0.27, (0, 0.12, -1), roll=0.0)


# ------------------------------------------------------------------------------------------ Venoleap (Dartoad, stage 3)
def venoleap(c):
    colors(c, azure='#1c63c9', cobalt='#1b3a8c', toxin='#b4ec3a', orange='#f08a22', ink='#16161c')
    BODY, SPOT = (2, 8), (3, 8)
    c.recolor('azure', cells=[BODY])
    c.recolor('cobalt', cells=[BODY], fn=lambda p, i: abs(p.x) > 1.2 or p.z < 0.5)
    c.recolor('ink', cells=[SPOT])
    lo, hi, ce = head_box(c)

    # crest of fins over the head
    for k, (y, size) in enumerate(((-0.35, 0.38), (-0.08, 0.56), (0.2, 0.5), (0.42, 0.36))):
        at, n = c.surface((0, y, hi.z - 0.6), (0, y * 0.5, 1))
        pts = [at - n * 0.07 - Y * 0.1, at + Vector((0, 0.1, size * 0.6)), at + Vector((0, 0.34, size))]
        c.add(sweep(pts, fin(size * 0.5), flat=0.15, up=X, ring=8, samples=5, name='crest'), 'orange', 'rigid:Head')

    # glowing poison bulbs along the back and shoulders
    for k, (x, z, r) in enumerate(((0.22, 1.85, 0.17), (-0.22, 1.85, 0.17), (0.3, 1.5, 0.2), (-0.3, 1.5, 0.2), (0.22, 1.12, 0.16), (-0.22, 1.12, 0.16), (0, 1.68, 0.13), (0, 1.3, 0.13))):
        at, n = c.surface((x, 0.1, z), (x * 0.8, 1, 0.1))
        put(c.add(orb(r, 'bulb', seg=10, rings=7), 'toxin', 'near', anchor=at), at + n * r * 0.35, n)
        put(c.add(torus(r * 0.92, r * 0.22, 'bulb_rim', seg=12, ring=5), 'cobalt', 'near', anchor=at), at + n * 0.01, n)

    # throat sac
    chin, n = c.surface((0, ce.y, lo.z + 0.2), (0, -1, -0.8))
    put(c.add(orb(0.3, 'sac', seg=12, rings=8, scale=(1.15, 0.9, 0.85)), 'orange', 'rigid:Head'), chin - n * 0.08, Z)

    # round sticky pads on every finger, fins at the elbows
    def hand(s, mx):
        sfx = '.L' if s > 0 else '.R'
        for name in ('Pinky3', 'Middle3', 'Index3', 'Thumb2'):
            put(c.add(orb(0.1, 'pad', seg=8, rings=6), 'orange', 'rigid:' + name + sfx), c.tip(name + sfx), Z)
        a = c.bone('LowerArm' + sfx)
        at, n = c.surface(a, (0, 1, 0.1))
        pts = [at - n * 0.05, at + Vector((-0.05 * s, 0.3, 0.05)), at + Vector((-0.2 * s, 0.6, 0.12))]
        c.add(sweep(pts, fin(0.2), flat=0.18, up=Z, ring=8, samples=5, name='elbow_fin'), 'orange', 'rigid:LowerArm' + sfx)
        foot = c.bone('Foot' + sfx)
        for k, dx in enumerate((-0.16, 0.0, 0.16)):
            put(c.add(orb(0.09, 'toe', seg=8, rings=6), 'orange', 'rigid:Foot' + sfx), Vector((foot.x + dx, foot.y - 0.5, 0.07)), Z)
    sides(hand)


# ------------------------------------------------------------------------------------------ Tadbit (Dartoad line, stage 1)
def tadbit(c):
    colors(c, lime='#86c744', moss='#3f7d36', cream='#efe4b6', blush='#f08a8a')
    BODY, SPOT = (2, 8), (3, 8)
    c.recolor('lime', cells=[BODY])
    c.recolor('moss', cells=[SPOT])
    c.recolor('cream', cells=[SPOT], fn=lambda p, i: abs(p.x) < 0.5 and p.y < -0.1 and 0.7 < p.z < 2.1)
    # baby proportions: big head, stubby arms
    neck = c.bone('Neck')
    c.scale(1.28, (0, neck.y, neck.z - 0.05), bones=['Head'])
    for s in (1, -1):
        arm = [i for i in c.island(lambda lo, hi, ce, ids: len(ids) > 400 and abs(ce.x) > 0.8) if c.v[i].x * s > 0]
        c.scale((0.5, 0.8, 0.8), (0.42 * s, 0.04, 1.82), ids=arm)
        c.rebind(arm, 'UpperArm.L' if s > 0 else 'UpperArm.R')
    lo, hi, ce = head_box(c)

    # a tadpole tail with a soft fin
    root, n = c.surface((0, 0.2, 0.85), (0, 1, -0.1))
    tail = [root - n * 0.12, root + Vector((0, 0.45, -0.15)), root + Vector((0.12, 0.95, 0.05)), root + Vector((0.0, 1.35, 0.45))]
    c.add(sweep(tail, [0.26, 0.2, 0.12, 0.04], ring=8, name='tail'), 'lime', 'near:Hips', anchor=root)
    fin_pts = [Vector(tail[1]) + Z * 0.05, Vector(tail[2]) + Z * 0.12, Vector(tail[3]) + Vector((0, 0.1, 0.15))]
    c.add(sweep(fin_pts, leaf(0.3, 0.45), flat=0.12, up=X, ring=8, samples=6, name='tail_fin'), 'moss', 'near:Hips', anchor=root)

    # rosy cheeks and a little sprout on the head
    def cheek(s, mx):
        at, n = c.surface((0.38 * s, ce.y - 0.1, ce.z - 0.28), (0.75 * s, -1, -0.1))
        put(c.add(orb(0.13, 'cheek', seg=10, rings=6, scale=(1, 1, 0.35)), 'blush', 'rigid:Head'), at + n * 0.005, n)
    sides(cheek)
    top, n = c.surface((0, ce.y + 0.1, ce.z), (0, 0.1, 1))
    c.add(sweep([top - Z * 0.05, top + Vector((0.02, 0.03, 0.22)), top + Vector((0.1, 0.02, 0.38))], [0.035, 0.03, 0.025], ring=6, name='stem'), 'moss', 'rigid:Head')
    for s in (1, -1):
        base = top + Vector((0.1, 0.02, 0.38))
        c.add(sweep([base, base + Vector((0.16 * s, 0, 0.12)), base + Vector((0.36 * s, 0.02, 0.06))], leaf(0.11, 0.45), flat=0.2, up=Z, ring=6, samples=5, name='sprout'), 'lime', 'rigid:Head')



# ------------------------------------------------------------------------------------------ flying rigs: shared
def grow_wings(c, factor, min_size=150):
    """Scales both wings around their roots. Returns the wing vertex ids per side."""
    out = {}
    for s, sfx in ((1, '.L'), (-1, '.R')):
        bones = ['Wing1' + sfx, 'Wing2' + sfx, 'Wing3' + sfx, 'Wing4' + sfx]
        ids = c.pick(bones=bones, min_w=0.5)
        c.scale(factor, c.bone('Wing1' + sfx), ids=ids)
        out[s] = ids
    return out


def body_ball(c):
    """Bounds and vertex ids of the round body of a flying creature: its bulkiest island on the centre line."""
    best, size = None, 0
    for ids in c.islands():
        if len(ids) < 150: continue
        lo, hi, ce = c.bounds(ids)
        volume = (hi.x - lo.x) * (hi.y - lo.y) * (hi.z - lo.z)
        if abs(ce.x) < 0.25 and volume > size: best, size = ids, volume
    return c.bounds(best), best


# ------------------------------------------------------------------------------------------ Tempestrel (Galeplume, stage 3)
def tempestrel(c):
    colors(c, storm='#2c3872', dusk='#4b5fb5', cloud='#eef2f8', sky='#63bdf0', gold='#f0bf2e')
    BODY, GREY = (2, 19), (1, 19)
    (lo, hi, ce), ball = body_ball(c)
    c.recolor('storm', cells=[BODY])
    wings = grow_wings(c, 1.3)
    for s in wings:
        for i in wings[s]: c.paint[i] = 'cloud' if c.cell[i] == GREY else 'dusk'
    # bigger ear tufts
    for ids in c.islands():
        if 60 <= len(ids) <= 66:
            l, h, m = c.bounds(ids)
            c.scale(1.6, (m.x * 0.75, m.y, m.z - 0.05), ids=ids)
            for i in ids: c.paint[i] = 'dusk'

    # swept crest
    for k, (dx, ln, col) in enumerate(((0, 1.25, 'sky'), (-0.2, 1.0, 'cloud'), (0.2, 1.0, 'cloud'), (-0.38, 0.75, 'sky'), (0.38, 0.75, 'sky'))):
        at, n = c.surface((dx, ce.y - 0.05, ce.z), (dx * 1.2, -0.1, 1))
        pts = [at - n * 0.08, at + Vector((dx * 0.3, 0.25, ln * 0.4)), at + Vector((dx * 0.8, 0.75, ln * 0.62)), at + Vector((dx * 1.3, 1.3, ln * 0.55))]
        c.add(sweep(pts, feather(0.15), flat=0.16, up=(0, -0.4, 1), ring=8, samples=6, name='crest'), col, 'near', anchor=at)

    # fan tail
    root, n = c.surface((0, ce.y, lo.z + 0.45), (0, 1, -0.35))
    for k in range(7):
        a = (k - 3) / 3 * 0.85
        ln = 1.5 - 0.22 * abs(k - 3)
        d = Vector((math.sin(a), math.cos(a), -0.12 - 0.05 * abs(k - 3)))
        pts = [root - n * 0.1, root + d * ln * 0.5 + Z * 0.05, root + d * ln]
        c.add(sweep(pts, feather(0.19), flat=0.14, up=Z, ring=8, samples=6, name='tail'), 'cloud' if k % 2 else 'dusk', 'near', anchor=root)

    # a bank of storm cloud under the body, gold talons below it
    ruff(c, (0, ce.y + 0.08, lo.z + 0.2), 0.52, 0.5, 0.26, 10, 'cloud', 'near', tilt=0.05, anchor=(0, ce.y, lo.z + 0.3))
    def talon(s, mx):
        base = Vector((0.24 * s, ce.y - 0.1, lo.z + 0.05))
        for k, dx in enumerate((-0.1, 0.0, 0.1)):
            pts = [base + Vector((dx, 0, 0)), base + Vector((dx * 1.6, -0.12, -0.2)), base + Vector((dx * 2.0, -0.26, -0.26))]
            c.add(sweep(pts, horn(0.05, 0.6), ring=6, samples=4, name='talon'), 'gold', 'near', anchor=(0, ce.y, lo.z + 0.3))
    sides(talon)
    brow, n = c.surface((0, ce.y, ce.z + 0.25), (0, -1, 0.55))
    put(c.add(gem(0.11, 'brow_gem', scale=(1, 0.5, 1.3)), 'gold', 'near', anchor=brow), brow + n * 0.02, Z)


# ------------------------------------------------------------------------------------------ Thundrone (Stormbuzz, stage 3)
def thundrone(c):
    colors(c, volt='#ffd023', navy='#171c38', glass='#a6e6f6', cyan='#35c9ee', fluff='#f3f1e6')
    BLACK, STRIPE, WING = (2, 23), (3, 23), (4, 23)
    (lo, hi, ce), ball = body_ball(c)
    c.recolor('navy', cells=[BLACK])
    c.recolor('volt', cells=[STRIPE])
    c.recolor('glass', cells=[WING])
    grow_wings(c, 1.25)

    # a second, lower pair of wings
    def wing(s, mx):
        sfx = '.L' if s > 0 else '.R'
        a = c.bone('Wing1' + sfx)
        pts = [a + Vector((0, 0, -0.12)), a + Vector((0.6 * s, 0.35, -0.3)), a + Vector((1.2 * s, 0.75, -0.42)), a + Vector((1.7 * s, 1.05, -0.38))]
        c.add(sweep(pts, feather(0.3), flat=0.08, up=Z, ring=8, samples=6, name='low_wing'), 'glass', 'rigid:Wing1' + sfx)
    sides(wing)

    # a fluffy collar, a queen's crown, bolts on the antennae
    ruff(c, (0, ce.y + 0.12, ce.z + 0.02), 0.74, 0.66, 0.2, 14, 'fluff', 'near', tilt=0.42, anchor=ce, lumpy=0.1)
    top, n = c.surface((0, ce.y + 0.05, ce.z), (0, 0.1, 1))
    put(c.add(crown(0.24, 0.3, points=5, thickness=0.16, name='crown'), 'volt', 'near', anchor=top), top - Z * 0.06, (0, 0.1, 1))
    put(c.add(gem(0.09, 'crown_gem'), 'cyan', 'near', anchor=top), top + Vector((0, -0.25, 0.08)), Z)
    black = c.pick(cells=[BLACK])
    def antenna(s, mx):
        tip = max((c.v[i] for i in black if c.v[i].x * s > 0.05), key=lambda p: p.z)
        put(c.add(lightning(0.6, 0.24, 'antenna_bolt', thickness=0.09), 'cyan', 'near', anchor=tip), tip - Z * 0.08, (0.3 * s, 0, 1), roll=math.pi / 2 if s > 0 else -math.pi / 2)
    sides(antenna)

    # a long charged stinger and bolts along the back
    tail, n = c.surface((0, ce.y + 0.25, lo.z + 0.5), (0, 0.6, -1))
    pts = [tail - n * 0.15, tail + Vector((0, 0.22, -0.4)), tail + Vector((0, 0.3, -0.95))]
    c.add(sweep(pts, [0.24, 0.15, 0.0], ring=8, samples=6, name='stinger'), 'cyan', 'near', anchor=tail)
    put(c.add(torus(0.23, 0.06, 'stinger_ring', seg=14, ring=6), 'volt', 'near', anchor=tail), tail + Vector((0, 0.06, -0.1)), (0, 0.45, -1))
    for k, (z, size) in enumerate(((ce.z + 0.35, 0.5), (ce.z - 0.05, 0.62), (ce.z - 0.45, 0.5))):
        at, n = c.surface((0, ce.y, z), (0, 1, 0.2 - 0.25 * k))
        put(c.add(lightning(size, size * 0.42, 'back_bolt', thickness=0.09), 'volt', 'near', anchor=at), at - n * 0.08, n + Z * 0.5, roll=math.pi / 2)


# ------------------------------------------------------------------------------------------ Voltquin (Voltrio, stage 3)
def voltquin(c):
    colors(c, amp='#f2b61c', royal='#353c8c', cyan='#4fd2f0', white='#eef0f2', ink='#1a1b22', deep='#252a63')
    BODY, HAT, WING = (2, 22), (3, 22), (4, 22)
    c.recolor('amp', cells=[BODY])
    c.recolor('royal', cells=[HAT])
    c.recolor('cyan', cells=[WING])
    grow_wings(c, 1.3)
    hat = c.pick(cells=[HAT])
    hlo, hhi, hce = c.bounds(hat)

    # two more eyes, on stalks: five in all
    def stalk(s, mx):
        root, n = c.surface((0.55 * s, -0.1, 2.05), (0.9 * s, -0.5, 0.45))
        eye = root + Vector((0.62 * s, -0.42, 0.5))
        pts = [root - n * 0.1, root + Vector((0.28 * s, -0.1, 0.12)), eye - Vector((0.12 * s, -0.08, 0.1))]
        c.add(sweep(pts, [0.15, 0.11, 0.12], ring=8, samples=5, name='stalk'), 'amp', 'rigid:Head')
        look = Vector((0.25 * s, -1, 0.05)).normalized()
        c.add(put(orb(0.27, 'eye', seg=14, rings=9), eye), 'white', 'rigid:Head')
        c.add(put(orb(0.285, 'lid', seg=14, rings=9, scale=(1, 1, 0.5)), eye + Z * 0.085, Z), 'amp', 'rigid:Head')
        put(c.add(orb(0.1, 'pupil', seg=10, rings=6, scale=(1, 1, 0.3)), 'ink', 'rigid:Head'), eye + look * 0.25, look)
    sides(stalk)

    # bolts crown the hat, a charged orb floats above it
    for k, (x, y, size) in enumerate(((0, 0.2, 1.1), (-0.55, 0.45, 0.8), (0.55, 0.45, 0.8))):
        at, n = c.surface((x, hce.y + y - 0.4, hce.z), (x * 0.6, 0.15, 1))
        put(c.add(lightning(size, size * 0.34, 'hat_bolt', thickness=0.12), 'cyan', 'rigid:Head'), at - Z * 0.15, (x * 0.5, 0.1, 1), roll=0.0)
    band, n = c.surface((0, -0.2, hlo.z + 0.5), FRONT)
    put(c.add(gem(0.2, 'hat_gem', scale=(1, 0.5, 1.2)), 'cyan', 'rigid:Head'), band + n * 0.03, Z)

    # trailing bolt tails
    (lo, hi, ce), ball = body_ball(c)
    for k, dx in enumerate((-0.38, 0.0, 0.38)):
        root, n = c.surface((dx, ce.y + 0.25, lo.z + 0.6), (dx, 0.5, -1))
        put(c.add(lightning(0.95 - 0.2 * abs(k - 1), 0.3, 'tail_bolt', thickness=0.1), 'cyan' if k == 1 else 'royal', 'near', anchor=root),
            root - n * 0.1, (dx * 0.6, 0.55, -1), roll=0.0)


# ------------------------------------------------------------------------------------------ Flaperor (Flapking, stage 3)
def flaperor(c):
    colors(c, emerald='#1c8a57', velvet='#a5223d', gold='#eab52c', ermine='#f4f0e4', ruby='#d3263c', sapphire='#2f6fe0', pine='#136443')
    GREEN, PURPLE, CLAW, CROWN = (2, 27), (3, 27), (1, 27), (6, 27)
    c.recolor('emerald', cells=[GREEN])
    wings = grow_wings(c, 1.32)
    for s in wings:
        for i in wings[s]:
            cell = c.cell[i]
            c.paint[i] = 'velvet' if cell == PURPLE else 'gold' if cell == CLAW else 'pine'
    crown_ids = c.pick(cells=[CROWN])
    klo, khi, kce = c.bounds(crown_ids)
    c.scale(1.45, (kce.x, kce.y, klo.z + 0.05), ids=crown_ids)
    klo, khi, kce = c.bounds(crown_ids)

    # imperial crown: arches, an orb on top, jewels round the band
    r = (khi.x - klo.x) * 0.5
    for a in (0.0, math.pi / 2):
        arch = torus(r * 0.86, 0.05, 'arch', seg=18, ring=6)
        arch.matrix_world = Matrix.Translation((kce.x, kce.y, klo.z + (khi.z - klo.z) * 0.72)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Diagonal((1, 0.82, 1, 1))
        c.add(arch, 'gold', 'rigid:Head')
    c.add(put(orb(0.13, 'crown_orb', seg=12, rings=8), (kce.x, kce.y, klo.z + (khi.z - klo.z) * 0.72 + r * 0.86 * 0.82 + 0.1)), 'ruby', 'rigid:Head')
    c.add(put(orb(0.3, 'crown_cap', seg=12, rings=8, scale=(1.5, 1.5, 0.95)), (kce.x, kce.y, klo.z + (khi.z - klo.z) * 0.55)), 'velvet', 'rigid:Head')
    for k in range(8):
        a = k / 8 * math.tau
        p = Vector((kce.x + math.cos(a) * r * 0.9, kce.y + math.sin(a) * r * 0.9, klo.z + 0.2))
        put(c.add(gem(0.085, 'jewel'), 'ruby' if k % 2 else 'sapphire', 'rigid:Head'), p, (math.cos(a), math.sin(a), 0))

    # ermine collar and a velvet cape
    (lo, hi, ce), ball = body_ball(c)
    neck = Vector((0, 0.12, 1.72))
    ruff(c, neck, 0.72, 0.62, 0.22, 14, 'ermine', 'near:Neck,Torso', tilt=0.3, anchor=(0, 0.3, 1.8), lumpy=0.1)
    cape = cloth(1.5, 2.1, cols=8, rows=9, wave=0.16, flare=1.5, thickness=0.05, curl=0.5, name='cape', split=0)
    cape.matrix_world = Matrix.Translation((0, 0.68, 1.95)) @ Matrix.Rotation(math.radians(-22), 4, 'X')
    c.add(cape, 'velvet', 'near:Neck,Torso', anchor=(0, 0.5, 1.9))
    hem = [cape.matrix_world @ Vector((u * 1.5 * 1.5, math.sin(u * math.pi * 3) * 0.16 + 0.5, -2.1)) for u in (-0.5, -0.3, -0.1, 0.1, 0.3, 0.5)]
    c.add(sweep(hem, 0.1, ring=8, samples=4, name='cape_hem'), 'ermine', 'near:Neck,Torso', anchor=(0, 0.5, 1.9))
    for s in (1, -1):
        edge = [cape.matrix_world @ Vector((s * 0.5 * 1.5 * lerp(1, 1.5, v), 0.5 * v * v - s * 0.16 * v, -2.1 * v)) for v in (0.0, 0.33, 0.66, 1.0)]
        c.add(sweep(edge, 0.07, ring=6, samples=4, name='cape_edge'), 'gold', 'near:Neck,Torso', anchor=(0, 0.5, 1.9))

    # a chain of office
    chest, n = c.surface((0, 0, 1.55), (0, -1, -0.3))
    put(c.add(gem(0.16, 'medal', scale=(1, 0.5, 1.2)), 'sapphire', 'near', anchor=chest), chest + n * 0.03, Z)
    put(c.add(torus(0.2, 0.045, 'medal_ring', seg=14, ring=6, scale=(1, 1.2, 1)), 'gold', 'near', anchor=chest), chest + n * 0.01, n)


# ------------------------------------------------------------------------------------------ Mournblaze (Grimwick, stage 3)
def mournblaze(c):
    colors(c, abyss='#14313b', pale='#e9e3d0', soul='#35dccb', core='#cdfff3', horn='#26262e', teal='#1d5560')
    CLOAK, SKULL = (2, 25), (3, 25)
    c.recolor('abyss', cells=[CLOAK])
    c.recolor('pale', cells=[SKULL])
    c.recolor('teal', cells=[CLOAK], fn=lambda p, i: abs(p.x) > 1.9)
    skull = c.pick(cells=[SKULL])
    lo, hi, ce = c.bounds(skull)

    # ghost fire: a crown of it, a glow in each socket, wisps adrift at the sides
    for k in range(5):
        a = (k - 2) / 2 * 0.9
        at, n = c.surface((math.sin(a) * 0.3, ce.y + 0.12, ce.z), (math.sin(a) * 0.7, 0.2, 1))
        h = 0.95 - 0.22 * abs(k - 2)
        c.add(flame(at - Z * 0.1, h, 0.16, lean=(math.sin(a) * 0.25, 0.12, 0), name='soul_flame'), 'soul', 'rigid:Head')
        c.add(flame(at - Z * 0.02, h * 0.55, 0.09, lean=(math.sin(a) * 0.1, 0.05, 0), name='soul_core'), 'core', 'rigid:Head')
    def socket(s, mx):
        eye = Vector((0.23 * s, lo.y + 0.2, ce.z + 0.12))
        c.add(put(orb(0.13, 'socket_glow', seg=10, rings=7), eye), 'soul', 'rigid:Head')
        c.add(put(orb(0.06, 'socket_core', seg=8, rings=5), eye + Vector((0, -0.09, 0))), 'core', 'rigid:Head')
        wisp = Vector((1.25 * s, 0.35, 2.75))
        c.add(flame(wisp, 0.5, 0.13, lean=(0.08 * s, 0.1, 0), name='wisp'), 'soul', 'near:Neck', anchor=(0, 0.2, 2.0))
        c.add(put(orb(0.15, 'wisp_ball', seg=10, rings=7), wisp + Z * 0.05), 'soul', 'near:Neck', anchor=(0, 0.2, 2.0))
        c.add(put(orb(0.08, 'wisp_core', seg=8, rings=5), wisp + Vector((0, -0.08, 0.08))), 'core', 'near:Neck', anchor=(0, 0.2, 2.0))
        # horns curling forward from the temples
        at, n = c.surface(ce, (s, 0.3, 0.35))
        pts = [at - n * 0.08, at + Vector((0.35 * s, 0.15, 0.2)), at + Vector((0.6 * s, -0.05, 0.55)), at + Vector((0.5 * s, -0.4, 0.85)), at + Vector((0.28 * s, -0.62, 0.8))]
        c.add(sweep(pts, [0.17, 0.15, 0.11, 0.06, 0.0], ring=8, samples=6, name='horn'), 'horn', 'rigid:Head')
    sides(socket)

    # bone spines down the back of the cloak, ragged tails below
    for k, z in enumerate((2.05, 1.7, 1.35, 1.0)):
        at, n = c.surface((0, 0.3, z), (0, 1, 0.1))
        ln = 0.42 - 0.05 * k
        c.add(sweep([at - n * 0.06, at + Vector((0, ln * 0.7, ln * 0.3)), at + Vector((0, ln, ln * 0.8))], horn(0.085), ring=6, name='spine'), 'pale', 'near', anchor=at)
    for k, (dx, ln) in enumerate(((-0.38, 1.0), (0.38, 1.0), (-0.16, 1.3), (0.16, 1.3))):
        root, n = c.surface((dx, 0.3, 1.05), (dx, 1, -0.3))
        pts = [root - n * 0.08, root + Vector((dx * 0.4, 0.25, -ln * 0.4)), root + Vector((dx * 0.9, 0.2, -ln * 0.75)), root + Vector((dx * 0.7, 0.4, -ln))]
        c.add(sweep(pts, feather(0.2), flat=0.14, up=BACK, ring=8, samples=6, name='tatter'), 'teal' if k < 2 else 'abyss', 'soft:Body1,Body2,Body3,Body4,Neck,Torso')


# ------------------------------------------------------------------------------------------ Totemarch (Totemwing, stage 3)
def totemarch(c):
    colors(c, basalt='#2b3040', turq='#27b3aa', gold='#e3a72a', red='#c8422c', bonew='#eee6d2')
    BODY, WING = (2, 26), (3, 26)
    c.recolor('basalt', cells=[BODY])
    c.recolor('turq', cells=[WING])
    grow_wings(c, 1.22)
    top = c.island(lambda lo, hi, ce, ids: len(ids) == 444)
    tlo, thi, tce = c.bounds(top)

    # a second pair of blade wings
    def wing(s, mx):
        sfx = '.L' if s > 0 else '.R'
        a = c.bone('Wing1' + sfx)
        pts = [a + Vector((-0.05 * s, 0, -0.35)), a + Vector((0.55 * s, 0.3, -0.62)), a + Vector((1.15 * s, 0.6, -0.8)), a + Vector((1.6 * s, 0.85, -0.78))]
        c.add(sweep(pts, feather(0.27), flat=0.1, up=Z, ring=8, samples=6, name='low_wing'), 'gold', 'rigid:Wing1' + sfx)
    sides(wing)

    # golden rings between the stacked heads
    for z, r in ((2.62, 0.47), (1.52, 0.6)):
        put(c.add(torus(r, 0.085, 'ring', seg=20, ring=8), 'gold', 'near', anchor=(0, 0, z)), (0, 0.0, z), Z)

    # a feather headdress behind the top head
    for k in range(9):
        a = (k - 4) / 4 * 1.25
        ln = 1.35 - 0.12 * abs(k - 4)
        root = Vector((math.sin(a) * 0.3, tce.y + 0.28, tce.z - 0.25))
        d = Vector((math.sin(a) * 0.95, 0.35, math.cos(a)))
        pts = [root, root + d * ln * 0.5 + Y * 0.08, root + d * ln + Y * 0.3]
        c.add(sweep(pts, feather(0.16), flat=0.14, up=FRONT, ring=8, samples=6, name='plume'), ('red', 'turq', 'gold')[k % 3], 'rigid:Head')
    band = torus(0.46, 0.07, 'band', seg=20, ring=6, scale=(1, 1, 1.6))
    put(c.add(band, 'red', 'rigid:Head'), (0, tce.y, tce.z - 0.42), Z)

    # a carved beak and painted fangs
    beak, n = c.surface((0, tce.y, tce.z - 0.55), FRONT)
    pts = [beak - n * 0.1, beak + Vector((0, -0.3, -0.05)), beak + Vector((0, -0.46, -0.3))]
    c.add(sweep(pts, [0.17, 0.13, 0.0], flat=0.8, ring=8, samples=5, name='beak'), 'gold', 'rigid:Head')
    def fang(s, mx):
        at, n = c.surface((0.28 * s, 0, 1.42), (0.3 * s, -1, -0.1))
        pts = [at - n * 0.05, at + Vector((0.02 * s, -0.1, -0.2)), at + Vector((0, -0.06, -0.42))]
        c.add(sweep(pts, horn(0.07, 0.7), ring=6, samples=4, name='fang'), 'bonew', 'near', anchor=at)
        brow, n = c.surface((0.25 * s, tce.y, tce.z + 0.02), (0.35 * s, -1, 0.45))
        pts = [brow + Vector((-0.16 * s, -0.02, -0.06)), brow + Vector((0.04 * s, -0.05, 0.03)), brow + Vector((0.24 * s, 0.03, 0.12))]
        c.add(sweep(pts, [0.05, 0.065, 0.03], flat=0.5, ring=6, samples=4, name='brow'), 'red', 'rigid:Head')
    sides(fang)

    # trailing tail feathers
    (lo, hi, ce), ball = body_ball(c)
    for k, dx in enumerate((-0.25, 0.0, 0.25)):
        root, n = c.surface((dx, 0.15, lo.z + 0.5), (dx, 0.7, -1))
        ln = 1.2 if k == 1 else 0.9
        pts = [root - n * 0.08, root + Vector((dx * 0.6, 0.3, -ln * 0.5)), root + Vector((dx * 1.2, 0.55, -ln))]
        c.add(sweep(pts, feather(0.16), flat=0.14, up=BACK, ring=8, samples=6, name='tail_feather'), ('turq', 'red', 'turq')[k], 'near', anchor=root)


# ------------------------------------------------------------------------------------------ Zephyrion (Zephwing, stage 3)
def zephyrion(c):
    colors(c, orchid='#8a3aa6', sky='#55c2f0', gold='#efbe3c', cloud='#f3f6fb', plum='#5d2a78')
    BODY, MEMBRANE, HORN = (2, 29), (3, 29), (5, 29)
    c.recolor('orchid', cells=[BODY])
    c.recolor('sky', cells=[MEMBRANE])
    c.recolor('gold', cells=[HORN])
    grow_wings(c, 1.35)
    horns = c.pick(cells=[HORN])
    for s in (1, -1):
        ids = [i for i in horns if c.v[i].x * s > 0]
        lo, hi, ce = c.bounds(ids)
        c.scale(1.7, (ce.x, ce.y, lo.z), ids=ids)
    (lo, hi, ce), ball = body_ball(c)

    # a second pair of horns sweeping back, a sail on the crown
    def horn2(s, mx):
        at, n = c.surface(ce, (0.75 * s, 0.35, 0.6), only=ball)
        pts = [at - n * 0.08, at + Vector((0.3 * s, 0.3, 0.3)), at + Vector((0.5 * s, 0.75, 0.42)), at + Vector((0.45 * s, 1.15, 0.3))]
        c.add(sweep(pts, [0.13, 0.1, 0.06, 0.0], ring=8, samples=6, name='back_horn'), 'gold', 'near:Head,Neck,Torso', anchor=at)
    sides(horn2)
    for k, (y, size) in enumerate(((-0.15, 0.4), (0.12, 0.6), (0.4, 0.5))):
        at, n = c.surface((0, y, ce.z), (0, y * 0.6, 1))
        pts = [at - n * 0.08 - Y * 0.08, at + Vector((0, 0.12, size * 0.6)), at + Vector((0, 0.4, size))]
        c.add(sweep(pts, fin(size * 0.5), flat=0.14, up=X, ring=8, samples=5, name='sail'), 'sky', 'near:Head,Neck,Torso', anchor=at)

    # a collar of cloud and long ribbon tails
    ruff(c, (0, ce.y + 0.1, lo.z + 0.42), 0.6, 0.55, 0.22, 12, 'cloud', 'near:Head,Neck,Torso', tilt=0.12, anchor=(0, ce.y + 0.2, lo.z + 0.6))
    for k, (dx, ln, col) in enumerate(((-0.32, 1.6, 'sky'), (0.32, 1.6, 'sky'), (0.0, 2.1, 'cloud'))):
        root, n = c.surface((dx, ce.y + 0.3, lo.z + 0.55), (dx, 0.8, -0.6))
        pts = [root - n * 0.1, root + Vector((dx * 0.5, 0.5, -ln * 0.25)), root + Vector((dx * 1.4, 0.75, -ln * 0.55)), root + Vector((dx * 0.6, 1.2, -ln * 0.8)), root + Vector((dx * 1.5, 1.35, -ln))]
        c.add(sweep(pts, lambda t: 0.16 * (0.5 + 0.5 * smooth(t / 0.25)) * (1 - 0.5 * smooth((t - 0.7) / 0.3)), flat=0.12, up=BACK, ring=8, samples=7,
                    twist=1.2 * (1 if dx >= 0 else -1), name='ribbon'), col, 'near:Head,Neck,Torso', anchor=(0, ce.y + 0.2, lo.z + 0.6))


# ------------------------------------------------------------------------------------------ Zephlet (Zephwing line, stage 1)
def zephlet(c):
    colors(c, peach='#f3a0b8', mint='#a5e3d4', cream='#fbeed2', rose='#e0708f')
    BODY, MEMBRANE, HORN = (2, 29), (3, 29), (5, 29)
    c.recolor('peach', cells=[BODY])
    c.recolor('mint', cells=[MEMBRANE])
    c.recolor('cream', cells=[HORN])
    grow_wings(c, 0.62)
    horns = c.pick(cells=[HORN])
    for s in (1, -1):
        ids = [i for i in horns if c.v[i].x * s > 0]
        lo, hi, ce = c.bounds(ids)
        c.scale((0.9, 0.9, 0.4), (ce.x, ce.y, lo.z), ids=ids)
        arm = [i for i in c.island(lambda lo, hi, ce, ids: 300 < len(ids) < 400 and abs(ce.x) > 1.0) if c.v[i].x * s > 0]
        c.scale(0.5, (0.5 * s, 0.0, 1.62), ids=arm)
        c.rebind(arm, 'UpperArm.L' if s > 0 else 'UpperArm.R')
    tongue = c.island(lambda lo, hi, ce, ids: len(ids) == 175)
    tlo, thi, tce = c.bounds(tongue)
    c.scale(0.45, (tce.x, tce.y + 0.1, thi.z), ids=tongue)
    (lo, hi, ce), ball = body_ball(c)
    # a curl of fluff and rosy cheeks
    top, n = c.surface((0, ce.y - 0.05, ce.z), (0, -0.15, 1))
    pts = [top - Z * 0.06, top + Vector((0, -0.05, 0.25)), top + Vector((0.14, -0.2, 0.36)), top + Vector((0.2, -0.32, 0.22)), top + Vector((0.12, -0.3, 0.1))]
    c.add(sweep(pts, [0.1, 0.09, 0.075, 0.06, 0.03], ring=8, samples=6, name='curl'), 'rose', 'near:Head,Neck,Torso', anchor=top)
    def cheek(s, mx):
        at, n = c.surface((0.42 * s, ce.y - 0.2, ce.z - 0.3), (0.8 * s, -1, -0.25))
        put(c.add(orb(0.12, 'cheek', seg=10, rings=6, scale=(1, 1, 0.35)), 'rose', 'near:Head,Neck,Torso', anchor=at), at + n * 0.005, n)
    sides(cheek)


# ------------------------------------------------------------------------------------------ Shardlet (Prismite line, stage 1)
def shardlet(c):
    colors(c, lilac='#b49ae6', gem='#7fe0f0', white='#f2f6ff')
    BODY = (2, 28)
    c.recolor('lilac', cells=[BODY])
    # the arms have not grown yet: fold them away inside the body
    for ids in c.islands():
        lo, hi, ce = c.bounds(ids)
        if len(ids) < 400 and abs(ce.x) > 0.9:
            c.scale(0.03, (0.2 if ce.x > 0 else -0.2, 0.1, 1.62), ids=ids)
            c.rebind(ids, 'Neck')
    tail = ['Body2', 'Body3', 'Body4', 'Body5', 'Body6', 'Body7']
    tail = [b for b in tail if b in c.arm.data.bones]
    c.scale(0.42, c.bone('Body1') + Vector((0, 0, 0.1)), bones=tail)
    (lo, hi, ce), ball = body_ball(c)
    top, n = c.surface((0, ce.y, ce.z), (0, 0.05, 1))
    cluster(c, top, (0, 0.05, 1), 0.55, 'gem', 'white', 'near', n=3, spread=0.75, anchor=top)
    def cheek(s, mx):
        at, n = c.surface((0.45 * s, ce.y - 0.2, 1.72), (0.8 * s, -1, -0.3), only=ball)
        put(c.add(gem(0.09, 'cheek_gem', scale=(1, 1, 0.5)), 'gem', 'near', anchor=at), at + n * 0.01, n)
    sides(cheek)


# ------------------------------------------------------------------------------------------ Prismarch (Prismite, stage 3)
def prismarch(c):
    colors(c, amethyst='#56309a', cyan='#62e2f4', pink='#f48fce', white='#f2f6ff', deep='#3a1f70', gold='#f1c84a')
    BODY = (2, 28)
    c.recolor('amethyst', cells=[BODY])
    c.recolor('deep', cells=[BODY], fn=lambda p, i: abs(p.x) > 1.5 or p.z < 1.0)
    for s in (1, -1):
        arm = [i for i in c.island(lambda lo, hi, ce, ids: 290 < len(ids) < 320 and abs(ce.x) > 1.0) if c.v[i].x * s > 0]
        c.scale((1.0, 1.25, 1.25), (0, 0.0, 1.62), ids=arm)
    (lo, hi, ce), ball = body_ball(c)
    head = c.bounds(c.pick(bones=['Head', 'Neck'], min_w=0.6))
    hc = Vector((0, head[2].y, head[2].z))

    # a crown of prisms, clusters on the shoulders and along the forearms
    top, n = c.surface(hc, (0, 0.1, 1))
    cluster(c, top, (0, 0.15, 1), 1.25, 'cyan', 'pink', 'rigid:Head', n=7, spread=0.6)
    def side(s, mx):
        at, n = c.surface(hc, (0.9 * s, 0.25, 0.45))
        cluster(c, at, (0.9 * s, 0.3, 0.6), 0.8, 'pink', 'white', 'rigid:Head', n=4, spread=0.6)
        sfx = '.L' if s > 0 else '.R'
        a, b = c.bone('LowerArm' + sfx), c.tip('LowerArm' + sfx)
        for k, t in enumerate((0.1, 0.4, 0.7)):
            p = a.lerp(b, t)
            at, n = c.surface(p, (0, 0.3, 1))
            size = 0.5 - 0.08 * k
            put(c.add(crystal(size, size * 0.24, 6, name='arm_prism'), ('cyan', 'white', 'pink')[k], 'rigid:LowerArm' + sfx), at - n * 0.08, (0.3 * s, 0.35, 1), roll=k)
        # prisms adrift beside it
        float_at = Vector((1.15 * s, 0.75, 2.75))
        ob = crystal(0.5, 0.14, 6, tip=0.5, base=0.1, name='float_prism')
        put(c.add(ob, 'cyan' if s > 0 else 'pink', 'near:Neck,Head', anchor=hc), float_at, (0.15 * s, 0, 1))
        ob = crystal(0.32, 0.14, 6, tip=0.95, base=1.0, name='float_prism_low')
        put(c.add(ob, 'cyan' if s > 0 else 'pink', 'near:Neck,Head', anchor=hc), float_at, (-0.15 * s, 0, -1))
    sides(side)
    # a prism heart, and a jewel at the tip of the tail
    chest, n = c.surface((0, 0, 1.45), FRONT)
    put(c.add(gem(0.22, 'heart', scale=(1, 0.5, 1.3)), 'white', 'near', anchor=chest), chest + n * 0.03, Z)
    put(c.add(torus(0.28, 0.05, 'heart_ring', seg=14, ring=6, scale=(1, 1.3, 1)), 'gold', 'near', anchor=chest), chest + n * 0.01, n)
    tails = [b.name for b in c.arm.data.bones if b.name.startswith('Body')]
    last = sorted(tails)[-1]
    tip = c.tip(last)
    cluster(c, tip, (c.tip(last) - c.bone(last)), 0.6, 'cyan', 'pink', 'rigid:' + last, n=4, spread=0.7)


# ------------------------------------------------------------------------------------------ Thornolith (Thornrock, stage 3)
def thornolith(c):
    colors(c, slate='#3b4457', crystal='#74d6e6', amethyst='#9a6be0', moss='#5d9b3c', stone='#687186', white='#eefbff')
    BODY, SPIKE = (2, 15), (1, 15)
    c.recolor('slate', cells=[BODY])
    centre = Vector((0, 0.1, 1.4))
    k = 0
    for ids in c.islands():
        if c.cell[ids[0]] != SPIKE: continue
        lo, hi, ce = c.bounds(ids)
        base = min((c.v[i] for i in ids), key=lambda p: (p - centre).length)
        c.scale(1.3, base, ids=ids)
        for i in ids: c.paint[i] = 'crystal' if k % 3 else 'amethyst'
        k += 1

    # great crystal growths on the crown and flanks
    top, n = c.surface(centre, (0, 0.2, 1))
    cluster(c, top, (0, 0.25, 1), 2.1, 'white', 'crystal', 'near', n=6, spread=0.5)
    def flank(s, mx):
        at, n = c.surface(centre, (s, 0.5, 0.35))
        cluster(c, at, (s, 0.45, 0.6), 1.5, 'amethyst', 'crystal', 'near', n=5, spread=0.55)
        # stone tusks under the eye
        at, n = c.surface(centre, (0.55 * s, -1, -0.45))
        pts = [at - n * 0.15, at + Vector((0.12 * s, -0.45, 0.1)), at + Vector((0.1 * s, -0.7, 0.55)), at + Vector((0.0, -0.62, 0.95))]
        c.add(sweep(pts, [0.26, 0.22, 0.14, 0.0], ring=8, samples=6, name='tusk'), 'white', 'near', anchor=at)
    sides(flank)
    # a heavy stone brow over the eye, moss round the base
    pts = []
    for a in (-1.0, -0.5, 0.0, 0.5, 1.0):
        at, n = c.surface(centre + Vector((0, 0, 0.5)), (math.sin(a) * 0.9, -1, 0.75 - 0.25 * abs(a)))
        pts.append(at + n * 0.02)
    c.add(sweep(pts, [0.16, 0.24, 0.28, 0.24, 0.16], flat=0.7, up=Z, ring=8, samples=5, name='brow'), 'stone', 'near', anchor=pts[2])
    ruff(c, (0, 0.15, 0.3), 1.55, 1.6, 0.42, 14, 'moss', 'near:Body,Head', tilt=0.0, anchor=(0, 0, 0.4), res=0.16, lumpy=0.25)


# ================================================================== Mistfen Marsh families (Storm Crest update)
# The storm-cap mushrooms (electric): Sparkspore -> Lumicap -> Stormcap. Their caps soak up the marsh's
# thunderstorms and glow at night.
def cap_spots(c, centre, dirs, size, color, bind):
    """Round glowing spots pressed into a mushroom cap."""
    for k, d in enumerate(dirs):
        at, n = c.surface(centre, d)
        s = size * (1.0 if k % 2 == 0 else 0.72)
        put(c.add(orb(s, 'spot', seg=12, rings=7, scale=(1, 1, 0.32)), color, bind), at + n * 0.01, n)


def sparkspore(c):
    colors(c, indigo='#2e3577', cream='#efe7d4', glow='#ffe14a', cheek='#ff9f5a', volt='#ffc21f')
    BODY, CAP = (2, 10), (5, 10)
    c.recolor('indigo', cells=[CAP])
    c.recolor('cream', cells=[BODY])
    lo, hi, ce = c.bounds(c.pick(cells=[CAP]))
    # a wider, flatter cap
    c.scale((1.12, 1.12, 0.92), (0, ce.y, lo.z + 0.2), bones=['Head3'])
    lo, hi, ce = c.bounds(c.pick(cells=[CAP]))
    centre = Vector((0, ce.y, lo.z + 0.2))
    dirs = [(0, -0.6, 1), (0.8, -0.3, 0.7), (-0.8, -0.3, 0.7), (0.5, 0.6, 0.8), (-0.5, 0.6, 0.8), (0, 0.1, 1), (0.95, 0.35, 0.3), (-0.95, 0.35, 0.3)]
    cap_spots(c, centre, dirs, 0.2, 'glow', 'rigid:Head3')
    # a bolt-shaped sprout on top
    top, n = c.surface(centre, (0.15, 0.1, 1))
    put(c.add(lightning(0.62, 0.28, 'sprout_bolt', thickness=0.11), 'volt', 'rigid:Head3'), top - Z * 0.1, (0.25, 0.05, 1), roll=math.pi / 2)
    # rosy cheeks
    def cheek(s, mx):
        at, n = c.surface((0.5 * s, -0.4, 1.0), (0.7 * s, -1, -0.15))
        put(c.add(orb(0.13, 'cheek', seg=10, rings=6, scale=(1, 1, 0.35)), 'cheek', 'near'), at + n * 0.005, n)
    sides(cheek)


def lumicap(c):
    colors(c, navy='#1f2a5c', teal='#2b7f8f', cream='#e9e0cb', glow='#ffe14a', cyan='#7fe8ff', volt='#ffc21f')
    BODY, SPIKE, CAP = (2, 10), (5, 10), (3, 10)
    c.recolor('cream', cells=[BODY])
    # the cap goes storm navy, its spikes turn into glowing studs
    c.recolor('navy', cells=[CAP])
    c.recolor('glow', cells=[SPIKE])
    lo, hi, ce = c.bounds(c.pick(cells=[CAP]))
    # lanterns hang from the rim on short strings
    for k in range(7):
        a = k / 7 * math.tau + 0.25
        d = Vector((math.cos(a), math.sin(a), 0))
        at, n = c.surface(Vector((0, ce.y, lo.z + 0.35)), d)
        at = at - d * 0.18
        bulb = at + Vector((0, 0, -0.5))
        c.add(sweep([at + Z * 0.05, at + Vector((0, 0, -0.25)), bulb + Z * 0.08], [0.025, 0.02, 0.02], ring=5, samples=4, name='string'), 'teal', 'rigid:Head3')
        c.add(put(orb(0.12, 'lantern', seg=10, rings=7, scale=(1, 1, 1.25)), bulb), 'cyan' if k % 2 else 'glow', 'rigid:Head3')
    # two coil antennae
    def coil(s, mx):
        at, n = c.surface((0.45 * s, ce.y + 0.1, hi.z - 0.2), (0.5 * s, 0.1, 1))
        pts = [at - n * 0.05, at + Vector((0.12 * s, 0.02, 0.35)), at + Vector((0.3 * s, 0.05, 0.62))]
        c.add(sweep(pts, [0.06, 0.05, 0.04], ring=6, samples=5, name='antenna'), 'teal', 'rigid:Head3')
        tip = Vector(pts[-1])
        for j in range(3):
            put(c.add(torus(0.09 - j * 0.015, 0.022, 'coil', seg=12, ring=5), 'volt', 'rigid:Head3'), tip - Vector((0.3 * s, 0.05, 0.62)) * (0.25 + j * 0.22) + (pts[0] - at) * 0, (0.4 * s, 0.05, 1))
        c.add(put(orb(0.11, 'antenna_tip', seg=10, rings=7), tip + Z * 0.05), 'cyan', 'rigid:Head3')
    sides(coil)


def stormcap(c):
    colors(c, navy='#1d2557', storm='#5d6a96', cloud='#a9b4d2', cream='#eadfc7', glow='#ffe14a', cyan='#7fe8ff', volt='#ffc21f', bark='#5a4636')
    BODY, CAP = (2, 10), (3, 10)
    c.recolor('cream', cells=[BODY])
    c.recolor('navy', cells=[CAP])
    c.recolor('storm', cells=[BODY], fn=lambda p, i: p.z < 0.5)
    cap = c.pick(cells=[CAP], fn=lambda p, i: p.z > 2.4)
    lo, hi, ce = c.bounds(cap)
    centre = Vector((0, ce.y, lo.z + 0.15))
    # a broader storm cap
    c.scale((1.25, 1.25, 1.08), (0, ce.y, lo.z), ids=cap)
    lo, hi, ce = c.bounds(cap)
    # spots
    dirs = [(0, -0.7, 0.9), (0.75, -0.4, 0.7), (-0.75, -0.4, 0.7), (0.55, 0.6, 0.8), (-0.55, 0.6, 0.8), (0.2, 0.0, 1), (-0.3, -0.2, 1)]
    cap_spots(c, centre, dirs, 0.2, 'glow', 'rigid:Head')
    # a thundercloud ruff around the rim, with bolts dropping out of it
    ruff(c, (0, ce.y, lo.z + 0.02), (hi.x - lo.x) * 0.5, (hi.y - lo.y) * 0.5, 0.27, 18, 'cloud', 'rigid:Head', anchor=centre, res=0.08, lumpy=0.22)
    for k, a in enumerate((0.6, 1.9, 3.3, 4.6)):
        d = Vector((math.cos(a), math.sin(a), 0))
        at = Vector((d.x * ((hi.x - lo.x) * 0.5 + 0.1), ce.y + d.y * ((hi.y - lo.y) * 0.5 + 0.1), lo.z - 0.05))
        put(c.add(lightning(0.45, 0.2, 'rain_bolt', thickness=0.07), 'volt', 'rigid:Head'), at, (d.x * 0.15, d.y * 0.15, -1), roll=math.pi / 2)
    # a crown of three bolts on top
    for k, (x, size) in enumerate(((0, 0.95), (-0.45, 0.7), (0.45, 0.7))):
        at, n = c.surface((x, ce.y, ce.z), (x * 0.5, 0.05, 1))
        put(c.add(lightning(size, size * 0.36, 'crown_bolt', thickness=0.12), 'volt', 'rigid:Head'), at - Z * 0.12, (x * 0.5, 0.05, 1), roll=0.0)
    # a glowing core on the chest
    at, n = c.surface((0, 0, 1.45), FRONT)
    put(c.add(gem(0.15, 'core', detail=1, scale=(1, 0.5, 1.2)), 'cyan', 'near', anchor=at), at + n * 0.01, Z)
    # the staff becomes a lightning rod
    for cell in ((4, 10), (5, 10), (6, 10), (2, 10), (3, 10)):
        c.recolor_extra(cell, 'bark')


# The mire newts (water): Mirelet -> Mirewade -> Mirelord. Frilly gills, a paddle tail and a gentle smile.
def gills(c, head_c, side_dir, n, length, color, bind, spread=0.5, anchor=None):
    """Feathery gill fronds fanning out of each side of the head."""
    out = []
    for s in (1, -1):
        for k in range(n):
            t = (k - (n - 1) / 2) / max(1, n - 1)
            d = Vector((s * side_dir[0], side_dir[1] + t * 0.3, side_dir[2] + t * spread * 2)).normalized()
            at, nn = c.surface(head_c, d)
            tip = at + Vector((s * length * 0.8, length * 0.35, length * (0.35 + t * 0.9)))
            mid = at.lerp(tip, 0.5) + Vector((s * 0.05, 0, 0.08))
            out.append(c.add(sweep([at - nn * 0.05, mid, tip], leaf(length * 0.32, 0.55), flat=0.25, up=Vector((0, 1, 0)), ring=8, samples=6, name='gill'), color, bind, anchor=anchor or at))
    return out


def mirelet(c):
    colors(c, pink='#f4a6c0', coral='#ff6f7d', cream='#fff1e6', blush='#ff8fa3', fin='#ffc6d6')
    SKIN, BELLY = (3, 0), (2, 0)
    c.recolor('pink', cells=[BELLY])
    # the curly tendrils become coral gill stalks
    c.recolor('coral', cells=[SKIN])
    head = Vector((0, -0.1, 2.0))
    gills(c, head, (1, 0.1, 0.25), 3, 0.55, 'coral', 'rigid:Head3')
    # a paddle tail
    root, n = c.surface((0, 0.3, 0.6), (0, 1, -0.2))
    tail = [root - n * 0.1, root + Vector((0, 0.45, -0.1)), root + Vector((0, 0.85, 0.05)), root + Vector((0, 1.15, 0.25))]
    c.add(sweep(tail, [0.3, 0.22, 0.13, 0.03], ring=8, name='tail'), 'pink', 'near:Body,Head', anchor=root)
    c.add(sweep([Vector(tail[1]) + Z * 0.1, Vector(tail[2]) + Z * 0.18, Vector(tail[3]) + Vector((0, 0.1, 0.2))], leaf(0.32, 0.45), flat=0.12, up=X, ring=8, samples=6, name='tail_fin'), 'fin', 'near:Body,Head', anchor=root)
    def cheek(s, mx):
        at, n = c.surface((0.55 * s, -0.5, 1.2), (0.6 * s, -1, -0.1))
        put(c.add(orb(0.14, 'cheek', seg=10, rings=6, scale=(1, 1, 0.35)), 'blush', 'near'), at + n * 0.005, n)
    sides(cheek)


def mirewade(c):
    colors(c, pink='#f08bae', coral='#ff5d73', cream='#fff0e2', fin='#ffc2d4', pad='#4f9e4a', lily='#f7f2ff', blush='#ff8fa3')
    SKIN, HEAD, BELLY = (2, 0), (3, 0), (1, 0)
    c.recolor('pink', cells=[SKIN, HEAD])
    c.recolor('cream', cells=[BELLY])
    c.recolor('coral', cells=[HEAD], fn=lambda p, i: abs(p.x) > 0.75 and p.z > 2.6)
    lo, hi, ce = head_box(c)
    head = Vector((0, ce.y, ce.z))
    gills(c, head, (1, 0.15, 0.3), 3, 0.75, 'coral', 'rigid:Head')
    # tail with a fin
    root, n = c.surface((0, 0.2, 0.9), (0, 1, -0.1))
    tail = [root - n * 0.1, root + Vector((0, 0.5, -0.3)), root + Vector((0.1, 1.05, -0.45)), root + Vector((0.05, 1.5, -0.3))]
    c.add(sweep(tail, [0.22, 0.17, 0.1, 0.02], ring=8, name='tail'), 'pink', 'near:Hips', anchor=root)
    c.add(sweep([Vector(tail[1]) + Z * 0.1, Vector(tail[2]) + Z * 0.16, Vector(tail[3]) + Vector((0, 0.1, 0.16))], leaf(0.3, 0.45), flat=0.12, up=X, ring=8, samples=6, name='tail_fin'), 'fin', 'near:Hips', anchor=root)
    # a lily-pad hat with a little blossom
    top, n = c.surface(head, (0.1, 0.05, 1))
    put(c.add(orb(0.6, 'lily_pad', seg=16, rings=6, scale=(1, 1, 0.08)), 'pad', 'rigid:Head'), top + Z * 0.02, (0.15, 0.05, 1))
    flower(c, top + Vector((0.12, 0.0, 0.08)), (0.15, 0.05, 1), 0.22, 'lily', 'coral', 'rigid:Head', n=6, cup=0.5)
    # a fin ridge down the back
    for k, z in enumerate((1.85, 1.55, 1.25)):
        at, n = c.surface((0, 0.2, z), (0, 1, 0.1))
        c.add(sweep([at - n * 0.05, at + Vector((0, 0.18, 0.12)), at + Vector((0, 0.24, 0.3))], leaf(0.16, 0.4), flat=0.15, up=X, ring=6, samples=5, name='ridge'), 'fin', 'near', anchor=at)


def mirelord(c):
    colors(c, sea='#2f6fb3', deep='#1c3f73', gold='#ffc94a', cream='#e8f3ff', gill='#ff6f91', pad='#3f8f4a', lily='#fff6fb', glow='#8ff3ff')
    SKIN, HEAD, BELLY = (2, 0), (3, 0), (1, 0)
    c.recolor('sea', cells=[SKIN, HEAD])
    c.recolor('cream', cells=[BELLY])
    c.recolor('deep', cells=[SKIN], fn=lambda p, i: p.z < 0.6 or abs(p.x) > 1.6)
    c.recolor('gill', cells=[HEAD], fn=lambda p, i: abs(p.x) > 0.75 and p.z > 2.6)
    # broader shoulders and a bigger head
    c.scale((1.12, 1.1, 1.0), (0, 0.27, 1.4), bones=['Torso', 'Abdomen'])
    neck = c.bone('Neck')
    c.scale(1.1, (0, neck.y, neck.z), bones=['Head'])
    lo, hi, ce = head_box(c)
    head = Vector((0, ce.y, ce.z))
    # a great crown of gills
    gills(c, head, (1, 0.15, 0.35), 4, 0.85, 'gill', 'rigid:Head', spread=0.6)
    top, n = c.surface(head, (0, 0.05, 1))
    put(c.add(crown(0.32, 0.34, points=5, thickness=0.14, name='crown'), 'gold', 'rigid:Head'), top - Z * 0.08, (0, 0.05, 1))
    put(c.add(gem(0.1, 'crown_gem'), 'glow', 'rigid:Head'), top + Vector((0, -0.32, 0.12)), Z)
    # a cape of lily pads
    sh, n = c.surface((0, 0.25, 1.85), BACK)
    cape = cloth(1.5, 1.5, cols=8, rows=9, wave=0.06, flare=1.35, thickness=0.04, name='cape', split=4)
    put(c.add(cape, 'pad', 'soft:Torso,Neck,Abdomen,Hips'), sh + Vector((0, 0.08, 0.1)), (0, 0, 1))
    for k, x in enumerate((-0.42, 0.42)):
        flower(c, sh + Vector((x, 0.05, 0.05)), (x * 0.4, -0.2, 1), 0.2, 'lily', 'gill', 'near:Torso,Neck', n=6, cup=0.5, anchor=sh)
    # a long paddle tail
    root, n = c.surface((0, 0.2, 0.9), (0, 1, -0.1))
    tail = [root - n * 0.1, root + Vector((0, 0.6, -0.35)), root + Vector((0.15, 1.25, -0.55)), root + Vector((0.1, 1.85, -0.4))]
    c.add(sweep(tail, [0.26, 0.2, 0.12, 0.03], ring=8, name='tail'), 'sea', 'near:Hips', anchor=root)
    c.add(sweep([Vector(tail[1]) + Z * 0.12, Vector(tail[2]) + Z * 0.2, Vector(tail[3]) + Vector((0, 0.12, 0.2))], leaf(0.4, 0.45), flat=0.12, up=X, ring=8, samples=6, name='tail_fin'), 'gold', 'near:Hips', anchor=root)
    # glowing spots along the arms
    for s in (1, -1):
        for k, x in enumerate((0.8, 1.2, 1.6)):
            at, n = c.surface((x * s, 0.0, 1.9), (0, 0.2, 1))
            put(c.add(orb(0.07, 'spot', seg=8, rings=6, scale=(1, 1, 0.4)), 'glow', 'near'), at + n * 0.005, n)


# ================================================================== stage 4 and 5 of every family (Dec 2026)
# Each new form is built on the same source model as the family's third stage and wears everything the
# stage before it had, plus its own upgrades, so a family reads as one creature growing up.

def vine(c, bone_a, bone_b, turns, radius, color, leaf_color, bind, leaves=5):
    """A thorny vine winding round a limb from the head of bone_a to the tail of bone_b, with leaves."""
    a, b = c.bone(bone_a), c.tip(bone_b)
    axis = (b - a).normalized()
    side = axis.orthogonal().normalized()
    pts = []
    for k in range(13):
        t = k / 12
        d = Matrix.Rotation(t * turns * math.tau, 3, axis) @ side
        pts.append(a.lerp(b, t) + d * radius)
    c.add(sweep(pts, 0.045, ring=6, samples=4, name='vine'), color, bind)
    for k in range(leaves):
        t = (k + 0.5) / leaves
        i = int(t * 12)
        at = pts[i]
        out = (at - a.lerp(b, t)).normalized()
        c.add(sweep([at, at + out * 0.14 + axis * 0.05, at + out * 0.26 + axis * 0.12], leaf(0.12, 0.45), flat=0.2, up=axis, ring=6, samples=4, name='vine_leaf'), leaf_color, bind)


def cactitan(c):
    colors(c, deep='#1f6b3d', leaf='#4fb35c', bloom='#ff6fa8', pollen='#ffe066', thorn='#f3ead2', petal='#fff4e0', moss='#2c8f52')
    c.scale((1.12, 1.1, 1.0), (0, 0.27, 1.4), bones=['Torso', 'Abdomen'])
    c.recolor('deep', cells=[(6, 30)], fn=lambda p, i: p.z < 1.05)
    lo, hi, ce = head_box(c)
    # a ring of blossoms standing on the hat brim
    for k in range(9):
        a = k / 9 * math.tau + 0.2
        at, n = c.surface((ce.x + math.cos(a) * 0.9, ce.y + math.sin(a) * 0.9, hi.z - 0.9), (math.cos(a) * 0.25, math.sin(a) * 0.25, 1))
        flower(c, at + Z * 0.03, (math.cos(a) * 0.2, math.sin(a) * 0.2, 1), 0.26, 'bloom' if k % 2 else 'petal', 'pollen', 'rigid:Head', n=5, cup=0.45)
    # big blossoms on the upper arms and thorny vines round them
    def arm(s, mx):
        sfx = '.L' if s > 0 else '.R'
        mid = c.bone('UpperArm' + sfx).lerp(c.tip('UpperArm' + sfx), 0.55)
        limb = c.pick(bones=['UpperArm' + sfx, 'LowerArm' + sfx, 'Shoulder' + sfx], min_w=0.5)
        at, n = c.surface(mid, (0.1 * s, 0.2, 1), only=limb)
        flower(c, at, (0.15 * s, 0.25, 1), 0.38, 'bloom', 'pollen', 'rigid:UpperArm' + sfx, n=6, cup=0.45)
        vine(c, 'UpperArm' + sfx, 'LowerArm' + sfx, 2.2, 0.27, 'moss', 'leaf', 'soft:UpperArm' + sfx + ',LowerArm' + sfx)
    sides(arm)
    # broad leaves fanning out from the back
    root, n = c.surface((0, 0.25, 1.75), BACK)
    for k in range(5):
        a = (k - 2) / 2 * 0.85
        d = Vector((math.sin(a), 0.75, 0.55 + 0.2 * math.cos(a)))
        ln = 1.25 - 0.18 * abs(k - 2)
        pts = [root - n * 0.05, root + d * ln * 0.45, root + d * ln + Vector((0, 0.15, -0.15))]
        c.add(sweep(pts, leaf(0.3, 0.45), flat=0.16, up=(0, -0.6, 1), ring=8, samples=6, name='back_leaf'), 'leaf' if k % 2 else 'moss', 'near:Torso,Neck', anchor=root)


def thornmonarch(c):
    cactitan(c)
    colors(c, gold='#f5c533', gem='#ff4f8b', glow='#fff3a0', emerald='#17734a')
    c.recolor('emerald', cells=[(6, 30)], fn=lambda p, i: p.z >= 1.05)
    c.recolor('gold', cells=[(7, 30)])
    lo, hi, ce = head_box(c)
    # a golden crown on top of the hat
    top, n = c.surface((ce.x, ce.y, hi.z), (0, 0, 1))
    put(c.add(crown(0.3, 0.42, points=6, thickness=0.14, name='crown'), 'gold', 'rigid:Head'), top - Z * 0.06, Z)
    put(c.add(gem(0.11, 'crown_gem'), 'gem', 'rigid:Head'), top + Vector((0, -0.31, 0.16)), Z)
    # a great flower over the heart
    at, n = c.surface((0, 0, 1.55), FRONT)
    flower(c, at, (0, -1, 0.15), 0.42, 'bloom', 'gold', 'near:Torso,Abdomen', n=8, cup=0.3, anchor=at)
    # long thorns down the back and glowing pollen round the shoulders
    for k, z in enumerate((2.0, 1.7, 1.4, 1.1)):
        at, n = c.surface((0, 0.2, z), (0, 1, 0.1))
        ln = 0.55 - 0.06 * k
        c.add(sweep([at - n * 0.05, at + Vector((0, ln * 0.7, ln * 0.4)), at + Vector((0, ln, ln * 0.9))], horn(0.1), ring=6, name='thorn'), 'thorn', 'near', anchor=at)
    for k in range(6):
        a = k / 6 * math.tau
        p = Vector((math.cos(a) * 0.95, 0.15 + math.sin(a) * 0.55, 2.55 + 0.12 * (k % 2)))
        c.add(put(orb(0.08, 'pollen_orb', seg=10, rings=7), p), 'glow', 'rigid:Torso')


def solarwyrm(c):
    colors(c, flame='#ff7a1c', core='#ffe27a', gold='#f6b72a', horn='#3a2a2a')
    grow_wings(c, 1.25)
    head = c.bone('Head') + Vector((0, 0, 0.3))
    # a burning mane from the crown of the head down the neck
    for k, (y, z) in enumerate(((0.05, 2.75), (0.25, 2.5), (0.35, 2.2), (0.38, 1.9), (0.36, 1.6))):
        at, n = c.surface((0, y, z), (0, 1, 0.45))
        h = 0.5 - 0.06 * k
        c.add(flame(at - n * 0.03, h, 0.12, lean=(0, 0.12, 0), name='mane'), 'flame', 'near:Head,Neck,Torso', anchor=at)
        c.add(flame(at, h * 0.55, 0.07, lean=(0, 0.08, 0), name='mane_core'), 'core', 'near:Head,Neck,Torso', anchor=at)
    # a sun disc behind the head
    back = c.bone('Head') + Vector((0, 0.55, 0.45))
    put(c.add(torus(0.62, 0.06, 'sun_ring', seg=28, ring=6), 'gold', 'rigid:Head'), back, (0, 1, 0))
    for k in range(10):
        a = k / 10 * math.tau
        d = Vector((math.cos(a), 0, math.sin(a)))
        at = back + d * 0.66
        put(c.add(crystal(0.22, 0.06, 4, name='sun_ray'), 'core', 'rigid:Head'), at, d, roll=0)
    # swept horns from the temples
    def temple(s, mx):
        at, n = c.surface(head, (s, 0.2, 0.3))
        pts = [at - n * 0.06, at + Vector((0.25 * s, 0.15, 0.12)), at + Vector((0.42 * s, 0.45, 0.35)), at + Vector((0.35 * s, 0.75, 0.62))]
        c.add(sweep(pts, [0.12, 0.1, 0.07, 0.0], ring=8, samples=6, name='horn'), 'horn', 'rigid:Head')
    sides(temple)
    # a glowing gem on the chest
    at, n = c.surface((0, 0, 1.45), FRONT)
    put(c.add(gem(0.14, 'chest_gem', scale=(1, 0.5, 1.2)), 'core', 'near', anchor=at), at + n * 0.01, Z)


def sunsovereign(c):
    solarwyrm(c)
    colors(c, sovereign='#e8a31c', ember='#c4361b', crown='#ffd34d')
    c.recolor('sovereign', cells=[(1, 30), (2, 30)])
    # wider, sun-lit wings with flames along their bones
    wings = grow_wings(c, 1.18)
    def wing(s, mx):
        sfx = '.L' if s > 0 else '.R'
        for k in range(2, 5):
            b = 'Wing%d%s' % (k, sfx)
            if b not in c.arm.data.bones: continue
            c.add(flame(c.tip(b), 0.36, 0.09, name='wing_flame'), 'flame', 'rigid:' + b)
            c.add(flame(c.tip(b) + Z * 0.02, 0.2, 0.05, name='wing_core'), 'core', 'rigid:' + b)
    sides(wing)
    # a crown of the sun
    top, n = c.surface(c.bone('Head') + Vector((0, 0, 0.3)), (0, 0.15, 1))
    put(c.add(crown(0.26, 0.36, points=7, thickness=0.14, name='crown'), 'crown', 'rigid:Head'), top - Z * 0.05, (0, 0.15, 1))
    put(c.add(gem(0.09, 'crown_gem'), 'flame', 'rigid:Head'), top + Vector((0, -0.27, 0.14)), Z)


def tidalmaw(c):
    colors(c, plate='#2a5fa8', coral='#ff6f61', pearl='#f4f1ea', glow='#8ff3ff', foam='#d8f6ff')
    c.scale((1.12, 1.1, 1.0), (0, 0.27, 1.4), bones=['Torso', 'Abdomen'])
    # the dorsal sail grows taller
    sail = c.island(lambda lo, hi, ce, ids: hi.z > 3.3 and abs(ce.x) < 0.2 and len(ids) < 600)
    if sail:
        lo, hi, ce = c.bounds(sail)
        c.scale((1.0, 1.15, 1.3), (0, ce.y, lo.z), ids=sail)
    # armour shells on the shoulders, with coral growing out of them
    def shoulder(s, mx):
        sfx = '.L' if s > 0 else '.R'
        limb = c.pick(bones=['UpperArm' + sfx, 'Shoulder' + sfx], min_w=0.5)
        mid = c.bone('UpperArm' + sfx).lerp(c.tip('UpperArm' + sfx), 0.35)
        sh, n = c.surface(mid, (0.15 * s, 0.1, 1), only=limb)
        put(c.add(shell(0.4, cut=0.1, thickness=0.16, name='pauldron', scale=(1.15, 1, 0.75)), 'plate', 'rigid:UpperArm' + sfx), sh - n * 0.08, n)
        base = sh + n * 0.18
        for k, (dx, dz, ln) in enumerate(((0.0, 0.0, 0.55), (0.14, 0.05, 0.38), (-0.14, 0.05, 0.38))):
            pts = [base + Vector((dx * s, 0, dz * 0.2)), base + Vector((dx * s * 1.5 + 0.06 * s, 0.05, ln * 0.6)), base + Vector((dx * s * 2.2 + 0.12 * s, 0.1, ln))]
            c.add(sweep(pts, horn(0.07), ring=6, samples=4, name='coral'), 'coral', 'rigid:UpperArm' + sfx)
    sides(shoulder)
    # glowing spots down the arms
    for s in (1, -1):
        for x in (0.8, 1.15, 1.5, 1.85):
            at, n = c.surface((x * s, 0.0, 1.85), (0, 0.2, 1))
            put(c.add(orb(0.07, 'spot', seg=8, rings=6, scale=(1, 1, 0.4)), 'glow', 'near'), at + n * 0.005, n)
    # a long tail with a crescent fin
    root, n = c.surface((0, 0.2, 0.9), (0, 1, -0.1))
    tail = [root - n * 0.1, root + Vector((0, 0.6, -0.35)), root + Vector((0, 1.2, -0.45)), root + Vector((0, 1.75, -0.3))]
    c.add(sweep(tail, [0.3, 0.22, 0.13, 0.04], ring=8, name='tail'), 'plate', 'near:Hips', anchor=root)
    tip = Vector(tail[-1])
    for side in (1, -1):
        c.add(sweep([tip, tip + Vector((0, 0.25, 0.35 * side)), tip + Vector((0, 0.55, 0.62 * side))], leaf(0.25, 0.3), flat=0.12, up=X, ring=8, samples=5, name='tail_fin'), 'foam', 'near:Hips', anchor=root)


def abyssking(c):
    tidalmaw(c)
    colors(c, abyss='#14285c', gold='#ffc94a', lure='#b8fbff', gemc='#ff4fa0')
    c.recolor('abyss', cells=[(13, 30)], fn=lambda p, i: p.z < 1.0 or abs(p.x) > 1.3)
    lo, hi, ce = head_box(c)
    head = Vector((0, ce.y, ce.z))
    # a lantern lure arching over the head
    at, n = c.surface(head + Vector((0, -0.2, 0.3)), (0, -0.6, 1))
    pts = [at - n * 0.05, at + Vector((0, -0.05, 0.45)), at + Vector((0, -0.45, 0.8)), at + Vector((0, -0.9, 0.7))]
    c.add(sweep(pts, [0.07, 0.06, 0.05, 0.035], ring=6, samples=6, name='lure_stalk'), 'abyss', 'rigid:Head')
    c.add(put(orb(0.17, 'lure', seg=14, rings=10), Vector(pts[-1]) + Vector((0, -0.05, -0.12))), 'lure', 'rigid:Head')
    # a crown of the deep with gems
    top, n = c.surface(head, (0, 0.2, 1))
    put(c.add(crown(0.34, 0.4, points=6, thickness=0.14, name='crown'), 'gold', 'rigid:Head'), top - Z * 0.1, (0, 0.2, 1))
    for k in range(3):
        a = -0.6 + k * 0.6
        put(c.add(gem(0.07, 'crown_gem'), 'gemc', 'rigid:Head'), top + Vector((math.sin(a) * 0.36, -math.cos(a) * 0.32, 0.12)), Z)
    # a pearl set in the chest
    at, n = c.surface((0, 0, 1.5), FRONT)
    c.add(put(orb(0.16, 'pearl', seg=14, rings=10, scale=(1, 0.7, 1)), at + n * 0.04), 'pearl', 'near', anchor=at)
    put(c.add(torus(0.2, 0.04, 'pearl_ring', seg=16, ring=6), 'gold', 'near', anchor=at), at, n)


# ---------------------------------------------------------------- part 2: Infernarch, Frostitan, Thundrone, Tempestrel
def cinderlord(c):
    infernarch(c)
    colors(c, rock='#2b2226', lava='#ff6a1a', hot='#ffd35a')
    # molten pauldrons with flames standing on them
    def arm(s, mx):
        sfx = '.L' if s > 0 else '.R'
        limb = c.pick(bones=['UpperArm' + sfx, 'Shoulder' + sfx], min_w=0.5)
        mid = c.bone('UpperArm' + sfx).lerp(c.tip('UpperArm' + sfx), 0.35)
        sh, n = c.surface(mid, (0.15 * s, 0.1, 1), only=limb)
        put(c.add(shell(0.38, cut=0.1, thickness=0.16, name='pauldron', scale=(1.15, 1, 0.75)), 'rock', 'rigid:UpperArm' + sfx), sh - n * 0.08, n)
        for k, dx in enumerate((-0.12, 0.08)):
            at = sh + n * 0.12 + Vector((dx * s, 0, 0))
            c.add(flame(at, 0.38 - 0.08 * k, 0.09, name='pauldron_flame'), 'lava', 'rigid:UpperArm' + sfx)
            c.add(flame(at + Z * 0.02, 0.2, 0.05, name='pauldron_core'), 'hot', 'rigid:UpperArm' + sfx)
        # burning fists
        hand = c.tip('LowerArm' + sfx)
        c.add(flame(hand + Z * 0.1, 0.42, 0.13, name='fist_flame'), 'lava', 'rigid:LowerArm' + sfx)
        c.add(flame(hand + Z * 0.12, 0.24, 0.07, name='fist_core'), 'hot', 'rigid:LowerArm' + sfx)
    sides(arm)


def volcanarch(c):
    cinderlord(c)
    colors(c, crownc='#ffc23a', basalt='#3d3236')
    # a volcano of basalt on the back, erupting
    back, n = c.surface((0, 0.1, 1.6), (0, 1, 0.25))
    cluster(c, back, (0, 0.8, 0.8), 1.1, 'basalt', 'rock', 'near:Torso', n=7, spread=0.55)
    top = back + Vector((0, 0.75, 0.85))
    for k in range(5):
        a = k / 5 * math.tau
        c.add(flame(top + Vector((math.cos(a) * 0.14, math.sin(a) * 0.14, 0)), 0.55, 0.1, lean=(math.cos(a) * 0.08, math.sin(a) * 0.08, 0), name='eruption'), 'lava', 'near:Torso', anchor=back)
    c.add(flame(top, 0.4, 0.08, name='eruption_core'), 'hot', 'near:Torso', anchor=back)
    # a crown of gold under the burning halo
    head = c.bone('Head') + Vector((0, 0, 0.35))
    at, n = c.surface(head, (0, 0.1, 1))
    put(c.add(crown(0.3, 0.32, points=6, thickness=0.14, name='crown'), 'crownc', 'rigid:Head'), at - Z * 0.05, (0, 0.1, 1))


def glaciarch(c):
    frostitan(c)
    colors(c, armour='#5fb3dc', cape='#e8f6fc')
    # ice armour on the upper arms
    def arm(s, mx):
        sfx = '.L' if s > 0 else '.R'
        limb = c.pick(bones=['UpperArm' + sfx, 'Shoulder' + sfx], min_w=0.5)
        mid = c.bone('UpperArm' + sfx).lerp(c.tip('UpperArm' + sfx), 0.4)
        sh, n = c.surface(mid, (0.15 * s, 0.1, 1), only=limb)
        put(c.add(shell(0.44, cut=0.1, thickness=0.16, name='ice_plate', scale=(1.2, 1, 0.75)), 'armour', 'rigid:UpperArm' + sfx), sh - n * 0.08, n)
        for k in range(3):
            put(c.add(crystal(0.42 - 0.08 * k, 0.09, 5, name='plate_spike'), 'ice', 'rigid:UpperArm' + sfx), sh + n * 0.12 + Vector(((k - 1) * 0.16 * s, 0, 0)), (0.3 * s, 0.2, 1), roll=k)
    sides(arm)
    # a snow cape
    sh, n = c.surface((0, 0.25, 1.85), BACK)
    cape = cloth(1.5, 1.5, cols=8, rows=9, wave=0.05, flare=1.35, thickness=0.04, name='cape', split=6)
    put(c.add(cape, 'cape', 'soft:Torso,Neck,Abdomen,Hips'), sh + Vector((0, 0.08, 0.1)), (0, 0, 1))


def avalanchor(c):
    glaciarch(c)
    colors(c, aurora='#7ff0c8', glow='#bff6ff')
    # glacier fists
    def fist(s, mx):
        sfx = '.L' if s > 0 else '.R'
        hand = c.tip('LowerArm' + sfx)
        cluster(c, hand, (0.2 * s, 0.1, 1), 0.55, 'ice', 'frost', 'rigid:LowerArm' + sfx, n=5, spread=0.7)
    sides(fist)
    # a floating ring of crystals round the head
    lo, hi, ce = head_box(c)
    centre = Vector((0, ce.y + 0.05, hi.z - 0.3))
    for k in range(8):
        a = k / 8 * math.tau
        p = centre + Vector((math.cos(a) * 0.62, math.sin(a) * 0.52, 0))
        put(c.add(crystal(0.24, 0.07, 5, name='halo_ice'), 'glow' if k % 2 else 'aurora', 'rigid:Head'), p, Z, roll=k)
    # a glowing snowflake on the chest
    at, n = c.surface((0, 0, 1.5), FRONT)
    for k in range(6):
        a = k / 6 * math.tau
        d = Vector((math.cos(a), 0, math.sin(a)))
        put(c.add(crystal(0.22, 0.05, 4, name='flake'), 'glow', 'near', anchor=at), at + n * 0.03, d)


def stormhive(c):
    thundrone(c)
    colors(c, shellc='#232a55', spark='#fff27a')
    grow_wings(c, 1.15)
    (lo, hi, ce), ball = body_ball(c)
    # an armoured shell over the back
    back, n = c.surface((0, ce.y, ce.z + 0.1), (0, 1, 0.4))
    put(c.add(shell(0.55, cut=0.2, thickness=0.12, name='back_shell', scale=(1.1, 0.9, 0.7)), 'shellc', 'near', anchor=back), back - n * 0.08, n)
    # sparks circling the body
    for k in range(6):
        a = k / 6 * math.tau
        p = Vector((math.cos(a) * 1.05, ce.y + math.sin(a) * 0.9, ce.z + 0.25 * math.sin(a * 2)))
        put(c.add(lightning(0.36, 0.16, 'orbit_bolt', thickness=0.07), 'spark', 'near', anchor=ce), p, (math.cos(a), math.sin(a), 0.4), roll=math.pi / 2)


def voltempress(c):
    stormhive(c)
    colors(c, royal='#ffd84a', gemv='#ff4fd8')
    (lo, hi, ce), ball = body_ball(c)
    # a taller crown over the old one, with a big gem
    top, n = c.surface((0, ce.y + 0.05, ce.z), (0, 0.1, 1))
    put(c.add(crown(0.32, 0.5, points=7, thickness=0.14, name='tall_crown'), 'royal', 'near', anchor=top), top + Z * 0.08, (0, 0.1, 1))
    put(c.add(gem(0.13, 'empress_gem'), 'gemv', 'near', anchor=top), top + Vector((0, -0.33, 0.3)), Z)
    # a second fluffy collar and a charged sceptre-tail
    ruff(c, (0, ce.y + 0.12, ce.z - 0.2), 0.84, 0.74, 0.18, 16, 'fluff', 'near', tilt=0.3, anchor=ce, lumpy=0.1)
    tail, n = c.surface((0, ce.y + 0.25, lo.z + 0.5), (0, 0.6, -1))
    put(c.add(orb(0.16, 'tail_orb', seg=12, rings=8), 'spark', 'near', anchor=tail), tail + Vector((0, 0.3, -1.05)), Z)


def cyclonis(c):
    tempestrel(c)
    colors(c, wind='#bfe8ff', silver='#d8dee9')
    grow_wings(c, 1.15)
    (lo, hi, ce), ball = body_ball(c)
    # two wind rings spinning round the body
    for k, (tilt, r) in enumerate(((0.3, 1.3), (-0.4, 1.15))):
        put(c.add(torus(r, 0.04, 'wind_ring', seg=36, ring=5, scale=(1, 0.85, 1)), 'wind', 'near', anchor=ce), ce + Vector((0, 0.3, -0.85 + 0.15 * k)), (tilt * 0.4, 0.15, 1))
    # long silver streamers from the tail
    root, n = c.surface((0, ce.y, lo.z + 0.45), (0, 1, -0.35))
    for k, a in enumerate((-0.25, 0.25)):
        d = Vector((math.sin(a), 1, -0.2))
        pts = [root, root + d * 0.8, root + d * 1.5 + Vector((0, 0, 0.25)), root + d * 2.1 + Vector((0, 0, 0.1))]
        c.add(sweep(pts, feather(0.12), flat=0.12, up=Z, ring=6, samples=6, name='streamer'), 'silver', 'near', anchor=root)


def stratowing(c):
    cyclonis(c)
    colors(c, crownw='#f0bf2e', halo='#ffffff')
    (lo, hi, ce), ball = body_ball(c)
    top, n = c.surface((0, ce.y, ce.z + 0.3), (0, 0.1, 1))
    put(c.add(crown(0.24, 0.32, points=5, thickness=0.14, name='crown'), 'crownw', 'near', anchor=top), top - Z * 0.04, (0, 0.1, 1))
    # a ring of cloud floating over the head like a halo
    ruff(c, (0, ce.y + 0.1, ce.z + 0.95), 0.5, 0.42, 0.13, 12, 'halo', 'near', tilt=0.0, anchor=top, lumpy=0.12)
    # gold-tipped wing feathers
    def wing(s, mx):
        sfx = '.L' if s > 0 else '.R'
        b = 'Wing4' + sfx if ('Wing4' + sfx) in c.arm.data.bones else 'Wing3' + sfx
        tip = c.tip(b)
        for k in range(3):
            pts = [tip + Vector((0, k * 0.12, 0)), tip + Vector((0.35 * s, 0.1 + k * 0.15, -0.05)), tip + Vector((0.6 * s, 0.15 + k * 0.2, -0.12))]
            c.add(sweep(pts, feather(0.12), flat=0.12, up=Z, ring=6, samples=5, name='gold_feather'), 'crownw', 'rigid:' + b)
    sides(wing)


# ---------------------------------------------------------------- part 3: Duskreaver, Squallfang, Zephyrion, Prismarch
def umbrashade(c):
    duskreaver(c)
    colors(c, shade='#6a35c9', shadeglow='#c79bff', blade='#cfd6ea')
    # violet shadow flames standing on the shoulder guards
    def arm(s, mx):
        bone = 'UpperArm.L' if s > 0 else 'UpperArm.R'
        j = c.bone(bone)
        top = j + Vector((0.2 * s, 0.0, 0.32))
        for k, dx in enumerate((-0.1, 0.12)):
            c.add(flame(top + Vector((dx * s, 0, 0)), 0.8 - 0.18 * k, 0.14, lean=(0.08 * s, 0.06, 0), name='shadow_flame'), 'shade', 'rigid:' + bone)
            c.add(flame(top + Vector((dx * s, 0, 0.03)), 0.42 - 0.08 * k, 0.07, name='shadow_core'), 'shadeglow', 'rigid:' + bone)
        # crescent blades along the forearms
        low = 'LowerArm.L' if s > 0 else 'LowerArm.R'
        a, b = c.bone(low), c.tip(low)
        mid = a.lerp(b, 0.5)
        pts = [a.lerp(b, 0.15) + Vector((0.12 * s, 0.12, 0)), mid + Vector((0.32 * s, 0.32, 0.05)), b + Vector((0.3 * s, 0.4, 0.05)), b + Vector((0.12 * s, 0.55, 0.0))]
        c.add(sweep(pts, lambda t: 0.09 * math.sin(math.pi * (0.1 + 0.9 * t) ** 0.8) + 0.01, flat=0.25, up=Z, ring=8, samples=7, name='arm_blade'), 'blade', 'rigid:' + low)
    sides(arm)
    # a third, longer scarf tail of shadow
    neck = Vector((0, 0.05, 1.98))
    root = neck + Vector((0.0, 0.45, 0.05))
    pts = [root, root + Vector((0.0, 0.5, 0.2)), root + Vector((-0.15, 1.1, 0.0)), root + Vector((0.1, 1.7, 0.3)), root + Vector((-0.1, 2.3, 0.05))]
    c.add(sweep(pts, lambda t: 0.15 * (0.6 + 0.5 * smooth(t / 0.3)) * (1 - 0.4 * smooth((t - 0.7) / 0.3)), flat=0.13, up=(0, 0, 1),
                ring=8, samples=7, twist=1.4, name='shadow_tail'), 'shade', 'near:Torso,Neck', anchor=neck)


def eclipsar(c):
    umbrashade(c)
    colors(c, void='#120d22', corona='#ffc94a', moon='#f2ecd8')
    # an eclipse behind the head: a black disc ringed with a golden corona
    lo, hi, ce = head_box(c)
    at = Vector((0, ce.y + 0.75, hi.z - 0.35))
    put(c.add(orb(0.55, 'eclipse', seg=20, rings=10, scale=(1, 1, 0.16)), 'void', 'rigid:Head'), at, (0, 1, 0))
    put(c.add(torus(0.62, 0.06, 'corona_ring', seg=28, ring=6), 'corona', 'rigid:Head'), at, (0, 1, 0))
    for k in range(10):
        a = k / 10 * math.tau
        d = Vector((math.cos(a), 0, math.sin(a)))
        put(c.add(crystal(0.34 if k % 2 == 0 else 0.22, 0.06, 4, name='corona_ray'), 'corona', 'rigid:Head'), at + d * 0.62, d, roll=k)
    # a pale moon on the chest
    chest, n = c.surface((0, 0, 1.45), FRONT)
    put(c.add(orb(0.18, 'moon', seg=14, rings=8, scale=(1, 1, 0.35)), 'moon', 'near', anchor=chest), chest + n * 0.03, n)
    put(c.add(torus(0.22, 0.035, 'moon_ring', seg=16, ring=6), 'corona', 'near', anchor=chest), chest + n * 0.02, n)


def tempestusk(c):
    squallfang(c)
    colors(c, tusk='#f4f0e2', cloudd='#4a5674', spark2='#fff27a')
    lo, hi, ce = head_box(c)
    # tusks curving out from the sides of the beak
    def tusk(s, mx):
        at, n = c.surface((0.32 * s, ce.y - 0.3, ce.z - 0.35), (0.8 * s, -0.7, -0.1))
        pts = [at - n * 0.08, at + Vector((0.2 * s, -0.25, -0.1)), at + Vector((0.4 * s, -0.4, 0.08)), at + Vector((0.45 * s, -0.42, 0.35))]
        c.add(sweep(pts, [0.1, 0.085, 0.06, 0.0], ring=8, samples=6, name='tusk'), 'tusk', 'rigid:Head')
    sides(tusk)
    # a thundercloud riding on the back, with bolts dropping out of it
    back, n = c.surface((0, 0.25, 1.35), (0, 1, 0.1))
    top = back + Vector((0, 0.7, 0.05))
    ruff(c, top, 0.4, 0.26, 0.26, 9, 'cloudd', 'near:Torso', tilt=0.0, anchor=back, lumpy=0.25)
    for k, dx in enumerate((-0.35, 0.0, 0.35)):
        put(c.add(lightning(0.55, 0.22, 'cloud_bolt', thickness=0.06), 'spark2', 'near:Torso', anchor=back), top + Vector((dx, 0.05, -0.15)), (dx * 0.3, 0.1, -1), roll=math.pi / 2)


def maelstrex(c):
    tempestusk(c)
    colors(c, whirl='#3fb9e8', foam='#e6f7ff', crownm='#f0bf2e', orbm='#bdf3ff')
    # a whirlpool spinning round the waist
    hips = c.bone('Hips') if 'Hips' in c.arm.data.bones else Vector((0, 0, 1.0))
    centre = Vector((0, hips.y + 0.05, 1.05))
    for k, (r, h) in enumerate(((1.05, 0.0), (0.92, 0.18))):
        put(c.add(torus(r, 0.06, 'whirl_ring', seg=36, ring=6, scale=(1, 0.85, 1)), 'whirl' if k == 0 else 'foam', 'near:Hips,Torso', anchor=centre), centre + Z * h, (0.08, 0.12, 1))
    for k in range(6):
        a = k / 6 * math.tau
        p = centre + Vector((math.cos(a) * 1.0, math.sin(a) * 0.85, 0.05))
        d = Vector((-math.sin(a), math.cos(a), 0.25))
        c.add(sweep([p, p + d * 0.25 + Z * 0.1, p + d * 0.45 + Z * 0.25], fin(0.12), flat=0.16, up=Z, ring=6, samples=4, name='whirl_fin'), 'whirl', 'near:Hips,Torso', anchor=centre)
    # a crown between the lightning antlers, a glowing orb on the chest
    lo, hi, ce = head_box(c)
    top, n = c.surface((0, ce.y + 0.1, hi.z), (0, 0.1, 1))
    put(c.add(crown(0.26, 0.38, points=5, thickness=0.14, name='crown'), 'crownm', 'rigid:Head'), top - Z * 0.06, (0, 0.1, 1))
    chest, n = c.surface((0, 0, 1.75), FRONT)
    put(c.add(orb(0.16, 'storm_orb', seg=12, rings=8), 'orbm', 'near', anchor=chest), chest + n * 0.06, Z)
    put(c.add(torus(0.21, 0.04, 'orb_ring', seg=16, ring=6), 'crownm', 'near', anchor=chest), chest + n * 0.03, n)


def nimbray(c):
    zephyrion(c)
    colors(c, cloud2='#ffffff', mist='#a9e6ff')
    grow_wings(c, 1.15)
    (lo, hi, ce), ball = body_ball(c)
    # cloud puffs at the wing tips and elbows
    def wing(s, mx):
        sfx = '.L' if s > 0 else '.R'
        for b, r in (('Wing2' + sfx, 0.2), ('Wing3' + sfx, 0.26)):
            if b not in c.arm.data.bones: continue
            tip = c.tip(b)
            ruff(c, tip, r * 1.1, r * 0.9, r * 0.75, 6, 'cloud2', 'rigid:' + b, anchor=tip, lumpy=0.2)
    sides(wing)
    # a second, wider fan of ribbons and a mist crest
    for k, (dx, ln) in enumerate(((-0.6, 1.4), (0.6, 1.4))):
        root, n = c.surface((dx * 0.6, ce.y + 0.3, lo.z + 0.6), (dx, 0.8, -0.5))
        pts = [root - n * 0.1, root + Vector((dx * 0.7, 0.5, -ln * 0.25)), root + Vector((dx * 1.6, 0.7, -ln * 0.55)), root + Vector((dx * 1.9, 1.1, -ln))]
        c.add(sweep(pts, lambda t: 0.13 * (0.5 + 0.5 * smooth(t / 0.25)) * (1 - 0.5 * smooth((t - 0.7) / 0.3)), flat=0.12, up=BACK, ring=8, samples=7,
                    twist=1.0 * (1 if dx >= 0 else -1), name='ribbon2'), 'mist', 'near:Head,Neck,Torso', anchor=(0, ce.y + 0.2, lo.z + 0.6))
    top, n = c.surface((0, ce.y - 0.1, ce.z), (0, -0.2, 1))
    for k, a in enumerate((-0.35, 0.0, 0.35)):
        d = Vector((math.sin(a), -0.2, 1)).normalized()
        pts = [top - n * 0.05, top + d * 0.35, top + d * 0.6 + Y * 0.25]
        c.add(sweep(pts, fin(0.14), flat=0.14, up=X, ring=8, samples=5, name='mist_crest'), 'mist', 'near:Head,Neck,Torso', anchor=top)


def aetherion(c):
    nimbray(c)
    colors(c, starg='#ffe17a', halo2='#fff8d6', gemz='#7af0ff')
    (lo, hi, ce), ball = body_ball(c)
    # a ring of starlight floating over the back
    centre = Vector((0, ce.y + 0.55, ce.z + 0.85))
    put(c.add(torus(0.7, 0.05, 'star_halo', seg=32, ring=6), 'halo2', 'near:Head,Neck,Torso', anchor=ce), centre, (0, 0.8, 1))
    for k in range(6):
        a = k / 6 * math.tau
        p = centre + Vector((math.cos(a) * 0.7, math.sin(a) * 0.7 * 0.62, -math.sin(a) * 0.7 * 0.5))
        put(c.add(gem(0.1, 'halo_star', scale=(1, 1, 1.3)), 'starg', 'near:Head,Neck,Torso', anchor=ce), p, Z)
    # a jewel on the brow between the horns
    brow, n = c.surface((0, ce.y - 0.4, ce.z + 0.25), (0, -1, 0.4), only=ball)
    put(c.add(gem(0.14, 'brow_gem', scale=(1, 0.5, 1.3)), 'gemz', 'near:Head,Neck,Torso', anchor=brow), brow + n * 0.02, n)
    put(c.add(torus(0.17, 0.035, 'brow_ring', seg=14, ring=6, scale=(1, 1.3, 1)), 'starg', 'near:Head,Neck,Torso', anchor=brow), brow + n * 0.01, n)
    # star gems on the ribbon roots
    root, n = c.surface((0, ce.y + 0.3, lo.z + 0.55), (0, 0.8, -0.6))
    put(c.add(gem(0.13, 'tail_star'), 'starg', 'near:Head,Neck,Torso', anchor=root), root + n * 0.05, n)


def prismagus(c):
    prismarch(c)
    colors(c, violet='#b98cff', ice='#d9fbff')
    # crystal wings fanning from the back
    back, n = c.surface((0, 0.3, 1.9), (0, 1, 0.2))
    def wing(s, mx):
        for k, (a, ln) in enumerate(((0.35, 1.3), (0.75, 1.1), (1.1, 0.85))):
            d = Vector((math.sin(a) * s, 0.45, math.cos(a)))
            put(c.add(crystal(ln, 0.12, 5, tip=0.45, name='wing_prism'), ('cyan', 'violet', 'pink')[k], 'near:Torso,Neck', anchor=back), back + Vector((0.12 * s, 0.05, 0)), d, roll=k)
    sides(wing)
    # bigger fists of crystal
    def fist(s, mx):
        sfx = '.L' if s > 0 else '.R'
        hand = c.tip('LowerArm' + sfx)
        cluster(c, hand, (0.3 * s, 0.1, -1), 0.6, 'ice', 'cyan', 'rigid:LowerArm' + sfx, n=5, spread=0.7)
    sides(fist)


def diamonarch(c):
    prismagus(c)
    colors(c, diamond='#f4fdff', rose='#ff9ad5', crownd='#f1c84a')
    head = c.bounds(c.pick(bones=['Head', 'Neck'], min_w=0.6))
    hc = Vector((0, head[2].y, head[2].z))
    # a halo of diamonds turning round the crown
    centre = Vector((0, hc.y + 0.1, head[1].z + 0.35))
    for k in range(8):
        a = k / 8 * math.tau
        p = centre + Vector((math.cos(a) * 0.95, math.sin(a) * 0.8, 0))
        put(c.add(gem(0.15, 'halo_diamond', scale=(1, 1, 1.6)), 'diamond' if k % 2 else 'rose', 'rigid:Head'), p, Z)
    put(c.add(torus(0.92, 0.035, 'halo_band', seg=36, ring=6, scale=(1, 0.85, 1)), 'crownd', 'rigid:Head'), centre, Z)
    # a great diamond over the heart, and shoulder spires
    chest, n = c.surface((0, 0, 1.45), FRONT)
    put(c.add(gem(0.3, 'great_diamond', scale=(1, 0.55, 1.4)), 'diamond', 'near', anchor=chest), chest + n * 0.05, Z)
    def spire(s, mx):
        at, n = c.surface(hc, (1.0 * s, 0.4, 0.1))
        put(c.add(crystal(0.9, 0.16, 6, tip=0.4, name='spire'), 'diamond', 'rigid:Head'), at, (0.8 * s, 0.4, 0.6))
    sides(spire)


# ---------------------------------------------------------------- part 4: Voltquin, Flaperor, Mournblaze, Totemarch
def voltsire(c):
    voltquin(c)
    colors(c, storm='#4a5178', spark='#fff27a')
    grow_wings(c, 1.12)
    (lo, hi, ce), ball = body_ball(c)
    # a storm cloud carried underneath, bolts circling the body
    ruff(c, (0, ce.y + 0.1, lo.z + 0.25), 0.7, 0.6, 0.24, 12, 'storm', 'near', tilt=0.0, anchor=ce, lumpy=0.2)
    for k in range(6):
        a = k / 6 * math.tau + 0.3
        p = Vector((math.cos(a) * 1.25, ce.y + math.sin(a) * 1.05, ce.z - 0.1 + 0.2 * math.sin(a * 2)))
        put(c.add(lightning(0.6, 0.26, 'orbit_bolt', thickness=0.09), 'spark', 'near', anchor=ce), p, (math.cos(a), math.sin(a), 0.5), roll=math.pi / 2)


def fulgurex(c):
    voltsire(c)
    colors(c, halo='#bff4ff', crownv='#ffd84a', gemv='#ff5fa8')
    hat = c.pick(cells=[(3, 22)])
    hlo, hhi, hce = c.bounds(hat)
    # a ring of lightning turning over the hat, with a jewel hanging in its centre
    centre = Vector((0, hce.y, hhi.z + 0.3))
    put(c.add(torus(0.8, 0.05, 'halo', seg=32, ring=6), 'halo', 'rigid:Head'), centre, (0, 0.15, 1))
    for k in range(8):
        a = k / 8 * math.tau
        d = Vector((math.cos(a), math.sin(a), 0.15))
        put(c.add(lightning(0.42, 0.18, 'halo_bolt', thickness=0.07), 'crownv', 'rigid:Head'), centre + d * 0.8, d, roll=math.pi / 2)
    put(c.add(gem(0.2, 'halo_gem', scale=(1, 1, 1.4)), 'gemv', 'rigid:Head'), centre, Z)


def skyperor(c):
    flaperor(c)
    colors(c, sun='#ffd34d', skyb='#7fd0ff')
    wings = grow_wings(c, 1.1)
    # golden pinions at the wing tips
    def wing(s, mx):
        sfx = '.L' if s > 0 else '.R'
        b = next(n for n in ('Wing4' + sfx, 'Wing3' + sfx, 'Wing2' + sfx) if n in c.arm.data.bones)
        tip = c.tip(b)
        for k in range(4):
            pts = [tip + Vector((-0.1 * s, k * 0.14, 0)), tip + Vector((0.4 * s, 0.12 + k * 0.18, -0.08)), tip + Vector((0.75 * s, 0.2 + k * 0.24, -0.2))]
            c.add(sweep(pts, feather(0.13), flat=0.12, up=Z, ring=6, samples=5, name='pinion'), 'sun', 'rigid:' + b)
    sides(wing)
    # a sky-blue sash with a sun medal across the chest
    chest, n = c.surface((0, 0, 1.3), (0, -1, -0.2))
    put(c.add(torus(0.34, 0.05, 'sun_ring', seg=18, ring=6), 'sun', 'near', anchor=chest), chest + n * 0.02, n)
    for k in range(8):
        a = k / 8 * math.tau
        side = Vector((math.cos(a), 0, math.sin(a)))
        put(c.add(crystal(0.2, 0.05, 4, name='sun_ray'), 'sun', 'near', anchor=chest), chest + n * 0.02 + side * 0.34, side + n * 0.3, roll=k)


def aeromonarch(c):
    skyperor(c)
    colors(c, star='#fff6c2', royalb='#3157d6')
    crown_ids = c.pick(cells=[(6, 27)])
    klo, khi, kce = c.bounds(crown_ids)
    # a great sun disc behind the crown
    at = Vector((kce.x, kce.y + 0.55, khi.z + 0.1))
    put(c.add(torus(0.75, 0.07, 'sun_disc', seg=30, ring=6), 'sun', 'rigid:Head'), at, (0, 1, 0.1))
    for k in range(12):
        a = k / 12 * math.tau
        d = Vector((math.cos(a), 0, math.sin(a)))
        put(c.add(crystal(0.42 if k % 2 == 0 else 0.26, 0.07, 4, name='disc_ray'), 'sun' if k % 2 == 0 else 'star', 'rigid:Head'), at + d * 0.75, d, roll=k)
    # a second, longer mantle of royal blue under the velvet cape
    cape = cloth(1.9, 2.8, cols=8, rows=9, wave=0.2, flare=1.6, thickness=0.05, curl=0.7, name='mantle', split=5)
    cape.matrix_world = Matrix.Translation((0, 1.0, 1.95)) @ Matrix.Rotation(math.radians(-36), 4, 'X')
    c.add(cape, 'royalb', 'near:Neck,Torso', anchor=(0, 0.5, 1.9))


def soulpyre(c):
    mournblaze(c)
    colors(c, soul2='#62f0ff')
    skull = c.pick(cells=[(3, 25)])
    lo, hi, ce = c.bounds(skull)
    # a mane of ghost fire round the neck
    for k in range(9):
        a = k / 9 * math.tau
        if abs(math.sin(a)) < 0.3 and math.cos(a) > 0: pass
        base = Vector((math.cos(a) * 0.55, ce.y + 0.25 + math.sin(a) * 0.45, lo.z - 0.05))
        if base.y < ce.y - 0.05: continue
        c.add(flame(base, 0.6, 0.13, lean=(math.cos(a) * 0.3, math.sin(a) * 0.3 + 0.1, 0), name='mane_flame'), 'soul', 'near:Neck,Head', anchor=(0, 0.2, 2.0))
    # two more wisps, lower and wider, and burning hands of the cloak
    for s in (1, -1):
        wisp = Vector((1.7 * s, 0.5, 2.1))
        c.add(flame(wisp, 0.6, 0.15, lean=(0.1 * s, 0.1, 0), name='wisp2'), 'soul2', 'near:Neck', anchor=(0, 0.2, 2.0))
        c.add(put(orb(0.18, 'wisp2_ball', seg=10, rings=7), wisp + Z * 0.05), 'soul2', 'near:Neck', anchor=(0, 0.2, 2.0))
        c.add(put(orb(0.09, 'wisp2_core', seg=8, rings=5), wisp + Vector((0, -0.1, 0.08))), 'core', 'near:Neck', anchor=(0, 0.2, 2.0))


def netherblaze(c):
    soulpyre(c)
    colors(c, crownn='#d9c36a', voidn='#0c1a20')
    skull = c.pick(cells=[(3, 25)])
    lo, hi, ce = c.bounds(skull)
    # a dark halo behind the skull, burning along its rim
    at = Vector((0, ce.y + 0.7, ce.z + 0.25))
    put(c.add(torus(0.95, 0.08, 'nether_ring', seg=30, ring=6), 'voidn', 'rigid:Head'), at, (0, 1, 0))
    for k in range(10):
        a = k / 10 * math.tau
        d = Vector((math.cos(a), 0, math.sin(a)))
        c.add(flame(at + d * 0.95, 0.42, 0.1, lean=(d.x * 0.25, 0.05, d.z * 0.1), name='ring_flame'), 'soul2' if k % 2 else 'soul', 'rigid:Head')
    # a tarnished crown low on the brow
    top, n = c.surface((0, ce.y + 0.05, ce.z), (0, 0.05, 1))
    put(c.add(crown(0.36, 0.3, points=6, thickness=0.14, name='crown'), 'crownn', 'rigid:Head'), top - Z * 0.16, (0, 0.05, 1))


def totemlord(c):
    totemarch(c)
    colors(c, jade='#3fd08f', sunst='#f2c23a')
    # a third pair of wings, raised
    def wing(s, mx):
        sfx = '.L' if s > 0 else '.R'
        a = c.bone('Wing1' + sfx)
        pts = [a + Vector((-0.05 * s, 0, 0.3)), a + Vector((0.5 * s, 0.3, 0.75)), a + Vector((1.0 * s, 0.6, 1.15)), a + Vector((1.35 * s, 0.85, 1.6))]
        c.add(sweep(pts, feather(0.25), flat=0.1, up=Z, ring=8, samples=6, name='high_wing'), 'jade', 'rigid:Wing1' + sfx)
    sides(wing)
    # jade studs on the golden rings, a sun stone on the belly
    for z, r in ((2.62, 0.47), (1.52, 0.6)):
        for k in range(6):
            a = k / 6 * math.tau + 0.5
            put(c.add(gem(0.09, 'stud'), 'jade', 'near', anchor=(0, 0, z)), (math.cos(a) * r, math.sin(a) * r, z), (math.cos(a), math.sin(a), 0))
    belly, n = c.surface((0, 0, 2.05), FRONT)
    put(c.add(orb(0.17, 'sun_stone', seg=12, rings=8, scale=(1, 1, 0.4)), 'sunst', 'near', anchor=belly), belly + n * 0.02, n)


def monolithar(c):
    totemlord(c)
    colors(c, stone='#596178', rune='#7ff0d0')
    top = c.island(lambda lo, hi, ce, ids: len(ids) == 444)
    tlo, thi, tce = c.bounds(top)
    # carved stones adrift round the pole, each with a glowing rune
    for k in range(6):
        a = k / 6 * math.tau + 0.4
        p = Vector((math.cos(a) * 1.5, 0.1 + math.sin(a) * 1.3, 1.9 + 0.35 * math.sin(a * 3)))
        out = Vector((math.cos(a), math.sin(a), 0))
        put(c.add(crystal(0.75, 0.3, 4, tip=0.25, base=0.25, name='drift_stone'), 'stone', 'near', anchor=(0, 0, 2.0)), p - Z * 0.25, (0.1 * math.cos(a), 0.1 * math.sin(a), 1), roll=a)
        put(c.add(gem(0.12, 'rune', scale=(1, 1, 0.5)), 'rune', 'near', anchor=(0, 0, 2.0)), p + out * 0.24 + Z * 0.12, out)
    # a sun crown over the headdress
    put(c.add(crown(0.52, 0.42, points=7, thickness=0.14, name='crown'), 'sunst', 'rigid:Head'), (tce.x, tce.y, tce.z + 0.2), Z)
    put(c.add(gem(0.14, 'crown_gem'), 'rune', 'rigid:Head'), (tce.x, tce.y - 0.52, tce.z + 0.4), Z)


# ---------------------------------------------------------------- part 5: Whorlbloom, Venoleap, Stormcap, Mirelord
def gardenwhorl(c):
    whorlbloom(c)
    colors(c, thorn='#2d6b3a', berry='#ff4f7d')
    lo, hi, ce = head_box(c)
    # a great blossom opening on top of the head
    top = Vector((0, ce.y + 0.05, hi.z - 0.12))
    flower(c, top, (0, -0.25, 1), 0.75, 'rose', 'yolk', 'rigid:Head', n=8, cup=0.45)
    flower(c, top + Z * 0.06, (0, -0.25, 1), 0.45, 'pink', 'yolk', 'rigid:Head', n=6, cup=0.6)
    # thorny vines wound round the upper arms, berries on the shoulders
    def arm(s, mx):
        sfx = '.L' if s > 0 else '.R'
        a, b = c.bone('UpperArm' + sfx), c.tip('UpperArm' + sfx)
        for t in (0.25, 0.5, 0.75):
            p = a.lerp(b, t)
            put(c.add(torus(0.27, 0.05, 'thorn_ring', seg=14, ring=6), 'thorn', 'rigid:UpperArm' + sfx), p, b - a)
            put(c.add(crystal(0.22, 0.05, 4, name='thorn'), 'thorn', 'rigid:UpperArm' + sfx), p + Z * 0.25, (0.2 * s, 0, 1), roll=t * 5)
        for k, off in enumerate(((0.0, 0.0), (0.16, 0.1), (-0.1, 0.14))):
            put(c.add(orb(0.11, 'berry', seg=8, rings=6), 'berry', 'rigid:UpperArm' + sfx), a + Vector((off[0] * s, off[1], 0.32)), Z)
    sides(arm)


def edenbloom(c):
    gardenwhorl(c)
    colors(c, sunp='#ffe07a', dew='#bff6ff')
    # a sunflower halo spread behind the shoulders
    back, n = c.surface((0, 0.1, 1.75), BACK)
    at = back + Vector((0, 0.45, 0.2))
    for k in range(14):
        a = k / 14 * math.tau
        d = Vector((math.cos(a), 0.12, math.sin(a)))
        pts = [at + d * 0.2, at + d * 0.62, at + d * 1.02 + Y * 0.1]
        c.add(sweep(pts, leaf(0.2, 0.45), flat=0.16, up=Y, ring=6, samples=5, name='halo_petal'), 'sunp' if k % 2 else 'yolk', 'near:Torso,Neck', anchor=back)
    put(c.add(orb(0.26, 'halo_heart', seg=14, rings=8, scale=(1, 1, 0.3)), 'leafy', 'near:Torso,Neck', anchor=back), at, (0, 1, 0))
    # dew drops caught in the head blossom
    lo, hi, ce = head_box(c)
    for k in range(5):
        a = k / 5 * math.tau + 0.4
        put(c.add(orb(0.08, 'dew', seg=8, rings=6), 'dew', 'rigid:Head'), Vector((math.cos(a) * 0.45, ce.y + 0.05 + math.sin(a) * 0.45, hi.z + 0.12)), Z)


def toxileap(c):
    venoleap(c)
    colors(c, spike='#d8ff6a', violet='#7a3fd0')
    # poison spines down the back, between the bulbs
    for k, (z, ln) in enumerate(((1.95, 0.55), (1.65, 0.7), (1.35, 0.62), (1.05, 0.48))):
        at, n = c.surface((0, 0.1, z), (0, 1, 0.15))
        put(c.add(crystal(ln, 0.09, 5, name='back_spine'), 'spike', 'near', anchor=at), at - n * 0.06, (0, 1, 0.45), roll=k)
    # violet warning stripes: rings on the forearms and shins
    def limb(s, mx):
        sfx = '.L' if s > 0 else '.R'
        a, b = c.bone('LowerArm' + sfx), c.tip('LowerArm' + sfx)
        for t in (0.3, 0.6):
            put(c.add(torus(0.2, 0.05, 'warn_ring', seg=14, ring=6), 'violet', 'rigid:LowerArm' + sfx), a.lerp(b, t), b - a)
        # a big bulb on each shoulder with a spike
        sh = c.bone('UpperArm' + sfx) + Vector((0.05 * s, 0.05, 0.22))
        put(c.add(orb(0.24, 'shoulder_bulb', seg=10, rings=7), 'toxin', 'rigid:UpperArm' + sfx), sh, Z)
        put(c.add(crystal(0.4, 0.07, 5, name='bulb_spike'), 'spike', 'rigid:UpperArm' + sfx), sh + Z * 0.12, (0.35 * s, 0, 1))
    sides(limb)


def miasmaw(c):
    toxileap(c)
    colors(c, fume='#9be05a', crownt='#f2c23a')
    lo, hi, ce = head_box(c)
    # a collar of poison mist and droplets hanging round it
    ruff(c, (0, ce.y + 0.15, lo.z + 0.05), 0.85, 0.75, 0.22, 14, 'fume', 'near:Torso,Neck,Head', tilt=0.1, anchor=(0, 0.1, 1.6), lumpy=0.25)
    for k in range(6):
        a = k / 6 * math.tau + 0.2
        p = Vector((math.cos(a) * 1.45, 0.1 + math.sin(a) * 1.2, 1.5 + 0.3 * math.sin(a * 2)))
        c.add(flame(p - Z * 0.15, 0.36, 0.12, name='droplet'), 'toxin', 'near:Torso', anchor=(0, 0.1, 1.5))
    # a crown behind the crest
    put(c.add(crown(0.3, 0.3, points=5, thickness=0.14, name='crown'), 'crownt', 'rigid:Head'), (0, ce.y + 0.35, hi.z - 0.22), (0, 0.2, 1))


def thundershroom(c):
    stormcap(c)
    cap = c.pick(cells=[(3, 10)], fn=lambda p, i: p.z > 2.4)
    lo, hi, ce = c.bounds(cap)
    # a second, smaller thundercloud riding on top of the cap
    ruff(c, (0, ce.y, hi.z + 0.05), 0.55, 0.5, 0.26, 10, 'storm', 'rigid:Head', anchor=(0, ce.y, hi.z), res=0.08, lumpy=0.25)
    # more bolts falling from the rim, a bigger core
    for k, a in enumerate((0.0, 1.25, 2.6, 3.95, 5.3)):
        d = Vector((math.cos(a), math.sin(a), 0))
        at = Vector((d.x * ((hi.x - lo.x) * 0.5 + 0.12), ce.y + d.y * ((hi.y - lo.y) * 0.5 + 0.12), lo.z - 0.1))
        put(c.add(lightning(0.7, 0.28, 'long_bolt', thickness=0.08), 'glow', 'rigid:Head'), at, (d.x * 0.2, d.y * 0.2, -1), roll=math.pi / 2)
    at, n = c.surface((0, 0, 1.45), FRONT)
    put(c.add(torus(0.22, 0.045, 'core_ring', seg=16, ring=6, scale=(1, 1.2, 1)), 'volt', 'near', anchor=at), at + n * 0.02, n)


def monsooncap(c):
    thundershroom(c)
    colors(c, rain='#8fd8ff', crownc='#ffd84a')
    cap = c.pick(cells=[(3, 10)], fn=lambda p, i: p.z > 2.4)
    lo, hi, ce = c.bounds(cap)
    # a crown on the top cloud and a ring of rain turning round the cap
    put(c.add(crown(0.34, 0.4, points=6, thickness=0.14, name='crown'), 'crownc', 'rigid:Head'), (0, ce.y, hi.z + 0.28), Z)
    rx, ry = (hi.x - lo.x) * 0.5 + 0.55, (hi.y - lo.y) * 0.5 + 0.55
    put(c.add(torus(1.0, 0.04, 'rain_ring', seg=40, ring=5, scale=(rx, ry, 1)), 'rain', 'rigid:Head'), (0, ce.y, lo.z + 0.35), Z)
    for k in range(10):
        a = k / 10 * math.tau
        p = Vector((math.cos(a) * rx, ce.y + math.sin(a) * ry, lo.z + 0.3))
        c.add(flame(p - Z * 0.3, 0.3, 0.07, name='raindrop'), 'rain', 'rigid:Head')


def marshking(c):
    mirelord(c)
    colors(c, shellm='#24507f', pearl='#f6fbff')
    lo, hi, ce = head_box(c)
    head = Vector((0, ce.y, ce.z))
    # a second fan of gills, lower and wider
    gills(c, head + Vector((0, 0.1, -0.35)), (1, 0.3, 0.0), 3, 0.7, 'gold', 'rigid:Head', spread=0.5)
    # shell pauldrons with pearls
    def arm(s, mx):
        sfx = '.L' if s > 0 else '.R'
        limb = c.pick(bones=['UpperArm' + sfx, 'Shoulder' + sfx], min_w=0.5)
        mid = c.bone('UpperArm' + sfx).lerp(c.tip('UpperArm' + sfx), 0.35)
        sh, n = c.surface(mid, (0.15 * s, 0.1, 1), only=limb)
        put(c.add(shell(0.36, cut=0.1, thickness=0.16, name='shell_pad', scale=(1.2, 1, 0.7)), 'shellm', 'rigid:UpperArm' + sfx), sh - n * 0.08, n)
        put(c.add(orb(0.1, 'pearl', seg=10, rings=7), 'pearl', 'rigid:UpperArm' + sfx), sh + n * 0.2, Z)
    sides(arm)
    # a tall dorsal fin down the back
    for k, (z, size) in enumerate(((1.75, 0.6), (1.4, 0.7), (1.05, 0.55))):
        at = Vector((0, 0.75, z))
        pts = [at - Y * 0.2, at + Vector((0, 0.25, size * 0.45)), at + Vector((0, 0.6, size * 0.9))]
        c.add(sweep(pts, fin(size * 0.42), flat=0.14, up=X, ring=8, samples=5, name='dorsal'), 'gold', 'near:Torso,Abdomen', anchor=(0, 0.3, z))


def delugeon(c):
    marshking(c)
    colors(c, tide='#5fc8ff', foam='#eafaff')
    # rings of water turning round the body, with pearls riding on them
    centre = Vector((0, 0.2, 1.35))
    for k, (r, h, col) in enumerate(((1.35, 0.0, 'tide'), (1.2, 0.22, 'foam'))):
        put(c.add(torus(r, 0.06, 'water_ring', seg=36, ring=6, scale=(1, 0.9, 1)), col, 'near:Hips,Abdomen,Torso', anchor=centre), centre + Z * h, (0.1, -0.1, 1))
    for k in range(5):
        a = k / 5 * math.tau + 0.6
        put(c.add(orb(0.13, 'ring_pearl', seg=10, rings=7), 'pearl', 'near:Hips,Abdomen,Torso', anchor=centre), centre + Vector((math.cos(a) * 1.35, math.sin(a) * 1.2, 0.02)), Z)
    # a taller crown and a glowing pearl on the brow
    lo, hi, ce = head_box(c)
    top, n = c.surface((0, ce.y, ce.z), (0, 0.05, 1))
    put(c.add(crown(0.4, 0.55, points=7, thickness=0.14, name='tall_crown'), 'gold', 'rigid:Head'), top - Z * 0.02, (0, 0.05, 1))
    put(c.add(orb(0.14, 'brow_pearl', seg=10, rings=7), 'glow', 'rigid:Head'), top + Vector((0, -0.42, 0.28)), Z)


# ---------------------------------------------------------------- part 6: Skullgrim (granitox), Kingcap, Thornolith
# Skullgrim and Kingcap wear the pack models as they are, so their fourth forms start from the plain source.
def skullwarden(c):
    colors(c, bone='#e9dfc4', iron='#59606e', ember='#ff7a2a', hide='#6b5a3c')
    hc = Vector((0, -0.25, 2.5))
    # great curved horns from the sides of the skull
    def horn_(s, mx):
        at, n = c.surface(hc, (s, 0.1, 0.25))
        pts = [at - n * 0.1, at + Vector((0.45 * s, 0.05, 0.1)), at + Vector((0.8 * s, -0.1, 0.45)), at + Vector((0.85 * s, -0.3, 0.95)), at + Vector((0.65 * s, -0.4, 1.3))]
        c.add(sweep(pts, [0.2, 0.18, 0.14, 0.08, 0.0], ring=8, samples=6, name='horn'), 'bone', 'rigid:Head')
        put(c.add(torus(0.2, 0.05, 'horn_band', seg=14, ring=6), 'iron', 'rigid:Head'), at + Vector((0.3 * s, 0.03, 0.06)), (s, 0.05, 0.2))
        # bone pauldrons with spikes
        sfx = '.L' if s > 0 else '.R'
        limb = c.pick(bones=['UpperArm' + sfx, 'Shoulder' + sfx], min_w=0.5)
        mid = c.bone('UpperArm' + sfx).lerp(c.tip('UpperArm' + sfx), 0.3)
        sh, n = c.surface(mid, (0.15 * s, 0.1, 1), only=limb)
        put(c.add(shell(0.4, cut=0.1, thickness=0.16, name='bone_pad', scale=(1.2, 1, 0.75)), 'bone', 'rigid:UpperArm' + sfx), sh - n * 0.08, n)
        for k in range(3):
            put(c.add(crystal(0.36 - 0.06 * k, 0.08, 5, name='pad_spike'), 'iron', 'rigid:UpperArm' + sfx), sh + n * 0.12 + Vector(((k - 1) * 0.16 * s, 0, 0)), (0.3 * s, 0.1, 1), roll=k)
        # embers glowing in the eye sockets
        eye, n = c.surface(hc, (0.42 * s, -1, 0.0))
        put(c.add(orb(0.11, 'socket_ember', seg=10, rings=7), 'ember', 'rigid:Head'), eye - n * 0.1, Z)
    sides(horn_)
    # a necklace of teeth
    for k in range(7):
        a = (k - 3) / 3 * 1.1
        at, n = c.surface((0, 0, 1.75), (math.sin(a), -math.cos(a), 0.15))
        put(c.add(crystal(0.24, 0.06, 4, name='tooth'), 'bone', 'near:Torso,Neck', anchor=at), at + n * 0.02, (n.x * 0.4, n.y * 0.4, -1), roll=k)


def ossarok(c):
    skullwarden(c)
    colors(c, crownb='#d7b24a', rockb='#4a4f5e', glowb='#ffb347')
    hc = Vector((0, -0.25, 2.5))
    # a crown of bone shards behind the crest, bound in gold
    top, n = c.surface(hc, (0, 0.15, 1))
    for k in range(7):
        a = (k - 3) / 3 * 1.2
        d = Vector((math.sin(a), 0.35, math.cos(a)))
        put(c.add(crystal(0.75 - 0.1 * abs(k - 3), 0.09, 5, name='crown_shard'), 'bone', 'rigid:Head'), Vector((math.sin(a) * 0.35, hc.y + 0.45, hc.z + 0.35)), d, roll=k)
    put(c.add(torus(0.5, 0.06, 'crown_band', seg=20, ring=6, scale=(1, 0.6, 1)), 'crownb', 'rigid:Head'), Vector((0, hc.y + 0.35, hc.z + 0.42)), (0, 0.5, 1))
    # ribs of stone armour over the chest, and a burning heart behind them
    chest, n = c.surface((0, 0, 1.3), FRONT)
    put(c.add(orb(0.17, 'heart', seg=12, rings=8), 'glowb', 'near:Torso,Abdomen', anchor=chest), chest + n * 0.02, Z)
    for k, z in enumerate((1.55, 1.3, 1.05)):
        for s in (1, -1):
            pts = []
            for a in (0.15, 0.6, 1.05):
                at, nn = c.surface((0, 0.1, z), (math.sin(a) * s, -math.cos(a), 0.0))
                pts.append(at + nn * 0.05)
            c.add(sweep(pts, [0.07, 0.085, 0.05], ring=6, samples=4, name='rib'), 'bone', 'near:Torso,Abdomen', anchor=pts[0])
    # stone spikes on the forearms
    def arm(s, mx):
        sfx = '.L' if s > 0 else '.R'
        a, b = c.bone('LowerArm' + sfx), c.tip('LowerArm' + sfx)
        for t in (0.2, 0.5):
            put(c.add(crystal(0.42, 0.1, 5, name='arm_spike'), 'rockb', 'rigid:LowerArm' + sfx), a.lerp(b, t) + Z * 0.12, (0.5 * s, 0.1, 1), roll=t * 4)
    sides(arm)


def grandcap(c):
    colors(c, gold='#eab52c', pale='#eaf6ff', moss='#5d9b3c', ruby='#d3263c')
    cap = c.pick(cells=[(3, 10)], fn=lambda p, i: p.z > 2.4)
    c.scale((1.15, 1.15, 1.05), (0, c.bounds(cap)[2].y, c.bounds(cap)[0].z), ids=cap)
    lo, hi, ce = c.bounds(cap)
    centre = Vector((0, ce.y, lo.z + 0.15))
    # pale spots on the cap and a royal crown on top
    dirs = [(0, -0.7, 0.9), (0.75, -0.4, 0.7), (-0.75, -0.4, 0.7), (0.55, 0.6, 0.8), (-0.55, 0.6, 0.8), (0.0, 0.8, 0.7)]
    cap_spots(c, centre, dirs, 0.22, 'pale', 'rigid:Head')
    put(c.add(crown(0.36, 0.42, points=6, thickness=0.14, name='crown'), 'gold', 'rigid:Head'), (0, ce.y, hi.z - 0.1), Z)
    put(c.add(gem(0.1, 'crown_gem'), 'ruby', 'rigid:Head'), (0, ce.y - 0.38, hi.z + 0.08), Z)
    # a mossy mantle on the shoulders with little mushrooms growing in it
    ruff(c, (0, 0.1, 1.95), 0.8, 0.7, 0.22, 14, 'moss', 'near:Torso,Neck', tilt=0.15, anchor=(0, 0.1, 1.9), lumpy=0.2)
    for k, (x, y) in enumerate(((0.7, 0.15), (-0.7, 0.15), (0.45, 0.6), (-0.45, 0.6))):
        base = Vector((x, y, 2.1))
        c.add(sweep([base, base + Z * 0.22], [0.05, 0.045], ring=6, samples=3, name='stem'), 'pale', 'near:Torso,Neck', anchor=(0, 0.1, 1.9))
        put(c.add(orb(0.14, 'mini_cap', seg=10, rings=6, scale=(1, 1, 0.6)), 'ruby' if k % 2 else 'gold', 'near:Torso,Neck', anchor=(0, 0.1, 1.9)), base + Z * 0.24, Z)


def elderspore(c):
    grandcap(c)
    colors(c, spore='#b8ffd0', beard='#f1ead6')
    cap = c.pick(cells=[(3, 10)], fn=lambda p, i: p.z > 2.4)
    lo, hi, ce = c.bounds(cap)
    rx, ry = (hi.x - lo.x) * 0.5, (hi.y - lo.y) * 0.5
    # a fringe hanging from the rim of the cap and glowing spores adrift round it
    for k in range(14):
        a = k / 14 * math.tau
        p = Vector((math.cos(a) * rx * 0.96, ce.y + math.sin(a) * ry * 0.96, lo.z + 0.05))
        put(c.add(crystal(0.3 + 0.1 * (k % 2), 0.06, 5, name='fringe'), 'gold', 'rigid:Head'), p, (0, 0, -1), roll=k)
    for k in range(8):
        a = k / 8 * math.tau + 0.3
        p = Vector((math.cos(a) * (rx + 0.45), ce.y + math.sin(a) * (ry + 0.45), lo.z + 0.2 + 0.35 * math.sin(a * 3)))
        put(c.add(orb(0.09, 'spore', seg=8, rings=6), 'spore', 'rigid:Head'), p, Z)
    # a long beard of pale moss
    chin, n = c.surface((0, 0, 2.0), FRONT)
    for k, (dx, ln) in enumerate(((-0.2, 0.7), (0.0, 0.95), (0.2, 0.7))):
        root = chin + Vector((dx, -0.02, -0.05))
        pts = [root, root + Vector((dx * 0.3, -0.12, -ln * 0.5)), root + Vector((dx * 0.5, -0.05, -ln))]
        c.add(sweep(pts, [0.13, 0.11, 0.02], flat=0.6, ring=8, samples=5, name='beard'), 'beard', 'near:Torso,Neck,Head', anchor=chin)


def spirelith(c):
    thornolith(c)
    colors(c, goldt='#f1c84a', plate='#525b72')
    centre = Vector((0, 0.1, 1.4))
    # stone armour plates over the brow and cheeks, a second pair of tusks
    def side(s, mx):
        at, n = c.surface(centre, (0.9 * s, -0.8, 0.1))
        put(c.add(shell(0.5, cut=0.15, thickness=0.14, name='cheek_plate', scale=(1, 1.1, 0.6)), 'plate', 'near', anchor=at), at - n * 0.1, n)
        put(c.add(gem(0.12, 'plate_gem'), 'goldt', 'near', anchor=at), at + n * 0.22, n)
        at, n = c.surface(centre, (0.85 * s, -1, -0.75))
        pts = [at - n * 0.15, at + Vector((0.25 * s, -0.35, 0.0)), at + Vector((0.4 * s, -0.55, 0.35)), at + Vector((0.38 * s, -0.5, 0.7))]
        c.add(sweep(pts, [0.2, 0.17, 0.1, 0.0], ring=8, samples=6, name='tusk2'), 'white', 'near', anchor=at)
    sides(side)
    # gold bands round the great crystals on the crown
    top, n = c.surface(centre, (0, 0.2, 1))
    for h, r in ((0.45, 0.42), (0.95, 0.3)):
        put(c.add(torus(r, 0.05, 'spire_band', seg=18, ring=6), 'goldt', 'near', anchor=top), top + Vector((0, 0.25, 1)).normalized() * h, (0, 0.25, 1))


def titanolith(c):
    spirelith(c)
    colors(c, heart='#ff8fd8', shardc='#c9f6ff')
    centre = Vector((0, 0.1, 1.4))
    # a glowing heart crystal set in the brow
    at, n = c.surface(centre + Vector((0, 0, 0.5)), (0, -1, 0.9))
    put(c.add(gem(0.24, 'brow_heart', scale=(1, 0.6, 1.3)), 'heart', 'near', anchor=at), at + n * 0.1, Z)
    put(c.add(torus(0.3, 0.05, 'brow_ring', seg=16, ring=6, scale=(1, 1.3, 1)), 'goldt', 'near', anchor=at), at + n * 0.06, n)
    # shards floating in a ring round the body
    for k in range(8):
        a = k / 8 * math.tau + 0.2
        p = Vector((math.cos(a) * 2.2, 0.1 + math.sin(a) * 2.1, 1.0 + 0.3 * math.sin(a * 2)))
        ob = crystal(0.5, 0.13, 6, tip=0.5, base=0.5, name='orbit_shard')
        put(c.add(ob, 'shardc' if k % 2 else 'crystal', 'near:Body,Head', anchor=(0, 0, 0.6)), p, (0.2 * math.cos(a), 0.2 * math.sin(a), 1), roll=k)


DESIGNS = {
    # species id: (source model, rig, design)
    'infernarch': ('mon-big-demon', 'big', infernarch),
    'duskreaver': ('mon-big-ninja', 'big', duskreaver),
    'frostitan': ('mon-big-yeti', 'big', frostitan),
    'whorlbloom': ('mon-big-alien', 'big', whorlbloom),
    'squallfang': ('mon-big-birb', 'big', squallfang),
    'venoleap': ('mon-big-frog', 'big', venoleap),
    'tadbit': ('mon-big-frog', 'big', tadbit),
    'tempestrel': ('mon-flying-pigeon', 'flying', tempestrel),
    'thundrone': ('mon-flying-armabee-evolved', 'flying', thundrone),
    'voltquin': ('mon-flying-alpaking-evolved', 'flying', voltquin),
    'flaperor': ('mon-flying-goleling-evolved', 'flying', flaperor),
    'mournblaze': ('mon-flying-ghost-skull', 'flying', mournblaze),
    'totemarch': ('mon-flying-glub-evolved', 'flying', totemarch),
    'zephyrion': ('mon-flying-squidle', 'flying', zephyrion),
    'zephlet': ('mon-flying-squidle', 'flying', zephlet),
    'shardlet': ('mon-flying-hywirl', 'flying', shardlet),
    'prismarch': ('mon-flying-hywirl', 'flying', prismarch),
    'thornolith': ('mon-blob-greenspikyblob', 'blob', thornolith),
    'sparkspore': ('mon-blob-mushnub', 'blob', sparkspore),
    'lumicap': ('mon-blob-mushnub-evolved', 'blob', lumicap),
    'stormcap': ('mon-big-mushroomking', 'big', stormcap),
    'mirelet': ('mon-blob-alien', 'blob', mirelet),
    'mirewade': ('mon-big-alien', 'big', mirewade),
    'mirelord': ('mon-big-alien', 'big', mirelord),
    'cactitan': ('mon-big-cactoro-final', 'big', cactitan),
    'thornmonarch': ('mon-big-cactoro-final', 'big', thornmonarch),
    'solarwyrm': ('mon-flying-dragon-final', 'flying', solarwyrm),
    'sunsovereign': ('mon-flying-dragon-final', 'flying', sunsovereign),
    'tidalmaw': ('mon-big-fish-final', 'big', tidalmaw),
    'abyssking': ('mon-big-fish-final', 'big', abyssking),
    'cinderlord': ('mon-big-demon', 'big', cinderlord),
    'volcanarch': ('mon-big-demon', 'big', volcanarch),
    'glaciarch': ('mon-big-yeti', 'big', glaciarch),
    'avalanchor': ('mon-big-yeti', 'big', avalanchor),
    'stormhive': ('mon-flying-armabee-evolved', 'flying', stormhive),
    'voltempress': ('mon-flying-armabee-evolved', 'flying', voltempress),
    'cyclonis': ('mon-flying-pigeon', 'flying', cyclonis),
    'stratowing': ('mon-flying-pigeon', 'flying', stratowing),
    'umbrashade': ('mon-big-ninja', 'big', umbrashade),
    'eclipsar': ('mon-big-ninja', 'big', eclipsar),
    'tempestusk': ('mon-big-birb', 'big', tempestusk),
    'maelstrex': ('mon-big-birb', 'big', maelstrex),
    'nimbray': ('mon-flying-squidle', 'flying', nimbray),
    'aetherion': ('mon-flying-squidle', 'flying', aetherion),
    'prismagus': ('mon-flying-hywirl', 'flying', prismagus),
    'diamonarch': ('mon-flying-hywirl', 'flying', diamonarch),
    'voltsire': ('mon-flying-alpaking-evolved', 'flying', voltsire),
    'fulgurex': ('mon-flying-alpaking-evolved', 'flying', fulgurex),
    'skyperor': ('mon-flying-goleling-evolved', 'flying', skyperor),
    'aeromonarch': ('mon-flying-goleling-evolved', 'flying', aeromonarch),
    'soulpyre': ('mon-flying-ghost-skull', 'flying', soulpyre),
    'netherblaze': ('mon-flying-ghost-skull', 'flying', netherblaze),
    'totemlord': ('mon-flying-glub-evolved', 'flying', totemlord),
    'monolithar': ('mon-flying-glub-evolved', 'flying', monolithar),
    'gardenwhorl': ('mon-big-alien', 'big', gardenwhorl),
    'edenbloom': ('mon-big-alien', 'big', edenbloom),
    'toxileap': ('mon-big-frog', 'big', toxileap),
    'miasmaw': ('mon-big-frog', 'big', miasmaw),
    'thundershroom': ('mon-big-mushroomking', 'big', thundershroom),
    'monsooncap': ('mon-big-mushroomking', 'big', monsooncap),
    'marshking': ('mon-big-alien', 'big', marshking),
    'delugeon': ('mon-big-alien', 'big', delugeon),
    'skullwarden': ('mon-big-orc-skull', 'big', skullwarden),
    'ossarok': ('mon-big-orc-skull', 'big', ossarok),
    'grandcap': ('mon-big-mushroomking', 'big', grandcap),
    'elderspore': ('mon-big-mushroomking', 'big', elderspore),
    'spirelith': ('mon-blob-greenspikyblob', 'blob', spirelith),
    'titanolith': ('mon-blob-greenspikyblob', 'blob', titanolith),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
