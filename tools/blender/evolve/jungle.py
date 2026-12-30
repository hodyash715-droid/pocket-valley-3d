"""The four families of the Emerald Deep (dex 152-171). Same tools and usage as designs.py:
python jungle.py <models dir> <out dir> <species id> [...]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from designs import colors, cluster, ruff, flower, X, Y, Z, FRONT, BACK, UP, DOWN
from desert import hide, slab
from isles import eyes, chicken_ball, mouth, HEN_EYES, FROG_EYES, TORSO, HIPS, HEAD, BACKB

AN = Vector((0, 0.45, 1.45))
BLOB = 'rigid:Head'


def ball_at(c, at, r, color, bind, scale=(1, 1, 1), name='ball', anchor=None, seg=12, rings=8, d=Z):
    put(c.add(orb(r, name, seg=seg, rings=rings, scale=scale), color, bind, anchor=anchor), at, d)


def new_eyes(c, at, r, look, iris, bind=HEAD, down=0.03, big=0.74, slit=False, lid=None):
    """Whole new eyeballs that stand on a rebuilt face."""
    colors(c, eyewhite='#fbf7ea', pupil='#1b1a22', iris=iris, glint='#ffffff')
    for s in (1, -1):
        d = Vector((look * s, -1, down)).normalized(); o = Vector((at[0] * s, at[1], at[2])) - d * r * 0.55
        put(c.add(orb(r, 'eye', seg=16, rings=10), 'eyewhite', bind), o, d)
        put(c.add(orb(r * big, 'iris', seg=14, rings=6, scale=(1, 1, 0.26)), 'iris', bind), o + d * r * 0.86, d)
        put(c.add(orb(r * big * 0.66, 'pupil', seg=12, rings=6, scale=(0.62 if slit else 1, 1, 0.24)), 'pupil', bind), o + d * r * 0.98, d)
        put(c.add(orb(r * 0.18, 'glint', seg=8, rings=5, scale=(1, 1, 0.4)), 'glint', bind), o + d * r * 1.03 + Vector((0.20 * r, 0, 0.27 * r)), d)
        if lid:   # a heavy upper lid in the colour of the skin
            put(c.add(shell(r * 1.10, 0.34, 0.10, 'lid', seg=14, rings=8, subsurf=0), lid, bind), o + (Z * 0.80 - d * 0.35).normalized() * r * 0.36, Z * 0.86 - d * 0.30)


def big_leaf(c, at, d, face, L, w, color, vein, bind, anchor=None, veins=4, droop=0.12, flat=0.10, peak=0.36, thick=0.018):
    """A broad leaf with a raised midrib and side veins. `face` is the side that shows."""
    at, d, face = Vector(at), Vector(d).normalized(), Vector(face).normalized()
    face = (face - d * face.dot(d)).normalized(); side = d.cross(face).normalized()
    curve = lambda t: at + d * L * t + face * L * droop * (math.sin(math.pi * t) * 0.8 - t * t * 0.9)
    pts = [curve(t) for t in (0, 0.25, 0.5, 0.75, 1.0)]
    prof = leaf(w, peak)
    small = L < 0.7 and veins == 0
    c.add(sweep(pts, prof, flat=flat, up=face, ring=8 if small else 12, samples=2 if small else 4, name='leaf'), color, bind, anchor=anchor or at)
    lift = lambda t: face * (prof(t) * flat + 0.004)
    c.add(sweep([curve(t) + lift(t) for t in (0.02, 0.3, 0.6, 0.94)], [thick * 1.5, thick * 1.2, thick, thick * 0.3], ring=4 if small else 5, samples=2 if small else 3, name='midrib'), vein, bind, anchor=anchor or at)
    for k in range(veins):
        t = 0.20 + 0.60 * k / max(1, veins - 1)
        for e in (1, -1):
            a, b = curve(t) + lift(t), curve(min(0.98, t + 0.16)) + side * e * prof(min(0.97, t + 0.16)) * 0.80 + face * 0.012
            c.add(sweep([a, a.lerp(b, 0.5) + face * prof(t) * flat * 0.35, b], [thick * 0.8, thick * 0.6, thick * 0.2], ring=4, samples=2, name='vein'), vein, bind, anchor=anchor or at)


def stub(c, s, side, start, at):
    """Takes the hand away. What is left of it follows the lower arm only, or the fingers' bones would pull it out in spikes."""
    ids = c.pick(fn=lambda p, i: p.x * s > start); hide(c, ids, (at * s, 0.17, 1.83)); c.rebind(ids, 'LowerArm.' + side)


def toes(c, side, s, color, n=3, r=0.06, x=0.26, gap=0.12, y=-0.10, long=0.14):
    for k in range(n):
        c.add(sweep([((x + gap * k) * s, y, r), ((x - 0.02 + gap * 1.25 * k) * s, y - long, r * 0.5)], horn(r), ring=6, samples=2, name='claw'), color, 'near:Foot.' + side)


def frog_base(c, skin, belly=None, wide=0.92, feet=None, hands=None):
    """The frog without its face: a plain upright body to build on."""
    c.recolor(skin, cells=[(2, 8), (3, 8)])
    hide(c, c.pick(cells=[(0, 8), (1, 8)]), (0, -0.1, 2.3))
    for i in range(len(c.v)):   # the wide mouth goes back into the head
        p = c.v[i]
        if p.z > 1.92 and abs(p.x) < 0.66 and p.y < -0.26:
            k = smooth(min(1, (p.z - 1.92) / 0.14)); c.v[i] = Vector((p.x * (1 - 0.2 * k), lerp(p.y, -0.26 + (p.y + 0.26) * 0.10, k), p.z))
    c.refresh()
    if belly: c.add(put(orb(0.50, 'belly', seg=22, rings=14, scale=(wide, 0.70, 1.18)), (0, 0.015, 1.40), Z), belly, TORSO, anchor=(0, -0.1, 1.45))
    if feet: c.recolor(feet, cells=[(2, 8), (3, 8)], fn=lambda p, i: p.z < 0.26)
    if hands: c.recolor(hands, cells=[(2, 8), (3, 8)], fn=lambda p, i: abs(p.x) > 1.46)


# ================================================================================================ cacao pods that drum
def pod(c, at, axis, r, h, color, ridge, bind, anchor=None, n=9, wave=0.07, peak=0.42, tip=1.0, cut=0.0, width=0.034, bumps=False):
    """A ribbed cacao pod standing on `at`: round at the foot, drawn out to a point."""
    at, axis = Vector(at), Vector(axis).normalized()
    prof = lambda t: r * (math.sin(math.pi * min(0.999, max(0.0001, t)) ** (math.log(0.5) / math.log(peak))) ** 0.62) * (1 - 0.10 * tip * t)
    M, R = (n * 6, 18) if r > 0.4 else (n * 4, 10)
    verts, faces = [], []
    for i in range(R + 1):
        t = lerp(cut, 1.0, i / R); q = prof(t) if 0 < t < 1 else r * 0.02
        for k in range(M):
            a = k / M * math.tau; w = 1 + wave * math.cos(n * a) * math.sin(math.pi * t) ** 0.5
            verts.append((math.cos(a) * q * w, math.sin(a) * q * w, h * (t - cut)))
    for i in range(R):
        for k in range(M): faces.append((i * M + k, i * M + (k + 1) % M, (i + 1) * M + (k + 1) % M, (i + 1) * M + k))
    faces.append(tuple(reversed(range(M)))); faces.append(tuple(range(R * M, (R + 1) * M)))
    put(c.add(mesh_obj('pod', verts, faces), color, bind, anchor=anchor), at, axis)
    m = axis.to_track_quat('Z', 'Y').to_matrix()
    for k in range(n):
        a = k / n * math.tau; pts = []
        for j in range(6):
            t = lerp(max(cut, 0.03), 0.97, j / 5); q = prof(t) * (1 + wave * math.sin(math.pi * t) ** 0.5) + width * 0.1
            pts.append(at + m @ Vector((math.cos(a) * q, math.sin(a) * q, h * (t - cut))))
        c.add(sweep(pts, lambda t: width * (0.5 + 0.6 * math.sin(math.pi * t)), ring=5 if r > 0.4 else 4, samples=3 if r > 0.4 else 2, name='rib'), ridge, bind, anchor=anchor)


def log_drum(c, at, normal, r, depth, bind, anchor, laces=9):
    """A drum cut from a hollow log: bark, a pale skin, a ring of rope and lacing."""
    at, normal = Vector(at), Vector(normal).normalized(); s = normal.orthogonal().normalized(); q = normal.cross(s)
    a, b = at - normal * depth, at
    c.add(sweep([a, (a + b) / 2, b], [r * 0.90, r * 1.02, r * 0.96], ring=18 if r > 0.35 else 14, samples=2, name='drum'), 'wood', bind, anchor=anchor)
    put(c.add(orb(r * 0.94, 'drum_skin', seg=18, rings=6, scale=(1, 1, 0.12)), 'hide', bind, anchor=anchor), b, normal)
    put(c.add(orb(r * 0.40, 'drum_mark', seg=14, rings=6, scale=(1, 1, 0.12)), 'mark', bind, anchor=anchor), b + normal * r * 0.075, normal)
    put(c.add(torus(r * 0.97, r * 0.10, 'drum_rope', seg=20 if r > 0.35 else 14, ring=6 if r > 0.35 else 5), 'rope', bind, anchor=anchor), b - normal * r * 0.05, normal)
    put(c.add(torus(r * 0.92, r * 0.08, 'drum_rope', seg=20 if r > 0.35 else 14, ring=6 if r > 0.35 else 5), 'rope', bind, anchor=anchor), a + normal * r * 0.10, normal)
    for k in range(laces):
        u, v = k / laces * math.tau, (k + 0.5) / laces * math.tau; w = (k + 1) / laces * math.tau
        p = lambda ang, base, rr: base + (s * math.cos(ang) + q * math.sin(ang)) * rr
        low = p(v, a + normal * r * 0.12, r * 0.97)
        for e in (u, w): c.add(sweep([p(e, b - normal * r * 0.08, r * 1.0), low.lerp(p(e, b, r * 1.0), 0.5) + (low - a).normalized() * r * 0.07, low], r * 0.030, ring=4, samples=2, name='lace'), 'rope', bind, anchor=anchor)


def leaf_ruff(c, centre, rx, ry, n, L, w, bind, anchor, down=0.55, colorsw=('leaf', 'leaf2'), vein='vein', start=0.0, span=math.tau, veins=0):
    centre = Vector(centre)
    for k in range(n):
        a = start + (k / n if span > 6.2 else k / max(1, n - 1)) * span
        d = Vector((math.cos(a), math.sin(a), 0)); at = centre + Vector((d.x * rx, d.y * ry, 0.03 * (k % 2)))
        dd = (d - Z * (down + 0.18 * (k % 2))).normalized()
        big_leaf(c, at - d * 0.04, dd, (d * 0.5 + Z), L * (0.88 + 0.24 * (k % 2)), w, colorsw[k % len(colorsw)], vein, bind, anchor=anchor, veins=veins)


def pod_head(c, r=0.60, h=1.05, tilt=0.30, sprout=2, n=9, z=2.24):
    """A pod worn as a hood over a cream face."""
    c.recolor('cream', cells=[(2, 8), (3, 8)], fn=lambda p, i: p.z > 2.02 and p.y < 0.35 and abs(p.x) < 0.7)
    ball_at(c, (0, -0.14, 2.36), 0.50, 'cream', HEAD, (1.06, 0.94, 0.86), 'face', seg=20, rings=12)
    pod(c, (0, 0.06 , z), (0, tilt, 1), r, h, 'husk', 'ridge', HEAD, n=n, cut=0.16)
    rim = Vector((0, 0.06, z)); put(c.add(torus(r * 0.80, 0.055, 'rim', seg=24, ring=6), 'ridge', HEAD), rim + Z * 0.02, (0, tilt, 1))


def pod_face(c, iris, r=0.155, z=2.40, brow=None):
    new_eyes(c, (0.225, -0.585, z), r, 0.24, iris, big=0.78)
    ball_at(c, (0, -0.625, z - 0.13), 0.045, 'bean', HEAD, (1.3, 0.8, 0.8), 'nose', seg=9, rings=6)
    mouth(c, (0, -0.60, z - 0.24), 0.085, 'bean', HEAD)
    if brow:
        for s in (1, -1): c.add(sweep([(0.10 * s, -0.62, z + 0.17), (0.26 * s, -0.60, z + 0.24), (0.42 * s, -0.46, z + 0.24)], horn(0.055), flat=0.6, up=FRONT, ring=6, name='brow'), brow, HEAD)


def twig_arms(c, bark, leafy=True):
    """Wooden limbs: rings of bark on the arms and roots for feet."""
    for s, side in ((1, 'L'), (-1, 'R')):
        if leafy:
            for k in range(3):
                a = k * 2.1 + 0.5; at = Vector((1.22 * s, 0.17 + 0.17 * math.cos(a), 1.83 + 0.17 * math.sin(a)))
                big_leaf(c, at, (0.55 * s, math.cos(a) * 0.8, math.sin(a) * 0.8 + 0.1), (-s, math.cos(a), math.sin(a)), 0.34, 0.10, 'leaf' if k % 2 else 'leaf2', 'vein', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83), veins=0)
        put(c.add(torus(0.175, 0.05, 'cuff', seg=14, ring=6), bark, 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (1.42 * s, 0.17, 1.83), X)
        for k in range(3): c.add(sweep([((0.24 + 0.13 * k) * s, -0.04, 0.10), ((0.22 + 0.17 * k) * s, -0.24, 0.05), ((0.20 + 0.23 * k) * s, -0.40, 0.02)], [0.075, 0.055, 0.02], ring=7, samples=3, name='root'), bark, 'near:Foot.' + side)


def nibseed(c):
    colors(c, husk='#c8642e', ridge='#e28a45', cream='#f2dfb8', leaf='#6fae3c', leaf2='#8cc44e', vein='#c3e07e', bean='#5b2f1d', cheek='#f09a72', wood='#7c4a2a')
    chicken_ball(c, 'cream')
    eyes(c, *HEN_EYES, iris='#7a3f1c', big=0.74)
    c.recolor('cream', cells=[(0, 0)])
    for i in range(len(c.v)):
        p = c.v[i]
        if p.z > 1.10: c.v[i] = Vector((p.x * 0.86, p.y * 0.86 + 0.02, 1.10 + (p.z - 1.10) * 0.55))
    c.refresh()
    # the husk sits on the seed like a cap that is a size too large
    pod(c, (0, 0.10, 0.98), (0, 0.16, 1), 0.98, 1.42, 'husk', 'ridge', 'near:Head2,Head3,Head', anchor=(0, 0.1, 1.3), n=9, cut=0.30, width=0.05)
    put(c.add(torus(0.93, 0.07, 'rim', seg=28, ring=6), 'ridge', 'near:Head2,Head', anchor=(0, 0.1, 1.2)), (0, 0.10, 1.00), (0, 0.16, 1))
    ball_at(c, (0, -0.86, 0.60), 0.065, 'bean', BLOB, (1.3, 0.8, 0.8), 'nose')
    mouth(c, (0, -0.86, 0.42), 0.13, 'bean', BLOB)
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.46), (0.62 * s, -0.62, 0)); ball_at(c, p, 0.10, 'cheek', BLOB, (1.2, 0.8, 0.3), 'cheek', d=(0.62 * s, -0.62, 0))
        # leaf hands that pat the belly
        big_leaf(c, (0.78 * s, -0.22, 0.60), (0.55 * s, -0.75, -0.30), (0.5 * s, -0.2, 1), 0.62, 0.20, 'leaf', 'vein', 'near:Head,Body', anchor=(0.74 * s, -0.2, 0.55), veins=3)
        c.add(sweep([(0.34 * s, -0.10, 0.12), (0.38 * s, -0.42, 0.07), (0.42 * s, -0.66, 0.04)], [0.13, 0.11, 0.04], ring=8, samples=3, name='foot'), 'wood', 'near:Body')
        at = Vector((0.03 * s, 0.24, 2.10))
        big_leaf(c, at, (0.8 * s, -0.05, 0.62), (0, -0.6, 1), 0.72, 0.20, 'leaf' if s > 0 else 'leaf2', 'vein', 'near:Head3', anchor=(0, 0.2, 1.8), veins=4)
    c.add(sweep([(0, 0.22, 2.02), (0.02, 0.27, 2.20), (-0.02, 0.27, 2.34)], [0.05, 0.04, 0.03], ring=7, name='stalk'), 'wood', 'near:Head3', anchor=(0, 0.2, 1.8))


def podrum(c):
    colors(c, husk='#b4502a', ridge='#da7a3c', cream='#f2dfb8', leaf='#6fae3c', leaf2='#8cc44e', vein='#c3e07e', bean='#4e2818', wood='#8a5530', bark='#6d4326', hide='#f4e4c0', mark='#d8662f', rope='#e3c07c')
    frog_base(c, 'bark', feet='wood', hands='wood')
    pod_head(c); pod_face(c, '#7a3f1c'); twig_arms(c, 'wood')
    leaf_ruff(c, (0, 0.10, 2.04), 0.36, 0.34, 9, 0.40, 0.13, 'near:Torso,Neck', (0, 0.1, 1.9))
    log_drum(c, (0, -0.66, 1.24), (0, -1, 0.22), 0.38, 0.40, TORSO, (0, -0.2, 1.3))
    c.add(sweep([(0.34, -0.50, 1.40), (0.46, -0.20, 1.72), (0.36, 0.20, 1.98)], 0.035, ring=6, name='strap'), 'rope', TORSO, anchor=(0.3, -0.1, 1.6))
    c.add(sweep([(-0.34, -0.50, 1.40), (-0.46, -0.20, 1.72), (-0.36, 0.20, 1.98)], 0.035, ring=6, name='strap'), 'rope', TORSO, anchor=(-0.3, -0.1, 1.6))
    for s in (1, -1): big_leaf(c, (0.04 * s, 0.32, 3.16), (0.75 * s, 0.2, 0.62), (0, -0.7, 1), 0.52, 0.15, 'leaf' if s > 0 else 'leaf2', 'vein', HEAD, veins=3)


def cacaboom(c):
    colors(c, husk='#9c3f28', ridge='#e0843c', cream='#f0d8ac', leaf='#5f9e38', leaf2='#7fb845', vein='#c3e07e', bean='#46221a', wood='#7d4a2b', bark='#5b3722', hide='#f6e6c4', mark='#e8a23a', rope='#e8c883')
    frog_base(c, 'bark', feet='wood', hands='wood')
    pod_head(c, 0.66, 1.18, 0.34); pod_face(c, '#a8561c', brow='ridge'); twig_arms(c, 'wood')
    leaf_ruff(c, (0, 0.10, 2.06), 0.40, 0.38, 11, 0.50, 0.15, 'near:Torso,Neck', (0, 0.1, 1.9))
    leaf_ruff(c, (0, 0.06, 1.00), 0.42, 0.36, 10, 0.44, 0.14, HIPS, (0, 0.05, 0.95), down=1.3)
    # three pods grow straight from the shoulders and the back, as they do on the trunk of the tree
    for s, side in ((1, 'L'), (-1, 'R')):
        pod(c, (0.50 * s, 0.24, 1.96), (0.75 * s, 0.35, 0.85), 0.20, 0.56, 'husk', 'ridge', 'near:Torso,Neck', anchor=(0.36 * s, 0.2, 1.85), n=7, width=0.02)
        log_drum(c, (0.40 * s, -0.52, 1.14), (0.42 * s, -1, 0.42), 0.29, 0.40, TORSO, (0.2 * s, -0.2, 1.2), laces=8)
    c.add(sweep([(-0.52, -0.30, 1.30), (0, -0.62, 1.36), (0.52, -0.30, 1.30)], 0.045, ring=6, name='strap'), 'rope', TORSO, anchor=(0, -0.2, 1.3))
    for k, a in enumerate((-0.9, 0, 0.9)): big_leaf(c, (0, 0.42, 3.24), (math.sin(a), 0.35, math.cos(a)), (0, -0.7, 1), 0.60, 0.17, 'leaf' if k % 2 else 'leaf2', 'vein', HEAD, veins=3)


def timbrawl(c):
    colors(c, husk='#7c3526', ridge='#e8b23a', cream='#ecd0a0', leaf='#4f8f36', leaf2='#73ad42', vein='#bfe07a', bean='#3b1c16', wood='#8d5a34', bark='#54331f', hide='#f6e6c4', mark='#e8b23a', rope='#edd08c', moss='#7da844', ring='#e8c795')
    frog_base(c, 'bark', feet='wood', hands='wood')
    c.scale((1.14, 1.10, 1.02), (0, 0.15, 1.5), bones=['Torso', 'Abdomen'])
    pod_head(c, 0.68, 1.24, 0.36); pod_face(c, '#d08a1e', brow='ridge'); twig_arms(c, 'wood', leafy=False)
    leaf_ruff(c, (0, 0.12, 2.08), 0.46, 0.42, 12, 0.54, 0.17, 'near:Torso,Neck', (0, 0.1, 1.9))
    leaf_ruff(c, (0, 0.06, 1.00), 0.44, 0.38, 11, 0.50, 0.15, HIPS, (0, 0.05, 0.95), down=1.3)
    for s, side in ((1, 'L'), (-1, 'R')):
        # forearms like felled logs, with the rings of the wood at the end
        B = 'near:LowerArm.' + side; an = (1.30 * s, 0.17, 1.83)
        c.add(sweep([(0.98 * s, 0.17, 1.83), (1.20 * s, 0.17, 1.83), (1.46 * s, 0.17, 1.83), (1.66 * s, 0.17, 1.83)], [0.25, 0.30, 0.33, 0.35], ring=14, samples=2, name='log'), 'wood', B, anchor=an)
        for r, col in ((0.32, 'ring'), (0.22, 'wood'), (0.13, 'ring')): put(c.add(orb(r, 'cut', seg=16, rings=5, scale=(1, 1, 0.10)), col, B, anchor=an), ((1.655 + (0.33 - r) * 0.10) * s, 0.17, 1.83), X)
        for k in range(5):
            a = k * 1.3; ball_at(c, (1.18 * s + 0.09 * (k % 3) * s, 0.17 + 0.29 * math.cos(a), 1.83 + 0.29 * math.sin(a)), 0.12, 'moss', B, (1.3, 1, 0.55), 'moss', anchor=an, d=(0, math.cos(a), math.sin(a)))
        pod(c, (0.56 * s, 0.24, 1.98), (0.75 * s, 0.3, 0.9), 0.24, 0.66, 'husk', 'ridge', 'near:Torso,Neck', anchor=(0.36 * s, 0.2, 1.85), n=7, width=0.024)
        c.add(sweep([(0.36 * s, 0.20, 2.76), (0.70 * s, 0.24, 2.96), (0.80 * s, 0.10, 3.30), (1.02 * s, 0.06, 3.50)], [0.09, 0.075, 0.055, 0.015], ring=7, samples=4, name='branch'), 'wood', HEAD)
        c.add(sweep([(0.74 * s, 0.17, 3.04), (0.62 * s, 0.10, 3.32), (0.64 * s, 0.10, 3.48)], [0.055, 0.04, 0.012], ring=6, samples=3, name='twig'), 'wood', HEAD)
        for q, dd in (((1.02 * s, 0.06, 3.48), (0.8 * s, 0, 0.5)), ((0.64 * s, 0.10, 3.46), (-0.2 * s, 0, 1)), ((0.80 * s, 0.10, 3.28), (0.9 * s, -0.2, -0.1))): big_leaf(c, q, dd, (0, -1, 0.5), 0.32, 0.10, 'leaf2', 'vein', HEAD, veins=0)
    log_drum(c, (0, -0.72, 1.28), (0, -1, 0.25), 0.44, 0.46, TORSO, (0, -0.2, 1.3), laces=10)


def drumarch(c):
    colors(c, husk='#5f2a26', ridge='#f2b632', cream='#e8c792', leaf='#3f7f34', leaf2='#69a83e', vein='#d0ec86', bean='#331614', wood='#86532f', bark='#432719', hide='#f8ebcc', mark='#f2b632', rope='#f2cf74', moss='#7da844', ring='#ecca90', bloom='#f3d6c0', heart='#e2543a', gold='#f2b632')
    frog_base(c, 'bark', feet='wood', hands='wood')
    c.scale((1.18, 1.12, 1.04), (0, 0.15, 1.5), bones=['Torso', 'Abdomen'])
    pod_head(c, 0.70, 1.34, 0.40, n=10); pod_face(c, '#ffb52e', brow='ridge'); twig_arms(c, 'wood', leafy=False)
    leaf_ruff(c, (0, 0.12, 2.08), 0.50, 0.46, 13, 0.62, 0.19, 'near:Torso,Neck', (0, 0.1, 1.9), veins=3)
    leaf_ruff(c, (0, 0.06, 1.00), 0.46, 0.40, 12, 0.56, 0.16, HIPS, (0, 0.05, 0.95), down=1.4)
    log_drum(c, (0, -0.74, 1.30), (0, -1, 0.25), 0.47, 0.48, TORSO, (0, -0.2, 1.3), laces=11)
    # an arch of drums on the back: the whole forest's rhythm section
    frame = [(-1.02, 0.62, 1.30), (-1.18, 0.72, 2.10), (-0.92, 0.78, 2.90), (0, 0.82, 3.34), (0.92, 0.78, 2.90), (1.18, 0.72, 2.10), (1.02, 0.62, 1.30)]
    c.add(sweep(frame, [0.075, 0.09, 0.10, 0.11, 0.10, 0.09, 0.075], ring=9, samples=5, name='frame'), 'wood', BACKB, anchor=AN)
    for s in (1, -1): c.add(sweep([(0.20 * s, 0.40, 1.55), (0.62 * s, 0.60, 1.66), (1.10 * s, 0.70, 1.72)], 0.075, ring=8, name='brace'), 'wood', BACKB, anchor=AN)
    for k, (x, z, r) in enumerate(((-1.14, 1.72, 0.27), (-1.06, 2.44, 0.31), (-0.62, 3.06, 0.33), (0.62, 3.06, 0.33), (1.06, 2.44, 0.31), (1.14, 1.72, 0.27))):
        d = Vector((x * 0.25, -1, 0.05)); log_drum(c, (x, 0.60, z), d, r, 0.34, BACKB, AN, laces=8)
    for k in range(9):
        t = k / 8; a = math.pi * (1 - t); at = Vector((math.cos(a) * 1.16, 0.80, 2.10 + math.sin(a) * 1.26)); d = Vector((math.cos(a), 0.15, math.sin(a) + 0.15))
        big_leaf(c, at, d, (0, -1, 0.2), 0.46, 0.14, 'leaf' if k % 2 else 'leaf2', 'vein', BACKB, anchor=AN, veins=0)
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:LowerArm.' + side; an = (1.30 * s, 0.17, 1.83)
        c.add(sweep([(0.98 * s, 0.17, 1.83), (1.20 * s, 0.17, 1.83), (1.46 * s, 0.17, 1.83), (1.66 * s, 0.17, 1.83)], [0.26, 0.32, 0.35, 0.37], ring=14, samples=2, name='log'), 'wood', B, anchor=an)
        for x in (1.10, 1.52): put(c.add(torus(0.345, 0.045, 'band', seg=18, ring=6), 'gold', B, anchor=an), (x * s, 0.17, 1.83), X)
        for r, col in ((0.34, 'ring'), (0.24, 'wood'), (0.14, 'ring')): put(c.add(orb(r, 'cut', seg=16, rings=5, scale=(1, 1, 0.10)), col, B, anchor=an), ((1.655 + (0.35 - r) * 0.10) * s, 0.17, 1.83), X)
    for k in range(5):   # cacao blossoms round the hood
        a = -1.9 + 0.95 * k; at = Vector((math.sin(a) * 0.62, 0.06 - math.cos(a) * 0.56, 2.66 + 0.10 * math.cos(a) * -1)); flower(c, at, (math.sin(a), -math.cos(a), 0.35), 0.17, 'bloom', 'heart', HEAD, n=5)


# ================================================================================================ elephants of the temple
def trunk(c, pts, r0, r1, bind, skin='skin', crease='crease', rings=6, lip=None):
    prof = lambda t: lerp(r0, r1, t ** 0.75) * (1.0 if t < 0.97 else 1.06)
    c.add(sweep(pts, prof, ring=13, samples=6, name='trunk'), skin, bind)
    path = spline(pts, 12); n = len(path)
    for k in range(rings):
        i = int(n * (0.16 + 0.74 * k / max(1, rings - 1))); t, p = path[i]; d = (path[min(n - 1, i + 1)][1] - path[i - 1][1]).normalized()
        put(c.add(torus(prof(t) * 0.985, prof(t) * 0.075, 'crease', seg=14, ring=5), crease, bind), p, d)
    end, d = path[-1][1], (path[-1][1] - path[-3][1]).normalized()
    put(c.add(orb(r1 * 0.78, 'nostril', seg=10, rings=5, scale=(1, 1, 0.22)), 'mouth', bind), end + d * 0.004, d)
    if lip: put(c.add(torus(r1 * 0.98, r1 * 0.26, 'lip', seg=14, ring=6), lip, bind), end - d * r1 * 0.1, d)


def leaf_ears(c, L, w, at=(0.46, 0.04, 2.58), bind=HEAD, d=(1, 0.34, -0.20), color='leaf', vein='vein', second=None, veins=5):
    """Ears that are leaves: broad, veined, hanging outwards."""
    for s in (1, -1):
        big_leaf(c, (at[0] * s, at[1], at[2]), (d[0] * s, d[1], d[2]), (0.30 * s, -1, 0.10), L, w, color, vein, bind, veins=veins, droop=0.16, peak=0.42)
        if second: big_leaf(c, (at[0] * s, at[1] + 0.06, at[2] + 0.14), (d[0] * s * 0.8, d[1], d[2] + 0.75), (0.3 * s, -1, 0), L * 0.72, w * 0.62, second, vein, bind, veins=4, droop=0.12)


def tusks(c, r, long, curve=0.30, at=(0.20, -0.56, 2.14), bind=HEAD, out=0.10, color='ivory', band=None):
    for s in (1, -1):
        p = Vector((at[0] * s, at[1], at[2]))
        pts = [p + Vector((0, 0.10, 0.06)), p + Vector((out * 0.5 * s, -long * 0.40, -long * 0.16)), p + Vector((out * s, -long * 0.82, -long * 0.02)), p + Vector((out * 0.7 * s, -long * 1.02, long * curve))]
        c.add(sweep(pts, horn(r, 0.55), ring=9, samples=5, name='tusk'), color, bind)
        if band: put(c.add(torus(r * 0.95, r * 0.22, 'tusk_band', seg=14, ring=6), band, bind), pts[1].lerp(pts[0], 0.35), pts[1] - pts[0])


def arm_weights(s, side, body=0.50):
    """Weights for a sleeve round the whole arm: shoulder, elbow and wrist bend smoothly."""
    def at(p):
        x = p[0] * s; u = smooth(min(1, max(0, (x - body + 0.14) / 0.28))); f = smooth(min(1, max(0, (x - 0.98) / 0.28)))
        return {'Torso': 1 - u, 'UpperArm.' + side: u * (1 - f), 'LowerArm.' + side: u * f}
    return at


def elephant(c, big=1.0, nails='ivory', belly='pale'):
    """The upright body as an elephant: a high domed skull, round feet with nails for hands and feet."""
    frog_base(c, 'skin', belly)
    c.scale((1.10 * big, 1.10 * big, 1.0), (0, 0.10, 1.4), bones=['Torso', 'Abdomen', 'Hips'])
    ball_at(c, (0, 0.0, 2.46), 0.58, 'skin', HEAD, (1.04, 0.96, 0.98), 'skull', seg=22, rings=14)
    for s, side in ((1, 'L'), (-1, 'R')):
        ball_at(c, (0.20 * s, -0.14, 2.82), 0.30, 'skin', HEAD, (0.95, 1.0, 0.86), 'dome', seg=16, rings=10)
        ball_at(c, (0.27 * s, -0.34, 2.30), 0.28, 'skin', HEAD, (0.90, 0.95, 0.90), 'cheek', seg=16, rings=10)
        stub(c, s, side, 1.50, 1.36)
        B = 'near:LowerArm.' + side; an = (1.25 * s, 0.17, 1.83)
        c.add(sweep([(0.42 * s, 0.17, 1.80), (0.74 * s, 0.17, 1.83), (1.06 * s, 0.17, 1.83), (1.38 * s, 0.17, 1.83), (1.64 * s, 0.17, 1.83), (1.78 * s, 0.17, 1.83), (1.84 * s, 0.17, 1.83)], [0.24, 0.225, 0.22, 0.235, 0.27, 0.255, 0.16], ring=14, samples=4, name='foreleg'), 'skin', arm_weights(s, side))
        for k in range(4):
            a = -0.9 + 0.6 * k; ball_at(c, (1.74 * s, 0.17 - 0.245 * math.cos(a), 1.83 + 0.245 * math.sin(a)), 0.075, nails, B, (1, 1, 0.6), 'nail', anchor=an, d=(0.4 * s, -math.cos(a), math.sin(a)))
        for k in range(3): ball_at(c, ((0.22 + 0.14 * k) * s, -0.13 - 0.05 * (k == 1), 0.09), 0.075, nails, 'near:Foot.' + side, (1, 0.7, 0.9), 'nail')
        ball_at(c, (0.35 * s, 0.06, 0.16), 0.25, 'skin', 'near:Foot.' + side, (1, 1.05, 0.70), 'foot', seg=14)
    c.add(sweep([(0, 0.46, 1.00), (0, 0.72, 0.82), (0.05, 0.86, 0.52)], [0.085, 0.055, 0.04], ring=7, name='tail'), 'skin', HIPS)
    big_leaf(c, (0.05, 0.86, 0.56), (0.05, 0.25, -1), (0, 1, 0.2), 0.36, 0.11, 'leaf', 'vein', HIPS, anchor=(0, 0.46, 1.0), veins=0)


TRUNK = [(0, -0.40, 2.46), (0, -0.80, 2.24), (0, -0.98, 1.86), (0, -1.10, 1.50), (0.02, -1.36, 1.36), (0.05, -1.56, 1.52)]


def trumpip(c):
    colors(c, skin='#9aa0a4', pale='#d9d6ca', crease='#7f868b', leaf='#7fb24a', leaf2='#9cc95d', vein='#d3ec98', ivory='#f3ead2', mouth='#4b4f55', cheek='#eba79a', petal='#f4c24e', heart='#e8743a')
    chicken_ball(c, 'skin')
    eyes(c, *HEN_EYES, iris='#4a7a35', big=0.74)
    c.recolor('pale', cells=[(0, 0)], fn=lambda p, i: p.y < -0.25 and p.z < 0.40)
    # the trunk stands up like a trumpet
    trunk(c, [(0, -0.62, 0.66), (0, -0.98, 0.58), (0, -1.24, 0.72), (0, -1.28, 1.04), (0, -1.38, 1.26)], 0.21, 0.13, BLOB, rings=5, lip='skin')
    c.add(sweep([(0, -1.35, 1.22), (0, -1.40, 1.32), (0, -1.47, 1.42)], [0.12, 0.16, 0.24], ring=13, samples=3, name='bell'), 'skin', BLOB)
    ball_at(c, (0, -1.475, 1.425), 0.20, 'mouth', BLOB, (1, 1, 0.2), 'nostril', d=(0, -0.6, 0.85))
    mouth(c, (0, -0.84, 0.32), 0.14, 'mouth', BLOB)
    leaf_ears(c, 0.98, 0.44, at=(0.66, 0.05, 1.12), bind='near:Head,Head2', d=(1, 0.26, 0.10))
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.42), (0.66 * s, -0.60, 0)); ball_at(c, p, 0.10, 'cheek', BLOB, (1.2, 0.8, 0.3), 'cheek', d=(0.66 * s, -0.60, 0))
        for y in (-0.42, 0.40):
            c.add(sweep([(0.46 * s, y, 0.26), (0.50 * s, y * 1.04, 0.10), (0.50 * s, y * 1.04, 0.0)], [0.20, 0.21, 0.19], ring=12, samples=2, name='foot'), 'skin', 'near:Body')
            for k in (-1, 0, 1): ball_at(c, ((0.50 + 0.11 * k) * s, y * 1.04 - 0.19 + 0.03 * abs(k), 0.06), 0.055, 'ivory', 'near:Body', (1, 0.6, 1), 'nail', seg=8, rings=6)
    at = Vector((0, -0.02, 1.70))
    c.add(sweep([at, at + Vector((0.02, 0.02, 0.18)), at + Vector((0, 0, 0.30))], [0.04, 0.032, 0.028], ring=7, name='sprout'), 'leaf', 'near:Head3', anchor=at)
    for s in (1, -1): big_leaf(c, at + Z * 0.28, (0.9 * s, -0.1, 0.42), (0, -0.4, 1), 0.44, 0.13, 'leaf2', 'vein', 'near:Head3', anchor=at, veins=3)
    c.add(sweep([(0, 0.78, 0.60), (0, 1.02, 0.52), (0.05, 1.12, 0.32)], [0.07, 0.05, 0.035], ring=7, name='tail'), 'skin', 'near:Body')
    big_leaf(c, (0.05, 1.12, 0.36), (0.05, 0.3, -0.7), (0, 1, 0.3), 0.26, 0.09, 'leaf', 'vein', 'near:Body', anchor=(0, 0.78, 0.6), veins=0)


def fern(c, at, d, L, bind, anchor=None, n=6, color='leaf', stem='leaf2'):
    """A fern frond: a bent stem with pairs of leaflets."""
    at, d = Vector(at), Vector(d).normalized(); side = d.cross(Z).normalized() if abs(d.z) < 0.98 else X; up = side.cross(d).normalized()
    curve = lambda t: at + d * L * t - Z * L * 0.45 * t * t + up * L * 0.10 * math.sin(math.pi * t)
    c.add(sweep([curve(t) for t in (0, 0.33, 0.66, 1)], [L * 0.030, L * 0.024, L * 0.018, L * 0.006], ring=5, samples=3, name='stem'), stem, bind, anchor=anchor or at)
    for k in range(n):
        t = 0.16 + 0.78 * k / (n - 1); w = L * 0.34 * (math.sin(math.pi * (0.15 + 0.80 * (1 - t)))) + L * 0.04; p = curve(t); q = (curve(min(1, t + 0.05)) - p).normalized()
        for e in (1, -1): c.add(sweep([p, p + (side * e * 0.85 + q * 0.45) * w * 0.55 + up * w * 0.05, p + (side * e * 0.85 + q * 0.55) * w - Z * w * 0.10], leaf(L * 0.055, 0.4), flat=0.25, up=up, ring=5, samples=2, name='leaflet'), color, bind, anchor=anchor or at)


def elefern(c):
    colors(c, skin='#84908e', pale='#c9cabb', crease='#6b7775', leaf='#5f9c3f', leaf2='#86bb4f', vein='#cfe994', ivory='#f3ead2', mouth='#3f464a', moss='#7fae48')
    elephant(c)
    new_eyes(c, (0.36, -0.46, 2.50), 0.145, 0.42, '#6f9a35')
    trunk(c, TRUNK, 0.23, 0.10, HEAD)
    tusks(c, 0.075, 0.42)
    leaf_ears(c, 1.02, 0.44)
    for k in range(7):   # a mane of ferns from the brow to the back
        t = k / 6; at = Vector((0, lerp(-0.30, 0.46, t), 3.00 - 0.62 * t * t)); e = 1 if k % 2 else -1
        fern(c, at, (0.75 * e, 0.35 + 0.4 * t, 0.95 - 0.4 * t), 0.62, HEAD)
    for k in range(5):
        a = -1.0 + 0.5 * k; at, n = c.surface((0, 0.2, 1.84), (math.sin(a), math.cos(a), 0.4)); fern(c, at, (math.sin(a), math.cos(a), 0.5), 0.60, BACKB, anchor=at)
    for s in (1, -1): ball_at(c, (0.36 * s, 0.10, 2.02), 0.20, 'moss', 'near:Torso,Neck', (1.2, 1.1, 0.5), 'moss')


def moss_cap(c, pts, bind, anchor, color='moss'):
    c.add(blob([(Vector(p), r) for p, r in pts], resolution=0.07, name='moss', decimate=0.7), color, bind, anchor=anchor)


def mossodon(c):
    colors(c, skin='#6f7d74', pale='#b8bfa6', crease='#58665e', leaf='#4f8c3a', leaf2='#78ae46', vein='#c6e488', ivory='#efe2c0', mouth='#363d3a', moss='#6f9f3e', stone='#a3a392', stone2='#86877a')
    elephant(c, 1.08)
    new_eyes(c, (0.37, -0.47, 2.50), 0.14, 0.42, '#d09a2a', lid='skin')
    trunk(c, TRUNK, 0.26, 0.115, HEAD, rings=7)
    tusks(c, 0.105, 0.72, curve=0.42, out=0.22)
    leaf_ears(c, 1.10, 0.48, second='leaf2')
    # stones of the ruin lie on it as armour
    put(c.add(slab(0.40, 0.30, 0.13, n=6), 'stone', HEAD), (0, -0.46, 2.80), (0, -0.62, 0.85))
    put(c.add(slab(0.24, 0.18, 0.09, n=6, seed=2), 'stone2', HEAD), (0, -0.54, 2.90), (0, -0.62, 0.85))
    for s, side in ((1, 'L'), (-1, 'R')):
        for k, (w, h, z) in enumerate(((0.40, 0.18, 2.00), (0.30, 0.14, 2.17))): put(c.add(slab(w, w * 0.85, h, n=6, seed=k + s), 'stone' if k == 0 else 'stone2', 'near:UpperArm.%s,Torso' % side, anchor=(0.5 * s, 0.15, 1.95)), (0.62 * s, 0.14, z), (0.40 * s, 0, 1))
        put(c.add(slab(0.29, 0.29, 0.26, n=8, seed=s), 'stone', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (1.16 * s, 0.17, 1.83), (s, 0, 0))
        for k in range(3): fern(c, (0.62 * s, 0.10, 2.28), (math.cos(k * 1.3 - 1.3) * s, 0.4 * k - 0.2, 0.9), 0.42, 'near:UpperArm.%s,Torso' % side, anchor=(0.5 * s, 0.15, 1.95), n=5)
    for k in range(4):   # plates along the spine
        z = 1.94 - 0.28 * k; at, n = c.surface((0, 0.2, z), (0, 1, 0.3)); put(c.add(slab(0.34 - 0.03 * k, 0.22, 0.15, n=6, seed=k), 'stone' if k % 2 else 'stone2', BACKB, anchor=at), at - n * 0.03, n + Z * 0.3)
    moss_cap(c, [((0, 0.10, 2.98), 0.26), ((0.22, 0.12, 2.92), 0.22), ((-0.22, 0.12, 2.92), 0.22), ((0, 0.36, 2.80), 0.26), ((0.30, 0.34, 2.68), 0.18), ((-0.30, 0.34, 2.68), 0.18)], HEAD, None)
    moss_cap(c, [((0.36, 0.30, 1.96), 0.22), ((0, 0.44, 1.96), 0.26), ((-0.36, 0.30, 1.96), 0.22), ((0.22, 0.52, 1.70), 0.17), ((-0.18, 0.54, 1.66), 0.16)], BACKB, AN)


def block(w, d, h, name='block', cut=0.0):
    """A squared stone standing on z = 0, a little narrower at the top."""
    k = 1 - cut; v = [(-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0), (-w * k, -d * k, h), (w * k, -d * k, h), (w * k, d * k, h), (-w * k, d * k, h)]
    ob = mesh_obj(name, v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], smooth_shade=False)
    mod(ob, 'BEVEL', width=min(w, d, h) * 0.10, segments=1)
    return ob


def shrine(c, at, up, size, bind, anchor, roof=2, gold='gold', glow='gem'):
    """A small stone house on the back: steps, four pillars, a stepped roof and a light inside."""
    at, up = Vector(at), Vector(up).normalized(); q = up.to_track_quat('Z', 'Y').to_matrix()
    def stone(p, w, d, h, color, cut=0.0): put(c.add(block(w * size, d * size, h * size, cut=cut), color, bind, anchor=anchor), at + q @ (Vector(p) * size), up)
    stone((0, 0, 0), 0.62, 0.52, 0.12, 'stone2'); stone((0, 0, 0.12), 0.54, 0.45, 0.10, 'stone')
    for x in (-0.40, 0.40):
        for y in (-0.31, 0.31): stone((x, y, 0.22), 0.085, 0.085, 0.42, 'stone'); stone((x, y, 0.60), 0.11, 0.11, 0.06, gold)
    stone((0, 0, 0.22), 0.22, 0.18, 0.12, 'stone2')
    put(c.add(gem(0.15 * size, 'light', detail=1, scale=(1, 1, 1.25)), glow, bind, anchor=anchor), at + q @ (Vector((0, 0, 0.47)) * size), up)
    z = 0.66
    for k in range(roof + 1):
        w = 0.58 - 0.15 * k; stone((0, 0, z), w, w * 0.84, 0.12, 'stone' if k % 2 == 0 else 'stone2', 0.10); z += 0.12
    return at + q @ (Vector((0, 0, z)) * size), q


def templephant(c):
    colors(c, skin='#66706e', pale='#a9aca0', crease='#525b5a', leaf='#417f3a', leaf2='#6ea648', vein='#c6e488', ivory='#f1e4c2', mouth='#2f3535', moss='#6f9f3e', stone='#b3ab93', stone2='#918b78', gold='#d9a441', gem='#4fd6b0', cloth='#8f2f2a')
    elephant(c, 1.12)
    new_eyes(c, (0.37, -0.47, 2.50), 0.135, 0.42, '#48c79a', lid='skin')
    trunk(c, TRUNK, 0.27, 0.12, HEAD, rings=7)
    for k, (i, w) in enumerate(((1.0, 0.265), (2.0, 0.225))):
        a, b = Vector(TRUNK[int(i)]), Vector(TRUNK[int(i) + 1]); put(c.add(torus(w * (0.97 - 0.05 * k), 0.035, 'trunk_band', seg=18, ring=6), 'gold', HEAD), a, (b - Vector(TRUNK[int(i) - 1])))
    tusks(c, 0.11, 0.80, curve=0.46, out=0.24, band='gold')
    leaf_ears(c, 1.18, 0.52, second='leaf2')
    # a brow plate with three stones and a hanging point
    put(c.add(shell(0.40, 0.30, 0.10, 'brow', scale=(1.0, 0.72, 0.60)), 'gold', HEAD), (0, -0.34, 2.86), (0, -0.60, 0.85))
    for x, z, r in ((0, 2.83, 0.10), (0.20, 2.93, 0.055), (-0.20, 2.93, 0.055)): put(c.add(gem(r, 'brow_gem', scale=(1, 0.6, 1.2)), 'gem', HEAD), (x, -0.60 + abs(x) * 0.4, z), Z)
    for s, side in ((1, 'L'), (-1, 'R')):
        put(c.add(shell(0.42, 0.05, 0.12, 'pauldron', scale=(1.1, 1.0, 0.72)), 'stone', 'near:UpperArm.%s,Torso' % side, anchor=(0.5 * s, 0.15, 1.95)), (0.64 * s, 0.14, 1.93), (0.5 * s, 0, 1))
        put(c.add(torus(0.42, 0.05, 'pauldron_edge', seg=20, ring=6, scale=(1.1, 1.0, 1)), 'gold', 'near:UpperArm.%s,Torso' % side, anchor=(0.5 * s, 0.15, 1.95)), (0.65 * s, 0.14, 1.96), (0.5 * s, 0, 1))
        for x in (1.02, 1.42): put(c.add(torus(0.235, 0.05, 'bracelet', seg=18, ring=7), 'gold', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (x * s, 0.17, 1.83), X)
        put(c.add(torus(0.20, 0.045, 'anklet', seg=16, ring=6), 'gold', 'near:LowerLeg.%s,Foot.%s' % (side, side)), (0.35 * s, 0.04, 0.36), Z)
    # a saddle cloth over the chest and the shrine on its back
    at, n = c.surface((0, 0, 1.56), FRONT)
    put(c.add(torus(0.30, 0.05, 'collar', seg=20, ring=6, scale=(1.25, 0.9, 1)), 'gold', 'near:Torso,Neck', anchor=(0, 0.1, 1.9)), (0, -0.10, 1.98), (0, -0.30, 1))
    put(c.add(gem(0.12, 'collar_gem', scale=(1, 0.6, 1.3)), 'gem', TORSO, anchor=at), (0, at.y - 0.10, 1.74), Z)
    top, q = shrine(c, (0, 0.58, 1.72), (0, 0.42, 1), 1.12, BACKB, AN)
    put(c.add(crystal(0.22, 0.07, facets=6, tip=0.7), 'gold', BACKB, anchor=AN), top, (0, 0.42, 1))
    for k in range(5):
        a = -1.1 + 0.55 * k; at, n = c.surface((0, 0.2, 1.36), (math.sin(a), math.cos(a), 0)); fern(c, at, (math.sin(a), math.cos(a), 0.1), 0.50, BACKB, anchor=at, n=5)


def monumoth(c):
    colors(c, skin='#586260', pale='#9da197', crease='#454e4c', leaf='#35713a', leaf2='#63a047', vein='#c8ea86', ivory='#f6ead0', mouth='#252b2b', moss='#6b9c3c', stone='#bdb49a', stone2='#97907b', gold='#e8b040', gem='#5ff0c4', bark='#6d4a2c')
    elephant(c, 1.18)
    new_eyes(c, (0.38, -0.48, 2.50), 0.13, 0.42, '#5aecc0', lid='skin')
    trunk(c, TRUNK, 0.29, 0.13, HEAD, rings=6)
    for k, (i, w) in enumerate(((1, 0.285), (2, 0.25), (3, 0.215))):
        put(c.add(torus(w * 0.95, 0.04, 'trunk_band', seg=18, ring=6), 'gold', HEAD), TRUNK[i], Vector(TRUNK[i + 1]) - Vector(TRUNK[i - 1]))
    tusks(c, 0.125, 0.98, curve=0.55, out=0.34, band='gold')
    tusks(c, 0.085, 0.60, curve=0.30, at=(0.34, -0.40, 2.08), out=0.34)
    leaf_ears(c, 1.30, 0.56, second='leaf2', veins=6)
    # a stone mask on the brow with a stepped crown
    put(c.add(block(0.36, 0.13, 0.20, 'mask', 0.16), 'stone', HEAD), (0, -0.40, 2.74), (0, -0.45, 1))
    put(c.add(block(0.26, 0.12, 0.17, 'mask', 0.16), 'stone2', HEAD), (0, -0.48, 2.92), (0, -0.45, 1))
    put(c.add(block(0.16, 0.10, 0.17, 'mask', 0.3), 'gold', HEAD), (0, -0.55, 3.07), (0, -0.45, 1))
    put(c.add(gem(0.11, 'mask_gem', scale=(1, 0.6, 1.2)), 'gem', HEAD), (0, -0.62, 2.86), Z)
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:UpperArm.%s,Torso' % side; an = (0.5 * s, 0.15, 1.95)
        for k, (w, h, z) in enumerate(((0.42, 0.17, 0.0), (0.32, 0.15, 0.16), (0.21, 0.14, 0.30))): put(c.add(block(w, w * 0.85, h, 'step', 0.08), ('stone', 'stone2', 'stone')[k], B, anchor=an), Vector((0.66 * s, 0.14, 1.96)) + Vector((0.42 * s, 0, 0.91)) * z, (0.46 * s, 0, 1))
        put(c.add(gem(0.10, 'shoulder_gem', scale=(1, 1, 1.4)), 'gem', B, anchor=an), Vector((0.66 * s, 0.14, 1.96)) + Vector((0.42 * s, 0, 0.91)) * 0.52, Z)
        put(c.add(block(0.27, 0.27, 0.34, 'cuff', 0.06), 'stone', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (1.06 * s, 0.17, 1.83), (s, 0, 0))
        put(c.add(torus(0.29, 0.05, 'cuff_band', seg=18, ring=6), 'gold', 'near:LowerArm.' + side, anchor=(1.25 * s, 0.17, 1.83)), (1.42 * s, 0.17, 1.83), X)
        put(c.add(torus(0.21, 0.055, 'anklet', seg=16, ring=6), 'gold', 'near:LowerLeg.%s,Foot.%s' % (side, side)), (0.35 * s, 0.04, 0.36), Z)
    # the pyramid it carries: five steps, a stair, the shrine on top and a tree that has split it
    up = Vector((0, 0.40, 1)).normalized(); q = up.to_track_quat('Z', 'Y').to_matrix(); base = Vector((0, 0.72, 1.36))
    z = 0
    for k in range(4):
        w = 0.98 - 0.17 * k; put(c.add(block(w, w * 0.62, 0.17, 'pyramid', 0.05), 'stone' if k % 2 == 0 else 'stone2', BACKB, anchor=AN), base + up * z, up); z += 0.165
    for k in range(4): put(c.add(block(0.15, 0.08, 0.14, 'stair'), 'gold', BACKB, anchor=AN), base + up * (0.165 * k) + q @ Vector((0, -0.62 + 0.105 * k, 0)) * -1, up)
    top, _ = shrine(c, base + up * z, up, 0.86, BACKB, AN, roof=2)
    put(c.add(crystal(0.30, 0.09, facets=6, tip=0.7), 'gold', BACKB, anchor=AN), top, up)
    for s in (1, -1):
        r = base + q @ Vector((0.62 * s, 0.05, 0.30)); t = r + Vector((0.18 * s, 0.10, 0.62))
        c.add(sweep([r - Z * 0.2, r + Vector((0.12 * s, 0, 0.26)), t], [0.09, 0.065, 0.045], ring=7, name='tree'), 'bark', BACKB, anchor=AN)
        moss_cap(c, [(t, 0.24), (t + Vector((0.20, 0.04, 0.02)), 0.18), (t + Vector((-0.18, 0.02, 0.05)), 0.18), (t + Vector((0.02, 0.04, 0.18)), 0.18)], BACKB, AN, 'leaf2')
        c.add(sweep([r, r + Vector((0.14 * s, -0.18, -0.24)), r + Vector((0.10 * s, -0.12, -0.62))], [0.06, 0.05, 0.02], ring=6, name='root'), 'bark', BACKB, anchor=AN)


# ================================================================================================ gliding cats
CAT = dict(z=2.50)


def web_weights(s, side):
    """The skin between arm and flank: its top edge goes with the arm, its inner edge with the body."""
    def at(p):
        x, z = p[0] * s, p[2]
        # how far from the flank (0) towards the arm (1), measured as an angle at the armpit
        dx, dz = max(0.0, x - 0.40), max(0.0, 1.78 - z); v = 1 - min(1, math.atan2(dz, dx + 1e-4) / (math.pi / 2 * 0.94)); v = smooth(v)
        f = smooth(min(1, max(0, (x - 0.98) / 0.28))); low = min(1, max(0, (1.45 - z) / 0.6))
        return {'UpperArm.' + side: v * (1 - f), 'LowerArm.' + side: v * f, 'Torso': (1 - v) * (1 - low), 'Hips': (1 - v) * low}
    return at


def web(c, s, side, color, edge, hang=0.0, wide=1.0, spots=None, frill=0):
    """The skin a glider stretches between arm and flank: a thin sheet with a darker, rounded hem."""
    U, V = 10, 7
    arm = lambda u: Vector((lerp(0.52, 1.66, u) * s, 0.20, 1.76))
    side_ = lambda u: Vector((lerp(0.40, 0.50, u) * s, 0.24, lerp(1.62, 0.62 - hang, u)))
    def at(u, v):
        p = arm(u).lerp(side_(u), v)
        pull = math.sin(math.pi * v) * u ** 2 * 0.30 * (2 - wide)      # the hem hangs in a curve towards the armpit
        c0 = Vector((0.46 * s, 0.22, 1.66)); p = p.lerp(c0, pull)
        p.y += math.sin(math.pi * v) * math.sin(math.pi * u) * 0.10 + 0.03 * math.sin(v * 9 + u * 3) * u
        return p
    B = web_weights(s, side)
    verts, faces = [], []
    T = 0.022
    for layer in (0, 1):
        for i in range(U + 1):
            for j in range(V + 1): verts.append(at(i / U, j / V) + Y * (T if layer else -T))
    n = (U + 1) * (V + 1); ix = lambda l, i, j: l * n + i * (V + 1) + j
    for i in range(U):
        for j in range(V):
            a, b, d, e = (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)
            f = [ix(0, *q) for q in (a, b, d, e)]; g = [ix(1, *q) for q in (e, d, b, a)]
            faces.append(tuple(f) if s > 0 else tuple(reversed(f))); faces.append(tuple(g) if s > 0 else tuple(reversed(g)))
    for j in range(V): faces.append((ix(0, U, j), ix(1, U, j), ix(1, U, j + 1), ix(0, U, j + 1)))
    ob = mesh_obj('membrane', verts, faces); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    c.add(ob, color, B)
    c.add(sweep([at(1, j / 6) for j in range(7)], [0.045, 0.05, 0.052, 0.054, 0.052, 0.05, 0.045], ring=7, samples=3, name='hem'), edge, B)
    if spots:
        for u, v, r in ((0.42, 0.42, 0.085), (0.66, 0.30, 0.075), (0.70, 0.62, 0.080), (0.88, 0.46, 0.065), (0.86, 0.16, 0.055)):
            for e in (1, -1): put(c.add(orb(r, 'spot', seg=10, rings=5, scale=(1, 1, 0.16)), spots, B), at(u, v) + Y * e * (T + 0.004), Y * e)
    for k in range(frill):
        v = (k + 0.5) / frill; p = at(1, v); d = (p - Vector((0.46 * s, 0.22, 1.66))).normalized()
        c.add(sweep([p - d * 0.04, p + d * 0.12, p + d * 0.25], leaf(0.075, 0.4), flat=0.25, up=Y, ring=6, samples=2, name='frill'), edge, B)


def cat_ear(c, at, tip, w, outer, inner, bind=HEAD, tuft=None, round_=0.0):
    at, tip = Vector(at), Vector(tip); mid = at.lerp(tip, 0.45); out = Vector((1 if at.x > 0 else -1, 0, 0)) * w * 0.10
    prof = lambda t: w * (1 - t ** (1.35 + round_)) ** (0.80 - 0.25 * round_) if t < 1 else 0.0
    c.add(sweep([at, mid + out, tip], prof, flat=0.36, up=FRONT, ring=12, samples=6, name='ear'), outer, bind, anchor=at)
    f = Vector((0, -1, 0)) * w * 0.26
    c.add(sweep([at + f + (tip - at) * 0.08, mid + out + f * 0.92, at.lerp(tip, 0.84) + f * 0.55], lambda t: prof(t) * 0.66, flat=0.22, up=FRONT, ring=10, samples=5, name='ear_in'), inner, bind, anchor=at)
    if tuft: c.add(sweep([at.lerp(tip, 0.86), tip + (tip - at) * 0.18, tip + (tip - at) * 0.42 + out], horn(w * 0.16), ring=6, name='ear_tuft'), tuft, bind, anchor=at)


def stripe(c, a, b, r, color, bind, bend=0.0, anchor=None):
    """A flat brush stroke laid on the coat between two directions seen from a centre."""
    pts = []
    for k in range(5):
        t = k / 4; pts.append(Vector(a).lerp(Vector(b), t) + Vector((0, 0, bend * math.sin(math.pi * t))))
    c.add(sweep(pts, lambda t: r * math.sin(math.pi * (0.08 + 0.88 * t)) ** 0.7, flat=0.45, ring=6, samples=2, name='stripe'), color, bind, anchor=anchor)


def on(ce, rad, a, e, k=1.0):
    """A point on an ellipsoid: a = turn to the side (0 = front), e = height."""
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    return Vector(ce) + Vector((d.x * rad[0], d.y * rad[1], d.z * rad[2])) * k


def cat_body(c, iris, ear=(0.42, 0.62), big=1.0, hands=True, brow=0.0, eye=0.165):
    """The upright body as a cat: round skull, short muzzle, cream chin and chest, dark socks."""
    frog_base(c, 'fur', 'cream', wide=0.74)
    c.recolor('dark', cells=[(2, 8), (3, 8)], fn=lambda p, i: abs(p.x) > 1.52 or p.z < 0.22)
    if big != 1.0: c.scale((big, big, 1.0), (0, 0.12, 1.6), bones=['Torso'])
    ce, rad = Vector((0, -0.02, 2.46)), (0.62, 0.54, 0.54)
    ball_at(c, ce, 1.0, 'fur', HEAD, rad, 'skull', seg=24, rings=15)
    ball_at(c, (0, -0.10, 2.10), 0.36, 'cream', HEAD, (1.05, 0.95, 0.70), 'chin', seg=16, rings=10)
    for s in (1, -1):
        ball_at(c, (0.135 * s, -0.55, 2.27), 0.165, 'cream', HEAD, (1.05, 0.85, 0.85), 'muzzle', seg=14, rings=9)
        ball_at(c, (0.29 * s, -0.40, 2.48), 0.225, 'cream', HEAD, (1.0, 0.72, 1.12), 'mask', seg=14, rings=9)
        cat_ear(c, (0.36 * s, 0.02, 2.80), (ear[0] * 1.55 * s, 0.10, 2.80 + ear[1]), 0.27, 'fur2' if 'fur2' in c.colors else 'fur', 'inner', tuft=None)
        for k in range(3): c.add(sweep([(0.50 * s, -0.20, 2.30 - 0.09 * k), (0.68 * s, -0.16, 2.24 - 0.11 * k), (0.84 * s, -0.04, 2.20 - 0.15 * k)], horn(0.10), flat=0.5, up=FRONT, ring=7, name='cheek'), 'cream' if k != 1 else 'fur', HEAD)
        c.add(sweep([(0.05 * s, -0.690, 2.235), (0.10 * s, -0.690, 2.18), (0.18 * s, -0.655, 2.20)], [0.012, 0.018, 0.008], ring=5, samples=3, name='mouth'), 'dark', HEAD)
    ball_at(c, (0, -0.695, 2.345), 0.062, 'nose', HEAD, (1.35, 0.8, 0.9), 'nose', seg=10, rings=7)
    new_eyes(c, (0.275, -0.575, 2.53), eye, 0.30, iris, slit=True, big=0.78, lid='fur' if brow else None)
    return ce, rad


def cat_tail(c, pts, r, color, tip, bind, rings=None, flat=0.5, end=0.30):
    """A long rudder of a tail, flat like the tail of a gliding squirrel, with a broad end."""
    root = Vector(pts[0]); prof = lambda t: r * (0.55 + 0.75 * smooth(t)) * (1 if t < 0.86 else math.sqrt(max(0.0, 1 - ((t - 0.86) / 0.14) ** 2)))
    c.add(sweep(pts, prof, flat=flat, up=Z, ring=12, samples=6, name='tail'), color, bind, anchor=root)
    path = [p for t, p in spline(pts, 12)]; n = len(path); k0 = int(n * (1 - end)); keep = path[k0:]
    c.add(sweep(keep, lambda u: prof((k0 + (n - k0 - 1) * u) / (n - 1)) * 1.06 + (0.008 if u < 0.97 else 0), flat=flat, up=Z, ring=12, samples=2, name='tail_tip'), tip, bind, anchor=root)
    for k in range(rings or 0):
        i = int(n * (0.22 + 0.42 * k / max(1, rings - 1))); keep = path[i:i + 4]
        c.add(sweep(keep, lambda u, i=i: prof((i + 3 * u) / (n - 1)) * 1.05, flat=flat, up=Z, ring=12, samples=2, name='tail_ring'), tip, bind, anchor=root)


TAIL = [(0, 0.38, 0.94), (0.16, 0.78, 0.66), (0.52, 1.08, 0.58), (0.94, 1.16, 0.80), (1.20, 1.08, 1.24), (1.16, 0.98, 1.72)]


def skirt(c, s, color, edge):
    """The little one's gliding skin: a frilled half round along each side of the body."""
    U, V = 14, 4; verts, faces = [], []; T = 0.025
    def at(u, v):
        a = lerp(-1.15, 1.20, u); w = 0.62 * math.sin(math.pi * (0.10 + 0.80 * u)) ** 0.6
        root = Vector((0.80 * s * math.cos(a * 0.55), 0.06 + 0.72 * math.sin(a), 0.80)); d = Vector((s * math.cos(a), math.sin(a) * 0.9, 0))
        return root + d * w * v - Z * (0.30 * v * v + 0.05 * math.sin(u * 22) * v)
    for l in (0, 1):
        for i in range(U + 1):
            for j in range(V + 1): verts.append(at(i / U, j / V) + Z * (T if l else -T))
    n = (U + 1) * (V + 1); ix = lambda l, i, j: l * n + i * (V + 1) + j
    for i in range(U):
        for j in range(V):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; faces.append(tuple(ix(0, *e) for e in q)); faces.append(tuple(ix(1, *e) for e in reversed(q)))
        faces.append((ix(0, i, V), ix(0, i + 1, V), ix(1, i + 1, V), ix(1, i, V)))
    ob = mesh_obj('membrane', verts, faces); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    c.add(ob, color, 'near:Head,Body', anchor=(0.76 * s, 0.05, 0.75))
    c.add(sweep([at(k / 12, 1) for k in range(13)], [0.02] + [0.042] * 11 + [0.02], ring=6, samples=2, name='hem'), edge, 'near:Head,Body', anchor=(0.76 * s, 0.05, 0.75))


def glidgit(c):
    colors(c, fur='#7fae5a', fur2='#6d9c4c', cream='#f3e8cc', dark='#46673a', inner='#e88a3c', nose='#8a4a3a', cheek='#f0a878', web='#e88a3c')
    from desert import CAT_EYES
    eyes(c, (8, 0), (6, 0), *CAT_EYES[1:], iris='#c0641c', big=0.84)
    c.recolor('fur', cells=[(0, 0)]); c.recolor('cream', cells=[(2, 0)]); c.recolor('fur', cells=[(4, 0)])
    c.recolor('dark', cells=[(2, 0)], fn=lambda p, i: p.z > 0.95 or abs(p.x) > 0.72 or p.y > 0.0)
    c.recolor('nose', cells=[(2, 0)], fn=lambda p, i: p.y < -0.87 and abs(p.x) < 0.12 and p.z > 0.56)
    for s in (1, -1):
        cat_ear(c, (0.50 * s, -0.04, 1.40), (1.02 * s, 0.02, 2.34), 0.40, 'fur2', 'inner', 'rigid:Head3', tuft='dark')
        skirt(c, s, 'web', 'dark')
        for k in range(2): c.add(sweep([(0.62 * s, -0.56, 0.44 - 0.12 * k), (0.92 * s, -0.56, 0.40 - 0.16 * k), (1.12 * s, -0.48, 0.38 - 0.20 * k)], horn(0.075), flat=0.5, up=FRONT, ring=6, name='cheek'), 'cream', BLOB)
        ball_at(c, (0.34 * s, -0.66, 0.07), 0.17, 'cream', 'near:Body', (1, 1.2, 0.55), 'paw', seg=12, rings=7)
    cat_tail(c, [(0, 0.66, 0.34), (0.24, 1.02, 0.22), (0.72, 1.16, 0.36), (1.02, 1.04, 0.80), (0.98, 0.94, 1.24)], 0.20, 'fur', 'dark', 'near:Body', rings=2)


def cat_marks(c, ce, rad, color, r=0.045, n=3):
    """Stripes on the brow, the cheeks, the arms and down the back."""
    for s in (1, -1):
        for k in range(n): c.add(sweep([on(ce, rad, (0.10 + 0.20 * k) * s, 0.72 + 0.06 * k, 1.01), on(ce, rad, (0.14 + 0.30 * k) * s, 1.0, 1.015), on(ce, rad, (0.20 + 0.50 * k) * s, 1.25, 1.01)], lambda t: r * math.sin(math.pi * (0.1 + 0.85 * t)), flat=0.5, up=Z, ring=6, samples=3, name='stripe'), color, HEAD)
        for k in range(2): c.add(sweep([on(ce, rad, (0.95 + 0.05 * k) * s, 0.20 - 0.24 * k, 1.01), on(ce, rad, 1.35 * s, 0.26 - 0.26 * k, 1.02), on(ce, rad, 1.8 * s, 0.30 - 0.20 * k, 1.01)], lambda t: r * math.sin(math.pi * (0.1 + 0.85 * t)), flat=0.5, up=(s, 0, 0), ring=6, samples=3, name='stripe'), color, HEAD)
        side = 'L' if s > 0 else 'R'
        for k in range(4):
            x = 0.72 + 0.20 * k; put(c.add(torus(0.150, 0.018, 'arm_stripe', seg=16, ring=5, scale=(1, 1, 2.2)), color, 'near:%s.%s' % ('UpperArm' if x < 1.1 else 'LowerArm', side), anchor=(x * s, 0.17, 1.83)), (x * s, 0.17, 1.83), X)
    for k in range(5):
        z = 2.0 - 0.24 * k; at, nn = c.surface((0, 0.2, z), (0, 1, 0.1))
        for s in (1, -1):
            b, _ = c.surface((0, 0.15, z - 0.02), (0.9 * s, 0.75, 0)); c.add(sweep([at + nn * 0.005, at.lerp(b, 0.5) + Y * 0.04, b], [r * 1.2, r, 0.008], flat=0.5, up=Y, ring=6, samples=3, name='stripe'), color, BACKB, anchor=at)


def sailynx(c):
    colors(c, fur='#5f9a58', fur2='#4d8549', cream='#f3e8cc', dark='#2f5638', inner='#e88a3c', nose='#8a4a3a', web='#e8924a', hem='#c96f2c')
    ce, rad = cat_body(c, '#d8761e', ear=(0.44, 0.56)); cat_marks(c, ce, rad, 'dark')
    for s, side in ((1, 'L'), (-1, 'R')):
        web(c, s, side, 'web', 'hem', wide=0.9)
        c.add(sweep([(0.62 * s, 0.10, 3.28), (0.72 * s, 0.12, 3.46), (0.70 * s, 0.10, 3.62)], horn(0.06), ring=6, name='ear_tuft'), 'dark', HEAD)
    cat_tail(c, TAIL, 0.19, 'fur', 'dark', HIPS, rings=3)


def canopard(c):
    colors(c, fur='#d99a3c', fur2='#c98a30', cream='#f6ecd0', dark='#5a3a22', inner='#f1b7a0', nose='#6d3a30', web='#3f8a52', hem='#2c6a3e', spot='#8fce6a', leaf='#4f9a4a', leaf2='#79bb50', vein='#cfe994')
    ce, rad = cat_body(c, '#4f9e3a', ear=(0.42, 0.44), big=1.10, brow=1)
    # rosettes on the coat, leaf patterns on the skin
    for s, side in ((1, 'L'), (-1, 'R')):
        web(c, s, side, 'web', 'hem', wide=1.05, spots='spot', frill=7)
        for a, e in ((0.35, 0.95), (0.85, 0.72), (1.45, 0.50), (1.60, 0.02), (2.1, 0.45), (2.6, 0.75), (2.5, 0.05)): p = on(ce, rad, a * s, e); put(c.add(torus(0.055, 0.024, 'rosette', seg=8, ring=5), 'dark', HEAD), p, p - ce)
        for k in range(4):
            x = 0.70 + 0.21 * k; B = 'near:%s.%s' % ('UpperArm' if x < 1.1 else 'LowerArm', side)
            for q in range(3): a = q * 2.1 + k; d = Vector((0, math.cos(a), math.sin(a))); put(c.add(torus(0.050, 0.022, 'rosette', seg=8, ring=5), 'dark', B, anchor=(x * s, 0.17, 1.83)), Vector((x * s, 0.17, 1.83)) + d * 0.150, d)
        for k in range(3): fern(c, (0.40 * s, 0.10 + 0.12 * k, 2.06), (0.9 * s, 0.2 * k - 0.1, 0.55), 0.46, 'near:Torso,Neck', anchor=(0.3 * s, 0.15, 1.9), n=5)
    for k in range(9):
        z = 1.95 - 0.26 * (k // 3); x = ((k % 3) - 1) * 0.24; at, nn = c.surface((x, 0.2, z), (x * 1.6, 1, 0.1)); put(c.add(torus(0.065, 0.026, 'rosette', seg=8, ring=5), 'dark', BACKB, anchor=at), at + nn * 0.004, nn)
    leaf_ruff(c, (0, 0.10, 2.05), 0.40, 0.36, 9, 0.40, 0.14, 'near:Torso,Neck', (0, 0.1, 1.9), down=0.7)
    cat_tail(c, TAIL, 0.21, 'fur', 'dark', HIPS, rings=3)


def wind_scroll(c, at, d, up, r, color, bind, anchor=None, turns=1.3, w=0.05, name='scroll'):
    """A curl like the wind on old temple reliefs: a stroke that ends in a spiral."""
    at, d, up = Vector(at), Vector(d).normalized(), Vector(up).normalized(); pts = [at]
    ce = at + d * r * 2.6 + up * r * 0.4
    for k in range(15):
        t = k / 14; a = -math.pi / 2 + t * turns * math.tau; q = r * (1 - 0.78 * t); pts.append(ce + d * math.cos(a) * q + up * math.sin(a) * q)
    c.add(sweep(pts, lambda t: w * (0.35 + 0.65 * math.sin(math.pi * min(1, 0.15 + t * 0.9))), flat=0.6, up=d.cross(up), ring=6, samples=2, name=name), color, bind, anchor=anchor or at)


def zephard(c):
    colors(c, fur='#c8822e', fur2='#b06f24', cream='#f7e9c6', dark='#4a2c1c', inner='#6fd0ba', nose='#5a2f28', web='#2f8f7a', hem='#1f6a5e', spot='#a8efd8', swirl='#d9fff0', gold='#edc05a')
    ce, rad = cat_body(c, '#2fae90', ear=(0.46, 0.50), big=1.16, brow=1); cat_marks(c, ce, rad, 'dark')
    for s, side in ((1, 'L'), (-1, 'R')):
        web(c, s, side, 'web', 'hem', wide=1.2, spots=None, frill=8)
        B = web_weights(s, side)
        for e in (1, -1): wind_scroll(c, (0.62 * s, 0.24 + 0.05 * e, 1.52), (0.62 * s, 0, -0.45), (0.45 * s, 0, 0.62), 0.17, 'swirl', B, turns=1.2, w=0.035)
        for k in range(4):   # the mane streams back from the cheeks as if the wind never stopped
            c.add(sweep([(0.44 * s, 0.02, 2.64 - 0.15 * k), (0.78 * s, 0.24, 2.80 - 0.20 * k), (0.92 * s, 0.62, 2.78 - 0.26 * k), (0.84 * s, 0.92, 2.90 - 0.28 * k)], horn(0.135), flat=0.5, up=(s, 0, 0.4), ring=8, samples=5, name='mane'), ('cream', 'web', 'cream', 'web')[k], HEAD)
        put(c.add(torus(0.185, 0.045, 'band', seg=16, ring=6), 'gold', 'near:LowerArm.' + side, anchor=(1.4 * s, 0.17, 1.83)), (1.44 * s, 0.17, 1.83), X)
    for k in range(5): c.add(sweep([(0, -0.22 + 0.15 * k, 2.98 - 0.02 * k), (0, 0.02 + 0.20 * k, 3.16), (0, 0.34 + 0.22 * k, 3.20 - 0.04 * k)], horn(0.11), flat=0.6, up=X, ring=8, name='mane'), 'web' if k % 2 else 'cream', HEAD)
    ruff(c, (0, 0.02, 2.02), 0.42, 0.38, 0.15, 11, 'cream', 'near:Torso,Neck', anchor=(0, 0.1, 1.85))
    cat_tail(c, [Vector(p) * 1.0 + Vector((0, 0.06 * k, 0.05 * k)) for k, p in enumerate(TAIL)], 0.24, 'fur', 'web', HIPS, rings=3)


def monsoonyx(c):
    colors(c, fur='#3a5866', fur2='#2f4a58', cream='#e9f0ea', dark='#1c2f3a', inner='#5fd0c0', nose='#2a3a44', web='#6fb8c4', hem='#2f6f82', swirl='#eafcff', cloud='#dfe9ec', cloud2='#a9bcc6', drop='#5fd0c0', gold='#e6d28a')
    ce, rad = cat_body(c, '#5ff0dc', ear=(0.50, 0.60), big=1.22, brow=1); cat_marks(c, ce, rad, 'dark')
    for s, side in ((1, 'L'), (-1, 'R')):
        web(c, s, side, 'web', 'hem', wide=1.35, frill=9)
        B = web_weights(s, side)
        for e in (1, -1):
            wind_scroll(c, (0.62 * s, 0.24 + 0.05 * e, 1.50), (0.62 * s, 0, -0.45), (0.45 * s, 0, 0.62), 0.18, 'swirl', B, turns=1.3, w=0.038)
            wind_scroll(c, (0.52 * s, 0.25 + 0.05 * e, 1.16), (0.50 * s, 0, -0.30), (0.30 * s, 0, 0.50), 0.12, 'swirl', B, turns=1.2, w=0.030)
        # rain runs off the hem in beads
        for k in range(5): ball_at(c, (lerp(1.40, 0.62, k / 4) * s, 0.24, lerp(1.40, 0.62, k / 4) - 0.10), 0.055, 'drop', B, (1, 1, 1.5), 'bead', seg=8, rings=6)
        put(c.add(torus(0.185, 0.05, 'band', seg=16, ring=6), 'gold', 'near:LowerArm.' + side, anchor=(1.4 * s, 0.17, 1.83)), (1.44 * s, 0.17, 1.83), X)
        # saber teeth and storm horns
        c.add(sweep([(0.13 * s, -0.66, 2.20), (0.14 * s, -0.70, 2.04), (0.12 * s, -0.66, 1.90)], horn(0.045), ring=7, name='saber'), 'cream', HEAD)
        c.add(sweep([(0.22 * s, -0.16, 2.92), (0.34 * s, -0.10, 3.20), (0.30 * s, 0.16, 3.46), (0.36 * s, 0.46, 3.52)], horn(0.085), ring=8, samples=5, name='horn'), 'drop', HEAD)
    # a mane of rain cloud round neck and shoulders, with curls that roll out of it
    balls = []
    for k in range(13):
        a = k / 13 * math.tau; balls.append((Vector((math.cos(a) * 0.58, 0.10 + math.sin(a) * 0.46, 2.10 + 0.10 * math.sin(a) + 0.05 * (k % 2))), 0.24 if k % 2 else 0.20))
    for p, r in (((0.40, 0.40, 2.50), 0.26), ((-0.40, 0.40, 2.50), 0.26), ((0, 0.48, 2.72), 0.28), ((0, 0.56, 2.36), 0.30), ((0.54, 0.24, 2.28), 0.20), ((-0.54, 0.24, 2.28), 0.20)): balls.append((Vector(p), r))
    c.add(blob(balls, resolution=0.075, name='cloud_mane', decimate=0.7), 'cloud', 'near:Torso,Neck', anchor=(0, 0.1, 1.9))
    for s in (1, -1):
        wind_scroll(c, (0.40 * s, 0.10, 2.86), (0.75 * s, 0.35, 0.2), (0, 0.1, 1), 0.17, 'cloud', HEAD, turns=1.2, w=0.085)
        wind_scroll(c, (0.46 * s, 0.62, 2.30), (0.75 * s, 0.4, 0.1), (0, 0.1, 1), 0.15, 'cloud2', 'near:Torso,Neck', anchor=(0.3 * s, 0.3, 1.9), turns=1.2, w=0.075)
    cat_tail(c, [Vector(p) + Vector((0, 0.08 * k, 0.06 * k)) for k, p in enumerate(TAIL)], 0.25, 'fur', 'web', HIPS, rings=3)
    for x, y, z, r in ((1.18, 1.40, 1.98, 0.22), (1.38, 1.36, 2.12, 0.16), (1.00, 1.44, 2.14, 0.17), (1.18, 1.46, 2.28, 0.15)): ball_at(c, (x, y, z), r, 'cloud', HIPS, name='tail_cloud', anchor=(0, 0.4, 0.92))


# ================================================================================================ chameleons of the canopy
def turret(c, at, r, look, iris, bind=HEAD, skin='skin', ring='neon', up=0.03):
    """An eye on a turning cone: most of the ball is lid, with a small bright pupil that looks where it likes."""
    colors(c, eyewhite='#fbf4da', pupil='#17171f', iris=iris, glint='#ffffff')
    for s, lk in ((1, look[0]), (-1, look[1])):
        o = Vector((at[0] * s, at[1], at[2])); d = Vector((lk[0] * s, lk[1], lk[2])).normalized()
        put(c.add(orb(r, 'eye_cone', seg=18, rings=12), skin, bind), o, d)
        put(c.add(orb(r * 0.62, 'eye', seg=16, rings=10), 'eyewhite', bind), o + d * r * 0.52, d)
        put(c.add(torus(r * 0.66, r * 0.14, 'eye_ring', seg=18, ring=6), ring, bind), o + d * r * 0.72, d)
        put(c.add(orb(r * 0.50, 'iris', seg=14, rings=6, scale=(1, 1, 0.30)), 'iris', bind), o + d * r * 1.05, d)
        put(c.add(orb(r * 0.32, 'pupil', seg=12, rings=6, scale=(1, 1, 0.30)), 'pupil', bind), o + d * r * 1.13, d)
        put(c.add(orb(r * 0.11, 'glint', seg=8, rings=5, scale=(1, 1, 0.4)), 'glint', bind), o + d * r * 1.20 + Vector((0.10 * r, 0, 0.16 * r)), d)


def spiral_tail(c, root, back, drop, R, r, turns, color, bind, bands=(), tip=None, lean=0.30, ring=12, hang=0.55):
    """The tail runs back and rolls up into a spiral."""
    root = Vector(root); ax = Vector((1, lean, 0)).normalized(); ce = root + Y * back + ax * (R * 1.15) + Z * (R - drop)
    pts = [root, root + Y * back * hang - Z * drop * 0.5]
    n = int(turns * 9)
    for k in range(n + 1):
        t = k / n; a = -math.pi / 2 + t * turns * math.tau; q = R * (1 - 0.80 * t ** 0.85); pts.append(ce + ax * math.cos(a) * q + Z * math.sin(a) * q)
    prof = lambda t: r * (1 - 0.72 * t)
    c.add(sweep(pts, prof, ring=ring, samples=3, name='tail'), color, bind, anchor=root)
    path = [p for t, p in spline(pts, 8)]; m = len(path)
    for k, col in enumerate(bands):
        i = int(m * (0.10 + 0.74 * k / max(1, len(bands) - 1))); keep = path[i:i + 5]
        c.add(sweep(keep, lambda u, i=i: prof((i + 4 * u) / (m - 1)) * 1.07, ring=ring, samples=1, name='tail_band'), col, bind, anchor=root)
    if tip: ball_at(c, pts[-1], r * 0.62, tip, bind, name='tail_light', anchor=root)
    return ce


def crest(c, pts, up, h, colorsw, bind, n=9, thick=0.05, spike=None, anchor=None, lean=0.35, w=0.10):
    """A sail along a line of points: ribs of alternating colour that melt into a fin, each with a tip of light."""
    path = [p for t, p in spline(pts, 10)]; m = len(path)
    for k in range(n):
        t = (k + 0.5) / n; i = min(m - 2, int(t * (m - 1))); p = path[i]; q = (path[i + 1] - path[max(0, i - 1)]).normalized(); u = Vector(up(t) if callable(up) else up).normalized()
        H = h(t) if callable(h) else h * math.sin(math.pi * (0.12 + 0.80 * t)); d = (u + q * lean).normalized()
        c.add(sweep([p - u * 0.06, p + d * H * 0.55, p + d * H + q * H * 0.10], lambda s: w * (1 - 0.55 * s) * (1 if s < 0.9 else 0.5), flat=thick / w, up=q.cross(d), ring=8, samples=3, name='sail'), colorsw[k % len(colorsw)], bind, anchor=anchor or p)
        if spike: c.add(sweep([p + d * H * 0.90 + q * H * 0.07, p + d * H * 1.10 + q * H * 0.12, p + d * H * 1.28 + q * H * 0.20], horn(w * 0.42), ring=6, samples=2, name='sail_tip'), spike, bind, anchor=anchor or p)


def zigzag(c, pts, r, color, bind, anchor=None, name='neon'):
    for a, b in zip(pts, pts[1:]): c.add(sweep([a, b], [r, r * 0.86], ring=6, samples=1, name=name), color, bind, anchor=anchor)
    for p in pts[1:-1]: ball_at(c, p, r * 0.98, color, bind, name=name, seg=7, rings=5, anchor=anchor)


def flank_bolts(c, color, r=0.030, bind=BACKB, rows=2, long=1.0):
    """Lightning drawn on the flanks, on the skin itself."""
    for s in (1, -1):
        for k in range(rows):
            pts = []
            for q in range(6):
                z = lerp(1.86, 0.92, q / 5 * long); a = 0.62 + 0.55 * k + (0.16 if q % 2 else -0.16); p, nn = c.surface((0, 0.15, z), (math.cos(a) * s, math.sin(a), 0)); pts.append(p + nn * r * 0.35)
            zigzag(c, pts, r * (1 - 0.2 * k), color, bind, anchor=pts[2])


def upper_edge(pts, R):
    """The line along the top of a ridge that was swept through `pts`."""
    path = spline(pts, 6); top = []; n = len(pts) - 1
    for k in range(1, len(path) - 1):
        d = (path[k + 1][1] - path[k - 1][1]).normalized(); t = path[k][0] * n; q = min(n - 1, int(t)); top.append(path[k][1] + Vector((0, -d.z, d.y)) * lerp(R[q], R[q + 1], t - q) * 0.96)
    return top


def cham_body(c, iris, claws='claw', look=((0.70, -1, 0.05), (0.78, -0.95, 0.12)), r=0.27, neon='neon', belly='pale', casque=(0.62, 0.55)):
    """The dinosaur as a chameleon: no fins, teeth or tongue; a wedge of a head with a tall casque, eyes on turrets,
    hands and feet that close like tongs."""
    c.recolor('skin', cells=[(0, 0), (2, 0)])
    hide(c, c.island(lambda lo, hi, ce, ids: len(ids) in (57, 44, 133)), (0, 0, 2.2))
    hide(c, c.island(lambda lo, hi, ce, ids: len(ids) == 202), (0, 0, 2.4))
    at, n = c.surface((0, 0, 1.40), FRONT)
    c.add(put(orb(0.50, 'belly', seg=22, rings=14, scale=(0.84, 0.62, 1.14)), (0, at.y + 0.215, 1.38), Z), belly, 'near:Torso,Abdomen,Hips', anchor=(0, -0.1, 1.4))
    # jaw line and wedge of the head
    c.add(sweep([(0, 0.18, 2.44), (0, -0.28, 2.42), (0, -0.72, 2.24), (0, -1.02, 2.12), (0, -1.10, 2.08)], [0.44, 0.50, 0.33, 0.20, 0.06], flat=0.88, up=Z, ring=16, samples=5, name='head'), 'skin', HEAD)
    c.add(sweep([(0, 0.02, 2.22), (0, -0.46, 2.10), (0, -0.86, 2.02), (0, -1.02, 2.02)], [0.36, 0.33, 0.20, 0.05], flat=0.62, up=Z, ring=14, samples=4, name='jaw'), belly, HEAD)
    for s, side in ((1, 'L'), (-1, 'R')):
        c.add(sweep([(0.05 * s, -1.10, 2.075), (0.21 * s, -0.96, 2.10), (0.35 * s, -0.62, 2.17), (0.45 * s, -0.24, 2.30)], [0.014, 0.022, 0.024, 0.010], ring=6, samples=4, name='mouth'), 'dark', HEAD)
        ball_at(c, (0.075 * s, -1.05, 2.18), 0.026, 'dark', HEAD, name='nostril', seg=7, rings=5)
        stub(c, s, side, 1.56, 1.46); B = 'near:LowerArm.' + side; an = (1.35 * s, 0.17, 1.83)
        ball_at(c, (1.52 * s, 0.17, 1.83), 0.19, 'skin', B, (1.1, 1, 1), 'palm', anchor=an)
        for e in (1, -1): c.add(sweep([(1.56 * s, 0.15 + 0.05 * e, 1.83 + 0.10 * e), (1.82 * s, 0.10, 1.83 + 0.22 * e), (2.04 * s, 0.02, 1.83 + 0.08 * e)], [0.12, 0.11, 0.055], ring=9, samples=4, name='finger'), 'skin', B, anchor=an)
        for e in (1, -1): c.add(sweep([(2.02 * s, 0.03, 1.83 + 0.09 * e), (2.13 * s, -0.03, 1.83 + 0.02 * e)], horn(0.045), ring=6, samples=2, name='claw'), claws, B, anchor=an)
        for e in (1, -1): c.add(sweep([(0.35 * s, 0.02, 0.10), ((0.35 + 0.14 * e) * s, -0.20, 0.07), ((0.35 + 0.17 * e) * s, -0.38, 0.05)], [0.115, 0.095, 0.045], ring=8, samples=3, name='toe'), 'skin', 'near:Foot.' + side)
    turret(c, (0.36, -0.30, 2.58), r, look, iris, ring=neon)
    w, h = casque   # the casque: a ridge that rises from the brow and sweeps back over the neck
    pts = [Vector((0, -0.60, 2.50)), Vector((0, -0.20, 2.66)), Vector((0, 0.24, 2.70 + h * 0.55)), Vector((0, 0.52 + h * 0.25, 2.62 + h))]
    R = [0.06, 0.24, 0.24, 0.02]
    c.add(sweep(pts, R, flat=0.70, up=X, ring=12, samples=6, name='casque'), 'skin', HEAD)
    c.add(sweep([pts[3] - Vector((0, 0.03, 0.02)), (0, 0.46 + h * 0.12, 2.66 + h * 0.42), (0, 0.32, 2.46), (0, 0.22, 2.08)], [0.03, 0.19, 0.31, 0.28], flat=0.86, up=X, ring=12, samples=5, name='nape'), 'skin', HEAD)
    return upper_edge(pts, R)


def brow_ridge(c, top, color, n=6, size=0.10, bind=HEAD):
    for k in range(n):
        i = int(lerp(1, len(top) - 2, k / (n - 1))); d = (top[i + 1] - top[i - 1]).normalized(); u = Vector((0, -d.z, d.y)); q = size * (0.7 + 0.5 * math.sin(math.pi * k / (n - 1)))
        c.add(sweep([top[i] - u * 0.04, top[i] + u * q + d * q * 0.5, top[i] + u * q * 1.5 + d * q * 1.3], horn(q * 0.55), ring=6, samples=2, name='ridge'), color, bind)


def ridge(c, color, n=8, size=0.10, tip=None, z0=2.08, z1=0.92):
    for k in range(n):
        z = lerp(z0, z1, k / (n - 1)); at, nn = c.surface((0, 0.2, z), (0, 1, 0.15)); q = size * (0.75 + 0.5 * math.sin(math.pi * k / (n - 1)))
        c.add(sweep([at - nn * 0.03, at + nn * q * 0.9 + Z * q * 0.5, at + nn * q * 1.5 + Z * q * 1.2], horn(q * 0.62), ring=6, samples=2, name='ridge'), color, BACKB, anchor=at)


def swivlet(c):
    colors(c, skin='#4fc08a', pale='#f4f0c8', dark='#2f6f5a', neon='#f0669a', neon2='#ffd45e', claw='#f4f0c8', cheek='#f39ab8')
    chicken_ball(c, 'skin')
    hide(c, c.pick(cells=[(8, 0), (6, 0)]), (0, 0, 0.8))
    ball_at(c, (0, -0.36, 0.34), 0.56, 'pale', BLOB, (1.10, 1.0, 0.56), 'belly', seg=20, rings=12)
    turret(c, (0.52, -0.40, 1.02), 0.36, ((0.55, -1, 0.10), (0.85, -0.80, 0.35)), '#e8883a', bind=BLOB)
    lip = [c.surface((0, 0, z), (a, -1, 0))[0] + Vector((0, -0.012, 0)) for a, z in ((-0.85, 0.74), (-0.42, 0.64), (0, 0.61), (0.42, 0.64), (0.85, 0.74))]
    c.add(sweep(lip, [0.012, 0.024, 0.028, 0.024, 0.012], ring=6, samples=4, name='mouth'), 'dark', BLOB)
    for s in (1, -1): ball_at(c, c.surface((0, 0, 0.84), (0.10 * s, -1, 0))[0], 0.028, 'dark', BLOB, name='nostril', seg=7, rings=5)
    for s in (1, -1):
        p, nn = c.surface((0, 0, 0.42), (0.62 * s, -0.62, 0)); ball_at(c, p, 0.10, 'cheek', BLOB, (1.2, 0.8, 0.3), 'cheek', d=(0.62 * s, -0.62, 0))
        for y in (-0.42, 0.38):   # tong feet
            for e in (1, -1): c.add(sweep([(0.56 * s, y, 0.24), ((0.74 + 0.03 * e) * s, y + 0.12 * e, 0.10), ((0.84 + 0.02 * e) * s, y + 0.17 * e - 0.05, 0.03)], [0.13, 0.10, 0.05], ring=8, samples=3, name='toe'), 'skin', 'near:Body')
        for k in range(3):   # neon spots
            a = 1.35 + 0.42 * k; p, nn = c.surface((0, 0, 0.86), (math.sin(a) * s, -math.cos(a), 0.20 - 0.1 * (k % 2))); put(c.add(orb(0.105 - 0.015 * k, 'spot', seg=12, rings=5, scale=(1, 1, 0.22)), 'neon' if k % 2 == 0 else 'neon2', 'near:Head,Head2', anchor=p), p, nn)
    pts, R = [Vector((0, -0.62, 1.36)), Vector((0, -0.22, 1.66)), Vector((0, 0.20, 1.92)), Vector((0, 0.54, 2.06))], [0.06, 0.30, 0.26, 0.02]
    c.add(sweep(pts, R, flat=0.72, up=X, ring=12, samples=6, name='casque'), 'skin', 'near:Head3')
    brow_ridge(c, upper_edge(pts, R), 'neon', n=6, size=0.13, bind='near:Head3')
    spiral_tail(c, (0, 0.62, 0.46), 0.40, 0.18, 0.36, 0.17, 1.6, 'skin', 'near:Body', bands=('neon', 'neon2', 'neon', 'neon2'), tip='neon')


def huelisk(c):
    colors(c, skin='#35a898', pale='#e9f2c4', dark='#1c5a58', neon='#f0669a', neon2='#ffd45e', claw='#e9f2c4')
    top = cham_body(c, '#e8883a', casque=(0.6, 0.34)); ridge(c, 'neon', 8, 0.10); flank_bolts(c, 'neon', 0.028)
    brow_ridge(c, top, 'neon')
    spiral_tail(c, (0, 0.34, 0.90), 0.56, 0.32, 0.40, 0.17, 1.7, 'skin', HIPS, bands=('neon', 'neon2', 'neon', 'neon2', 'neon'), tip='neon2')


def cheek_fans(c, colorsw, tip, L, n=5):
    for s in (1, -1):
        for k in range(n):
            t = k / (n - 1); a = lerp(0.95, -0.55, t); d = Vector((0.85 * s, 0.42, a)).normalized(); at = Vector((0.40 * s, 0.10, lerp(2.60, 2.20, t))); l = L * (0.80 + 0.30 * math.sin(math.pi * t))
            c.add(sweep([at - d * 0.05, at + d * l * 0.5, at + d * l], leaf(0.115, 0.55), flat=0.24, up=FRONT, ring=8, samples=4, name='fan'), colorsw[k % len(colorsw)], HEAD, anchor=at)
            ball_at(c, at + d * l * 0.97, 0.042, tip, HEAD, name='fan_tip', seg=8, rings=6, anchor=at)


def chromaleon(c):
    colors(c, skin='#2f86b8', pale='#dff0d2', dark='#173f62', neon='#ff7a4a', neon2='#ffd45e', neon3='#5fe0c0', claw='#ffd45e')
    top = cham_body(c, '#ffb02e', casque=(0.6, 0.44)); flank_bolts(c, 'neon', 0.032)
    cheek_fans(c, ('neon', 'neon2', 'neon3'), 'pale', 0.46)
    crest(c, top, lambda t: (0, -0.75 + 0.55 * t, 1), 0.30, ('neon', 'neon2'), HEAD, n=6)
    crest(c, [(0, 0.40, 2.02), (0, 0.52, 1.60), (0, 0.46, 1.10)], lambda t: (0, 1, 0.35 - 0.5 * t), 0.42, ('neon', 'neon2', 'neon3'), BACKB, n=8, lean=-0.35, anchor=AN)
    spiral_tail(c, (0, 0.34, 0.90), 0.60, 0.34, 0.45, 0.19, 1.8, 'skin', HIPS, bands=('neon', 'neon2', 'neon3', 'neon', 'neon2', 'neon3'), tip='neon2')


def spectrazor(c):
    colors(c, skin='#3a56b4', pale='#e4ecf2', dark='#1c2560', neon='#ffc23a', neon2='#ff5f7a', neon3='#58e0d8', claw='#ffc23a', blade='#cfe0ff')
    top = cham_body(c, '#ffbe36', casque=(0.6, 0.54), r=0.265); flank_bolts(c, 'neon', 0.036, rows=3)
    cheek_fans(c, ('neon2', 'neon', 'neon3'), 'neon', 0.58, 6)
    crest(c, top, lambda t: (0, -0.75 + 0.55 * t, 1), 0.36, ('neon', 'neon2'), HEAD, n=7, spike='blade')
    crest(c, [(0, 0.40, 2.06), (0, 0.54, 1.60), (0, 0.46, 1.04)], lambda t: (0, 1, 0.45 - 0.6 * t), 0.66, ('neon2', 'neon', 'neon3'), BACKB, n=9, lean=-0.40, spike='blade', anchor=AN, w=0.115)
    for s, side in ((1, 'L'), (-1, 'R')):   # razors of light grown from the forearms
        B = 'near:LowerArm.' + side; an = (1.30 * s, 0.17, 1.83)
        for k in range(3): c.add(sweep([((1.12 + 0.15 * k) * s, 0.26, 1.88), ((1.06 + 0.13 * k) * s, 0.50, 2.02), ((0.90 + 0.12 * k) * s, 0.80 - 0.08 * k, 2.12)], horn(0.10), flat=0.28, up=Z, ring=8, name='razor'), 'blade' if k != 1 else 'neon', B, anchor=an)
        put(c.add(torus(0.18, 0.04, 'arm_band', seg=14, ring=6), 'neon', B, anchor=an), (1.42 * s, 0.17, 1.83), X)
    spiral_tail(c, (0, 0.34, 0.90), 0.64, 0.36, 0.50, 0.20, 1.9, 'skin', HIPS, bands=('neon', 'neon2', 'neon3', 'neon', 'neon2', 'neon3', 'neon'), tip='neon')


def kaleidrax(c):
    colors(c, skin='#46308c', pale='#e6dcf4', dark='#22164e', neon='#39e0c0', neon2='#ff5fa8', neon3='#ffd24a', neon4='#4fa8ff', claw='#39e0c0', blade='#d8fff4', gold='#f0c45a')
    top = cham_body(c, '#3de3c4', casque=(0.6, 0.62), r=0.26); flank_bolts(c, 'neon', 0.038, rows=3)
    H = ('neon2', 'neon3', 'neon', 'neon4')
    cheek_fans(c, H, 'neon3', 0.76, 8); cheek_fans(c, ('neon4', 'neon'), 'blade', 0.46, 4)
    crest(c, top, lambda t: (0, -0.75 + 0.55 * t, 1), 0.44, H, HEAD, n=8, spike='blade')
    crest(c, [(0, 0.40, 2.10), (0, 0.56, 1.60), (0, 0.46, 0.98)], lambda t: (0, 1, 0.55 - 0.7 * t), 0.92, H, BACKB, n=11, lean=-0.42, spike='blade', anchor=AN, w=0.13)
    # a rose window of colours on the breast, like glass that turns
    at, n = c.surface((0, 0, 1.60), FRONT); at = at + n * 0.05
    for ring_, (m, R, sz) in enumerate(((6, 0.095, 0.062), (12, 0.205, 0.055))):
        for k in range(m):
            a = (k + 0.5 * ring_) / m * math.tau; d = Vector((math.cos(a), 0, math.sin(a))); put(c.add(gem(sz, 'glass', detail=1, scale=(1, 1, 0.5)), H[(k + ring_) % 4], TORSO, anchor=at), at + d * R + Y * (0.035 * ring_), n)
    put(c.add(gem(0.07, 'glass', scale=(1, 1, 0.6)), 'blade', TORSO, anchor=at), at, n)
    put(c.add(torus(0.285, 0.030, 'window', seg=26, ring=6), 'gold', TORSO, anchor=at), at + Y * 0.07, n)
    for s, side in ((1, 'L'), (-1, 'R')):
        B = 'near:LowerArm.' + side; an = (1.30 * s, 0.17, 1.83)
        for k in range(4): c.add(sweep([((1.02 + 0.14 * k) * s, 0.26, 1.88), ((0.98 + 0.13 * k) * s, 0.54, 2.06), ((0.84 + 0.12 * k) * s, 0.92 - 0.08 * k, 2.20)], horn(0.11), flat=0.28, up=Z, ring=8, name='razor'), H[k], B, anchor=an)
        put(c.add(torus(0.18, 0.045, 'arm_band', seg=14, ring=6), 'gold', B, anchor=an), (1.42 * s, 0.17, 1.83), X)
        c.add(sweep([(0.16 * s, -0.86, 2.34), (0.26 * s, -0.96, 2.58), (0.24 * s, -0.78, 2.80)], horn(0.07), ring=7, name='horn'), 'neon', HEAD)
    spiral_tail(c, (0, 0.34, 0.90), 0.70, 0.38, 0.58, 0.215, 2.0, 'skin', HIPS, bands=H * 2 + ('neon2',), tip='neon3')


F, HN, C, D = 'mon-big-frog', 'mon-blob-chicken', 'mon-blob-cat', 'mon-big-dino'
DESIGNS = {
    'nibseed': (HN, 'blob', nibseed), 'podrum': (F, 'big', podrum), 'cacaboom': (F, 'big', cacaboom), 'timbrawl': (F, 'big', timbrawl), 'drumarch': (F, 'big', drumarch),
    'trumpip': (HN, 'blob', trumpip), 'elefern': (F, 'big', elefern), 'mossodon': (F, 'big', mossodon), 'templephant': (F, 'big', templephant), 'monumoth': (F, 'big', monumoth),
    'glidgit': (C, 'blob', glidgit), 'sailynx': (F, 'big', sailynx), 'canopard': (F, 'big', canopard), 'zephard': (F, 'big', zephard), 'monsoonyx': (F, 'big', monsoonyx),
    'swivlet': (HN, 'blob', swivlet), 'huelisk': (D, 'big', huelisk), 'chromaleon': (D, 'big', chromaleon), 'spectrazor': (D, 'big', spectrazor), 'kaleidrax': (D, 'big', kaleidrax),
}

if __name__ == '__main__':
    models, out = sys.argv[1], sys.argv[2]
    for sid in sys.argv[3:]:
        source, rig, fn = DESIGNS[sid]
        c = Creature(os.path.join(models, source + '.glb'))
        fn(c)
        c.export(os.path.join(out, sid + '.json'), os.path.join(out, sid + '.blend'))
