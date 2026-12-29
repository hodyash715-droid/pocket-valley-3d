"""The four families of the Coral Isles (dex 132-151). Same tools and usage as designs.py:
python isles.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from designs import colors, cluster, ruff, flower, X, Y, Z, FRONT, BACK, UP, DOWN
from desert import hide, slab

TORSO = 'near:Torso,Abdomen'
HIPS = 'near:Hips'
HEAD = 'rigid:Head'
BACKB = 'near:Torso,Abdomen,Hips'


def eyes(c, white, pupil, at, r, bind, iris, big=0.72, look=0.16, down=0.02, ring=None):
    """Bright eyes with a big round pupil and a glint."""
    colors(c, eyewhite='#fbf7ea', pupil='#1d1a28', iris=iris, glint='#ffffff')
    c.recolor('eyewhite', cells=[white]); c.recolor('eyewhite', cells=[pupil])
    for s in (1, -1):
        o = Vector((at[0] * s, at[1], at[2])); d = Vector((look * s, -1, down)).normalized()
        put(c.add(orb(r * big, 'iris', seg=14, rings=6, scale=(1, 1, 0.26)), 'iris', bind), o + d * r * 0.86, d)
        put(c.add(orb(r * big * 0.66, 'pupil', seg=12, rings=6, scale=(1, 1, 0.24)), 'pupil', bind), o + d * r * 0.98, d)
        put(c.add(orb(r * 0.18, 'glint', seg=8, rings=5, scale=(1, 1, 0.4)), 'glint', bind), o + d * r * 1.03 + Vector((0.20 * r, 0, 0.27 * r)), d)
        if ring: put(c.add(torus(r * 0.98, r * 0.13, 'eye_ring', seg=18, ring=6), ring, bind), o + d * r * 0.25, d)


def chicken_ball(c, body):
    """The pack's hen without comb, wattles, bill and feathers: a clean round body with two eyes. Returns the bill's vertices."""
    c.recolor(body, cells=[(0, 0)])
    hide(c, c.island(lambda lo, hi, ce, ids: len(ids) in (63, 66, 48, 194)), (0, 0, 0.9))
    bill = c.island(lambda lo, hi, ce, ids: len(ids) == 209)
    hide(c, bill, (0, -0.3, 0.7))


HEN_EYES = ((8, 0), (6, 0), (0.505, -0.37, 0.765), 0.345, 'rigid:Head')
FROG_EYES = ((0, 8), (1, 8), (0.30, -0.435, 2.425), 0.165, HEAD)
BIRB_EYES = ((1, 1), (0, 1), (0.305, -0.345, 2.54), 0.157, HEAD)
CAP_EYES = ((1, 10), (0, 10), (0.455, -0.565, 1.275), 0.305, 'rigid:Head')
GHOST_EYES = ((1, 25), (0, 25), (0.35, -0.355, 2.065), 0.235, HEAD)


def mouth(c, at, w, color, bind, curve=0.4):
    at = Vector(at)
    c.add(sweep([at + Vector((-w, 0.05, w * curve)), at + Vector((-w * 0.5, 0, 0)), at + Vector((w * 0.5, 0, 0)), at + Vector((w, 0.05, w * curve))], [0.012, 0.026, 0.026, 0.012], ring=6, samples=4, name='mouth'), color, bind)


# ================================================================================================ turtles that carry an island
def palm_tree(c, at, h, bind, anchor, lean=(0.12, 0.10), leaves=7):
    at = Vector(at)
    top = at + Vector((lean[0] * h, lean[1] * h, h))
    c.add(sweep([at - Z * 0.05, at + Vector((lean[0] * h * 0.2, lean[1] * h * 0.2, h * 0.5)), top], [h * 0.085, h * 0.062, h * 0.05], ring=7, samples=4, name='trunk'), 'wood', bind, anchor=anchor)
    for k in range(leaves):
        a = k / leaves * math.tau + 0.3
        d = Vector((math.cos(a), math.sin(a), 0))
        c.add(sweep([top, top + d * h * 0.28 + Z * h * 0.14, top + d * h * 0.55 - Z * h * 0.02, top + d * h * 0.66 - Z * h * 0.22], leaf(h * 0.115, 0.45), flat=0.22, up=Z, ring=5, samples=3, name='frond'), 'palm' if k % 2 else 'palm2', bind, anchor=anchor)
    for k in range(3):
        a = k * 2.1
        c.add(put(orb(h * 0.055, 'nut', seg=7, rings=5), top + Vector((math.cos(a) * h * 0.06, math.sin(a) * h * 0.06, -h * 0.05)), Z), 'wood', bind, anchor=anchor)


def turtle_shell(c, ce, rx, ry, rz, bind, anchor, dome='shell', rim='rim', plate='plate', n=6, ringn=1.0):
    """A domed shell whose back faces +y, with raised plates and a pale rim."""
    ce = Vector(ce)
    c.add(put(orb(1.0, 'dome', seg=26, rings=16, scale=(rx, ry, rz)), ce, Z), dome, bind, anchor=anchor)
    r = c.add(torus(1.0, 0.115 * ringn, 'shell_rim', seg=30, ring=8, scale=(rx * 1.02, rz * 1.02, 0.95)), rim, bind, anchor=anchor)
    put(r, ce - Y * ry * 0.04, (0, 1, 0))
    def spot(a, e):
        d = Vector((math.cos(a) * math.sin(e), math.cos(e), math.sin(a) * math.sin(e)))
        p = ce + Vector((d.x * rx, d.y * ry, d.z * rz))
        nn = Vector((d.x / rx, d.y / ry, d.z / rz)).normalized()
        return p, nn
    size = min(rx, rz)
    p, nn = spot(0, 0)
    put(c.add(slab(size * 0.40, size * 0.40, size * 0.09, n=6), plate, bind, anchor=anchor), p - nn * size * 0.045, nn)
    for k in range(n):
        p, nn = spot(k / n * math.tau + math.pi / 2, 0.86)
        put(c.add(slab(size * 0.34, size * 0.34, size * 0.10, n=6, seed=k), plate, bind, anchor=anchor), p - nn * size * 0.055, nn, roll=k)
    return spot


def island(c, at, r, bind, anchor, palm=0.0, seed=0, second=0.0, hut=False):
    """A small island: sand, a green hump, foam round it, and palms."""
    at = Vector(at)
    c.add(put(orb(r, 'cliff', seg=16, rings=9, scale=(0.96, 0.84, 0.62)), at - Z * r * 0.10, Z), 'sand', bind, anchor=anchor)
    put(c.add(torus(r * 1.02, r * 0.09, 'foam', seg=26, ring=6, scale=(1, 0.86, 0.7)), 'foam', bind, anchor=anchor), at - Z * r * 0.16, Z)
    put(c.add(orb(r, 'sand', seg=20, rings=9, scale=(1, 0.86, 0.40)), 'sand', bind, anchor=anchor), at + Z * r * 0.02, Z)
    put(c.add(orb(r * 0.70, 'hill', seg=18, rings=9, scale=(1, 0.86, 0.74)), 'grass', bind, anchor=anchor), at + Vector((r * 0.06, 0, r * 0.12)), Z)
    for k in range(4):
        a = k * 1.7 + seed
        c.add(put(orb(r * 0.13, 'bush', seg=8, rings=6, scale=(1, 1, 0.8)), at + Vector((math.cos(a) * r * 0.60, math.sin(a) * r * 0.48, r * 0.30)), Z), 'palm2', bind, anchor=anchor)
    if palm: palm_tree(c, at + Vector((r * 0.02, 0, r * 0.40)), palm, bind, anchor)
    if second: palm_tree(c, at + Vector((-r * 0.42, r * 0.10, r * 0.24)), second, bind, anchor, lean=(-0.26, 0.05), leaves=6)


def branch_coral(c, at, d, h, color, bind, anchor, seed=0):
    """A small antler of coral."""
    at, d = Vector(at), Vector(d).normalized(); s = d.orthogonal().normalized(); q = d.cross(s)
    pts = [at - d * h * 0.1, at + d * h * 0.42, at + d * h * 0.78 + s * h * 0.26, at + d * h * 0.86 - s * h * 0.22 + q * h * 0.10, at + d * h * 1.05 + s * h * 0.36, at + d * h * 1.14 - s * h * 0.20 + q * h * 0.16, at + d * h * 0.62 + q * h * 0.34]
    e = [(0, 1), (1, 2), (1, 3), (2, 4), (3, 5), (1, 6)]
    r = [h * 0.13, h * 0.10, h * 0.075, h * 0.075, h * 0.06, h * 0.06, h * 0.06]
    for a, b in e: c.add(sweep([pts[a], (pts[a] + pts[b]) / 2 + q * h * 0.02, pts[b]], [r[a], (r[a] + r[b]) / 2, r[b]], ring=7, samples=2, name='coral'), color, bind, anchor=anchor)
    for k in (4, 5, 6): c.add(put(orb(h * 0.075, 'coral_tip', seg=7, rings=5), pts[k], Z), 'tip', bind, anchor=anchor)


def atollet(c):
    colors(c, skin='#4db1c0', pale='#f4e4b4', shell='#3b8d86', plate='#58ad97', rim='#e9cf95', mouth='#22525e', grass='#7ab648', palm='#4f9a3d', palm2='#6cb245', cheek='#ef9a86')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#1f6f86', big=0.70)
    c.recolor('pale', cells=[(0, 0)], fn=lambda p, i: p.y < -0.30 and p.z < 0.52)
    # a small beak and a smile
    c.add(sweep([(0, -0.62, 0.66), (0, -0.92, 0.60), (0, -1.02, 0.52)], [0.15, 0.10, 0.02], flat=0.8, up=Z, ring=10, name='beak'), 'pale', 'rigid:Head')
    mouth(c, (0, -0.80, 0.44), 0.20, 'mouth', 'rigid:Head')
    for s in (1, -1): put(c.add(orb(0.10, 'cheek', seg=10, rings=6, scale=(1.2, 0.8, 0.3)), 'cheek', 'rigid:Head'), c.surface((0, 0, 0.44), (0.62 * s, -0.62, 0))[0], (0.62 * s, -0.62, 0))
    an = Vector((0, 0.6, 0.8))
    spot = turtle_shell(c, (0, 0.40, 0.86), 0.86, 0.62, 0.80, 'near:Head,Body,Head2', an)
    # flippers
    for s in (1, -1):
        c.add(sweep([(0.66 * s, -0.10, 0.52), (1.04 * s, -0.20, 0.40), (1.40 * s, -0.10, 0.16)], leaf(0.24, 0.55), flat=0.34, up=(0.3 * s, -0.4, 1), ring=10, name='flipper'), 'skin', 'near:Head,Body')
        c.add(sweep([(0.50 * s, 0.55, 0.22), (0.72 * s, 0.86, 0.12), (0.86 * s, 1.08, 0.05)], leaf(0.18, 0.5), flat=0.4, up=Z, ring=8, name='foot'), 'skin', 'near:Body')
    c.add(sweep([(0, 0.85, 0.28), (0, 1.10, 0.20), (0, 1.30, 0.26)], horn(0.13), ring=8, name='tail'), 'skin', 'near:Body')
    # moss and one sprout on top
    at, n = c.surface((0, 0.25, 1.0), (0, 0.32, 1))
    put(c.add(orb(0.40, 'moss', seg=16, rings=8, scale=(1.1, 0.9, 0.34)), 'grass', 'near:Head2,Head3', anchor=at), at - n * 0.02, n)
    for k in range(5):
        a = k * 1.256
        c.add(put(orb(0.12, 'tuft', seg=8, rings=6, scale=(1, 1, 0.8)), at + Vector((math.cos(a) * 0.32, math.sin(a) * 0.24 + 0.02, 0.02 - 0.05 * math.sin(a))), Z), 'palm2', 'near:Head2,Head3', anchor=at)
    c.add(sweep([at, at + Vector((0.03, 0.02, 0.22)), at + Vector((0.0, 0.04, 0.40))], [0.035, 0.03, 0.025], ring=6, name='sprout'), 'palm', 'near:Head2,Head3', anchor=at)
    for s in (1, -1): c.add(sweep([at + Z * 0.38, at + Vector((0.20 * s, 0, 0.52)), at + Vector((0.40 * s, 0, 0.42))], leaf(0.11, 0.5), flat=0.25, up=Z, ring=8, name='sprout_leaf'), 'palm', 'near:Head2,Head3', anchor=at)


def turtle_body(c, flip=1.0):
    """The frog as an upright sea turtle: pale belly plates, a beak, flippers for hands."""
    c.recolor('skin', cells=[(2, 8)]); c.recolor('skin', cells=[(3, 8)])
    c.recolor('pale', cells=[(3, 8)], fn=lambda p, i: abs(p.x) < 0.5 and p.z < 2.1 and p.y < 0)
    for k, z in enumerate((1.66, 1.42, 1.18, 0.96)):
        at, n = c.surface((0, 0, z), FRONT)
        c.add(put(orb(0.36 - 0.03 * abs(k - 1), 'belly', seg=16, rings=6, scale=(1.12, 0.34, 0.42)), at - n * 0.06, Z), 'pale', 'near:Torso,Abdomen,Hips', anchor=at)
    # beak over the frog's wide mouth
    c.add(sweep([(0, -0.62, 2.30), (0, -0.96, 2.22), (0, -1.10, 2.08), (0, -1.10, 1.96)], [0.24, 0.19, 0.10, 0.02], flat=0.75, up=Z, ring=12, samples=4, name='beak'), 'horn', HEAD)
    for s, side in ((1, 'L'), (-1, 'R')):
        hand = c.pick(fn=lambda p, i: p.x * s > 1.52)
        hide(c, hand, (1.40 * s, 0.17, 1.83))
        B = 'near:LowerArm.' + side
        c.add(sweep([(1.12 * s, 0.17, 1.84), (1.55 * s, 0.12, 1.86), (2.05 * s, 0.20, 1.72), (2.50 * s * flip, 0.36, 1.46)], leaf(0.31, 0.42), flat=0.26, up=(0, -0.2, 1), ring=12, samples=5, name='flipper'), 'skin', B, anchor=(1.3 * s, 0.17, 1.83))
        for k in range(3):   # spots on the flipper
            c.add(put(orb(0.075 - 0.012 * k, 'spot', seg=8, rings=5, scale=(1.3, 1, 0.5)), (1.50 * s + 0.26 * k * s, 0.06 + 0.05 * k, 1.935 - 0.05 * k), Z), 'spot', B, anchor=(1.3 * s, 0.17, 1.83))
        # toes
        for k in range(3): c.add(sweep([((0.26 + 0.12 * k) * s, -0.10, 0.06), ((0.24 + 0.16 * k) * s, -0.24, 0.03)], horn(0.06), ring=6, samples=2, name='claw'), 'horn', 'near:Foot.' + side)
    c.add(sweep([(0, 0.40, 0.82), (0, 0.78, 0.58), (0, 1.12, 0.46), (0, 1.36, 0.54)], horn(0.19), ring=9, name='tail'), 'skin', HIPS)


AN = Vector((0, 0.45, 1.45))


def shoalback(c):
    colors(c, skin='#2f9db0', pale='#f0dcae', horn='#e6c987', shell='#2c6f86', plate='#3f93a0', rim='#efcf98', spot='#1f6f86', water='#7fd8e6', foam='#f2fbf8', fish='#ef8133', palm='#4f9a3d', palm2='#6cb245', coral='#ef6f5e', tip='#ffd2bd')
    turtle_body(c)
    eyes(c, *FROG_EYES, iris='#d98c24', big=0.72)
    spot = turtle_shell(c, (0, 0.44, 1.44), 0.76, 0.44, 0.84, BACKB, AN)
    # the hollow full of rain on top, and somebody who lives there
    at = Vector((0, 0.58, 2.10))
    put(c.add(torus(0.40, 0.11, 'pool_rim', seg=20, ring=8, scale=(1, 0.82, 1)), 'rim', BACKB, anchor=AN), at, (0, 0.25, 1))
    put(c.add(orb(0.38, 'pool', seg=18, rings=6, scale=(1, 0.82, 0.14)), 'water', BACKB, anchor=AN), at + Z * 0.03, (0, 0.25, 1))
    c.add(sweep([at + Vector((-0.12, 0, 0.06)), at + Vector((0.0, 0, 0.24)), at + Vector((0.16, 0, 0.10))], leaf(0.075, 0.6), flat=0.5, up=Y, ring=8, name='fish'), 'fish', BACKB, anchor=AN)
    c.add(sweep([at + Vector((-0.10, 0, 0.09)), at + Vector((-0.24, 0, 0.06))], leaf(0.07, 0.8), flat=0.25, up=Y, ring=6, name='fish_tail'), 'fish', BACKB, anchor=AN)
    for x, h in ((-0.42, 0.34), (0.44, 0.28)): branch_coral(c, (x, 0.56, 2.02), (x * 0.6, 0.2, 1), h, 'coral', BACKB, AN)


def reefgard(c):
    colors(c, skin='#1f8a9c', pale='#f0dcae', horn='#e8c078', shell='#225a78', plate='#2f7f92', rim='#f2b06b', spot='#f26d4d', coral='#f26d4d', coral2='#f4a53a', coral3='#c9558f', tip='#ffe0c8', anem='#9a6bd0')
    turtle_body(c, 1.05)
    eyes(c, *FROG_EYES, iris='#f0a52c', big=0.70)
    turtle_shell(c, (0, 0.46, 1.44), 0.86, 0.50, 0.92, BACKB, AN, ringn=1.2)
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:UpperArm.' + side
        put(c.add(shell(0.36, 0.05, 0.14, 'pauldron', scale=(1.1, 1.0, 0.75)), 'coral2', B, anchor=(0.62 * s, 0.15, 1.95)), (0.62 * s, 0.14, 1.92), (0.45 * s, 0, 1))
        branch_coral(c, (0.62 * s, 0.14, 2.10), (0.5 * s, 0.05, 1), 0.52, 'coral', B, (0.62 * s, 0.15, 1.95))
        branch_coral(c, (0.42 * s, 0.86, 1.92), (0.4 * s, 0.7, 0.8), 0.44, 'coral3', BACKB, AN)
        branch_coral(c, (0.56 * s, 0.80, 1.26), (0.7 * s, 0.8, 0.2), 0.34, 'coral', BACKB, AN)
        c.add(sweep([(0.28 * s, -0.30, 2.62), (0.38 * s, -0.20, 2.80), (0.52 * s, -0.10, 2.90)], horn(0.09), ring=7, name='brow'), 'coral2', HEAD)
    # tubes on the ridge, open at the top
    for x, z, h in ((0, 2.12, 0.36), (-0.18, 2.06, 0.26), (0.18, 2.06, 0.28)):
        c.add(sweep([(x, 0.62, z), (x * 1.3, 0.70, z + h)], [0.09, 0.115], ring=9, samples=2, name='tube'), 'anem', BACKB, anchor=AN)
        put(c.add(orb(0.07, 'tube_in', seg=8, rings=5, scale=(1, 1, 0.3)), 'tip', BACKB, anchor=AN), (x * 1.3, 0.70, z + h), Z)


def atollarch(c):
    colors(c, skin='#1b7c8c', pale='#f3e2be', horn='#e9d08c', shell='#1c4f6b', plate='#2a7488', rim='#f0d79c', spot='#7ab648', foam='#eefaf6', sand='#f1d99c', grass='#7ab648', wood='#8c5f3a', palm='#3f8c3a', palm2='#69b144', coral='#f26d4d', tip='#ffe0c8', gold='#f2c14e')
    turtle_body(c, 1.1)
    eyes(c, *FROG_EYES, iris='#f2b53a', big=0.68)
    turtle_shell(c, (0, 0.50, 1.40), 0.96, 0.58, 0.94, BACKB, AN, ringn=1.3)
    island(c, (0, 0.66, 2.16), 0.62, BACKB, AN, palm=0.98, second=0.62)
    for s, side in ((1, 'L'), (-1, 'R')):
        branch_coral(c, (0.74 * s, 0.74, 1.62), (1.0 * s, 0.6, 0.6), 0.40, 'coral', BACKB, AN)
        c.add(sweep([(0.24 * s, -0.34, 2.62), (0.42 * s, -0.24, 2.80), (0.66 * s, -0.10, 2.86)], horn(0.11), ring=7, name='brow'), 'horn', HEAD)
        put(c.add(shell(0.33, 0.05, 0.14, 'pauldron', scale=(1.1, 1.0, 0.7)), 'plate', 'near:UpperArm.' + side, anchor=(0.62 * s, 0.15, 1.95)), (0.64 * s, 0.14, 1.92), (0.5 * s, 0, 1))
        put(c.add(torus(0.20, 0.06, 'cuff', seg=16, ring=7), 'rim', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (1.20 * s, 0.17, 1.83), X)


def archipelord(c):
    colors(c, skin='#155f78', pale='#f6e8c4', horn='#f4b73f', shell='#143f5e', plate='#1f6680', rim='#f4b73f', spot='#58d0c8', foam='#f0fbf8', sand='#f1d99c', grass='#74b448', wood='#8c5f3a', palm='#3a8638', palm2='#66ae42', coral='#ff7a55', tip='#ffe6cf', gold='#f4b73f', pearl='#f6efe6', rock='#7d8b92')
    turtle_body(c, 1.15)
    eyes(c, *FROG_EYES, iris='#ffc64a', big=0.66)
    turtle_shell(c, (0, 0.54, 1.38), 1.06, 0.66, 1.00, BACKB, AN, ringn=1.35)
    island(c, (0, 0.72, 2.20), 0.70, BACKB, AN, palm=1.10, second=0.74)
    for s, side in ((1, 'L'), (-1, 'R')):
        # two smaller islands on the shoulders of the shell, each with a peak or a palm
        at = Vector((0.92 * s, 0.70, 1.84))
        island(c, at, 0.36, BACKB, AN, palm=0.52 if s > 0 else 0.0, seed=s)
        if s < 0: put(c.add(crystal(0.46, 0.17, facets=7, tip=0.8, base=1.2, name='peak'), 'rock', BACKB, anchor=AN), at + Z * 0.10, Z)
        branch_coral(c, (0.86 * s, 0.86, 1.26), (1.0 * s, 0.7, 0.1), 0.42, 'coral', BACKB, AN)
        branch_coral(c, (0.58 * s, 1.04, 0.92), (0.8 * s, 1.0, -0.2), 0.32, 'coral', BACKB, AN)
        c.add(sweep([(0.22 * s, -0.36, 2.60), (0.44 * s, -0.26, 2.84), (0.80 * s, -0.06, 3.00), (0.92 * s, 0.06, 3.24)], horn(0.13), ring=8, name='horn'), 'horn', HEAD)
        put(c.add(shell(0.36, 0.05, 0.14, 'pauldron', scale=(1.15, 1.0, 0.75)), 'gold', 'near:UpperArm.' + side, anchor=(0.62 * s, 0.15, 1.95)), (0.66 * s, 0.14, 1.93), (0.5 * s, 0, 1))
        put(c.add(orb(0.10, 'pearl', seg=12, rings=8), 'pearl', 'near:UpperArm.' + side, anchor=(0.62 * s, 0.15, 1.95)), (0.78 * s, 0.10, 2.18), Z)
        put(c.add(torus(0.20, 0.07, 'cuff', seg=16, ring=7), 'gold', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (1.20 * s, 0.17, 1.83), X)
    at, n = c.surface((0, -0.2, 2.45), (0, -0.35, 1))
    put(c.add(orb(0.11, 'brow_pearl', seg=12, rings=8), 'pearl', HEAD), at + n * 0.03, n)
    put(c.add(torus(0.13, 0.035, 'brow_ring', seg=16, ring=6), 'gold', HEAD), at + n * 0.02, n)


# ================================================================================================ crabs in crystal shells
def pincer(c, at, d, up, size, color, inner, bind, anchor, open_=0.35):
    """A crab's claw: a heavy fixed finger and a thinner one that opens."""
    at, d, up = Vector(at), Vector(d).normalized(), Vector(up).normalized()
    c.add(sweep([at - d * size * 0.10, at + d * size * 0.45, at + d * size * 0.75], [size * 0.20, size * 0.40, size * 0.34], flat=0.72, up=d.cross(up), ring=12, samples=4, name='palm'), color, bind, anchor=anchor)
    a = at + d * size * 0.62
    c.add(sweep([a - up * size * 0.14, a + d * size * 0.42 - up * size * (0.26 + open_ * 0.1), a + d * size * 0.86 - up * size * 0.10], [size * 0.27, size * 0.20, 0.01], flat=0.72, up=d.cross(up), ring=10, samples=5, name='finger'), color, bind, anchor=anchor)
    c.add(sweep([a + up * size * 0.16, a + d * size * 0.34 + up * size * (0.26 + open_ * 0.4), a + d * size * 0.78 + up * size * (0.10 + open_ * 0.35)], [size * 0.20, size * 0.16, 0.01], flat=0.72, up=d.cross(up), ring=10, samples=5, name='thumb'), color, bind, anchor=anchor)
    for k in range(3): c.add(put(orb(size * 0.06, 'tooth', seg=6, rings=5), a + d * size * (0.30 + 0.16 * k) - up * size * (0.05 + 0.02 * k), Z), inner, bind, anchor=anchor)


def crab_leg(c, root, s, k, reach, r, color, tip, bind, h=0.6):
    root = Vector(root); a = -0.55 + 0.55 * k
    d = Vector((math.cos(a) * s, math.sin(a), 0))
    knee = root + d * reach * 0.55 + Z * h * 0.35
    end = root + d * reach; end.z = 0.02
    c.add(sweep([root, root + d * reach * 0.28 + Z * h * 0.26, knee], [r, r * 1.05, r * 0.85], ring=8, samples=3, name='leg'), color, bind, anchor=root)
    c.add(sweep([knee, knee.lerp(end, 0.5) + d * reach * 0.10, end], [r * 0.85, r * 0.55, 0.012], ring=8, samples=3, name='shin'), tip, bind, anchor=root)


def gem_shell(c, ce, r, bind, anchor, dome, a, b, n=9, tall=1.0, seed=0, spread=1.05):
    """A rounded rock with crystals breaking out of it backwards and upwards."""
    ce = Vector(ce)
    c.add(put(orb(r, 'rock', seg=18, rings=12, scale=(1.05, 0.86, 0.98)), ce, Z), dome, bind, anchor=anchor)
    for k in range(n):
        t = k / max(1, n - 1); az = k * 2.39996 + seed; el = spread * math.sqrt(t)
        axis = Vector((0, 0.80, 0.60)); u = X; v = axis.cross(u)
        d = (axis * math.cos(el) + (u * math.cos(az) + v * math.sin(az)) * math.sin(el)).normalized()
        L = r * tall * (1.05 - 0.55 * t) * (0.86 + 0.28 * ((k * 0.618) % 1))
        put(c.add(crystal(L, L * 0.27, facets=6, tip=0.34, base=0.8, name='crystal', skew=0.2), a if k % 3 else b, bind, anchor=anchor), ce + Vector((d.x * r * 0.98, d.y * r * 0.80, d.z * r * 0.92)), d, roll=k)


def pincrit(c):
    colors(c, shellc='#e9785a', pale='#f8dcc0', rock='#8f7f96', gem='#7fd3dc', gem2='#a8ecf0', dark='#a84a3a', tooth='#fff2de', cheek='#f7a88f', mouth='#7b332c')
    chicken_ball(c, 'shellc')
    whites = c.pick(cells=[(8, 0), (6, 0)]); keep = set(whites)
    c.scale((1.10, 1.0, 0.80), (0, 0, 0.0), ids=[i for i in range(len(c.v)) if i not in keep])
    c.shift((0.05 , 0, -0.05), ids=[i for i in whites if c.v[i].x > 0]); c.shift((-0.05, 0, -0.05), ids=[i for i in whites if c.v[i].x < 0])
    at = (0.555, -0.37, 0.715)
    eyes(c, (8, 0), (6, 0), at, 0.345, 'rigid:Head', iris='#3a6fb0', big=0.70)
    c.recolor('pale', cells=[(0, 0)], fn=lambda p, i: p.y < -0.25 and p.z < 0.40)
    mouth(c, (0, -0.84, 0.36), 0.15, 'mouth', 'rigid:Head')
    for s in (1, -1):
        pincer(c, (0.80 * s, -0.42, 0.40), (0.42 * s, -1, 0.15), (0, 0, 1), 0.58 if s > 0 else 0.44, 'shellc', 'tooth', 'near:Head,Body', (0.72 * s, -0.40, 0.40))
        for k in range(2): crab_leg(c, (0.64 * s, 0.05 + 0.34 * k, 0.26), s, k, 0.62, 0.085, 'shellc', 'dark', 'near:Body', h=0.42)
        c.add(sweep([(0.16 * s, -0.68, 1.10), (0.26 * s, -0.94, 1.40), (0.44 * s, -1.02, 1.58)], [0.035, 0.022, 0.012], ring=6, name='feeler'), 'dark', 'rigid:Head2')
    gem_shell(c, (0, 0.42, 0.98), 0.62, 'near:Head,Head2,Body', (0, 0.5, 0.8), 'rock', 'gem', 'gem2', n=8, tall=0.95)


def crab_body(c, claw=0.74, legs=0.85, big=1.35):
    """The frog as a heavy crab: a broad head shield, pincers for hands, side legs."""
    c.recolor('shellc', cells=[(2, 8)]); c.recolor('shellc', cells=[(3, 8)])
    c.recolor('pale', cells=[(3, 8)], fn=lambda p, i: abs(p.x) < 0.5 and p.z < 2.1 and p.y < 0)
    for k, z in enumerate((1.68, 1.46, 1.24, 1.02)):
        at, n = c.surface((0, 0, z), FRONT)
        c.add(put(orb(0.38 - 0.02 * k, 'plate', seg=16, rings=6, scale=(1.15, 0.34, 0.36)), at - n * 0.05, Z), 'pale', 'near:Torso,Abdomen,Hips', anchor=at)
    # head shield with a jagged front edge
    c.add(put(orb(0.54, 'shield', seg=20, rings=10, scale=(1.12, 0.92, 0.46)), (0, -0.08, 2.54), (0, -0.10, 1)), 'shellc', HEAD)
    for k in range(5):
        a = -0.9 + 0.45 * k
        c.add(sweep([(math.sin(a) * 0.54, -0.08 - math.cos(a) * 0.42, 2.60), (math.sin(a) * 0.68, -0.10 - math.cos(a) * 0.56, 2.74 + 0.06 * (k % 2))], horn(0.10), ring=6, samples=2, name='spike'), 'dark', HEAD)
    for s, side in ((1, 'L'), (-1, 'R')):
        hide(c, c.pick(fn=lambda p, i: p.x * s > 1.50), (1.38 * s, 0.17, 1.83))
        B = 'near:LowerArm.' + side; an = (1.25 * s, 0.17, 1.83); size = claw * (big if s < 0 else 1.0)
        for x, r in ((0.78, 0.20), (1.14, 0.23)): put(c.add(torus(r * 0.80, r * 0.42, 'joint', seg=14, ring=7), 'dark', 'near:UpperArm.%s,LowerArm.%s' % (side, side), anchor=(x * s, 0.17, 1.83)), (x * s, 0.16, 1.83), X)
        pincer(c, (1.34 * s, 0.16, 1.83), (s, -0.10, 0), (0, -0.35, 1), size, 'shellc', 'tooth', B, an)
        for k in range(2): crab_leg(c, (0.36 * s, 0.30 + 0.12 * k, 0.86), s, k + 0.5, legs, 0.095, 'shellc', 'dark', HIPS, h=0.55)
        c.add(sweep([(0.14 * s, -0.66, 2.50), (0.30 * s, -0.98, 2.80), (0.60 * s, -1.02, 3.06)], [0.04, 0.026, 0.012], ring=6, name='feeler'), 'dark', HEAD)
        c.add(sweep([(0.12 * s, -0.86, 2.18), (0.15 * s, -0.98, 2.04), (0.08 * s, -1.00, 1.90)], horn(0.07), ring=7, name='jaw'), 'dark', HEAD)


def quartzclaw(c):
    colors(c, shellc='#d8603a', pale='#f8dcc0', rock='#8b7c92', gem='#8fdde4', gem2='#c2f3f4', dark='#97382a', tooth='#fff2de')
    crab_body(c, 0.66, 0.80)
    eyes(c, *FROG_EYES, iris='#3f8fd0', big=0.74, ring='dark')
    gem_shell(c, (0, 0.50, 1.55), 0.62, BACKB, AN, 'rock', 'gem', 'gem2', n=11, tall=0.95)


def geodermit(c):
    colors(c, shellc='#8d4a68', pale='#e9c9b8', rock='#77747e', rock2='#5d5a66', gem='#b58cf0', gem2='#d9bcff', dark='#54263e', tooth='#fff2de', rim='#efe6da')
    crab_body(c, 0.74, 0.90)
    eyes(c, *FROG_EYES, iris='#a86be0', big=0.72, ring='dark')
    # a geode that is broken open at the back: grey outside, a hollow full of violet teeth
    ce = Vector((0, 0.56, 1.58))
    c.add(put(orb(0.84, 'rock', seg=20, rings=13, scale=(1.05, 0.80, 1.0)), ce, Z), 'rock', BACKB, anchor=AN)
    for k in range(9):
        a = k / 9 * math.tau; d = Vector((math.cos(a), 0.10, math.sin(a)))
        put(c.add(slab(0.26, 0.22, 0.13, seed=k), 'rock2' if k % 2 else 'rock', BACKB, anchor=AN), ce + Vector((d.x * 0.80, 0.02, d.z * 0.76)), d, roll=k)
    o = ce + Vector((0, 0.54, 0.08))
    put(c.add(torus(0.50, 0.085, 'rim', seg=22, ring=7), 'rim', BACKB, anchor=AN), o, Y)
    put(c.add(orb(0.48, 'hollow', seg=18, rings=6, scale=(1, 1, 0.16)), 'dark', BACKB, anchor=AN), o, Y)
    for k in range(16):
        r = 0.42 * math.sqrt((k + 0.5) / 16); a = k * 2.39996
        put(c.add(crystal(0.36 - r * 0.42, 0.085, facets=6, tip=0.45, base=0.9, name='tooth_gem'), 'gem' if k % 3 else 'gem2', BACKB, anchor=AN), o + Vector((math.cos(a) * r, 0.02, math.sin(a) * r)), (-math.cos(a) * r * 0.6, 1, -math.sin(a) * r * 0.6), roll=k)
    for s in (1, -1): cluster(c, (0.52 * s, 0.42, 2.28), (0.5 * s, 0.1, 1), 0.34, 'gem', 'gem2', BACKB, n=4, anchor=AN)


def amethyrant(c):
    colors(c, shellc='#5f3a86', pale='#e6d2e6', rock='#4b4358', rock2='#38324a', gem='#a86bea', gem2='#d6a8ff', dark='#34204e', tooth='#f7ecff', gold='#c79dff')
    crab_body(c, 0.84, 0.98)
    eyes(c, *FROG_EYES, iris='#ff8fd0', big=0.70, ring='dark')
    gem_shell(c, (0, 0.56, 1.58), 0.78, BACKB, AN, 'rock', 'gem', 'gem2', n=15, tall=1.05, spread=1.2)
    for s, side in ((1, 'L'), (-1, 'R')):
        cluster(c, (0.62 * s, 0.14, 1.98), (0.6 * s, 0, 1), 0.44, 'gem', 'gem2', 'near:UpperArm.' + side, n=5, anchor=(0.6 * s, 0.15, 1.9))
        put(c.add(crystal(0.44, 0.10, tip=0.5, base=0.9, name='horn_gem'), 'gem', HEAD), (0.40 * s, -0.20, 2.80), (0.55 * s, -0.10, 1))
    put(c.add(crystal(0.56, 0.12, tip=0.5, base=0.9, name='brow_gem'), 'gem2', HEAD), (0, -0.30, 2.82), (0, -0.25, 1))


def crystalossus(c):
    colors(c, shellc='#394a7a', pale='#dfe8f6', rock='#2c3450', rock2='#232a44', gem='#7fe3e0', gem2='#e6fffb', gem3='#c08cf5', dark='#222b4c', tooth='#f2fbff', gold='#e9c46a')
    crab_body(c, 0.94, 1.06, big=1.4)
    eyes(c, *FROG_EYES, iris='#66e6e0', big=0.68, ring='gold')
    gem_shell(c, (0, 0.58, 1.58), 0.84, BACKB, AN, 'rock', 'gem', 'gem3', n=17, tall=1.15, spread=1.25, seed=0.6)
    # a crown of crystals that runs round the shield
    for k in range(7):
        a = -1.5 + 0.5 * k; h = 0.34 + 0.34 * math.cos(a) ** 2
        put(c.add(crystal(h, 0.09 + 0.03 * math.cos(a), tip=0.45, base=0.9, name='crown_gem'), 'gem3' if k % 2 else 'gem', HEAD), (math.sin(a) * 0.50, -0.02 - math.cos(a) * 0.34, 2.80), (math.sin(a) * 0.5, -0.20 * math.cos(a), 1), roll=k)
    put(c.add(torus(0.58, 0.05, 'crown_band', seg=26, ring=6, scale=(1.0, 0.80, 1)), 'gold', HEAD), (0, -0.06, 2.80), (0, -0.10, 1))
    for s, side in ((1, 'L'), (-1, 'R')):
        cluster(c, (0.64 * s, 0.14, 1.98), (0.7 * s, 0, 1), 0.54, 'gem', 'gem3', 'near:UpperArm.' + side, n=6, anchor=(0.6 * s, 0.15, 1.9))
        for k in range(3): put(c.add(crystal(0.26, 0.07, tip=0.5, base=0.9, name='claw_gem'), 'gem3', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), ((1.52 + 0.16 * k) * s, 0.10, 2.10), (0.3 * s, 0, 1), roll=k)


# ================================================================================================ sea birds
def bill(c, root, length, tall, bind, bands, droop=0.12, thin=0.42, gape=True):
    """A puffin's bill: high and narrow, in bands of colour from the root to the tip."""
    root = Vector(root); n = len(bands)
    prof = lambda t: tall * (1 - 0.18 * t) * math.sqrt(max(0.0, 1 - max(0.0, (t - 0.45) / 0.55) ** 2.0)) if t < 1 else 0.0
    path = lambda t: root + Vector((0, -length * t, -droop * length * t * t))
    for k, col in enumerate(bands):
        a, b = k / n, (k + 1) / n
        pts = [path(lerp(a, b, q / 4)) for q in range(5)]
        c.add(sweep(pts, lambda u, a=a, b=b: prof(lerp(a, b, u)) * (1 + 0.035 * (k % 2)), flat=thin, up=X, ring=14, samples=2, name='bill'), col, bind)
    if gape:
        for s in (1, -1):
            c.add(sweep([root + Vector((tall * thin * 0.97 * s, -length * 0.02, -tall * 0.24)), root + Vector((tall * thin * 0.90 * s, -length * 0.45, -tall * 0.24)), root + Vector((tall * thin * 0.42 * s, -length * 0.86, -tall * 0.24))], [0.016, 0.018, 0.01], ring=5, samples=3, name='gape'), 'dark', bind)


def quill(c):
    h = c.colors['back']; c.color('quill', h[:-2] + '%02x' % max(0, int(h[-2:], 16) - 3))


def wing(c, s, side, n, long, colorsw, width=0.17, second=None):
    """Feathers along the arm of the standing bird: a real wing instead of a hand."""
    # feathers keep their own colour cell (one shade off): the short coat of the body stops at them
    quill(c); colorsw = tuple('quill' if k == 'back' else k for k in colorsw); second = 'quill' if second == 'back' else second
    hide(c, c.pick(fn=lambda p, i: p.x * s > 1.62), (1.50 * s, 0.17, 1.83))
    c.recolor('quill', fn=lambda p, i: p.x * s > 0.62 and p.z > 1.4)
    for k in range(n):
        t = k / (n - 1); x = lerp(0.62, 1.72, t)
        B = 'near:%s.%s' % ('UpperArm' if x < 1.15 else 'LowerArm', side); an = (min(x, 1.45) * s, 0.17, 1.83)
        L = long * (0.62 + 0.38 * t ** 0.8); d = Vector((s * lerp(0.05, 0.85, t ** 1.6), 0.10, -1 + 0.45 * t)).normalized()
        at = Vector((x * s, 0.20, 1.84))
        c.add(sweep([at, at + d * L * 0.5 + Y * 0.05, at + d * L + Y * 0.02 + X * s * 0.06], feather(width), flat=0.20, up=Y, ring=6, samples=3, name='feather'), colorsw[0] if k % 2 else colorsw[1], B, anchor=an)
        if second:
            a2 = at + Y * 0.075 + Z * 0.02
            c.add(sweep([a2, a2 + d * L * 0.28, a2 + d * L * 0.52], feather(width * 0.95), flat=0.22, up=Y, ring=6, samples=2, name='covert'), second, B, anchor=an)
            a3 = at - Y * 0.10 + Z * 0.02
            c.add(sweep([a3, a3 + d * L * 0.28, a3 + d * L * 0.52], feather(width * 0.95), flat=0.22, up=Y, ring=6, samples=2, name='covert'), second, B, anchor=an)
    # the leading edge
    c.add(sweep([(0.55 * s, 0.17, 1.86), (1.15 * s, 0.17, 1.90), (1.70 * s, 0.17, 1.88), (1.95 * s, 0.19, 1.74)], [0.17, 0.18, 0.15, 0.04], ring=10, samples=4, name='wing_edge'), colorsw[2], 'near:UpperArm.%s,LowerArm.%s' % (side, side), anchor=(1.2 * s, 0.17, 1.83))


def bird_body(c):
    """The spiky bird, smoothed: no spikes, no square bill, webbed orange feet."""
    c.recolor('back', cells=[(2, 1)])
    c.recolor('white', cells=[(3, 1)])
    for i in range(len(c.v)):   # ears and spikes melt into the head
        p = c.v[i]
        if p.z > 2.72: c.v[i] = Vector((p.x * 0.92, p.y, 2.72 + (p.z - 2.72) * 0.16))
    c.refresh()
    spikes = c.pick(cells=[(3, 1)], fn=lambda p, i: p.z > 2.05 or p.y > 0.05)
    ce = Vector((0, 0.02, 2.40))
    for i in spikes: c.v[i] = ce + (c.v[i] - ce) * 0.62; c.paint[i] = 'back'
    c.refresh()
    old = c.pick(cells=[(4, 1)]); hide(c, old, (0, -0.35, 2.30))
    c.recolor('feet', cells=[(2, 1)], fn=lambda p, i: p.z < 0.40)
    # a full white breast and face
    c.add(put(orb(0.52, 'breast', seg=20, rings=12, scale=(0.98, 0.72, 1.20)), (0, 0.02, 1.40), Z), 'white', TORSO, anchor=(0, -0.1, 1.45))
    c.add(put(orb(0.56, 'skull', seg=20, rings=12, scale=(1.0, 0.95, 0.92)), (0, -0.02, 2.46), Z), 'back', HEAD)
    c.add(put(orb(0.34, 'muzzle', seg=16, rings=10, scale=(1.0, 0.80, 0.95)), (0, -0.34, 2.34), Z), 'back', HEAD)
    for s, side in ((1, 'L'), (-1, 'R')):
        c.add(put(orb(0.36, 'face', seg=16, rings=10, scale=(0.80, 0.55, 1.0)), (0.27 * s, -0.32, 2.46), Z), 'white', HEAD)
        for k in (-1, 0, 1): c.add(sweep([(0.36 * s, 0.10, 0.06), ((0.36 + 0.10 * k) * s, -0.16, 0.05), ((0.36 + 0.17 * k) * s, -0.36, 0.03)], [0.07, 0.055, 0.03], flat=0.6, up=Z, ring=7, samples=3, name='toe'), 'feet', 'near:Foot.' + side)
        c.add(put(orb(0.24, 'web', seg=12, rings=6, scale=(0.9, 1.0, 0.12)), (0.36 * s, -0.12, 0.04), Z), 'feet', 'near:Foot.' + side)


def bird_eyes(c, iris, line='dark', r=0.150):
    eyes(c, (1, 1), (0, 1), (0.305, -0.345, 2.54), 0.157, HEAD, iris=iris)
    hide(c, c.pick(cells=[(1, 1), (0, 1)]), (0, -0.1, 2.4))
    for s in (1, -1):   # the old eyes are under the white face: new ones stand on it
        d = Vector((0.52 * s, -1, 0.06)).normalized(); o = Vector((0.33 * s, -0.505, 2.53)) - d * r * 0.62
        put(c.add(orb(r, 'eye', seg=16, rings=10), 'eyewhite', HEAD), o, d)
        put(c.add(orb(r * 0.74, 'iris', seg=14, rings=6, scale=(1, 1, 0.26)), 'iris', HEAD), o + d * r * 0.86, d)
        put(c.add(orb(r * 0.48, 'pupil', seg=12, rings=6, scale=(1, 1, 0.24)), 'pupil', HEAD), o + d * r * 0.98, d)
        put(c.add(orb(r * 0.17, 'glint', seg=8, rings=5, scale=(1, 1, 0.4)), 'glint', HEAD), o + d * r * 1.03 + Vector((0.03, 0, 0.045)), d)
        c.add(sweep([(0.40 * s, -0.46, 2.66), (0.56 * s, -0.30, 2.62), (0.62 * s, -0.05, 2.50)], horn(0.05), flat=0.5, up=(s, -0.5, 0), ring=6, name='eyeline'), line, HEAD)


def tail_fan(c, n, long, a, b, w=0.13):
    for k in range(n):
        t = (k / (n - 1) - 0.5) * 2
        c.add(sweep([(0.05 * t, 0.42, 0.98), (0.24 * t, 0.42 + long * 0.55, 0.74), (0.46 * t, 0.42 + long, 0.66 - 0.05 * abs(t))], feather(w), flat=0.22, up=(0.2 * t, 0.2, 1), ring=8, samples=4, name='tail'), (a if k % 2 else b).replace('back', 'quill'), HIPS, anchor=(0, 0.4, 0.95))


def pipuff(c):
    colors(c, back='#37475c', white='#faf6ec', orange='#f5883c', red='#ee5a3c', blue='#6f8fa6', dark='#1f2833', cheek='#f7b69c', feet='#f5883c')
    chicken_ball(c, 'back'); quill(c)
    eyes(c, *HEN_EYES, iris='#5a3a28', big=0.76)
    c.recolor('white', cells=[(0, 0)], fn=lambda p, i: p.y < -0.12 and p.z < 1.28)
    bill(c, (0, -0.66, 0.60), 0.52, 0.225, 'rigid:Head', ['blue', 'orange', 'red'])
    for s in (1, -1):
        put(c.add(orb(0.10, 'cheek', seg=10, rings=6, scale=(1.2, 0.8, 0.3)), 'cheek', 'rigid:Head'), c.surface((0, 0, 0.42), (0.66 * s, -0.60, 0))[0], (0.66 * s, -0.60, 0))
        # stubby wings of three feathers
        for k in range(3):
            c.add(sweep([(0.78 * s, 0.02 + 0.10 * k, 0.94 - 0.06 * k), (1.14 * s, 0.10 + 0.14 * k, 0.80 - 0.14 * k), (1.36 * s, 0.20 + 0.18 * k, 0.56 - 0.16 * k)], feather(0.17), flat=0.3, up=(0.4 * s, -0.8, 0.5), ring=9, name='wing'), 'quill' if k != 1 else 'dark', 'near:Head')
        for k in (-1, 0, 1): c.add(sweep([(0.32 * s, -0.40, 0.06), ((0.32 + 0.09 * k) * s, -0.74, 0.04), ((0.32 + 0.15 * k) * s, -0.92, 0.03)], [0.08, 0.07, 0.035], flat=0.5, up=Z, ring=7, samples=3, name='toe'), 'feet', 'near:Body')
    for k, (x, h) in enumerate([(0, 0.42), (0.14, 0.30), (-0.14, 0.30)]):   # a wind-blown tuft
        c.add(sweep([(x, -0.10, 1.70), (x * 1.5, 0.06, 1.74 + h * 0.7), (x * 2.2, 0.30, 1.72 + h)], horn(0.10), ring=7, name='tuft'), 'quill', 'rigid:Head3')
    for k in (-1, 0, 1): c.add(sweep([(0.08 * k, 0.70, 0.42), (0.18 * k, 1.02, 0.44), (0.26 * k, 1.24, 0.56)], feather(0.14), flat=0.3, up=Z, ring=8, name='tail'), 'dark' if k else 'back', 'near:Body')


def driftbill(c):
    colors(c, back='#2f6f98', white='#faf6ec', orange='#f7a13c', red='#f06a34', blue='#cfe0e6', dark='#1d3347', feet='#f5883c', fish='#8fb6c4', pouch='#f9bf6a')
    bird_body(c); bird_eyes(c, '#6a4326')
    # a pelican's pouch under a long bill, with somebody's tail sticking out
    c.add(sweep([(0, -0.42, 2.34), (0, -0.90, 2.32), (0, -1.36, 2.22), (0, -1.52, 2.12)], [0.17, 0.15, 0.12, 0.03], flat=0.55, up=Z, ring=12, samples=4, name='bill_top'), 'orange', HEAD)
    c.add(sweep([(0, -0.40, 2.20), (0, -0.80, 2.03), (0, -1.16, 2.08), (0, -1.44, 2.14)], [0.17, 0.25, 0.18, 0.02], flat=0.95, up=Z, ring=12, samples=5, name='pouch'), 'pouch', HEAD)
    for s in (1, -1): c.add(sweep([(0.16 * s, -0.92, 2.26), (0.34 * s, -0.98, 2.38), (0.46 * s, -0.98, 2.54)] if s > 0 else [(-0.10, -1.10, 2.26), (-0.12, -1.12, 2.24)], leaf(0.09, 0.8) if s > 0 else 0.01, flat=0.3, up=Y, ring=8, name='fish'), 'fish', HEAD)
    for s, side in ((1, 'L'), (-1, 'R')): wing(c, s, side, 6, 0.66, ('dark', 'back', 'back'), second='back')
    for x, h in ((0, 0.40), (0.13, 0.28), (-0.13, 0.28)): c.add(sweep([(x, 0.10, 2.86), (x * 1.4, 0.30, 2.94 + h * 0.4), (x * 1.8, 0.56, 2.92 + h * 0.6)], horn(0.08), ring=7, name='crest'), 'dark', HEAD)
    tail_fan(c, 5, 0.44, 'dark', 'back')


def spraybeak(c):
    colors(c, back='#1f5f86', white='#fafaf4', orange='#ff8e45', red='#f0503a', blue='#ffd45e', dark='#143a56', feet='#ff8e45', foam='#dff4f6', teal='#35b4c4')
    bird_body(c); bird_eyes(c, '#c4541f')
    bill(c, (0, -0.46, 2.36), 0.68, 0.27, HEAD, ['teal', 'blue', 'orange', 'red'])
    for s, side in ((1, 'L'), (-1, 'R')):
        wing(c, s, side, 8, 0.86, ('dark', 'teal', 'back'), second='back')
        for k in range(3):   # swept plumes behind the eyes, like spray
            c.add(sweep([(0.44 * s, -0.02, 2.62 - 0.08 * k), (0.70 * s, 0.30, 2.80 - 0.12 * k), (0.84 * s, 0.70, 2.80 - 0.18 * k)], horn(0.085), flat=0.5, up=(s, 0, 0.4), ring=7, name='plume'), 'foam' if k != 1 else 'blue', HEAD)
    for k in range(4):   # a crest like a breaking wave
        h = 0.62 - 0.08 * k
        c.add(sweep([(0, -0.26 + 0.17 * k, 2.90 - 0.03 * k), (0, -0.22 + 0.24 * k, 2.98 + h * 0.6), (0, 0.10 + 0.24 * k, 2.98 + h)], leaf(0.13, 0.35), flat=0.45, up=X, ring=8, name='crest'), 'teal' if k % 2 else 'quill', HEAD)
    tail_fan(c, 7, 0.62, 'dark', 'teal')


def tradewarden(c):
    colors(c, back='#28466e', white='#faf6ec', orange='#f6a035', red='#e8603a', blue='#f6c555', dark='#182c4a', feet='#f6a035', foam='#e8f4f6', teal='#5cb8c8', gold='#f2c14e')
    bird_body(c); bird_eyes(c, '#e0922a')
    c.scale((1.10, 1.08, 1.06), (0, 0.2, 1.4), bones=['Torso', 'Abdomen'])
    bill(c, (0, -0.46, 2.38), 0.80, 0.31, HEAD, ['gold', 'red', 'blue', 'orange', 'red'])
    ruff(c, (0, 0.04, 2.00), 0.46, 0.42, 0.17, 13, 'foam', 'near:Torso,Neck', tilt=0.05, anchor=(0, 0.1, 1.85))
    for s, side in ((1, 'L'), (-1, 'R')):
        wing(c, s, side, 9, 1.02, ('dark', 'back', 'gold'), width=0.19, second='teal')
        c.add(put(orb(0.20, 'puffed', seg=12, rings=8, scale=(0.8, 0.8, 0.9)), (0.40 * s, -0.40, 2.28), Z), 'white', HEAD)
        for k in range(4):
            c.add(sweep([(0.42 * s, 0.0, 2.70 - 0.08 * k), (0.74 * s, 0.30, 2.98 - 0.16 * k), (0.96 * s, 0.72, 3.06 - 0.24 * k)], horn(0.10), flat=0.5, up=(s, 0, 0.4), ring=7, name='plume'), ('foam', 'teal', 'foam', 'gold')[k], HEAD)
    for k in range(5):
        a = -0.8 + 0.4 * k; h = 0.42 + 0.26 * math.cos(a)
        c.add(sweep([(math.sin(a) * 0.28, 0.02, 2.88), (math.sin(a) * 0.42, 0.10, 2.94 + h * 0.6), (math.sin(a) * 0.56, 0.24, 2.94 + h)], leaf(0.11, 0.4), flat=0.35, up=Y, ring=8, name='crown_feather'), 'gold' if k % 2 else 'teal', HEAD)
    # a wind rose on the breast
    at, n = c.surface((0, -0.1, 1.62), FRONT); at = Vector((0, -0.385, 1.60))
    put(c.add(torus(0.15, 0.03, 'rose', seg=18, ring=6), 'gold', TORSO, anchor=at), at, Y)
    for k in range(8):
        a = k / 8 * math.tau; L = 0.25 if k % 2 == 0 else 0.15; d = Vector((math.cos(a), 0, math.sin(a)))
        c.add(sweep([at - Y * 0.02, at - Y * 0.03 + d * L * 0.5, at + Y * 0.02 + d * L], horn(0.05), flat=0.4, up=Y, ring=6, samples=2, name='rose_ray'), 'gold' if k % 2 == 0 else 'red', TORSO, anchor=at)
    tail_fan(c, 9, 0.84, 'dark', 'teal', w=0.14)


def typhoonarch(c):
    tradewarden(c)
    colors(c, back='#1f2f58', quill='#1f2f55', white='#eaf4f8', orange='#6fe0dc', red='#2f8fc0', blue='#c9fbf4', dark='#121c3a', feet='#6fe0dc', foam='#f4fdfd', teal='#4fd0d6', gold='#d6f7f0')
    # clouds roll over the shoulders, and the storm's spiral turns on the back
    for s in (1, -1):
        c.add(blob([(Vector((0.42 * s, 0.30, 2.02)), 0.24), (Vector((0.66 * s, 0.26, 2.06)), 0.22), (Vector((0.86 * s, 0.24, 2.02)), 0.17), (Vector((0.54 * s, 0.44, 2.18)), 0.17)], resolution=0.06, name='cloud', decimate=0.7), 'foam', 'near:UpperArm.%s,Torso' % ('L' if s > 0 else 'R'), anchor=(0.5 * s, 0.2, 1.9))
    pts = []
    for k in range(19):
        a = k * 0.52; r = 0.46 * (1 - k / 21)
        pts.append(Vector((math.cos(a) * r, 0.66 + 0.10 * (k / 18), 1.52 + math.sin(a) * r * 1.05)))
    c.add(sweep(pts, lambda t: 0.075 * (1 - 0.6 * t) * smooth(min(1, t * 8) + 0.1), ring=7, samples=2, name='spiral'), 'teal', BACKB, anchor=(0, 0.5, 1.5))
    put(c.add(orb(0.13, 'eye_of_storm', seg=14, rings=8), 'gold', BACKB, anchor=(0, 0.5, 1.5)), (0, 0.78, 1.52), Z)
    for s in (1, -1):
        for k in range(2): c.add(sweep([(0.30 * s, 0.10, 2.92), (0.56 * s, 0.34, 3.24 + 0.20 * k), (0.60 * s, 0.80, 3.40 + 0.26 * k), (0.42 * s, 1.10, 3.30 + 0.30 * k)], horn(0.10), flat=0.5, up=(s, 0, 0.3), ring=8, samples=5, name='streamer'), 'teal' if k else 'foam', HEAD)


# ================================================================================================ jellyfish of lightning
def tentacle(c, root, d, long, r, color, bind, anchor, wave=0.10, drop=1.0, bead=None, phase=0.0, flat=1.0):
    root, d = Vector(root), Vector(d).normalized(); side = d.cross(Z)
    side = side.normalized() if side.length > 0.1 else X
    pts = [root]
    for k in range(1, 6):
        t = k / 5
        pts.append(root + d * long * 0.42 * math.sin(t * 1.4) * (1 - 0.35 * t) - Z * long * drop * t ** 1.15 + side * wave * math.sin(t * 5.2 + phase) * t)
    c.add(sweep(pts, lambda t: r * (1 - 0.72 * t), flat=flat, ring=6, samples=2, name='tentacle'), color, bind, anchor=anchor)
    if bead: put(c.add(orb(r * 0.95, 'bead', seg=7, rings=5), bead, bind, anchor=anchor), pts[-1], Z)
    return pts


def bell_marks(c, ce, rx, rz, n, e, size, color, bind, start=0.0):
    ce = Vector(ce)
    for k in range(n):
        a = k / n * math.tau + start; d = Vector((math.cos(a) * math.sin(e), math.sin(a) * math.sin(e), math.cos(e)))
        nn = Vector((d.x / rx, d.y / rx, d.z / rz)).normalized()
        put(c.add(orb(size, 'spot', seg=10, rings=6, scale=(1, 1, 0.30)), color, bind), ce + Vector((d.x * rx, d.y * rx, d.z * rz)), nn)


def cap_jelly(c, frill=9, spots=6, long=0.62):
    """The mushroom's cap becomes the bell of a jellyfish and its foot a face with a fringe of arms."""
    ce = Vector((0, -0.215, 1.86))
    hide(c, c.pick(cells=[(5, 10)]), (0, -0.2, 2.1))
    hide(c, c.pick(cells=[(2, 10)], fn=lambda p, i: p.z > 1.72), (0, -0.2, 1.9))
    c.recolor('body', cells=[(2, 10)]); c.recolor('body', cells=[(5, 10)])
    put(c.add(shell(1.0, 0.0, 0.05, 'bell', seg=28, rings=14, scale=(1.20, 1.20, 1.02), subsurf=0), 'bell', 'near:Head2,Head3', anchor=ce), ce, Z)
    put(c.add(orb(1.0, 'under', seg=24, rings=8, scale=(1.15, 1.15, 0.12)), 'under', 'near:Head2,Head3', anchor=ce), ce + Z * 0.01, Z)
    c.add(put(orb(0.64, 'neck', seg=18, rings=8, scale=(1, 1, 0.6)), ce - Z * 0.12, Z), 'body', 'near:Head2')
    # frilled edge: beads of light in scallops
    for k in range(frill * 2):
        a = k / (frill * 2) * math.tau
        p = ce + Vector((math.cos(a) * 1.17, math.sin(a) * 1.17, 0.00))
        put(c.add(orb(0.150 if k % 2 else 0.115, 'frill', seg=10, rings=7, scale=(1, 1, 0.85)), 'bell' if k % 2 else 'glow', 'near:Head2,Head3', anchor=p), p, Z)
    bell_marks(c, ce, 1.20, 1.02, spots, 0.80, 0.15, 'spot', 'near:Head3')
    # the foot is drawn in and ends in short arms
    for i in c.pick(cells=[(2, 10)], fn=lambda p, i: p.z < 0.9):
        p = c.v[i]; k = 0.78 + 0.22 * max(0, p.z) / 0.9; c.v[i] = Vector((p.x * k, p.y * k, p.z * 0.92 + 0.08))
    c.refresh()
    for k in range(10):
        a = k / 10 * math.tau + 0.31; d = Vector((math.cos(a), math.sin(a), 0))
        root = Vector((d.x * 0.62, d.y * 0.62 - 0.03, 0.42))
        c.add(sweep([root, root + d * 0.30 + Z * 0.02, root + d * long * 0.85 - Z * 0.24, root + d * long * 1.25 - Z * 0.30], [0.12, 0.10, 0.07, 0.03], ring=8, samples=4, name='arm'), 'arm' if k % 2 else 'body', 'near:Body', anchor=root)
        put(c.add(orb(0.055, 'bead', seg=8, rings=6), 'glow', 'near:Body', anchor=root), root + d * long * 1.28 - Z * 0.29, Z)


def blinkjel(c):
    colors(c, body='#f3d8ea', bell='#8a7be0', under='#c9a6e6', arm='#b79be8', spot='#8ff3ea', glow='#8ff3ea', cheek='#f79ac0', mouth='#4d3a80')
    cap_jelly(c, 9, 6, 0.56)
    eyes(c, *CAP_EYES, iris='#5a4fc0', big=0.78)
    mouth(c, (0, -0.86, 0.94), 0.12, 'mouth', 'rigid:Head')
    for s in (1, -1): put(c.add(orb(0.10, 'cheek', seg=10, rings=6, scale=(1.2, 0.8, 0.3)), 'cheek', 'rigid:Head'), c.surface((0, 0, 0.92), (0.60 * s, -0.66, 0))[0], (0.60 * s, -0.66, 0))


def lampelle(c):
    colors(c, body='#fbe0c8', bell='#5a52b8', under='#f6b45e', arm='#8d80d8', spot='#ffd36a', glow='#ffd36a', cheek='#f79a86', mouth='#3a2f6e', brass='#c98f45')
    cap_jelly(c, 11, 8, 0.80)
    eyes(c, *CAP_EYES, iris='#d98a2a', big=0.76)
    mouth(c, (0, -0.86, 0.94), 0.12, 'mouth', 'rigid:Head')
    # the harbour lantern: a lamp grows on top of the bell, and it has a ring to hang by
    at = Vector((0, -0.215, 2.90))
    put(c.add(torus(0.26, 0.05, 'collar', seg=18, ring=7), 'brass', 'rigid:Head3'), at, Z)
    put(c.add(orb(0.23, 'lamp', seg=14, rings=9, scale=(1, 1, 1.15)), 'glow', 'rigid:Head3'), at + Z * 0.22, Z)
    for k in range(4):
        a = k * math.pi / 2 + 0.785; d = Vector((math.cos(a), math.sin(a), 0))
        c.add(sweep([at + d * 0.24, at + d * 0.29 + Z * 0.24, at + d * 0.08 + Z * 0.52], [0.028, 0.028, 0.028], ring=6, name='rib'), 'brass', 'rigid:Head3')
    put(c.add(torus(0.10, 0.028, 'ring', seg=14, ring=6), 'brass', 'rigid:Head3'), at + Z * 0.62, X)
    for s in (1, -1):   # two long arms that reach further than the rest
        c.add(sweep([(0.62 * s, -0.20, 0.55), (1.05 * s, -0.42, 0.62), (1.38 * s, -0.62, 0.42), (1.56 * s, -0.86, 0.60)], [0.10, 0.085, 0.07, 0.05], ring=8, samples=5, name='long_arm'), 'arm', 'near:Body,Head', anchor=(0.62 * s, -0.20, 0.55))
        put(c.add(orb(0.10, 'long_bead', seg=10, rings=7), 'glow', 'near:Body,Head', anchor=(0.62 * s, -0.20, 0.55)), (1.57 * s, -0.88, 0.64), Z)


def queen_body(c, r=0.98, high=0.80, arms=10, long=1.45, frill=20, tiers=1):
    """The ghost under a great bell: no horns, no teeth, long arms that trail."""
    c.recolor('body', cells=[(2, 25)])
    hide(c, c.island(lambda lo, hi, ce, ids: len(ids) == 44), (0, 0, 1.9))
    for i in range(len(c.v)):
        p = c.v[i]
        if p.z > 2.45: c.v[i] = Vector((p.x * 0.72, p.y * 0.8, 2.45 + (p.z - 2.45) * 0.22))
    c.refresh()
    # the mouth of the ghost closes under a veil
    c.add(put(orb(0.46, 'veil', seg=18, rings=10, scale=(1.08, 0.98, 0.78)), (0, -0.20, 1.62), Z), 'body', 'near:Neck,Head', anchor=(0, -0.2, 1.7))
    ce = Vector((0, 0.02, 2.36))
    bell = c.add(shell(1.0, 0.0, 0.05, 'bell', seg=30, rings=14, scale=(r, r * 0.96, high), subsurf=0), 'bell', HEAD)
    put(bell, ce, (0, 0.10, 1))
    put(c.add(orb(1.0, 'under', seg=26, rings=8, scale=(r * 0.95, r * 0.91, 0.10)), 'under', HEAD), ce + Z * 0.015, (0, 0.10, 1))
    for k in range(frill):
        a = k / frill * math.tau; p = ce + Vector((math.cos(a) * r * 1.0, math.sin(a) * r * 0.96, -0.10 * math.sin(a) * r))
        put(c.add(orb(0.125 if k % 2 else 0.085, 'frill', seg=7, rings=5), 'bell' if k % 2 else 'glow', HEAD), p, Z)
    for tier in range(tiers):
        for k in range(arms):
            a = (k + 0.5 * tier) / arms * math.tau; d = Vector((math.cos(a), math.sin(a) * 0.9, 0))
            root = Vector((d.x * (0.46 - 0.1 * tier), 0.18 + d.y * 0.38, 1.40 - 0.22 * tier))
            tentacle(c, root, d, long * (0.80 + 0.20 * ((k * 0.618) % 1)) * (1 - 0.2 * tier), 0.085, ('arm', 'body', 'arm2')[k % 3] if 'arm2' in c.colors else ('arm', 'body')[k % 2], 'near:Torso,Body1,Body2', (d.x * 0.3, 0.25 + d.y * 0.2, 1.35), wave=0.13, drop=0.82, bead='glow', phase=k)
    for s, side in ((1, 'L'), (-1, 'R')):   # hands turn into ribbons
        hide(c, c.pick(fn=lambda p, i: p.x * s > 1.78), (1.62 * s, 0.09, 1.63))
        B = 'near:LowerArm.' + side; an = (1.5 * s, 0.09, 1.63)
        for k in range(3):
            y = -0.10 + 0.10 * k
            c.add(sweep([(1.55 * s, 0.09, 1.63), (1.95 * s, 0.05 + y, 1.62 + 0.10 * (1 - k)), (2.35 * s, 0.0 + y * 1.8, 1.52 + 0.20 * (1 - k)), (2.72 * s, 0.05 + y * 2.4, 1.66 + 0.26 * (1 - k))], [0.12, 0.085, 0.06, 0.02], ring=8, samples=5, name='ribbon'), 'arm' if k % 2 else 'body', B, anchor=an)
            put(c.add(orb(0.055, 'bead', seg=8, rings=6), 'glow', B, anchor=an), (2.73 * s, 0.05 + y * 2.4, 1.66 + 0.26 * (1 - k)), Z)
        put(c.add(torus(0.15, 0.045, 'bracelet', seg=14, ring=6), 'glow', B, anchor=an), (1.52 * s, 0.09, 1.63), X)
    return ce


def medusine(c):
    colors(c, body='#f9dcea', bell='#4b3fb0', under='#b18cf0', arm='#8f74e0', arm2='#5fd8e0', spot='#a0fff0', glow='#a0fff0', mouth='#3a2f6e', cheek='#f79ac0')
    ce = queen_body(c, 0.94, 0.78, 10, 1.35)
    eyes(c, *GHOST_EYES, iris='#4d6fe0', big=0.72)
    bell_marks(c, ce, 0.94, 0.78, 7, 0.85, 0.11, 'spot', HEAD)
    bell_marks(c, ce, 0.94, 0.78, 1, 0.0, 0.16, 'spot', HEAD)
    mouth(c, (0, -0.635, 1.60), 0.11, 'mouth', 'near:Neck,Head')


def stormedusa(c):
    colors(c, body='#e6d2f2', bell='#35309a', under='#6f5ad8', arm='#5a48c0', arm2='#f4c93e', spot='#ffe27a', glow='#ffe27a', mouth='#241c56', gold='#f4c93e')
    ce = queen_body(c, 1.06, 0.84, 11, 1.55, 22, tiers=2)
    eyes(c, *GHOST_EYES, iris='#f0b028', big=0.68)
    mouth(c, (0, -0.635, 1.60), 0.11, 'mouth', 'near:Neck,Head', curve=0.2)
    # lightning crawls over the bell
    for k in range(6):
        a = k / 6 * math.tau + 0.52; pts = []
        for q in range(6):
            e = 0.25 + q * 0.22; aa = a + (0.13 if q % 2 else -0.13)
            pts.append(ce + Vector((math.cos(aa) * math.sin(e) * 1.09, math.sin(aa) * math.sin(e) * 1.05, math.cos(e) * 0.87)))
        for q in range(5): c.add(sweep([pts[q], pts[q + 1]], [0.045 - 0.005 * q, 0.040 - 0.005 * q], ring=5, samples=1, name='bolt'), 'gold', HEAD)
    put(c.add(crown(0.30, 0.42, points=7, thickness=0.12, name='crown'), 'gold', HEAD), ce + Z * 0.76, Z)
    put(c.add(orb(0.15, 'crown_light', seg=12, rings=8), 'spot', HEAD), ce + Z * 0.92, Z)


def auroreign(c):
    colors(c, body='#e8f4f6', bell='#2a2f78', under='#39c6b8', arm='#46d8b8', arm2='#ff9fd0', spot='#9ffce0', glow='#9ffce0', mouth='#1c2354', gold='#ffb35c', veil='#6f8cf0', veil2='#ff9fd0')
    ce = queen_body(c, 1.14, 0.90, 12, 1.70, 24, tiers=2)
    eyes(c, *GHOST_EYES, iris='#2fc8b8', big=0.68)
    mouth(c, (0, -0.635, 1.60), 0.11, 'mouth', 'near:Neck,Head', curve=0.3)
    bell_marks(c, ce, 1.14, 0.90, 9, 1.02, 0.085, 'spot', HEAD)
    bell_marks(c, ce, 1.14, 0.90, 7, 0.62, 0.11, 'gold', HEAD, start=0.3)
    # curtains of northern light hang from the bell at the back and the sides
    for k in range(9):
        a = lerp(-0.35, math.pi + 0.35, k / 8); d = Vector((math.cos(a), math.sin(a), 0))
        top = ce + Vector((d.x * 1.02, d.y * 0.98, -0.05)); L = 1.05 + 0.35 * math.sin(k * 1.9)
        c.add(sweep([top, top + d * 0.14 - Z * L * 0.35, top + d * 0.05 - Z * L * 0.7, top + d * 0.20 - Z * L], leaf(0.24, 0.40), flat=0.14, up=d, ring=9, samples=5, name='curtain'), ('arm', 'veil', 'veil2')[k % 3], HEAD)
    # a coronet of tall rays
    for k in range(9):
        a = k / 9 * math.tau + 0.1; d = Vector((math.cos(a), math.sin(a), 0)); h = 0.62 if k % 2 == 0 else 0.40
        base = ce + Vector((d.x * 0.42, d.y * 0.42, 0.80))
        c.add(sweep([base, base + d * 0.12 + Z * h * 0.5, base + d * 0.16 + Z * h], horn(0.075), ring=7, name='ray'), 'gold' if k % 2 == 0 else 'spot', HEAD)
    put(c.add(orb(0.22, 'heart', seg=14, rings=9), 'spot', HEAD), ce + Z * 0.95, Z)


F, H, B, U, G = 'mon-big-frog', 'mon-blob-chicken', 'mon-big-birb', 'mon-blob-mushnub', 'mon-flying-ghost'
DESIGNS = {
    'atollet': (H, 'blob', atollet), 'shoalback': (F, 'big', shoalback), 'reefgard': (F, 'big', reefgard), 'atollarch': (F, 'big', atollarch), 'archipelord': (F, 'big', archipelord),
    'pincrit': (H, 'blob', pincrit), 'quartzclaw': (F, 'big', quartzclaw), 'geodermit': (F, 'big', geodermit), 'amethyrant': (F, 'big', amethyrant), 'crystalossus': (F, 'big', crystalossus),
    'pipuff': (H, 'blob', pipuff), 'driftbill': (B, 'big', driftbill), 'spraybeak': (B, 'big', spraybeak), 'tradewarden': (B, 'big', tradewarden), 'typhoonarch': (B, 'big', typhoonarch),
    'blinkjel': (U, 'blob', blinkjel), 'lampelle': (U, 'blob', lampelle), 'medusine': (G, 'flying', medusine), 'stormedusa': (G, 'flying', stormedusa), 'auroreign': (G, 'flying', auroreign),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
