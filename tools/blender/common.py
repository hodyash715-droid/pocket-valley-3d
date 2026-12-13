import bpy, math
from mathutils import Vector, Euler

LOOKS = {
 'sproutling':('mon-blob-cactoro','blob'),'floradon':('mon-big-cactoro','big'),'emberkit':('mon-flying-dragon','flying'),
 'pyrodrake':('mon-flying-dragon-evolved','flying'),'aquashell':('mon-blob-fish','blob'),'tidaltort':('mon-big-fish','big'),
 'breezeling':('mon-blob-pigeon','blob'),'galeplume':('mon-flying-pigeon','flying'),'acornip':('mon-blob-orc','blob'),
 'oakquill':('mon-big-orc','big'),'mossbug':('mon-blob-mushnub','blob'),'shroomshell':('mon-blob-mushnub-evolved','blob'),
 'sparkmouse':('mon-flying-armabee','flying'),'lumimoth':('mon-flying-armabee-evolved','flying'),'ripploon':('mon-blob-yeti','blob'),
 'brinewal':('mon-big-yeti','big'),'cinderpup':('mon-flying-demon','flying'),'magmaboar':('mon-big-demon','big'),
 'pebblor':('mon-blob-greenblob','blob'),'bouldillo':('mon-blob-greenspikyblob','blob'),'granitox':('mon-big-orc-skull','big'),
 'voltpaca':('mon-flying-alpaking-evolved','flying'),'zephyray':('mon-flying-squidle','flying'),'cactoad':('mon-big-frog','big'),
 'wispflame':('mon-flying-ghost','flying'),'shockeel':('mon-big-birb','big'),'crystalynx':('mon-flying-hywirl','flying'),
 'nimbuluma':('mon-flying-tribal','flying'),
 'saguardian':('mon-big-cactoro-final','big'),'solardrake':('mon-flying-dragon-final','flying'),'leviajaw':('mon-big-fish-final','big'),
 'kingcap':('mon-big-mushroomking','big'),'hushlet':('mon-blob-ninja','blob'),'hushblade':('mon-big-ninja','big'),
 'curlbud':('mon-blob-alien','blob'),'vinewhorl':('mon-big-alien','big'),'voltuno':('mon-flying-alpaking','flying'),
 'zapnib':('mon-blob-birb','blob'),'flapkin':('mon-flying-goleling','flying'),'flapking':('mon-flying-goleling-evolved','flying'),
 'grimwick':('mon-flying-ghost-skull','flying'),'beadwing':('mon-flying-glub','flying'),'totemwing':('mon-flying-glub-evolved','flying'),
 'tempestrel':('mon-evo-tempestrel','flying'),'duskreaver':('mon-evo-duskreaver','big'),'thundrone':('mon-evo-thundrone','flying'),'frostitan':('mon-evo-frostitan','big'),'infernarch':('mon-evo-infernarch','big'),'thornolith':('mon-evo-thornolith','blob'),'whorlbloom':('mon-evo-whorlbloom','big'),'voltquin':('mon-evo-voltquin','flying'),'squallfang':('mon-evo-squallfang','big'),'zephlet':('mon-evo-zephlet','flying'),'zephyrion':('mon-evo-zephyrion','flying'),'tadbit':('mon-evo-tadbit','big'),'venoleap':('mon-evo-venoleap','big'),'flaperor':('mon-evo-flaperor','flying'),'mournblaze':('mon-evo-mournblaze','flying'),'totemarch':('mon-evo-totemarch','flying'),'shardlet':('mon-evo-shardlet','flying'),'prismarch':('mon-evo-prismarch','flying'),
 'cactitan':('mon-evo-cactitan','big'),'thornmonarch':('mon-evo-thornmonarch','big'),'solarwyrm':('mon-evo-solarwyrm','flying'),'sunsovereign':('mon-evo-sunsovereign','flying'),'tidalmaw':('mon-evo-tidalmaw','big'),'abyssking':('mon-evo-abyssking','big'),
 'cinderlord':('mon-evo-cinderlord','big'),'volcanarch':('mon-evo-volcanarch','big'),'glaciarch':('mon-evo-glaciarch','big'),'avalanchor':('mon-evo-avalanchor','big'),'stormhive':('mon-evo-stormhive','flying'),'voltempress':('mon-evo-voltempress','flying'),'cyclonis':('mon-evo-cyclonis','flying'),'stratowing':('mon-evo-stratowing','flying'),'umbrashade':('mon-evo-umbrashade','big'),'eclipsar':('mon-evo-eclipsar','big'),'tempestusk':('mon-evo-tempestusk','big'),'maelstrex':('mon-evo-maelstrex','big'),'nimbray':('mon-evo-nimbray','flying'),'aetherion':('mon-evo-aetherion','flying'),'prismagus':('mon-evo-prismagus','flying'),'diamonarch':('mon-evo-diamonarch','flying'),'voltsire':('mon-evo-voltsire','flying'),'fulgurex':('mon-evo-fulgurex','flying'),'skyperor':('mon-evo-skyperor','flying'),'aeromonarch':('mon-evo-aeromonarch','flying'),'soulpyre':('mon-evo-soulpyre','flying'),'netherblaze':('mon-evo-netherblaze','flying'),'totemlord':('mon-evo-totemlord','flying'),'monolithar':('mon-evo-monolithar','flying'),'gardenwhorl':('mon-evo-gardenwhorl','big'),'edenbloom':('mon-evo-edenbloom','big'),'toxileap':('mon-evo-toxileap','big'),'miasmaw':('mon-evo-miasmaw','big'),'thundershroom':('mon-evo-thundershroom','big'),'monsooncap':('mon-evo-monsooncap','big'),'marshking':('mon-evo-marshking','big'),'delugeon':('mon-evo-delugeon','big'),'skullwarden':('mon-evo-skullwarden','big'),'ossarok':('mon-evo-ossarok','big'),'grandcap':('mon-evo-grandcap','big'),'elderspore':('mon-evo-elderspore','big'),'spirelith':('mon-evo-spirelith','blob'),'titanolith':('mon-evo-titanolith','blob')
}
# Final forms carry no clips of their own: pose them with the clips of the stage they were built from.
CLIPS = {'mon-big-cactoro-final':'mon-big-cactoro','mon-flying-dragon-final':'mon-flying-dragon-evolved','mon-big-fish-final':'mon-big-fish',
 'mon-evo-tempestrel':'mon-flying-pigeon','mon-evo-duskreaver':'mon-big-ninja','mon-evo-thundrone':'mon-flying-armabee-evolved','mon-evo-frostitan':'mon-big-yeti','mon-evo-infernarch':'mon-big-demon','mon-evo-thornolith':'mon-blob-greenspikyblob','mon-evo-whorlbloom':'mon-big-alien','mon-evo-voltquin':'mon-flying-alpaking-evolved','mon-evo-squallfang':'mon-big-birb','mon-evo-zephlet':'mon-flying-squidle','mon-evo-zephyrion':'mon-flying-squidle','mon-evo-tadbit':'mon-big-frog','mon-evo-venoleap':'mon-big-frog','mon-evo-flaperor':'mon-flying-goleling-evolved','mon-evo-mournblaze':'mon-flying-ghost-skull','mon-evo-totemarch':'mon-flying-glub-evolved','mon-evo-shardlet':'mon-flying-hywirl','mon-evo-prismarch':'mon-flying-hywirl','mon-evo-cactitan':'mon-big-cactoro','mon-evo-thornmonarch':'mon-big-cactoro','mon-evo-solarwyrm':'mon-flying-dragon-evolved','mon-evo-sunsovereign':'mon-flying-dragon-evolved','mon-evo-tidalmaw':'mon-big-fish','mon-evo-abyssking':'mon-big-fish','mon-evo-cinderlord':'mon-big-demon','mon-evo-volcanarch':'mon-big-demon','mon-evo-glaciarch':'mon-big-yeti','mon-evo-avalanchor':'mon-big-yeti','mon-evo-stormhive':'mon-flying-armabee-evolved','mon-evo-voltempress':'mon-flying-armabee-evolved','mon-evo-cyclonis':'mon-flying-pigeon','mon-evo-stratowing':'mon-flying-pigeon','mon-evo-umbrashade':'mon-big-ninja','mon-evo-eclipsar':'mon-big-ninja','mon-evo-tempestusk':'mon-big-birb','mon-evo-maelstrex':'mon-big-birb','mon-evo-nimbray':'mon-flying-squidle','mon-evo-aetherion':'mon-flying-squidle','mon-evo-prismagus':'mon-flying-hywirl','mon-evo-diamonarch':'mon-flying-hywirl','mon-evo-voltsire':'mon-flying-alpaking-evolved','mon-evo-fulgurex':'mon-flying-alpaking-evolved','mon-evo-skyperor':'mon-flying-goleling-evolved','mon-evo-aeromonarch':'mon-flying-goleling-evolved','mon-evo-soulpyre':'mon-flying-ghost-skull','mon-evo-netherblaze':'mon-flying-ghost-skull','mon-evo-totemlord':'mon-flying-glub-evolved','mon-evo-monolithar':'mon-flying-glub-evolved','mon-evo-gardenwhorl':'mon-big-alien','mon-evo-edenbloom':'mon-big-alien','mon-evo-toxileap':'mon-big-frog','mon-evo-miasmaw':'mon-big-frog','mon-evo-thundershroom':'mon-big-mushroomking','mon-evo-monsooncap':'mon-big-mushroomking','mon-evo-marshking':'mon-big-alien','mon-evo-delugeon':'mon-big-alien','mon-evo-skullwarden':'mon-big-orc-skull','mon-evo-ossarok':'mon-big-orc-skull','mon-evo-grandcap':'mon-big-mushroomking','mon-evo-elderspore':'mon-big-mushroomking','mon-evo-spirelith':'mon-blob-greenspikyblob','mon-evo-titanolith':'mon-blob-greenspikyblob'}
MODELS = '/home/user/pv/src/assets/models/'

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def import_glb(path):
    donor = CLIPS.get(path.split('/')[-1].replace('.glb',''))
    if donor:
        for o in import_glb(MODELS+donor+'.glb'): bpy.data.objects.remove(o, do_unlink=True)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in list(new):
        if o.type == 'MESH' and o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True); new.remove(o)
    return new

def armature(objs):
    return next(o for o in objs if o.type == 'ARMATURE')

def set_action(arm, name, frame):
    act = bpy.data.actions.get(name)
    if act is None: return None
    if arm.animation_data is None: arm.animation_data_create()
    arm.animation_data.action = act
    try:
        if act.slots: arm.animation_data.action_slot = act.slots[0]
    except Exception: pass
    bpy.context.scene.frame_set(int(frame))
    return act

def world_coords(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in objs:
        if o.type != 'MESH' or o.hide_render: continue
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        mw = ev.matrix_world
        pts += [mw @ v.co for v in me.vertices]
        ev.to_mesh_clear()
    return pts

def setup_render(size=320, samples=96):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    try: sc.view_settings.look = 'None'
    except Exception: pass
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    return sc

def add_sun(name, energy, color, rot, angle=0.35):
    l = bpy.data.lights.new(name, 'SUN'); l.energy = energy; l.color = color; l.angle = angle
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = Euler(rot); return o

def aim_light(name, energy, color, direction_from, angle=0.4):
    """Sun whose light comes FROM the given direction (vector from subject towards the light)."""
    l = bpy.data.lights.new(name, 'SUN'); l.energy = energy; l.color = color; l.angle = angle
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o)
    d = Vector(direction_from).normalized()
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return o

def set_world(color=(0.75,0.82,1.0), strength=0.55):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength

def add_camera(lens=70):
    cam = bpy.data.cameras.new('cam'); cam.lens = lens
    o = bpy.data.objects.new('cam', cam); bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o; return o

def frame_camera(cam, pts, az_deg, el_deg, margin=1.08):
    """Look at subject from azimuth (0 = straight in front, model faces -Y) and elevation; fit all points."""
    az = math.radians(az_deg); el = math.radians(el_deg)
    d = Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)))  # subject -> camera
    cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    flat = [c for p in pts for c in p]
    loc, _ = cam.camera_fit_coords(dg, flat)
    c = sum(pts, Vector()) / len(pts)
    # pull back by margin along view dir
    cam.location = Vector(loc) + d * ((Vector(loc) - c).length * (margin - 1))
    bpy.context.view_layer.update()

# Mistfen Marsh families (Dec 2026): built forms posed with their source model's clips.
LOOKS.update({
 'sparkspore':('mon-evo-sparkspore','blob'),'lumicap':('mon-evo-lumicap','blob'),'stormcap':('mon-evo-stormcap','big'),
 'mirelet':('mon-evo-mirelet','blob'),'mirewade':('mon-evo-mirewade','big'),'mirelord':('mon-evo-mirelord','big'),
})
CLIPS.update({
 'mon-evo-sparkspore':'mon-blob-mushnub','mon-evo-lumicap':'mon-blob-mushnub-evolved','mon-evo-stormcap':'mon-big-mushroomking',
 'mon-evo-mirelet':'mon-blob-alien','mon-evo-mirewade':'mon-big-alien','mon-evo-mirelord':'mon-big-alien',
})
