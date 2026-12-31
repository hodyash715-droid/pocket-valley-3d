"""The dodos of Stillhere (data/folk.ts): the village in the valley of the dinosaurs, built like the creatures, in clothes. Same usage as owls.py."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import park
from castles import *
from moles import front, belt, drape, strap, braces, trousers, shirt, sleeves, hat, staff, specs
from goats import collar, skirt
from park import ell, trunk, disc, button, cape, bow_tie, curl, thread
from library import lf, REDS, SQ, clasp
from owls import book, UPR
from jungle import big_leaf, fern

BIRD = dict(fur='#8d8f98', wing='#6f727e', face='#e9d9c0', rim='#b9a88c', light='#b9bcc4', plume='#f3ecdc', dark='#2a2426', beak='#d9c49a', beak2='#4a4148', beak3='#c98a5a', leg='#dca548', claw='#5a4a40', cheek='#e89a80', gold='#e8b33a', bone='#efe3c4', bone2='#cdb98f')


def dodo(c, iris='#c8862a', big=1.0, head=1.0, eye=0.150, bill=1.0, brow=None, lid=None, tail=1.0, slim=1.0, old=False, lash=False, tuft=True, feet=True, wingtip='wing', chest=True):
    """The dodo itself: as round as a pudding, a bare face, an enormous hooked bill, wings that are only good for waving, and a bunch of curls behind."""
    c.trunk_cells = None; frog_base(c, 'fur', None, wide=slim); c.belly = (0.62 * big * slim, 0.45 * big, 0.62); c.scale((1.24 * big, 1.24 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='wing', r=0.190, paw=0.18, foot='leg'); c.recolor('leg', fn=lambda p, i: p.z < 0.30)
    b = head; ce = Vector((0, 0.06, 2.50)); rad = (0.50 * b, 0.50 * b, 0.47 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=26, rings=16); f = ell(ce, rad)
    c.add(sweep([(0, 0.10, 1.86), (0, 0.10, 2.08), (0, 0.07, 2.32)], [0.44, 0.38, 0.40], ring=18, samples=4, name='neck'), 'fur', NECK, anchor=NK)
    # the bare face, where the feathers stop in a ring
    ball_at(c, ce + Vector((0, -0.125 * b, 0.02 * b)), 1.0, 'face', HEAD, (0.440 * b, 0.415 * b, 0.375 * b), 'face', seg=24, rings=15)
    for k in range(17): a = (k / 17) * TAU; d = Vector((math.sin(a) * 0.46 * b, 0, math.cos(a) * 0.405 * b)); o = ce + Vector((0, -0.215 * b, 0.02 * b)) + d; dd = d.normalized(); c.add(sweep([o - dd * 0.05, o + dd * 0.045 + Y * 0.05, o + dd * 0.055 + Y * 0.16], [0.045, 0.070, 0.012], flat=0.55, up=dd, ring=8, samples=3, name='ruff'), 'light' if k % 2 else 'fur', HEAD, anchor=HA)
    # the bill: straight at first, and at the end it thinks of something else
    y = lambda t: (-0.40 - 0.86 * t * bill) * b; B0 = 'beak'
    c.add(sweep([(0, -0.26 * b, 2.475), (0, y(0.10), 2.480), (0, y(0.45), 2.455), (0, y(0.72), 2.425), (0, y(0.92), 2.330), (0, y(0.99), 2.190), (0, y(0.93), 2.075)], [0.215 * b, 0.190 * b, 0.140 * b, 0.152 * b, 0.118 * b, 0.060 * b, 0.006], flat=1.0, up=X, ring=18, samples=6, name='bill'), 'beak', HEAD)
    c.add(sweep([(0, y(0.66), 2.445), (0, y(0.76), 2.418), (0, y(0.935), 2.325), (0, y(1.005), 2.185), (0, y(0.935), 2.060)], [0.140 * b, 0.166 * b, 0.128 * b, 0.068 * b, 0.008], ring=18, samples=6, name='hook'), 'beak2', HEAD)
    c.add(sweep([(0, -0.26 * b, 2.330), (0, y(0.25), 2.315), (0, y(0.60), 2.290), (0, y(0.84), 2.235)], [0.150 * b, 0.125 * b, 0.092 * b, 0.030], flat=0.72, up=Z, ring=14, samples=5, name='under'), 'beak3', HEAD)
    for s in (1, -1):
        ball_at(c, (0.105 * s * b, y(0.50), 2.485), 0.026, 'dark', HEAD, (0.6, 1.8, 0.7), 'nostril', seg=8, rings=5)
        c.add(sweep([(0.150 * s * b, y(0.02), 2.375), (0.118 * s * b, y(0.35), 2.355), (0.100 * s * b, y(0.62), 2.345)], [0.010, 0.013, 0.006], ring=5, samples=3, name='mouth'), 'dark', HEAD); ball_at(c, (0.165 * s * b, y(0.015), 2.385), 0.030, 'cheek', HEAD, name='corner', seg=8, rings=5)
        p, n = Vector((0.345 * s * b, -0.300 * b, 2.375)), Vector((0.72 * s, -0.66, -0.10)); ball_at(c, p, 0.088, 'cheek', HEAD, (1.15, 0.85, 0.34), 'cheek', d=n)
        if brow: c.add(sweep([(0.13 * s * b, -0.50 * b, 2.80), (0.27 * s * b, -0.46 * b, 2.875 if not old else 2.90), (0.43 * s * b, -0.28 * b, 2.82)], [0.030, 0.062 if old else 0.044, 0.010], flat=0.65, up=FRONT, ring=8, samples=4, name='brow'), brow, HEAD)
        if lash: [c.add(sweep([Vector((0.265 * s * b, -0.40 * b, 2.645)) + Vector((math.sin(a) * s, 0.02, math.cos(a))) * eye * 0.92, Vector((0.265 * s * b, -0.46 * b, 2.645)) + Vector((math.sin(a) * s, 0.02, math.cos(a))) * eye * 1.45], [0.016, 0.004], ring=5, samples=1, name='lash'), 'dark', HEAD) for a in (0.45, 0.80, 1.15)]
    new_eyes(c, (0.262 * b, -0.385 * b, 2.655), eye, 0.42, iris, big=0.86, lid=lid)
    if tuft:
        for k in range(4): a = (k - 1.5) * 0.5; curl(c, [(0.05 * (k - 1.5), 0.0, 2.93), (0.10 * (k - 1.5), 0.02, 3.09), (0.20 * (k - 1.5), 0.14, 3.17 - 0.02 * abs(k - 1.5)), (0.24 * (k - 1.5), 0.24, 3.08)], 0.062, 'light' if k % 2 else 'fur', HEAD, HA, up=(0, -1, 0.3), n=4)
    if chest:
        for j in range(4):
            for k in range(7): a = (k - 3 + 0.5 * (j % 2)) * 0.30; p, n = torso(c, a, 1.80 - 0.19 * j, 0.012); ball_at(c, p, 0.090, 'light', TORSO, (1.0, 1.25, 0.28), 'scale', anchor=CHEST, seg=9, rings=5, d=n)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); W = arm_weights(s, side)
        for k in range(6): x = 0.66 + 0.15 * k; o = Vector((x * s, 0.24, 1.80)); L = 0.20 + 0.025 * k; c.add(sweep([o, o + Vector((0.05 * s, L * 0.6, -0.04)), o + Vector((0.12 * s, L, -0.09))], [0.055, 0.080, 0.020], flat=0.28, up=Z, ring=8, samples=4, name='feather'), 'light' if k % 2 else 'wing', W if k < 3 else B, anchor=an if k >= 3 else None)
        for k in range(3): a = (k - 1.0) * 0.50; d = Vector((math.cos(a) * s, -0.05 + 0.10 * k, math.sin(a))).normalized(); p = Vector((1.58 * s, 0.13, 1.83)) + d * 0.08; c.add(sweep([p, p + d * 0.20, p + d * 0.34], [0.088, 0.098, 0.028], flat=0.50, up=FRONT, ring=9, samples=4, name='finger'), ('plume' if wingtip == 'wing' else wingtip) if k == 1 else wingtip, B, anchor=an)
        ball_at(c, (0.35 * s, 0.05, 0.50), 0.225, 'fur', 'near:LowerLeg.%s,UpperLeg.%s' % (side, side), (1, 1, 0.95), 'thigh', seg=14, rings=9)
        if feet:
            for k in range(3): a = (k - 1) * 0.55; d = Vector((math.sin(a) + 0.08 * s, -math.cos(a), 0)).normalized(); p = Vector((0.35 * s, -0.02, 0.10)); c.add(sweep([p, p + d * 0.24, p + d * 0.42 - Z * 0.02], [0.105, 0.088, 0.070], ring=10, samples=3, name='toe'), 'leg', 'near:Foot.' + side); c.add(sweep([p + d * 0.42 - Z * 0.02, p + d * 0.51 - Z * 0.03, p + d * 0.57 - Z * 0.075], horn(0.055), ring=7, samples=3, name='claw'), 'claw', 'near:Foot.' + side)
    if tail:   # the curls
        for k in range(9):
            a = (k - 4) * 0.30; row = k % 2; o = Vector((0.045 * (k - 4), 0.50 * big, 1.10 + 0.05 * row)); L = tail * (0.62 if row else 0.46) * (1 - 0.05 * abs(k - 4)); up = Vector((math.sin(a) * 0.75, 0.42 + 0.25 * (1 - row), 1.0)).normalized(); bk = Vector((math.sin(a) * 0.9, 0.9, 0)).normalized(); tp = o + up * L
            curl(c, [o, o + up * L * 0.5 + bk * 0.05, tp + bk * 0.04, tp + bk * 0.17 + Z * 0.02, tp + bk * 0.21 - Z * 0.12, tp + bk * 0.12 - Z * 0.17], 0.150, 'plume' if row else 'light', HIPS, HIP, flat=0.62, up=bk, n=5)
    return f


def snail(c, at, n, R, color, line, bind, anchor=None, up=Z):
    """A small old shell, wound up."""
    at = Vector(at); N, u, v = frame(Vector(n), up=up); P, W = [], []
    for k in range(34): t = k / 33; a = t * TAU * 2.4; q = R * math.exp(-t * 1.9); P.append(at + (u * math.cos(a) + v * math.sin(a)) * q * 0.70); W.append(q * 0.36 + 0.004)
    c.add(sweep(P, W, ring=9, samples=1, name='snail'), color, bind, anchor=anchor)
    for k in range(9): t = 0.02 + k * 0.052; a = t * TAU * 2.4; q = R * math.exp(-t * 1.9); o = at + (u * math.cos(a) + v * math.sin(a)) * q * 0.70; d = (u * math.cos(a) + v * math.sin(a)); w = q * 0.37; c.add(sweep([o - d * w * 0.8 + N * w * 0.55, o + N * w * 1.02, o + d * w * 0.8 + N * w * 0.55], q * 0.035 + 0.003, ring=5, samples=3, name='rib'), line, bind, anchor=anchor)


def bone_at(c, a, b_, r, bind, anchor=None, color='bone'):
    a, b_ = Vector(a), Vector(b_); d = (b_ - a).normalized(); N, u, v = frame(d); c.add(sweep([a, a.lerp(b_, 0.5), b_], [r, r * 0.72, r], ring=9, samples=3, name='bone'), color, bind, anchor=anchor)
    for p, g in ((a, -1), (b_, 1)):
        for s in (1, -1): ball_at(c, p + d * g * r * 0.3 + u * s * r * 0.75, r * 1.12, color, bind, name='knuckle', anchor=anchor, seg=10, rings=6)


def knit_band(c, z, r, cols, n=30, lift=0.06, bind='near:Torso,Hips,Abdomen'):
    """One row of stitches round the trunk."""
    for k in range(n):
        a = k / n * TAU; p, m = torso(c, a, z, lift); e = Vector((math.cos(a), math.sin(a), 0)); c.add(sweep([p - e * r * 0.9 - Z * r * 0.75, p + m * r * 0.3, p + e * r * 0.3 + Z * r * 0.85], [r * 0.45, r * 0.72, r * 0.35], flat=0.8, up=m, ring=7, samples=2, name='stitch'), cols[k % len(cols)], bind, anchor=AN)


def yarn_ball(c, at, R, color, line, bind, anchor=None):
    at = Vector(at); ball_at(c, at, R, color, bind, name='yarn', anchor=anchor, seg=16, rings=10)
    for k in range(7): d = Vector((math.sin(k * 2.4), math.cos(k * 1.7), math.sin(k * 1.1 + 1))).normalized(); N, u, v = frame(d); c.add(sweep([at + (u * math.cos(a) + v * math.sin(a)) * R * 0.99 + d * R * 0.16 * math.sin(a * 2) for a in [i / 14 * TAU for i in range(15)]], R * 0.075, ring=5, samples=1, name='wool'), line if k % 2 else color, bind, anchor=anchor)


def digger(c):
    colors(c, **BIRD, vest='#b48a4c', vest2='#9a7440', shirt='#ece0c4', shorts='#7a6a4a', straw='#d9b877', band='#8a4a2c', scarf='#c24a34', wood='#8a5a34', iron='#6a727c', shell='#a86c3c', shell2='#7c4a26', brush='#d8a860', strap='#6e4528')
    dodo(c, '#b87a2a'); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'shorts', 1.18); sleeves(c, 'shirt', x1=0.92, cuff='vest', puff=1.12); [drape(c, 0.16 * s, math.pi * s, 1.90, 0.98, 'vest', 'vest2', n=8, lift=0.055, flare=0.05) for s in (1, -1)]; collar(c, 'scarf', 0.115, 1.98)
    for k in range(3): p, n = torso(c, 0.05 * (k - 1), 1.86 - 0.02 * k, 0.12); c.add(sweep([p, p + Vector((0.11 * (k - 1), -0.06, -0.20 - 0.03 * k))], [0.075, 0.028], flat=0.4, up=FRONT, ring=8, samples=2, name='knot'), 'scarf', NECK, anchor=NK)
    # pockets, each with something from the ground in it
    for s in (1, -1): p, n = torso(c, 0.56 * s, 1.28, 0.12); N, u, v = frame(n); c.add(lay(outline([(-0.16, -0.14), (0.16, -0.14), (0.16, 0.11), (-0.16, 0.11)], 0.05, 'pocket', bevel=0.012), p, u, v, n), 'vest2', TORSO, anchor=CHEST)
    p, n = torso(c, -0.56, 1.45, 0.13); snail(c, p, n, 0.17, 'shell', 'shell2', TORSO, CHEST); p, n = torso(c, 0.56, 1.40, 0.13); bone_at(c, p, p + Vector((0.05, -0.02, 0.24)), 0.036, TORSO, CHEST)
    hat(c, (0, 0.06, 2.86), [(0.46, -0.02), (0.82, -0.10), (0.83, -0.06), (0.47, 0.03), (0.42, 0.24), (0.27, 0.35), (0.02, 0.37)], 'straw', up=(0.05, 0.05, 1), band='band', bz=0.09, br=0.458, w=0.050); c.add(sweep([(0.42, -0.24, 2.92), (0.50, -0.16, 3.10)], 0.022, ring=6, samples=1, name='handle'), 'wood', HEAD, anchor=HA); [c.add(sweep([(0.50 + 0.02 * (k - 1), -0.16, 3.10), (0.545 + 0.035 * (k - 1), -0.125, 3.24)], [0.028, 0.022], ring=6, samples=1, name='bristle'), 'brush', HEAD, anchor=HA) for k in range(3)]
    B, an = staff(c, -1, 'R', 0.20, 2.25, 0.038, 'wood', y=-0.18); o = Vector((-0.22, -0.18, 1.83)); c.add(lay(outline([(-0.17, 0.02), (0.17, 0.02), (0.165, -0.26), (0.0, -0.42), (-0.165, -0.26)], 0.03, 'blade', bevel=0.008), o, Y, -X, Z), 'iron', B, anchor=an)


def healer(c):
    colors(c, **{**BIRD, 'fur': '#c9c0b4', 'wing': '#aaa094', 'light': '#e6dfd2'}, dress='#8fb89a', dress2='#a4c8aa', apron='#fdfaf2', apron2='#ece3d2', cross='#d23c48', bowl='#c86a4a', oats='#f0e0b8', pillow='#dfe8f4', pillow2='#9ab4d8', spoon='#a8743c')
    dodo(c, '#5a8a4a', lash=True, chest=False, tuft=False); shirt(c, 'dress', 0.55, 2.0); sleeves(c, 'dress', x1=0.92, cuff='apron', puff=1.18); skirt(c, 'dress', 'dress2', flare=0.26, n=20); drape(c, -0.85, 0.85, 1.24, 0.60, 'apron', 'apron2', n=8, lift=0.085, flare=0.27, bind=HIPS, anchor=(0, 0.1, 1.0)); drape(c, -0.55, 0.55, 1.80, 1.22, 'apron', n=5, lift=0.050, flare=0.02); belt(c, 1.24, 0.055, 'apron2', lift=0.065); collar(c, 'apron', 0.115, 1.98)
    p, n = torso(c, 0, 1.52, 0.120); N, u, v = frame(n); [c.add(sweep([p - d * 0.14, p + d * 0.14], 0.048, flat=0.5, up=n, ring=8, samples=1, name='cross'), 'cross', TORSO, anchor=CHEST) for d in (u, v)]
    hat(c, (0, 0.05, 2.90), [(0.36, -0.05), (0.40, 0.0), (0.44, 0.17), (0.02, 0.22)], 'apron', up=(0, 0.04, 1), band='apron2', bz=0.02, br=0.405, w=0.036); [c.add(sweep([Vector((0, -0.375, 3.00)) - d * 0.075, Vector((0, -0.375, 3.00)) + d * 0.075], 0.026, flat=0.6, up=FRONT, ring=7, samples=1, name='cross'), 'cross', HEAD, anchor=HA) for d in (X, Z)]
    # medicine: a bowl of porridge. And for everything else, the pillow
    B, an = arm(-1, 'R'); o = Vector((-1.72, -0.20, 1.83)) + UPR * 0.10; turned(c, o, UPR, [(0.10, 0), (0.20, 0.05), (0.27, 0.18), (0.285, 0.27), (0.255, 0.27), (0.23, 0.20), (0.01, 0.20)], 'bowl', B, an, seg=22, name='bowl', sharp=60); ball_at(c, o + UPR * 0.225, 0.245, 'oats', B, (1, 1, 0.22), 'porridge', anchor=an, seg=16, rings=6, d=UPR); c.add(sweep([o + UPR * 0.20, o + UPR * 0.42 + Y * 0.14, o + UPR * 0.62 + Y * 0.24], [0.050, 0.022, 0.028], ring=7, samples=3, name='spoon'), 'spoon', B, anchor=an)
    B, an = arm(1, 'L'); o = Vector((1.42, -0.34, 1.76)); ball_at(c, o, 1.0, 'pillow', B, (0.36, 0.18, 0.26), 'pillow', anchor=an, seg=18, rings=10); [ball_at(c, o + Vector((0.31 * a, 0, 0.21 * d)), 0.080, 'pillow2', B, (1, 0.7, 1), 'corner', anchor=an, seg=9, rings=6) for a in (1, -1) for d in (1, -1)]; [c.add(sweep([o + Vector((0.09 * k - 0.045, -0.165, -0.17)), o + Vector((0.09 * k - 0.045, -0.188, 0.0)), o + Vector((0.09 * k - 0.045, -0.165, 0.17))], 0.016, ring=5, samples=3, name='stripe'), 'pillow2', B, anchor=an) for k in range(-1, 3)]


def trader(c):
    colors(c, **{**BIRD, 'fur': '#7d7468', 'wing': '#5f574d', 'light': '#aaa090'}, vest='#7a4a30', vest2='#643a24', shirt='#e9dfc8', trousers='#4f5a44', cap='#4c5c3a', cap2='#3d4a2e', tray='#a8743c', tray2='#8a5a2c', tag='#f2dca0', cord='#8a5a34', stone='#8f8f92', stone2='#a86c4c', stone3='#5e6c78', shell='#b98a54', shell2='#8a5c30', lead='#2a2a30')
    dodo(c, '#9a7a34', big=1.05, brow='wing', chest=False, tuft=False); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'trousers', 1.16); sleeves(c, 'shirt', x1=0.96, cuff='vest', puff=1.16); [drape(c, 0.15 * s, math.pi * s, 1.88, 1.02, 'vest', 'vest2', n=8, lift=0.055, flare=0.02) for s in (1, -1)]; collar(c, 'cap', 0.10, 1.98)
    c.add(sweep([(0.02, 0.06, 2.84), (0.03, 0.06, 2.94), (0.06, 0.08, 3.05), (0.08, 0.08, 3.10)], [0.45, 0.60, 0.42, 0.02], ring=22, samples=4, name='cap'), 'cap', HEAD, anchor=HA); c.add(sweep([(0, -0.30, 2.90), (0, -0.54, 2.90), (0, -0.66, 2.86)], [0.32, 0.29, 0.10], flat=0.16, up=UP, ring=12, samples=4, name='peak'), 'cap2', HEAD, anchor=HA); ball_at(c, (0.08, 0.08, 3.12), 0.055, 'cap2', HEAD, name='knob', anchor=HA, seg=9, rings=6)
    # the shop, in case nobody comes to the shop
    o = Vector((0, -0.98, 1.20)); put(c.add(block(0.47, 0.27, 0.028, 'tray', cut=0.01), 'tray', TORSO, anchor=CHEST), o, Z)
    tray(c, o)
    for s in (1, -1): c.add(sweep([o + Vector((0.45 * s, 0.10, 0.05)), Vector((0.50 * s, -0.60, 1.66)), Vector((0.40 * s, -0.20, 1.99)), Vector((0.26 * s, 0.30, 2.03))], 0.034, flat=0.5, up=X, ring=7, samples=6, name='strap'), 'cord', TORSO, anchor=CHEST)
    for x, y, r, col in ((-0.30, 0.04, 0.125, 'stone'), (0.0, 0.10, 0.150, 'stone2'), (0.30, 0.0, 0.115, 'stone3'), (-0.10, -0.14, 0.085, 'stone3'), (0.16, -0.15, 0.080, 'stone')): ball_at(c, o + Vector((x, y, 0.05 + r * 0.62)), r, col, TORSO, (1.1, 0.92, 0.80), 'stone', anchor=CHEST, seg=9, rings=6)
    snail(c, o + Vector((-0.32, -0.16, 0.14)), (0.1, -0.7, 0.7), 0.105, 'shell', 'shell2', TORSO, CHEST)
    for k, x in enumerate((-0.28, 0.02, 0.32)): q = o + Vector((x, -0.285, 0.0)); c.add(lay(outline([(-0.075, -0.17), (0.075, -0.17), (0.075, 0.01), (0.0, 0.06), (-0.075, 0.01)], 0.014, 'tag'), q, X, Z, FRONT), 'tag', TORSO, anchor=CHEST); [c.add(sweep([q + Vector((-0.045, -0.012, -0.05 - 0.05 * g)), q + Vector((0.045 - 0.02 * g, -0.012, -0.05 - 0.05 * g))], 0.007, ring=4, samples=1, name='line'), 'lead', TORSO, anchor=CHEST) for g in range(2)]


def tray(c, o):
    for (x, y, w, d) in ((0, -0.27, 0.98, 0.04), (0, 0.27, 0.98, 0.04), (-0.47, 0, 0.04, 0.54), (0.47, 0, 0.04, 0.54)): put(c.add(block(w / 2, d / 2, 0.075, 'rim', cut=0.008), 'tray2', TORSO, anchor=CHEST), o + Vector((x, y, 0.04)), Z)


def elder(c):
    colors(c, **{**BIRD, 'fur': '#c4c6cc', 'wing': '#a3a6b0', 'light': '#e6e8ec', 'beak': '#d3c2a4'}, shawl='#7a5a8c', shawl2='#644873', dress='#5a5f74', dress2='#4a4f62', lace='#f6efe0', bonnet='#efe6d2', bonnet2='#d9cbb0', ribbon='#7a5a8c', steel='#c9a65a', wood='#7a5230', brooch='#e09a3a')
    dodo(c, '#8a9aa8', brow='plume', old=True, lid='fur', chest=False, tuft=False, tail=0.9); shirt(c, 'dress', 0.55, 2.0); sleeves(c, 'dress', x1=1.12, cuff='lace', puff=1.18); skirt(c, 'dress', 'dress2', flare=0.24, n=20); drape(c, -1.9, 1.9, 2.00, 1.40, 'shawl', 'shawl2', n=20, lift=0.10, flare=0.16, bind=NECK, anchor=NK); drape(c, 1.9, 4.38, 2.00, 1.16, 'shawl', 'shawl2', n=14, lift=0.10, flare=0.12, bind=BACKB)
    for k in range(15): a = -1.8 + k * 0.257; p, n = torso(c, a, 1.38, 0.27); c.add(sweep([p, p - Z * 0.14], [0.018, 0.026], ring=5, samples=1, name='fringe'), 'steel', NECK, anchor=NK)
    # a bonnet with a frill, tied under the chin
    c.add(sweep([(0, -0.02, 2.62), (0, 0.14, 2.62), (0, 0.38, 2.58), (0, 0.58, 2.52)], [0.52, 0.565, 0.46, 0.08], ring=24, samples=5, name='bonnet', up=Z), 'bonnet', HEAD, anchor=HA)
    for k in range(21): a = lerp(-2.25, 2.25, k / 20); p = Vector((math.sin(a) * 0.52, -0.03, 2.58 + math.cos(a) * 0.51)); d = Vector((math.sin(a), 0, math.cos(a))); c.add(sweep([p + Y * 0.02, p + d * 0.08 - Y * 0.10, p + d * 0.10 - Y * 0.17], [0.030, 0.062, 0.030], flat=0.5, up=d, ring=7, samples=3, name='frill'), 'lace' if k % 2 else 'bonnet2', HEAD, anchor=HA)
    loop(c, [(math.cos(k / 26 * TAU) * 0.560, 0.10, 2.62 + math.sin(k / 26 * TAU) * 0.555) for k in range(26)], 0.030, 'ribbon', HEAD, HA, ring=6, name='band'); bow_tie(c, (0, -0.30, 2.06), (0, -1, 0.05), 0.24, 'ribbon', NECK, NK, knot='ribbon')
    for s in (1, -1): p = Vector((0.270 * s, -0.545, 2.640)); put(c.add(torus(0.165, 0.018, 'rim', seg=20, ring=6), 'steel', HEAD), p, (0.42 * s, -1, 0.0)); c.add(sweep([p + Vector((0.155 * s, 0.05, 0.02)), (0.50 * s, -0.10, 2.68)], 0.014, ring=5, samples=2, name='rim'), 'steel', HEAD)
    c.add(sweep([(-0.115, -0.600, 2.66), (0, -0.620, 2.70), (0.115, -0.600, 2.66)], 0.016, ring=6, samples=4, name='bridge'), 'steel', HEAD)
    B, an = staff(c, 1, 'L', 0.62, 2.40, 0.040, 'wood', y=-0.17); c.add(sweep([(0.62, -0.17, 1.83), (0.50, -0.18, 1.84), (0.45, -0.28, 1.85), (0.52, -0.38, 1.86)], [0.042, 0.046, 0.046, 0.036], ring=9, samples=5, name='crook'), 'wood', B, anchor=an)


def cook(c):
    colors(c, **{**BIRD, 'fur': '#a88c78', 'wing': '#8a705e', 'light': '#d0b8a2'}, coat='#fbf6ea', coat2='#e9dfca', trousers='#6a6f86', stripe='#8a90a8', apron='#d9b45a', apron2='#c49a44', scarf='#c24a34', hat='#fdfaf2', hat2='#e6dcc8', wood='#a8743c', oats='#efdcae', button='#c24a34')
    dodo(c, '#a8702a', big=1.10, chest=False, tuft=False); shirt(c, 'coat', 1.0, 2.0); trousers(c, 'trousers', 1.16); sleeves(c, 'coat', x1=0.98, cuff='coat2', puff=1.20); drape(c, -0.95, 0.95, 1.36, 0.56, 'apron', 'apron2', n=10, lift=0.075, flare=0.18, bind=BACKB, hang=0.03); belt(c, 1.36, 0.050, 'apron2', lift=0.07); collar(c, 'scarf', 0.12, 1.98); bow_tie(c, (0, -0.52, 1.90), (0, -1, -0.1), 0.20, 'scarf', NECK, NK, knot='scarf')
    for s in (1, -1):
        for k in range(2): p, n = torso(c, 0.20 * s, 1.74 - 0.20 * k, 0.03); ball_at(c, p, 0.040, 'button', TORSO, (1, 1, 0.5), 'button', anchor=CHEST, seg=9, rings=5, d=n)
    # a hat like the porridge when nobody looks: it has risen
    hat(c, (0, 0.06, 2.88), [(0.40, -0.06), (0.43, 0.0), (0.42, 0.20), (0.02, 0.22)], 'hat', up=(0.05, 0.04, 1), band='hat2', bz=0.0, br=0.435, w=0.040)
    for k in range(7): a = k / 7 * TAU; ball_at(c, (0.03 + math.sin(a) * 0.29, 0.08 - math.cos(a) * 0.29, 3.20 + 0.03 * (k % 2)), 0.215, 'hat' if k % 2 else 'hat2', HEAD, (1, 1, 0.95), 'puff', anchor=HA, seg=13, rings=9)
    ball_at(c, (0.06, 0.08, 3.34), 0.27, 'hat', HEAD, name='puff', anchor=HA, seg=15, rings=10)
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.22, 1.83)); d = UPR; c.add(sweep([o - d * 0.50, o + d * 0.62], [0.030, 0.038], ring=9, samples=1, name='handle'), 'wood', B, anchor=an); ball_at(c, o + d * 0.78, 1.0, 'wood', B, (0.17, 0.06, 0.24), 'spoon', anchor=an, seg=16, rings=9, d=d.lerp(Z, 0.0)); ball_at(c, o + d * 0.78 - Y * 0.035, 1.0, 'oats', B, (0.13, 0.05, 0.19), 'oats', anchor=an, seg=14, rings=8, d=d); c.add(sweep([o + d * 0.62 - Y * 0.06, o + d * 0.52 - Y * 0.07, o + d * 0.44 - Y * 0.06], [0.04, 0.026, 0.034], ring=7, samples=3, name='drip'), 'oats', B, anchor=an)
    [disc(c, lambda a, e: torso(c, a, 1.02 + e, 0.17), a0, e0, r, r * 0.8, 'oats', HIPS, (0, 0.1, 1.0), lift=0.012, n=12, m=2) for a0, e0, r in ((-0.35, 0.02, 0.09), (0.20, -0.12, 0.06), (0.42, 0.10, 0.05))]


def kid(c):
    colors(c, **{**BIRD, 'fur': '#b8b2a0', 'wing': '#9a9482', 'light': '#dcd6c4', 'face': '#f2e2c8'}, cap='#8a5a38', cap2='#6e4528', glass='#a8d4e4', brass='#d9a93e', shirt='#d9603a', shirt2='#fbf2da', shorts='#3f6a8c', paper='#fbf6ea', paper2='#e2d6bc', cord='#8a5a34', boot='#4a5a38', boot2='#33402a')
    dodo(c, '#d08a28', big=0.92, head=1.18, eye=0.170, bill=0.80, tail=0.7, chest=False, tuft=False); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'shorts', 1.14, leg=0.56); sleeves(c, 'shirt', x1=0.86, cuff='shirt2', puff=1.10); [belt(c, z, 0.050, 'shirt2', lift=0.018, bind=TORSO) for z in (1.32, 1.56, 1.78)]; collar(c, 'shirt2', 0.10, 1.96)
    # a flying cap with goggles
    b = 1.18; c.add(sweep([(0, 0.06, 2.72), (0, 0.07, 2.88), (0, 0.08, 3.02), (0, 0.08, 3.11)], [0.565, 0.53, 0.36, 0.03], ring=24, samples=5, name='cap'), 'cap', HEAD, anchor=HA)
    for s in (1, -1): c.add(sweep([(0.53 * s, 0.10, 2.80), (0.585 * s, 0.06, 2.56), (0.52 * s, 0.0, 2.28)], [0.17, 0.15, 0.05], flat=0.30, up=X, ring=11, samples=4, name='flap'), 'cap', HEAD, anchor=HA); p = Vector((0.20 * s, -0.500, 2.955)); d = Vector((0.20 * s, -1, 0.42)); put(c.add(torus(0.145, 0.034, 'goggle', seg=20, ring=8), 'brass', HEAD, anchor=HA), p, d); ball_at(c, p, 0.135, 'glass', HEAD, (1, 1, 0.28), 'glass', anchor=HA, seg=14, rings=7, d=d)
    loop(c, [(math.cos(k / 26 * TAU) * 0.560, 0.06 + math.sin(k / 26 * TAU) * 0.545, 2.88 - 0.06 * math.sin(k / 26 * TAU)) for k in range(26)], 0.042, 'cap2', HEAD, HA, ring=6, flat=1.4, name='band')
    # wings of folded paper, tied on, in case his own are too short
    for s in (1, -1):
        o = Vector((0.20 * s, 0.55, 1.62)); tip = Vector((1.30 * s, 0.86, 2.20))
        for k in range(5): t = k / 4; a, b2 = o + Vector((0.0, 0.0, -0.10 * k)), tip + Vector((-0.10 * k * s, 0.02 * (k % 2), -0.34 * k)); m = a.lerp(b2, 0.55) + Y * (0.05 if k % 2 else -0.02); c.add(sweep([a, m, b2], [0.06, 0.150, 0.075], flat=0.12, up=(0, 1, 0.1), ring=8, samples=3, name='paper'), 'paper' if k % 2 else 'paper2', BACKB, anchor=AN)
        c.add(sweep([o, o.lerp(tip, 0.5) + Z * 0.06, tip + Vector((0.04 * s, 0, 0.04))], 0.026, ring=6, samples=3, name='spar'), 'cord', BACKB, anchor=AN); strap(c, [(0.34 * s, 1.30), (0.50 * s, 1.62), (0.75 * s, 1.92), (1.7 * s, 1.96), (2.7 * s, 1.70)], 0.042, 'cord', lift=0.06)
    # one boot. The other one is in the tar
    F = 'near:Foot.R,LowerLeg.R'; c.add(sweep([(-0.35, 0.02, 0.60), (-0.35, 0.02, 0.34), (-0.35, 0.0, 0.12)], [0.24, 0.215, 0.22], ring=16, samples=3, name='boot'), 'boot', F); put(c.add(torus(0.235, 0.036, 'cuff', seg=18, ring=6), 'boot2', F), (-0.35, 0.02, 0.60), Z); ball_at(c, (-0.36, -0.22, 0.14), 1.0, 'boot', 'near:Foot.R', (0.25, 0.38, 0.17), 'boot', seg=16, rings=9); ball_at(c, (-0.36, -0.20, 0.035), 1.0, 'boot2', 'near:Foot.R', (0.265, 0.40, 0.045), 'sole', seg=16, rings=6)


def knitter(c):
    colors(c, **{**BIRD, 'fur': '#a99aa4', 'wing': '#8b7c88', 'light': '#d2c6ce'}, wool='#b8322e', wool2='#e6d2a4', wool3='#d9893a', wool4='#2f7a78', dress='#3f6a72', dress2='#35595f', wood='#b98a54', gold2='#d9a93e')
    dodo(c, '#7a6a9a', lash=True, chest=False, tuft=False); shirt(c, 'dress', 0.55, 2.0); skirt(c, 'dress', 'dress2', flare=0.26, n=20); sleeves(c, 'wool2', x1=1.10, cuff='wool', puff=1.22)
    for j, z in enumerate((1.80, 1.66, 1.52, 1.38, 1.24)): knit_band(c, z, 0.092, ('wool2', 'wool2') if j % 2 else ('wool', 'wool3'), n=26, lift=0.045)
    # a scarf that has not found its end yet: three times round, down the front and on to the ground
    for j in range(3): r = 0.50 + 0.03 * (j % 2); n = 20; [c.add(sweep([Vector((math.sin(a) * r, 0.08 - math.cos(a) * r * 0.98, 1.98 + 0.115 * j)) for a in (k / n * TAU, (k + 0.55) / n * TAU, (k + 1.1) / n * TAU)], [0.050, 0.082, 0.050], ring=8, samples=2, name='stitch'), ('wool', 'wool3', 'wool4')[(k // 4 + j) % 3], NECK, anchor=NK) for k in range(n)]
    P = [torso(c, 0.42, z, 0.16 + 0.10 * (1.85 - z))[0] for z in (1.90, 1.66, 1.42, 1.18)] + [Vector((0.46, -0.86, 0.84)), Vector((0.50, -0.92, 0.50)), Vector((0.52, -0.94, 0.14))]
    for i in range(len(P) - 1):
        for g in range(3): a = P[i].lerp(P[i + 1], g / 3); b2 = P[i].lerp(P[i + 1], (g + 1.15) / 3); c.add(sweep([a, a.lerp(b2, 0.5) - Y * 0.02, b2], [0.130, 0.155, 0.130], flat=0.34, up=FRONT, ring=9, samples=2, name='row'), ('wool', 'wool3', 'wool4', 'wool2')[(i * 3 + g) // 2 % 4], TORSO if i < 2 else HIPS, anchor=CHEST if i < 2 else (0, 0.1, 1.0))
    [c.add(sweep([P[-1] + Vector((0.055 * (k - 2), 0, 0.02)), P[-1] + Vector((0.065 * (k - 2), -0.02, -0.12))], [0.018, 0.026], ring=5, samples=1, name='fringe'), 'wool2', HIPS, anchor=(0, 0.1, 1.0)) for k in range(5)]
    # a bun with one needle in it. There were two, only yesterday
    ball_at(c, (0, 0.24, 2.98), 0.25, 'fur', HEAD, (1, 1, 0.92), 'bun', anchor=HA, seg=16, rings=10); [curl(c, [(math.sin(a) * 0.24, 0.24 - math.cos(a) * 0.24, 2.86), (math.sin(a + 0.5) * 0.27, 0.24 - math.cos(a + 0.5) * 0.27, 3.02), (math.sin(a + 1.1) * 0.12, 0.24 - math.cos(a + 1.1) * 0.12, 3.20)], 0.050, 'light', HEAD, HA, up=(math.sin(a), -math.cos(a), 0.2)) for a in (0, 1.26, 2.51, 3.77, 5.03)]
    a, b2 = Vector((-0.46, 0.02, 2.86)), Vector((0.44, 0.40, 3.18)); c.add(sweep([a, b2], [0.010, 0.026], ring=8, samples=1, name='needle'), 'wood', HEAD, anchor=HA); ball_at(c, b2, 0.055, 'gold2', HEAD, name='knob', anchor=HA, seg=10, rings=7)
    B, an = arm(-1, 'R'); yarn_ball(c, Vector((-1.76, -0.22, 1.83)) + UPR * 0.12, 0.235, 'wool', 'wool3', B, an); B, an = arm(1, 'L'); yarn_ball(c, (1.46, -0.30, 1.70), 0.190, 'wool4', 'wool2', B, an)


def post(c):
    colors(c, **{**BIRD, 'fur': '#8f8a86', 'wing': '#716c69', 'light': '#bcb6b0'}, coat='#35568c', coat2='#2a4670', cap='#35568c', peak='#20283a', brass='#e8b33a', bag='#a8683a', bag2='#8a5230', page='#fbf2da', page2='#ecdcb8', seal='#c0342e', trousers='#4a4f5e', lead='#5a5048')
    dodo(c, '#8a6a34', big=1.02, brow='wing', lid='fur', chest=False, tuft=False); shirt(c, 'coat', 1.0, 2.0); trousers(c, 'trousers', 1.14); sleeves(c, 'coat', x1=1.08, cuff='brass', puff=1.10); drape(c, -math.pi, math.pi, 1.32, 0.88, 'coat', 'coat2', n=20, lift=0.045, flare=0.13, bind=BACKB, anchor=(0, 0.1, 1.1)); belt(c, 1.30, 0.060, 'bag2', lift=0.065); collar(c, 'coat2', 0.11, 1.98); t = trunk(c, 0.045)
    for k in range(3): p, n = t(0.0, 1.80 - 0.17 * k); ball_at(c, p, 0.044, 'brass', TORSO, (1, 1, 0.5), 'button', anchor=CHEST, seg=10, rings=6, d=n)
    hat(c, (0, 0.06, 2.88), [(0.42, -0.06), (0.45, 0.0), (0.45, 0.12), (0.53, 0.22), (0.50, 0.27), (0.02, 0.30)], 'cap', up=(0.03, 0.06, 1), band='brass', bz=0.03, br=0.455, w=0.032); c.add(sweep([(0, -0.34, 2.90), (0, -0.56, 2.89), (0, -0.66, 2.85)], [0.34, 0.31, 0.12], flat=0.15, up=UP, ring=12, samples=4, name='peak'), 'peak', HEAD, anchor=HA); snail(c, (0, -0.480, 3.03), (0, -1, 0.1), 0.11, 'brass', 'peak', HEAD, HA)
    def letter(o, r, u, n, w, h, B, an, col='page'):
        o, r, u, n = Vector(o), Vector(r).normalized(), Vector(u).normalized(), Vector(n).normalized(); c.add(lay(outline([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], 0.028, 'letter', bevel=0.004), o, r, u, n), col, B, anchor=an); m = o + n * 0.018; [c.add(sweep([m + r * w * 0.48 * s + u * h * 0.46, m - u * h * 0.05], 0.009, ring=4, samples=1, name='fold'), 'lead', B, anchor=an) for s in (1, -1)]; ball_at(c, m - u * h * 0.03, 0.045, 'seal', B, (1, 1, 0.35), 'seal', anchor=an, seg=10, rings=5, d=n)
    # the bag, and more letters than addresses
    strap(c, [(-0.72, 1.95), (-0.10, 1.56), (0.80, 1.16)], 0.080, 'bag2', lift=0.080); o = Vector((0.80, -0.12, 1.00)); put(c.add(block(0.15, 0.31, 0.20, 'bag', cut=0.03), 'bag', HIPS, anchor=(0.3, 0.1, 1.0)), o, Z); c.add(lay(outline([(-0.32, -0.16), (0.32, -0.16), (0.32, 0.12), (-0.32, 0.12)], 0.04, 'lid', bevel=0.01), o + Vector((0.165, 0, 0.12)), Y, Z, X), 'bag2', HIPS, anchor=(0.3, 0.1, 1.0)); ball_at(c, o + Vector((0.20, 0, 0.0)), 0.045, 'brass', HIPS, (0.5, 1, 1), 'lock', anchor=(0.3, 0.1, 1.0), seg=9, rings=6)
    for k in range(4): letter(o + Vector((-0.06 + 0.04 * k, -0.20 + 0.13 * k, 0.27 + 0.03 * (k % 2))), (0.15 * (k - 1), 1, 0), (0.1 * (k - 2), 0.0, 1), (1, 0, 0), 0.30, 0.22, HIPS, (0.3, 0.1, 1.0), 'page' if k % 2 else 'page2')
    B, an = arm(-1, 'R'); letter(Vector((-1.74, -0.24, 1.83)) + UPR * 0.16, Y.cross(UPR), UPR, FRONT, 0.46, 0.32, B, an)


def sitter(c):
    colors(c, **{**BIRD, 'fur': '#9c8264', 'wing': '#7e674c', 'light': '#cdb594'}, quilt='#c9a24a', quilt2='#7a9a5a', quilt3='#c26a4a', quilt4='#e9dcb8', hem='#8a5a34', cap='#7a9a5a', cap2='#e9dcb8', twig='#6e4a2c', leaf='#5a8a3a', leaf2='#7aa84a', egg='#efe4c8', egg2='#a8674a', basket='#b98a4c', basket2='#8f6632')
    dodo(c, '#a07a2a', big=1.06, lid='fur', brow='wing', chest=False, tuft=False); t = trunk(c, 0.05); sleeves(c, 'quilt4', x1=0.90, cuff='hem', puff=1.15); shirt(c, 'quilt4', 1.0, 2.0)
    # a patchwork blanket round the shoulders: eggs like it warm, and so does she
    cols = ('quilt', 'quilt2', 'quilt3', 'quilt4')
    for j, (z0, z1) in enumerate(((1.96, 1.66), (1.66, 1.36), (1.36, 1.06), (1.06, 0.76))):
        for k in range(14):
            a0 = 0.30 + k / 14 * (TAU - 0.60); a1 = 0.30 + (k + 1) / 14 * (TAU - 0.60); m = (k + 0.5) / 14
            drape(c, a0, a1, z0 + 0.03, z1, cols[(k + j * 3 + (k // 3)) % 4], n=1, lift=0.10 + 0.060 * j, flare=0.055, bind=BACKB if 0.25 < m < 0.75 else TORSO)
    collar(c, 'hem', 0.10, 1.99); p, n = torso(c, 0, 1.88, 0.20); turned(c, p, n, [(0.12, 0), (0.125, 0.03), (0.10, 0.05), (0.01, 0.05)], 'hem', NECK, NK, seg=16, name='clasp')
    # a nightcap with earflaps, and a bit of nest in it
    c.add(sweep([(0, 0.06, 2.74), (0, 0.08, 2.92), (0.02, 0.10, 3.10), (0.04, 0.12, 3.20)], [0.49, 0.455, 0.28, 0.03], ring=22, samples=5, name='cap'), 'cap', HEAD, anchor=HA); loop(c, [(math.cos(k / 26 * TAU) * 0.495, 0.05 + math.sin(k / 26 * TAU) * 0.47, 2.80 + 0.05 * math.sin(k / 26 * TAU)) for k in range(26)], 0.066, 'cap2', HEAD, HA, ring=8, name='brim'); ball_at(c, (0.05, 0.13, 3.25), 0.115, 'cap2', HEAD, name='pom', anchor=HA, seg=12, rings=8)
    for k in range(6): a = 0.5 + k * 1.0; o = Vector((math.sin(a) * 0.47, 0.05 - math.cos(a) * 0.45, 2.86)); c.add(sweep([o, o + Vector((math.sin(a) * 0.10 + 0.08, -math.cos(a) * 0.10, 0.16)), o + Vector((math.sin(a) * 0.26, -math.cos(a) * 0.26 + 0.05, 0.22 + 0.06 * (k % 2)))], [0.020, 0.018, 0.008], ring=6, samples=3, name='twig'), 'twig', HEAD, anchor=HA)
    lf(c, (0.34, -0.36, 2.94), (0.6, -0.4, 0.7), Z, 0.24, 'leaf2', HEAD, HA, 'beech'); lf(c, (-0.40, -0.26, 2.92), (-0.7, -0.2, 0.6), Z, 0.22, 'leaf', HEAD, HA, 'beech')
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.22, 1.83)); u = UPR; ball_at(c, o + u * 0.20, 1.0, 'egg', B, (0.205, 0.205, 0.265), 'egg', anchor=an, seg=18, rings=12, d=u)
    for k in range(7): a = k * 2.4; d = (Y * -abs(math.cos(a)) + u.cross(Y) * math.sin(a) * 0.8 + u * (0.5 * math.sin(k * 1.7))).normalized(); ball_at(c, o + u * 0.20 + Vector((d.x * 0.205, d.y * 0.205, d.z * 0.22)), 0.034, 'egg2', B, (1, 1.2, 0.3), 'speck', anchor=an, seg=8, rings=4, d=d)


def watch(c):
    colors(c, **{**BIRD, 'fur': '#7c8a94', 'wing': '#626e78', 'light': '#a9b6be'}, oil='#e6b52e', oil2='#cf9c20', lining='#3a5a78', brass='#c9a65a', scarf='#3a5a78', wood='#7a5230', um='#3f6f9a', um2='#f2ecd8', boot='#e6b52e', boot2='#4a4438', page='#fbf2da', lead='#4a4448')
    dodo(c, '#7a8a3a', big=1.04, brow='light', chest=False, tuft=False, feet=False); shirt(c, 'oil', 0.55, 2.0); sleeves(c, 'oil', x1=1.16, cuff='oil2', puff=1.18); skirt(c, 'oil', 'oil2', z0=1.30, z1=0.52, flare=0.24, n=20); collar(c, 'scarf', 0.125, 2.0); t = trunk(c, 0.060); belt(c, 1.24, 0.050, 'oil2', lift=0.07)
    c.add(sweep([t(0, z)[0] + FRONT * 0.02 for z in (1.92, 1.60, 1.28)] + [Vector((0, -0.90, 0.90)), Vector((0, -0.98, 0.56))], 0.055, flat=0.4, up=FRONT, ring=8, samples=4, name='flap'), 'oil2', TORSO, anchor=CHEST)
    for k in range(3): p, n = t(0.0, 1.80 - 0.19 * k); c.add(sweep([p + n * 0.03 - X * 0.10, p + n * 0.05, p + n * 0.03 + X * 0.10], [0.024, 0.036, 0.024], ring=8, samples=2, name='toggle'), 'wood', TORSO, anchor=CHEST)
    # the hat for all kinds of falling things: longer behind than in front
    at = Vector((0, 0.06, 2.86)); up = Vector((0, 0.10, 1)).normalized(); turned(c, at, up, [(0.46, -0.04), (0.44, 0.12), (0.34, 0.27), (0.02, 0.33)], 'oil', HEAD, HA, seg=26, name='hat', sharp=60)
    for k in range(26):
        a0, a1 = k / 26 * TAU, (k + 1) / 26 * TAU; back = lambda a: 0.5 - 0.5 * math.cos(a); L = lambda a: 0.20 + 0.34 * back(a); dn = lambda a: 0.06 + 0.24 * back(a); q = (a0 + a1) / 2; d = Vector((math.sin(q), -math.cos(q), 0)); o = at + d * 0.44 - Z * 0.02; c.add(sweep([o - d * 0.03, o + d * L(q) * 0.55 - Z * dn(q) * 0.35, o + d * L(q) - Z * dn(q)], [0.062, 0.085, 0.112 + 0.03 * back(q)], flat=0.22, up=(d * 0.4 + Z), ring=8, samples=2, name='brim'), 'oil' if k % 2 else 'oil2', HEAD, anchor=HA)
    for s, side in ((1, 'L'), (-1, 'R')): F = 'near:Foot.%s,LowerLeg.%s' % (side, side); c.add(sweep([(0.35 * s, 0.02, 0.52), (0.35 * s, 0.02, 0.30), (0.35 * s, 0.0, 0.12)], [0.235, 0.21, 0.22], ring=16, samples=3, name='boot'), 'boot', F); put(c.add(torus(0.230, 0.034, 'cuff', seg=18, ring=6), 'boot2', F), (0.35 * s, 0.02, 0.52), Z); ball_at(c, (0.36 * s, -0.22, 0.14), 1.0, 'boot', 'near:Foot.' + side, (0.24, 0.38, 0.165), 'boot', seg=16, rings=9); ball_at(c, (0.36 * s, -0.20, 0.035), 1.0, 'boot2', 'near:Foot.' + side, (0.255, 0.40, 0.045), 'sole', seg=16, rings=6)
    # the umbrella, shut for the moment
    B, an = staff(c, -1, 'R', 0.30, 2.62, 0.026, 'wood', y=-0.20); a, b2 = Vector((-0.55, -0.20, 1.83)), Vector((-1.52, -0.20, 1.83))
    for k in range(8): e = k / 8 * TAU; w = Vector((0, math.cos(e), math.sin(e))); c.add(sweep([a + w * 0.02, a.lerp(b2, 0.55) + w * 0.075, b2 + w * 0.105 + X * 0.02], [0.022, 0.050, 0.055], flat=0.55, up=w, ring=7, samples=3, name='gore'), 'um' if k % 2 else 'um2', B, anchor=an)
    c.add(sweep([(-2.62, -0.20, 1.83), (-2.74, -0.20, 1.80), (-2.76, -0.32, 1.80), (-2.66, -0.38, 1.82)], [0.03, 0.036, 0.036, 0.028], ring=8, samples=5, name='crook'), 'brass', B, anchor=an)
    o = Vector((0.74, -0.40, 1.02)); c.add(lay(outline([(-0.13, -0.17), (0.13, -0.17), (0.13, 0.17), (-0.13, 0.17)], 0.06, 'log', bevel=0.01), o, Vector((0.75, 0.55, 0)), Z, Vector((0.55, -0.75, 0))), 'page', HIPS, anchor=(0.3, 0.1, 1.0)); [c.add(sweep([o + Vector((0.55, -0.75, 0)).normalized() * 0.035 + Vector((0.75, 0.55, 0)).normalized() * e * 0.09 + Z * (0.10 - 0.06 * k) for e in (-1, 1)], 0.008, ring=4, samples=1, name='line'), 'lead', HIPS, anchor=(0.3, 0.1, 1.0)) for k in range(4)]


def warden(c):
    colors(c, **{**BIRD, 'fur': '#e6e0d6', 'wing': '#c4bcae', 'light': '#fbf7ee', 'beak': '#d8b46c', 'beak2': '#6a4a3c'}, gown='#1f5a5a', gown2='#174646', trim='#e0a030', cloak='#8a4a28', cloak2='#6a3518', amber='#f0982a', amber2='#ffc860', shell='#c08a50', shell2='#8a5a2c', fern='#6a9a44', fern2='#4a7a30')
    dodo(c, '#d8902a', big=1.12, head=1.06, brow='wing', lash=True, tail=1.35, chest=False, tuft=False); shirt(c, 'gown', 0.55, 2.0); sleeves(c, 'gown', x1=1.16, cuff='trim', puff=1.26); skirt(c, 'gown', 'gown2', z0=1.26, z1=0.22, flare=0.46, n=24); cape(c, 1.99, 0.46, 1.35, 0.55, 'cloak', 'cloak2', drop=0.36, hem='trim', hemr=0.042); belt(c, 1.24, 0.060, 'trim', lift=0.06)
    for k in range(17): a = (k - 8) * 0.36; p, n = torso(c, a, 0.52, 0.40); ball_at(c, p, 0.060, 'trim', HIPS, (1, 1, 0.5), 'stud', anchor=(0, 0.1, 1.0), seg=9, rings=5, d=n)
    # a collar of teeth: nobody asks whose
    collar(c, 'trim', 0.085, 2.0)
    for k in range(15): a = (k - 7) * 0.30; p, n = torso(c, a, 1.90, 0.15); d = Vector((math.sin(a) * 0.55, -math.cos(a) * 0.55, -0.75)).normalized(); L = 0.30 - 0.012 * abs(k - 7); c.add(sweep([p, p + d * L * 0.5, p + d * L - Z * 0.03], [0.062, 0.050, 0.006], ring=9, samples=3, name='tooth'), 'bone' if k % 2 else 'bone2', NECK, anchor=NK)
    p, n = torso(c, 0, 1.46, 0.10); snail(c, p, n, 0.25, 'shell', 'shell2', TORSO, CHEST); ball_at(c, p + n * 0.10, 0.060, 'amber', TORSO, (1, 1, 0.6), 'amber', anchor=CHEST, seg=12, rings=7, d=n)
    # a crown of small ribs, with amber in front and ferns behind
    at = Vector((0, 0.07, 2.92)); put(c.add(torus(0.415, 0.050, 'band', seg=30, ring=8), 'bone', HEAD, anchor=HA), at, (0, 0.08, 1))
    for k in range(9): a = k / 9 * TAU; d0 = Vector((math.sin(a), -math.cos(a), 0)); o = at + d0 * 0.41; L = 0.50 if k == 0 else 0.40 - 0.03 * (k % 2); c.add(sweep([o, o + d0 * 0.13 + Z * L * 0.45, o + d0 * 0.06 + Z * L * 0.85, o - d0 * 0.05 + Z * L], [0.052, 0.044, 0.030, 0.008], ring=9, samples=5, name='rib'), 'bone' if k % 2 else 'bone2', HEAD, anchor=HA)
    ball_at(c, at + Vector((0, -0.455, 0.06)), 0.095, 'amber', HEAD, (1, 1.2, 0.6), 'amber', anchor=HA, seg=14, rings=9, d=FRONT); [ball_at(c, at + Vector((math.sin(a) * 0.45, -math.cos(a) * 0.45, 0.04)), 0.050, 'amber2', HEAD, (1, 1, 0.6), 'amber', anchor=HA, seg=10, rings=6, d=(math.sin(a), -math.cos(a), 0)) for a in (0.7, -0.7, 1.4, -1.4)]
    for s in (1, -1): fern(c, (0.20 * s, 0.42, 2.92), (0.55 * s, 0.45, 0.85), 0.62, HEAD, HA, n=7, color='fern', stem='fern2')
    # the staff: one rib, one lump of old sunlight
    B, an = staff(c, -1, 'R', 0.05, 2.55, 0.048, 'bone', y=-0.20, bend=0.05); c.add(sweep([(-0.06, -0.20, 1.83), (0.14, -0.20, 1.90), (0.22, -0.20, 2.08), (0.10, -0.20, 2.22), (-0.06, -0.20, 2.20)], [0.050, 0.055, 0.052, 0.040, 0.012], ring=10, samples=6, name='hook'), 'bone', B, anchor=an); ball_at(c, (0.04, -0.20, 2.05), 0.115, 'amber', B, (1.0, 0.9, 1.15), 'amber', anchor=an, seg=12, rings=8); ball_at(c, (0.02, -0.285, 2.08), 0.040, 'amber2', B, name='amber', anchor=an, seg=8, rings=5); [bone_at(c, (-0.42 - 0.02 * k, -0.20 - 0.09 * (k - 0.5), 1.83), (-0.44 - 0.02 * k, -0.20 - 0.15 * (k - 0.5), 1.56), 0.022, B, an) for k in range(2)]


DESIGNS = {'dodo-' + f.__name__: ('mon-big-frog', 'big', f) for f in (digger, healer, trader, elder, cook, kid, knitter, post, sitter, watch, warden)}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
