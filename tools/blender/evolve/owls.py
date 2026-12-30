"""The owls of Hushwick (data/folk.ts): the village of the library, built like the creatures, in clothes. Same usage as library.py."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import park
from castles import *
from moles import front, belt, drape, strap, braces, trousers, shirt, sleeves, hat, staff, specs
from goats import collar, skirt
from park import ell, trunk, disc, button, cape, bow_tie, curl, thread
from library import lf, REDS, SQ, pleats, arc_tips, sheet2, hull, clasp, war_hat

BIRD = dict(fur='#9a6f48', wing='#7d5636', face='#f3e4c8', rim='#6b4629', light='#f0dcb8', dark='#2a2024', beak='#e9a63a', leg='#e0a040', claw='#3a3030', cheek='#ec9c84', gold='#e8b33a')


def book(c, at, right, up, n, w, h, t, color, bind, anchor=None, band='gold', page='page', open_=0.0):
    """A small shut book: its cover, its pages, two gold lines on the front."""
    at, right, up, n = Vector(at), Vector(right).normalized(), Vector(up).normalized(), Vector(n).normalized()
    c.add(lay(outline([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], t, 'book', bevel=0.010), at, right, up, n), color, bind, anchor=anchor); c.add(lay(outline([(-w / 2 + 0.03, -h / 2 - 0.004), (w / 2 + 0.006, -h / 2 - 0.004), (w / 2 + 0.006, h / 2 + 0.004), (-w / 2 + 0.03, h / 2 + 0.004)], t * 0.70, 'pages'), at + right * 0.004, right, up, n), page, bind, anchor=anchor)
    for z in (-0.32, 0.32): c.add(sweep([at + n * (t / 2 + 0.004) - right * w * 0.42 + up * h * z, at + n * (t / 2 + 0.004) + right * w * 0.42 + up * h * z], 0.009, ring=5, samples=1, name='line'), band, bind, anchor=anchor)


def owl(c, iris='#e0902a', big=1.0, head=1.0, eye=0.165, tufts=0.42, brow=None, lid=None, cheeks=True, tail=1.0, slim=0.96, old=False, chest=True, lash=False, wingtip='wing', feet=True):
    """The owl itself: a round head without a neck, two plates of a face, a small bill, wings that serve as hands."""
    c.trunk_cells = None; frog_base(c, 'fur', None, wide=slim); c.belly = (0.55 * big * slim / 0.96, 0.39 * big, 0.60); c.scale((1.14 * big, 1.14 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='wing', r=0.195, paw=0.19, foot='leg'); c.recolor('leg', fn=lambda p, i: p.z < 0.20)
    b = head; ce = Vector((0, 0.05, 2.47)); rad = (0.62 * b, 0.53 * b, 0.52 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=26, rings=16); f = ell(ce, rad)
    for s in (1, -1):
        disc(c, f, 0.47 * s, 0.06, 0.60, 0.56, 'rim', HEAD, HA, lift=0.010); disc(c, f, 0.46 * s, 0.06, 0.53, 0.49, 'face', HEAD, HA, lift=0.026 + 0.002 * s)
        for k in range(13): a = k / 13 * TAU; p, n = f(0.46 * s + math.cos(a) * 0.36, 0.06 + math.sin(a) * 0.33); q, m = f(0.46 * s + math.cos(a) * 0.50, 0.06 + math.sin(a) * 0.46); c.add(sweep([p + n * 0.030, q + m * 0.030], [0.010, 0.004], ring=4, samples=1, name='ray'), 'light', HEAD, anchor=HA)
        for k in range(5): a = (0.95 - 0.42 * k); p, n = f((0.47 + 0.58 * math.cos(a)) * s, 0.06 + 0.52 * math.sin(a)); curl(c, [p - n * 0.04, p + n * 0.07 + Vector((0.05 * s, 0.02, 0.02)), p + n * 0.09 + Vector((0.13 * s, 0.07, -0.02))], 0.085, 'rim', HEAD, HA, up=n, n=3)
        if tufts:   # the ears that are none
            o = Vector((0.36 * s * b, -0.02, 2.80 + 0.12 * (b - 1)))
            for k in range(4): d = Vector(((0.62 + 0.20 * k) * s, 0.10 + 0.08 * k, 1.0 - 0.22 * k)).normalized(); L = tufts * (1 - 0.17 * k); curl(c, [o + Vector((0.03 * k * s, 0.03 * k, -0.02 * k)), o + d * L * 0.45 + Z * 0.02, o + d * L * 0.85, o + d * L + Vector((0.05 * s, 0.02, 0.0))], 0.105 - 0.012 * k, 'wing' if k % 2 else 'rim', HEAD, HA, up=(0, -1, 0.3), n=4)
        if cheeks: p, n = f(0.92 * s, -0.42); ball_at(c, p + n * 0.02, 0.085, 'cheek', HEAD, (1.15, 0.85, 0.34), 'cheek', d=n)
        if brow: c.add(sweep([(0.05 * s, -0.60 * b, 2.66), (0.22 * s * b, -0.56 * b, 2.80), (0.44 * s * b, -0.38 * b, 2.88), (0.60 * s * b, -0.16, 2.98 if old else 2.92)], [0.040, 0.078 if old else 0.055, 0.060, 0.010], flat=0.60, up=FRONT, ring=9, samples=5, name='brow'), brow, HEAD)
        if lash: [c.add(sweep([Vector((0.27 * s * b, -0.52 * b, 2.565)) + Vector((math.sin(a) * s, 0.10, math.cos(a))) * eye * 0.92, Vector((0.27 * s * b, -0.56 * b, 2.565)) + Vector((math.sin(a) * s, 0.02, math.cos(a))) * eye * 1.42], [0.016, 0.004], ring=5, samples=1, name='lash'), 'dark', HEAD) for a in (0.45, 0.80, 1.15)]
    for k in range(20): a = 1.9 + rnd(k, 1) * 2.5; p, n = f(a, -0.2 + 1.2 * rnd(k, 2)); ball_at(c, p, 0.034, 'light', HEAD, (0.8, 1.5, 0.3), 'fleck', anchor=HA, seg=7, rings=4, d=n)
    c.add(sweep([(0, -0.47 * b, 2.80), (0, -0.565 * b, 2.62), (0, -0.55 * b, 2.52)], [0.02, 0.085 * b, 0.05], flat=0.45, up=FRONT, ring=9, samples=4, name='crest'), 'fur', HEAD); c.add(sweep([(0, -0.52 * b, 2.535), (0, -0.665 * b, 2.47), (0, -0.700 * b, 2.375), (0, -0.655 * b, 2.300)], [0.050 * b, 0.075 * b, 0.050 * b, 0.004], ring=11, samples=5, name='bill'), 'beak', HEAD); c.add(sweep([(0, -0.53 * b, 2.36), (0, -0.62 * b, 2.33), (0, -0.60 * b, 2.27)], [0.045 * b, 0.042 * b, 0.004], ring=8, samples=3, name='bill'), 'beak', HEAD)
    new_eyes(c, (0.262 * b, -0.440 * b, 2.565), eye, 0.30, iris, big=0.94, lid=lid)
    if chest:
        for j in range(5):
            for k in range(7): a = (k - 3 + 0.5 * (j % 2)) * 0.30; p, n = torso(c, a, 1.86 - 0.17 * j, 0.012); ball_at(c, p, 0.082, 'light' if (k + j) % 3 else 'face', TORSO, (1.0, 1.25, 0.30), 'scale', anchor=CHEST, seg=9, rings=5, d=n)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); W = arm_weights(s, side)
        for k in range(8): x = 0.62 + 0.13 * k; o = Vector((x * s, 0.24, 1.80)); L = 0.26 + 0.035 * k; c.add(sweep([o, o + Vector((0.05 * s, L * 0.6, -0.04)), o + Vector((0.12 * s, L, -0.09))], [0.055, 0.085, 0.020], flat=0.26, up=Z, ring=8, samples=4, name='feather'), 'fur' if k % 2 else 'wing', W if k < 4 else B, anchor=an if k >= 4 else None)
        for k in range(4): a = (k - 1.4) * 0.44; d = Vector((math.cos(a) * s, -0.05 + 0.10 * k, math.sin(a))).normalized(); p = Vector((1.62 * s, 0.13, 1.83)) + d * 0.08; c.add(sweep([p, p + d * 0.22, p + d * 0.38], [0.075, 0.088, 0.022], flat=0.45, up=FRONT, ring=9, samples=4, name='finger'), wingtip, B, anchor=an)
        ball_at(c, (0.35 * s, 0.05, 0.42), 0.20, 'fur', 'near:LowerLeg.%s,UpperLeg.%s' % (side, side), (1, 1, 1.0), 'thigh', seg=13, rings=9)
        if feet:
            for k in range(3): a = (k - 1) * 0.50; d = Vector((math.sin(a) + 0.08 * s, -math.cos(a), 0)).normalized(); p = Vector((0.35 * s, -0.04, 0.09)); c.add(sweep([p, p + d * 0.22, p + d * 0.36 - Z * 0.02], [0.080, 0.072, 0.058], ring=9, samples=3, name='toe'), 'leg', 'near:Foot.' + side); c.add(sweep([p + d * 0.36 - Z * 0.02, p + d * 0.46 - Z * 0.03, p + d * 0.52 - Z * 0.075], horn(0.046), ring=7, samples=3, name='claw'), 'claw', 'near:Foot.' + side)
    if tail:
        for k in range(7): a = (k - 3) * 0.19; o = Vector((0, 0.44 * big, 1.00)); d = Vector((math.sin(a), 0.62, -0.42)).normalized(); c.add(sweep([o, o + d * 0.34 * tail, o + d * 0.66 * tail], [0.06, 0.115, 0.050], flat=0.22, up=(0, 0.6, 0.8), ring=9, samples=4, name='tail'), 'fur' if k % 2 else 'wing', HIPS, anchor=HIP)
    return f


UPR = Vector((0.80, -0.06, 0.60)).normalized()      # what stands upright in the right hand while the arm hangs down


def lender(c):
    colors(c, **BIRD, coat='#2f6a52', coat2='#24533f', shirt='#f5ecd8', strap='#7a4a2c', page='#fbf2da', b1='#b83a34', b2='#2f5f9a', b3='#d9a03a', cap='#2f6a52', stamp='#6a3a8a', ribbon='#2f66b0')
    owl(c, '#e39a2c', tufts=0.36); shirt(c, 'shirt', 1.0, 2.0); collar(c, 'ribbon', 0.095, 1.96)
    for s in (1, -1): drape(c, 0.42 * s, math.pi * s, 1.94, 0.86, 'coat', 'coat2', n=9, lift=0.045, flare=0.14, bind=BACKB, hang=0.05)
    sleeves(c, 'coat', x1=1.02, cuff='gold', puff=1.08); hat(c, (0, 0.04, 2.95), [(0.40, -0.05), (0.43, 0.0), (0.42, 0.13), (0.30, 0.19), (0.02, 0.20)], 'cap', up=(0, 0.04, 1), band='gold', bz=0.02, br=0.435, w=0.034); c.add(sweep([(0, -0.34, 2.96), (0, -0.54, 2.95), (0, -0.64, 2.91)], [0.30, 0.28, 0.12], flat=0.16, up=UP, ring=12, samples=4, name='peak'), 'coat2', HEAD, anchor=HA); book(c, (0, -0.44, 3.06), X, (0, 0.1, 1), (0, -1, 0.1), 0.17, 0.13, 0.035, 'b3', HEAD, HA, band='page')
    # the satchel with everything that wants to be lent out, and the list
    strap(c, [(-0.70, 1.94), (-0.10, 1.55), (0.75, 1.10)], 0.080, 'strap', lift=0.075); o = Vector((0.74, 0.02, 0.98)); put(c.add(block(0.26, 0.52, 0.36, 'bag', cut=0.03), 'strap', HIPS, anchor=(0.3, 0.1, 1.0)), o, Z)
    for k, (col, h) in enumerate((('b1', 0.44), ('b2', 0.38), ('b3', 0.47))): book(c, o + Vector((0.0, -0.15 + 0.15 * k, 0.24)), (0, 0, 1), (1, 0, 0), (0, -1, 0), h, 0.20, 0.095, col, HIPS, (0.3, 0.1, 1.0))
    B, an = arm(-1, 'R'); p = Vector((-1.70, -0.20, 1.83)); u = UPR; v = Y.cross(u); c.add(lay(outline([(-0.20, -0.26), (0.20, -0.26), (0.20, 0.26), (-0.20, 0.26)], 0.03, 'board'), p + u * 0.10, v, u, FRONT), 'strap', B, anchor=an); c.add(lay(outline([(-0.17, -0.23), (0.17, -0.23), (0.17, 0.21), (-0.17, 0.21)], 0.012, 'list'), p + u * 0.10 - Y * 0.024, v, u, FRONT), 'page', B, anchor=an); [c.add(sweep([p + u * (0.24 - 0.075 * k) - v * 0.12 - Y * 0.034, p + u * (0.24 - 0.075 * k) + v * (0.12 - 0.05 * (k % 3)) - Y * 0.034], 0.009, ring=4, samples=1, name='line'), 'dark', B, anchor=an) for k in range(5)]


def healer(c):
    colors(c, **{**BIRD, 'fur': '#e6d6bc', 'wing': '#c9b08c', 'rim': '#b0906a', 'face': '#fbf5e8', 'light': '#fffaf0'}, dress='#7fae8c', dress2='#93bd9c', apron='#fdfaf2', apron2='#ece3d2', cross='#d23c48', yolk='#f0b93a', petal='#fffdf6', cup='#fbf6ea')
    owl(c, '#5a8a4a', lash=True, tufts=0.30, chest=False); shirt(c, 'dress', 0.55, 2.0); sleeves(c, 'dress', x1=0.90, cuff='apron', puff=1.16); skirt(c, 'dress', 'dress2', flare=0.26, n=20); drape(c, -0.85, 0.85, 1.24, 0.60, 'apron', 'apron2', n=8, lift=0.080, flare=0.26, bind=HIPS, anchor=(0, 0.1, 1.0)); drape(c, -0.58, 0.58, 1.80, 1.22, 'apron', n=5, lift=0.045, flare=0.02); belt(c, 1.24, 0.052, 'apron2', lift=0.06); braces(c, 'apron', 1.72, buttons=None); collar(c, 'apron', 0.105, 1.96)
    p, n = torso(c, 0, 1.55, 0.115); N, u, v = frame(n); [c.add(sweep([p - d * 0.13, p + d * 0.13], 0.045, flat=0.5, up=n, ring=8, samples=1, name='cross'), 'cross', TORSO, anchor=CHEST) for d in (u, v)]
    hat(c, (0, 0.03, 2.96), [(0.34, -0.05), (0.37, 0.0), (0.40, 0.16), (0.02, 0.20)], 'apron', up=(0, 0.02, 1), band='apron2', bz=0.02, br=0.375, w=0.034); [c.add(sweep([Vector((0, -0.355, 3.05)) - d * 0.075, Vector((0, -0.355, 3.05)) + d * 0.075], 0.026, flat=0.6, up=FRONT, ring=7, samples=1, name='cross'), 'cross', HEAD, anchor=HA) for d in (X, Z)]
    def daisy(at, n, R, B, an):
        N, u, v = frame(n); at = Vector(at); [c.add(sweep([at, at + (u * math.cos(k / 9 * TAU) + v * math.sin(k / 9 * TAU)) * R * 0.6 + N * 0.01, at + (u * math.cos(k / 9 * TAU) + v * math.sin(k / 9 * TAU)) * R], [R * 0.10, R * 0.24, R * 0.08], flat=0.3, up=N, ring=7, samples=2, name='petal'), 'petal', B, anchor=an) for k in range(9)]; ball_at(c, at + N * R * 0.10, R * 0.34, 'yolk', B, (1, 1, 0.7), 'yolk', anchor=an, seg=10, rings=6, d=N)
    # chamomile everywhere: behind one ear, in the apron, in the cup
    daisy((0.47, -0.30, 2.93), (0.6, -0.8, 0.4), 0.15, HEAD, HA); daisy((0.58, -0.14, 2.80), (0.9, -0.5, 0.2), 0.11, HEAD, HA)
    for k in range(3): x = -0.26 + 0.12 * k; q, n = torso(c, x * 1.4, 1.12, 0.20); daisy(q + Z * (0.10 + 0.04 * (k % 2)), (0.2 * (k - 1), -1, 0.4), 0.10, TORSO, CHEST)
    B, an = arm(-1, 'R'); o = Vector((-1.72, -0.18, 1.83)) + UPR * 0.12; turned(c, o, UPR, [(0.10, 0), (0.16, 0.05), (0.21, 0.18), (0.225, 0.30), (0.20, 0.30), (0.18, 0.24), (0.01, 0.24)], 'cup', B, an, seg=20, name='cup', sharp=60); put(c.add(torus(0.085, 0.026, 'handle', seg=14, ring=7), 'cup', B, anchor=an), o + UPR * 0.17 - Y * 0.24, X); ball_at(c, o + UPR * 0.25, 0.185, 'yolk', B, (1, 1, 0.12), 'tea', anchor=an, seg=16, rings=5, d=UPR); daisy(o + UPR * 0.275, UPR, 0.11, B, an)


def trader(c):
    colors(c, **{**BIRD, 'fur': '#6d6f7c', 'wing': '#4f5260', 'rim': '#3c3e4a', 'face': '#e9e4da', 'light': '#d5d4d6'}, vest='#7a2c34', vest2='#5f2028', shirt='#f7f0e0', trousers='#3f4656', pencil='#e8b33a', wood='#e6c79a', lead='#2a2a30', page='#fbf2da', tag='#f2dca0', b1='#2f6b8f', b2='#4f8a4a', cord='#8a5a34')
    owl(c, '#d88a24', big=1.06, brow='rim', tufts=0.44, chest=False); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'trousers', 1.14); sleeves(c, 'shirt', x1=0.96, cuff='vest', puff=1.14); [drape(c, 0.13 * s, math.pi * s, 1.86, 1.02, 'vest', 'vest2', n=8, lift=0.050, flare=0.02) for s in (1, -1)]; bow_tie(c, (0, -0.55, 1.92), (0, -1, 0.05), 0.20, 'pencil', NECK, NK, knot='pencil'); t = trunk(c, 0.07)
    for k in range(4): p, n = t(0.10, 1.68 - 0.16 * k); ball_at(c, p, 0.036, 'gold', TORSO, (1, 1, 0.5), 'button', anchor=CHEST, seg=9, rings=5, d=n)
    # a pencil behind each ear, a till roll, books with prices on them
    for s in (1, -1): a, b = Vector((0.52 * s, -0.50, 2.70)), Vector((0.60 * s, 0.42, 2.86)); d = (b - a).normalized(); c.add(sweep([a, b], 0.036, ring=6, samples=1, name='pencil', smooth_shade=False), 'pencil' if s > 0 else 'b1', HEAD, anchor=HA); c.add(sweep([a, a - d * 0.09], [0.036, 0.012], ring=6, samples=1, name='pencil'), 'wood', HEAD, anchor=HA); c.add(sweep([a - d * 0.085, a - d * 0.125], [0.013, 0.002], ring=6, samples=1, name='lead'), 'lead', HEAD, anchor=HA); ball_at(c, b + d * 0.02, 0.040, 'vest', HEAD, name='rubber', anchor=HA, seg=9, rings=6)
    B, an = arm(1, 'L'); o = Vector((1.46, -0.22, 1.72)); [book(c, o + Vector((0.02 * k, -0.01 * k, -0.115 * k)), (0, -1, 0), (1, 0, 0), (0, 0, 1), 0.36, 0.46, 0.095, col, B, an) for k, col in enumerate(('b1', 'vest', 'b2'))]
    for k, x in enumerate((-0.36, 0.40)):
        q, n = torso(c, x * 1.6, 1.12, 0.12); c.add(sweep([q + Z * 0.10, q + n * 0.03], 0.010, ring=4, samples=1, name='cord'), 'cord', TORSO, anchor=CHEST); N, u, v = frame(n); c.add(lay(outline([(-0.085, -0.22), (0.085, -0.22), (0.085, -0.03), (0.0, 0.05), (-0.085, -0.03)], 0.018, 'tag'), q + n * 0.03, u, v, n), 'tag', TORSO, anchor=CHEST); [c.add(sweep([q + n * 0.045 + u * -0.05 + v * (-0.08 - 0.05 * g), q + n * 0.045 + u * 0.05 + v * (-0.08 - 0.05 * g)], 0.007, ring=4, samples=1, name='line'), 'lead', TORSO, anchor=CHEST) for g in range(2)]


def elder(c):
    colors(c, **{**BIRD, 'fur': '#b9b2a8', 'wing': '#948b80', 'rim': '#7c7268', 'face': '#f4efe6', 'light': '#eae4da', 'beak': '#d8b06a'}, shawl='#6a4a7a', shawl2='#54395f', shirt='#efe6d2', robe='#5d6a58', robe2='#4d5849', steel='#c9a65a', wood='#7a5230', white='#fbf8f0', page='#fbf2da', cover='#8c3a30')
    owl(c, '#8a9aa8', brow='white', old=True, cheeks=False, tufts=0.50, lid='fur', chest=False); shirt(c, 'robe', 0.55, 2.0); sleeves(c, 'robe', x1=1.14, cuff='robe2', puff=1.18); skirt(c, 'robe', 'robe2', flare=0.22, n=20); drape(c, -1.9, 1.9, 1.98, 1.44, 'shawl', 'shawl2', n=20, lift=0.09, flare=0.14, bind=NECK, anchor=NK); drape(c, 1.9, 4.38, 1.98, 1.20, 'shawl', 'shawl2', n=14, lift=0.09, flare=0.12, bind=BACKB)
    for k in range(13): a = -1.8 + k * 0.30; p, n = torso(c, a, 1.42, 0.24); c.add(sweep([p, p - Z * 0.13], [0.018, 0.026], ring=5, samples=1, name='fringe'), 'steel', NECK, anchor=NK)
    specs(c, 0.175, 'steel', x=0.262, y=-0.650, z=2.565)
    for k in range(5): x = (k - 2) * 0.075; curl(c, [(x, -0.52, 2.18), (x * 1.3, -0.60, 2.02), (x * 0.7, -0.62, 1.78 + 0.05 * abs(k - 2))], 0.075, 'white', HEAD, up=FRONT)
    B, an = staff(c, 1, 'L', 0.62, 2.42, 0.040, 'wood', y=-0.17); c.add(sweep([(0.62, -0.17, 1.83), (0.50, -0.18, 1.84), (0.45, -0.28, 1.85), (0.52, -0.38, 1.86)], [0.042, 0.046, 0.046, 0.036], ring=9, samples=5, name='crook'), 'wood', B, anchor=an)
    # the book in which only the small print matters, held open
    B, an = arm(-1, 'R'); o = Vector((-1.62, -0.28, 1.83)); u = UPR; v = Y.cross(u).normalized()
    for g in (1, -1): d = (v * 0.92 + FRONT * 0.30 * 1).normalized() if g > 0 else (-v * 0.92 + FRONT * 0.30).normalized(); n = u.cross(d).normalized() * (1 if g < 0 else -1); n = n if n.dot(FRONT) < 0 else -n; m = o + d * 0.17 + u * 0.08; c.add(lay(outline([(-0.17, -0.22), (0.17, -0.22), (0.17, 0.22), (-0.17, 0.22)], 0.035, 'cover'), m, d, u, n), 'cover', B, anchor=an); c.add(lay(outline([(-0.165, -0.20), (0.150, -0.20), (0.150, 0.20), (-0.165, 0.20)], 0.05, 'pages'), m + n * 0.030, d, u, n), 'page', B, anchor=an)


def tea(c):
    colors(c, **{**BIRD, 'fur': '#c08a5c', 'wing': '#a06c42', 'rim': '#8a5530'}, dress='#b8504a', dress2='#c9635a', lace='#f3e6d0', apron='#f8f0de', apron2='#3f6f9a', thimble='#ccd4dc', thim2='#9fabb8', gold2='#e8b33a', pot='#3f6f9a', pot2='#f8f0de', tea='#b86a2a')
    owl(c, '#b8742a', lash=True, tufts=0.26, chest=False); shirt(c, 'dress', 0.55, 2.0); sleeves(c, 'dress', x1=0.92, cuff='lace', puff=1.20); skirt(c, 'dress', 'dress2', flare=0.30, n=20); drape(c, -0.95, 0.95, 1.26, 0.58, 'apron', 'apron2', n=9, lift=0.085, flare=0.28, bind=HIPS, anchor=(0, 0.1, 1.0)); belt(c, 1.26, 0.055, 'apron2', lift=0.07); collar(c, 'lace', 0.115, 1.96); [disc(c, lambda a, e: torso(c, a, 0.92 + e, 0.24), (k - 2) * 0.30, 0.06 * (k % 2), 0.085, 0.055, 'apron2', HIPS, (0, 0.1, 1.0), lift=0.015, n=12, m=2) for k in range(5)]
    # a thimble for a hat
    at = Vector((0.05, 0.05, 2.94)); up = Vector((0.12, 0.02, 1)).normalized(); turned(c, at, up, [(0.36, -0.03), (0.39, -0.01), (0.39, 0.05), (0.345, 0.07), (0.310, 0.30), (0.25, 0.44), (0.14, 0.50), (0.01, 0.52)], 'thimble', HEAD, HA, seg=26, name='thimble'); N, u, v = frame(up, up=Y); put(c.add(torus(0.375, 0.030, 'band', seg=26, ring=6), 'gold2', HEAD, anchor=HA), at + up * 0.02, up)
    for j in range(4):
        for k in range(14): a = (k + 0.5 * (j % 2)) / 14 * TAU; q = (0.338, 0.326, 0.306, 0.272)[j]; d = u * math.cos(a) + v * math.sin(a); ball_at(c, at + up * (0.12 + 0.085 * j) + d * q, 0.021, 'thim2', HEAD, (1, 1, 0.4), 'dimple', anchor=HA, seg=7, rings=4, d=d)
    # the pot
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.24, 1.83)) + UPR * 0.06; w = UPR.cross(Y).normalized(); ball_at(c, o + UPR * 0.18, 0.255, 'pot', B, (1, 1, 0.86), 'pot', anchor=an, seg=20, rings=12, d=UPR); turned(c, o - UPR * 0.05, UPR, [(0.13, 0), (0.14, 0.03), (0.12, 0.05)], 'pot2', B, an, seg=18, name='foot'); turned(c, o + UPR * 0.36, UPR, [(0.14, 0), (0.145, 0.03), (0.09, 0.07), (0.03, 0.08), (0.045, 0.12), (0.01, 0.15)], 'pot2', B, an, seg=18, name='lid', sharp=60); c.add(sweep([o + UPR * 0.12 - Y * 0.20, o + UPR * 0.18 - Y * 0.36, o + UPR * 0.36 - Y * 0.42], [0.070, 0.050, 0.036], ring=10, samples=4, name='spout'), 'pot', B, anchor=an); put(c.add(torus(0.252, 0.018, 'band', seg=22, ring=6), 'pot2', B, anchor=an), o + UPR * 0.18, UPR)


def kid(c):
    colors(c, **{**BIRD, 'fur': '#cfa878', 'wing': '#b88c5a', 'rim': '#a87a4a', 'face': '#fbf1dc', 'light': '#fbeed4'}, shirt='#d8483a', shirt2='#fbf2da', shorts='#35588a', paper='#fbf6ea', red='#dd4a3c', blue='#35689a', page='#fbf2da', cover='#3f8a6a')
    f = owl(c, '#e8a22e', big=0.92, head=1.20, eye=0.190, tufts=0.22, tail=0.7, chest=False); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'shorts', 1.12, leg=0.52); sleeves(c, 'shirt', x1=0.86, cuff='shirt2', puff=1.10); collar(c, 'shirt2', 0.10, 1.95); [belt(c, z, 0.050, 'shirt2', lift=0.018, bind=TORSO) for z in (1.32, 1.56, 1.78)]
    war_hat(c, 3.00, 0.52, 0.42, 'paper', 'paper', 'red', horns=0.0); [c.add(sweep([(-0.24 + 0.02 * k, -0.235 + 0.03 * k, 3.06 + 0.065 * k), (0.24 - 0.05 * k, -0.235 + 0.03 * k, 3.06 + 0.065 * k)], 0.007, ring=4, samples=1, name='line'), 'dark', HEAD, anchor=HA) for k in range(0)]
    # the picture book with the dragon, hugged
    o = Vector((0.0, -0.62, 1.42)); book(c, o, X, (0, 0.05, 1), (0, -1, 0.05), 0.50, 0.60, 0.11, 'cover', TORSO, CHEST); hull(c, [o + Vector(p) for p in ((-0.15, -0.062, -0.08), (0.04, -0.062, 0.02), (0.16, -0.062, 0.16), (0.10, -0.062, -0.10), (-0.02, -0.075, 0.0))], 'red', TORSO, CHEST); hull(c, [o + Vector(p) for p in ((-0.12, -0.062, 0.18), (0.02, -0.062, 0.0), (-0.02, -0.075, 0.05), (0.03, -0.062, 0.10))], 'paper', TORSO, CHEST); ball_at(c, o + Vector((0.115, -0.066, 0.105)), 0.012, 'dark', TORSO, name='eye', anchor=CHEST, seg=6, rings=4)


def binder(c):
    colors(c, **{**BIRD, 'fur': '#7a5a4a', 'wing': '#5e4234', 'rim': '#4a3226', 'face': '#ecdcc4', 'light': '#dcc4a4'}, shirt='#e9dfc8', trousers='#4a5568', leather='#a8683a', leather2='#8a5230', steel='#c4ccd4', thread='#c93c34', glue='#f2e6c4', brush='#d8a860', pot='#5a6a78', page='#fbf2da', brass='#d9a93e')
    owl(c, '#d8902a', big=1.04, tufts=0.40, brow='light', chest=False); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'trousers', 1.14); sleeves(c, 'shirt', x1=0.92, cuff='leather', puff=1.16); drape(c, -0.92, 0.92, 1.78, 0.58, 'leather', 'leather2', n=11, lift=0.065, flare=0.16, bind=BACKB, hang=0.03); braces(c, 'leather2', 1.76, buttons='brass'); belt(c, 1.24, 0.055, 'leather2', lift=0.10); collar(c, 'thread', 0.085, 1.95)
    p, n = torso(c, 0.42, 1.52, 0.14); N, u, v = frame(n); c.add(lay(outline([(-0.15, -0.13), (0.15, -0.13), (0.15, 0.10), (-0.15, 0.10)], 0.03, 'pocket'), p, u, v, n), 'leather2', TORSO, anchor=CHEST); [c.add(sweep([p + u * (0.08 * (k - 1)) + v * 0.02, p + u * (0.10 * (k - 1)) + v * 0.24], 0.022, ring=7, samples=1, name='tool'), ('steel', 'brush', 'brass')[k], TORSO, anchor=CHEST) for k in range(3)]
    # half-moon glasses on the brow, a needle with red thread behind the ear
    specs(c, 0.120, 'brass', x=0.200, y=-0.470, z=2.900); a, b = Vector((-0.66, -0.30, 2.60)), Vector((-0.44, 0.10, 3.10)); c.add(sweep([a, b], [0.006, 0.022], ring=6, samples=1, name='needle'), 'steel', HEAD, anchor=HA); c.add(sweep([b, b + Vector((-0.14, 0.02, 0.06)), b + Vector((-0.26, -0.02, -0.16)), b + Vector((-0.22, -0.06, -0.46)), b + Vector((-0.34, -0.10, -0.66))], 0.012, ring=5, samples=6, name='thread'), 'thread', HEAD, anchor=HA)
    # the pot of glue and the big brush
    B, an = arm(-1, 'R'); o = Vector((-1.72, -0.22, 1.83)); d = UPR; c.add(sweep([o - d * 0.42, o + d * 0.42], [0.030, 0.044], ring=9, samples=1, name='handle'), 'leather2', B, anchor=an); turned(c, o + d * 0.40, d, [(0.050, 0), (0.095, 0.04), (0.095, 0.16)], 'brass', B, an, seg=14, name='ferrule'); [c.add(sweep([o + d * 0.54 + Vector((0, 0.055 * math.cos(k * 2.4), 0)) + d.cross(Y) * 0.055 * math.sin(k * 2.4), o + d * 0.86 + Vector((0, 0.085 * math.cos(k * 2.4), 0)) + d.cross(Y) * 0.085 * math.sin(k * 2.4)], [0.034, 0.026], ring=6, samples=1, name='bristle'), 'brush' if k % 3 else 'glue', B, anchor=an) for k in range(12)]
    q, n = torso(c, 1.25, 1.02, 0.24); turned(c, q - Z * 0.16, Z, [(0.14, 0), (0.17, 0.03), (0.17, 0.22), (0.19, 0.25), (0.15, 0.25), (0.14, 0.19), (0.01, 0.19)], 'pot', HIPS, (0, 0.1, 1.0), seg=18, name='gluepot'); ball_at(c, q + Z * 0.045, 0.145, 'glue', HIPS, (1, 1, 0.22), 'glue', anchor=(0, 0.1, 1.0), seg=14, rings=6); c.add(sweep([q + Vector((0.10, -0.13, 0.08)), q + Vector((0.115, -0.15, -0.02)), q + Vector((0.115, -0.14, -0.10))], [0.03, 0.024, 0.030], ring=7, samples=3, name='drip'), 'glue', HIPS, anchor=(0, 0.1, 1.0))


def raker(c):
    colors(c, **{**BIRD, 'fur': '#a87848', 'wing': '#875c34'}, denim='#5a7a4a', denim2='#4a663c', shirt='#e8d8b0', straw='#e6c67c', band='#b5403c', wood='#8a5a34', iron='#5a626e', l1=SQ['l1'], l2=SQ['l2'], l3=SQ['l3'], l4=SQ['l4'], scarf='#c9542e', boots='#5a4030')
    owl(c, '#c88a2c', big=1.02, tufts=0.0, chest=False); shirt(c, 'shirt', 1.28, 2.0); trousers(c, 'denim', 1.36, 'denim2'); sleeves(c, 'shirt', x1=0.90, cuff='denim2', puff=1.12); drape(c, -0.60, 0.60, 1.74, 1.34, 'denim', n=5, lift=0.04, flare=0.0); braces(c, 'denim2', 1.68, buttons='gold'); collar(c, 'scarf', 0.11, 1.96)
    hat(c, (0.0, 0.05, 2.94), [(0.40, -0.02), (0.78, -0.08), (0.79, -0.04), (0.42, 0.02), (0.36, 0.22), (0.22, 0.31), (0.02, 0.33)], 'straw', up=(0.06, 0.04, 1), band='band', bz=0.08, br=0.405, w=0.050)
    # leaves have settled where they liked: on the hat, on the shoulders, in the pocket
    for k, (x, y, z) in enumerate(((0.44, -0.30, 2.98), (-0.36, -0.42, 2.94), (0.10, -0.12, 3.27), (-0.50, 0.24, 2.97), (0.18, 0.50, 2.95))): lf(c, (x, y, z), (math.sin(k * 2.1), math.cos(k * 2.1), 0.15), Z, 0.26, REDS[(k + 1) % 4], HEAD, HA, ('maple', 'oak')[k % 2])
    for s, side in ((1, 'L'), (-1, 'R')): Bs, ans = shoulder(s, side); lf(c, (0.62 * s, 0.05, 2.10), (0.8 * s, -0.5, -0.1), Z, 0.28, REDS[2 if s > 0 else 1], Bs, ans, 'oak')
    p, n = torso(c, 0.0, 1.54, 0.10); N, u, v = frame(n); c.add(lay(outline([(-0.17, -0.12), (0.17, -0.12), (0.17, 0.09), (-0.17, 0.09)], 0.03, 'pocket'), p, u, v, n), 'denim2', TORSO, anchor=CHEST); [lf(c, p + u * 0.08 * (k - 1) + v * 0.03, v + u * 0.4 * (k - 1), n, 0.22, REDS[k + 1], TORSO, CHEST, 'beech') for k in range(3)]
    B, an = staff(c, -1, 'R', 0.10, 2.35, 0.034, 'wood', y=-0.17); o = Vector((-2.35, -0.17, 1.83)); c.add(sweep([o - Y * 0.36, o + Y * 0.36], 0.036, ring=8, samples=1, name='rake'), 'iron', B, anchor=an); [c.add(sweep([o + Y * (k - 4) * 0.085, o + Vector((-0.10, (k - 4) * 0.090, 0.03)), o + Vector((-0.17, (k - 4) * 0.092, 0.10))], [0.020, 0.018, 0.006], ring=6, samples=3, name='tooth'), 'iron', B, anchor=an) for k in range(9)]; lf(c, o + Vector((-0.10, 0.12, 0.02)), (-0.4, 0.6, 0.5), (-1, 0, 0), 0.26, 'l2', B, an)


def watch(c):
    colors(c, **{**BIRD, 'fur': '#8a7f9a', 'wing': '#6c6280', 'rim': '#554c68', 'face': '#ece6ea', 'light': '#dcd4e0'}, pj='#7fa3c9', pj2='#f2f4f8', cap='#7fa3c9', pom='#fbf8f0', star='#f2c94a', slip='#c0504a', belt='#4a3a2e', brass='#d9a93e', light2='#fff0b8', steel='#3a4048')
    owl(c, '#b8923a', big=1.08, tufts=0.0, lid='fur', cheeks=True, feet=False, chest=False); shirt(c, 'pj', 0.95, 2.0); trousers(c, 'pj', 1.16, 'pj2'); sleeves(c, 'pj', x1=1.16, cuff='pj2', puff=1.18); collar(c, 'pj2', 0.105, 1.96); t = trunk(c, 0.045)
    for k in range(9): a = (k - 4) * 0.36; c.add(sweep([t(a, z)[0] for z in (1.92, 1.62, 1.30, 1.02)], 0.020, flat=0.5, up=Vector((math.sin(a), -math.cos(a), 0)), ring=6, samples=3, name='stripe'), 'pj2', TORSO, anchor=CHEST)
    # the belt and the badge of a watchman, over pyjamas
    belt(c, 1.16, 0.070, 'belt', lift=0.07, flat=0.5); p, n = torso(c, 0, 1.16, 0.13); turned(c, p, n, [(0.12, 0), (0.125, 0.02), (0.11, 0.045), (0.01, 0.05)], 'brass', TORSO, CHEST, seg=18, name='buckle'); p, n = torso(c, 0.50, 1.62, 0.10); park.star5(c, p, n, 0.17, 'star', TORSO, CHEST)
    c.add(sweep([(0, 0.06, 2.86), (0.03, 0.08, 3.12), (0.18, 0.20, 3.36), (0.50, 0.30, 3.34), (0.76, 0.30, 3.04)], [0.56, 0.44, 0.28, 0.16, 0.06], ring=20, samples=6, name='cap'), 'cap', HEAD, anchor=HA); loop(c, [(math.cos(k / 28 * TAU) * 0.565, 0.05 + math.sin(k / 28 * TAU) * 0.500, 2.86 + 0.10 * math.sin(k / 28 * TAU)) for k in range(28)], 0.078, 'pom', HEAD, HA, ring=9, name='brim'); ball_at(c, (0.80, 0.30, 2.94), 0.130, 'pom', HEAD, name='pom', anchor=HA, seg=13, rings=9)
    for k in range(7): a = k * 0.9 - 0.6; park.star5(c, Vector((math.sin(a) * 0.52, 0.07 - math.cos(a) * 0.49, 3.02 + 0.06 * (k % 2))), Vector((math.sin(a), -math.cos(a), 0.45)), 0.065, 'star', HEAD, HA, 0.02)
    for s, side in ((1, 'L'), (-1, 'R')):   # slippers with noses
        ball_at(c, (0.36 * s, -0.10, 0.11), 0.24, 'slip', 'near:Foot.' + side, (0.92, 1.45, 0.52), 'slipper', seg=16, rings=9); ball_at(c, (0.36 * s, -0.42, 0.20), 0.085, 'pom', 'near:Foot.' + side, name='pom', seg=10, rings=7)
    # the lantern: it is the middle of the day
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.20, 1.83)); d = -UPR; put(c.add(torus(0.10, 0.018, 'ring', seg=16, ring=6), 'steel', B, anchor=an), o + d * 0.06, Y); q = o + d * 0.18; turned(c, q, d, [(0.03, 0), (0.13, 0.06), (0.14, 0.09)], 'steel', B, an, seg=14, name='lid'); turned(c, q + d * 0.09, d, [(0.095, 0), (0.105, 0.05), (0.105, 0.20), (0.095, 0.25)], 'light2', B, an, seg=14, name='glass', sharp=70); turned(c, q + d * 0.33, d, [(0.14, 0), (0.14, 0.05), (0.10, 0.08)], 'steel', B, an, seg=14, name='base'); w = d.cross(Y).normalized(); [c.add(sweep([q + d * 0.08 + (w * math.cos(a) + Y * math.sin(a)) * 0.122, q + d * 0.34 + (w * math.cos(a) + Y * math.sin(a)) * 0.122], 0.013, ring=5, samples=1, name='bar'), 'steel', B, anchor=an) for a in (0.4, 1.97, 3.54, 5.11)]


def big_quill(c, o, u, L, bind, anchor, vane='vane', vane2='vane2', nib='gold', w=0.17):
    """A pen as long as a goose: shaft, vanes, a golden nib."""
    o, u = Vector(o), Vector(u).normalized(); v = Y.cross(u).normalized(); c.add(sweep([o - u * L * 0.30, o + u * L * 0.30, o + u * L * 0.86 + v * 0.04], [0.020, 0.030, 0.008], ring=7, samples=3, name='shaft'), 'white', bind, anchor=anchor); c.add(sweep([o - u * L * 0.30, o - u * L * 0.40], [0.034, 0.003], ring=6, samples=1, name='nib'), nib, bind, anchor=anchor)
    for g, col in ((1, vane), (-1, vane2)):
        for k in range(9): t = 0.18 + 0.075 * k; p = o + u * L * t + v * 0.04 * t; q = w * (0.75 + 0.55 * math.sin(math.pi * (k + 1) / 10)); c.add(sweep([p, p + v * g * q * 0.55 + u * q * 0.45, p + v * g * q * 0.80 + u * q * 1.15], [0.030, 0.052, 0.008], flat=0.22, up=FRONT, ring=7, samples=3, name='barb'), col, bind, anchor=anchor)


def scribe(c):
    colors(c, **{**BIRD, 'fur': '#5a6a8a', 'wing': '#43516e', 'rim': '#354159', 'face': '#e6e4dc', 'light': '#c4cad6'}, smock='#e8e0cc', smock2='#d6ccb2', ink='#1f2f66', ink2='#2f4a94', beret='#2a3358', trousers='#4a4a58', vane='#f6f2e6', vane2='#dfe4ee', white='#fbf8f0', glass='#9fc4d4', cork='#b58a5a', page='#fbf2da')
    owl(c, '#e0a030', big=1.04, tufts=0.34, brow='rim', wingtip='ink', chest=False); shirt(c, 'smock', 1.0, 2.0); trousers(c, 'trousers', 1.12); drape(c, -math.pi, math.pi, 1.40, 0.74, 'smock', 'smock2', n=20, lift=0.04, flare=0.16, bind=BACKB, anchor=(0, 0.1, 1.1)); sleeves(c, 'smock', x1=1.10, cuff='ink', puff=1.26); bow_tie(c, (0, -0.55, 1.90), (0, -1, 0.05), 0.24, 'ink2', NECK, NK, knot='ink')
    c.add(sweep([(0.04, 0.04, 2.90), (0.06, 0.04, 2.99), (0.10, 0.05, 3.10), (0.12, 0.05, 3.16)], [0.44, 0.60, 0.44, 0.02], ring=22, samples=4, name='beret'), 'beret', HEAD, anchor=HA); c.add(sweep([(0.12, 0.05, 3.14), (0.14, 0.05, 3.24)], [0.03, 0.022], ring=7, samples=1, name='stalk'), 'beret', HEAD, anchor=HA)
    for k in range(11): a = (rnd(k, 3) - 0.5) * 2.6; z = 0.95 + 0.85 * rnd(k, 5); p, n = torso(c, a, z, 0.075 if z > 1.35 else 0.13); ball_at(c, p, 0.05 + 0.06 * rnd(k, 7), 'ink' if k % 2 else 'ink2', TORSO if z > 1.3 else HIPS, (1, 1 + 0.4 * rnd(k, 8), 0.16), 'blot', anchor=CHEST if z > 1.3 else (0, 0.1, 1.0), seg=10, rings=5, d=n)
    f = ell((0, 0.05, 2.47), (0.62, 0.53, 0.52)); [disc(c, f, a, e, r, r, 'ink', HEAD, HA, lift=0.036, n=12, m=2) for a, e, r in ((0.80, -0.34, 0.075), (0.93, -0.22, 0.045), (-0.30, 0.42, 0.05))]
    B, an = arm(-1, 'R'); big_quill(c, (-1.74, -0.24, 1.83), UPR, 1.25, B, an); q, n = torso(c, 1.20, 1.02, 0.26); turned(c, q - Z * 0.17, Z, [(0.13, 0), (0.16, 0.03), (0.16, 0.16), (0.08, 0.21), (0.08, 0.27), (0.10, 0.29), (0.01, 0.29)], 'ink', HIPS, (0, 0.1, 1.0), seg=18, name='inkwell'); turned(c, q + Z * 0.11, Z, [(0.075, 0), (0.08, 0.07), (0.01, 0.08)], 'cork', HIPS, (0, 0.1, 1.0), seg=12, name='cork')


def warden(c):
    colors(c, **{**BIRD, 'fur': '#efe8dc', 'wing': '#d2c8b8', 'rim': '#a89c8c', 'face': '#fffdf8', 'light': '#c9beac', 'beak': '#d9a24a'}, gown='#24406e', gown2='#1a2f54', lace='#fbf6ea', ribbon='#c22f3a', ribbon2='#9a2230', gem='#c22f3a', vane='#fbf8f0', vane2='#e8d8b0', white='#fffaf0', page='#fbf2da', cover='#7a2c26', silver='#d7dde6')
    f = owl(c, '#e8a22c', big=1.12, head=1.08, tufts=0.60, brow='rim', lash=True, tail=1.3, chest=False); shirt(c, 'gown', 0.55, 2.0); sleeves(c, 'gown', x1=1.16, cuff='gold', puff=1.24); skirt(c, 'gown', 'gown2', z0=1.26, z1=0.22, flare=0.46, n=24); cape(c, 1.98, 0.50, 1.35, 0.52, 'gown2', 'ribbon2', drop=0.34, hem='gold', hemr=0.042); belt(c, 1.24, 0.060, 'gold', lift=0.05)
    # a ruff of paper, as starched as she is
    r = Vector((0, 0.06, 1.99)); m = 35; VV = [r + Vector((math.sin(a), -math.cos(a), -0.10)) * 0.70 for a in [i / (m - 1) * TAU for i in range(m)]]; pleats(c, r, VV, Z, 0.055, [(0.86, 'lace'), (1.0, 'gold')], 'page', NECK, NK, inner=0.45)
    # she is the bookmark: a red ribbon from her collar down to the page, with a tassel at the end
    w = [torso(c, 0, z, 0.10 + 0.05 * (1.85 - z))[0] for z in (1.84, 1.55, 1.24)] + [Vector((0, -0.86, 0.80)), Vector((0.03, -0.98, 0.34))]; c.add(sweep(w, [0.13, 0.13, 0.13, 0.135, 0.14], flat=0.12, up=FRONT, ring=8, samples=5, name='ribbon'), 'ribbon', 'near:Torso,Abdomen,Hips', anchor=(0, -0.1, 1.2)); [c.add(sweep([w[-1] + Vector((0.035 * (k - 3), 0, 0.02)), w[-1] + Vector((0.050 * (k - 3), -0.02, -0.18))], [0.018, 0.024], ring=5, samples=1, name='tassel'), 'gold', HIPS, anchor=(0, 0.1, 1.0)) for k in range(7)]; [c.add(sweep([p + Vector((0.115 * s, -0.012, 0)) for p in w], 0.010, ring=5, samples=5, name='edge'), 'gold', 'near:Torso,Abdomen,Hips', anchor=(0, -0.1, 1.2)) for s in (1, -1)]
    q = torso(c, 0, 1.80, 0.16)[0]; turned(c, q, (0, -1, 0.15), [(0.15, 0), (0.155, 0.03), (0.12, 0.055), (0.01, 0.055)], 'gold', NECK, NK, seg=20, name='brooch'); ball_at(c, q + FRONT * 0.055, 0.095, 'gem', NECK, (1, 1, 0.5), 'gem', anchor=NK, seg=12, rings=7, d=FRONT)
    # half-moon glasses, a small gold crown
    for s in (1, -1): p = Vector((0.262 * s, -0.700, 2.500)); c.add(sweep([p + Vector((math.cos(a) * 0.165, 0.045 * abs(math.cos(a)) , math.sin(a) * 0.150)) for a in [math.pi + k / 10 * math.pi for k in range(11)]], 0.016, ring=6, samples=1, name='glasses'), 'gold', HEAD); c.add(sweep([p + X * 0.165, p - X * 0.165], 0.012, ring=5, samples=1, name='glasses'), 'gold', HEAD)
    c.add(sweep([(-0.10, -0.695, 2.50), (0, -0.715, 2.53), (0.10, -0.695, 2.50)], 0.013, ring=5, samples=4, name='bridge'), 'gold', HEAD)
    at = Vector((0, 0.06, 2.98)); put(c.add(torus(0.40, 0.040, 'band', seg=30, ring=7), 'gold', HEAD, anchor=HA), at, (0, 0.08, 1))
    for k in range(9): a = k / 9 * TAU; o = at + Vector((math.sin(a) * 0.40, -math.cos(a) * 0.40, 0.02 - 0.03 * math.cos(a))); d = Vector((math.sin(a) * 0.22, -math.cos(a) * 0.22, 1)).normalized(); L = 0.40 if k == 0 else 0.27; c.add(sweep([o - d * 0.04, o + d * L * 0.45, o + d * L], [0.125, 0.075, 0.012], flat=0.30, up=Vector((math.sin(a), -math.cos(a), 0)), ring=10, samples=3, name='point'), 'gold', HEAD, anchor=HA); ball_at(c, o + d * (L + 0.02), 0.050 if k == 0 else 0.038, 'gem' if k % 3 == 0 else 'page', HEAD, (1, 1, 1), 'pearl', anchor=HA, seg=10, rings=6)
    ball_at(c, at + Vector((0, -0.425, 0.10)), 0.062, 'gem', HEAD, (1, 1.25, 0.5), 'gem', anchor=HA, seg=12, rings=7, d=FRONT)
    # the last page under one wing, the pen in the other
    B, an = arm(-1, 'R'); big_quill(c, (-1.76, -0.24, 1.83), UPR, 1.75, B, an, w=0.24); B, an = arm(1, 'L'); book(c, (1.46, -0.26, 1.72), (0, -1, 0), (1, 0, 0), (0, 0, 1), 0.46, 0.60, 0.16, 'cover', B, an)


DESIGNS = {'owl-' + f.__name__: ('mon-big-frog', 'big', f) for f in (lender, healer, trader, elder, tea, kid, binder, raker, watch, scribe, warden)}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
