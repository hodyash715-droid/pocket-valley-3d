"""The raccoons of Merrymoor (data/folk.ts): people of the park built like the creatures, in clothes. Same usage as park.py."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import park
from castles import *
from moles import front, belt, drape, strap, braces, trousers, shirt, sleeves, hat, staff, specs
from goats import collar, skirt
from park import ell, trunk, disc, button, cape, bow_tie, top_hat, star5, curl, bell, spool, yarn_ball, thread

FUR = dict(fur='#8b8a92', mask='#2c2a33', white='#f3f0ea', paw='#37343e', nose='#1f1c24', dark='#221f28', cheek='#e79a90', inner='#c9a6a4', gold='#e8b33a')


def coon(c, iris='#5a3a22', big=1.0, head=1.0, eye=0.128, brow=False, lid=None, cheeks=True, tail=1.0, ears=1.0, snout=1.0, paws='paw', whisk='white', slim=0.92, tuft=True, old=False):
    """The raccoon itself: a black mask, white brows, round ears, nimble dark hands and a tail in rings."""
    frog_base(c, 'fur', None, wide=slim); c.trunk_cells = None; c.belly = (0.53 * big * slim / 0.92, 0.38 * big, 0.60); c.recolor('paw', fn=lambda p, i: p.z < 0.24); c.scale((1.08 * big, 1.10 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='fur', r=0.205, paw=0.20, foot='paw')
    b = head; ce = Vector((0, 0.04, 2.46)); rad = (0.57 * b, 0.50 * b, 0.465 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=26, rings=16); f = ell(ce, rad); y = lambda t: -0.24 - t * 0.52 * b * snout
    for s in (1, -1):
        disc(c, f, 0.50 * s, 0.34, 0.60, 0.34, 'white', HEAD, HA, lift=0.010); disc(c, f, 0.62 * s, 0.02, 0.66, 0.36, 'mask', HEAD, HA, lift=0.016 + 0.002 * s); disc(c, f, 0.70 * s, -0.42, 0.58, 0.26, 'white', HEAD, HA, lift=0.012)
        for k in range(3): p, n = f(1.32 * s, -0.10 - 0.20 * k); curl(c, [p - n * 0.05, p + n * 0.10 - Z * 0.04, p + n * 0.20 - Z * (0.12 + 0.05 * k) + Y * 0.05], 0.105, 'white' if k else 'fur', HEAD, HA, up=(0, -1, 0.2))
        e = Vector((0.40 * s * b, 0.05, 2.80)); d = Vector((0.50 * s, -0.30, 0.80)).normalized(); R = 0.185 * b * ears; ball_at(c, e + d * 0.02, R, 'white', HEAD, (1, 1, 0.40), 'ear', anchor=HA, seg=16, rings=9, d=(0.35 * s, -1, 0.35)); ball_at(c, e + d * 0.01 + Y * 0.035, R * 0.97, 'fur', HEAD, (1, 1, 0.42), 'ear', anchor=HA, seg=16, rings=9, d=(0.35 * s, -1, 0.35)); ball_at(c, e + d * 0.0 + Vector((0.35 * s, -1, 0.35)).normalized() * 0.040, R * 0.70, 'inner', HEAD, (1, 1, 0.36), 'ear_in', anchor=HA, seg=14, rings=7, d=(0.35 * s, -1, 0.35))
    c.add(sweep([(0, y(-0.1), 2.38), (0, y(0.45), 2.33), (0, y(0.92), 2.325)], [0.30 * b, 0.215 * b, 0.135 * b], flat=0.90, up=Z, ring=16, samples=5, name='snout'), 'white', HEAD); c.add(sweep([(0, -0.44 * b, 2.66), (0, y(0.35), 2.52), (0, y(0.88), 2.425)], [0.050, 0.085 * b, 0.060 * b], flat=0.5, up=(0, -0.4, 1), ring=9, samples=5, name='stripe'), 'mask', HEAD); ball_at(c, (0, y(1.06), 2.400), 0.092 * b, 'nose', HEAD, (1.25, 0.80, 0.85), 'nose', seg=14, rings=9)
    for s in (1, -1):
        ball_at(c, (0.085 * s * b, y(0.88), 2.285), 0.115 * b, 'white', HEAD, (0.95, 0.95, 0.80), 'jowl', seg=13, rings=8); c.add(sweep([(0, y(1.10), 2.335), (0.055 * s, y(1.06), 2.250), (0.16 * s * b, y(0.80), 2.225)], [0.012, 0.018, 0.006], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        for k in range(3): p = Vector((0.13 * s * b, y(0.92), 2.30 - 0.03 * k)); c.add(sweep([p, p + Vector((0.20 * s, -0.01, 0.05 - 0.05 * k)), p + Vector((0.38 * s, 0.06, 0.05 - 0.10 * k))], [0.010, 0.008, 0.003], ring=4, samples=2, name='whisker'), whisk, HEAD)
        if cheeks: p, n = f(0.90 * s, -0.40); ball_at(c, p, 0.085, 'cheek', HEAD, (1.15, 0.85, 0.34), 'cheek', d=n)
        if brow: c.add(sweep([(0.09 * s, -0.49 * b, 2.725), (0.24 * s, -0.47 * b, 2.805), (0.44 * s, -0.32 * b, 2.76)], [0.032, 0.066 if old else 0.050, 0.014], flat=0.65, up=FRONT, ring=8, name='brow'), 'white', HEAD)
    if tuft:
        for k in range(3): curl(c, [(0.07 * (k - 1), -0.02, 2.88), (0.12 * (k - 1), -0.08, 3.03), (0.20 * (k - 1), -0.05, 3.10)], 0.06, 'fur', HEAD, HA, up=FRONT)
    new_eyes(c, (0.225 * b, -0.470 * b, 2.555), eye, 0.32, iris, big=0.90, lid=lid)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); ball_at(c, (1.70 * s, 0.14, 1.83), 0.205, paws, B, (1.0, 0.62, 1.0), 'palm', anchor=an, seg=14, rings=9)
        for k in range(4): a = (k - 1.3) * 0.46; d = Vector((math.cos(a) * s, -0.10, math.sin(a))); p = Vector((1.70 * s, 0.13, 1.83)) + d * 0.15; c.add(sweep([p, p + d * 0.15, p + d * 0.24 - Y * 0.05], [0.058, 0.052, 0.022], ring=8, samples=3, name='finger'), paws, B, anchor=an)
        for k in range(4): a = (k - 1.5) * 0.36; d = Vector((math.sin(a) + 0.10 * s, -math.cos(a), 0)).normalized(); p = Vector((0.35 * s, -0.10, 0.08)); c.add(sweep([p, p + d * 0.20, p + d * 0.28 - Z * 0.02], [0.085, 0.066, 0.02], flat=0.8, up=Z, ring=8, samples=2, name='toe'), 'paw', 'near:Foot.' + side)
    if tail:
        P = [(0, 0.40, 0.95), (0.18, 0.40 + 0.38 * tail, 0.68), (0.42, 0.40 + 0.72 * tail, 0.74), (0.50, 0.40 + 0.90 * tail, 1.10 + 0.16 * tail), (0.34, 0.40 + 0.86 * tail, 1.30 + 0.50 * tail)]; path = [q for _, q in spline(P, 12)]; m = len(path) - 1; n = 8; w = lambda t: 0.10 + 0.125 * math.sin(math.pi * min(1, t * 0.86 + 0.06)) * tail ** 0.5
        for k in range(n):
            i0, i1 = int(m * k / n), int(m * (k + 1) / n); seg = path[i0:i1 + 1]; r = [w(i / m) * (1.05 if 0 < i - i0 < i1 - i0 else 0.99) for i in range(i0, i1 + 1)]
            if k == n - 1: r[-1] = 0.03
            c.add(sweep(seg, r, ring=13, samples=1, name='tail'), 'mask' if k % 2 else 'fur', HIPS, anchor=HIP)
    return ce, rad


def tail_coat(c, color, lining, lapel=None, z1=0.72, buttons='gold', half=0.42, tails=0.34, trim=None):
    """A coat that is open in front and ends in two long tails behind."""
    for s in (1, -1): drape(c, half * s, math.pi * 0.62 * s, 1.95, 1.12, color, n=5, lift=0.045, flare=0.03, bind=BACKB); drape(c, math.pi * 0.62 * s, (math.pi - 0.04) * s, 1.95, z1, color, n=4, lift=0.05, flare=tails, bind=BACKB, hang=0.10)
    t = trunk(c, 0.10)
    for s in (1, -1):
        c.add(sweep([t(a * s, z)[0] for a, z in ((0.55, 1.98), (half * 0.82, 1.74), (half * 0.86, 1.44), (half * 1.05, 1.16))], [0.085, 0.120, 0.075, 0.030], flat=0.34, up=FRONT, ring=9, samples=5, name='lapel'), lapel or lining, TORSO, anchor=CHEST)
        if buttons:
            for k in range(3): p, n = t((half * 1.25 + 0.03 * k) * s, 1.56 - 0.16 * k); ball_at(c, p + n * 0.0, 0.044, buttons, TORSO, (1, 1, 0.6), 'button', anchor=CHEST, seg=10, rings=6, d=n)
        if trim: c.add(sweep([t(a * s, z)[0] for a, z in ((half * 1.05, 1.12), (0.9, 1.10), (1.6, 1.12))], 0.026, ring=6, samples=4, name='trim'), trim, BACKB, anchor=AN)


def gloves(c, color='glove'):
    for s, side in ((1, 'L'), (-1, 'R')): B, an = arm(s, side); c.add(sweep([(1.34 * s, 0.17, 1.83), (1.56 * s, 0.16, 1.83)], [0.225, 0.215], ring=16, samples=1, name='glove'), color, B, anchor=an); put(c.add(torus(0.225, 0.034, 'cuff', seg=18, ring=6), color, B, anchor=an), (1.34 * s, 0.17, 1.83), X)


def boots(c, color='boots', trim=None, h=0.46):
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:Foot.%s,LowerLeg.%s' % (side, side); c.add(sweep([(0.35 * s, 0.06, 0.08), (0.36 * s, 0.05, 0.26), (0.34 * s, 0.07, h)], [0.205, 0.190, 0.215], ring=16, samples=3, name='boot'), color, B); ball_at(c, (0.36 * s, -0.13, 0.12), 0.235, color, 'near:Foot.' + side, (0.90, 1.35, 0.56), 'boot', seg=16, rings=9)
        if trim: put(c.add(torus(0.215, 0.034, 'rim', seg=18, ring=6), trim, B), (0.34 * s, 0.07, h), Z)


def moustache(c, color, L=0.42, r=0.066, b=1.0, up=0.14, y=-0.80):
    for s in (1, -1): c.add(sweep([(0.03 * s, y, 2.31), (L * 0.42 * s, y + 0.02, 2.24), (L * 0.88 * s, y + 0.12, 2.26), (L * 1.08 * s, y + 0.16, 2.26 + up), (L * 0.88 * s, y + 0.15, 2.29 + up)], [r * 0.7, r, r * 0.72, r * 0.42, 0.010], ring=9, samples=6, name='moustache'), color, HEAD)


def usher(c):
    colors(c, **FUR, coat='#a62a34', coat2='#8c2029', shirt='#f7f0e2', trousers='#33303c', glove='#fbf8f0', cap='#a62a34', bow='#2c2a33', ticket='#f2dca0', light='#fff0b8', steel='#b9c2cc')
    coon(c, '#6a4a1e', paws='glove', tuft=False); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'coat', x1=1.26, cuff='gold', puff=1.06); trousers(c, 'trousers', 1.16); tail_coat(c, 'coat', 'coat2', trim='gold'); bow_tie(c, (0, -0.52, 1.93), (0, -1, 0.05), 0.20, 'bow', NECK, NK, knot='bow'); gloves(c)
    hat(c, (0.10, 0.02, 2.88), [(0.30, -0.06), (0.32, 0.0), (0.32, 0.20), (0.29, 0.24), (0.02, 0.25)], 'cap', up=(0.22, -0.02, 1), band='gold', bz=0.03, br=0.325, w=0.032); ball_at(c, (0.155, 0.02, 3.14), 0.050, 'gold', HEAD, name='button', anchor=HA, seg=10, rings=7); c.add(sweep([(0.42, -0.06, 2.88), (0.52, -0.28, 2.50), (0.30, -0.52, 2.13), (0, -0.56, 2.08), (-0.30, -0.52, 2.13), (-0.44, -0.28, 2.50), (-0.24, -0.06, 2.90)], 0.012, ring=5, samples=5, name='cord'), 'gold', HEAD, anchor=HA)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); turned(c, (0.60 * s, 0.15, 2.04), (0.30 * s, 0, 1), [(0.24, 0), (0.25, 0.04), (0.02, 0.07)], 'gold', B, an, seg=18, name='epaulette')
        for k in range(12): a = k / 12 * TAU; p = Vector((0.60 * s + 0.23 * math.cos(a), 0.15 + 0.23 * math.sin(a), 2.03)); c.add(sweep([p, p - Z * 0.12 + Vector((0.02 * math.cos(a), 0.02 * math.sin(a), 0))], [0.018, 0.024], ring=5, samples=1, name='fringe'), 'gold', B, anchor=an)
    # a torch in one hand, a roll of tickets on the belt
    B, an = arm(-1, 'R'); o = Vector((-1.74, -0.06, 1.83)); c.add(sweep([o + Y * 0.16, o - Y * 0.26], 0.060, ring=12, samples=1, name='torch'), 'dark', B, anchor=an); turned(c, o - Y * 0.24, (0, -1, 0), [(0.065, 0), (0.115, 0.10), (0.125, 0.18), (0.10, 0.18)], 'steel', B, an, seg=16, name='torch'); ball_at(c, o - Y * 0.42, 0.098, 'light', B, (1, 1, 0.35), 'light', anchor=an, seg=12, rings=6, d=FRONT)
    q, n = torso(c, 1.10, 1.06, 0.20); turned(c, q - n * 0.07, n, [(0.15, 0), (0.15, 0.13), (0.05, 0.13), (0.05, 0.10)], 'ticket', HIPS, (0, 0.1, 1.0), seg=20, name='roll'); c.add(sweep([q + Vector((0, -0.10, -0.12)), q + Vector((0.02, -0.12, -0.34)), q + Vector((0.05, -0.05, -0.52))], [0.06, 0.06, 0.06], flat=0.10, up=n, ring=6, samples=3, name='ticket'), 'ticket', HIPS, anchor=(0, 0.1, 1.0))


def healer(c):
    colors(c, **{**FUR, 'fur': '#a5866c', 'mask': '#4a342c'}, dress='#e2788a', dress2='#fbf1e8', apron='#fbf8f0', apron2='#ece5d8', cross='#d23c48', lolly='#e8435a', lolly2='#fff3e6', stick='#f3e6cc')
    coon(c, '#6b4a2a', tuft=False); shirt(c, 'dress', 0.55, 2.05); sleeves(c, 'dress', x1=0.98, cuff='apron', puff=1.18); skirt(c, 'dress', 'dress2', flare=0.30, n=20); drape(c, -0.85, 0.85, 1.24, 0.62, 'apron', 'apron2', n=8, lift=0.075, flare=0.28, bind=HIPS, anchor=(0, 0.1, 1.0)); drape(c, -0.58, 0.58, 1.80, 1.22, 'apron', n=5, lift=0.045, flare=0.02); belt(c, 1.24, 0.052, 'apron2', lift=0.06); braces(c, 'apron', 1.72, buttons=None); collar(c, 'apron', 0.105, 1.98)
    p, n = torso(c, 0, 1.55, 0.115); N, u, v = frame(n); [c.add(sweep([p - d * 0.13, p + d * 0.13], 0.045, flat=0.5, up=n, ring=8, samples=1, name='cross'), 'cross', TORSO, anchor=CHEST) for d in (u, v)]
    hat(c, (0, 0.02, 2.88), [(0.30, -0.05), (0.33, 0.0), (0.36, 0.17), (0.02, 0.21)], 'apron', up=(0, 0.02, 1), band='apron2', bz=0.02, br=0.335, w=0.034); [c.add(sweep([Vector((0, -0.325, 2.98)) - d * 0.075, Vector((0, -0.325, 2.98)) + d * 0.075], 0.026, flat=0.6, up=FRONT, ring=7, samples=1, name='cross'), 'cross', HEAD, anchor=HA) for d in (X, Z)]
    # the medicine: a lollipop as big as a plate
    B, an = arm(-1, 'R'); c.add(sweep([(-2.05, -0.10, 1.83), (-1.70, -0.14, 1.83), (-0.86, -0.42, 1.83)], 0.028, ring=8, samples=3, name='stick'), 'stick', B, anchor=an); o = Vector((-0.66, -0.50, 1.83)); turned(c, o + Y * 0.04, (0, -1, 0), [(0.25, 0), (0.27, 0.04), (0.25, 0.08), (0.01, 0.085)], 'lolly2', B, an, seg=24, name='lolly')
    for g in range(3): c.add(sweep([o + Vector((math.cos(g * TAU / 3 + t * 3.6), 0, math.sin(g * TAU / 3 + t * 3.6))) * (0.03 + 0.215 * t) - Y * 0.045 for t in [k / 10 for k in range(11)]], lambda t: 0.018 + 0.026 * t, flat=0.5, up=FRONT, ring=7, samples=2, name='swirl'), 'lolly', B, anchor=an)


def trader(c):
    colors(c, **{**FUR, 'fur': '#6f6a70'}, coat='#e8d9b4', stripe='#b5403c', vest='#2f7f6e', shirt='#fbf5e8', trousers='#5a5048', straw='#e8cc84', band='#b5403c', glass='#dfeef2', bow='#2f7f6e', wood='#8a5a34', moust='#3a333a', gem='#3f86c0')
    coon(c, '#4a6a3a', big=1.04, brow=True, tuft=False); shirt(c, 'vest', 1.0, 2.05); sleeves(c, 'coat', x1=1.24, cuff='stripe', puff=1.08); trousers(c, 'trousers', 1.14); t = trunk(c, 0.012)
    for s in (1, -1): drape(c, 0.46 * s, math.pi * s, 1.94, 0.92, 'coat', 'stripe', n=9, lift=0.045, flare=0.12, bind=BACKB, hang=0.05)
    for k in range(4): p, n = t(0, 1.70 - 0.15 * k); ball_at(c, p + n * 0.02, 0.034, 'gold', TORSO, (1, 1, 0.5), 'button', anchor=CHEST, seg=9, rings=5, d=n)
    bow_tie(c, (0, -0.52, 1.94), (0, -1, 0.05), 0.21, 'stripe', NECK, NK, knot='stripe'); moustache(c, 'moust', 0.38, 0.055, up=0.16)
    hat(c, (0.05, 0.04, 2.90), [(0.32, -0.02), (0.60, -0.04), (0.61, 0.0), (0.36, 0.02), (0.345, 0.20), (0.02, 0.22)], 'straw', up=(0.10, 0.03, 1), band='band', bz=0.09, br=0.350, w=0.050)
    # watches on both sleeves, and a tray of things nobody asks about
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for k in range(3): x = (1.32 + 0.0 * k) * s if False else (1.04 + 0.13 * k) * s; put(c.add(torus(0.262, 0.026, 'strap', seg=18, ring=6), 'wood', B, anchor=an), (x, 0.17, 1.83), X); ball_at(c, (x, -0.095, 1.83), 0.062, 'gold', B, (1, 1, 0.45), 'watch', anchor=an, seg=12, rings=6, d=FRONT); ball_at(c, (x, -0.112, 1.83), 0.046, 'glass', B, (1, 1, 0.45), 'dial', anchor=an, seg=10, rings=5, d=FRONT)
    c.add(put(block(0.40, 0.20, 0.10, 'tray'), (0, -0.66, 1.16)), 'wood', TORSO, anchor=CHEST)
    for k, (x, y, col) in enumerate(((-0.26, -0.70, 'gem'), (-0.10, -0.62, 'gold'), (0.06, -0.72, 'stripe'), (0.22, -0.62, 'glass'), (0.30, -0.76, 'vest'))): ball_at(c, (x, y, 1.305), 0.060, col, TORSO, name='trinket', anchor=CHEST, seg=10, rings=7)
    for s in (1, -1): c.add(sweep([(0.38 * s, -0.62, 1.24), (0.44 * s, -0.46, 1.60), (0.36 * s, -0.16, 2.02)], 0.030, flat=0.4, up=FRONT, ring=7, samples=4, name='strap'), 'wood', TORSO, anchor=CHEST)


def elder(c):
    colors(c, **{**FUR, 'fur': '#c4c2c4', 'mask': '#6e6a72', 'paw': '#5c5862'}, coat='#7d5a3e', coat2='#6a4a32', shirt='#efe6d2', trousers='#5b5f58', cap='#6c7a5e', ticket='#efd28a', wood='#7a5230', scarf='#b5503c', steel='#c9b06a')
    coon(c, '#6a7a8a', brow=True, old=True, cheeks=False, tuft=False, tail=0.9); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'coat', x1=1.22, cuff='coat2', puff=1.10); trousers(c, 'trousers', 1.16)
    for s in (1, -1): drape(c, 0.34 * s, math.pi * s, 1.94, 1.02, 'coat', 'coat2', n=9, lift=0.045, flare=0.06, bind=BACKB, hang=0.04)
    t = trunk(c, 0.055); [button(c, t(0.30, 1.66 - 0.19 * k)[0], t(0.30, 1.66 - 0.19 * k)[1], 0.050, 'steel', TORSO, CHEST, th='dark') for k in range(3)]; moustache(c, 'white', 0.40, 0.085, up=0.02)
    for k in range(5): x = (k - 2) * 0.07; c.add(sweep([(x, -0.62, 2.19), (x * 1.3, -0.68, 2.00), (x * 0.8, -0.64, 1.80 + 0.05 * abs(k - 2))], [0.060, 0.062, 0.010], ring=8, samples=4, name='beard'), 'white', HEAD)
    collar(c, 'scarf', 0.115, 1.98); hat(c, (0, 0.08, 2.86), [(0.42, -0.06), (0.47, 0.0), (0.44, 0.12), (0.28, 0.21), (0.02, 0.23)], 'cap', up=(0, 0.06, 1)); c.add(sweep([(0, -0.30, 2.86), (0, -0.50, 2.87), (0, -0.62, 2.83)], [0.32, 0.30, 0.14], flat=0.16, up=UP, ring=13, samples=4, name='peak'), 'cap', HEAD, anchor=HA)
    c.add(lay(outline([(-0.11, -0.065), (0.11, -0.065), (0.11, 0.065), (-0.11, 0.065)], 0.016, 'ticket'), (0.24, -0.33, 3.00), Vector((0.80, -0.60, 0.15)).normalized() * -1, Vector((-0.1, 0.1, 1)).normalized(), Vector((0.55, -0.80, 0.18)).normalized()), 'ticket', HEAD, anchor=HA)
    B, an = staff(c, 1, 'L', 0.72, 2.42, 0.040, 'wood', y=-0.17); c.add(sweep([(0.72, -0.17, 1.83), (0.60, -0.18, 1.84), (0.55, -0.28, 1.85), (0.62, -0.38, 1.86)], [0.042, 0.046, 0.046, 0.036], ring=9, samples=5, name='crook'), 'wood', B, anchor=an); specs(c, 0.135, 'steel', x=0.235, y=-0.600, z=2.560)


def popcorn(c):
    colors(c, **{**FUR, 'fur': '#a08a72', 'mask': '#4b3b34'}, red='#cf3a40', white2='#fbf6ea', shirt='#fbf6ea', trousers='#4a5a78', corn='#fff3c4', corn2='#f6d77a', bow='#cf3a40')
    coon(c, '#6a4a1e', big=1.16, tuft=False); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'shirt', x1=0.96, cuff='red', puff=1.14); trousers(c, 'trousers', 1.18); drape(c, -0.95, 0.95, 1.66, 0.60, 'white2', 'red', n=11, lift=0.06, flare=0.16, bind=BACKB, hang=0.05); belt(c, 1.24, 0.045, 'red', lift=0.10); braces(c, 'red', 1.66, buttons='gold'); bow_tie(c, (0, -0.56, 1.93), (0, -1, 0.05), 0.21, 'bow', NECK, NK, knot='bow')
    # a paper boat of a hat, full
    c.add(sweep([(0, -0.40, 2.92), (0, 0.05, 2.90), (0, 0.46, 2.92)], [0.03, 0.30, 0.03], flat=0.55, up=UP, ring=12, samples=6, name='hat'), 'white2', HEAD, anchor=HA); loop(c, [(math.sin(k / 24 * TAU) * 0.315, 0.04 - math.cos(k / 24 * TAU) * 0.40, 2.90 + 0.02 * math.cos(k / 12 * TAU)) for k in range(24)], 0.040, 'red', HEAD, HA, ring=7, name='band')
    corn = lambda o, R, n, B, an: [ball_at(c, Vector(o) + Vector((R * math.sqrt((k + 0.5) / n) * math.cos(k * 2.4), R * math.sqrt((k + 0.5) / n) * math.sin(k * 2.4), 0.05 * rnd(k, 3) + R * 0.55 * (1 - (k + 0.5) / n))), 0.062 * (0.85 + 0.4 * rnd(k, 1)), 'corn' if k % 3 else 'corn2', B, name='corn', anchor=an, seg=7, rings=5) for k in range(n)]
    corn((0, 0.04, 3.02), 0.24, 16, HEAD, HA)
    # a striped tub under one arm
    o = Vector((0.36, -0.68, 1.20)); [c.add(sweep([o + Vector((math.cos(k / 12 * TAU), math.sin(k / 12 * TAU), 0)) * 0.16, o + Vector((math.cos(k / 12 * TAU) * 0.225, math.sin(k / 12 * TAU) * 0.225, 0.42))], [0.046, 0.064], flat=0.35, up=(math.cos(k / 12 * TAU), math.sin(k / 12 * TAU), 0), ring=7, samples=1, name='tub'), 'red' if k % 2 else 'white2', TORSO, anchor=CHEST) for k in range(12)]; ball_at(c, o + Z * 0.36, 0.20, 'corn2', TORSO, (1, 1, 0.4), 'corn', anchor=CHEST, seg=14, rings=7); corn(o + Z * 0.43, 0.20, 16, TORSO, CHEST)
    B, an = staff(c, -1, 'R', 1.20, 2.10, 0.030, 'gold', y=-0.14); turned(c, (-1.06, -0.14, 1.83), (0.4, -1, 0), [(0.06, -0.10), (0.15, 0.0), (0.16, 0.05), (0.13, 0.03), (0.02, -0.06)], 'gold', B, an, seg=16, name='scoop')


def kid(c):
    colors(c, **{**FUR, 'fur': '#9d9aa6'}, shirt='#f2b43a', shirt2='#3f8fb8', shorts='#3a5a8a', cap='#cf3a40', cap2='#3f8fb8', cap3='#f2b43a', cap4='#5f9a68', floss='#f6a8c4', floss2='#fbc8da', stick='#f3e6cc', shoe='#cf3a40')
    coon(c, '#4a3a2a', big=0.88, head=1.18, eye=0.152, tail=1.15, ears=1.08, snout=0.82, tuft=False); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'shirt', x1=0.90, cuff='shirt2', puff=1.08); trousers(c, 'shorts', 1.12, leg=0.52); braces(c, 'shirt2', 1.12, buttons='gold'); collar(c, 'shirt2', 0.085, 1.97); p, n = torso(c, 0, 1.52, 0.075); star5(c, p, n, 0.15, 'cap', TORSO, CHEST)
    # a cap of four colours with a propeller that has never lifted anybody
    at = Vector((0, 0.05, 2.89)); R = 0.46; VV = {}
    for g in range(4):
        V_, F_ = [], []
        for i in range(7):
            for j in range(7): a = (g + i / 6) * math.pi / 2; e = lerp(0, 1.571, j / 6); V_.append(at + Vector((math.cos(a) * math.cos(e) * R, math.sin(a) * math.cos(e) * R, math.sin(e) * R * 0.62)))
        for i in range(6):
            for j in range(6): q = i * 7 + j; F_.append((q, q + 7, q + 8, q + 1))
        c.add(mesh_obj('cap', V_, F_), ('cap', 'cap3', 'cap2', 'cap4')[g], HEAD, anchor=HA)
    put(c.add(torus(R, 0.032, 'band', seg=26, ring=6), 'cap2', HEAD, anchor=HA), at, Z); c.add(sweep([(0, -0.34, 2.90), (0, -0.54, 2.90), (0, -0.66, 2.86)], [0.30, 0.28, 0.12], flat=0.14, up=UP, ring=12, samples=4, name='peak'), 'cap', HEAD, anchor=HA); c.add(sweep([at + Z * R * 0.60, at + Z * (R * 0.60 + 0.16)], 0.022, ring=7, samples=1, name='pin'), 'gold', HEAD, anchor=HA); o = at + Z * (R * 0.60 + 0.15); ball_at(c, o + Z * 0.02, 0.045, 'gold', HEAD, name='hub', anchor=HA, seg=9, rings=6)
    for s in (1, -1): c.add(sweep([o, o + Vector((0.17 * s, 0.05 * s, 0)), o + Vector((0.31 * s, 0.10 * s, 0))], [0.020, 0.068, 0.034], flat=0.20, up=(0, 0.45 * s, 1), ring=8, samples=4, name='blade'), 'cap2' if s > 0 else 'cap', HEAD, anchor=HA)
    B, an = arm(-1, 'R'); c.add(sweep([(-1.98, -0.10, 1.83), (-1.70, -0.14, 1.83), (-1.12, -0.36, 1.83)], 0.026, ring=8, samples=3, name='stick'), 'stick', B, anchor=an); [ball_at(c, (-0.98 + 0.11 * math.cos(k * 1.9) * (1 if k < 7 else 0.4), -0.42 + 0.13 * math.sin(k * 2.7), 1.83 + 0.15 * math.sin(k * 1.9)), 0.150, 'floss' if k % 2 else 'floss2', B, name='floss', anchor=an, seg=11, rings=8) for k in range(9)]


def mechanic(c):
    colors(c, **{**FUR, 'fur': '#8a7a78'}, denim='#3f6a8a', denim2='#335a76', shirt='#e8dcc0', brass='#dda63a', glass='#bfe0ea', strap='#7a4a2c', steel='#b9c2cc', rag='#c94f4a')
    coon(c, '#3f6a4a', big=1.06, tuft=True); shirt(c, 'shirt', 1.30, 2.05); sleeves(c, 'shirt', x1=0.94, cuff='denim2', puff=1.12); trousers(c, 'denim', 1.36, 'denim2'); drape(c, -0.60, 0.60, 1.74, 1.34, 'denim', n=5, lift=0.04, flare=0.0); braces(c, 'denim2', 1.68, buttons='brass'); strap(c, [(-0.34, 1.54), (0, 1.535), (0.34, 1.54)], 0.10, 'denim2', lift=0.095, flat=0.25); belt(c, 1.16, 0.062, 'strap', lift=0.05)
    # goggles on the brow
    for s in (1, -1): d = Vector((0.24 * s, -0.75, 0.66)).normalized(); o = Vector((0.175 * s, -0.33, 2.82)); turned(c, o, d, [(0.135, -0.05), (0.145, 0.0), (0.145, 0.07), (0.115, 0.08)], 'brass', HEAD, HA, seg=18, name='goggle'); ball_at(c, o + d * 0.055, 0.112, 'glass', HEAD, (1, 1, 0.35), 'glass', anchor=HA, seg=14, rings=6, d=d)
    f = ell((0, 0.04, 2.46), (0.595, 0.525, 0.490)); loop(c, [f(k / 26 * TAU, 0.88 + 0.0 * k)[0] for k in range(26)], 0.050, 'strap', HEAD, HA, ring=7, flat=0.5, name='strap')
    # an oil can and a spanner; a watch on a chain
    B, an = arm(-1, 'R'); o = Vector((-1.78, -0.10, 1.83)); d = Vector((0, -1, 0)); c.add(sweep([o - d * 0.20, o + d * 0.42], 0.042, flat=0.5, up=X, ring=8, samples=1, name='spanner'), 'steel', B, anchor=an); [c.add(sweep([o + d * 0.40, o + d * 0.50 + Z * 0.09 * g, o + d * 0.62 + Z * 0.075 * g], [0.055, 0.052, 0.030], flat=0.5, up=X, ring=8, samples=3, name='spanner'), 'steel', B, anchor=an) for g in (1, -1)]
    q, n = torso(c, 1.25, 1.04, 0.19); turned(c, q - Z * 0.12, Z, [(0.12, 0), (0.13, 0.02), (0.12, 0.14), (0.05, 0.22), (0.02, 0.26)], 'brass', HIPS, (0, 0.1, 1.0), seg=16, name='can'); c.add(sweep([q + Z * 0.13, q + Vector((0.04, -0.10, 0.24)), q + Vector((0.06, -0.24, 0.30))], [0.022, 0.016, 0.010], ring=6, samples=4, name='spout'), 'brass', HIPS, anchor=(0, 0.1, 1.0)); p, n = torso(c, -0.42, 1.44, 0.13); ball_at(c, p, 0.085, 'brass', TORSO, (1, 1, 0.4), 'watch', anchor=CHEST, seg=14, rings=7, d=n); ball_at(c, p + n * 0.018, 0.062, 'shirt', TORSO, (1, 1, 0.4), 'dial', anchor=CHEST, seg=12, rings=6, d=n); c.add(sweep([p + Z * 0.08, p + Vector((0.16, -0.05, 0.0)), torso(c, 0.25, 1.52, 0.13)[0]], 0.012, ring=5, samples=5, name='chain'), 'brass', TORSO, anchor=CHEST)
    c.add(sweep([torso(c, 2.3, 1.12, 0.07)[0], torso(c, 2.3, 0.92, 0.14)[0], torso(c, 2.35, 0.78, 0.16)[0] - Z * 0.10], [0.06, 0.11, 0.09], flat=0.25, up=Y, ring=8, samples=3, name='rag'), 'rag', HIPS, anchor=(0, 0.1, 1.0))


def sweeper(c):
    colors(c, **{**FUR, 'fur': '#8d8c98'}, dress='#5f8f7a', dress2='#4f7d6a', shirt='#f4ead6', scarf='#d8743c', dots='#fbf0dc', apron='#e8c98a', apron2='#d9b874', wood='#a8713e', straw='#dcb65c', straw2='#c89c42', tie='#b5403c', tin='#aeb8c2')
    coon(c, '#4a6a8a', tuft=False); shirt(c, 'shirt', 0.55, 2.05); sleeves(c, 'shirt', x1=0.96, cuff='dress2', puff=1.16); skirt(c, 'dress', 'dress2', z0=1.36, flare=0.26); drape(c, -0.95, 0.95, 1.72, 1.32, 'dress', n=7, lift=0.04, flare=0.0); braces(c, 'dress2', 1.68, buttons='gold'); drape(c, -0.72, 0.72, 1.28, 0.70, 'apron', 'apron2', n=7, lift=0.08, flare=0.24, bind=HIPS, anchor=(0, 0.1, 1.0)); belt(c, 1.28, 0.048, 'apron2', lift=0.07)
    # a spotted headscarf, knotted on top
    f = ell((0, 0.09, 2.50), (0.595, 0.525, 0.500)); V_, F_ = [], []; A, H = 22, 8
    for i in range(A):
        for j in range(H + 1): a = i / A * TAU; e0 = lerp(0.62, -0.15, 0.5 - 0.5 * math.cos(a)); p, n = f(a, lerp(e0, 1.571, j / H)); V_.append(p)
    for i in range(A):
        for j in range(H): q, r = i * (H + 1) + j, (i + 1) % A * (H + 1) + j; F_.append((q, r, r + 1, q + 1))
    c.add(mesh_obj('scarf', V_, F_), 'scarf', HEAD, anchor=HA); loop(c, [V_[i * (H + 1)] for i in range(A)], 0.032, 'scarf', HEAD, HA, ring=6, name='hem')
    for k in range(26): a = k * 2.4; e = 0.55 + 0.9 * rnd(k, 2); p, n = f(a, e) if math.cos(a) > 0 else f(a, e - 0.45); ball_at(c, p, 0.034, 'dots', HEAD, (1, 1, 0.3), 'dot', anchor=HA, seg=8, rings=4, d=n)
    for s in (1, -1): c.add(sweep([(0, -0.22, 2.98), (0.13 * s, -0.24, 3.09), (0.27 * s, -0.20, 3.06)], [0.04, 0.085, 0.015], flat=0.4, up=FRONT, ring=8, samples=4, name='knot'), 'scarf', HEAD, anchor=HA)
    ball_at(c, (0, -0.24, 2.98), 0.065, 'scarf', HEAD, name='knot', anchor=HA)
    # her broom
    B, an = staff(c, -1, 'R', -0.10, 2.05, 0.034, 'wood', y=-0.17); [c.add(sweep([(-2.02, -0.17, 1.83), Vector((-2.22, -0.17 + 0.10 * math.cos(k * 2.4), 1.83 + 0.10 * math.sin(k * 2.4))), Vector((-2.50, -0.17 + 0.20 * math.cos(k * 2.4) * (0.4 + 0.6 * rnd(k, 1)), 1.83 + 0.20 * math.sin(k * 2.4) * (0.4 + 0.6 * rnd(k, 1))))], [0.028, 0.045, 0.022], ring=6, samples=3, name='straw'), 'straw' if k % 2 else 'straw2', B, anchor=an) for k in range(22)]; [put(c.add(torus(0.090 + 0.030 * g, 0.022, 'tie', seg=14, ring=6), 'tie', B, anchor=an), (-2.11 - 0.09 * g, -0.17, 1.83), X) for g in range(2)]


def strongman(c):
    colors(c, **{**FUR, 'fur': '#7f7a80'}, suit='#d9a24a', spot='#5a3626', belt='#7a2f2c', boots='#7a2f2c', iron='#33363e', iron2='#4a4e58', moust='#2c2a33', white2='#fbf6ea')
    coon(c, '#5a3a22', big=1.34, head=0.98, brow=True, ears=0.9, tuft=False, tail=1.05); shirt(c, 'suit', 1.0, 1.74); trousers(c, 'suit', 1.20, leg=0.52); moustache(c, 'moust', 0.52, 0.090, up=0.24); boots(c, 'boots', 'white2', 0.44); t = trunk(c, 0.0)
    for s in (1, -1): strap(c, [(0.50 * s, 1.66), (0.58 * s, 1.92), (0.75 * s, 2.02)], 0.13, 'suit', lift=0.02); strap(c, [(math.pi - 0.75 * s, 2.02), (math.pi - 0.40 * s, 1.80), (math.pi - 0.45 * s, 1.60)], 0.13, 'suit', lift=0.02)
    for k in range(30):
        a = k * 2.39996; z = 0.92 + 0.78 * rnd(k, 4); p, n = t(a, z); R = 0.055 + 0.035 * rnd(k, 6)
        if abs(math.cos(a)) < 0.25 and z > 1.55: continue
        for g in range(3): e = g * 2.1 + k; u, v = frame(n)[1:]; q = p + (u * math.cos(e) + v * math.sin(e)) * R * 0.55; ball_at(c, q + n * 0.012, R * 0.62, 'spot', BACKB if math.cos(a) < 0 else TORSO, (1, 1, 0.26), 'spot', anchor=AN if math.cos(a) < 0 else CHEST, seg=8, rings=4, d=n)
    belt(c, 1.18, 0.105, 'belt', lift=0.06, flat=0.4); p, n = torso(c, 0, 1.18, 0.12); turned(c, p, n, [(0.17, 0), (0.18, 0.02), (0.17, 0.05), (0.01, 0.06)], 'gold', TORSO, CHEST, seg=20, name='buckle'); star5(c, p + n * 0.065, n, 0.115, 'belt', TORSO, CHEST, 0.02)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); ball_at(c, (0.86 * s, 0.17, 1.90), 0.29, 'fur', 'near:UpperArm.' + side, (1.25, 0.95, 0.85), 'biceps', anchor=(0.8 * s, 0.17, 1.83), seg=16, rings=10); c.add(sweep([(1.24 * s, 0.17, 1.83), (1.46 * s, 0.17, 1.83)], [0.235, 0.235], ring=16, samples=1, name='band'), 'belt', B, anchor=an); put(c.add(torus(0.235, 0.022, 'rim', seg=16, ring=5), 'gold', B, anchor=an), (1.46 * s, 0.17, 1.83), X)
    # a very small dumb-bell in a very large hand
    B, an = arm(-1, 'R'); o = Vector((-1.80, -0.16, 1.83)); c.add(sweep([o - Z * 0.30, o + Z * 0.30], 0.040, ring=9, samples=1, name='bar'), 'iron2', B, anchor=an); [ball_at(c, o + Z * 0.38 * g, 0.185, 'iron', B, name='weight', anchor=an, seg=16, rings=10) for g in (1, -1)]


def fortune(c):
    colors(c, **{**FUR, 'fur': '#8f7f96', 'mask': '#33253e', 'paw': '#40304a'}, velvet='#4a2a6c', velvet2='#3c215a', shawl='#b5407a', shawl2='#9a3166', star='#ffd76a', turban='#7a3a9c', turban2='#e0b23a', gem='#3fae9a', knob='#f0c85a', knob2='#fff2c4', pearl='#fbf3e4')
    coon(c, '#4fae8a', lid='mask', tuft=False, cheeks=True); shirt(c, 'velvet', 0.4, 2.1); sleeves(c, 'velvet', x1=1.24, cuff='turban2', puff=1.22); skirt(c, 'velvet', 'velvet2', z0=1.46, z1=0.46, flare=0.34, hang=0.08, n=20)
    for s in (1, -1): drape(c, 0.30 * s, math.pi * s, 1.98, 1.30, 'shawl', 'shawl2', n=10, lift=0.07, flare=0.20, bind=BACKB, hang=0.08)
    for k in range(18): a = k / 18 * TAU; p, n = torso(c, a, 1.12, 0.30); star5(c, torso(c, a, 0.72 + 0.30 * rnd(k, 1), 0.30)[0] + Vector((math.sin(a), -math.cos(a), 0)) * 0.03, (math.sin(a), -math.cos(a), 0.25), 0.060 + 0.03 * rnd(k, 2), 'star', HIPS, (0, 0.1, 1.0), 0.02)
    # the turban
    for k in range(4): z = 2.86 + 0.085 * k; q = 0.50 - 0.075 * k; loop(c, [(math.cos(i / 24 * TAU) * q, 0.08 + math.sin(i / 24 * TAU) * q * 0.94, z + 0.035 * math.sin(i / 24 * TAU + k * 1.7)) for i in range(24)], 0.115, 'turban' if k % 2 == 0 else 'shawl', HEAD, HA, ring=9, flat=0.9, name='turban')
    ball_at(c, (0, 0.08, 3.16), 0.24, 'turban', HEAD, (1, 1, 0.6), 'turban', anchor=HA, seg=14, rings=8); ball_at(c, (0, -0.46, 2.95), 0.095, 'turban2', HEAD, (1, 0.6, 1.15), 'setting', anchor=HA, seg=14, rings=9); ball_at(c, (0, -0.505, 2.95), 0.066, 'gem', HEAD, (1, 0.6, 1.15), 'gem', anchor=HA, seg=12, rings=8); plume(c, (0, -0.44, 3.02), (0, 0.12, 1), 0.52, 0.095, 'pearl', HEAD, HA, up=FRONT, bend=(0.08, 0.18, 0), flat=0.4)
    for s in (1, -1): put(c.add(torus(0.115, 0.020, 'ring', seg=18, ring=6), 'turban2', HEAD, anchor=HA), (0.62 * s, -0.02, 2.40), X)
    for k in range(15): a = lerp(-1.25, 1.25, k / 14); p, n = torso(c, a, 1.84 - 0.30 * math.cos(a * 1.15), 0.13); ball_at(c, p, 0.045, ('pearl', 'gem', 'turban2')[k % 3], TORSO, name='bead', anchor=CHEST, seg=9, rings=6)
    # the ball that sees everything: a doorknob
    B, an = arm(1, 'L'); o = Vector((1.86, -0.20, 1.83)); turned(c, o + Vector((0.06, 0.10, 0)), (-0.2, -1, 0), [(0.13, -0.04), (0.14, 0.0), (0.07, 0.05), (0.065, 0.12), (0.15, 0.20), (0.185, 0.29), (0.15, 0.38), (0.01, 0.42)], 'knob', B, an, seg=22, name='knob', sharp=60); ball_at(c, o + Vector((-0.06, -0.24, 0.06)), 0.045, 'knob2', B, name='glint', anchor=an, seg=8, rings=5)
    B, an = arm(-1, 'R'); [put(c.add(torus(0.235, 0.024, 'ring', seg=16, ring=5), 'turban2' if k % 2 else 'gem', B, anchor=an), ((-1.36 - 0.07 * k), 0.17, 1.83), X) for k in range(3)]


def warden(c):
    colors(c, **{**FUR, 'fur': '#a3a2ac', 'white': '#fbf9f4'}, coat='#c02a36', coat2='#a01f2b', shirt='#fffaf0', trousers='#fbf3e2', boots='#2a2530', hat='#25222c', band='#c02a36', glove='#fffaf0', gem='#3f86c0', purple='#5a3a8a', star='#ffd76a', red='#c02a36', blue='#2f56a8', steel='#dfe6ee')
    coon(c, '#3f7fb8', big=1.10, head=1.06, brow=True, paws='glove', tail=1.35, tuft=False); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'coat', x1=1.22, r=0.262, cuff='gold', puff=1.12); trousers(c, 'trousers', 1.16); boots(c, 'boots', 'gold', 0.52); tail_coat(c, 'coat', 'gold', lapel='gold', z1=0.60, tails=0.52, half=0.46, trim='gold'); gloves(c); t = trunk(c, 0.03)
    for k in range(4): a0, a1 = -0.34, 0.34; z = 1.74 - 0.15 * k; c.add(sweep([t(a0, z)[0], t(0, z - 0.02)[0], t(a1, z)[0]], 0.024, ring=6, samples=4, name='cord'), 'gold', TORSO, anchor=CHEST); [ball_at(c, t(a, z)[0], 0.042, 'gold', TORSO, (1, 1, 0.7), 'button', anchor=CHEST, seg=9, rings=6, d=FRONT) for a in (a0, a1)]
    belt(c, 1.16, 0.075, 'purple', lift=0.05, flat=0.6); bow_tie(c, (0, -0.56, 1.95), (0, -1, 0.05), 0.27, 'purple', NECK, NK, dots='star'); p, n = torso(c, 0.62, 1.62, 0.15); turned(c, p, n, [(0.17, 0), (0.18, 0.025), (0.165, 0.05), (0.01, 0.055)], 'gold', TORSO, CHEST, seg=22, name='crest'); star5(c, p + n * 0.06, n, 0.13, 'red', TORSO, CHEST, 0.02); ball_at(c, p + n * 0.07, 0.036, 'gold', TORSO, name='stud', anchor=CHEST, seg=9, rings=6)
    at, N = top_hat(c, (0.04, 0.05, 2.94), 0.360, 0.66, (0.09, 0.03, 1), gem='gem'); plume(c, at - N * 0.42 + Vector((0.36, 0.0, 0)), (0.45, 0.30, 1), 0.72, 0.13, 'white', HEAD, HA, up=X, bend=(0.10, 0.34, -0.06), flat=0.4); plume(c, at - N * 0.44 + Vector((0.36, 0.05, 0)), (0.55, 0.55, 0.85), 0.60, 0.12, 'band', HEAD, HA, up=X, bend=(0.10, 0.30, -0.12), flat=0.4)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = shoulder(s, side); turned(c, (0.62 * s, 0.15, 2.05), (0.32 * s, 0, 1), [(0.29, 0), (0.30, 0.05), (0.02, 0.10)], 'gold', B, an, seg=20, name='epaulette')
        for k in range(14): a = k / 14 * TAU; p = Vector((0.62 * s + 0.28 * math.cos(a), 0.15 + 0.28 * math.sin(a), 2.05)); c.add(sweep([p, p - Z * 0.17 + Vector((0.03 * math.cos(a), 0.03 * math.sin(a), 0))], [0.020, 0.030], ring=5, samples=1, name='fringe'), 'gold', B, anchor=an)
    # the hoop everybody has to go through, and a baton
    B, an = arm(1, 'L'); o = Vector((1.86, -0.12, 1.83)); put(c.add(torus(0.62, 0.040, 'hoop', seg=36, ring=8), 'gold', B, anchor=an), o + Vector((0.58, 0, 0)), Y); [ball_at(c, o + Vector((0.58 + math.cos(k / 12 * TAU) * 0.62, 0, math.sin(k / 12 * TAU) * 0.62)), 0.062, 'star' if k % 2 else 'band', B, name='stud', anchor=an, seg=9, rings=6) for k in range(12)]
    B, an = staff(c, -1, 'R', 1.02, 1.94, 0.030, 'hat', y=-0.15); ball_at(c, (-0.98, -0.15, 1.83), 0.080, 'gold', B, name='knob', anchor=an, seg=12, rings=8)


DESIGNS = {'coon-' + f.__name__: ('mon-big-frog', 'big', f) for f in (usher, healer, trader, elder, popcorn, kid, mechanic, sweeper, strongman, fortune, warden)}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
