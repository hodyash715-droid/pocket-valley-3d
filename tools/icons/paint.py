"""Paints the pictures of the attacks and skills: python3 tools/icons/paint.py LEAVES KEYS.json OUT [sheet]

Every drawing comes as single shapes (leaves.mjs). Each shape is blown up to a body, gets a material (gold, steel, wood,
glass, stone, fire, ...), light from the upper left, a coloured glow from below, and throws a shadow on what lies under
it. Behind it is a painted ground for each of the eight elements. KEYS lists the pictures as "type/frame/core/room".
"""
import sys, json, os
import numpy as np
from functools import lru_cache
from multiprocessing import Pool
from scipy import ndimage as nd
from PIL import Image

LEAVES = sys.argv[1]
IDX = json.load(open(LEAVES + '/index.json'))
FR = json.load(open(LEAVES + '/frames.json'))
N = 256
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
lin = lambda c: np.power(np.clip(c, 0, None), 2.2)
srgb = lambda c: np.power(np.clip(c, 0, 1), 1 / 2.2)
blur = lambda a, s: nd.gaussian_filter(a, s if a.ndim == 2 else (s, s, 0))
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(t) == 2 else t)

# deep shadow, shadow, middle, light, glint
RAMP = {
    'fire': ['#4a0610', '#b3200f', '#f4691a', '#ffb52e', '#fff0a0'],
    'water': ['#06204f', '#1450ae', '#2f9ceb', '#7fdcff', '#eefcff'],
    'grass': ['#07301c', '#1c7034', '#55b43c', '#aee356', '#f4ffb0'],
    'electric': ['#5a2602', '#c06a04', '#ffc01e', '#ffe768', '#fffde0'],
    'rock': ['#2b1810', '#694328', '#b08050', '#dfb67c', '#fff0cc'],
    'wind': ['#073a44', '#1f8289', '#66cfc2', '#b9f6e6', '#ffffff'],
    'metal': ['#1a2433', '#4c6078', '#97abc0', '#d6e2ee', '#ffffff'],
    'normal': ['#48231a', '#96573a', '#dba877', '#f9dcae', '#fffbe8'],
    'g': ['#4a2003', '#a35c0c', '#eaa524', '#ffdc6a', '#fffbd8'],
    's': ['#151d2b', '#4a596e', '#93a4b8', '#d3deea', '#ffffff'],
    'w': ['#2b1108', '#6b3818', '#aa6a36', '#d99c5e', '#f8d29c'],
    'c': ['#5c4030', '#b08c68', '#eed9b4', '#fff5dd', '#ffffff'],
    'r': ['#430411', '#a01022', '#e53a34', '#ff8268', '#ffe0cc'],
    'k': ['#05060c', '#181b2a', '#363c54', '#6c7698', '#c4cdec'],
    'violet': ['#1d0838', '#5a2398', '#a45cf0', '#dba8ff', '#fff0ff'],
    'pink': ['#4a0a35', '#b02a78', '#f56fb0', '#ffb6d8', '#fff2fa'],
    'yolk': ['#5a2b04', '#c4760c', '#ffc62e', '#ffe887', '#fffce0'],
    'l': ['#0b3012', '#23702a', '#5fb53a', '#b4e560', '#f6ffc0'],
}
RAMP = {k: lin(np.array([hexc(h) for h in v])) for k, v in RAMP.items()}
# edge of the ground, ground, glow in the middle, second colour that keeps it from being one flat tone
GROUND = {
    'fire': ['#16040c', '#6b1010', '#e2541a', '#7a1450'],
    'water': ['#030b22', '#0b356f', '#2a93d8', '#1c2f9c'],
    'grass': ['#04140e', '#12502c', '#5db43f', '#0b5a5c'],
    'electric': ['#0c0722', '#3a2160', '#c98a26', '#5a2a9a'],
    'rock': ['#0e0a0c', '#46301f', '#b3824c', '#4a3850'],
    'wind': ['#03141c', '#115560', '#5fc7bd', '#2c5a9c'],
    'metal': ['#070b14', '#26364c', '#7f9ab6', '#38406e'],
    'normal': ['#140b10', '#5a3630', '#cf9a68', '#6b3a5a'],
}
GROUND = {k: [lin(hexc(h)) for h in v] for k, v in GROUND.items()}

def ramp(name, v):
    r = RAMP[name]; p = np.clip(v, 0, 1) * 4; i = np.minimum(p.astype(int), 3); f = (p - i)[..., None]
    return r[i] * (1 - f) + r[i + 1] * f

def noise(seed, cells, sx=1.0, sy=1.0, octaves=4):
    g = np.random.default_rng(seed); out = np.zeros((N, N), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        cx, cy = max(2, int(cells * sx * 2 ** o)), max(2, int(cells * sy * 2 ** o))
        a = g.random((cy + 3, cx + 3)).astype(np.float32)
        out += amp * nd.map_coordinates(a, [yy / N * cy + 1, xx / N * cx + 1], order=3, mode='nearest'); tot += amp; amp *= .5
    return out / tot

def warp(img, dx, dy): return nd.map_coordinates(img, [yy + dy, xx + dx], order=1, mode='reflect')

@lru_cache(None)
def leaves(name):
    raw = np.fromfile(f'{LEAVES}/{name}.bin', np.uint8).reshape(-1, N, N).astype(np.float32) / 255
    return list(zip(IDX[name], raw))

DISC = np.hypot(*np.mgrid[-5:6, -5:6]) <= 5
GRAIN = noise(5, 40, octaves=2); WOOD = noise(6, 6, 7, .6); ROCK = noise(7, 9); CLOTH = (np.sin(xx * 1.35) * np.sin(yy * 1.35))
# things that have a colour of their own: they stand out from the ground, which already tells the element
OWN = {'crystal': 'violet', 'mushroom': 'r', 'berry': 'r', 'flower': 'pink', 'heart': 'r', 'hands': 'r', 'smile': 'yolk', 'tongue': 'yolk', 'dizzy': 'yolk',
       'grim': 'r', 'sock': 'r', 'cap': 'r', 'scarf': 'r', 'umbrella': 'r', 'book': 'r', 'door': 'w', 'rope': 'w', 'fish': 'yolk', 'gift': 'violet', 'cake': 'pink',
       'speech': 'c', 'mirror': 'water', 'jaws': 'r', 'egg': 'pink', 'target': 'violet', 'confetti': 'violet', 'ribbon': 'pink', 'hat': 'r', 'boat': 'r', 'star': 'yolk', 'sun': 'yolk', 'moon': 'yolk'}
FACETS = {'boulder', 'crystal', 'mountain', 'volcano'}
GLOWS = {'flame', 'bolt', 'burst', 'sunrise', 'sun', 'star', 'match'}
GLASS = {'drop', 'wave', 'bubbles'}
SOFT = {'sock', 'scarf', 'cap', 'pillow', 'ribbon', 'umbrella', 'cloud', 'paw', 'fist', 'foot', 'tongue', 'smile', 'dizzy', 'grim'}
SHINY = {'heart', 'berry', 'hands', 'mushroom', 'egg', 'fish', 'jaws', 'eye', 'target', 'mirror', 'pot', 'bubbles', 'ball', 'flower'}

def over(dst, col, a):
    a = a[..., None]; dst[..., :3] = dst[..., :3] * (1 - a) + col * a; dst[..., 3:4] = dst[..., 3:4] * (1 - a) + a

def body(mask, kind, mat, typ, core):
    """One shape as a lit body. Returns colour and how much it glows by itself."""
    d = nd.distance_transform_edt(mask > .5).astype(np.float32); top = d.max()
    R = np.clip(top * .98, 5, 46 if kind in ('glass', 'soft', 'glow', 'shiny') else 30)
    t = np.clip(d / R, 0, 1); h = R * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)); h = blur(h, 2.0)
    if kind == 'rock': h = h + ROCK * 5
    if kind == 'cloth' or kind == 'soft': h = h + GRAIN * .8
    gy, gx = np.gradient(h); k = .95
    nx, ny, nz = -gx * k, -gy * k, np.ones_like(h)
    if kind == 'facet':
        nx, ny = nx * .55, ny * .55
    ln = np.sqrt(nx * nx + ny * ny + nz * nz); nx, ny, nz = nx / ln, ny / ln, nz / ln
    ys, xs = np.nonzero(mask > .5); y0, y1 = (ys.min(), ys.max()) if len(ys) else (0, N)
    down = np.clip((yy - y0) / max(1, y1 - y0), 0, 1); x0, x1 = (xs.min(), xs.max()) if len(xs) else (0, N)
    away = np.clip((xx - x0) / max(1, x1 - x0), 0, 1) * .4 + down * .6   # farther from the light
    key = nx * -.52 + ny * -.62 + nz * .59; bounce = np.clip(nx * .55 + ny * .75, 0, 1)
    half = np.clip(nx * -.29 + ny * -.35 + nz * .89, 0, 1)
    edge = 1 - step(0, 5.5, d)      # the dark contour, soft like a brush
    glow = np.zeros((N, N, 3), np.float32)
    if kind == 'metal':
        ry = 2 * nz * ny; rx = 2 * nz * nx
        sky = .62 - .42 * ry - .16 * rx + .30 * np.exp(-((ry + .42) / .16) ** 2) - .40 * np.exp(-((ry - .16) / .15) ** 2) + .24 * np.exp(-((ry - .62) / .16) ** 2)
        c = ramp(mat, sky - .30 * (away - .3) + (GRAIN - .5) * .10); c = c + (half ** 46)[..., None] * 1.1
    elif kind == 'glass':
        inner = step(0, R, d); caust = np.clip(nx * .5 + ny * .8, 0, 1)
        v = .30 + .22 * (1 - inner) + .62 * caust ** 1.4 + .12 * (noise(9, 5) - .5) + .10 * down
        c = ramp(mat, v); c = c + (half ** 60)[..., None] * 1.6 + step(.90, .955, nx * -.42 + ny * -.60 + nz * .68)[..., None] * .55
        glow = ramp(mat, v + .1) * (caust ** 2)[..., None] * .35
    elif kind == 'glow':
        fl = noise(13, 5, 1, .7); v = .30 + .52 * np.clip(d / max(top, 1), 0, 1) ** .8 + .30 * np.clip(key, 0, 1) + (fl - .5) * .30
        if core in ('flame', 'match', 'sunrise'): v += .10 * down - .04
        c = ramp(mat, v); glow = c * .55; c = c + (half ** 40)[..., None] * .5
    else:
        v = .02 + .80 * np.clip(key * .5 + .5, 0, 1) ** 1.7 + .30 * (.62 - away)
        if kind == 'wood': v += (WOOD - .5) * .5
        if kind == 'rock': v += (ROCK - .5) * .35 + (GRAIN - .5) * .16
        if kind == 'soft': v += CLOTH * .018 + (GRAIN - .5) * .07
        if kind == 'leaf': v += (noise(8, 14) - .5) * .14
        c = ramp(mat, v)
        gloss = {'shiny': (60, 1.1), 'leaf': (22, .30), 'cream': (30, .35), 'soft': (12, .10), 'wood': (20, .18), 'rock': (14, .10), 'facet': (24, .4), 'dark': (40, .7)}.get(kind, (36, .55))
        c = c + (half ** gloss[0])[..., None] * gloss[1]
        if kind == 'shiny': c = c + step(.905, .95, nx * -.45 + ny * -.62 + nz * .65)[..., None] * .35
    c = c + RAMP[typ][3] * (bounce ** 2.2 * step(0, 6, d))[..., None] * (.42 if kind != 'glow' else .1)
    c = c * (1 - edge * (.86 if kind != 'glow' else .62))[..., None]
    c = c + RAMP[typ][3] * (edge * .10)[..., None]
    return c, glow

def kind_of(paint, core, typ, w):
    m = paint[5:-1] if paint.startswith('url') else None
    if m == 'g' or m == 's': return m, 'metal'
    if m == 'w': return m, 'wood'
    if m == 'c': return m, 'cream'
    if m == 'k': return m, 'dark'
    if m == 'r': return m, 'shiny'
    if m == 'l': return m, 'leaf'
    own = OWN.get(core)
    if own == 'r' and typ == 'fire': own = {'heart': 'pink', 'hands': 'pink', 'jaws': 'pink', 'grim': 'yolk'}.get(core, 'violet')
    if own == 'yolk' and typ == 'electric': own = None
    if own == 'w' and typ == 'rock' and core == 'rope': own = None
    if core in GLOWS or (typ == 'electric' and core in ('horn', 'wave', 'swirl', 'gear', 'claw')): return own or typ, 'glow'
    if core in GLASS and typ != 'rock': return typ, 'glass'
    if core == 'swirl' and typ != 'rock': return typ, 'glass'
    if core in FACETS: return own or typ, 'facet'
    if core in ('leaf', 'branch'): return typ, 'leaf'
    if core in ('rope', 'door'): return own or typ, 'wood'
    if own: return own, 'soft' if core in SOFT else 'shiny'
    if typ == 'metal': return typ, 'metal'
    if core in ('gear', 'nut', 'wrench', 'key', 'coin', 'plate', 'coil', 'anchor', 'shield', 'sword', 'clock', 'lamp', 'bell', 'trumpet', 'crown'): return typ, 'shiny'
    if core in SOFT: return own or typ, 'soft'
    if core in SHINY: return own or typ, 'shiny'
    return typ, 'soft' if typ in ('normal', 'rock') else 'shiny'

def away_of(m):
    ys, xs = np.nonzero(m > .5); return np.clip((yy - ys.min()) / max(1, np.ptp(ys)), 0, 1)

@lru_cache(None)
def thing(core, typ, name=None):
    """The painted thing alone: premultiplied nothing, colour + alpha, and its glow."""
    img = np.zeros((N, N, 4), np.float32); em = np.zeros((N, N, 3), np.float32)
    ls = leaves(name or 'core-' + core)
    lines = np.zeros((N, N), np.float32)
    last = None
    for i, (a, mask) in enumerate(ls):
        fill, stroke, w = a['fill'], a['stroke'], a['w']
        solid = fill if fill.startswith('url') else stroke if stroke.startswith('url') and fill == 'none' else None
        if fill == 'none' and stroke == 'none': continue
        if solid:
            m = mask
            if fill == 'none': m = nd.grey_dilation(m, footprint=DISC)   # a tube brings its own dark contour
            mat, kind = kind_of(solid, core, typ, w)
            c, g = body(m, kind, mat, typ, core)
            if kind == 'facet':
                cut = np.zeros((N, N), np.float32)
                for b, mk in ls[i + 1:]:
                    if b['stroke'] == '#1a0f12' and b['fill'] == 'none' and b['w'] < 3: cut = np.maximum(cut, mk)
                    elif b['fill'] in ('#fff', '#1a0510'): cut = np.maximum(cut, np.clip(mk - nd.minimum_filter(mk, 3), 0, 1))
                lab, cnt = nd.label((m > .5) & (cut < .3))
                if cnt > 1:
                    cy, cx = nd.center_of_mass(m)
                    _, near = nd.distance_transform_edt(lab == 0, return_indices=True); lab = lab[near[0], near[1]]
                    tone = np.zeros(cnt + 1, np.float32)
                    for q, (py, px) in enumerate(nd.center_of_mass(m, lab, range(1, cnt + 1)), 1):
                        if py == py: tone[q] = np.clip(.50 - (px - cx) / 52 - (py - cy) / 95, .08, .95)
                    ft = tone[lab]; inner = ramp(mat, ft * .95 - (away_of(m) - .5) * .3 + (ROCK - .5) * (.12 if core == 'crystal' else .34) + (.12 if core == 'crystal' else 0))
                    c = mix(c, inner, .86 * step(2, 7, nd.distance_transform_edt(m > .5)))
                    ridge = blur(np.clip(cut, 0, 1), 1.0); c = c + RAMP[mat][4] * (ridge * .55)[..., None]
            # it throws a shadow on what is already there
            if img[..., 3].any():
                sh = blur(nd.shift(m, (6, 4)), 5) * .62; sh = np.maximum(sh, blur(m, 3.5) * .55)
                img[..., :3] *= (1 - sh * (1 - m))[..., None]; em *= (1 - sh)[..., None]
            over(img, c, m); em = em * (1 - m[..., None]) + g * m[..., None]; last = m
        elif fill == '#fff3a8':       # the white heat inside a flame
            hot = blur(mask, 3.5) * step(0, 9, nd.distance_transform_edt(mask > .5)) if mask.any() else mask
            col = mix(np.broadcast_to(lin(hexc('#ffc53a')), (N, N, 3)), np.broadcast_to(lin(hexc('#fffce0')), (N, N, 3)), step(2, 20, nd.distance_transform_edt(mask > .5)))
            over(img, col, np.clip(hot * 1.05, 0, 1)); em += col * hot[..., None] * .7
        elif fill in ('#fff', '#1a0510'): continue   # painted light of the flat drawing: the body has its own now
        elif stroke == '#1a0f12':
            nxt = ls[i + 1][0] if i + 1 < len(ls) else None
            if nxt and nxt['stroke'].startswith('url') and nxt['fill'] == 'none' and w > nxt['w']: continue
            if w >= 5.5 or (nxt and nxt['stroke'].startswith('url') and nxt['fill'] == 'none' and w > nxt['w']):
                over(img, np.broadcast_to(lin(hexc('#140a10')), (N, N, 3)), mask)
                continue
            if core in FACETS: continue
            on = np.minimum(mask * a['o'], 1)
            alpha = img[..., 3] > .5
            if (mask[~alpha].sum() > mask.sum() * .6): over(img, np.broadcast_to(lin(hexc('#140a10')), (N, N, 3)), on); continue
            lip = np.clip(nd.shift(on, (2.2, 1.6)) - on, 0, 1) * alpha
            img[..., :3] = img[..., :3] * (1 - on * .80)[..., None] + RAMP[typ][4] * (lip * .20)[..., None]
        elif stroke in ('#fff',):
            over(img, np.ones(3, np.float32) * 2.4, blur(mask, .8) * a['o'] * .75)
        elif stroke == '#fff3a8' or fill == '#fff3a8': pass
        else: over(img, lin(hexc(fill if fill != 'none' else stroke)) if (fill if fill != 'none' else stroke).startswith('#') else np.ones(3), mask * a['o'])
    return img, em

@lru_cache(None)
def ground(typ):
    dark, base, heart, second = GROUND[typ]
    r = np.hypot((xx - 128) / 128, (yy - 122) / 128); s = sum(map(ord, typ))
    n1 = noise(s, 3); n2 = noise(s + 1, 3); w1 = warp(noise(s + 2, 4), (n1 - .5) * 90, (n2 - .5) * 90)
    c = mix(np.broadcast_to(base, (N, N, 3)), np.broadcast_to(second, (N, N, 3)), step(.35, .75, n1) * .75)
    c = mix(c, np.broadcast_to(heart, (N, N, 3)), np.clip(np.exp(-(r / .52) ** 2) * (.55 + .9 * (w1 - .3)), 0, 1))
    c = c * (.55 + .95 * w1)[..., None]
    lt = RAMP[typ][3]; hot = RAMP[typ][4]
    if typ == 'fire':
        f = warp(noise(s + 3, 5, 1.2, .5), (n1 - .5) * 70, (n2 - .5) * 30); tong = step(.52, .80, f + (yy / N - .55) * .55)
        c = c + RAMP[typ][2] * (tong * .50)[..., None] + lt * (step(.72, .95, f + (yy / N - .6) * .5) * .5)[..., None]
    if typ == 'water':
        q = 1 - np.abs(w1 * 2 - 1); q2 = 1 - np.abs(warp(noise(s + 4, 6), (n2 - .5) * 80, (n1 - .5) * 80) * 2 - 1)
        c = c + lt * ((q ** 14 * .4 + q2 ** 18 * .35) * (1.1 - yy / N))[..., None]
    if typ == 'electric':
        for q, z in ((3, .8), (4, .5)):
            a = 1 - np.abs(warp(noise(s + q, 3, octaves=5), (noise(s + 8, 14) - .5) * 26, (noise(s + 9, 14) - .5) * 26) * 2 - 1)
            c = c + lin(hexc('#c9b0ff')) * (a ** 60 * z + a ** 12 * .10)[..., None]
    if typ == 'rock':
        g = np.random.default_rng(s); pts = g.random((26, 2)) * N; ds = np.sort(np.stack([np.hypot(yy + (n1 - .5) * 26 - p[0], xx + (n2 - .5) * 26 - p[1]) for p in pts]), 0)
        cr = np.exp(-((ds[1] - ds[0]) / 2.6) ** 2); c = c * (.78 + .5 * noise(s + 5, 20))[..., None] * (1 - cr * .75)[..., None] + lt * (nd.shift(cr, (2.5, 2)) * .10)[..., None]
    if typ == 'wind':
        st = noise(s + 3, 3, .8, 6); st = warp(st, 0 * xx, 26 * np.sin(xx / 42) + (n1 - .5) * 50); c = c + lt * (step(.56, .82, st) * .42)[..., None]
    if typ == 'metal':
        c = c * (.72 + .56 * noise(s + 3, 3, .5, 40))[..., None]
        u = xx / 30; v = yy / 26; o = (np.floor(v).astype(int) % 2) * .5; fx = np.abs((u + o) % 1 - .5); fy = np.abs(v % 1 - .5)
        c = c + lt * (np.exp(-((np.minimum(.5 - fx, .5 - fy)) / .045) ** 2) * .035)[..., None]
    if typ in ('grass', 'normal'):
        g = np.random.default_rng(s)
        for _ in range(15):
            px, py, pr = g.random() * N, g.random() * N, 8 + g.random() * 20; e = np.hypot(xx - px, yy - py)
            if typ == 'grass':
                an = g.random() * 6.28; a1 = (xx - px) * np.cos(an) + (yy - py) * np.sin(an); b1 = -(xx - px) * np.sin(an) + (yy - py) * np.cos(an)
                e = np.sqrt((a1 / 1.7) ** 2 + (b1 * 1.5 * (1 + .5 * a1 / pr / 1.7)) ** 2)
            c = c + lt * ((1 - step(pr * .8, pr, e)) * (.035 + .07 * g.random()) + np.exp(-((e - pr * .9) / 2) ** 2) * .03)[..., None]
    g = np.random.default_rng(s + 77)
    for _ in range(16):
        px, py, z = g.random() * N, g.random() * N, .8 + g.random() * 1.7; e = (xx - px) ** 2 + (yy - py) ** 2
        c = c + hot * (np.exp(-e / (z * z * 2)) * .8 + np.exp(-e / (z * z * 40)) * .10)[..., None]
    vig = 1 - .80 * step(.55, 1.38, r)
    return mix(np.broadcast_to(dark, (N, N, 3)), c, vig).astype(np.float32)

def place(img, x, y, s):
    """Puts a 256 square drawn round its middle at x,y (in 64ths) in size s."""
    big = img if s <= .999 else img
    if s < .62: big = blur(img, .5 / s * .55)
    m = [[1 / s, 0], [0, 1 / s]]; off = [128 - y * 4 / s, 128 - x * 4 / s]
    return np.stack([nd.affine_transform(big[..., k], m, off, order=1, mode='constant') for k in range(big.shape[2])], -1)

def light_layer(name, typ, room):
    """A frame: strokes of light."""
    out = np.zeros((N, N, 3), np.float32)
    for a, mask in leaves(name):
        c = a['fill'] if a['fill'] != 'none' else a['stroke']
        col = RAMP[typ][3] if c == '#light' else RAMP[typ][2] if c == '#mid' else lin(hexc(c))
        tex = .55 + .9 * noise(21, 7); d = nd.distance_transform_edt(mask > .5); core = step(1.5, 8, d)
        fall = mask * tex * (.62 + .5 * core)
        out = np.maximum(out, col * (fall * a['o'] * 1.05)[..., None] + (np.ones(3) - col) * (mask * core * a['o'] * .22)[..., None])
    return place(out, 32, 32, room)

def picture(key):
    typ, frame, core, room = key.split('/'); room = float(room); f = FR[frame]
    c = ground(typ).copy()
    back = light_layer('back-' + frame, typ, room)
    c = c + back + blur(back, 7) * .9
    img = np.zeros((N, N, 4), np.float32); em = np.zeros((N, N, 3), np.float32)
    T, E = thing(core, typ)
    for p in f['at']:
        s = (p[2] if len(p) > 2 else f.get('scale', .85)) * room * 1.06; x = 32 + (p[0] - 32) * room; y = 32 + (p[1] - 32) * room
        pre = np.concatenate([T[..., :3] * T[..., 3:4], T[..., 3:4], E * T[..., 3:4]], -1); q = place(pre, x, y, s)
        a = q[..., 3:4]
        if img[..., 3].any():
            sh = blur(nd.shift(a[..., 0], (6, 3)), 6) * .6; img[..., :3] *= (1 - sh)[..., None]
        img[..., :3] = img[..., :3] * (1 - a) + q[..., :3]; img[..., 3:4] = img[..., 3:4] * (1 - a) + a; em = em * (1 - a) + q[..., 4:7]
    a = img[..., 3]
    halo = blur(a, 15); c = c + GROUND[typ][2] * (halo * .65)[..., None] + RAMP[typ][3] * (blur(a, 7) * .16)[..., None]
    sh = blur(nd.shift(a, (11, 5)), 8) * .72; c = c * (1 - sh)[..., None]
    tight = blur(a, 2.6); c = c * (1 - np.clip(tight * 1.35, 0, 1) * .82)[..., None]
    c = c * (1 - a[..., None]) + img[..., :3]
    c = c + blur(em, 5) * .75 + blur(em, 16) * .75
    if 'front-' + frame in IDX:
        solid = frame in ('drain', 'grow', 'twin', 'growfan')
        if solid:
            name = 'front-' + frame
            mat = 'r' if frame == 'drain' else 'g'; m = leaves(name)[0][1]; m = np.maximum(m, nd.grey_dilation(m, 5)); col, _ = body(m, 'shiny' if mat == 'r' else 'metal', mat, typ, 'front')
            q = place(np.concatenate([col * m[..., None], m[..., None]], -1), 32, 32, room); qa = q[..., 3:4]
            c = c * (1 - blur(nd.shift(qa[..., 0], (4, 2)), 4) * .75)[..., None] * (1 - qa) + q[..., :3]
        else:
            fr = light_layer('front-' + frame, typ, room); m = np.clip(sum(place(k[1][..., None], 32, 32, room)[..., 0] for k in leaves('front-' + frame)), 0, 1)
            c = c * (1 - np.clip(blur(nd.grey_dilation(m, 5), 2.2), 0, 1) * .70)[..., None]
            c = c + fr * 1.25 + blur(fr, 5) * .8
    # bloom, a touch of film
    c = c + blur(np.clip(c - .85, 0, 3), 6) * .55
    c = c * (1 + .10 * (GRAIN - .5))[..., None]
    c = 1 - np.exp(-c * 1.42); c = c * 1.10
    g = c @ np.array([.3, .6, .1], np.float32); c = g[..., None] + (c - g[..., None]) * 1.12
    return Image.fromarray((srgb(c) * 255 + .5).astype(np.uint8)).resize((128, 128), Image.LANCZOS)

if __name__ == '__main__':
    keys = json.load(open(sys.argv[2])); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
    keys.sort(key=lambda k: (k.split('/')[0], k.split('/')[2]))
    with Pool(4) as pool: pics = pool.map(picture, keys, 8)
    if len(sys.argv) > 4:
        cols = 14; W = Image.new('RGB', (cols * 134 + 6, (len(pics) + cols - 1) // cols * 134 + 6), '#141c28')
        for i, p in enumerate(pics): W.paste(p, (6 + i % cols * 134, 6 + i // cols * 134))
        W.save(sys.argv[4])
    SIDE = 5; place_of = {}
    for i in range(0, len(pics), SIDE * SIDE):
        sheet = Image.new('RGB', (SIDE * 128, SIDE * 128))
        for j, p in enumerate(pics[i:i + SIDE * SIDE]): sheet.paste(p, (j % SIDE * 128, j // SIDE * 128)); place_of[keys[i + j]] = i + j
        sheet.save(f'{out}/icons-{i // (SIDE * SIDE):02d}.webp', quality=84, method=6)
    json.dump(place_of, open(out + '/places.json', 'w'), separators=(',', ':'), sort_keys=True)
    print(len(pics), 'pictures')
