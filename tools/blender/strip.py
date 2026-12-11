"""Filmstrip check: python strip.py file.blend|file.glb outprefix clip1,clip2 [frames_per_clip] [az]"""
import sys, os; sys.path.insert(0,'/home/user/bl')
import bpy
from common import *
src, outp, clips = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
n = int(sys.argv[4]) if len(sys.argv)>4 else 6
az = float(sys.argv[5]) if len(sys.argv)>5 else 35
if src.endswith('.blend'):
    bpy.ops.wm.open_mainfile(filepath=src); objs=list(bpy.data.objects)
else:
    reset(); objs=import_glb(src)
arm=armature(objs)
if arm.animation_data:
    for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
sc=setup_render(200,24); set_world(strength=0.7)
cam=add_camera(60)
aim_light('key',3.4,(1,0.95,0.86),(0.55,-0.75,0.85)); aim_light('fill',1.0,(0.75,0.85,1),(-0.9,-0.5,0.25),0.9)
allpts=[]; plan=[]
for c in clips:
    act=bpy.data.actions[c]; end=act.frame_range[1]
    for i in range(n):
        f=round(end*i/(n-1)); plan.append((c,i,f))
        set_action(arm,c,f); allpts+=world_coords(objs)[::7]
frame_camera(cam,allpts,az,12,1.02)
os.makedirs(os.path.dirname(outp),exist_ok=True)
for c,i,f in plan:
    set_action(arm,c,f)
    sc.render.filepath=f'{outp}_{clips.index(c):02d}_{i:02d}.png'
    bpy.ops.render.render(write_still=True)
print('ok')
