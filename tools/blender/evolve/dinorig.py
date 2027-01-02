"""Makes the skeletons of the dinosaurs of Yesterdale, with every movement the game plays on them:
  quad  four pillars and a low head (three-horns, plate-backs)
  long  four pillars and a neck of four joints (long-necks)
  jaw   low on two legs, tail held out behind, very small arms (tyrants)
python dinorig.py <out dir> [quad|long|jaw]      writes mon-big-<kind>dino.glb: skeleton, clips and a small body of beads
(one bead a bone) that the designs in dinos.py build round.

Blender space: x = the creature's left, -y = forward, z = up. Feet are bones of their own under Root, so that the game can
read how the ground passes under them; legs follow the feet by inverse kinematics, baked into the clips."""
import bpy, math, os, sys
from mathutils import Vector, Matrix, Euler, Quaternion

FPS = 24
TAU = math.tau
V = Vector


def chain(names, pts, parent):
    return [(n, pts[i], pts[i + 1], parent if i == 0 else names[i - 1]) for i, n in enumerate(names)]


def sided(rows):
    out = []
    for n, a, b, p in rows:
        for s, side in ((1, 'L'), (-1, 'R')):
            m = lambda q: (q[0] * s, q[1], q[2])
            out.append((n + '.' + side, m(a), m(b), p + '.' + side if p.endswith('*') is False and p in SIDED else p))
    return out


SIDED = {'UpperLeg', 'LowerLeg', 'ForeUp', 'ForeLow', 'UpperArm'}

QUAD = dict(
    hips=1.30, legs=[('Foot', 'LowerLeg', 'UpperLeg'), ('Paw', 'ForeLow', 'ForeUp')],
    bones=[('Root', (0, 0, 0), (0, 0, 0.3), None), ('Body', (0, 0.62, 1.28), (0, 0.22, 1.32), 'Root')]
    + chain(['Abdomen', 'Torso', 'Neck', 'Head'], [(0, 0.22, 1.32), (0, -0.20, 1.32), (0, -0.66, 1.34), (0, -1.00, 1.42), (0, -1.72, 1.24)], 'Body')
    + [('Jaw', (0, -1.05, 1.22), (0, -1.62, 1.02), 'Head')]
    + chain(['Body2', 'Body3', 'Body4'], [(0, 0.98, 1.24), (0, 1.52, 1.12), (0, 2.02, 1.02), (0, 2.52, 1.02)], 'Body')
    + sided([('UpperLeg', (0.44, 0.62, 1.12), (0.50, 0.44, 0.62), 'Body'), ('LowerLeg', (0.50, 0.44, 0.62), (0.50, 0.68, 0.17), 'UpperLeg'), ('Foot', (0.50, 0.68, 0.17), (0.50, 0.36, 0.05), 'Root'),
             ('ForeUp', (0.42, -0.52, 1.04), (0.50, -0.40, 0.58), 'Body'), ('ForeLow', (0.50, -0.40, 0.58), (0.48, -0.55, 0.15), 'ForeUp'), ('Paw', (0.48, -0.55, 0.15), (0.48, -0.82, 0.05), 'Root')]))
LONG = dict(
    hips=1.62, legs=[('Foot', 'LowerLeg', 'UpperLeg'), ('Paw', 'ForeLow', 'ForeUp')],
    bones=[('Root', (0, 0, 0), (0, 0, 0.3), None), ('Body', (0, 0.66, 1.60), (0, 0.24, 1.66), 'Root')]
    + chain(['Abdomen', 'Torso', 'Neck', 'Neck2', 'Neck3', 'Neck4', 'Head'], [(0, 0.24, 1.66), (0, -0.18, 1.68), (0, -0.62, 1.76), (0, -0.96, 2.14), (0, -1.14, 2.62), (0, -1.20, 3.14), (0, -1.20, 3.62), (0, -1.74, 3.62)], 'Body')
    + [('Jaw', (0, -1.24, 3.50), (0, -1.70, 3.40), 'Head')]
    + chain(['Body2', 'Body3', 'Body4'], [(0, 1.02, 1.52), (0, 1.62, 1.30), (0, 2.20, 1.10), (0, 2.80, 1.06)], 'Body')
    + sided([('UpperLeg', (0.44, 0.66, 1.42), (0.50, 0.50, 0.78), 'Body'), ('LowerLeg', (0.50, 0.50, 0.78), (0.50, 0.70, 0.18), 'UpperLeg'), ('Foot', (0.50, 0.70, 0.18), (0.50, 0.40, 0.05), 'Root'),
             ('ForeUp', (0.42, -0.48, 1.42), (0.48, -0.38, 0.80), 'Body'), ('ForeLow', (0.48, -0.38, 0.80), (0.46, -0.52, 0.17), 'ForeUp'), ('Paw', (0.46, -0.52, 0.17), (0.46, -0.78, 0.05), 'Root')]))
JAW = dict(
    hips=1.62, legs=[('Foot', 'LowerLeg', 'UpperLeg')],
    bones=[('Root', (0, 0, 0), (0, 0, 0.3), None), ('Body', (0, 0.22, 1.62), (0, -0.04, 1.70), 'Root')]
    + chain(['Abdomen', 'Torso', 'Neck', 'Head'], [(0, -0.04, 1.70), (0, -0.32, 1.80), (0, -0.68, 1.98), (0, -0.92, 2.32), (0, -1.70, 2.30)], 'Body')
    + [('Jaw', (0, -0.96, 2.14), (0, -1.62, 1.98), 'Head')]
    + chain(['Body2', 'Body3', 'Body4'], [(0, 0.56, 1.62), (0, 1.14, 1.58), (0, 1.72, 1.58), (0, 2.32, 1.66)], 'Body')
    + sided([('UpperLeg', (0.40, 0.20, 1.44), (0.50, -0.20, 0.94), 'Body'), ('LowerLeg', (0.50, -0.20, 0.94), (0.50, 0.30, 0.44), 'UpperLeg'), ('Foot', (0.50, 0.30, 0.44), (0.50, -0.02, 0.06), 'Root'),
             ('UpperArm', (0.33, -0.78, 1.66), (0.40, -0.92, 1.44), 'Torso'), ('LowerArm', (0.40, -0.92, 1.44), (0.34, -1.16, 1.46), 'UpperArm')]))
KINDS = dict(quad=QUAD, long=LONG, jaw=JAW)


# ------------------------------------------------------------------------------------------------ movement helpers
def sm(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


def keys(t, *rows):
    """Value at t of a line through (time, value) with soft corners."""
    if t <= rows[0][0]: return rows[0][1]
    for (a, x), (b, y) in zip(rows, rows[1:]):
        if t <= b: return x + (y - x) * sm((t - a) / (b - a))
    return rows[-1][1]


def step(t, duty, stride, lift):
    """Foot on its round: (forward, up, how far it is off the ground 0..1). On the ground it slides back evenly."""
    t %= 1.0
    if t < duty: return stride * (0.5 - t / duty), 0.0, 0.0
    u = (t - duty) / (1 - duty)
    return stride * (-0.5 + sm(u)), lift * math.sin(math.pi * u) ** 0.9, math.sin(math.pi * u)


class Pose:
    """What a clip says for one moment: turns in degrees about the creature's own axes (nod = down, turn = to its left, roll = onto its left side)."""
    def __init__(self): self.rot, self.loc = {}, {}
    def turn(self, bone, nod=0.0, turn=0.0, roll=0.0):
        a = self.rot.setdefault(bone, [0.0, 0.0, 0.0]); a[0] += nod; a[1] += turn; a[2] += roll
    def move(self, bone, x=0.0, fwd=0.0, up=0.0):
        a = self.loc.setdefault(bone, [0.0, 0.0, 0.0]); a[0] += x; a[1] += fwd; a[2] += up


def tail(p, side=0.0, up=0.0, wave=0.0, t=0.0, lag=0.12, beat=1):
    for k, b in enumerate(('Body2', 'Body3', 'Body4')): p.turn(b, nod=up * (1, 0.8, 0.6)[k], turn=side * (0.8, 1, 1.1)[k] + wave * (0.7, 1, 1.25)[k] * math.sin(TAU * (beat * t - lag * (k + 1))))


def clips(kind):
    long, jaw, quad = kind == 'long', kind == 'jaw', kind == 'quad'
    NECK = ['Neck', 'Neck2', 'Neck3', 'Neck4'] if long else ['Neck']
    S = math.sin

    def neck(p, nod=0.0, turn=0.0, roll=0.0, head=0.0):
        for b in NECK: p.turn(b, nod / len(NECK), turn / len(NECK), roll / len(NECK))
        if head: p.turn('Head', head)

    def feet(p, t, duty, stride, lift, phases):
        for (f, _, _), ph in zip([(l[0], 0, 0) for l in KINDS[kind]['legs']], phases):
            for side, q in (('L', ph[0]), ('R', ph[1])):
                fwd, up, air = step(t + q, duty, stride, lift); p.move(f + '.' + side, fwd=fwd, up=up)
                p.turn(f + '.' + side, nod=(62 if jaw else 34) * S(math.pi * air / 2) * (1 if fwd < stride * 0.25 else 0.35))

    def idle(t):
        p = Pose(); b = S(TAU * t)
        p.move('Body', up=0.018 * b); p.turn('Torso', nod=-1.6 * b); neck(p, nod=2.6 * S(TAU * t - 0.6), turn=3.0 * S(TAU * t + 0.8)); p.turn('Head', nod=1.6 * S(TAU * t - 1.2)); p.turn('Jaw', nod=2.0 + 2.0 * S(TAU * t - 1.0))
        tail(p, wave=8.0, t=t)
        if jaw:
            for s, side in ((1, 'L'), (-1, 'R')): p.turn('UpperArm.' + side, nod=5 * b); p.turn('LowerArm.' + side, nod=-9 * S(TAU * 2 * t + s))
        return p

    def walk(t):
        p = Pose(); stride = 0.98 if long else 1.05 if jaw else 0.92
        if jaw:
            feet(p, t, 0.60, stride, 0.30, [(0.0, 0.5)]); w = S(TAU * t); p.move('Body', x=0.05 * S(TAU * (t + 0.0)), up=0.045 * S(TAU * 2 * t - 1.2) - 0.03); p.turn('Body', roll=2.5 * w, turn=-4 * math.cos(TAU * t)); p.turn('Torso', turn=5 * math.cos(TAU * t), nod=1.4 * S(TAU * 2 * t)); neck(p, nod=-3.5 * S(TAU * 2 * t + 0.6), turn=2 * math.cos(TAU * t)); p.turn('Head', nod=2.6 * S(TAU * 2 * t + 0.2)); tail(p, wave=9, t=t + 0.25)
            for side, s in (('L', 1), ('R', -1)): p.turn('UpperArm.' + side, nod=9 * s * w)
        else:
            feet(p, t, 0.66, stride, 0.20, [(0.0, 0.5), (0.75, 0.25)]); p.move('Body', x=0.035 * S(TAU * t + 0.4), up=0.022 * S(TAU * 2 * t) - 0.015); p.turn('Body', roll=2.6 * S(TAU * t + 0.4), turn=-2.6 * math.cos(TAU * t)); p.turn('Torso', turn=3.6 * math.cos(TAU * t), roll=-1.6 * S(TAU * t)); neck(p, nod=(4 if long else 3) * S(TAU * 2 * t + 0.4), turn=-2.4 * math.cos(TAU * t)); p.turn('Head', nod=-2.0 * S(TAU * 2 * t + 0.1)); tail(p, wave=10, t=t + 0.2)
        return p

    def run(t):
        p = Pose()
        if jaw:
            feet(p, t, 0.42, 1.60, 0.46, [(0.0, 0.5)]); p.move('Body', up=0.10 * S(TAU * 2 * t - 2.4) - 0.06); p.turn('Body', nod=6 + 3 * S(TAU * 2 * t), roll=3 * S(TAU * t), turn=-6 * math.cos(TAU * t)); p.turn('Torso', turn=7 * math.cos(TAU * t), nod=-2); neck(p, nod=-4 - 5 * S(TAU * 2 * t + 0.4)); p.turn('Head', nod=4 * S(TAU * 2 * t)); p.turn('Jaw', nod=9); tail(p, wave=10, up=-3 + 5 * S(TAU * 2 * t), t=t + 0.25)
            for side, s in (('L', 1), ('R', -1)): p.turn('UpperArm.' + side, nod=-14 + 12 * s * S(TAU * t))
        else:
            feet(p, t, 0.44, 1.34 if quad else 1.40, 0.30, [(0.0, 0.5), (0.54, 0.04)]); p.move('Body', up=0.075 * S(TAU * 2 * t - 2.0) - 0.04); p.turn('Body', nod=2.6 * S(TAU * t + 0.5), roll=1.6 * S(TAU * t)); p.turn('Torso', turn=3 * math.cos(TAU * t), nod=2.4 * S(TAU * 2 * t)); neck(p, nod=(6 if long else 4) + 5 * S(TAU * 2 * t + 0.6)); p.turn('Head', nod=-4 * S(TAU * 2 * t + 0.3)); p.turn('Jaw', nod=5); tail(p, wave=8, up=-7 + 6 * S(TAU * 2 * t), t=t + 0.2)
        return p

    def punch(t):
        p = Pose(); back = keys(t, (0, 0), (0.28, 1), (0.42, -0.2), (1, 0)); hit = keys(t, (0.26, 0), (0.44, 1), (0.60, 0.85), (1, 0))
        if jaw:      # the great bite
            p.move('Body', fwd=-0.22 * back + 0.34 * hit, up=0.05 * back - 0.16 * hit); p.turn('Body', nod=-13 * back + 17 * hit); p.turn('Torso', nod=-9 * back + 9 * hit); neck(p, nod=-26 * back + 24 * hit); p.turn('Head', nod=-4 * back - 14 * hit); p.turn('Jaw', nod=keys(t, (0, 2), (0.28, 44), (0.40, 46), (0.46, 0), (1, 2))); tail(p, up=10 * back - 14 * hit)
            for side in 'LR': p.turn('UpperArm.' + side, nod=-34 * hit + 20 * back)
        elif long:   # the neck comes round like a rope
            p.turn('Body', turn=-7 * back + 8 * hit); p.turn('Torso', turn=-6 * back + 7 * hit); neck(p, nod=-12 * back + 74 * hit, turn=-46 * back + 40 * hit, roll=10 * back - 14 * hit); p.turn('Head', nod=-30 * hit); p.move('Body', fwd=-0.08 * back + 0.16 * hit, up=-0.05 * hit); p.turn('Jaw', nod=14 * hit); tail(p, side=18 * back - 20 * hit)
        else:        # head down, and up from below with the horns
            p.move('Body', fwd=-0.26 * back + 0.40 * hit, up=-0.09 * back + 0.02 * hit); p.turn('Body', nod=6 * back - 7 * hit); p.turn('Torso', nod=7 * back - 6 * hit); neck(p, nod=20 * back - 18 * hit); p.turn('Head', nod=20 * back - 22 * hit); p.turn('Jaw', nod=10 * hit); tail(p, up=-6 * back + 12 * hit)
            up = keys(t, (0.26, 0), (0.42, 1), (0.60, 0)); [p.move('Paw.' + s, fwd=0.34 * hit, up=0.16 * up) for s in 'LR']
        return p

    def weapon(t):   # round goes the tail
        p = Pose(); back = keys(t, (0, 0), (0.30, 1), (0.44, -0.4), (1, 0)); hit = keys(t, (0.28, 0), (0.48, 1), (0.62, 0.9), (1, 0)); r = keys(t, (0, 0), (0.30, -26), (0.50, 78), (0.66, 70), (1, 0))
        p.turn('Body', turn=r * 0.55); p.turn('Torso', turn=-r * 0.16); neck(p, turn=-r * 0.30); p.turn('Head', turn=-r * 0.22); p.move('Body', up=-0.07 * hit); tail(p, side=r * 0.95, up=-6 * hit)
        for f, k in (('Foot', 0.30), ('Paw', -0.26)):
            for side, s in (('L', 1), ('R', -1)): p.move(f + '.' + side, x=math.sin(math.radians(r)) * k * 0.5, up=0.12 * keys(t, (0.26, 0), (0.38, 1), (0.50, 0)) * (1 if (s > 0) == (k > 0) else 0.4))
        return p

    def cast(t):
        p = Pose(); up = keys(t, (0, 0), (0.34, 1), (0.46, 0.9), (0.62, -0.25), (1, 0)); out_ = keys(t, (0.42, 0), (0.56, 1), (0.76, 0.8), (1, 0))
        if jaw:      # the roar
            p.move('Body', up=0.05 * up - 0.10 * out_, fwd=0.10 * out_); p.turn('Body', nod=-14 * up + 10 * out_); p.turn('Torso', nod=-8 * up + 5 * out_); neck(p, nod=-26 * up + 12 * out_, turn=6 * S(TAU * 5 * t) * out_); p.turn('Head', nod=-8 * up - 4 * out_); p.turn('Jaw', nod=8 * max(up, 0) + 40 * out_); tail(p, up=10 * up - 10 * out_)
            for side, s in (('L', 1), ('R', -1)): p.turn('UpperArm.' + side, nod=-40 * out_, turn=-20 * s * out_)
        elif long:   # draws its neck back and lets go
            p.turn('Torso', nod=-6 * up + 4 * out_); neck(p, nod=-40 * up + 46 * out_); p.turn('Head', nod=22 * up - 26 * out_); p.turn('Jaw', nod=30 * out_); p.move('Body', up=0.03 * up - 0.05 * out_); tail(p, up=8 * up - 8 * out_)
        else:        # up on the hind legs, and down again
            u = max(up, 0); p.turn('Body', nod=-26 * up); p.move('Body', up=0.10 * u - 0.05 * out_, fwd=-0.16 * u + 0.05 * out_); neck(p, nod=-6 * up + 10 * out_); p.turn('Head', nod=-6 * u - 8 * out_); p.turn('Jaw', nod=6 * u + 26 * out_); tail(p, up=20 * u - 8 * out_)
            for side, s in (('L', 1), ('R', -1)): p.move('Paw.' + side, fwd=0.14 * u, up=0.62 * u + 0.05 * s * u * S(TAU * 3 * t)); p.turn('Paw.' + side, nod=36 * u)
        return p

    def yes(t):
        p = Pose(); e = sm(t / 0.12) * sm((1 - t) / 0.14); b = S(TAU * 3 * t)
        neck(p, nod=(16 if long else 9) * b * e); p.turn('Head', nod=11 * b * e); p.turn('Torso', nod=2.4 * b * e); p.turn('Jaw', nod=8 * e + 7 * b * e); p.move('Body', up=0.03 * b * e); tail(p, wave=16 * e, t=t, beat=3)
        if jaw: [p.turn('UpperArm.' + s, nod=-22 * e + 14 * b * e) for s in 'LR']
        return p

    def wave(t):     # treads the ground for joy
        p = Pose(); q = 3 * t; b = S(TAU * q)
        p.move('Body', x=0.07 * b, up=0.035 * abs(math.cos(TAU * q)) - 0.02); p.turn('Body', roll=5 * b, turn=3 * b); neck(p, nod=-8 + 5 * S(TAU * 2 * q), turn=(16 if long else 9) * b, roll=5 * b); p.turn('Head', nod=-4, roll=7 * b); p.turn('Jaw', nod=15); tail(p, wave=26, t=t, beat=3, up=9)
        for f in [l[0] for l in KINDS[kind]['legs']]:
            for side, s in (('L', 1), ('R', -1)): z = max(0.0, -b * s * (1 if f == 'Foot' else -1)); p.move(f + '.' + side, up=0.20 * z); p.turn(f + '.' + side, nod=20 * z)
        if jaw:
            for side, s in (('L', 1), ('R', -1)): p.turn('UpperArm.' + side, nod=-46 + 26 * S(TAU * 6 * t + s))
        return p

    def hit(t):
        p = Pose(); h = keys(t, (0, 0), (0.24, 1), (0.52, -0.28), (0.8, 0.08), (1, 0))
        p.move('Body', fwd=-0.17 * h, up=-0.09 * abs(h)); p.turn('Body', nod=-5 * h, roll=5 * h); p.turn('Torso', nod=-6 * h, turn=8 * h); neck(p, nod=(-30 if long else -14) * h, turn=20 * h); p.turn('Head', nod=-9 * h, turn=9 * h); p.turn('Jaw', nod=24 * max(h, 0)); tail(p, side=-16 * h, up=10 * h)
        return p

    def jump(t):
        p = Pose(); c = keys(t, (0, 0), (0.22, 1), (0.36, 0), (0.80, 0), (0.88, 0.8), (1, 0)); a = math.sin(math.pi * max(0, min(1, (t - 0.30) / 0.54)))
        p.move('Root', up=0.55 * a); p.move('Body', up=-0.20 * c); neck(p, nod=8 * c - 10 * a); tail(p, up=8 * c - 14 * a); p.turn('Jaw', nod=16 * a)
        return p

    def death(t):
        # the knees give, then over onto the left side
        p = Pose(); k = keys(t, (0, 0), (0.30, 1), (1, 1)); r = keys(t, (0.22, 0), (0.62, 88), (0.72, 80), (0.86, 86), (1, 86)); a = math.radians(r); w = 0.60 if not jaw else 0.52
        p.turn('Root', roll=-r); p.move('Root', x=w - w * math.cos(a) - 0.80 * math.sin(a), up=w * math.sin(a))
        p.move('Body', up=-0.20 * k + 0.20 * sm((r - 20) / 60)); neck(p, nod=(18 if long else 10) * k, roll=0); p.turn('Head', nod=8 * k, roll=0); p.turn('Jaw', nod=keys(t, (0, 2), (0.3, 22), (1, 9))); tail(p, up=-6 * k, side=6 * k)
        for f in [l[0] for l in KINDS[kind]['legs']]:
            q = 1 if f == 'Foot' else -1
            for side, s in (('L', 1), ('R', -1)): p.move(f + '.' + side, fwd=(0.10 * q + 0.10 * s) * sm(r / 80), up=(0.10 + 0.06 * s) * sm(r / 80)); p.turn(f + '.' + side, nod=16 * sm(r / 80))
        return p

    out = dict(Idle=(idle, 2.0), Walk=(walk, 1.0), Run=(run, 0.60), Punch=(punch, 0.90), Cast=(cast, 1.0), Yes=(yes, 1.5), Wave=(wave, 1.5), HitReact=(hit, 0.6), Jump=(jump, 0.75), Death=(death, 1.1))
    if quad: out['Weapon'] = (weapon, 0.95)
    return out


# ------------------------------------------------------------------------------------------------ building it
def build(kind, path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.fps = FPS
    K = KINDS[kind]
    ad = bpy.data.armatures.new('Dino'); arm = bpy.data.objects.new('CharacterArmature', ad); sc.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for n, a, b, p in K['bones']:
        e = ad.edit_bones.new(n); e.head, e.tail = a, b; e.roll = 0
        if p: e.parent = ad.edit_bones[p]
    for e in ad.edit_bones: e.align_roll(Vector((0, -1, 0)) if abs((e.tail - e.head).normalized().y) < 0.8 else Vector((0, 0, 1)))
    bpy.ops.object.mode_set(mode='OBJECT')
    # a bead for each bone, so that a design can ask "what is near here"
    verts, faces, owner = [], [], []
    for n, a, b, p in K['bones']:
        m, r = (V(a) + V(b)) / 2, 0.05
        k = len(verts)
        for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)): verts.append(m + V(d) * r); owner.append(n)
        for x in (0, 1):
            for y in (2, 3):
                for z in (4, 5): faces.append((k + x, k + y, k + z) if (x + y + z) % 2 == 0 else (k + x, k + z, k + y))
    me = bpy.data.meshes.new('Dino'); me.from_pydata([tuple(v) for v in verts], [], faces); me.update(); ob = bpy.data.objects.new('Dino', me); sc.collection.objects.link(ob)
    uv = me.uv_layers.new(name='UVMap')
    for l in uv.data: l.uv = (31.5 / 32, 0.5 / 32)
    for n, _, _, _ in K['bones']: ob.vertex_groups.new(name=n).add([i for i, o in enumerate(owner) if o == n], 1.0, 'REPLACE')
    img = bpy.data.images.new('Atlas', 32, 32); img.generated_color = (0.5, 0.5, 0.5, 1); img.pack()
    mat = bpy.data.materials.new('Atlas'); mat.use_nodes = True; nt = mat.node_tree; bsdf = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Closest'; nt.links.new(tx.outputs[0], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = 0.8; bsdf.inputs['Metallic'].default_value = 0
    me.materials.append(mat)
    ob.parent = arm; md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    # legs follow their feet
    for f, low, up in K['legs']:
        for side in 'LR':
            c = arm.pose.bones[low + '.' + side].constraints.new('IK'); c.target = arm; c.subtarget = f + '.' + side; c.chain_count = 2; c.iterations = 60
    arm.animation_data_create()
    rest = {b.name: b.matrix_local.to_3x3() for b in ad.bones}
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    for name, (fn, secs) in (K['clips']() if 'clips' in K else clips(kind)).items():
        act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
        n = max(2, round(secs * FPS))
        last = {}
        for i in range(n + 1):
            p = fn(i / n)
            for pb in arm.pose.bones:
                R = rest[pb.name]; nod, turn, roll = p.rot.get(pb.name, (0, 0, 0))
                # nod: the front goes down (about +x, which points left); turn: to its left (about -z seen from the front...); roll: onto its left side
                q = (Quaternion((0, 0, 1), math.radians(turn)) @ Quaternion((1, 0, 0), math.radians(nod)) @ Quaternion((0, 1, 0), -math.radians(roll)))
                b = (R.transposed() @ q.to_matrix() @ R).to_quaternion()
                if pb.name in last and last[pb.name].dot(b) < 0: b.negate()
                last[pb.name] = b.copy()
                x, fwd, up = (v * K.get('size', 1) for v in p.loc.get(pb.name, (0, 0, 0))); pb.location = R.transposed() @ V((x, -fwd, up)); pb.rotation_quaternion = b
                pb.keyframe_insert('rotation_quaternion', frame=i); pb.keyframe_insert('location', frame=i)
        act.use_frame_range = True; act.frame_start, act.frame_end = 0, n
    arm.animation_data.action = bpy.data.actions['Idle']; sc.frame_set(0)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=False, export_yup=True, export_skins=True, export_def_bones=False, export_rest_position_armature=True, export_image_format='AUTO')
    print('wrote', path, os.path.getsize(path))


if __name__ == '__main__':
    out = sys.argv[1]
    for k in (sys.argv[2:] or KINDS): build(k, os.path.join(out, f'mon-big-{k}dino.glb'))
