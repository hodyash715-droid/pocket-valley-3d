"""Hand-keyed extra clips, authored in Blender on top of each creature's own idle pose.
   blob  -> 'Spit'  (squash, then stretch and lob: ranged attacks)
   big   -> 'Cast'  (rear back with both arms raised, then thrust forward: ranged attacks)
Usage: python author.py <asset> <rig> <out.glb> [save.blend]"""
import sys, math; sys.path.insert(0,'/home/user/bl')
import bpy
from mathutils import Matrix, Vector, Quaternion
from common import *
asset, rig, out = sys.argv[1], sys.argv[2], sys.argv[3]
blend = sys.argv[4] if len(sys.argv)>4 else None
reset(); sc=bpy.context.scene; sc.render.fps=24
objs=import_glb(MODELS+asset+'.glb'); arm=armature(objs)
P=arm.pose.bones
for pb in P: pb.rotation_mode='QUATERNION'
idle_name='Idle'
set_action(arm, idle_name, 0)
bpy.context.view_layer.update()
BASE={pb.name:pb.matrix_basis.copy() for pb in P}

def upd(): bpy.context.view_layer.update()
def to_base():
    for pb in P: pb.matrix_basis=BASE[pb.name].copy()
    upd()
def rot(name, axis, deg):
    """Rotate a bone about an armature-space axis through its head, on top of its current pose."""
    pb=P[name]; h=pb.head.copy()
    R=Matrix.Rotation(math.radians(deg),4,Vector(axis))
    pb.matrix=Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ pb.matrix; upd()
def move(name, vec):
    pb=P[name]; pb.matrix=Matrix.Translation(Vector(vec)) @ pb.matrix; upd()
def aim(name, direction, amount=1.0):
    """Swing a bone so it points along an armature-space direction."""
    pb=P[name]; cur=(pb.tail-pb.head).normalized(); q=cur.rotation_difference(Vector(direction).normalized())
    q=Quaternion().slerp(q, amount); h=pb.head.copy()
    pb.matrix=Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ pb.matrix; upd()
def squash(name, along, across):
    pb=P[name]; s=pb.scale; pb.scale=(s.x*across, s.y*along, s.z*across); upd()

arm.animation_data.action=None
last={}
def key(frame):
    for pb in P:
        q=pb.rotation_quaternion.copy()
        if pb.name in last and last[pb.name].dot(q)<0: q.negate(); pb.rotation_quaternion=q
        last[pb.name]=q.copy()
        pb.keyframe_insert('location',frame=frame); pb.keyframe_insert('rotation_quaternion',frame=frame); pb.keyframe_insert('scale',frame=frame)

X=(1,0,0)
if rig=='blob':
    name='Spit'; act=bpy.data.actions.new(name); arm.animation_data.action=act
    to_base(); key(0)
    # anticipation: sink and lean back, cheeks out
    to_base(); move('Head',(0,0.05,-0.10)); rot('Head',X,-20); squash('Head',0.84,1.12); rot('Head3',X,-12); key(5)
    # release: snap forward and up, stretched
    to_base(); move('Body',(0,0,0.10)); move('Head',(0,-0.30,0.16)); rot('Head',X,20); squash('Head',1.16,0.92); rot('Head3',X,10); key(8)
    # follow through
    to_base(); move('Head',(0,-0.12,0.02)); rot('Head',X,10); squash('Head',0.95,1.04); rot('Head3',X,-6); key(11)
    to_base(); move('Head',(0,0.02,-0.02)); rot('Head',X,-3); squash('Head',1.02,0.99); key(14)
    to_base(); key(17)
else:
    name='Cast'; act=bpy.data.actions.new(name); arm.animation_data.action=act
    to_base(); key(0)
    # wind-up: rear back, both arms swing up and behind the head
    to_base(); move('Body',(0,0.04,-0.05)); rot('Abdomen',X,-12); rot('Torso',X,-12); rot('Head',X,-10)
    for s,sx in (('L',1),('R',-1)):
        aim('UpperArm.'+s,(sx*0.55,0.45,0.75)); aim('LowerArm.'+s,(sx*0.05,0.55,0.85))
    key(6)
    # thrust: whole upper body snaps forward, arms shoot out
    to_base(); move('Body',(0,-0.10,-0.08)); rot('Abdomen',X,11); rot('Torso',X,11); rot('Head',X,-16)
    for s,sx in (('L',1),('R',-1)):
        aim('UpperArm.'+s,(sx*0.30,-1.0,0.05)); aim('LowerArm.'+s,(sx*-0.02,-1.0,0.12))
    key(10)
    # hold with a little recoil
    to_base(); move('Body',(0,-0.07,-0.06)); rot('Abdomen',X,8); rot('Torso',X,8); rot('Head',X,-12)
    for s,sx in (('L',1),('R',-1)):
        aim('UpperArm.'+s,(sx*0.36,-1.0,0.12)); aim('LowerArm.'+s,(sx*0.02,-1.0,0.2))
    key(14)
    to_base(); key(21)
act.use_fake_user=True
print('authored', name, 'on', asset)
if blend: bpy.ops.wm.save_as_mainfile(filepath=blend)
# export only this clip
arm.animation_data.action=None
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
for a in list(bpy.data.actions):
    if a is not act: bpy.data.actions.remove(a)
for pb in P: pb.matrix_basis=Matrix.Identity(4)
tr=arm.animation_data.nla_tracks.new(); tr.name=name
st=tr.strips.new(name,0,act); st.name=name
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=True,
    export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True, export_skins=True, export_apply=False)
