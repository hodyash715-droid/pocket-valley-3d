"""The moles of Diggleby (data/folk.ts): people of the village built like the creatures, in clothes. Same usage as hollow.py."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hollow import *


def front(c, *parts):
    """The round belly, dressed: (from, to, colour) in height."""
    A, B, C = c.belly; M, R = 26, 8
    for z0, z1, col in parts:
        t0, t1 = math.asin(max(-1, min(1, (z0 - 1.40) / C))), math.asin(max(-1, min(1, (z1 - 1.40) / C))); V, F = [], []
        for i in range(R + 1):
            t = lerp(t0, t1, i / R)
            for k in range(M): a = k / M * TAU; q = max(0.004, math.cos(t)); V.append((A * q * math.cos(a), 0.015 + B * q * math.sin(a), 1.40 + C * math.sin(t)))
        for i in range(R):
            for k in range(M): j = (k + 1) % M; F.append((i * M + k, i * M + j, (i + 1) * M + j, (i + 1) * M + k))
        c.add(mesh_obj('belly', V, F), col, TORSO, anchor=(0, -0.1, 1.45))


def belt(c, z, r, color, lift=0.02, flat=0.7, n=26, bind='near:Torso,Hips,Abdomen'):
    pts = [torso(c, k / n * TAU, z, lift + 0.012)[0] for k in range(n)]; raw = [(p - Vector((0, 0.05, z))).length for p in pts]
    for _ in range(2): pts = [(pts[i - 1] + pts[i] * 2 + pts[(i + 1) % n]) / 4 for i in range(n)]
    for i in range(n): d = pts[i] - Vector((0, 0.05, z)); pts[i] += d.normalized() * max(0, raw[i] - d.length)
    loop(c, pts, r, color, bind, flat=flat, name='band')


def over(c, a, z, low=0.96):
    """The trunk for cloth: below the hips a skirt hangs straight down."""
    d = Vector((math.sin(a), -math.cos(a), 0)); h = max(z, low); reach = lambda q: (torso(c, q, h)[0] - Vector((0, 0.05, h))).to_2d().length
    R = sum(max(reach(a + e + f) for f in (-0.22, 0, 0.22)) for e in (-0.2, 0, 0.2)) / 3; n = torso(c, a, h)[1]
    return Vector((d.x * R, 0.05 + d.y * R, z)), (d if z < low else (d * 1.4 + n).normalized())


def drape(c, a0, a1, z0, z1, color, color2=None, n=8, lift=0.05, flare=0.10, w=None, bind=TORSO, anchor=None, flat=0.15, hang=0.0, mid=0.0):
    """Cloth in soft folds that follows the trunk from height z0 down to z1, between two turns (0 = front)."""
    for k in range(n):
        a = lerp(a0, a1, (k + 0.5) / n); P = [over(c, a, lerp(z0, z1, t)) for t in (0, 0.33, 0.66, 1)]; pts = [p + nn * (lift + (mid if 0 < i < 3 else 0) + flare * (i / 3) ** 1.4) for i, (p, nn) in enumerate(P)]
        if hang: pts.append(pts[-1] + Vector((P[-1][1].x, P[-1][1].y, 0)) * flare * 0.5 - Z * hang)
        width = [0.92 * (Vector((p.x, p.y - 0.05, 0)).length) * abs(a1 - a0) / n for p in pts]
        c.add(sweep(pts, width, flat=flat, up=P[1][1], ring=9, samples=3, name='cloth'), color if k % 2 or not color2 else color2, bind, anchor=anchor or AN)


def strap(c, way, r, color, bind=TORSO, anchor=AN, lift=0.03, flat=0.35, buttons=None):
    """A band over the trunk through (turn, height) stations."""
    P = [torso(c, a, z) for a, z in way]; c.add(sweep([p + n * lift for p, n in P], r, flat=flat, up=P[len(P) // 2][1], ring=8, samples=4, name='strap'), color, bind, anchor=anchor)
    if buttons: p, n = P[0]; ball_at(c, p + n * (lift + r * 0.4), r * 0.62, buttons, bind, (1, 1, 0.5), 'button', anchor=anchor, seg=10, rings=6, d=n)


def braces(c, color, z=1.42, r=0.075, buttons='brass'):
    for s in (1, -1): strap(c, [(0.42 * s, z), (0.46 * s, 1.66), (0.62 * s, 1.92)], r, color, buttons=buttons); strap(c, [(math.pi - 0.62 * s, 1.94), (math.pi - 0.30 * s, 1.70), (math.pi - 0.42 * s, z)], r, color)


def trousers(c, color, z=1.30, hem=None, leg=0.34, r=0.045):
    c.recolor(color, cells=c.trunk_cells, fn=lambda p, i: p.z < z and p.z > leg and abs(p.x) < 0.9)
    belt(c, z, r, hem or color, lift=0.012, flat=0.8)
    front(c, (0.80, z, color), (z, 2.0, c.top))
    for s, side in ((1, 'L'), (-1, 'R')):
        q = [p for p in c.v if abs(p.z - leg) < 0.09 and p.x * s > 0.08 and abs(p.x) < 0.8]; m = sum(q, Vector()) / len(q); w = sorted(((p - m).to_2d().length for p in q))[int(len(q) * 0.8)] * 1.02
        loop(c, [(m.x + math.cos(k / 16 * TAU) * w, m.y + math.sin(k / 16 * TAU) * w, leg + 0.01) for k in range(16)], 0.060, hem or color, 'near:LowerLeg.%s,Foot.%s' % (side, side), ring=7, flat=0.9, name='turnup')


def shirt(c, color, z0=1.0, z1=2.1):
    c.top = color
    if z0 < 0.8: front(c, (0.80, 2.0, color))
    c.recolor(color, cells=c.trunk_cells, fn=lambda p, i: z0 <= p.z < z1 and abs(p.x) < 0.95)


def sleeves(c, color, x0=0.42, x1=1.12, r=0.255, cuff=None, puff=1.0):
    for s, side in ((1, 'L'), (-1, 'R')):
        c.add(sweep([(x0 * s, 0.17, 1.80), (lerp(x0, x1, 0.35) * s, 0.17, 1.83), (lerp(x0, x1, 0.75) * s, 0.17, 1.83), (x1 * s, 0.17, 1.83)], [r * 1.12, r * 1.06 * puff, r * 1.03 * puff, r * 1.10], ring=16, samples=4, name='sleeve'), color, arm_weights(s, side))
        B, an = arm(s, side)
        put(c.add(torus(r * 1.02, r * 0.20, 'cuff', seg=18, ring=7), cuff or color, B if x1 > 0.95 else 'near:UpperArm.' + side, anchor=an if x1 > 0.95 else (0.7 * s, 0.17, 1.83)), (x1 * s, 0.17, 1.83), X)


def mole(c, iris, big=1.0, head=1.0, snout=1.0, eye=0.095, brow=None, belly=True, cheeks=True, whisk='cream', lid=None):
    """The mole itself: velvet, a long pink nose, small bright eyes and hands like spades."""
    frog_base(c, 'fur', None, wide=0.98); c.trunk_cells = None; c.belly = (0.57 * big, 0.41 * big, 0.60); c.recolor('hand', fn=lambda p, i: p.z < 0.27)
    c.scale((1.16 * big, 1.16 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    limbs(c, color='fur', r=0.225, paw=0.22, foot='hand')
    b = head; ce = Vector((0, 0.04, 2.42)); rad = (0.60 * b, 0.56 * b, 0.50 * b); ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=15)
    y = lambda t: -0.20 - t * 0.98 * b * snout
    c.add(sweep([(0, y(0), 2.34), (0, y(0.34), 2.33), (0, y(0.66), 2.36), (0, y(0.86), 2.40)], [0.45 * b, 0.315 * b, 0.185 * b, 0.120 * b], flat=0.90, up=Z, ring=18, samples=5, name='snout'), 'fur', HEAD)
    c.add(sweep([(0, y(0.80), 2.390), (0, y(0.92), 2.415), (0, y(1.0), 2.44)], [0.128 * b, 0.118 * b, 0.095 * b], flat=0.94, up=Z, ring=16, samples=4, name='snout'), 'hand', HEAD); ball_at(c, (0, y(1.03), 2.450), 0.112 * b, 'nose', HEAD, (1.10, 0.85, 0.95), 'nose', seg=14, rings=9)
    for s in (1, -1):
        ball_at(c, (0.045 * s, y(1.03) - 0.088 * b, 2.455), 0.020, 'dark', HEAD, name='nostril', seg=7, rings=5)
        c.add(sweep([(0.0, y(0.80), 2.285), (0.10 * s, y(0.62), 2.185), (0.25 * s, y(0.36), 2.145)], [0.012, 0.020, 0.007], ring=5, samples=4, name='mouth'), 'dark', HEAD)
        for k in range(3): p = Vector((0.115 * s, y(0.74), 2.33 - 0.035 * k)); c.add(sweep([p, p + Vector((0.22 * s, 0.02, 0.05 - 0.05 * k)), p + Vector((0.42 * s, 0.10, 0.06 - 0.11 * k))], [0.011, 0.009, 0.003], ring=4, samples=2, name='whisker'), whisk, HEAD)
        ball_at(c, (0.50 * s * b, 0.12, 2.72), 0.115 * b, 'fur', HEAD, (1, 1, 0.45), 'ear', seg=12, rings=7, d=(0.7 * s, -0.4, 0.6)); ball_at(c, (0.515 * s * b, 0.105, 2.735), 0.075 * b, 'hand', HEAD, (1, 1, 0.42), 'ear_in', seg=10, rings=6, d=(0.7 * s, -0.4, 0.6))
        if cheeks: ball_at(c, on(ce, rad, 0.86 * s, -0.20, 0.985), 0.10, 'cheek', HEAD, (1.15, 0.85, 0.3), 'cheek', d=(0.76 * s, -0.62, -0.15))
        if brow: c.add(sweep([(0.13 * s, -0.53 * b, 2.71), (0.27 * s, -0.48 * b, 2.755), (0.41 * s, -0.32 * b, 2.71)], [0.030, 0.052, 0.014], flat=0.65, up=FRONT, ring=7, name='brow'), brow, HEAD)
        # the spades
    new_eyes(c, (0.235 * b, -0.485 * b, 2.565), eye, 0.30, iris, big=0.90, lid=lid)
    for s, side in ((1, 'L'), (-1, 'R')):
        B, an = arm(s, side); ball_at(c, (1.74 * s, 0.14, 1.83), 0.30, 'hand', B, (1.0, 0.46, 1.06), 'palm', anchor=an, seg=16, rings=10)
        for k in range(5): a = (k - 2) * 0.44; d = Vector((math.cos(a) * s, -0.06, math.sin(a))); p = Vector((1.74 * s, 0.14, 1.83)) + Vector((d.x, d.y, d.z * 1.06)) * 0.26; c.add(sweep([p - d * 0.05, p + d * 0.13, p + d * 0.25 - Y * 0.04], [0.072, 0.056, 0.012], flat=0.70, up=Y, ring=8, samples=3, name='claw'), 'claw', B, anchor=an)
        for k in range(4): a = (k - 1.5) * 0.40; d = Vector((math.sin(a), -math.cos(a), 0)); p = Vector((0.35 * s, -0.08, 0.09)); c.add(sweep([p, p + d * 0.24, p + d * 0.32 - Z * 0.02], [0.095, 0.072, 0.02], flat=0.75, up=Z, ring=8, samples=2, name='toe'), 'hand', 'near:Foot.' + side)
    return ce, rad


def specs(c, r=0.150, color='brass', b=1.0, glass=None, x=0.235, y=-0.615, z=2.575):
    for s in (1, -1):
        d = Vector((0.24 * s, -1, 0.10)); put(c.add(torus(r, 0.020, 'rim', seg=20, ring=6), color, HEAD), (x * s * b, y * b, z), d)
        c.add(sweep([((x + r * 0.95) * s * b, (y + 0.04) * b, z), (0.52 * s * b, -0.22, z + 0.05), (0.60 * s * b, 0.10, z + 0.10)], 0.016, ring=5, samples=4, name='rim'), color, HEAD)
    c.add(sweep([(-(x - r) * b, y * b - 0.03, z + 0.02), (0, y * b - 0.06, z + 0.07), ((x - r) * b, y * b - 0.03, z + 0.02)], 0.018, ring=6, samples=4, name='bridge'), color, HEAD)


def hat(c, at, prof, color, up=Z, band=None, bz=0.0, br=0.0, seg=26, w=0.045):
    turned(c, at, up, prof, color, HEAD, HA, seg=seg, name='hat', sharp=60)
    if band: put(c.add(torus(br, w, 'band', seg=26, ring=7), band, HEAD, anchor=HA), Vector(at) + Vector(up).normalized() * bz, up)


def staff(c, s, side, x0, x1, r, color, y=-0.14, bend=0.0, z=1.83):
    """Something long held in the hand: it stands beside the arm when the arm hangs."""
    B, an = arm(s, side); B = 'near:LowerArm.' + side
    c.add(sweep([(x0 * s, y, z), (lerp(x0, x1, 0.5) * s, y - bend, z + bend * 0.4), (x1 * s, y, z)], r, ring=9, samples=5, name='staff'), color, B, anchor=an); return B, an


def bow(c, at, d, size, color, bind=TORSO, anchor=CHEST):
    at = Vector(at)
    for s in (1, -1): c.add(sweep([at, at + Vector((size * 0.6 * s, -0.02, size * 0.22)), at + Vector((size * 1.05 * s, 0.02, 0)), at + Vector((size * 0.6 * s, -0.02, -size * 0.20)), at], [size * 0.10, size * 0.22, size * 0.24, size * 0.22, size * 0.10], flat=0.5, up=FRONT, ring=8, samples=3, name='bow'), color, bind, anchor=anchor)
    ball_at(c, at + Vector((0, -0.03, 0)), size * 0.24, color, bind, name='knot', anchor=anchor, seg=9, rings=6)


BASE = dict(fur='#54484e', belly='#8a7a78', hand='#f0a596', nose='#ee8f86', claw='#f6ead8', dark='#2a2024', cheek='#e88f84', cream='#f3eadb')


def digger(c):
    colors(c, **BASE, denim='#3f6a86', denim2='#335871', brass='#e2ab3c', shirt='#c9713a', hard='#e6b52e', rim='#c89a22', light='#fff0b8', rope='#d9bd8c', strap='#7a4a2c')
    mole(c, '#5a3a24', brow='dark'); shirt(c, 'shirt', 1.30, 2.05); sleeves(c, 'shirt', x1=0.98, cuff='shirt'); trousers(c, 'denim', 1.36, 'denim2'); drape(c, -0.62, 0.62, 1.72, 1.34, 'denim', n=5, lift=0.035, flare=0.0); braces(c, 'denim2', 1.66)
    strap(c, [(-0.36, 1.56), (0, 1.555), (0.36, 1.56)], 0.10, 'denim2', lift=0.09, flat=0.25)
    hat(c, (0, 0.05, 2.74), [(0.44, -0.06), (0.60, -0.05), (0.72, -0.03), (0.71, 0.02), (0.57, 0.05), (0.54, 0.20), (0.40, 0.36), (0.18, 0.43), (0.02, 0.44)], 'hard', up=(0, 0.10, 1)); c.add(sweep([(0, -0.52, 2.84), (0, -0.30, 3.10), (0, 0.08, 3.21), (0, 0.42, 3.10), (0, 0.60, 2.88)], 0.055, flat=0.6, up=UP, ring=8, samples=5, name='ridge'), 'rim', HEAD, anchor=HA)
    c.add(sweep([(0, -0.48, 2.96), (0, -0.62, 2.985)], [0.13, 0.15], ring=14, samples=1, name='lamp'), 'strap', HEAD, anchor=HA); ball_at(c, (0, -0.63, 2.99), 0.125, 'light', HEAD, (1, 1, 0.5), 'light', anchor=HA, seg=14, d=(0, -1, 0.1))
    for k in range(3): pts = [torso(c, a, z)[0] + torso(c, a, z)[1] * (0.07 + 0.035 * k) for a, z in ((0.9, 1.92), (0.35, 1.66), (-0.25, 1.36), (-0.85, 1.10), (-1.9, 1.10), (-2.7, 1.40), (2.9, 1.72), (2.2, 1.95))]; loop(c, [q for _, q in spline([p + Z * 0.06 * k for p in pts], 3)], 0.042, 'rope', BACKB, AN, ring=6, name='rope')


def healer(c):
    colors(c, **{**BASE, 'fur': '#6d5a55', 'belly': '#a08c84'}, dress='#7fa7a0', apron='#fbf7ee', apron2='#ece4d6', leaf='#5fa24e', brass='#d9a840', bag='#8a5230', white='#fbf8f0')
    mole(c, '#4f6b3a', cheeks=True); shirt(c, 'dress', 0.55, 2.05); sleeves(c, 'dress', x1=1.02, cuff='white', puff=1.12); drape(c, -math.pi, math.pi, 1.24, 0.62, 'dress', n=16, lift=0.03, flare=0.26, bind=HIPS, anchor=(0, 0.1, 1.0)); drape(c, -0.62, 0.62, 1.80, 1.22, 'apron', n=6, lift=0.045, flare=0.02); drape(c, -0.85, 0.85, 1.24, 0.66, 'apron', 'apron2', n=8, lift=0.07, flare=0.26, bind=HIPS, anchor=(0, 0.1, 1.0))
    belt(c, 1.24, 0.055, 'white', lift=0.05, flat=0.7); braces(c, 'white', 1.72, buttons=None)
    p, n = torso(c, 0, 1.55, 0.115)
    for s in (1, -1): c.add(sweep([p - Z * 0.10, p + Vector((0.09 * s, -0.01, 0.01)), p + Vector((0.13 * s, 0, 0.13))], leaf(0.062), flat=0.3, up=FRONT, ring=8, samples=4, name='leaf'), 'leaf', TORSO, anchor=CHEST)
    hat(c, (0, 0.10, 2.80), [(0.50, -0.05), (0.56, 0.0), (0.55, 0.16), (0.58, 0.30), (0.44, 0.42), (0.02, 0.45)], 'white', up=(0, 0.16, 1)); p = Vector((0, -0.50, 3.02))
    for s in (1, -1): c.add(sweep([p - Z * 0.09, p + Vector((0.075 * s, -0.01, 0.0)), p + Vector((0.11 * s, 0.01, 0.11))], leaf(0.052), flat=0.35, up=FRONT, ring=8, samples=4, name='leaf'), 'leaf', HEAD, anchor=HA)
    strap(c, [(-0.9, 1.95), (-0.25, 1.62), (0.6, 1.28), (1.45, 1.08)], 0.05, 'bag', lift=0.11); q, n = torso(c, 1.5, 0.98, 0.20); c.add(sweep([q + Z * 0.15, q - Z * 0.17], [0.21, 0.23], flat=0.55, up=X, ring=12, samples=2, name='bag'), 'bag', HIPS, anchor=(0, 0.1, 1.0)); ball_at(c, q + Vector((0.12, 0, 0.05)), 0.045, 'brass', HIPS, name='clasp', anchor=(0, 0.1, 1.0), seg=8, rings=5)


def trader(c):
    colors(c, **{**BASE, 'fur': '#4c4450', 'belly': '#827684'}, vest='#6d3f78', vest2='#824f8e', shirt='#f0e2c6', brass='#e2ab3c', cap='#5a6a3c', cap2='#4b5a32', trousers='#6b5340', pack='#8a5a36', roll='#c65a3a', roll2='#d9c08a', cap3='#d23c2c', stalk='#efe2c8', dot='#fbf4e4', gill='#f1dcb4', red='#c4452f')
    mole(c, '#6b4a1e', brow='dark'); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'shirt', x1=1.20, cuff='vest', puff=1.08); trousers(c, 'trousers', 1.16)
    drape(c, 0.30, math.pi - 0.0, 1.92, 1.10, 'vest', n=7, lift=0.03, flare=0.03); drape(c, -math.pi, -0.30, 1.92, 1.10, 'vest', n=7, lift=0.03, flare=0.03)
    for s in (1, -1):
        strap(c, [(0.30 * s, 1.12), (0.24 * s, 1.50), (0.52 * s, 1.90)], 0.055, 'vest2', lift=0.09)
        for k in range(3): p, n = torso(c, 0.36, 1.22 + 0.16 * k, 0.12); ball_at(c, p, 0.035, 'brass', TORSO, (1, 1, 0.5), 'button', anchor=CHEST, seg=9, rings=5, d=n)
    bow(c, torso(c, 0, 1.86, 0.08)[0], FRONT, 0.24, 'red')
    c.add(sweep([torso(c, 0.40, 1.34, 0.10)[0], torso(c, 0.62, 1.24, 0.11)[0], torso(c, 0.85, 1.32, 0.10)[0]], 0.014, ring=5, samples=4, name='chain'), 'brass', TORSO, anchor=CHEST)
    hat(c, (0, 0.08, 2.82), [(0.50, -0.06), (0.56, 0.0), (0.66, 0.10), (0.60, 0.22), (0.34, 0.28), (0.02, 0.29)], 'cap', up=(0, -0.10, 1)); c.add(sweep([(0, -0.40, 2.84), (0, -0.66, 2.86), (0, -0.82, 2.80)], [0.34, 0.33, 0.16], flat=0.12, up=UP, ring=14, samples=4, name='peak'), 'cap2', HEAD, anchor=HA); ball_at(c, (0, 0.05, 3.11), 0.05, 'cap2', HEAD, name='button', anchor=HA, seg=8)
    # the shop on his back
    ball_at(c, (0, 0.84, 1.50), 0.46, 'pack', BACKB, (0.92, 0.62, 1.0), 'pack', anchor=AN, seg=16, rings=10); c.add(sweep([(0, 0.98, 1.92), (0, 1.12, 1.70), (0, 1.15, 1.50)], [0.34, 0.36, 0.30], flat=0.16, up=BACK, ring=12, samples=3, name='flap'), 'vest2', BACKB, anchor=AN)
    for k, (z, col) in enumerate(((2.10, 'roll'), (2.28, 'roll2'))): c.add(sweep([(-0.52 + 0.06 * k, 0.76, z), (0, 0.78, z), (0.52 - 0.06 * k, 0.76, z)], 0.125, ring=12, samples=2, name='roll'), col, BACKB, anchor=AN)
    shroom(c, (0.46, 1.02, 1.62), (0.6, 0.35, 1), 0.17, 0.24, BACKB, AN, 'dome', 'cap3', n=5); shroom(c, (-0.44, 1.02, 1.50), (-0.7, 0.35, 1), 0.13, 0.20, BACKB, AN, 'dome', 'cap3', n=4, seed=2)


def elder(c):
    colors(c, **{**BASE, 'fur': '#8c8488', 'belly': '#bdb4b0'}, white='#f6f1e8', white2='#e4dccf', shawl='#8a4a3a', shawl2='#a35f48', brass='#d9a840', trousers='#5c5546', nightcap='#4d6b82', nightcap2='#e6d9bc', staff='#8a5f3a', light='#ffe9a8', cap='#5fc7c0')
    mole(c, '#7a5a34', brow='white', whisk='white', cheeks=False); shirt(c, 'white2', 1.0, 2.05); sleeves(c, 'white2', x1=1.22, cuff='white2', puff=1.12); trousers(c, 'trousers', 1.22); specs(c)
    drape(c, -math.pi, math.pi, 1.98, 1.52, 'shawl', 'shawl2', n=18, lift=0.05, flare=0.18, flat=0.16)
    for k in range(18): a = -math.pi + (k + 0.5) / 18 * TAU; p, n = torso(c, a, 1.52, 0.23); c.add(sweep([p, p - Z * 0.13], [0.030, 0.012], ring=5, samples=1, name='fringe'), 'nightcap2', BACKB, anchor=AN)
    # beard, combed every Sunday
    for k in range(9): a = (k - 4) / 4; c.add(sweep([(0.34 * a, -0.42 - 0.18 * (1 - abs(a)), 2.20), (0.36 * a, -0.66 - 0.10 * (1 - abs(a)), 1.92), (0.20 * a, -0.74, 1.60 - 0.22 * (1 - abs(a)))], [0.11, 0.125, 0.015], flat=0.7, up=FRONT, ring=9, samples=4, name='beard'), 'white' if k % 2 == 0 else 'white2', HEAD)
    for s in (1, -1): c.add(sweep([(0.03 * s, -1.02, 2.31), (0.22 * s, -1.00, 2.24), (0.42 * s, -0.86, 2.22), (0.54 * s, -0.78, 2.34)], [0.05, 0.075, 0.045, 0.008], ring=8, samples=4, name='moustache'), 'white', HEAD)
    hat(c, (0, 0.10, 2.78), [(0.50, -0.05), (0.565, 0.0), (0.56, 0.10), (0.50, 0.14)], 'nightcap2', up=(0, 0.14, 1)); c.add(sweep([(0, 0.12, 2.84), (0.03, 0.18, 3.12), (0.18, 0.30, 3.32), (0.48, 0.42, 3.22), (0.70, 0.48, 2.92)], [0.50, 0.40, 0.25, 0.14, 0.06], ring=16, samples=5, name='cap'), 'nightcap', HEAD, anchor=HA); ball_at(c, (0.73, 0.49, 2.84), 0.11, 'nightcap2', HEAD, name='pompom', anchor=HA, seg=10)
    B, an = staff(c, 1, 'L', 0.62, 2.36, 0.048, 'staff', y=-0.16, bend=0.03); shroom(c, (0.62, -0.16, 1.83), (-1, 0, 0), 0.17, 0.10, B, an, 'bell', 'cap', 'light', 'staff', n=0, r=0.05)


def cook(c):
    colors(c, **{**BASE, 'fur': '#5e4a40', 'belly': '#97806f'}, white='#fbf8f0', white2='#ece5d8', check='#c8503a', apron='#f4ead4', spoon='#a8713e', brass='#d9a840', trousers='#4f5a66')
    mole(c, '#6b3a1e', big=1.10, head=1.04, brow='dark'); shirt(c, 'white', 1.0, 2.05); sleeves(c, 'white', x1=1.04, cuff='white2', puff=1.10); trousers(c, 'trousers', 1.20); drape(c, -1.05, 1.05, 1.62, 0.56, 'apron', n=9, lift=0.05, flare=0.12)
    belt(c, 1.30, 0.050, 'check', lift=0.07, flat=0.7)
    for k in range(5): p, n = torso(c, (k - 2) * 0.24, 0.74, 0.19); ball_at(c, p, 0.055, 'check', HIPS, (1, 1, 0.4), 'spot', anchor=(0, 0.1, 1.0), seg=8, rings=5, d=n)
    loop(c, [(math.cos(k / 22 * TAU) * 0.46, 0.05 + math.sin(k / 22 * TAU) * 0.45, 1.96) for k in range(22)], 0.10, 'check', 'near:Torso,Neck', (0, 0.1, 1.9), ring=8, flat=0.8, name='neckerchief'); c.add(sweep([torso(c, 0, 1.92, 0.12)[0], torso(c, 0, 1.74, 0.14)[0], torso(c, 0, 1.60, 0.12)[0]], [0.13, 0.12, 0.01], flat=0.3, up=FRONT, ring=9, samples=3, name='neckerchief'), 'check', TORSO, anchor=CHEST)
    hat(c, (0, 0.08, 2.80), [(0.46, -0.05), (0.53, 0.0), (0.53, 0.34), (0.48, 0.36)], 'white', up=(0, 0.08, 1))
    for k in range(9): a = k / 8 * TAU; r = 0 if k == 8 else 0.34; ball_at(c, (r * math.cos(a), 0.11 + r * math.sin(a), 3.30 + (0.12 if k == 8 else 0)), 0.30, 'white' if k % 2 == 0 else 'white2', HEAD, (1, 1, 0.90), 'puff', anchor=HA, seg=14, rings=9)
    B, an = staff(c, 1, 'L', 1.25, 2.20, 0.040, 'spoon', y=-0.13); ball_at(c, (2.28, -0.13, 1.83), 0.17, 'spoon', B, (1.15, 0.55, 0.9), 'bowl', anchor=an, seg=14, rings=8)


def gardener(c):
    colors(c, **{**BASE, 'fur': '#64504a', 'belly': '#9a857a'}, straw='#e2c272', straw2='#c9a454', shirt='#e9dfc6', overall='#5f8a4a', overall2='#4d733c', brass='#d9a840', band='#c4553a', cap='#4a78d8', cap2='#8a5ad0', gill='#d8e8ff', stalk='#eef2f6', dot='#cfe4ff', leaf='#6fae52', steel='#8fa3ae')
    mole(c, '#3f6b4a'); shirt(c, 'shirt', 1.3, 2.05); sleeves(c, 'shirt', x1=1.06, cuff='overall', puff=1.10); trousers(c, 'overall', 1.36, 'overall2'); drape(c, -0.60, 0.60, 1.74, 1.34, 'overall', n=5, lift=0.035, flare=0.0); braces(c, 'overall2', 1.68)
    p, n = torso(c, 0, 1.52, 0.10); ball_at(c, p, 0.17, 'overall2', TORSO, (1, 1, 0.3), 'pocket', anchor=CHEST, seg=14, rings=7, d=n)
    for s, k in ((1, 'cap'), (-1, 'cap2')): shroom(c, p + Vector((0.07 * s, 0.0, 0.10)), (0.3 * s, -0.25, 1), 0.075, 0.12, TORSO, CHEST, 'bell', k, n=0, r=0.022, seg=12)
    hat(c, (0, 0.08, 2.80), [(0.46, -0.05), (0.62, -0.06), (0.95, -0.12), (0.97, -0.08), (0.64, 0.0), (0.52, 0.04), (0.50, 0.26), (0.38, 0.38), (0.02, 0.41)], 'straw', up=(0, 0.10, 1), band='band', bz=0.08, br=0.52)
    put(c.add(torus(0.955, 0.026, 'brim', seg=30, ring=6), 'straw2', HEAD, anchor=HA), Vector((0, 0.08, 2.80)) - Z * 0.10 - Y * 0.01, (0, 0.10, 1))
    for k, (a, r, col) in enumerate(((0.6, 0.17, 'cap'), (1.0, 0.12, 'cap2'), (0.25, 0.11, 'cap2'))): d = Vector((math.sin(a), -math.cos(a), 0)); shroom(c, Vector((0, 0.08, 2.84)) + d * 0.52, d * 0.5 + Z, r, 0.20, HEAD, HA, 'bell', col, n=0, r=0.03, seg=14)
    c.add(sweep([(-0.36, -0.36, 2.88), (-0.52, -0.44, 3.02), (-0.62, -0.42, 3.20)], leaf(0.10), flat=0.2, up=FRONT, ring=8, samples=4, name='leaf'), 'leaf', HEAD, anchor=HA)


def kid(c):
    colors(c, **{**BASE, 'fur': '#6a5a62', 'belly': '#a08f94'}, stripe='#e8b23a', stripe2='#3f7f8f', shorts='#7a4a34', brass='#e2ab3c', cap='#d8402e', dot='#fbf4e4', gill='#f1dcb4', scarf='#5fa24e')
    mole(c, '#4a3a5a', big=0.92, head=1.20, snout=0.80, eye=0.130); shirt(c, 'stripe', 1.0, 2.05); sleeves(c, 'stripe', x1=0.98, cuff='stripe2'); trousers(c, 'shorts', 1.16, leg=0.52); braces(c, 'shorts', 1.20)
    for k in range(3): belt(c, 1.36 + 0.20 * k, 0.052, 'stripe2', lift=0.0, flat=0.35)
    # a toadstool that fell on his head years ago and suits him
    turned(c, (0, 0.08, 2.84), (0.10, 0.06, 1), [(0.30, -0.04), (0.70, -0.05), (0.76, 0.02), (0.72, 0.16), (0.55, 0.34), (0.28, 0.45), (0.02, 0.48)], 'cap', HEAD, HA, seg=26, name='hat', sharp=60)
    for k, (a, t) in enumerate(((0.3, 0.62), (1.5, 0.55), (2.7, 0.62), (3.9, 0.55), (5.1, 0.62), (0.9, 0.25), (3.2, 0.28))): d = Vector((math.sin(a), -math.cos(a), 0)); ball_at(c, Vector((0, 0.08, 2.84)) + d * t + Z * (0.47 - 0.62 * t * t), 0.10 if k < 5 else 0.085, 'dot', HEAD, (1, 1, 0.5), 'dot', anchor=HA, seg=10, rings=6, d=d * t + Z * 0.7)


def boatman(c):
    colors(c, **{**BASE, 'fur': '#4a4a56', 'belly': '#7c7c88'}, stripe='#f2ece0', stripe2='#2f4f7a', coat='#e0a92c', coat2='#c48f1e', trousers='#34424e', oar='#a8713e', oar2='#8a5a30', brass='#d9a840', pipe='#6b3f26')
    mole(c, '#2f5f7a', brow='dark'); shirt(c, 'stripe', 1.0, 2.05); sleeves(c, 'stripe', x1=1.24, cuff='stripe2'); trousers(c, 'trousers', 1.16)
    for k in range(5): belt(c, 1.24 + 0.155 * k, 0.040, 'stripe2', lift=0.0, flat=0.35)
    for s, side in ((1, 'L'), (-1, 'R')):
        for k in range(4): put(c.add(torus(0.262, 0.030, 'stripe', seg=16, ring=6), 'stripe2', arm_weights(s, side)), ((0.62 + 0.155 * k) * s, 0.17, 1.83), X)
    hat(c, (0, 0.10, 2.78), [(0.48, -0.05), (0.60, -0.07), (0.86, -0.17), (0.87, -0.13), (0.62, 0.0), (0.55, 0.06), (0.50, 0.24), (0.34, 0.38), (0.02, 0.42)], 'coat', up=(0, 0.20, 1), band='coat2', bz=0.05, br=0.565, w=0.035)
    B, an = staff(c, -1, 'R', 0.30, 2.05, 0.045, 'oar', y=-0.16); c.add(sweep([(-1.98, -0.16, 1.83), (-2.14, -0.16, 1.83), (-2.44, -0.16, 1.83), (-2.52, -0.16, 1.83)], [0.05, 0.15, 0.17, 0.10], flat=0.22, up=Y, ring=10, samples=4, name='blade'), 'oar2', B, anchor=an)
    strap(c, [(0.7, 1.94), (0.1, 1.60), (-0.6, 1.22), (-1.6, 1.08), (-2.6, 1.40), (2.7, 1.80), (1.9, 1.96)], 0.045, 'oar2', lift=0.05)


def carver(c):
    colors(c, **{**BASE, 'fur': '#5a463a', 'belly': '#8e7664'}, leather='#8a5230', leather2='#6d3f24', shirt='#4f7a5a', trousers='#5c4a3a', brass='#d9a840', glass='#9fe0d8', wood='#c08a50', wood2='#a06f3c', steel='#aeb9c0', leaf='#7fb04e')
    mole(c, '#8a5a1e', big=1.06, brow='dark'); shirt(c, 'shirt', 1.0, 2.05); sleeves(c, 'shirt', x1=0.92, cuff='shirt'); trousers(c, 'trousers', 1.18); drape(c, -0.95, 0.95, 1.74, 0.62, 'leather', n=9, lift=0.05, flare=0.10); braces(c, 'leather2', 1.72)
    strap(c, [(-0.55, 1.20), (0, 1.18), (0.55, 1.20)], 0.12, 'leather2', lift=0.13, flat=0.22)
    for k, L in enumerate((0.30, 0.36, 0.26)): p, n = torso(c, (k - 1) * 0.28, 1.24, 0.18); c.add(sweep([p, p + Z * L * 0.6], 0.032, ring=7, samples=1, name='tool'), 'wood', TORSO, anchor=CHEST); c.add(sweep([p + Z * L * 0.58, p + Z * L], [0.030, 0.045], flat=0.4, up=FRONT, ring=7, samples=1, name='tool'), 'steel', TORSO, anchor=CHEST)
    for s, side in ((1, 'L'), (-1, 'R')):   # armour carved out of roots
        B, an = arm(s, side)
        for k in range(3): loop(c, [((1.06 + 0.16 * k + 0.05 * math.sin(q * 2 + k)) * s, 0.17 + math.cos(q) * 0.262, 1.83 + math.sin(q) * 0.262) for q in (i / 18 * TAU for i in range(18))], 0.052, 'wood' if k % 2 else 'wood2', B, an, ring=7, name='root')
        Bs, ans = shoulder(s, side); ball_at(c, (0.62 * s, 0.15, 1.97), 0.32, 'wood2', Bs, (1.08, 1.02, 0.66), 'pad', anchor=ans, seg=14, rings=9)
        for k in range(3): c.add(sweep([((0.42 + 0.19 * k) * s, -0.14, 2.05), ((0.44 + 0.19 * k) * s, 0.15, 2.22), ((0.42 + 0.19 * k) * s, 0.44, 2.04)], [0.030, 0.045, 0.030], ring=7, samples=4, name='grain'), 'wood', Bs, anchor=ans)
        # goggles on the brow
        put(c.add(torus(0.150, 0.040, 'rim', seg=18, ring=7), 'brass', HEAD, anchor=HA), (0.185 * s, -0.40, 2.85), (0.18 * s, -0.85, 0.60)); ball_at(c, (0.185 * s, -0.40, 2.85), 0.135, 'glass', HEAD, (1, 1, 0.35), 'glass', anchor=HA, seg=14, d=(0.18 * s, -0.85, 0.60))
    loop(c, [(math.cos(k / 24 * TAU) * 0.60, 0.04 + math.sin(k / 24 * TAU) * 0.55, 2.70 + 0.14 * math.sin(-k / 24 * TAU)) for k in range(24)], 0.045, 'leather2', HEAD, HA, ring=7, flat=0.6, name='strap')
    for k in range(5): a = (k - 2) * 0.35; c.add(sweep([(0.14 * math.sin(a), 0.0, 2.88), (0.34 * math.sin(a), 0.05, 3.08), (0.44 * math.sin(a), 0.16, 3.22 - 0.05 * abs(k - 2))], horn(0.075), flat=0.7, up=FRONT, ring=8, samples=3, name='tuft'), 'fur', HEAD, anchor=HA)


def keeper(c):
    colors(c, **{**BASE, 'fur': '#57505e', 'belly': '#8d8592'}, robe='#2f7a74', robe2='#276660', gold='#e6b242', hood='#2f7a74', lining='#d8553f', cream2='#f4ead2', staff='#7a5236', light='#ffe08a', cap='#f0a53a')
    mole(c, '#a87a24', brow='gold', head=0.98); shirt(c, 'robe', 0.4, 2.1); sleeves(c, 'robe', x1=1.28, r=0.275, cuff='gold', puff=1.10); drape(c, -math.pi, math.pi, 1.50, 0.50, 'robe', 'robe2', n=18, lift=0.03, flare=0.28, bind=HIPS, anchor=(0, 0.1, 1.0), hang=0.10)
    drape(c, -0.34, 0.34, 1.88, 0.52, 'cream2', n=3, lift=0.07, flare=0.29, bind=BACKB, hang=0.05); belt(c, 1.34, 0.055, 'gold', lift=0.09, flat=0.8)
    # the ring she guards, in gold thread
    p, n = torso(c, 0, 1.62, 0.125)
    for k in range(9): a = k / 9 * TAU; ball_at(c, p + Vector((math.cos(a) * 0.15, 0.01, math.sin(a) * 0.15)), 0.028, 'gold', TORSO, (1, 1, 0.5), 'ring', anchor=CHEST, seg=8, rings=5, d=n)
    # hood
    ball_at(c, (0, 0.17, 2.50), 1.0, 'hood', HEAD, (0.67, 0.58, 0.60), 'hood', anchor=HA, seg=24, rings=14); loop(c, [(math.cos(k / 26 * TAU) * 0.615, -0.205 + 0.05 * math.sin(k / 26 * TAU), 2.49 + math.sin(k / 26 * TAU) * 0.545) for k in range(26)], 0.055, 'gold', HEAD, HA, ring=8, name='hem'); loop(c, [(math.cos(k / 24 * TAU) * 0.50, 0.08 + math.sin(k / 24 * TAU) * 0.50, 1.98 + 0.05 * math.sin(k / 24 * TAU)) for k in range(24)], 0.13, 'robe', 'near:Torso,Neck', (0, 0.1, 1.9), ring=8, flat=0.8, name='collar')
    B, an = staff(c, -1, 'R', 0.42, 2.36, 0.045, 'staff', y=-0.17)
    for k in range(7): a = k / 7 * TAU; o = Vector((-0.42, -0.17, 1.83)) + Vector((-0.02, math.cos(a) * 0.20, math.sin(a) * 0.20)); shroom(c, o, (1, 0.35 * math.cos(a), 0.35 * math.sin(a)), 0.075, 0.12, B, an, 'dome', 'cap', 'light', 'light', n=0, r=0.022, seg=12)
    loop(c, [(-0.42, -0.17 + math.cos(q) * 0.20, 1.83 + math.sin(q) * 0.20) for q in (i / 20 * TAU for i in range(20))], 0.034, 'staff', B, an, ring=6, name='ring')


def warden(c):
    colors(c, **{**BASE, 'fur': '#3f3a46', 'belly': '#77707e'}, white='#f4efe6', white2='#ded6ca', robe='#6a2f4a', robe2='#58263e', gold='#ecb540', fur2='#f0e8d8', brass='#ecb540', cap='#c8342a', dot='#fff6e4', gill='#ffe7b0', stalk='#efe2c8', cap2='#f0a53a', light='#ffd98a', vest='#3f6a5a', trousers='#3a3440', staff='#5c3a26', ember='#7fe0d0')
    mole(c, '#c8862a', big=1.20, head=1.10, brow='white', whisk='white', cheeks=False); shirt(c, 'vest', 1.0, 2.05); sleeves(c, 'robe', x1=1.30, r=0.285, cuff='fur2', puff=1.12); trousers(c, 'trousers', 1.12)
    for k in range(4): p, n = torso(c, 0, 1.24 + 0.16 * k, 0.03); ball_at(c, p, 0.042, 'gold', TORSO, (1, 1, 0.6), 'button', anchor=CHEST, seg=10, rings=6, d=n)
    c.add(sweep([torso(c, 0.05, 1.40, 0.05)[0], torso(c, 0.35, 1.26, 0.07)[0], torso(c, 0.62, 1.38, 0.06)[0]], 0.018, ring=5, samples=4, name='chain'), 'gold', TORSO, anchor=CHEST)
    # the robe of the hall, open in front, white fur at every edge
    for s in (1, -1):
        drape(c, 0.62 * s, math.pi * s, 1.98, 0.62, 'robe', 'robe2', n=10, lift=0.05, flare=0.34, bind=BACKB, hang=0.16)
        P = [torso(c, 0.60 * s, z, 0.09 + 0.10 * (1.95 - z) ** 1.4) for z in (1.95, 1.62, 1.28, 0.95, 0.62)]; c.add(sweep([p for p, _ in P] + [P[-1][0] + Vector((0.05 * s, -0.04, -0.18))], 0.085, ring=8, samples=4, name='trim'), 'fur2', BACKB, anchor=AN)
        # moustache of an old general
        c.add(sweep([(0.03 * s, -1.16, 2.32), (0.26 * s, -1.12, 2.22), (0.52 * s, -0.94, 2.20), (0.74 * s, -0.80, 2.36), (0.70 * s, -0.78, 2.50)], [0.06, 0.105, 0.080, 0.045, 0.008], ring=9, samples=5, name='moustache'), 'white', HEAD)
        for k in range(3): c.add(sweep([(0.54 * s, -0.20 + 0.14 * k, 2.36), (0.72 * s, -0.16 + 0.15 * k, 2.22), (0.74 * s, -0.10 + 0.16 * k, 2.06 - 0.04 * k)], horn(0.11), flat=0.7, up=(s, 0, 0.3), ring=8, samples=3, name='whiskers'), 'white' if k % 2 == 0 else 'white2', HEAD)
    pts = [(math.cos(k / 22 * TAU) * 0.58, 0.07 + math.sin(k / 22 * TAU) * 0.57, 1.98 + 0.05 * math.sin(k / 22 * TAU)) for k in range(22)]; moss(c, pts, 0.155, 'near:Torso,Neck', (0, 0.1, 1.9), 'fur2', 'white2')
    # his crown: one toadstool for each warden before him
    turned(c, (0, 0.06, 2.86), Z, [(0.52, -0.08), (0.57, -0.06), (0.57, 0.12), (0.52, 0.14)], 'gold', HEAD, HA, seg=26, name='crown')
    for k in range(9):
        a = k / 9 * TAU; d = Vector((math.sin(a), -math.cos(a), 0)); shroom(c, Vector((0, 0.06, 2.96)) + d * 0.53, d * 0.22 + Z, 0.150 if k else 0.19, 0.22 if k else 0.34, HEAD, HA, 'dome', 'cap' if k % 2 == 0 else 'cap2', 'gill', 'stalk', n=5, r=0.045, seg=14, seed=k); ball_at(c, Vector((0, 0.06, 2.89)) + Vector((math.sin(a + 0.35), -math.cos(a + 0.35), 0)) * 0.575, 0.045, 'ember', HEAD, name='gem', anchor=HA, seg=8, rings=6)
    ball_at(c, (0, 0.08, 2.94), 0.50, 'robe', HEAD, (1, 1, 0.52), 'crown_cap', anchor=HA, seg=18, rings=9)
    B, an = staff(c, 1, 'L', 0.36, 2.42, 0.055, 'staff', y=-0.18); shroom(c, (0.42, -0.18, 1.83), (-1, 0, 0), 0.26, 0.16, B, an, 'dome', 'cap', 'light', 'stalk', n=8, r=0.075, seg=20)
    for k in range(2): loop(c, [((0.62 + 0.10 * k), -0.18 + math.cos(q) * 0.066, 1.83 + math.sin(q) * 0.066) for q in (i / 12 * TAU for i in range(12))], 0.022, 'gold', B, an, ring=6, name='band')


DESIGNS = {'mole-' + f.__name__: (F, 'big', f) for f in (digger, healer, trader, elder, cook, gardener, kid, boatman, carver, keeper, warden)}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
