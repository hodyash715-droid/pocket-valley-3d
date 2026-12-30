"""The goats of Loftwhistle (data/folk.ts): people of the castle built like the creatures, in clothes. Same usage as castles.py."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from castles import *
from moles import front, belt, drape, strap, braces, trousers, shirt, sleeves, hat, staff, bow

COAT = dict(fur='#f4efe6', muzzle='#fdf8ee', horn='#c2a77c', horn2='#8f7650', hoof='#4a4046', nose='#5a474c', dark='#2a2226', cheek='#f0a596', inner='#eeb3a4', beard='#fffaf0', cream='#f3eadb')


def goat(c, iris, big=1.0, head=1.0, horns=0.70, curl=1.0, r=0.105, eye=0.120, brow=None, beard=0.46, cheeks=True, lid=None, low=False, tuft=True, ears=1.0, patch=None):
    """The goat itself: a long face, ears that stand out sideways, curved horns, a beard and hooves that can hold a spoon."""
    frog_base(c, 'fur', None, wide=0.90); c.trunk_cells = None; c.belly = (0.50 * big, 0.37 * big, 0.60); c.recolor('hoof', fn=lambda p, i: p.z < 0.24)
    c.scale((1.06 * big, 1.08 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='fur', r=0.205, paw=0.20, foot='hoof')
    b = head; ce = Vector((0, 0.05, 2.47)); rad = (0.49 * b, 0.51 * b, 0.47 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=15); y = lambda t: -0.18 - t * 0.74 * b
    c.add(sweep([(0, y(0), 2.42), (0, y(0.45), 2.33), (0, y(0.85), 2.25), (0, y(1.0), 2.235)], [0.40 * b, 0.290 * b, 0.225 * b, 0.150 * b], flat=0.92, up=Z, ring=18, samples=5, name='face'), 'fur', HEAD); ball_at(c, (0, y(0.84), 2.225), 0.232 * b, 'muzzle', HEAD, (1.06, 0.98, 0.84), 'muzzle', seg=18, rings=11)
    c.add(sweep([(0, y(1.10), 2.215), (0, y(1.12), 2.165)], [0.013, 0.012], ring=5, samples=1, name='mouth'), 'dark', HEAD)
    for s in (1, -1):
        ball_at(c, (0.085 * s * b, y(1.115), 2.285), 0.042 * b, 'nose', HEAD, (1.25, 0.7, 0.75), 'nostril', seg=9, rings=6, d=(0.4 * s, -1, 0.3)); c.add(sweep([(0, y(1.115), 2.165), (0.10 * s * b, y(1.05), 2.125), (0.19 * s * b, y(0.80), 2.150)], [0.012, 0.018, 0.006], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        if cheeks: ball_at(c, on(ce, rad, 0.92 * s, -0.26, 0.985), 0.095, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.78 * s, -0.6, -0.2))
        e = Vector((0.44 * s * b, 0.10, 2.60)); q = Vector((0.36 * s * ears, 0.02, -0.06 if not low else -0.22)) * b
        c.add(sweep([e - q * 0.15, e + q * 0.5 + Z * 0.05, e + q * 1.25 - Z * 0.06], [0.075 * b, 0.125 * b, 0.015], flat=0.42, up=(0, -0.45, 0.9), ring=10, samples=5, name='ear'), 'fur', HEAD, anchor=HA); c.add(sweep([e + q * 0.05 + Vector((0, -0.035, 0.045)), e + q * 0.5 + Vector((0, -0.045, 0.095)), e + q * 1.0 + Vector((0, -0.02, -0.01))], [0.04 * b, 0.075 * b, 0.010], flat=0.35, up=(0, -0.45, 0.9), ring=9, samples=5, name='ear_in'), 'inner', HEAD, anchor=HA)
        if horns:   # up, back and a little out, with rings
            P = [Vector((0.17 * s * b, 0.00, 2.82)), Vector((0.23 * s * b, 0.10, 2.86 + horns * 0.52)), Vector((0.30 * s * b, 0.10 + 0.34 * curl, 2.86 + horns * 0.88)), Vector((0.38 * s * b, 0.10 + 0.74 * curl, 2.86 + horns * 0.82)), Vector((0.44 * s * b, 0.10 + 0.98 * curl, 2.86 + horns * 0.42))]
            c.add(sweep(P, lambda t: r * (1 - t) ** 0.62 + 0.004, flat=1.15, ring=11, samples=6, name='horn'), 'horn', HEAD, anchor=HA); path = [p for _, p in spline(P, 12)]
            for k in range(7): i = 3 + int(k * 4.6); t = i / (len(path) - 1); put(c.add(torus(r * (1 - t) ** 0.62 * 1.02, 0.018 * (1.15 - t), 'ring', seg=14, ring=6), 'horn2', HEAD, anchor=HA), path[i], path[i + 1] - path[i])
        if brow: c.add(sweep([(0.08 * s, -0.47 * b, 2.71), (0.22 * s, -0.45 * b, 2.775), (0.37 * s, -0.31 * b, 2.74)], [0.028, 0.052, 0.014], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
    if beard:
        for k in range(5): x = (k - 2) * 0.062 * b; L = beard * (1 - 0.17 * abs(k - 2)); c.add(sweep([(x, y(0.78) + 0.04 * abs(k - 2), 2.10), (x * 1.25, y(0.86), 2.10 - L * 0.55), (x * 0.5, y(0.76), 2.10 - L)], [0.060, 0.070, 0.008], flat=0.8, up=FRONT, ring=8, samples=4, name='beard'), 'beard', HEAD, anchor=(0, y(0.7), 2.2))
    if tuft:
        for k in range(5): a = (k - 2) * 0.42; c.add(sweep([(0.10 * math.sin(a), -0.10, 2.87), (0.24 * math.sin(a), -0.30, 2.93 - 0.03 * abs(k - 2)), (0.30 * math.sin(a), -0.47, 2.83)], [0.075, 0.075, 0.010], flat=0.7, up=UP, ring=8, samples=4, name='tuft'), 'beard', HEAD, anchor=HA)
    new_eyes(c, (0.215 * b, -0.425 * b, 2.585), eye, 0.40, iris, big=0.88, lid=lid)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side)
        for g in (1, -1): c.add(sweep([(1.60 * s, 0.10, 1.83 + 0.075 * g), (1.76 * s, 0.09, 1.83 + 0.090 * g), (1.93 * s, 0.08, 1.83 + 0.060 * g)], [0.115, 0.118, 0.050], flat=1.15, up=Y, ring=10, samples=3, name='hoof'), 'hoof', B, anchor=an)
        for g in (1, -1): c.add(sweep([((0.35 + 0.085 * g) * s, 0.02, 0.13), ((0.35 + 0.090 * g) * s, -0.14, 0.10), ((0.35 + 0.075 * g) * s, -0.27, 0.055)], [0.13, 0.115, 0.05], flat=0.85, up=Z, ring=10, samples=3, name='hoof'), 'hoof', 'near:Foot.' + side)
    c.add(sweep([(0, 0.44, 1.00), (0, 0.60, 1.14), (0, 0.66, 1.30)], [0.07, 0.11, 0.015], flat=0.7, up=BACK, ring=9, samples=4, name='tail'), 'fur', HIPS, anchor=HIP)
    return ce, rad


def tabard(c, color, color2, z0=1.92, z1=0.80, half=0.62, trim=None, flare=0.10, hang=0.08, split=True):
    """A herald's coat in two colours, front and back."""
    for g in (0, math.pi):
        for s in (1, -1): drape(c, g + 0.0, g + half * s, z0, z1, color if (s > 0) == (g == 0) else color2, n=3, lift=0.055, flare=flare, bind=BACKB if g else TORSO, hang=hang)
        if trim:
            for s in (1, -1): P = [torso(c, g + half * s * 1.02, z, 0.07 + flare * ((z0 - z) / (z0 - z1)) ** 1.4)[0] for z in (z0, lerp(z0, z1, 0.33), lerp(z0, z1, 0.66), z1)]; c.add(sweep(P + [P[-1] - Z * hang], 0.026, ring=6, samples=3, name='trim'), trim, BACKB if g else TORSO, anchor=AN if g else CHEST)


def collar(c, color, r=0.115, z=1.97, bind=NECK, flat=0.8, q=0.45): loop(c, ring_pts(z, q, q, 24, 0.04), r, color, bind, NK, ring=8, flat=flat, name='collar')


def skirt(c, color, color2=None, z0=1.24, z1=0.50, flare=0.28, n=18, hang=0.0): drape(c, -math.pi, math.pi, z0, z1, color, color2, n=n, lift=0.035, flare=flare, bind=HIPS, anchor=(0, 0.1, 1.0), hang=hang)


def herald(c):
    colors(c, **COAT, blue='#2f56a8', gold='#eab63a', white='#fbf6ea', red='#a8323c', tights='#e9dfc8')
    goat(c, '#6a4a1e', horns=0.62, beard=0.36); shirt(c, 'white', 1.0, 2.05); sleeves(c, 'white', x1=1.22, cuff='blue', puff=1.16); trousers(c, 'tights', 1.10, leg=0.40)
    tabard(c, 'blue', 'white', trim='gold'); belt(c, 1.24, 0.045, 'gold', lift=0.11, flat=0.7); collar(c, 'blue', 0.10); p, n = torso(c, 0, 1.58, 0.13); crest_plate(c, p, n, 0.20, field='red')
    hat(c, (0, 0.06, 2.84), [(0.36, -0.05), (0.42, 0.0), (0.50, 0.08), (0.46, 0.18), (0.26, 0.24), (0.02, 0.25)], 'blue', up=(0.10, 0.0, 1), band='gold', bz=0.02, br=0.41, w=0.030); plume(c, (0.36, -0.02, 2.98), (0.25, 0.75, 0.70), 0.66, 0.115, 'white', HEAD, HA, up=X, bend=(0.05, 0.12, -0.25), flat=0.35)
    trumpet(c, [(-0.55, 0.66, 1.02), (-0.18, 0.72, 1.58), (0.10, 0.72, 2.06), (0.36, 0.68, 2.52)], 0.036, 0.17, 'gold', BACKB, AN); strap(c, [(0.9, 1.94), (0.2, 1.60), (-0.7, 1.20), (-1.8, 1.10), (-2.8, 1.44), (2.5, 1.86)], 0.040, 'red', lift=0.13)


def healer(c):
    colors(c, **{**COAT, 'fur': '#e6d6c0', 'muzzle': '#f8eedd', 'beard': '#f4e6cf'}, dress='#3f9e8a', white='#fbf8f0', white2='#ece5d8', leaf='#2f8a6c', gold='#d9a840', bag='#8a5230')
    goat(c, '#3f6b4a', horns=0.40, curl=0.7, r=0.085, beard=0.18, tuft=False); shirt(c, 'dress', 0.55, 2.05); sleeves(c, 'dress', x1=1.02, cuff='white', puff=1.14); skirt(c, 'dress', flare=0.26)
    drape(c, -0.62, 0.62, 1.82, 1.22, 'white', n=6, lift=0.045, flare=0.02); drape(c, -0.85, 0.85, 1.24, 0.60, 'white', 'white2', n=8, lift=0.07, flare=0.26, bind=HIPS, anchor=(0, 0.1, 1.0)); belt(c, 1.24, 0.055, 'white2', lift=0.05, flat=0.7); braces(c, 'white', 1.74, buttons=None); collar(c, 'white', 0.09)
    p, n = torso(c, 0, 1.56, 0.115); N, u, v = frame(n); [c.add(sweep([p - d * 0.13, p + d * 0.13], 0.045, flat=0.5, up=n, ring=8, samples=1, name='cross'), 'leaf', TORSO, anchor=CHEST) for d in (u, v)]
    # a wimple
    ball_at(c, (0, 0.20, 2.55), 1.0, 'white', HEAD, (0.55, 0.47, 0.53), 'wimple', anchor=HA, seg=22, rings=13); loop(c, [(math.cos(k / 26 * TAU) * 0.51, -0.13 + 0.05 * math.sin(k / 26 * TAU), 2.55 + math.sin(k / 26 * TAU) * 0.49) for k in range(26)], 0.045, 'white2', HEAD, HA, ring=8, name='hem')
    strap(c, [(-0.9, 1.95), (-0.25, 1.62), (0.6, 1.28), (1.45, 1.08)], 0.05, 'bag', lift=0.11); q, n = torso(c, 1.5, 0.98, 0.20); c.add(sweep([q + Z * 0.15, q - Z * 0.17], [0.20, 0.22], flat=0.55, up=X, ring=12, samples=2, name='bag'), 'bag', HIPS, anchor=(0, 0.1, 1.0)); ball_at(c, q + Vector((0.12, 0, 0.05)), 0.045, 'gold', HIPS, name='clasp', anchor=(0, 0.1, 1.0), seg=8, rings=5)


def trader(c):
    colors(c, **{**COAT, 'fur': '#8a6a4e', 'muzzle': '#e6cfae', 'beard': '#6d5038', 'horn': '#d8c294'}, coat='#b8472f', coat2='#973722', shirt='#f4e8cc', gold='#e6b23a', trousers='#5c5046', boots='#5a3a26', green='#3f7a4a', roll='#3560b4', roll2='#e0c27a', pack='#8a5a36')
    goat(c, '#7a4a1e', big=1.06, horns=0.72, beard=0.52, brow='beard'); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'coat', x1=1.24, cuff='gold', puff=1.10); trousers(c, 'trousers', 1.14)
    for s in (1, -1): drape(c, 0.34 * s, math.pi * s, 1.94, 0.86, 'coat', 'coat2', n=8, lift=0.04, flare=0.12, bind=BACKB, hang=0.05); strap(c, [(0.36 * s, 0.86), (0.33 * s, 1.40), (0.50 * s, 1.92)], 0.055, 'gold', lift=0.15)
    for k in range(4): p, n = torso(c, 0, 1.24 + 0.15 * k, 0.03); ball_at(c, p, 0.035, 'gold', TORSO, (1, 1, 0.5), 'button', anchor=CHEST, seg=9, rings=5, d=n)
    bow(c, torso(c, 0, 1.84, 0.08)[0], FRONT, 0.24, 'green'); belt(c, 1.12, 0.055, 'boots', lift=0.05, flat=0.7)
    hat(c, (0, 0.08, 2.84), [(0.38, -0.05), (0.44, 0.0), (0.40, 0.22), (0.36, 0.34), (0.02, 0.36)], 'green', up=(0, 0.10, 1), band='gold', bz=0.05, br=0.435, w=0.032); c.add(sweep([(0.0, -0.36, 2.86), (0.0, -0.56, 2.88), (0, -0.66, 2.98)], [0.34, 0.30, 0.10], flat=0.14, up=UP, ring=13, samples=4, name='brim'), 'green', HEAD, anchor=HA); plume(c, (-0.36, 0.0, 2.92), (-0.25, 0.55, 0.85), 0.50, 0.085, 'roll', HEAD, HA, up=X, bend=(0, 0.15, -0.1), flat=0.35)
    ball_at(c, (0, 0.80, 1.52), 0.44, 'pack', BACKB, (0.92, 0.60, 1.0), 'pack', anchor=AN, seg=16, rings=10)
    for k, (z, col) in enumerate(((2.08, 'roll'), (2.25, 'roll2'))): c.add(sweep([(-0.50 + 0.06 * k, 0.76, z), (0, 0.78, z), (0.50 - 0.06 * k, 0.76, z)], 0.120, ring=12, samples=2, name='roll'), col, BACKB, anchor=AN)


def elder(c):
    colors(c, **{**COAT, 'fur': '#dcdad8', 'muzzle': '#f6f3ee', 'beard': '#ffffff', 'horn': '#a99678'}, steel='#a9b3be', gold='#c9a03a', cloth='#3d5fa6', cloth2='#31508f', shirt='#e9e0cc', trousers='#6a6258', wood='#8a5f3a', field='#e6e2da', white='#fffaf0')
    goat(c, '#6a7a8a', horns=0.80, curl=1.10, beard=0.86, brow='beard', cheeks=False, low=True); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'shirt', x1=1.20, cuff='cloth', puff=1.14); trousers(c, 'trousers', 1.16)
    breastplate(c, 1.28, 1.90, trim='gold'); robe(c, 1.96, 0.84, 9, 0.34, 'cloth', 'cloth2', hem='white', spots=False, drop=0.20)
    for s in (1, -1): c.add(sweep([(0.04 * s, -0.90, 2.22), (0.22 * s, -0.88, 2.13), (0.42 * s, -0.74, 2.10), (0.52 * s, -0.66, 2.20)], [0.045, 0.070, 0.045, 0.008], ring=8, samples=4, name='moustache'), 'beard', HEAD)
    pauldron(c, 1, 'L', 0.29, plates=2); B, an = staff(c, 1, 'L', 0.95, 2.36, 0.045, 'wood', y=-0.18); c.add(sweep([(0.95, -0.18, 1.83), (0.80, -0.20, 1.86), (0.78, -0.34, 1.90), (0.92, -0.42, 1.88)], [0.045, 0.050, 0.050, 0.035], ring=9, samples=5, name='crook'), 'wood', B, anchor=an)
    # the shield on which nothing is painted yet, carried on the back
    kite_shield(c, (0, 0.98, 1.46), (0, 1, 0.12), 0.44, BACKB, AN, field='field', charge='field')


def baker(c):
    colors(c, **{**COAT, 'fur': '#c89a6a', 'muzzle': '#f4e2c4', 'beard': '#a87a4c', 'horn': '#e0cba0'}, white='#fbf8f0', white2='#ece5d8', check='#d89a2c', trousers='#4f5a66', wood='#b07a44', bread='#c8853e', bread2='#e8c48c', gold='#d9a840')
    goat(c, '#5a3418', big=1.16, horns=0.52, curl=0.8, r=0.115, beard=0.30, brow='beard'); shirt(c, 'white', 1.0, 2.05); sleeves(c, 'white', x1=1.00, cuff='white2', puff=1.12); trousers(c, 'trousers', 1.20); drape(c, -1.05, 1.05, 1.64, 0.56, 'white2', 'white', n=9, lift=0.05, flare=0.12); belt(c, 1.30, 0.050, 'check', lift=0.07, flat=0.7); collar(c, 'check', 0.10)
    hat(c, (0, 0.10, 2.84), [(0.38, -0.05), (0.43, 0.0), (0.43, 0.24), (0.40, 0.26)], 'white', up=(0, 0.10, 1))
    for k in range(9): a = k / 8 * TAU; q = 0 if k == 8 else 0.28; ball_at(c, (q * math.cos(a), 0.13 + q * math.sin(a), 3.20 + (0.10 if k == 8 else 0)), 0.25, 'white' if k % 2 == 0 else 'white2', HEAD, (1, 1, 0.90), 'puff', anchor=HA, seg=14, rings=9)
    # the long shovel, with a loaf on it that is as light as a cloud
    B, an = staff(c, -1, 'R', 0.50, 2.36, 0.040, 'wood', y=-0.16); c.add(sweep([(-0.56, -0.16, 1.83), (-0.36, -0.16, 1.83), (-0.02, -0.16, 1.83), (0.06, -0.16, 1.83)], [0.05, 0.19, 0.21, 0.12], flat=0.16, up=FRONT, ring=11, samples=4, name='blade'), 'wood', B, anchor=an); ball_at(c, (-0.20, -0.235, 1.83), 0.17, 'bread', B, (1.15, 0.9, 0.55), 'loaf', anchor=an, seg=14, rings=9, d=FRONT)
    for k in range(3): x = -0.30 + 0.10 * k; c.add(sweep([(x, -0.32, 1.72), (x + 0.02, -0.335, 1.83), (x, -0.32, 1.94)], 0.016, ring=5, samples=3, name='cut'), 'bread2', B, anchor=an)


def kid(c):
    colors(c, **{**COAT, 'fur': '#d6b48c', 'muzzle': '#f8ead0', 'beard': '#b88f62'}, steel='#a7b1bb', dark2='#3a3f46', tunic='#c8404e', tunic2='#f2e4c6', gold='#e6b23a', wood='#a8713e', wood2='#c89058', rope='#c9ad78', shorts='#5a4a3a')
    goat(c, '#4a3a2a', big=0.90, head=1.18, horns=0.20, curl=0.35, r=0.085, eye=0.150, beard=0, tuft=False, ears=1.15); shirt(c, 'tunic', 1.0, 2.05); sleeves(c, 'tunic2', x1=0.96, cuff='tunic'); trousers(c, 'shorts', 1.10, leg=0.52); tabard(c, 'tunic', 'tunic2', 1.88, 0.86, half=0.60, flare=0.06, hang=0.02); belt(c, 1.16, 0.050, 'rope', lift=0.09)
    # a pot is a helmet if one believes in it
    turned(c, (0, 0.06, 2.90), (0.10, 0.05, 1), [(0.44, -0.10), (0.48, -0.08), (0.48, 0.02), (0.44, 0.03), (0.44, 0.30), (0.36, 0.38), (0.02, 0.40)], 'steel', HEAD, HA, seg=26, name='pot'); c.add(sweep([(0.44, 0.05, 2.99), (0.74, 0.06, 3.00), (0.98, 0.07, 2.99)], [0.045, 0.038, 0.050], flat=0.5, up=UP, ring=8, samples=3, name='handle'), 'dark2', HEAD, anchor=HA)
    sword(c, -1, 'R', 0.86, 0.075, 'wood2', 'wood', 'rope'); B, an = arm(1, 'L'); round_shield(c, (1.52, -0.13, 1.83), (0.12, -1, 0), 0.36, B, an, rim='wood', field='wood2', boss='steel')


def shepherd(c):
    colors(c, **{**COAT, 'fur': '#6f665e', 'muzzle': '#d8cbb8', 'beard': '#54493f', 'horn': '#d9c8a2'}, cloak='#7d9ab8', cloak2='#6a87a6', wool='#f4f7fb', wool2='#dfe8f1', shirt='#e8dcc4', trousers='#5f5444', straw='#dcbc70', band='#3a62b0', wood='#8a5f3a', gold='#d9a840')
    goat(c, '#7a5a24', horns=0.84, curl=1.05, beard=0.56, brow='beard'); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'shirt', x1=1.18, cuff='wool2', puff=1.08); trousers(c, 'trousers', 1.16)
    for s in (1, -1): drape(c, 0.50 * s, math.pi * s, 1.96, 0.92, 'cloak', 'cloak2', n=9, lift=0.05, flare=0.24, bind=BACKB, hang=0.08)
    for k, p in enumerate(ring_pts(1.99, 0.50, 0.50, 20, 0.04)): ball_at(c, p, 0.135 * (0.85 + 0.35 * rnd(k, 2)), 'wool' if k % 3 else 'wool2', NECK, name='wool', anchor=NK, seg=10, rings=7)
    hat(c, (0, 0.08, 2.86), [(0.36, -0.03), (0.50, -0.05), (0.82, -0.12), (0.83, -0.08), (0.52, 0.0), (0.40, 0.04), (0.36, 0.26), (0.02, 0.32)], 'straw', up=(0, 0.12, 1), band='band', bz=0.07, br=0.40, w=0.034); belt(c, 1.16, 0.045, 'band', lift=0.05)
    B, an = staff(c, 1, 'L', 0.62, 2.42, 0.044, 'wood', y=-0.17); c.add(sweep([(0.62, -0.17, 1.83), (0.36, -0.18, 1.84), (0.22, -0.30, 1.86), (0.32, -0.46, 1.87), (0.50, -0.44, 1.86)], [0.044, 0.046, 0.048, 0.044, 0.034], ring=9, samples=6, name='crook'), 'wood', B, anchor=an)
    # a pot of cloud fluff on the belt
    q, n = torso(c, -1.35, 1.02, 0.17); turned(c, q - Z * 0.14, Z, [(0.10, 0), (0.15, 0.06), (0.15, 0.18), (0.11, 0.22)], 'wood', HIPS, (0, 0.1, 1.0), seg=16, name='pot'); [ball_at(c, q + Vector((0.05 * math.cos(k * 2.1), 0.05 * math.sin(k * 2.1), 0.11 + 0.03 * (k % 2))), 0.075, 'wool', HIPS, name='fluff', anchor=(0, 0.1, 1.0), seg=9, rings=6) for k in range(4)]


def gardener(c):
    colors(c, **{**COAT, 'fur': '#fbf5ea', 'beard': '#efe2ca'}, dress='#7a94c8', dress2='#6a84b8', apron='#eef3f8', apron2='#dbe5ef', scarf='#c8506a', rose='#c62f4a', leaf='#4f8a5c', gold='#d9a840', steel='#a9b3be', wood='#a8713e', gloves='#c8506a')
    goat(c, '#4a7a9a', horns=0.44, curl=0.8, r=0.085, beard=0.22, tuft=True); shirt(c, 'dress', 0.55, 2.05); sleeves(c, 'dress', x1=1.10, cuff='scarf', puff=1.12); skirt(c, 'dress', 'dress2', flare=0.28); drape(c, -0.90, 0.90, 1.26, 0.58, 'apron', 'apron2', n=8, lift=0.07, flare=0.27, bind=HIPS, anchor=(0, 0.1, 1.0)); drape(c, -0.55, 0.55, 1.78, 1.24, 'apron', n=5, lift=0.045, flare=0.02); braces(c, 'apron2', 1.72, buttons='gold'); belt(c, 1.26, 0.050, 'apron2', lift=0.06)
    collar(c, 'scarf', 0.130, 1.98); c.add(sweep([(0.18, -0.40, 1.94), (0.24, -0.50, 1.66), (0.22, -0.52, 1.36)], [0.10, 0.125, 0.13], flat=0.28, up=FRONT, ring=10, samples=4, name='scarf'), 'scarf', TORSO, anchor=CHEST)
    # roses between the horns
    for k, (x, y, z, s) in enumerate(((0.0, -0.20, 2.96, 0.115), (0.22, -0.10, 2.94, 0.090), (-0.21, -0.11, 2.95, 0.095))):
        o = Vector((x, y, z)); d = Vector((x * 0.8, -0.5, 0.8)).normalized(); turned(c, o, d, [(s * 0.3, -s * 0.5), (s * 0.95, -s * 0.1), (s * 0.90, s * 0.45), (s * 0.55, s * 0.50), (s * 0.50, s * 0.25), (0.01, s * 0.45)], 'rose', HEAD, HA, seg=12, name='rose', sharp=80)
        for g in (1, -1): c.add(sweep([o - d * s * 0.4, o + Vector((s * 1.2 * g, 0.02, -0.02)), o + Vector((s * 2.0 * g, 0.03, 0.02))], leaf(s * 0.55), flat=0.25, up=d, ring=8, samples=4, name='leaf'), 'leaf', HEAD, anchor=HA)
    B, an = arm(-1, 'R'); o = Vector((-1.80, -0.10, 1.83)); [c.add(sweep([o + Vector((0, 0, 0.05 * g)), o + Vector((0.04, -0.20, 0.02 * g)), o + Vector((0.05, -0.48, -0.045 * g))], [0.030, 0.034, 0.010], flat=0.5, up=X, ring=7, samples=4, name='shears'), 'steel', B, anchor=an) for g in (1, -1)]


def lance(c, s, side, L=1.0, colours=('cloth', 'white'), tip='steel'):
    B, an = arm(s, side); d = Vector((-s, -0.10, 0)).normalized(); o = Vector((1.74 * s, -0.14, 1.83)); a = o - d * 0.62; n = 9
    for k in range(n): t0, t1 = k / n, (k + 1) / n; w = lambda t: lerp(0.062, 0.030, t); c.add(sweep([a + d * 2.75 * L * t0, a + d * 2.75 * L * t1], [w(t0), w(t1)], ring=10, samples=1, name='lance'), colours[k % 2], B, anchor=an)
    turned(c, o + d * 0.16, d, [(0.05, 0), (0.17, 0.02), (0.14, 0.12), (0.06, 0.24)], tip, B, an, seg=18, name='guard'); e = a + d * 2.75 * L; ball_at(c, e + d * 0.05, 0.075, tip, B, name='tip', anchor=an, seg=10, rings=7)


def knight(c):
    colors(c, **{**COAT, 'fur': '#efe4d0', 'beard': '#e2d2b4'}, steel='#c3ccd6', gold='#e6b23a', cloth='#b8303f', cloth2='#92232f', white='#f6efe0', plume='#b8303f', plume2='#f6efe0', leather='#6e4428')
    goat(c, '#5a4326', big=1.10, horns=0.62, curl=0.95, beard=0.40, tuft=False); shirt(c, 'cloth', 1.0, 2.05); sleeves(c, 'white', x1=1.04, cuff='cloth', puff=1.05); trousers(c, 'cloth2', 1.10, leg=0.42)
    helm(c, (0, 0.10, 2.70), 0.54, high=0.74, visor=0.44, plumes=('plume', 'plume2'), comb=False, plumeL=0.72); breastplate(c, 1.20, 1.94, lift=0.06); belt(c, 1.12, 0.060, 'leather', lift=0.07)
    for k in range(14): a = k / 14 * TAU; q, m = torso(c, a, 1.10, 0.08); w, mm = torso(c, a, 0.80, 0.15); c.add(sweep([q, w - Z * 0.10], [0.115, 0.135], flat=0.24, up=m, ring=8, samples=2, name='skirt'), 'cloth' if k % 2 else 'white', HIPS, anchor=(0, 0.1, 1.0))
    for s, side in ((1, 'L'), (-1, 'R')): pauldron(c, s, side, 0.33, plates=3); vambrace(c, s, side, 1.00, 1.42, 0.245)
    lance(c, -1, 'R'); B, an = arm(1, 'L'); kite_shield(c, (1.54, -0.16, 1.80), (0.15, -1, 0), 0.44, B, an, field='cloth', charge='white')


def chamberlain(c):
    colors(c, **{**COAT, 'fur': '#4e4650', 'muzzle': '#cfc4c4', 'beard': '#3a333c', 'horn': '#dcd0b4', 'horn2': '#a3957a'}, dress='#5a3a78', dress2='#4c2f68', gold='#e6b23a', white='#fbf6ea', white2='#e8dfd0', gem='#3fae8a', key='#d9a840')
    goat(c, '#c8962a', horns=0.88, curl=0.9, r=0.092, beard=0.26, brow='beard', tuft=False); shirt(c, 'dress', 0.4, 2.1); sleeves(c, 'dress', x1=1.28, r=0.265, cuff='gold', puff=1.12); skirt(c, 'dress', 'dress2', z0=1.46, z1=0.48, flare=0.32, hang=0.10)
    drape(c, -0.30, 0.30, 1.86, 0.50, 'white2', n=3, lift=0.07, flare=0.33, bind=BACKB, hang=0.05); belt(c, 1.34, 0.055, 'gold', lift=0.09, flat=0.8)
    # a great pleated ruff
    for k in range(30): a = k / 30 * TAU; d = Vector((math.sin(a), -math.cos(a), 0)); w = 0.045 * (1 if k % 2 else -1); c.add(sweep([Vector((0, 0.06, 1.99 + w * 0.5)) + d * 0.36, Vector((0, 0.06, 2.00 + w)) + d * (0.60 if d.y > -0.7 else 0.54)], [0.050, 0.078], flat=0.55, up=Z, ring=8, samples=2, name='ruff'), 'white' if k % 2 else 'white2', NECK, anchor=NK)
    c.add(sweep([(-0.40, -0.04, 2.94), (0, -0.16, 3.00), (0.40, -0.04, 2.94)], [0.030, 0.045, 0.030], ring=8, samples=5, name='circlet'), 'gold', HEAD, anchor=HA); ball_at(c, (0, -0.185, 3.02), 0.060, 'gem', HEAD, (1, 0.7, 1.3), 'gem', anchor=HA, seg=10, rings=7)
    # the keys to every door of the castle; half the doors fell into the clouds long ago
    q, n = torso(c, 0.95, 1.20, 0.19); put(c.add(torus(0.10, 0.016, 'ring', seg=18, ring=6), 'gold', HIPS, anchor=(0, 0.1, 1.0)), q, n)
    for k in range(5): a = (k - 2) * 0.30; e = q - Z * 0.10 + Vector((math.sin(a) * 0.10, 0, 0)); f = e + Vector((math.sin(a) * 0.12, 0, -0.26)); c.add(sweep([e, f], 0.016, ring=6, samples=1, name='key'), 'key', HIPS, anchor=(0, 0.1, 1.0)); c.add(sweep([f, f + Vector((0.06, 0, 0.0))], 0.020, ring=6, samples=1, name='key'), 'key', HIPS, anchor=(0, 0.1, 1.0))
    B, an = staff(c, -1, 'R', 0.38, 2.44, 0.040, 'gold', y=-0.17); ball_at(c, (-0.30, -0.17, 1.83), 0.10, 'gem', B, name='orb', anchor=an, seg=12, rings=8)


def warden(c):
    colors(c, **{**COAT, 'fur': '#fdfaf4', 'muzzle': '#ffffff', 'beard': '#f2ead8', 'horn': '#e2b64a', 'horn2': '#b98a26'}, blue='#23459a', blue2='#1b377e', sky='#a9d2ee', gold='#f0ba3c', steel='#dfe6ee', white='#fffaf0', white2='#e9e2d2', tail='#22202a', tip='#22202a', gem='#c8323e', red='#a8323c')
    goat(c, '#2f86c8', big=1.12, head=1.06, horns=1.12, curl=1.18, r=0.128, beard=0.40, brow='gold', tuft=False); shirt(c, 'white', 0.5, 2.05); sleeves(c, 'blue', x1=1.10, r=0.265, cuff='gold', puff=1.14); skirt(c, 'white', 'white2', z0=1.30, z1=0.50, flare=0.30, hang=0.06); breastplate(c, 1.26, 1.92, lift=0.05); belt(c, 1.22, 0.058, 'gold', lift=0.07, flat=0.8)
    robe(c, 1.98, 0.84, 11, 0.62, 'blue', 'blue2', hem='white', drop=0.50, arc=1.35, w=0.21)
    # a collar of long feathers in the colours of the four winds
    for j in range(2):
        for k in range(18): a = (k + 0.5 * j) / 18 * TAU; d = Vector((math.sin(a), -math.cos(a), 0)); up_ = 0.55 if d.y > 0 else 0.05; plume(c, Vector((0, 0.06, 2.00 - 0.03 * j)) + d * 0.40, d + Z * (up_ if j == 0 else -0.45), 0.44 if d.y > 0 else 0.30, 0.085, ('white', 'sky', 'blue')[k % 3] if j == 0 else ('white' if k % 2 else 'sky'), NECK, NK, up=Z + d * 0.3, bend=(0, 0, 0.10), flat=0.26)
    p, n = torso(c, 0, 1.58, 0.14); crest_plate(c, p, n, 0.22)
    # her crown: a circlet with one tall feather
    turned(c, (0, 0.03, 2.86), (0, 0.04, 1), [(0.35, -0.05), (0.39, -0.04), (0.40, 0.07), (0.36, 0.07), (0.34, 0.0)], 'gold', HEAD, HA, seg=26, name='crown'); ball_at(c, (0, -0.37, 2.88), 0.065, 'gem', HEAD, (1, 0.7, 1.2), 'gem', anchor=HA, seg=11, rings=7)
    plume(c, (0, -0.32, 2.92), (0, -0.04, 1), 0.86, 0.115, 'gold', HEAD, HA, up=FRONT, bend=(0.10, 0.10, 0), flat=0.28, rib='white')
    for g in (1, -1): plume(c, (0.13 * g, -0.30, 2.91), (0.34 * g, 0.0, 1), 0.60, 0.090, 'sky', HEAD, HA, up=FRONT, bend=(0.12 * g, 0.10, 0), flat=0.28)
    for s, side in ((1, 'L'), (-1, 'R')): pauldron(c, s, side, 0.32, plates=2); vambrace(c, s, side, 1.12, 1.44, 0.240)
    # the staff of the four winds: a golden weathercock that is a goat's feather
    B, an = staff(c, 1, 'L', 0.40, 2.44, 0.044, 'gold', y=-0.18); o = Vector((0.36, -0.18, 1.83))
    for k in range(4): a = k / 4 * TAU + 0.4; plume(c, o, Vector((-0.42, math.cos(a), math.sin(a))), 0.38, 0.078, ('blue', 'red', 'white', 'sky')[k], B, an, up=(-1, 0, 0), flat=0.30)
    ball_at(c, o - X * 0.03, 0.075, 'gem', B, name='gem', anchor=an, seg=11, rings=7)


DESIGNS = {'goat-' + f.__name__: (F, 'big', f) for f in (herald, healer, trader, elder, baker, kid, shepherd, gardener, knight, chamberlain, warden)}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
