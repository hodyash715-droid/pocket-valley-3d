"""The squirrels of Acornwick (data/folk.ts): the village at the foot of the First Tree, built like the creatures, in clothes. Same usage as owls.py."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import park
from castles import *
from moles import front, belt, drape, over, staff, trousers, shirt, sleeves, hat, specs
from goats import collar, skirt
from park import ell, trunk, disc, button, bow_tie, curl
from library import lf, SQ, acorn_cap, sq_ear
from owls import book, UPR

UPL = Vector((-UPR.x, UPR.y, UPR.z))      # what stands upright in the left hand while the arm hangs down
HIPA = (0, 0.1, 1.0)
GOLD = ('g1', 'g2', 'g3', 'g4')           # leaves of the crown: bronze, amber, gold, pale gold
LEAVES = dict(g1='#b5651a', g2='#dc8518', g3='#f2a91c', g4='#f8cb48')


def tone(h, k, warm=0.0):
    """A lighter (k > 0) or darker (k < 0) shade of the same fur."""
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; v = [x + (1 - x) * k if k > 0 else x * (1 + k) for x in v]; v[0] += warm; v[2] -= warm
    return '#' + ''.join('%02x' % round(255 * max(0, min(1, x))) for x in v)


def mix(h, g, t): return '#' + ''.join('%02x' % round(lerp(int(h[i:i + 2], 16), int(g[i:i + 2], 16), t)) for i in (1, 3, 5))


def fur(h, cream='#f9e6c6', **more):
    base = dict(fur=h, tail=tone(h, 0.13, 0.03), tail2=tone(h, -0.20), tip=mix(h, '#fbdcae', 0.50), cream=cream, tuft=tone(h, -0.45), paw=tone(h, -0.30), inner='#eeb294', nose='#6a3430', dark='#33201c', cheek='#f0937a', tooth='#fffaf0', wood='#7a4c28', cap='#8a5a30', cap2='#a8743e', nut='#b9702c', nut2='#8a4c1c', pale='#ecd0a0', gold='#e8b33a')
    base.update(more); return base


def dress(c, base, **more): colors(c, **{**base, **more})


def bush(c, L=1.0, R=1.0, x=0.52, sway=0.0, roll=1.0, rows=11, per=8, cols=('fur', 'tail', 'tip'), droop=0.0, seed=0.0, thin=1.0):
    """The most important part of a squirrel: up the back as high as the ears, over at the top and round, bushy all the way."""
    top = 1.62 + 1.10 * L - droop; P = [(0, 0.40, 0.94), (x * 0.25, 0.84, 0.70), (x * 0.65, 1.20, 0.98), (x, 1.24, lerp(0.98, top, 0.45)), (x * 1.12 + sway, 1.16, lerp(0.98, top, 0.84)), (x * 1.18 + sway * 1.5, 1.38, top + 0.12), (x * 1.22 + sway * 1.6, 1.38 + 0.46 * roll, top + 0.04), (x * 1.22 + sway * 1.6, 1.38 + 0.70 * roll, top - 0.34 * roll)]
    W = [0.13, 0.24, 0.36, 0.44, 0.47, 0.46, 0.40, 0.17]; path = [p for _, p in spline(P, 12)]; m = len(path) - 1; w = lambda t: lerp(W[min(6, int(t * 7))], W[min(6, int(t * 7)) + 1], t * 7 - min(6, int(t * 7)))
    c.add(sweep(P, [q * 0.84 * R * thin for q in W], ring=16, samples=5, name='tail'), cols[0], HIPS, anchor=HIP); g0 = int(m * 0.74); c.add(sweep([path[i] for i in range(g0, m + 1, 4)] + [path[m]], lambda t: w(0.74 + 0.26 * t) * 0.85 * R * thin * (0.7 + 0.3 * smooth(t * 4)) * (1 - 0.8 * smooth((t - 0.5) * 2)), ring=16, samples=2, name='tail'), cols[2], HIPS, anchor=HIP)
    def lock(i, a, q, L, col, out=0.28, r=0.40):   # it lies along the tail and goes round the bend with it
        P = []
        for k, (h, o) in enumerate(((-0.20, 0.60), (0.35, 0.62 + out), (0.72, 0.62 + out * 1.35), (1.0, 0.62 + out * 1.25))):
            f0 = i + h * L; f = min(m, max(0, f0)); n_ = min(m - 1, int(f)); p = path[n_].lerp(path[n_ + 1], f - n_) if f < m else path[m] + (path[m] - path[m - 4]).normalized() * (f0 - m) * 0.045; N, u, v = frame(path[min(m, n_ + 2)] - path[max(0, n_ - 2)], up=X); e = u * math.cos(a) + v * math.sin(a); P.append(p + e * o * lerp(q, w(f / m) * R * thin, 0.75) * (1 - 0.75 * smooth((f0 - m + 4) / 9)))
        c.add(sweep(P, lambda t: q * r * (0.60 + 0.40 * math.sin(math.pi * min(1, t * 1.5 + 0.12))) * (1 - t) ** 0.5 + 0.008, flat=0.50, up=P[1] - path[min(m, int(i + 0.35 * L))], ring=7, samples=2, name='lock'), col, HIPS, anchor=HIP)
    for j in range(rows):
        t = 0.08 + 0.82 * j / (rows - 1); i = int(t * m); bend = path[min(m, i + 3)] - path[i] * 2 + path[max(0, i - 3)]; N, u, v = frame(path[min(m, i + 2)] - path[max(0, i - 2)], up=X); q = w(t) * R; k = max(5, round(per * (0.62 + q)))
        for g in range(k):
            a = (g + 0.5 * (j % 2)) / k * TAU + (rnd(g + 7 * j, seed) - 0.5) * 0.3; e = u * math.cos(a) + v * math.sin(a); h = t + 0.10 * (rnd(g + 3 * j, seed + 9) - 0.5)
            lock(i, a, q * thin, q * 1.65 * (0.85 + 0.35 * rnd(g + j * 5, seed + 3)) / 0.055, cols[2] if h > 0.80 else cols[1] if abs(e.dot(v)) > 0.62 or h > 0.70 else cols[0])
    for g in range(7): lock(m - 8, g / 7 * TAU, 0.24 * R, 15, cols[2], 0.05, 0.50)
    c.brush = lambda t, a: (lambda i, N: (path[i], (N[1] * math.cos(a) + N[2] * math.sin(a)), w(t) * R, (path[min(m, i + 2)] - path[max(0, i - 2)]).normalized()))(int(t * m), frame(path[min(m, int(t * m) + 2)] - path[max(0, int(t * m) - 2)], up=X))
    return path


def band(c, way, r, color, lift=0.10, buttons=None, bind=TORSO, anchor=AN):
    """A strap over the clothes, through (turn, height)."""
    P = [over(c, a, z) for a, z in way]; c.add(sweep([p + n * lift for p, n in P], r, flat=0.35, up=P[len(P) // 2][1], ring=8, samples=5, name='strap'), color, bind, anchor=anchor)
    if buttons: p, n = P[0]; ball_at(c, p + n * (lift + r * 0.35), r * 0.62, buttons, bind, (1, 1, 0.5), 'button', anchor=anchor, seg=10, rings=6, d=n)


def braces(c, color, z=1.42, r=0.070, buttons='brass', lift=0.075):
    for s in (1, -1): band(c, [(0.36 * s, z), (0.42 * s, 1.72), (0.62 * s, 1.95)], r, color, lift, buttons); band(c, [(math.pi - 0.62 * s, 1.95), (math.pi - 0.36 * s, 1.72), (math.pi - 0.26 * s, 1.50), (math.pi - 0.30 * s, 1.28)], r, color, 0.055)


def upright(c, s, side, low, high, r, color, y=-0.20, bend=0.0):
    """The game puts the lowest point on the ground, so nothing may hang lower than the feet: `low` is at most 0.57.
    Something long that stands beside the squirrel while its arm hangs: returns the place in the hand and which way is up."""
    B, an = arm(s, side); u = UPR if s < 0 else UPL; o = Vector((1.74 * s, y, 1.83)); c.add(sweep([o - u * low, o + Y * bend, o + u * high], r, ring=9, samples=5, name='staff'), color, B, anchor=an); return B, an, o, u


def look(c, at, r, iris, turn=0.27, down=0.03, sleepy=None, lid=None):
    """Large dark eyes with two lights in them."""
    colors(c, eyewhite='#fdf9ee', pupil='#1b1719', iris=iris, glint='#ffffff')
    for s in (1, -1):
        d = Vector((turn * s, -1, down)).normalized(); o = Vector((at[0] * s, at[1], at[2])) - d * r * 0.55; N, u, v = frame(d)
        put(c.add(orb(r, 'eye', seg=16, rings=10), 'eyewhite', HEAD), o, d); put(c.add(orb(r * 0.90, 'iris', seg=16, rings=6, scale=(1, 1, 0.26)), 'iris', HEAD), o + d * r * 0.86, d); put(c.add(orb(r * 0.68, 'pupil', seg=14, rings=6, scale=(1, 1, 0.24)), 'pupil', HEAD), o + d * r * 0.98, d)
        for x, z, q in ((0.24, 0.30, 0.22), (-0.24, -0.26, 0.11)): put(c.add(orb(r * q, 'glint', seg=8, rings=5, scale=(1, 1, 0.4)), 'glint', HEAD), o + d * r * 1.06 + X * x * r + v * z * r, d)
        if lid: ax = (v * 0.96 + d * (0.20 if sleepy else 0.34)).normalized(); cut = 0.02 if sleepy else 0.36; put(c.add(shell(r * 1.24, cut, 0.10, 'lid', seg=18, rings=12, subsurf=0), lid, HEAD), o + ax * r * 1.24 * cut, ax)


def squirrel(c, iris='#5a3418', big=1.0, head=1.06, eye=0.152, cheeks=1.0, brow=None, lid=None, sleepy=False, lash=False, tuft=0.24, ears=0.40, earat=(0.37, 0.10, 2.80), hair=True, old=False, feet=True, slim=0.88, whisk=3, blush=True, tail=None, **bushy):
    """The squirrel itself: a round head with full cheeks and two long teeth, tufted ears, quick little hands, long feet and the tail."""
    frog_base(c, 'fur', None, wide=slim); c.trunk_cells = None; c.belly = (0.52 * big * slim / 0.88, 0.39 * big, 0.60); c.scale((1.08 * big, 1.10 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips']); limbs(c, color='fur', r=0.190, paw=0.200, foot='fur')
    b = head; ce = Vector((0, 0.05, 2.49)); rad = (0.555 * b, 0.500 * b, 0.470 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=26, rings=16); f = ell(ce, rad); y = lambda v: 0.05 + (v - 0.05) * b
    c.add(sweep([(0, y(-0.20), 2.42), (0, y(-0.44), 2.38), (0, y(-0.585), 2.355)], [0.33 * b, 0.215 * b, 0.115 * b], flat=0.88, up=Z, ring=16, samples=4, name='snout'), 'fur', HEAD); ball_at(c, (0, y(-0.665), 2.425), 0.066 * b, 'nose', HEAD, (1.40, 0.85, 0.90), 'nose', seg=14, rings=9)
    c.add(sweep([(0, y(-0.36), 2.80), (0, y(-0.475), 2.66), (0, y(-0.545), 2.51), (0, y(-0.625), 2.45)], [0.035, 0.075 * b, 0.070 * b, 0.045 * b], flat=0.45, up=(0, -1, 0.4), ring=9, samples=4, name='bridge'), 'tail2', HEAD)
    for s in (1, -1):
        disc(c, f, 0.46 * s, 0.24, 0.42, 0.40, 'cream', HEAD, HA, lift=0.012, n=22, m=4)
        q = Vector((0.215 * s * b * cheeks ** 0.8, y(-0.425), 2.265)); ball_at(c, q, 0.215 * b * cheeks, 'cream', HEAD, (1.08, 0.92, 0.88), 'cheek_bag', seg=20, rings=12)
        if blush: n = Vector((0.80 * s, -0.62, 0.12)).normalized(); ball_at(c, q + Vector((n.x * 1.08, n.y * 0.92, n.z * 0.88)) * 0.208 * b * cheeks, 0.082, 'cheek', HEAD, (1.15, 0.90, 0.30), 'cheek', d=n)
        for k in range(3): p, n = f((1.16 + 0.10 * k) * s, -0.16 - 0.22 * k); curl(c, [p - n * 0.06 + Z * 0.03, p + n * 0.05 - Z * 0.03 + Y * 0.04, p + n * 0.11 - Z * 0.09 + Y * 0.12, p + n * 0.13 - Z * 0.13 + Y * 0.20], 0.105, 'cream' if k == 1 and not old else 'tail', HEAD, HA, up=(0, -1, 0.2), n=3)
        c.add(lay(outline([(-0.040, -0.115), (0.040, -0.115), (0.047, 0.03), (-0.047, 0.03)], 0.032, 'tooth', bevel=0.009), Vector((0.046 * s * b, y(-0.610), 2.215)), X, Z, FRONT), 'tooth', HEAD)
        c.add(sweep([(0, y(-0.660), 2.365), (0.05 * s * b, y(-0.655), 2.290), (0.17 * s * b, y(-0.632), 2.262), (0.30 * s * b * cheeks ** 0.5, y(-0.560), 2.300)], [0.010, 0.015, 0.012, 0.004], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        for k in range(whisk): p = Vector((0.24 * s * b * cheeks, y(-0.600), 2.33 - 0.045 * k)); c.add(sweep([p, p + Vector((0.20 * s, -0.03, 0.06 - 0.05 * k)), p + Vector((0.42 * s, 0.05, 0.05 - 0.11 * k))], [0.010, 0.008, 0.003], ring=4, samples=2, name='whisker'), 'dark' if not old else 'cream', HEAD)
        if ears: ear(c, s, b, earat, ears, tuft)
        if brow: c.add(sweep([(0.10 * s * b, y(-0.505), 2.795), (0.25 * s * b, y(-0.470), 2.865 + (0.02 if old else 0)), (0.42 * s * b, y(-0.310), 2.815)], [0.028, 0.066 if old else 0.048, 0.012], flat=0.65, up=FRONT, ring=8, samples=4, name='brow'), brow, HEAD)
        if lash: [c.add(sweep([Vector((0.232 * s * b, y(-0.465), 2.605)) + Vector((math.sin(a) * s, 0.02, math.cos(a))) * eye * 0.92, Vector((0.232 * s * b, y(-0.525), 2.605)) + Vector((math.sin(a) * s, 0.02, math.cos(a))) * eye * 1.42], [0.017, 0.004], ring=5, samples=1, name='lash'), 'dark', HEAD) for a in (0.50, 0.85, 1.20)]
    ball_at(c, (0, y(-0.40), 2.175), 0.155 * b, 'cream', HEAD, (1.15, 0.95, 0.70), 'chin', seg=14, rings=8)
    if hair:
        for k in range(5): a = (k - 2) * 0.45; curl(c, [(0.05 * (k - 2), -0.02, 2.90), (0.10 * (k - 2), -0.12, 3.04 - 0.02 * abs(k - 2)), (0.17 * (k - 2), -0.26, 3.05 - 0.03 * abs(k - 2)), (0.20 * (k - 2), -0.36, 2.98 - 0.02 * abs(k - 2))], 0.066, 'tail' if k % 2 else 'fur', HEAD, HA, up=(0, -0.5, 1), n=3)
    look(c, (0.232 * b, y(-0.452), 2.600), eye, iris, sleepy=sleepy, lid=lid)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); ball_at(c, (1.70 * s, 0.14, 1.83), 0.175, 'paw', B, (1.0, 0.66, 1.0), 'palm', anchor=an, seg=14, rings=9)
        for k in range(4): a = (k - 1.3) * 0.46; d = Vector((math.cos(a) * s, -0.12, math.sin(a))); p = Vector((1.70 * s, 0.13, 1.83)) + d * 0.12; c.add(sweep([p, p + d * 0.13, p + d * 0.22 - Y * 0.05], [0.054, 0.050, 0.020], ring=8, samples=3, name='finger'), 'paw', B, anchor=an)
        if feet:   # long feet: they are made for sitting on
            F = 'near:Foot.' + side; ball_at(c, (0.37 * s, -0.12, 0.115), 1.0, 'fur', F, (0.195, 0.400, 0.130), 'foot', seg=16, rings=9)
            for k in range(3): x = (0.37 + (k - 1) * 0.115) * s; ball_at(c, (x, -0.455 + 0.03 * abs(k - 1), 0.085), 0.076, 'cream', F, (1, 1.2, 0.90), 'toe', seg=10, rings=7); c.add(sweep([(x, -0.52, 0.09), (x, -0.565, 0.055), (x, -0.575, 0.03)], horn(0.022), ring=6, samples=2, name='claw'), 'dark', F)
    if tail is not False: bush(c, **{**dict(L=1.0, R=1.0), **(tail or {}), **bushy})
    return f


def ear(c, s, b, at, L, tuft, color='fur', w=0.135):
    """An ear with a paint brush on the end."""
    e = Vector((at[0] * s * b, at[1], at[2])); d = Vector((0.36 * s, 0.05, 1)).normalized(); up = (0.40 * s, -1, 0); c.add(sweep([e - d * 0.10, e + d * L * 0.40, e + d * L * 0.80, e + d * L], [w * b * 0.95, w * b * 1.08, w * b * 0.62, 0.020], flat=0.50, up=up, ring=13, samples=4, name='ear'), color, HEAD, anchor=HA); c.add(sweep([e + FRONT * 0.050 + d * 0.02, e + d * L * 0.42 + FRONT * 0.060, e + d * L * 0.86 + FRONT * 0.020], [w * 0.52 * b, w * 0.66 * b, 0.010], flat=0.35, up=up, ring=9, samples=4, name='ear_in'), 'inner', HEAD, anchor=HA)
    for k in range(4 if tuft else 0): o = e + d * L * (0.93 - 0.07 * abs(k - 1.5)) + Vector((0.022 * (k - 1.5), 0.012 * (k % 2), 0)); g = tuft * (1.05 - 0.16 * abs(k - 1.5)); curl(c, [o - d * 0.05, o + d * g * 0.5 + Vector((0.030 * (k - 1.5), 0.02, 0)), o + d * g + Vector((0.070 * (k - 1.5) + 0.05 * s, 0.07, 0))], 0.042, 'tuft', HEAD, HA, up=FRONT, n=3, tip=0.006)


def acorn(c, at, up, r, bind, anchor=None, rows=3, stalk=0.12, nut='nut', lean=(0.03, 0.03)):
    """A whole acorn; `up` is where the cup sits."""
    at = Vector(at); N = Vector(up).normalized(); turned(c, at, N, [(0.012, -r * 1.42), (r * 0.10, -r * 1.34), (r * 0.62, -r * 1.02), (r * 0.94, -r * 0.45), (r * 0.98, 0.0), (r * 0.90, r * 0.25)], nut, bind, anchor, seg=16, name='acorn', sharp=60); R = r * 1.12; prof = [(R * 0.80, 0.0)] + [(R * q * g, r * h) for h, q in ((0.06, 1.03), (0.26, 1.0), (0.46, 0.88), (0.64, 0.68), (0.80, 0.42)) for g, h in ((1.06, h), (0.95, h + 0.13))] + [(0.01, r * 0.96)]; turned(c, at, N, prof, 'cap2', bind, anchor, seg=14, name='cup', sharp=25); c.add(sweep([at + N * r * 0.90, at + N * (r * 0.90 + stalk * 0.7), at + N * (r * 0.90 + stalk) + Vector((lean[0], 0, 0))], [R * 0.14, R * 0.10, R * 0.13], ring=7, samples=2, name='stalk'), 'wood', bind, anchor=anchor)


def hazel(c, at, r, bind, anchor=None, d=Z, color='nut'):
    at = Vector(at); N = Vector(d).normalized(); turned(c, at, N, [(r * 0.55, -r * 0.86), (r * 0.96, -r * 0.34), (r * 0.98, r * 0.12), (r * 0.66, r * 0.72), (r * 0.10, r * 1.12), (0.006, r * 1.20)], color, bind, anchor, seg=14, name='hazelnut', sharp=60); ball_at(c, at - N * r * 0.80, r * 0.62, 'pale', bind, (1, 1, 0.34), 'patch', anchor=anchor, seg=12, rings=5, d=N)


def buttons(c, color, zs, a=0.0, r=0.044, lift=0.045):
    t = trunk(c, lift)
    for z in zs: p, n = t(a, z); ball_at(c, p, r, color, TORSO, (1, 1, 0.55), 'button', anchor=CHEST, seg=10, rings=6, d=n)


def key(c, at, d, L, r, color, bind, anchor, up=FRONT, teeth=2):
    """An old key: a ring to hold, a long shank, a bit with teeth."""
    at, d = Vector(at), Vector(d).normalized(); N, u, v = frame(up, up=d); put(c.add(torus(L * 0.17, r * 1.15, 'bow', seg=14, ring=6), color, bind, anchor=anchor), at + d * L * 0.17, N); c.add(sweep([at + d * L * 0.32, at + d * L], r, ring=7, samples=1, name='shank'), color, bind, anchor=anchor); put(c.add(torus(r * 1.2, r * 0.7, 'stop', seg=10, ring=5), color, bind, anchor=anchor), at + d * L * 0.40, d)
    for k in range(teeth): c.add(sweep([at + d * L * (0.96 - 0.15 * k), at + d * L * (0.96 - 0.15 * k) + u * L * (0.20 - 0.05 * k)], r * 0.95, ring=6, samples=1, name='bit'), color, bind, anchor=anchor)


def pocket(c, a, z, w, h, color, lift=0.085, flap=None, nuts=0):
    p, n = torso(c, a, z, lift); N, u, v = frame(n); c.add(lay(outline([(-w, -h), (w, -h), (w, h), (-w, h)], 0.05, 'pocket', bevel=0.014), p, u, v, N), color, TORSO, anchor=CHEST)
    if flap: c.add(lay(outline([(-w * 1.08, h * 0.35), (w * 1.08, h * 0.35), (w * 1.08, h * 1.12), (-w * 1.08, h * 1.12)], 0.03, 'flap', bevel=0.010), p + N * 0.028, u, v, N), flap, TORSO, anchor=CHEST)
    for k in range(nuts): hazel(c, p + v * h * 1.15 + u * (k - (nuts - 1) / 2) * w * 0.95 + N * 0.01, 0.062, TORSO, CHEST, v + u * 0.3 * (k - (nuts - 1) / 2), 'nut' if k % 2 else 'nut2')


def cap(c, color, peak, band, badge=None, tall=0.20, wide=0.50, at=(0, 0.06, 2.90), tilt=(0.03, 0.07, 1), r=0.40):
    """A cap with a peak, set between the ears."""
    hat(c, at, [(r * 0.95, -0.08), (r, -0.02), (r, tall * 0.45), (wide, tall * 0.95), (wide * 0.94, tall * 1.15), (0.02, tall * 1.28)], color, up=tilt, band=band, bz=0.03, br=r * 1.01, w=0.034); a = Vector(at); c.add(sweep([a + Vector((0, -r * 0.66, 0.00)), a + Vector((0, -r * 1.22, -0.015)), a + Vector((0, -r * 1.56, -0.065))], [r * 0.80, r * 0.76, r * 0.30], flat=0.14, up=UP, ring=13, samples=4, name='peak'), peak, HEAD, anchor=HA)
    if badge: ball_at(c, a + Vector((0, -r * 1.04, tall * 0.42)), 0.060, badge, HEAD, (1, 1.2, 0.5), 'badge', anchor=HA, seg=12, rings=7, d=FRONT)


def door(c):
    dress(c, fur('#a85a2a'), coat='#4a6a3a', coat2='#3a5530', trim='#d8b45a', trousers='#6a4a30', hat='#b8863a', peak='#3a2c20', brass='#e2ae3c', iron='#8b8f98', copper='#c2703c', scarf='#c8a45a')
    squirrel(c, '#5a3a1a', big=1.05, cheeks=1.10, brow='tuft', hair=False); shirt(c, 'coat', 1.0, 2.0); trousers(c, 'trousers', 1.16); sleeves(c, 'coat', x1=1.14, cuff='trim', puff=1.10); collar(c, 'coat2', 0.105, 1.98)
    drape(c, 0.10, 2.74, 1.30, 0.84, 'coat', 'coat2', n=7, lift=0.05, flare=0.14, bind=BACKB, anchor=(0, 0.1, 1.1)); drape(c, -2.74, -0.10, 1.30, 0.84, 'coat', 'coat2', n=7, lift=0.05, flare=0.14, bind=BACKB, anchor=(0, 0.1, 1.1)); belt(c, 1.29, 0.060, 'trousers', lift=0.065); buttons(c, 'brass', (1.80, 1.62, 1.45), 0.17); buttons(c, 'brass', (1.80, 1.62, 1.45), -0.17)
    p, n = torso(c, 0, 1.29, 0.13); c.add(lay(outline([(-0.10, -0.085), (0.10, -0.085), (0.10, 0.085), (-0.10, 0.085)], 0.05, 'buckle', bevel=0.02), p, X, Z, FRONT), 'brass', TORSO, anchor=CHEST)
    cap(c, 'hat', 'peak', 'coat', None, tall=0.24, wide=0.47); key(c, (0, -0.375, 3.12), (0, -0.05, -1), 0.20, 0.018, 'brass', HEAD, HA)
    # whiskers as bushy as a doormat
    for s in (1, -1): [curl(c, [(0.03 * s, -0.672, 2.345), ((0.16 + 0.03 * k) * s, -0.690 + 0.02 * k, 2.315 - 0.045 * k), ((0.30 + 0.02 * k) * s, -0.62 + 0.03 * k, 2.265 - 0.075 * k), ((0.40 - 0.02 * k) * s, -0.56 + 0.03 * k, 2.29 - 0.12 * k)], 0.070, 'tip' if k % 2 == 0 else 'tail', HEAD, up=FRONT, n=3) for k in range(3)]
    # the keys to every door in the roots, and to some that have not been found yet
    B, an = arm(1, 'L'); dn = -UPL; o = Vector((1.74, -0.08, 1.83)) + dn * 0.12; side = Y.cross(dn).normalized(); put(c.add(torus(0.24, 0.026, 'ring', seg=28, ring=8), 'brass', B, anchor=an), o, Y)
    for k in range(7): a = (k - 3) * 0.40; e = (dn * math.cos(a) + side * math.sin(a)).normalized(); key(c, o + e * 0.20 - Y * (0.035 if k % 2 else -0.025), (dn * 1.0 + e * 0.55), 0.31 - 0.03 * (k % 3), 0.021, ('brass', 'iron', 'copper')[k % 3], B, an, up=FRONT + side * 0.3 * (k - 3))
    key(c, torso(c, -0.95, 1.22, 0.20)[0], (-0.12, -0.05, -1), 0.44, 0.026, 'iron', HIPS, HIPA)


def healer(c):
    dress(c, fur('#b8683a'), dress='#fbf6ea', dress2='#ece2cc', apron='#9fdcb0', apron2='#83c598', leaf='#4f9a5c', leaf2='#3a7a48', bag='#a86a3a', bag2='#8a5230', band='#fffdf6', plaster='#f3cfa6')
    squirrel(c, '#4a7a3a', lash=True, hair=False); shirt(c, 'dress', 0.55, 2.0); sleeves(c, 'dress', x1=1.10, cuff='apron', puff=1.18); skirt(c, 'dress', 'dress2', flare=0.22, n=20); drape(c, -0.95, 0.95, 1.24, 0.60, 'apron', 'apron2', n=8, lift=0.085, flare=0.24, bind=HIPS, anchor=HIPA); drape(c, -0.56, 0.56, 1.80, 1.22, 'apron', n=5, lift=0.050, flare=0.02); belt(c, 1.24, 0.055, 'apron2', lift=0.065); collar(c, 'dress2', 0.105, 1.98); braces(c, 'apron2', 1.74, buttons=None)
    p, n = torso(c, 0, 1.42, 0.115); lf(c, p + Vector((-0.14, 0, -0.02)), Z + X * 0.25, n, 0.30, 'leaf', TORSO, CHEST, 'beech', fold=0.12, vein='leaf2')
    # a cap folded out of one big leaf, with a white hem
    at = Vector((0, 0.04, 2.90)); hat(c, at, [(0.36, -0.06), (0.40, 0.0), (0.41, 0.14), (0.30, 0.22), (0.02, 0.25)], 'band', up=(0, 0.05, 1), band='apron2', bz=0.0, br=0.395, w=0.034); [lf(c, at + Vector((0.02 * g, -0.425, -0.01)), (0.75 * g, 0.05, 1), FRONT, 0.27, 'leaf' if g > 0 else 'leaf2', HEAD, HA, 'beech', fold=0.1) for g in (1, -1)]
    # a bag with a leaf on it: bandages, ointment, nuts
    band(c, [(-0.72, 1.95), (-0.10, 1.56), (0.45, 1.30), (0.80, 1.12)], 0.055, 'bag2', lift=0.13); o = Vector((0.80, -0.06, 0.98)); q = (0.3, 0.1, 1.0); put(c.add(block(0.14, 0.27, 0.19, 'bag', cut=0.04), 'bag', HIPS, anchor=q), o, Z); c.add(lay(outline([(-0.28, -0.14), (0.28, -0.14), (0.28, 0.12), (-0.28, 0.12)], 0.04, 'lid', bevel=0.01), o + Vector((0.155, 0, 0.09)), Y, Z, X), 'bag2', HIPS, anchor=q); lf(c, o + Vector((0.185, 0, -0.03)), Z, X, 0.22, 'apron', HIPS, q, 'beech', fold=0.08); turned(c, o + Vector((0.02, 0.10, 0.20)), Z, [(0.09, 0), (0.09, 0.12), (0.01, 0.12)], 'band', HIPS, q, seg=16, name='bandage'); [put(c.add(torus(0.062 - 0.024 * k, 0.012, 'turn', seg=14, ring=5), 'dress2', HIPS, anchor=q), o + Vector((0.02, 0.10, 0.325)), Z) for k in range(2)]
    # and for everything else the nut: a big one, with a plaster on it, so that it knows what it is for
    B, an = arm(-1, 'R'); o = Vector((-1.73, -0.20, 1.83)) + UPR * 0.20; hazel(c, o, 0.235, B, an, UPR); v = UPR; r = Y.cross(v).normalized()
    for d in (r + v * 0.7, r - v * 0.7): d = d.normalized(); c.add(sweep([o - Y * 0.17 - d * 0.155, o - Y * 0.243, o - Y * 0.17 + d * 0.155], 0.045, flat=0.35, up=Y, ring=8, samples=4, name='plaster'), 'plaster', B, anchor=an)


def trader(c):
    dress(c, fur('#9a4a22'), vest='#8a4a2a', vest2='#74391e', lining='#5f2d18', shirt='#f3e8cf', trousers='#4c4a44', shade='#3a6a52', band='#2c4a3c', tie='#3a5a4a', pencil='#efb62e', pink='#e58a80', tip2='#f0d8a8', lead='#2c2a30', brass='#e2ae3c', page='#fbf4e0', cover='#3a5a4a')
    squirrel(c, '#6a4218', big=1.08, cheeks=1.34, brow='tuft', hair=True); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'trousers', 1.14); sleeves(c, 'shirt', x1=1.12, cuff='tie', puff=1.16); [drape(c, 0.17 * s, math.pi * s, 1.90, 1.00, 'vest', 'vest2', n=9, lift=0.055, flare=0.03) for s in (1, -1)]; collar(c, 'shirt', 0.10, 1.98); bow_tie(c, (0, -0.52, 1.90), (0, -1, -0.1), 0.21, 'tie', NECK, NK, knot='tie')
    [band(c, [(0.20 * s, 1.50), (0.30 * s, 1.68), (0.44 * s, 1.84), (0.80 * s, 1.97)], 0.070, 'lining', lift=0.085) for s in (1, -1)]; buttons(c, 'brass', (1.60, 1.44, 1.28), 0.13, 0.040, 0.10); pocket(c, 0.62, 1.26, 0.15, 0.11, 'vest2', 0.105, nuts=3); pocket(c, -0.62, 1.26, 0.15, 0.11, 'vest2', 0.105, nuts=2)
    t = trunk(c, 0.15); c.add(sweep([t(0.13, 1.44)[0], t(-0.08, 1.33)[0], t(-0.30, 1.32)[0], t(-0.50, 1.38)[0]], 0.015, ring=5, samples=5, name='chain'), 'brass', TORSO, anchor=CHEST)
    # an eyeshade, for looking at prices
    at = Vector((0, 0.05, 2.80)); loop(c, [(math.cos(k / 26 * TAU) * 0.485, 0.05 + math.sin(k / 26 * TAU) * 0.470, 2.80 + 0.03 * math.sin(k / 26 * TAU)) for k in range(26)], 0.045, 'band', HEAD, HA, ring=8, flat=0.7, name='band'); c.add(sweep([(0, -0.38, 2.82), (0, -0.60, 2.86), (0, -0.80, 2.83)], [0.40, 0.42, 0.24], flat=0.075, up=UP, ring=16, samples=5, name='shade'), 'shade', HEAD, anchor=HA)
    # the pencil behind the ear; it has been looking for it all morning
    a, d = Vector((0.52, 0.16, 2.72)), Vector((0.10, -0.92, 0.20)).normalized(); c.add(sweep([a - d * 0.20, a + d * 0.52], 0.040, ring=6, samples=1, name='pencil', smooth_shade=False), 'pencil', HEAD, anchor=HA); c.add(sweep([a + d * 0.52, a + d * 0.63], [0.040, 0.014], ring=6, samples=1, name='point', smooth_shade=False), 'tip2', HEAD, anchor=HA); c.add(sweep([a + d * 0.61, a + d * 0.66], [0.016, 0.003], ring=6, samples=1, name='lead'), 'lead', HEAD, anchor=HA); c.add(sweep([a - d * 0.27, a - d * 0.19], 0.043, ring=9, samples=1, name='rubber'), 'pink', HEAD, anchor=HA)
    # the list of everything that he has put somewhere safe
    B, an = arm(-1, 'R'); u = UPR; r = Y.cross(u).normalized(); o = Vector((-1.76, -0.22, 1.83)) + u * 0.16; c.add(lay(outline([(-0.23, -0.29), (0.23, -0.29), (0.23, 0.29), (-0.23, 0.29)], 0.04, 'board', bevel=0.012), o, r, u, FRONT), 'cover', B, anchor=an); c.add(lay(outline([(-0.19, -0.26), (0.19, -0.26), (0.19, 0.22), (-0.19, 0.22)], 0.018, 'page'), o - Y * 0.028, r, u, FRONT), 'page', B, anchor=an); c.add(sweep([o + u * 0.27 - Y * 0.045 - r * 0.09, o + u * 0.27 - Y * 0.045 + r * 0.09], 0.032, ring=7, samples=1, name='clip'), 'brass', B, anchor=an)
    [c.add(sweep([o + u * (0.14 - 0.075 * k) - r * 0.14 - Y * 0.040, o + u * (0.14 - 0.075 * k) + r * (0.14 - 0.06 * (k % 3)) - Y * 0.040], 0.010, ring=4, samples=1, name='line'), 'lead', B, anchor=an) for k in range(5)]


def elder(c):
    dress(c, fur('#b8b0a8', cream='#f6f1e8', tuft='#8c847e', nose='#7a4a48', tip='#f4f0ea', tail='#cbc4bc', tail2='#9a928b', paw='#9a928b'), shawl='#6a4a7a', shawl2='#7c5a8e', dress='#8a5a5c', dress2='#7a4d50', lace='#efe4d0', steel='#d3a94a', wood='#6e4a2c', pin='#7a5230', leaf='#d8922a', fringe='#e8dcc8')
    squirrel(c, '#6a8094', brow='tip', old=True, lid='fur', hair=False, tail=dict(L=0.88, R=0.92, droop=0.10, seed=4)); shirt(c, 'dress', 0.55, 2.0); sleeves(c, 'dress', x1=1.12, cuff='lace', puff=1.14); skirt(c, 'dress', 'dress2', flare=0.22, n=20)
    # the shawl: over the shoulders, crossed in front, held by an acorn
    drape(c, 0.30, 2.70, 2.00, 1.30, 'shawl', 'shawl2', n=9, lift=0.10, flare=0.17, bind=NECK, anchor=NK); drape(c, -2.70, -0.30, 2.00, 1.30, 'shawl', 'shawl2', n=9, lift=0.10, flare=0.17, bind=NECK, anchor=NK); drape(c, 2.60, 3.68, 2.00, 1.16, 'shawl2', 'shawl', n=6, lift=0.10, flare=0.10, bind=NECK, anchor=NK)
    for s in (1, -1): c.add(sweep([torso(c, 0.62 * s, 1.96, 0.13)[0], torso(c, 0.36 * s, 1.80, 0.15)[0], torso(c, 0.0, 1.62, 0.16)[0], torso(c, -0.34 * s, 1.36, 0.14)[0], torso(c, -0.42 * s, 1.14, 0.13)[0]], [0.13, 0.15, 0.09, 0.14, 0.17], flat=0.34, up=FRONT, ring=10, samples=5, name='shawl'), 'shawl' if s > 0 else 'shawl2', NECK, anchor=NK); [c.add(sweep([torso(c, (-0.42 + 0.09 * (k - 1.5)) * s, 1.09, 0.16)[0], torso(c, (-0.42 + 0.10 * (k - 1.5)) * s, 0.94, 0.17)[0]], [0.016, 0.026], ring=5, samples=1, name='fringe'), 'fringe', NECK, anchor=NK) for k in range(4)]
    for k in range(21):
        a = 0.55 + k * (TAU - 1.10) / 20
        if abs(a - math.pi) < 0.50: continue
        p, n = over(c, a, 1.30); p = p + n * 0.27; c.add(sweep([p, p - Z * 0.15], [0.018, 0.028], ring=5, samples=1, name='fringe'), 'fringe', NECK, anchor=NK)
    p, n = torso(c, 0, 1.62, 0.23); acorn(c, p, Z + n * 0.15, 0.085, NECK, NK, rows=2, stalk=0.06); collar(c, 'lace', 0.095, 2.00)
    # her hair is up; what holds it is a twig that has begun to grow
    ball_at(c, (0, 0.14, 3.04), 1.0, 'tip', HEAD, (0.24, 0.23, 0.20), 'bun', anchor=HA, seg=18, rings=11); [curl(c, [(math.sin(a) * 0.23, 0.14 - math.cos(a) * 0.22, 2.94), (math.sin(a + 0.5) * 0.255, 0.14 - math.cos(a + 0.5) * 0.245, 3.08), (math.sin(a + 1.1) * 0.11, 0.14 - math.cos(a + 1.1) * 0.11, 3.24)], 0.052, 'tail', HEAD, HA, up=(math.sin(a), -math.cos(a), 0.2)) for a in (0, 1.26, 2.51, 3.77, 5.03)]
    for k in range(6): a = (k - 2.5) * 0.36; curl(c, [(math.sin(a) * 0.16, -0.02, 2.96), (math.sin(a) * 0.34, -0.20, 2.95), (math.sin(a) * 0.46, -0.28 + 0.10 * abs(k - 2.5), 2.86 - 0.02 * abs(k - 2.5))], 0.070, 'tip', HEAD, HA, up=(0, -0.6, 1), n=3)
    a, b2 = Vector((-0.38, 0.06, 2.98)), Vector((0.40, 0.18, 3.16)); c.add(sweep([a, a.lerp(b2, 0.5), b2], [0.020, 0.028, 0.020], ring=7, samples=2, name='twig'), 'pin', HEAD, anchor=HA); lf(c, b2, (0.6, -0.2, 0.7), FRONT, 0.20, 'leaf', HEAD, HA, 'oak'); lf(c, b2 - X * 0.08, (0.3, -0.3, 0.9), FRONT, 0.15, 'leaf', HEAD, HA, 'oak')
    specs(c, 0.170, 'steel', 1.0, x=0.248, y=-0.625, z=2.600); c.add(sweep([(0.60, 0.05, 2.70), (0.66, 0.00, 2.40), (0.50, -0.05, 2.12)], 0.012, ring=5, samples=5, name='cord'), 'steel', HEAD, anchor=HA)
    B, an, o, u = upright(c, 1, 'L', 0.57, 0.28, 0.042, 'wood'); acorn(c, o + u * 0.40, u, 0.115, B, an, rows=3, stalk=0.05)


def roaster(c):
    dress(c, fur('#b0602c'), coat='#fbf6ea', coat2='#e9dfca', apron='#c98a3e', apron2='#b27630', stripe='#f6e3b8', trousers='#5e5148', scarf='#b8382c', hat='#fffcf4', hat2='#e8dcc4', iron='#3c3a40', iron2='#5a5860', wood='#a8683a', glaze='#d98a2c', glaze2='#8a4416', paper='#f2e2c0', paper2='#c8442e')
    squirrel(c, '#5a3418', big=1.15, cheeks=1.22, brow='tuft', hair=False); shirt(c, 'coat', 1.0, 2.0); trousers(c, 'trousers', 1.34); sleeves(c, 'coat', x1=1.08, cuff='coat2', puff=1.20); drape(c, -1.00, 1.00, 1.38, 0.56, 'apron', 'apron2', n=11, lift=0.075, flare=0.18, bind=BACKB, hang=0.03); drape(c, -0.55, 0.55, 1.80, 1.36, 'apron', 'apron2', n=5, lift=0.050, flare=0.02); belt(c, 1.38, 0.052, 'stripe', lift=0.075); braces(c, 'apron2', 1.74, buttons='stripe'); collar(c, 'scarf', 0.115, 1.98)
    for k in range(2): p, n = torso(c, 0.05 * (2 * k - 1), 1.86, 0.12); c.add(sweep([p, p + Vector((0.12 * (2 * k - 1), -0.06, -0.21))], [0.070, 0.030], flat=0.4, up=FRONT, ring=8, samples=2, name='knot'), 'scarf', NECK, anchor=NK)
    # a cook's cap that has sat down to one side
    at = Vector((0, 0.05, 2.89)); hat(c, at, [(0.38, -0.07), (0.405, 0.0), (0.405, 0.17), (0.02, 0.19)], 'hat', up=(0.02, 0.05, 1), band='apron', bz=0.02, br=0.405, w=0.036)
    for k in range(9): a = k / 9 * TAU; o = at + Vector((math.sin(a) * 0.33 + 0.05, 0.02 - math.cos(a) * 0.33, 0.26 - 0.08 * math.sin(a))); ball_at(c, o, 0.185, 'hat' if k % 2 else 'hat2', HEAD, (1, 1, 0.82), 'puff', anchor=HA, seg=13, rings=8)
    ball_at(c, at + Vector((0.07, 0.03, 0.30)), 0.34, 'hat', HEAD, (1.05, 1.05, 0.52), 'puff', anchor=HA, seg=18, rings=9, d=(0.22, 0, 1))
    # the pan, and today's nuts in it
    B, an = arm(-1, 'R'); u = UPR; o = Vector((-1.72, -0.18, 1.83)); fd = Vector((0.0, -1, 0)); c.add(sweep([o + Y * 0.10, o + fd * 0.12, o + fd * 0.34 + u * 0.03], [0.036, 0.040, 0.030], ring=9, samples=3, name='handle'), 'wood', B, anchor=an); q = o + fd * 0.66 + u * 0.02; turned(c, q, u, [(0.26, -0.02), (0.31, 0.02), (0.36, 0.11), (0.345, 0.11), (0.30, 0.035), (0.01, 0.03)], 'iron', B, an, seg=26, name='pan', sharp=50); put(c.add(torus(0.352, 0.016, 'rim', seg=26, ring=6), 'iron2', B, anchor=an), q + u * 0.11, u); N, e1, e2 = frame(u, up=Y)
    for k in range(13): a = k * 2.4; r = 0.075 * math.sqrt(k); hazel(c, q + (e1 * math.cos(a) + e2 * math.sin(a)) * r + u * (0.105 + 0.05 * (1 - r / 0.28)), 0.070, B, an, (u + (e1 * math.cos(a * 1.7) + e2 * math.sin(a * 1.3)) * 0.8), ('glaze', 'nut', 'glaze2')[k % 3])
    # a paper bag; the customer has got as far as the second step
    B, an = arm(1, 'L'); u = UPL; o = Vector((1.72, -0.20, 1.83)); turned(c, o - u * 0.20, u, [(0.02, 0), (0.10, 0.18), (0.175, 0.42), (0.165, 0.42), (0.02, 0.34)], 'paper', B, an, seg=18, name='bag', sharp=60); put(c.add(torus(0.125, 0.018, 'stripe', seg=18, ring=6), 'paper2', B, anchor=an), o + u * 0.05, u); [hazel(c, o + u * 0.23 + Vector((math.cos(k * 1.6), math.sin(k * 1.6), 0)) * (0.075 if k else 0), 0.070, B, an, u + X * 0.3 * (k - 2), ('glaze', 'nut', 'glaze2')[k % 3]) for k in range(5)]


def kid(c):
    dress(c, fur('#c8743a'), shirt='#e8b03a', shirt2='#fbf0d0', shorts='#4a7a86', shorts2='#3b656f', wood='#a8703c', iron='#9aa4ae', earth='#6a4630', brass='#e2ae3c')
    squirrel(c, '#5a3a1a', big=0.90, head=1.24, eye=0.172, cheeks=1.05, hair=True, earat=(0.38, 0.10, 2.86), ears=0.36, tail=dict(L=1.34, R=1.40, x=0.40, rows=12, per=8, seed=2)); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'shorts', 1.20, hem='shorts2', leg=0.50); sleeves(c, 'shirt', x1=0.86, cuff='shirt2', puff=1.10); [belt(c, z, 0.045, 'shirt2', lift=0.018, bind=TORSO) for z in (1.56, 1.78)]; drape(c, -0.46, 0.46, 1.66, 1.18, 'shorts', n=4, lift=0.050, flare=0.01); braces(c, 'shorts', 1.62, r=0.060, buttons='brass'); collar(c, 'shirt2', 0.09, 1.96); pocket(c, 0, 1.38, 0.13, 0.09, 'shorts2', 0.105, nuts=2)
    # half of an acorn, for the head. The other half is still being looked for
    acorn_cap(c, (0.02, 0.04, 2.93), (0.10, -0.06, 1), 0.44, 0.30, HEAD, HA, rows=5, stalk=0.20)
    # earth on the nose, earth on the cheek, a spade
    for s, (x, yy, z, r) in enumerate(((0.10, -0.84, 2.45, 0.040), (0.44, -0.62, 2.30, 0.062), (-0.36, -0.68, 2.20, 0.050), (0.30, -0.71, 2.18, 0.034))): ball_at(c, (x, yy + 0.02, z), r, 'earth', HEAD, (1.3, 0.35, 0.9), 'smear', seg=9, rings=5)
    B, an = staff(c, -1, 'R', 0.86, 1.96, 0.036, 'wood', y=-0.20); c.add(sweep([(-0.86, -0.20, 1.70), (-0.84, -0.20, 1.83), (-0.86, -0.20, 1.96)], 0.036, ring=8, samples=3, name='grip'), 'wood', B, anchor=an); c.add(lay(outline([(-0.15, 0.02), (0.15, 0.02), (0.145, -0.24), (0.0, -0.40), (-0.145, -0.24)], 0.03, 'blade', bevel=0.008), Vector((-1.94, -0.20, 1.83)), Z, X, FRONT), 'iron', B, anchor=an); ball_at(c, (-2.22, -0.235, 1.83), 0.085, 'earth', B, (1.2, 0.4, 1.0), 'clod', anchor=an, seg=9, rings=6)


def flag(c, at, u, r, L, W, color, pole, bind, anchor, knob='brass', wave=0.05, n=-Y):
    """A pennant on its stick."""
    at, u, r = Vector(at), Vector(u).normalized(), Vector(r).normalized(); c.add(sweep([at, at + u * L], [0.018, 0.015], ring=7, samples=1, name='pole'), pole, bind, anchor=anchor); ball_at(c, at + u * L, 0.030, knob, bind, name='knob', anchor=anchor, seg=9, rings=6); top = at + u * (L - 0.03); H = W * 0.62; VV, FF = [], []
    for i in range(7): t = i / 6; b = n * math.sin(t * math.pi * 1.6) * wave; VV += [top + r * W * t + b - u * H * 0.5 * t, top + r * W * t + b - u * (H - H * 0.5 * t)]
    for i in range(6): FF.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    ob = mesh_obj('pennant', VV, FF); mod(ob, 'SOLIDIFY', thickness=0.014, offset=0); c.add(ob, color, bind, anchor=anchor)


def scroll(c, a, b, r, bind, anchor, page='page', band='ribbon', end='page2'):
    """A rolled map, tied with a ribbon."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); L = (b - a).length; turned(c, a, d, [(r, 0), (r, L), (r * 0.72, L), (r * 0.66, L - 0.03), (0.01, L - 0.03)], page, bind, anchor, seg=14, name='roll', sharp=40); put(c.add(torus(r * 0.44, r * 0.10, 'curl', seg=12, ring=5), end, bind, anchor=anchor), b - d * 0.02, d); put(c.add(torus(r * 1.02, r * 0.16, 'ribbon', seg=14, ring=6), band, bind, anchor=anchor), a.lerp(b, 0.55), d)


def mapper(c):
    dress(c, fur('#a04e24'), coat='#3a5a7a', coat2='#2e4962', shirt='#f0e4c8', trousers='#7a6648', hat='#c8a060', band='#8a3a2a', page='#f6e8c6', page2='#c9a86a', ribbon='#c23a30', flag='#d8382c', wood='#7a5230', brass='#e2ae3c', case='#7a4a2c', case2='#5f3820', glass='#bfe0ea', ink='#4a6a86')
    squirrel(c, '#3a6a7a', lash=True, hair=True, earat=(0.40, 0.14, 2.76), ears=0.46); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'trousers', 1.16); sleeves(c, 'coat', x1=1.10, cuff='shirt', puff=1.14); [drape(c, 0.26 * s, 2.74 * s, 1.92, 0.90, 'coat', 'coat2', n=9, lift=0.055, flare=0.10, bind=BACKB) for s in (1, -1)]; drape(c, 2.45, 3.83, 1.92, 1.22, 'coat', 'coat2', n=5, lift=0.055, flare=0.03, bind=BACKB); collar(c, 'coat2', 0.105, 1.98); belt(c, 1.18, 0.052, 'case', lift=0.075); pocket(c, 0.72, 1.46, 0.13, 0.10, 'coat2', 0.105, flap='coat'); pocket(c, -0.72, 1.46, 0.13, 0.10, 'coat2', 0.105, flap='coat')
    hat(c, (0, 0.07, 2.92), [(0.42, -0.02), (0.68, -0.08), (0.69, -0.04), (0.44, 0.03), (0.40, 0.20), (0.27, 0.29), (0.02, 0.27)], 'hat', up=(-0.05, 0.08, 1), band='band', bz=0.08, br=0.425, w=0.042); flag(c, (0.34, -0.10, 3.02), (0.15, 0, 1), (1, 0.2, 0), 0.36, 0.22, 'flag', 'wood', HEAD, HA)
    # a quiver full of maps of places where nothing was
    q0, q1 = Vector((-0.42, 0.62, 1.16)), Vector((-0.56, 0.60, 2.02)); turned(c, q0, q1 - q0, [(0.15, 0), (0.19, 0.03), (0.20, 0.84), (0.175, 0.84), (0.16, 0.70), (0.01, 0.70)], 'case', BACKB, AN, seg=18, name='quiver', sharp=50); [put(c.add(torus(0.200, 0.024, 'hoop', seg=18, ring=6), 'case2', BACKB, anchor=AN), q0.lerp(q1, t), q1 - q0) for t in (0.12, 0.92)]
    for k, (x, yy, h) in enumerate(((-0.08, 0.02, 0.62), (0.07, -0.05, 0.46), (0.03, 0.09, 0.78))): scroll(c, q0.lerp(q1, 0.72) + Vector((x, yy, 0)), q0.lerp(q1, 0.72) + Vector((x * 1.5, yy * 1.5, h)), 0.072, BACKB, AN)
    band(c, [(-2.6, 1.86), (-0.90, 1.98), (-0.30, 1.70), (0.45, 1.36), (1.5, 1.20), (2.5, 1.20)], 0.042, 'case2', lift=0.115)
    # one more flag for the Great Map, and the newest map, still open at one end
    B, an = arm(-1, 'R'); u = UPR; o = Vector((-1.74, -0.17, 1.83)); flag(c, o - u * 0.20, u, Y.cross(u) * -1 - Y * 0.5, 1.00, 0.40, 'flag', 'wood', B, an, wave=0.06)
    B, an = arm(1, 'L'); u = UPL; o = Vector((1.74, -0.22, 1.83)); scroll(c, o - Y.cross(u) * 0.10 - u * 0.40, o - Y.cross(u) * 0.10 + u * 0.40, 0.075, B, an, band='page2')
    t = trunk(c, 0.15); p = t(0.10, 1.30)[0]; put(c.add(torus(0.115, 0.022, 'lens', seg=20, ring=7), 'brass', TORSO, anchor=CHEST), p + Vector((0, -0.02, 0.10)), FRONT); ball_at(c, p + Vector((0, -0.02, 0.10)), 0.105, 'glass', TORSO, (1, 1, 0.20), 'glass', anchor=CHEST, seg=14, rings=6, d=FRONT); c.add(sweep([p + Vector((0, -0.02, -0.02)), p + Vector((0.02, 0.0, -0.20))], [0.020, 0.028], ring=7, samples=1, name='handle'), 'wood', TORSO, anchor=CHEST); c.add(sweep([p + Vector((0, -0.02, 0.21)), t(0.22, 1.70)[0], (0.24, -0.30, 1.96)], 0.012, ring=5, samples=4, name='cord'), 'case2', TORSO, anchor=CHEST)


def stairs(c):
    dress(c, fur('#8a3e1e'), coat='#7a5a2a', coat2='#654820', trim='#d8a83a', trousers='#4e4438', hat='#d8a83a', peak='#3a2a1c', band='#7a5a2a', brass='#e2ae3c', cord='#c2382e', wood='#8a5a34', wire='#b9b2a2', b1='#c2382e', b2='#e8b03a', b3='#3f7a86', b4='#f3e8cf')
    squirrel(c, '#6a5a1a', cheeks=0.98, hair=False, tail=dict(seed=6)); shirt(c, 'coat', 1.0, 2.0); trousers(c, 'trousers', 1.16); sleeves(c, 'coat', x1=1.12, cuff='trim', puff=1.10); [drape(c, 0.06 * s, 2.74 * s, 1.24, 0.88, 'coat', 'coat2', n=7, lift=0.05, flare=0.12, bind=BACKB, anchor=(0, 0.1, 1.1)) for s in (1, -1)]; belt(c, 1.23, 0.055, 'trim', lift=0.065); collar(c, 'coat2', 0.105, 1.98); buttons(c, 'brass', (1.78, 1.62, 1.46, 1.32), 0.0); band(c, [(-0.66, 1.94), (-0.05, 1.58), (0.62, 1.24)], 0.050, 'trim', lift=0.06)
    for s, side in ((1, 'L'), (-1, 'R')):   # little steps on the shoulders: one for every thousand
        for k in range(3): c.add(lay(outline([(-0.115, -0.022), (0.115, -0.022), (0.115, 0.022), (-0.115, 0.022)], 0.03, 'step'), Vector((s * (0.62 + 0.085 * k), -0.02, 2.095 - 0.012 * k)), Y, X, Z), 'brass', 'near:UpperArm.' + side, anchor=(0.7 * s, 0.17, 1.83))
    # a round cap like a railwayman's
    at = Vector((0, 0.06, 2.90)); hat(c, at, [(0.38, -0.08), (0.40, -0.02), (0.40, 0.20), (0.36, 0.25), (0.02, 0.26)], 'hat', up=(0.02, 0.07, 1), band='band', bz=0.05, br=0.405, w=0.040); put(c.add(torus(0.375, 0.022, 'edge', seg=26, ring=6), 'band', HEAD, anchor=HA), at + Vector((0, 0.016, 0.23)), (0.02, 0.07, 1)); c.add(sweep([at + Vector((0, -0.27, -0.01)), at + Vector((0, -0.50, -0.02)), at + Vector((0, -0.63, -0.07))], [0.32, 0.30, 0.11], flat=0.14, up=UP, ring=13, samples=4, name='peak'), 'peak', HEAD, anchor=HA); lf(c, at + Vector((0, -0.425, 0.03)), (0.0, 0.10, 1), FRONT, 0.20, 'brass', HEAD, HA, 'oak', fold=0.1)
    # the whistle: once for up, twice for down
    t = trunk(c, 0.10); p = t(-0.12, 1.50)[0] + FRONT * 0.03; [c.add(sweep([(0.24 * s, -0.36, 1.98), t(0.16 * s - 0.05, 1.74)[0], p + Z * 0.05], 0.018, ring=5, samples=5, name='cord'), 'cord', TORSO, anchor=CHEST) for s in (1, -1)]; ball_at(c, p + Vector((-0.03, -0.02, -0.02)), 0.075, 'brass', TORSO, (1, 0.75, 1), 'whistle', anchor=CHEST, seg=14, rings=9); c.add(sweep([p + Vector((-0.01, -0.02, 0.03)), p + Vector((0.15, -0.03, 0.03))], [0.044, 0.036], flat=0.8, up=Y, ring=8, samples=1, name='mouthpiece'), 'brass', TORSO, anchor=CHEST)
    # the counting beads: three thousand, and one that is left over
    B, an = arm(-1, 'R'); u = UPR; r = Y.cross(u).normalized(); o = Vector((-1.76, -0.22, 1.83)) + u * 0.22; w, h = 0.30, 0.31
    for s in (1, -1): c.add(sweep([o + r * w * s - u * h, o + r * w * s + u * h], 0.034, ring=8, samples=1, name='frame'), 'wood', B, anchor=an); c.add(sweep([o - r * (w + 0.03) + u * h * s, o + r * (w + 0.03) + u * h * s], 0.034, ring=8, samples=1, name='frame'), 'wood', B, anchor=an)
    for j in range(5):
        v = u * (0.21 - 0.105 * j); c.add(sweep([o + v - r * w, o + v + r * w], 0.010, ring=5, samples=1, name='wire'), 'wire', B, anchor=an); left = (4, 2, 5, 1, 3)[j]
        for k in range(6): x = -w + 0.075 + 0.072 * k if k < left else w - 0.075 - 0.072 * (5 - k); ball_at(c, o + v + r * x, 0.044, ('b1', 'b2', 'b3', 'b4', 'b1')[j], B, (0.76, 1, 1), 'bead', anchor=an, seg=10, rings=7, d=r)


def guard(c):
    dress(c, fur('#9a5428'), tunic='#5a6a8a', tunic2='#4a5874', shirt='#d9cfba', trousers='#5a4a3c', pot='#8a94a8', pot2='#6d778c', dark2='#3a3d46', leather='#6e4428', brass='#e2ae3c', wood='#a8743c', pillow='#f4efe2', pillow2='#c8506a', cover='#c8506a', cover2='#e8c06a', grain='#7c5228', lid='#8a4a22')
    squirrel(c, '#6a5228', big=1.12, cheeks=1.16, brow='tuft', lid='lid', sleepy=True, eye=0.158, hair=False, ears=0.36, earat=(0.47, 0.12, 2.62), tail=dict(L=0.94, R=1.06, seed=8)); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'trousers', 1.24); sleeves(c, 'shirt', x1=1.08, cuff='leather', puff=1.16); [drape(c, 0.02 * s, 1.15 * s, 1.92, 0.78, 'tunic', 'tunic2', n=5, lift=0.060, flare=0.10, bind=TORSO, hang=0.04) for s in (1, -1)]; drape(c, 2.0, 4.28, 1.92, 1.20, 'tunic', 'tunic2', n=9, lift=0.060, flare=0.05, bind=BACKB); belt(c, 1.20, 0.068, 'leather', lift=0.10); p, n = torso(c, 0, 1.20, 0.18); put(c.add(torus(0.085, 0.024, 'buckle', seg=16, ring=6), 'brass', TORSO, anchor=CHEST), p, FRONT); collar(c, 'tunic2', 0.115, 1.98)
    p, n = torso(c, 0, 1.56, 0.115); acorn(c, p + n * 0.01, Z, 0.105, TORSO, CHEST, rows=2, stalk=0.05)
    # the best pot of the kitchen; soup is served late when he is on guard
    at = Vector((0, 0.06, 2.90)); turned(c, at, (0.09, 0.02, 1), [(0.55, -0.12), (0.59, -0.10), (0.59, -0.06), (0.545, -0.05), (0.545, 0.24), (0.50, 0.34), (0.38, 0.40), (0.02, 0.42)], 'pot', HEAD, HA, seg=30, name='pot', sharp=50); put(c.add(torus(0.553, 0.018, 'seam', seg=30, ring=6), 'pot2', HEAD, anchor=HA), at + Vector((0.02, 0, 0.20)), (0.09, 0.02, 1)); c.add(sweep([(0.56, 0.05, 2.98), (0.84, 0.03, 3.00), (1.12, 0.02, 2.96)], [0.050, 0.040, 0.054], flat=0.5, up=UP, ring=9, samples=3, name='handle'), 'dark2', HEAD, anchor=HA); [ball_at(c, (0.555 + 0.01, 0.05 + 0.07 * k, 2.98), 0.028, 'brass', HEAD, name='rivet', anchor=HA, seg=8, rings=5) for k in (-1, 1)]; [c.add(sweep([(0.54 * s, -0.02, 2.80), (0.50 * s, -0.16, 2.36), (0.18 * s, -0.36, 2.04)], 0.022, flat=0.6, up=X, ring=6, samples=5, name='strap'), 'leather', HEAD, anchor=HA) for s in (1, -1)]
    # his pike is a wooden spoon, and it helps him to stand
    B, an, o, u = upright(c, -1, 'R', 0.57, 1.55, 0.040, 'wood'); ball_at(c, o + u * 1.72 - Y * 0.02, 1.0, 'wood', B, (0.19, 0.075, 0.27), 'spoon', anchor=an, seg=18, rings=10, d=u); ball_at(c, o + u * 1.73 - Y * 0.062, 1.0, 'grain', B, (0.135, 0.050, 0.205), 'hollow', anchor=an, seg=16, rings=8, d=u); c.add(sweep([o - u * 0.16, o + u * 0.16], 0.060, ring=9, samples=1, name='grip'), 'cover', B, anchor=an); put(c.add(torus(0.055, 0.020, 'cord', seg=12, ring=6), 'cover2', B, anchor=an), o + u * 1.38, u)
    # and the pillow is evidence
    B, an = arm(1, 'L'); o = Vector((1.44, -0.30, 1.76)); u = UPL; ball_at(c, o, 1.0, 'pillow', B, (0.40, 0.18, 0.29), 'pillow', anchor=an, seg=20, rings=11); [ball_at(c, o + Vector((0.34 * a, 0, 0.235 * d)), 0.082, 'pillow2', B, (1, 0.7, 1), 'corner', anchor=an, seg=9, rings=6) for a in (1, -1) for d in (1, -1)]; [c.add(sweep([o + Vector((0.10 * k, -0.160, -0.19)), o + Vector((0.10 * k, -0.186, 0.0)), o + Vector((0.10 * k, -0.160, 0.19))], 0.016, ring=5, samples=3, name='stripe'), 'pillow2', B, anchor=an) for k in range(-2, 3)]


def catcher(c):
    dress(c, {**fur('#c06a30'), **LEAVES}, tunic='#d8983a', tunic2='#c2822a', shirt='#f4e8cc', trousers='#5a6a4a', scarf='#b84a2a', scarf2='#cf6138', wood='#8a5a34', net='#f2ecd8', hoop='#a8743c', bag='#7a5a38', bag2='#5f4428', red='#c8452a')
    squirrel(c, '#4a7a4a', lash=True, hair=True, ears=0.44, cheeks=0.96, tail=dict(L=1.06, seed=11)); shirt(c, 'shirt', 1.0, 2.0); trousers(c, 'trousers', 1.24); sleeves(c, 'shirt', x1=1.10, cuff='scarf', puff=1.12); [drape(c, 0.03 * s, 2.74 * s, 1.92, 0.94, 'tunic', 'tunic2', n=9, lift=0.055, flare=0.12, bind=BACKB) for s in (1, -1)]; drape(c, 2.4, 3.88, 1.92, 1.22, 'tunic', 'tunic2', n=5, lift=0.055, flare=0.03, bind=BACKB); belt(c, 1.24, 0.052, 'bag2', lift=0.085)
    for k in range(9): a = (k - 4) * 0.42; p, n = over(c, a, 1.00); p = p + n * 0.215; lf(c, p, -Z + n * 0.2, n, 0.22, GOLD[k % 4], HIPS, HIPA, 'oak')
    # the scarf is tied to the side; the wind has had the ends
    collar(c, 'scarf', 0.120, 1.98); [c.add(sweep([(0.34, -0.26, 1.96), (0.46 + 0.08 * k, -0.44, 1.80 - 0.05 * k), (0.52 + 0.14 * k, -0.50, 1.52 - 0.02 * k)], [0.055, 0.085, 0.075], flat=0.3, up=FRONT, ring=9, samples=4, name='end'), 'scarf2' if k else 'scarf', NECK, anchor=NK) for k in range(2)]
    # a band round the brow, with number six hundred and twelve in it
    loop(c, [(math.cos(k / 26 * TAU) * 0.500, 0.05 + math.sin(k / 26 * TAU) * 0.480, 2.79 + 0.05 * math.sin(k / 26 * TAU)) for k in range(26)], 0.046, 'scarf', HEAD, HA, ring=8, flat=0.7, name='band'); lf(c, (0.32, -0.34, 2.84), (0.35, -0.10, 1), FRONT, 0.36, 'red', HEAD, HA, 'maple', vein='g3'); lf(c, (0.22, -0.40, 2.84), (-0.05, -0.05, 1), FRONT, 0.26, 'g3', HEAD, HA, 'beech', vein='g1')
    # leaves in the fur, and nobody has told her
    for k in range(13): p, e, q, d = c.brush(0.20 + 0.052 * k, k * 2.0 + 0.6); lf(c, p + e * q * 1.02, d + e * 0.55 + X * 0.4 * (rnd(k, 3) - 0.5), e, 0.30 + 0.06 * (k % 3), (GOLD + ('red',))[k % 5], HIPS, HIP, ('maple', 'oak', 'beech')[k % 3])
    for at, d in (((-0.40, -0.10, 2.92), (-0.5, -0.3, 0.8)), ((-0.05, 0.36, 2.86), (0.2, 0.8, 0.6))): lf(c, at, d, FRONT, 0.24, 'g2', HEAD, HA, 'oak')
    # the bag of wishes
    band(c, [(0.70, 1.95), (0.10, 1.60), (-0.50, 1.36), (-0.80, 1.16)], 0.050, 'bag2', lift=0.105); o = Vector((-0.80, -0.08, 0.98)); q = (-0.3, 0.1, 1.0); ball_at(c, o, 1.0, 'bag', HIPS, (0.17, 0.25, 0.22), 'bag', anchor=q, seg=16, rings=10); put(c.add(torus(0.165, 0.030, 'mouth', seg=18, ring=6, scale=(0.75, 1.1, 1)), 'bag2', HIPS, anchor=q), o + Z * 0.16, Z); [lf(c, o + Vector((0.02 * k, 0.09 * (k - 1.5), 0.14)), (-0.15, 0.25 * (k - 1.5), 1), (-1, 0, 0.2), 0.26, GOLD[k], HIPS, q, ('maple', 'oak')[k % 2]) for k in range(4)]
    # the net
    B, an, o, u = upright(c, -1, 'R', 0.57, 1.10, 0.034, 'wood'); r = Y.cross(u).normalized(); R = 0.36; ce = o + u * (1.10 + R); loop(c, [ce + r * math.cos(k / 24 * TAU) * R + u * math.sin(k / 24 * TAU) * R for k in range(24)], 0.026, 'hoop', B, an, ring=7, name='hoop'); D = Y * 0.62 - u * 0.30; sag = lambda k, t: ce + (r * math.cos(k / 12 * TAU) + u * math.sin(k / 12 * TAU)) * R * (1 - t) ** 0.55 + D * t
    [c.add(sweep([sag(k + g * 1.6 * t, t) for t in (0, 0.25, 0.5, 0.75, 0.97)], 0.011, ring=4, samples=1, name='mesh'), 'net', B, anchor=an) for k in range(12) for g in (1, -1)]; lf(c, ce + D * 0.30 - u * 0.16, u + r * 0.3, FRONT, 0.36, 'g3', B, an, 'maple', vein='g1'); lf(c, ce + D * 0.45 - r * 0.05 - u * 0.05, u * 0.6 - r * 0.7, FRONT, 0.28, 'red', B, an, 'oak')


def warden(c):
    dress(c, {**fur('#b8562a', cream='#fbead0'), **LEAVES}, gown='#7a3a22', gown2='#682f1a', sash='#e8c04a', trim='#e8c04a', robe='#b8741c', robe2='#9c5e16', wood='#8a5a34', green='#6a9a3c', green2='#8ab84a', gem='#f2a02c')
    squirrel(c, '#c07a1e', big=1.06, head=1.05, lash=True, brow='tuft', hair=False, slim=0.84, ears=0.50, tuft=0.32, cheeks=0.98, tail=dict(L=1.22, R=1.12, x=0.56, rows=12, seed=13)); shirt(c, 'gown', 0.55, 2.0); sleeves(c, 'gown', x1=1.18, cuff='trim', puff=1.20); skirt(c, 'gown', 'gown2', z0=1.26, z1=0.24, flare=0.34, n=24); belt(c, 1.26, 0.058, 'sash', lift=0.06); [c.add(sweep([torso(c, 0.14 + 0.03 * k, 1.24, 0.13)[0], torso(c, 0.20 + 0.10 * k, 0.98, 0.24)[0], Vector((0.16 + 0.12 * k, -0.86, 0.56 + 0.10 * k))], [0.050, 0.070, 0.075], flat=0.3, up=FRONT, ring=9, samples=4, name='sash'), 'sash', HIPS, anchor=HIPA) for k in range(2)]
    for k in range(17):
        a = (k - 8) * 0.36
        if abs(a) < 2.75: p, n = over(c, a, 0.46); p = p + n * 0.31; lf(c, p + Z * 0.02, -Z + n * 0.12, n, 0.24, GOLD[(k * 3) % 4], HIPS, HIPA, 'beech')
    # the cloak of leaves: one for every autumn that the tree has seen her family; open behind, because of the tail
    [drape(c, 0.62 * s, 2.50 * s, 1.98, 0.56, 'robe', 'robe2', n=7, lift=0.03, flare=0.22, bind=BACKB) for s in (1, -1)]; drape(c, 2.40, 3.88, 1.98, 1.28, 'robe', 'robe2', n=5, lift=0.05, flare=0.05, bind=BACKB)
    rows = 7
    for j in range(rows):
        t = j / (rows - 1); z = lerp(1.93, 0.74, t); lift = 0.17 + 0.33 * t; n_ = 12
        for k in range(n_ * 2 + 1):
            a = 0.58 + (k + 0.5 * (j % 2)) / (n_ * 2 + 1) * (TAU - 1.16)
            if abs(a - math.pi) < 0.66 and z < 1.45: continue
            e = Vector((math.sin(a), -math.cos(a), 0)); q = rnd(k + j * 17, 5); p, n = over(c, a, z); p = p + n * lift + e * 0.01
            lf(c, p + e * 0.012 * (k % 2), -Z + e * (0.16 + 0.12 * q) + Vector((e.y, -e.x, 0)) * (q - 0.5) * 0.5, e + Z * 0.25, 0.37 + 0.08 * q, GOLD[min(3, max(0, int(0.3 + t * 2.3 + q * 1.8)))], BACKB, AN, ('beech', 'oak', 'beech', 'maple')[(k * 3 + j) % 4], fold=0.22)
    for j in range(2):   # the collar stands up
        for k in range(19): a = (k - 9 + 0.5 * j) * 0.285; e = Vector((math.sin(a), -math.cos(a), 0)); u = 0.95 if abs(a) > 1.0 else 0.35; lf(c, Vector((e.x * 0.43, 0.06 + e.y * 0.43, 1.98 - 0.03 * j)), e * 0.95 + Z * (u if j == 0 else -0.25), Z - e * 0.6 if j == 0 else e + Z, (0.34 if abs(a) > 1.0 else 0.24) * (1 - 0.1 * j), ('g3', 'g4', 'g2')[(k + j) % 3], NECK, NK, 'beech' if (k + j) % 3 else 'oak')
    p, n = torso(c, 0, 1.80, 0.17); put(c.add(torus(0.135, 0.026, 'brooch', seg=22, ring=7), 'gold', NECK, anchor=NK), p, n); acorn(c, p + n * 0.05 + Z * 0.02, Z, 0.085, NECK, NK, rows=2, stalk=0.05); [c.add(sweep([p + Vector((0.12 * s, 0, 0)), torso(c, 0.34 * s, 1.86, 0.19)[0], torso(c, 0.62 * s, 1.93, 0.17)[0]], 0.018, ring=6, samples=4, name='chain'), 'gold', NECK, anchor=NK) for s in (1, -1)]
    # her crown grew by itself
    at = Vector((0, 0.03, 2.86)); loop(c, [at + Vector((math.cos(k / 28 * TAU) * 0.455, math.sin(k / 28 * TAU) * 0.44, 0.02 * math.sin(k * 1.9))) for k in range(28)], 0.034, 'wood', HEAD, HA, ring=7, name='twig'); loop(c, [at + Vector((math.cos(k / 28 * TAU) * 0.46, math.sin(k / 28 * TAU) * 0.445, 0.045 * math.cos(k * 1.35))) for k in range(28)], 0.020, 'gold', HEAD, HA, ring=6, name='wire')
    for k in range(11): a = (k - 5) * 0.27; L = 0.44 - 0.040 * abs(k - 5); lf(c, at + Vector((math.sin(a) * 0.455, -math.cos(a) * 0.440, 0.02)), Vector((math.sin(a) * 0.55, -math.cos(a) * 0.12, 1)), Vector((math.sin(a), -math.cos(a), 0.1)), L, ('g4', 'g3', 'g2')[k % 3], HEAD, HA, 'oak' if k == 5 else 'beech', vein='g1' if k % 2 else None)
    acorn(c, at + Vector((0, -0.475, 0.03)), (0, -0.1, 1), 0.075, HEAD, HA, rows=2, stalk=0.04, nut='gem')
    # the staff is a bough that has not noticed yet that it was broken off
    B, an, o, u = upright(c, -1, 'R', 0.57, 1.45, 0.046, 'wood', bend=0.04); r = Y.cross(u).normalized(); K = lambda x, z: o + r * x + u * z - Y * 0.01; c.add(sweep([K(0, 1.42), K(-0.10, 1.66), K(0.02, 1.90), K(0.26, 1.90), K(0.33, 1.68), K(0.20, 1.56)], [0.050, 0.052, 0.050, 0.044, 0.034, 0.018], ring=9, samples=6, name='crook'), 'wood', B, anchor=an); acorn(c, K(0.115, 1.72), u, 0.105, B, an, rows=3, stalk=0.06, nut='gem')
    for x, z, dx, dz, k in ((-0.08, 1.74, -0.8, 0.6, 0), (0.06, 1.93, -0.3, 1, 1), (0.24, 1.94, 0.5, 1, 2), (0.34, 1.76, 1, 0.2, 3), (0.0, 1.36, 0.9, 0.5, 2), (0.0, 1.10, -0.9, 0.4, 0), (0.0, 0.62, 0.9, 0.5, 3)): lf(c, K(x, z), r * dx + u * dz - Y * 0.2, FRONT, 0.30, ('green', 'g3', 'green2', 'g2')[k], B, an, 'oak' if k % 2 else 'beech', vein='green')


DESIGNS = {'squirrel-' + f.__name__: ('mon-big-frog', 'big', f) for f in (door, healer, trader, elder, roaster, kid, mapper, stairs, guard, catcher, warden)}

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]   # with Blender itself: blender -b --python squirrels.py -- <models> <out> <id>...
    models, out = argv[0], argv[1]
    for sid in argv[2:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
