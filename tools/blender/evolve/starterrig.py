"""Skeletons and movements of the four partners on Dr. Maren's table, made like those of the dinosaurs (dinorig.py):
  calf   four short legs and a head too big for them (first forms of the forge ox and the river hippo; the grown ones use dinorig's quad)
  joey   upright, hops on both feet (first form of the thunder kangaroo)       roo    the same, grown up: boxes
  pup    upright, walks (first form of the leaf pangolin)                      pango  low on two legs, heavy tail, digging claws
python starterrig.py <out dir> [kind ...]      writes mon-big-<kind>.glb"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dinorig as D
from dinorig import *

S = math.sin
LEG = [('Foot', 'LowerLeg', 'UpperLeg')]


def upright(body, spine, jaw, tail_, leg, arm):
    return [('Root', (0, 0, 0), (0, 0, 0.3), None), ('Body', body, spine[0], 'Root')] + chain(['Abdomen', 'Torso', 'Neck', 'Head'], spine, 'Body') + [('Jaw', jaw[0], jaw[1], 'Head')] + chain(['Body2', 'Body3', 'Body4'], tail_, 'Body') \
        + sided([('UpperLeg', leg[0], leg[1], 'Body'), ('LowerLeg', leg[1], leg[2], 'UpperLeg'), ('Foot', leg[2], leg[3], 'Root'), ('UpperArm', arm[0], arm[1], 'Torso'), ('LowerArm', arm[1], arm[2], 'UpperArm')])


ROO = upright((0, 0.30, 1.42), [(0, 0.16, 1.58), (0, 0.02, 1.88), (0, -0.08, 2.26), (0, -0.20, 2.62), (0, -0.90, 2.60)], [(0, -0.28, 2.48), (0, -0.82, 2.40)], [(0, 0.62, 1.22), (0, 1.14, 0.80), (0, 1.66, 0.46), (0, 2.24, 0.34)],
              [(0.34, 0.24, 1.34), (0.48, -0.28, 0.98), (0.48, 0.40, 0.44), (0.48, 0.00, 0.06)], [(0.36, -0.14, 2.10), (0.50, -0.32, 1.78), (0.36, -0.74, 1.90)])
PANGO = upright((0, 0.22, 1.42), [(0, -0.04, 1.50), (0, -0.32, 1.62), (0, -0.64, 1.84), (0, -0.84, 2.10), (0, -1.66, 1.98)], [(0, -0.90, 1.96), (0, -1.56, 1.84)], [(0, 0.60, 1.38), (0, 1.20, 1.20), (0, 1.80, 1.06), (0, 2.44, 1.04)],
                [(0.38, 0.20, 1.26), (0.50, -0.16, 0.84), (0.50, 0.28, 0.40), (0.50, -0.02, 0.06)], [(0.36, -0.60, 1.56), (0.46, -0.78, 1.20), (0.38, -1.10, 1.12)])
CUB = upright((0, 0.16, 0.66), [(0, 0.10, 0.74), (0, 0.04, 0.90), (0, 0.00, 1.06), (0, -0.02, 1.18), (0, -0.56, 1.34)], [(0, -0.14, 1.14), (0, -0.54, 1.08)], [(0, 0.34, 0.54), (0, 0.66, 0.40), (0, 0.98, 0.34), (0, 1.32, 0.44)],
              [(0.20, 0.12, 0.60), (0.29, -0.16, 0.44), (0.29, 0.16, 0.20), (0.29, -0.06, 0.04)], [(0.24, -0.06, 0.96), (0.35, -0.20, 0.80), (0.26, -0.42, 0.78)])
CALF = [('Root', (0, 0, 0), (0, 0, 0.3), None), ('Body', (0, 0.44, 0.74), (0, 0.18, 0.76), 'Root')] \
    + chain(['Abdomen', 'Torso', 'Neck', 'Head'], [(0, 0.18, 0.76), (0, -0.10, 0.77), (0, -0.34, 0.84), (0, -0.50, 1.02), (0, -1.16, 1.04)], 'Body') + [('Jaw', (0, -0.58, 0.88), (0, -1.10, 0.80), 'Head')] \
    + chain(['Body2', 'Body3', 'Body4'], [(0, 0.70, 0.78), (0, 0.90, 0.74), (0, 1.08, 0.64), (0, 1.24, 0.52)], 'Body') \
    + sided([('UpperLeg', (0.27, 0.42, 0.62), (0.30, 0.32, 0.36), 'Body'), ('LowerLeg', (0.30, 0.32, 0.36), (0.30, 0.44, 0.12), 'UpperLeg'), ('Foot', (0.30, 0.44, 0.12), (0.30, 0.24, 0.04), 'Root'),
             ('ForeUp', (0.27, -0.26, 0.60), (0.30, -0.18, 0.35), 'Body'), ('ForeLow', (0.30, -0.18, 0.35), (0.30, -0.28, 0.11), 'ForeUp'), ('Paw', (0.30, -0.28, 0.11), (0.30, -0.46, 0.04), 'Root')])


def arms(p, nod=0.0, turn=0.0, low=0.0, only='LR', roll=0.0):
    for side in only: s = 1 if side == 'L' else -1; p.turn('UpperArm.' + side, nod=nod, turn=turn * s, roll=roll * s); p.turn('LowerArm.' + side, nod=low)


def two_legged(hop):
    """Clips of everyone who stands upright. hop: both feet together, and fists; else a walk, and claws."""

    def feet(p, t, duty, stride, lift, ph=(0.0, 0.5)):
        for side, q in zip('LR', ph):
            f, u, air = step(t + q, duty, stride, lift); p.move('Foot.' + side, fwd=f, up=u); p.turn('Foot.' + side, nod=56 * S(math.pi * air / 2) * (1 if f < stride * 0.25 else 0.3))

    def idle(t):
        p = Pose(); b = S(TAU * t); p.move('Body', up=0.020 * b); p.turn('Torso', nod=-1.8 * b); p.turn('Neck', nod=1.6 * S(TAU * t - 0.6), turn=3 * S(TAU * t + 0.8)); p.turn('Head', nod=1.4 * S(TAU * t - 1.2)); p.turn('Jaw', nod=1.5 + 1.5 * S(TAU * t - 1)); tail(p, wave=7, t=t); arms(p, nod=4 * b, low=-5 * S(TAU * t - 0.7)); return p

    def hopping(t, stride, high, lean):
        # down, push, fly, land: one leap a round
        p = Pose(); duty = 0.40; a = max(0.0, (t - duty) / (1 - duty)); air = S(math.pi * a) if t > duty else 0.0; c = S(math.pi * t / duty) if t < duty else 0.0
        feet(p, t, duty, stride, high * 0.62, (0.0, 0.0)); p.move('Body', up=high * air - 0.16 * c); p.turn('Body', nod=lean + 7 * air - 5 * c); p.turn('Torso', nod=-3 * air + 4 * c); p.turn('Neck', nod=-lean * 0.5 - 5 * air + 4 * c); p.turn('Head', nod=-lean * 0.4 - 3 * air + 3 * c); tail(p, up=-9 * air + 11 * c, t=t, wave=2); arms(p, nod=-12 * air + 8 * c, low=-8 * air); return p

    def walk(t):
        if hop: return hopping(t, 1.05, 0.26, 4)
        p = Pose(); w = S(TAU * t); feet(p, t, 0.60, 0.80, 0.22); p.move('Body', x=0.045 * w, up=0.035 * S(TAU * 2 * t - 1.2) - 0.03); p.turn('Body', roll=3.4 * w, turn=-4 * math.cos(TAU * t)); p.turn('Torso', turn=5 * math.cos(TAU * t)); p.turn('Neck', nod=-2.5 * S(TAU * 2 * t + 0.6)); p.turn('Head', nod=2 * S(TAU * 2 * t + 0.2)); tail(p, wave=8, t=t + 0.25)
        for side, s in (('L', 1), ('R', -1)): p.turn('UpperArm.' + side, nod=9 * s * w)
        return p

    def run(t):
        if hop: return hopping(t, 1.90, 0.52, 13)
        p = Pose(); w = S(TAU * t); feet(p, t, 0.42, 1.30, 0.38); p.move('Body', up=0.08 * S(TAU * 2 * t - 2.4) - 0.05); p.turn('Body', nod=7 + 3 * S(TAU * 2 * t), roll=4 * w, turn=-6 * math.cos(TAU * t)); p.turn('Torso', turn=7 * math.cos(TAU * t)); p.turn('Neck', nod=-5 - 4 * S(TAU * 2 * t + 0.4)); p.turn('Head', nod=3 * S(TAU * 2 * t)); tail(p, wave=9, up=-3 + 4 * S(TAU * 2 * t), t=t + 0.25)
        for side, s in (('L', 1), ('R', -1)): p.turn('UpperArm.' + side, nod=-10 + 16 * s * w)
        return p

    def punch(t):
        p = Pose()
        if hop:   # left, and then the right with everything behind it
            a = keys(t, (0, 0), (0.12, -0.5), (0.24, 1), (0.38, 0.1), (1, 0)); back = keys(t, (0.14, 0), (0.36, 1), (0.50, 0), (1, 0)); hit = keys(t, (0.36, 0), (0.50, 1), (0.62, 0.9), (1, 0))
            p.turn('UpperArm.L', nod=-62 * a - 20 * hit, turn=-10 * a); p.turn('LowerArm.L', nod=26 * max(a, 0)); p.turn('UpperArm.R', nod=34 * back - 84 * hit, turn=10 * hit); p.turn('LowerArm.R', nod=-30 * back + 38 * hit)
            p.turn('Body', nod=8 * hit - 6 * back, turn=-6 * a + 8 * hit - 6 * back); p.turn('Torso', turn=-16 * a - 18 * back + 30 * hit, nod=4 * hit); p.turn('Neck', turn=8 * a + 8 * back - 16 * hit); p.move('Body', fwd=-0.10 * back + 0.26 * hit, up=-0.07 * back); p.turn('Jaw', nod=12 * hit); tail(p, side=10 * back - 12 * hit, up=5 * hit)
        else:     # both claws up, and down
            up = keys(t, (0, 0), (0.30, 1), (0.42, 0), (1, 0)); hit = keys(t, (0.30, 0), (0.46, 1), (0.62, 0.9), (1, 0)); arms(p, nod=-96 * up + 26 * hit, turn=12 * up - 14 * hit, low=-26 * up + 20 * hit)
            p.turn('Body', nod=-16 * up + 18 * hit); p.turn('Torso', nod=-10 * up + 10 * hit); p.turn('Neck', nod=4 * up - 10 * hit); p.turn('Head', nod=4 * up - 8 * hit); p.move('Body', fwd=-0.10 * up + 0.28 * hit, up=0.05 * up - 0.14 * hit); tail(p, up=12 * up - 14 * hit); p.turn('Jaw', nod=14 * hit)
        return p

    def weapon(t):   # round goes the tail
        p = Pose(); r = keys(t, (0, 0), (0.30, -30), (0.50, 84), (0.66, 74), (1, 0)); hit = keys(t, (0.28, 0), (0.48, 1), (0.62, 0.9), (1, 0)); p.turn('Body', turn=r * 0.60); p.turn('Torso', turn=-r * 0.20); p.turn('Neck', turn=-r * 0.26); p.turn('Head', turn=-r * 0.16); p.move('Body', up=-0.08 * hit); tail(p, side=r * 0.85, up=-5 * hit); arms(p, nod=-20 * hit, turn=14 * hit)
        for side, s in (('L', 1), ('R', -1)): p.move('Foot.' + side, fwd=-0.12 * s * hit, up=0.10 * keys(t, (0.26, 0), (0.38, 1), (0.50, 0)) * (1 if s > 0 else 0.4))
        return p

    def cast(t):
        p = Pose(); up = keys(t, (0, 0), (0.36, 1), (0.50, 0.3), (1, 0)); out_ = keys(t, (0.40, 0), (0.55, 1), (0.76, 0.85), (1, 0))
        # gathers it between the hands and lets it go
        arms(p, nod=-46 * up - 72 * out_, turn=-18 * up + 6 * out_, low=-26 * up + 22 * out_); p.turn('Body', nod=-9 * up + 9 * out_); p.turn('Torso', nod=-8 * up + 7 * out_); p.turn('Neck', nod=8 * up - 7 * out_); p.turn('Head', nod=6 * up - 7 * out_); p.turn('Jaw', nod=26 * out_); p.move('Body', up=-0.08 * up + 0.03 * out_, fwd=-0.06 * up + 0.14 * out_); tail(p, up=9 * up - 9 * out_); return p

    def yes(t):
        p = Pose(); e = sm(t / 0.12) * sm((1 - t) / 0.14); b = S(TAU * 3 * t); p.turn('Neck', nod=7 * b * e); p.turn('Head', nod=10 * b * e); p.turn('Torso', nod=2.4 * b * e); p.turn('Jaw', nod=6 * e + 5 * b * e); p.move('Body', up=0.03 * b * e); tail(p, wave=14 * e, t=t, beat=3); arms(p, nod=-30 * e + 12 * b * e, low=-14 * e); return p

    def wave(t):     # jumps for joy
        p = Pose(); q = (3 * t) % 1; air = S(math.pi * max(0, (q - 0.25) / 0.75)); c = S(math.pi * min(1, q / 0.25)) if q < 0.25 else 0; b = S(TAU * 1.5 * t); p.move('Root', up=0.26 * air); p.move('Body', up=-0.10 * c, x=0.03 * b); p.turn('Body', roll=4 * b); p.turn('Neck', nod=-6, roll=5 * b); p.turn('Head', nod=-4, roll=6 * b); p.turn('Jaw', nod=14); arms(p, nod=-110 - 14 * S(TAU * 6 * t), turn=18, low=-20); tail(p, wave=12, t=t, beat=3, up=-6 * air + 6 * c)
        return p

    def hit_(t):
        p = Pose(); h = keys(t, (0, 0), (0.24, 1), (0.52, -0.28), (0.8, 0.08), (1, 0)); p.move('Body', fwd=-0.16 * h, up=-0.07 * abs(h)); p.turn('Body', nod=-8 * h, roll=4 * h); p.turn('Torso', nod=-7 * h, turn=8 * h); p.turn('Neck', nod=-9 * h, turn=14 * h); p.turn('Head', nod=-8 * h, turn=8 * h); p.turn('Jaw', nod=20 * max(h, 0)); arms(p, nod=-26 * h, turn=16 * h); tail(p, side=-12 * h, up=8 * h); return p

    def jump(t):
        p = Pose(); c = keys(t, (0, 0), (0.22, 1), (0.36, 0), (0.80, 0), (0.88, 0.8), (1, 0)); a = S(math.pi * max(0, min(1, (t - 0.30) / 0.54))); p.move('Root', up=0.62 * a); p.move('Body', up=-0.20 * c); p.turn('Body', nod=8 * c - 4 * a); p.turn('Neck', nod=-5 * a); tail(p, up=8 * c - 12 * a); arms(p, nod=-46 * a, turn=14 * a); p.turn('Jaw', nod=12 * a); return p

    def death(t):
        p = Pose(); k = keys(t, (0, 0), (0.30, 1), (1, 1)); r = keys(t, (0.22, 0), (0.62, 88), (0.72, 80), (0.86, 86), (1, 86)); a = math.radians(r); w = 0.50
        p.turn('Root', roll=-r); p.move('Root', x=w - w * math.cos(a) - 0.9 * S(a), up=w * S(a)); p.move('Body', up=-0.20 * k + 0.20 * sm((r - 20) / 60)); p.turn('Neck', nod=10 * k); p.turn('Head', nod=8 * k); p.turn('Jaw', nod=keys(t, (0, 2), (0.3, 20), (1, 8))); tail(p, up=-4 * k, side=6 * k); arms(p, nod=20 * k, low=-10 * k)
        for side, s in (('L', 1), ('R', -1)): p.move('Foot.' + side, fwd=(0.10 + 0.10 * s) * sm(r / 80), up=(0.10 + 0.06 * s) * sm(r / 80)); p.turn('Foot.' + side, nod=18 * sm(r / 80))
        return p

    out = dict(Idle=(idle, 2.0), Walk=(walk, 0.72 if hop else 0.9), Run=(run, 0.62 if hop else 0.56), Punch=(punch, 0.90), Cast=(cast, 1.0), Yes=(yes, 1.5), Wave=(wave, 1.5), HitReact=(hit_, 0.6), Jump=(jump, 0.75), Death=(death, 1.1))
    if not hop: out['Weapon'] = (weapon, 0.95)
    return out


D.KINDS.update(
    calf=dict(legs=D.QUAD['legs'], bones=CALF, size=0.58, clips=lambda: {k: v for k, v in D.clips('quad').items() if k != 'Weapon'}),
    joey=dict(legs=LEG, bones=CUB, size=0.50, clips=lambda: two_legged(True)), pup=dict(legs=LEG, bones=CUB, size=0.50, clips=lambda: two_legged(False)),
    roo=dict(legs=LEG, bones=ROO, clips=lambda: two_legged(True)), pango=dict(legs=LEG, bones=PANGO, clips=lambda: two_legged(False)))

if __name__ == '__main__':
    out = sys.argv[1]
    for k in (sys.argv[2:] or ('calf', 'joey', 'pup', 'roo', 'pango')):
        D.build(k, os.path.join(out, f'mon-big-{k}dino.glb')); os.replace(os.path.join(out, f'mon-big-{k}dino.glb'), os.path.join(out, f'mon-big-{k}.glb'))
