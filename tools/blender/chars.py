import sys, os, json, re
sys.path.insert(0, '/home/user/bl')
import bpy, numpy as np
from common import *
SRC = '/home/user/assets-src/KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/'
FILES = {'rogue':'Rogue.glb','rogue-hooded':'Rogue_Hooded.glb','knight':'Knight.glb','mage':'Mage.glb','barbarian':'Barbarian.glb'}
COMMON = [('rogue',0,0),('mage',0,0),('knight',0,0),('rogue-hooded',0,1),('barbarian',0,0),('mage',1,1),('rogue',0,1),('barbarian',1,0)]
def hash_id(s):
    h = 2166136261
    for ch in s:
        h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return h
def pick(n):
    i = n['id']; role = n['role']
    if n.get('player'): return ('rogue',0,0,True)
    if i in ('leader-brockton','cup-tessa'): return ('barbarian',1,1,False)
    if i in ('warden-nilo','cup-nilo'): return ('mage',1,1,False)
    if i in ('warden-sol','cup-sol'): return ('knight',0,1,False)
    if i == 'cup-kai': return ('rogue-hooded',0,1,False)
    if i == 'cup-oriel': return ('mage',0,1,False)
    if i == 'cup-steward': return ('knight',1,1,False)
    if 'guard' in i: return ('knight',1,1,False)
    if role == 'professor': return ('mage',1,1,False)
    if role == 'rival': return ('rogue-hooded',0,1,False)
    if role == 'nurse': return ('mage',0,0,False)
    if role == 'merchant': return ('barbarian',0,0,False)
    if role == 'gym-leader': return ('knight',1,1,False)
    if i.startswith('kai'): return ('rogue-hooded',0,1,False)
    b,h,c = COMMON[hash_id(i) % len(COMMON)]
    return (b,h,c,False)
def shade(c,f):
    return (min(255,round(((c>>16)&255)*f))<<16)|(min(255,round(((c>>8)&255)*f))<<8)|min(255,round((c&255)*f))
def repaint(px, cell, color):
    H, W = px.shape[:2]; cw = W//8; ch = H//4
    x0 = cell[0]*cw; ytop = cell[1]*ch
    y0 = H-(ytop+ch); 
    reg = px[y0:y0+ch, x0:x0+cw, :3]*255.0
    lum = reg[...,0]*0.3+reg[...,1]*0.59+reg[...,2]*0.11
    mean = max(1.0, lum.mean())
    f = 0.25+0.75*(lum/mean)
    rgb = np.array([(color>>16)&255,(color>>8)&255,color&255],dtype=np.float32)
    px[y0:y0+ch, x0:x0+cw, :3] = np.minimum(255.0, rgb[None,None,:]*f[...,None])/255.0
KEEP = re.compile(r'^(Rogue|Knight|Mage|Barbarian)_(ArmLeft|ArmRight|Body|Head|Head_Hooded|LegLeft|LegRight|Cape|Hat|Helmet)$')
npcs = json.load(open('/home/user/bl/npcs.json'))
npcs = [{'id':'player','player':True,'role':'player','shirtColor':0xe9a23b,'hatColor':0x2f8a5a,'hairColor':0x221d1a}] + [n for n in npcs if n['role']!='legend']
only = sys.argv[1:]
mode = 'bust'
out = '/home/user/bl/out/chars'; os.makedirs(out, exist_ok=True)
for n in npcs:
    if only and n['id'] not in only: continue
    body, hat, cape, original = pick(n)
    reset()
    objs = import_glb(SRC+FILES[body])
    arm = armature(objs)
    for o in objs:
        if o.type != 'MESH': continue
        if not KEEP.match(o.name): o.hide_render = True; continue
        if re.search(r'_(Hat|Helmet)$', o.name): o.hide_render = not hat
        if re.search(r'_Cape$', o.name): o.hide_render = not cape
    if not original:
        img = next(i for i in bpy.data.images if 'texture' in i.name)
        W,H = img.size
        px = np.empty(W*H*4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(H,W,4)
        trim = n['hatColor'] if n.get('hatColor') is not None else shade(n['shirtColor'],0.72)
        repaint(px,(1,0),n['hairColor']); repaint(px,(0,1),n['shirtColor']); repaint(px,(1,1),trim)
        img.pixels.foreach_set(px.ravel()); img.update()
    set_action(arm, 'Idle', 12)
    sc = setup_render(256, 96)
    set_world()
    cam = add_camera(85)
    pts = world_coords(objs)
    chest = (arm.matrix_world @ arm.pose.bones['chest'].head).z
    headz = (arm.matrix_world @ arm.pose.bones['head'].head).z
    cut = chest + (headz-chest)*0.15
    bust = [p for p in pts if p.z > cut and abs(p.x) < 0.75]
    frame_camera(cam, bust, 22, 5, 1.03)
    aim_light('key', 3.4, (1.0,0.95,0.86), (0.55,-0.75,0.85))
    aim_light('fill', 1.0, (0.75,0.85,1.0), (-0.9,-0.5,0.25), 0.9)
    aim_light('rim', 2.4, (0.9,0.95,1.0), (-0.35,0.9,0.55), 0.2)
    sc.render.filepath = f'{out}/{n["id"]}.png'
    bpy.ops.render.render(write_still=True)
    print('done', n['id'], body, hat, cape)
