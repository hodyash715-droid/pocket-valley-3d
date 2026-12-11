import sys, os
sys.path.insert(0, '/home/user/bl')
import bpy
from common import *
only = sys.argv[1:] 
out = '/home/user/bl/out/portraits'; os.makedirs(out, exist_ok=True)
IDLE = {'blob':('Idle',6),'big':('Idle',6),'flying':('Flying_Idle',4)}
for sid,(asset,rig) in LOOKS.items():
    if only and sid not in only: continue
    reset()
    objs = import_glb(MODELS+asset+'.glb')
    arm = armature(objs)
    name, fr = IDLE[rig]
    set_action(arm, name, fr)
    sc = setup_render(320, 96)
    set_world()
    cam = add_camera(80)
    pts = world_coords(objs)
    frame_camera(cam, pts, 26, 9, 1.06)
    aim_light('key', 3.6, (1.0,0.95,0.86), (0.55,-0.75,0.85))
    aim_light('fill', 1.0, (0.75,0.85,1.0), (-0.9,-0.5,0.25), 0.9)
    aim_light('rim', 2.6, (0.9,0.95,1.0), (-0.35,0.9,0.55), 0.2)
    sc.render.filepath = f'{out}/{sid}.png'
    bpy.ops.render.render(write_still=True)
    print('done', sid)
