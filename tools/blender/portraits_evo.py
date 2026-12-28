# portraits2.py id...: the small pictures of new creatures (192 px), from the finished models in evo/
import sys; sys.path.insert(0,'/home/user/tools')
import bpy; from common import *; from PIL import Image
OUT='/home/user/pocket-valley-3d/src/assets/portraits/creatures/'; rigs=dict(a.split(':') for a in sys.argv[1:])
for sid,src in rigs.items():
    reset(); bpy.ops.import_scene.gltf(filepath=f'src/{src}.glb')
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    objs=import_glb(f'evo/{sid}.glb'); set_action(armature(objs),'Idle',6)
    sc=setup_render(320,64); set_world(); cam=add_camera(80); frame_camera(cam,world_coords(objs),26,9,1.06)
    aim_light('key',3.6,(1.0,0.95,0.86),(0.55,-0.75,0.85)); aim_light('fill',1.0,(0.75,0.85,1.0),(-0.9,-0.5,0.25),0.9); aim_light('rim',2.6,(0.9,0.95,1.0),(-0.35,0.9,0.55),0.2)
    sc.render.filepath=f'/tmp/por-{sid}.png'; bpy.ops.render.render(write_still=True)
    Image.open(f'/tmp/por-{sid}.png').convert('RGBA').resize((192,192),Image.LANCZOS).save(OUT+sid+'.webp',quality=86,method=6); print('done',sid)
