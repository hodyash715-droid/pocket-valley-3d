"""Impkin (Flying/Demon) ships with one clip. Its rig is the dragon's core + wings and the ghost's arms,
so the missing clips are baked onto it bone by bone from those two siblings."""
import sys; sys.path.insert(0,'/home/user/bl')
import bpy
from common import *
SRC='/home/user/assets-src/monsters/Flying/glTF/'
CLIPS=['Death','Fast_Flying','Headbutt','HitReact','Punch','Yes']
ARM_KEYS=('Shoulder','UpperArm','LowerArm','Middle','Pinky','Index','Thumb')
reset()
sc=bpy.context.scene; sc.render.fps=24

def load(name):
    before=set(bpy.data.actions)
    objs=import_glb(SRC+name+'.gltf')
    acts={a.name.split('.')[0]:a for a in bpy.data.actions if a not in before}
    return objs, armature(objs), acts

d_objs,d_arm,d_acts=load('Demon')
g_objs,g_arm,g_acts=load('Dragon')
h_objs,h_arm,h_acts=load('Ghost')
print('demon acts',list(d_acts),'dragon',list(g_acts),'ghost',list(h_acts))

def assign(arm, act):
    if arm.animation_data is None: arm.animation_data_create()
    arm.animation_data.action=act
    if act is not None:
        try:
            if act.slots: arm.animation_data.action_slot=act.slots[0]
        except Exception as e: print('slot',e)

for pb in d_arm.pose.bones: pb.rotation_mode='QUATERNION'
new_actions={}
for clip in CLIPS:
    src_core=g_acts[clip]; src_arms=h_acts[clip]
    end=int(round(src_core.frame_range[1]))
    assign(g_arm,src_core); assign(h_arm,src_arms)
    samples=[]
    for f in range(0,end+1):
        sc.frame_set(f)
        pose={}
        for pb in d_arm.pose.bones:
            src=h_arm if pb.name.startswith(ARM_KEYS) else g_arm
            spb=src.pose.bones.get(pb.name)
            if spb is None: continue
            loc,rot,scl=spb.matrix_basis.decompose()
            pose[pb.name]=(loc.copy(),rot.copy(),scl.copy())
        samples.append(pose)
    act=bpy.data.actions.new(clip+'_Impkin')
    assign(d_arm,act)
    last={}
    for f,pose in enumerate(samples):
        for name,(loc,rot,scl) in pose.items():
            pb=d_arm.pose.bones[name]
            if name in last and last[name].dot(rot)<0: rot.negate()
            last[name]=rot.copy()
            pb.location=loc; pb.rotation_quaternion=rot; pb.scale=scl
            pb.keyframe_insert('location',frame=f); pb.keyframe_insert('rotation_quaternion',frame=f); pb.keyframe_insert('scale',frame=f)
    new_actions[clip]=act
    print('baked',clip,end)

# drop the donors
for o in g_objs+h_objs: bpy.data.objects.remove(o,do_unlink=True)
for a in list(g_acts.values())+list(h_acts.values()): bpy.data.actions.remove(a)
for clip,act in new_actions.items(): act.name=clip
idle=d_acts['Flying_Idle']
# every clip on its own NLA track so the exporter writes them all
assign(d_arm,None)
for pb in d_arm.pose.bones: pb.location=(0,0,0); pb.rotation_quaternion=(1,0,0,0); pb.scale=(1,1,1)
for act in [idle]+list(new_actions.values()):
    act.use_fake_user=True
    tr=d_arm.animation_data.nla_tracks.new(); tr.name=act.name
    st=tr.strips.new(act.name,0,act); st.name=act.name
    tr.mute=True
bpy.ops.wm.save_as_mainfile(filepath='/home/user/bl/blend/impkin-animations.blend')
for o in bpy.data.objects: o.select_set(o in d_objs or o is d_arm)
bpy.ops.export_scene.gltf(filepath='/home/user/bl/out/demon/Demon.glb', export_format='GLB', use_selection=True,
    export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True,
    export_skins=True, export_apply=False)
print('exported', [a.name for a in bpy.data.actions])
