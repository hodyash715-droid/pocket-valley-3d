"""Creature upgrade kit (Blender, bpy 4.2+).

A design script loads a creature's model as reference, reshapes and recolours its body, models new parts
around it with Blender's tools (splines, subdivision, solidify, bevel, skin, metaballs) and writes everything
to a JSON file. tools/models/build.mjs then merges that into the skinned GLB the game loads.

Blender space after import: x = the creature's left, -y = forward (the face), z = up.
"""
import bpy, bmesh, json, math, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

GRID = 32


def V(*a):
    return Vector(a if len(a) > 1 else a[0])


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# ----------------------------------------------------------------------------------------------- creature
class Creature:
    def __init__(self, glb):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=glb)
        self.source = os.path.basename(glb)
        self.arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        bodies = [o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups]
        bodies.sort(key=lambda o: -len(o.data.vertices))
        for o in list(bpy.data.objects):
            if o.type == 'MESH' and o not in bodies:
                bpy.data.objects.remove(o, do_unlink=True)
        self.body = bodies[0]          # the largest skinned mesh; a held weapon stays as it is
        self.extras = {}
        me, mw = self.body.data, self.body.matrix_world
        self.rest = [mw @ v.co for v in me.vertices]
        self.v = [p.copy() for p in self.rest]
        names = {g.index: g.name for g in self.body.vertex_groups}
        self.w = [{names[g.group]: g.weight for g in v.groups if g.weight > 0} for v in me.vertices]
        self.cell = [None] * len(me.vertices)
        uv = me.uv_layers.active.data
        for l in me.loops:
            u = uv[l.index].uv
            self.cell[l.vertex_index] = (min(GRID - 1, int(u.x * GRID)), min(GRID - 1, int((1 - u.y) * GRID)))
        self.polys = [tuple(p.vertices) for p in me.polygons]
        self.paint = [None] * len(me.vertices)
        self.colors, self.parts, self.rebound = {}, [], {}
        self.refresh()
        lo, hi, _ = self.bounds()
        self.size = hi - lo
        self.lo, self.hi = lo, hi

    # ---- queries
    def refresh(self):
        self.bvh = BVHTree.FromPolygons(self.v, self.polys)
        me = self.body.data
        inv = self.body.matrix_world.inverted()
        for i, v in enumerate(me.vertices):
            v.co = inv @ self.v[i]
        me.update()

    def bone(self, name):
        return self.arm.matrix_world @ self.arm.data.bones[name].head_local

    def tip(self, name):
        return self.arm.matrix_world @ self.arm.data.bones[name].tail_local

    def wsum(self, i, names):
        w = self.w[i]
        return sum(w.get(n, 0.0) for n in names)

    def pick(self, bones=None, cells=None, fn=None, min_w=0.5):
        """Indices of body vertices: mostly weighted to `bones`, painted with one of `cells`, passing fn(p, i)."""
        out = []
        for i, p in enumerate(self.v):
            if bones is not None and self.wsum(i, bones) < min_w: continue
            if cells is not None and self.cell[i] not in cells: continue
            if fn is not None and not fn(p, i): continue
            out.append(i)
        return out

    def islands(self):
        """Connected pieces of the body (horns, wings, eyes are often separate), largest first."""
        if getattr(self, '_islands', None) is None:
            parent = list(range(len(self.rest)))
            def find(a):
                while parent[a] != a:
                    parent[a] = parent[parent[a]]; a = parent[a]
                return a
            weld = {}
            for i, p in enumerate(self.rest):
                k = (round(p.x * 2000), round(p.y * 2000), round(p.z * 2000))
                if k in weld: parent[find(i)] = find(weld[k])
                else: weld[k] = i
            for poly in self.polys:
                for v in poly[1:]: parent[find(v)] = find(poly[0])
            groups = {}
            for i in range(len(parent)): groups.setdefault(find(i), []).append(i)
            self._islands = sorted(groups.values(), key=lambda g: -len(g))
        return self._islands

    def island(self, fn):
        """All vertices of the islands for which fn(lo, hi, centre, ids) holds."""
        out = []
        for ids in self.islands():
            lo, hi, ce = self.bounds(ids)
            if fn(lo, hi, ce, ids): out += ids
        return out

    def bounds(self, ids=None):
        pts = self.v if ids is None else [self.v[i] for i in ids]
        if not pts: raise RuntimeError('empty selection')
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        return lo, hi, sum(pts, Vector()) / len(pts)

    def surface(self, center, direction, far=None, only=None):
        """The outermost surface point seen from far away along `direction`, looking back at `center`.
        `only` limits the search to some body vertices (one island, say), so wings and arms do not get in the way."""
        d = Vector(direction).normalized()
        far = far or self.size.length * 2
        bvh = self.bvh
        if only is not None:
            keep = set(only)
            bvh = BVHTree.FromPolygons(self.v, [p for p in self.polys if all(v in keep for v in p)])
        loc, nor, _, _ = bvh.ray_cast(Vector(center) + d * far, -d, far * 2)
        if loc is None:
            loc, nor, _, _ = bvh.find_nearest(Vector(center) + d * far)
        return loc, nor

    def nearest(self, p):
        loc, nor, _, _ = self.bvh.find_nearest(Vector(p))
        return loc, nor

    # ---- body edits
    def color(self, name, hexcolor):
        self.colors[name] = hexcolor
        return name

    def recolor_extra(self, cell, color):
        """Repaints one palette cell of the model's second mesh (a held weapon)."""
        self.extras['%d,%d' % tuple(cell)] = color

    def recolor(self, color, **pick):
        ids = self.pick(**pick)
        for i in ids: self.paint[i] = color
        return ids

    def scale(self, factor, pivot, bones=None, ids=None, power=1.0):
        """Scales a region around a pivot. With bones, the skin weight blends the effect in."""
        f = Vector((factor,) * 3) if isinstance(factor, (int, float)) else Vector(factor)
        pivot = Vector(pivot)
        chosen = range(len(self.v)) if ids is None else ids
        for i in chosen:
            t = 1.0 if bones is None else self.wsum(i, bones) ** power
            if t <= 0: continue
            p = self.v[i]
            q = Vector((pivot[k] + (p[k] - pivot[k]) * f[k] for k in range(3)))
            self.v[i] = p.lerp(q, min(1.0, t))
        self.refresh()

    def rebind(self, ids, bone):
        """Makes body vertices follow one bone only (a limb that was shrunk into a stub must not bend at the elbow)."""
        self.rebound.setdefault(bone, []).extend(ids)

    def shift(self, offset, bones=None, ids=None):
        chosen = range(len(self.v)) if ids is None else ids
        for i in chosen:
            t = 1.0 if bones is None else self.wsum(i, bones)
            if t > 0: self.v[i] = self.v[i] + Vector(offset) * min(1.0, t)
        self.refresh()

    # ---- parts
    def add(self, obj, color, bind='near', anchor=None):
        """bind: 'near' (follows the body surface next to the anchor), 'soft' (every vertex follows the body
        next to it), 'rigid:Bone'. 'near:A,B' / 'soft:A,B' only look at body parts driven by those bones.
        A function p -> {bone: weight} gives the weights directly (a skin stretched between two limbs)."""
        objs = obj if isinstance(obj, (list, tuple)) else [obj]
        for o in objs:
            self.parts.append({'obj': o, 'color': color, 'bind': bind, 'anchor': anchor})
        return obj

    def export(self, path, blend=None):
        dg = bpy.context.evaluated_depsgraph_get()
        r = lambda p: [round(c, 5) for c in p]
        out = {'source': self.source, 'colors': self.colors, 'extras': self.extras,
               'body': {'rest': [r(p) for p in self.rest], 'pos': [r(p) for p in self.v], 'paint': self.paint, 'rebind': self.rebound},
               'parts': []}
        tris = 0
        for part in self.parts:
            ob = part['obj']
            ev = ob.evaluated_get(dg)
            me = ev.to_mesh()
            me.calc_loop_triangles()
            mw = ev.matrix_world
            nm = mw.to_3x3().inverted().transposed()
            flip = mw.to_3x3().determinant() < 0
            normals = me.corner_normals
            index, pos, nor, idx = {}, [], [], []
            for t in me.loop_triangles:
                tri = []
                for li in t.loops:
                    vi = me.loops[li].vertex_index
                    n = (nm @ normals[li].vector).normalized()
                    key = (vi, round(n.x, 3), round(n.y, 3), round(n.z, 3))
                    if key not in index:
                        index[key] = len(pos)
                        pos.append(r(mw @ me.vertices[vi].co)); nor.append([round(c, 4) for c in n])
                    tri.append(index[key])
                if flip: tri.reverse()
                idx += tri
            ev.to_mesh_clear()
            anchor = part['anchor']
            entry = {'name': ob.name, 'color': part['color'], 'bind': part['bind'],
                     'anchor': r(anchor) if anchor is not None else None, 'pos': pos, 'nor': nor, 'idx': idx}
            if callable(part['bind']): entry.update(bind='given', weights=[{k: round(w, 4) for k, w in part['bind'](p).items() if w > 1e-3} for p in pos])
            out['parts'].append(entry)
            tris += len(idx) // 3
        with open(path, 'w') as f:
            json.dump(out, f, separators=(',', ':'))
        if blend:
            self._materials()
            bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
        print('exported', os.path.basename(path), len(self.parts), 'parts', tris, 'tris')

    def _materials(self):
        """Gives the saved .blend plain viewport colours so the design can be opened and inspected."""
        mats = {}
        for part in self.parts:
            name = part['color']
            if name not in mats:
                m = bpy.data.materials.new(name)
                h = self.colors.get(name, '#888888').lstrip('#')
                m.diffuse_color = (*[(int(h[k:k + 2], 16) / 255) ** 2.2 for k in (0, 2, 4)], 1)
                mats[name] = m
            part['obj'].data.materials.clear()
            part['obj'].data.materials.append(mats[name])


# ----------------------------------------------------------------------------------------------- mesh helpers
def mesh_obj(name, verts, faces, smooth_shade=True, sharp=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    for p in me.polygons: p.use_smooth = smooth_shade
    if smooth_shade and sharp is not None:
        me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def from_bmesh(name, bm, smooth_shade=True, sharp=None):
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth_shade
    if smooth_shade and sharp is not None:
        me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def mod(ob, kind, **props):
    m = ob.modifiers.new(kind.lower(), kind)
    for k, v in props.items(): setattr(m, k, v)
    return m


def put(ob, at, direction=(0, 0, 1), roll=0.0, scale=1.0):
    """Places an object built along +z: origin at `at`, +z along `direction`."""
    d = Vector(direction).normalized()
    s = (scale,) * 3 if isinstance(scale, (int, float)) else tuple(scale)
    ob.matrix_world = (Matrix.Translation(Vector(at)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                       @ Matrix.Rotation(roll, 4, 'Z') @ Matrix.Diagonal((*s, 1)))
    return ob


def mirror_x(p):
    return Vector((-p[0], p[1], p[2]))


def sides(fn):
    """Calls fn(s, mx) for the left (s = 1) and right (s = -1) side; mx mirrors a point for that side."""
    out = []
    for s in (1, -1):
        out.append(fn(s, (lambda p, s=s: Vector((p[0] * s, p[1], p[2])))))
    return out


# ----------------------------------------------------------------------------------------------- curves
def spline(points, samples=6):
    """Catmull-Rom through the points. Returns [(t, position)] with t in 0..1."""
    pts = [Vector(p) for p in points]
    if len(pts) == 2:
        return [(i / samples, pts[0].lerp(pts[1], i / samples)) for i in range(samples + 1)]
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out, segs = [], len(pts) - 1
    for s in range(segs):
        p0, p1, p2, p3 = ext[s], ext[s + 1], ext[s + 2], ext[s + 3]
        for k in range(samples):
            u = k / samples
            q = 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)
            out.append(((s + u) / segs, q))
    out.append((1.0, pts[-1].copy()))
    return out


def _value(spec, t):
    if callable(spec): return spec(t)
    if isinstance(spec, (int, float)): return spec
    n = len(spec) - 1
    x = t * n
    i = min(n - 1, int(x))
    return lerp(spec[i], spec[i + 1], x - i)


def sweep(points, radius, flat=1.0, up=None, ring=8, samples=6, twist=0.0, name='sweep', sharp=50, smooth_shade=True):
    """A tube along a spline. radius / flat: number, list (spread along the path) or function of t.
    flat < 1 squashes the section along `up` (the blade's face normal), giving feathers, fins and leaves."""
    path = spline(points, samples)
    tangents = []
    for i in range(len(path)):
        a = path[max(0, i - 1)][1]; b = path[min(len(path) - 1, i + 1)][1]
        tangents.append((b - a).normalized())
    n0 = Vector(up) if up is not None else Vector((0, 0, 1))
    if abs(n0.dot(tangents[0])) > 0.95: n0 = Vector((1, 0, 0))
    normal = (n0 - tangents[0] * n0.dot(tangents[0])).normalized()
    verts, faces, rings = [], [], []
    for i, (t, c) in enumerate(path):
        tan = tangents[i]
        normal = (normal - tan * normal.dot(tan)).normalized()   # parallel transport
        right = tan.cross(normal).normalized()
        r, fl = _value(radius, t), _value(flat, t)
        a0 = twist * t
        if r < 1e-5:
            rings.append([len(verts)]); verts.append(c.copy())
        else:
            start = len(verts)
            for k in range(ring):
                a = a0 + k / ring * math.tau
                verts.append(c + right * (math.cos(a) * r) + normal * (math.sin(a) * r * fl))
            rings.append(list(range(start, start + ring)))
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        if len(a) == 1 and len(b) == 1: continue
        for k in range(ring):
            k2 = (k + 1) % ring
            if len(a) == 1: faces.append((a[0], b[k2], b[k]))
            elif len(b) == 1: faces.append((a[k], a[k2], b[0]))
            else: faces.append((a[k], a[k2], b[k2], b[k]))
    if len(rings[0]) > 1: faces.append(tuple(reversed(rings[0])))
    if len(rings[-1]) > 1: faces.append(tuple(rings[-1]))
    ob = mesh_obj(name, verts, faces, smooth_shade, sharp)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons: p.use_smooth = smooth_shade
    if smooth_shade and sharp is not None: ob.data.set_sharp_from_angle(angle=math.radians(sharp))
    return ob


# radius profiles (t = 0 at the root, 1 at the tip)
def horn(r, power=0.8):
    return lambda t: r * (1 - t) ** power

def leaf(w, peak=0.4):
    return lambda t: w * (math.sin(math.pi * t ** (math.log(0.5) / math.log(peak))) ** 0.75) if 0 < t < 1 else 0.0

def feather(w):
    return lambda t: w * (smooth(t / 0.18) * (1 - 0.55 * t) if t < 0.86 else (1 - 0.55 * t) * math.sqrt(max(0.0, 1 - ((t - 0.86) / 0.14) ** 2)))

def fin(w):
    return lambda t: w * (1 - t) ** 0.9 * smooth(t / 0.08 + 0.4)

def droplet(r):
    return lambda t: r * math.sin(math.pi * t ** 0.6) ** 0.9 * (1 - 0.2 * t) if 0 < t < 1 else 0.0

def bulge(r0, r1, at=0.5):
    return lambda t: lerp(r0, r1, math.sin(math.pi * min(1.0, t / (2 * at)) if t < at else math.pi / 2 * (1 + (t - at) / (1 - at))) )


def flame(at, height, radius, lean=(0, 0, 0), swirl=0.35, name='flame', ring=8):
    """A flickering tongue of fire standing on `at`."""
    at, lean = Vector(at), Vector(lean)
    side = Vector((1, 0, 0)) if abs(lean.x) < 0.5 else Vector((0, 1, 0))
    pts = [at, at + Vector((0, 0, height * 0.35)) + side * radius * swirl + lean * 0.2,
           at + Vector((0, 0, height * 0.72)) - side * radius * swirl * 0.8 + lean * 0.6,
           at + Vector((0, 0, height)) + side * radius * swirl * 0.4 + lean]
    return sweep(pts, lambda t: radius * (0.55 + 0.45 * math.sin(math.pi * min(1, t / 0.5) / 2)) * (1 - t) ** 0.75 if t > 0.02 else radius * 0.55,
                 ring=ring, samples=6, name=name)


# ----------------------------------------------------------------------------------------------- solids
def orb(radius=1.0, name='orb', seg=14, rings=9, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=radius)
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    return from_bmesh(name, bm)


def gem(radius=1.0, name='gem', detail=1, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=radius)
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    return from_bmesh(name, bm, smooth_shade=False)


def crystal(length, radius, facets=6, tip=0.35, base=0.6, name='crystal', skew=0.0):
    """A faceted shard along +z with a pointed tip."""
    verts, faces = [], []
    for k in range(facets):
        a = k / facets * math.tau
        verts.append((math.cos(a) * radius * base, math.sin(a) * radius * base, 0))
    for k in range(facets):
        a = k / facets * math.tau
        verts.append((math.cos(a) * radius, math.sin(a) * radius, length * (1 - tip)))
    verts.append((skew * radius, 0, length))
    top = len(verts) - 1
    for k in range(facets):
        k2 = (k + 1) % facets
        faces.append((k, k2, facets + k2, facets + k))
        faces.append((facets + k, facets + k2, top))
    faces.append(tuple(reversed(range(facets))))
    return mesh_obj(name, verts, faces, smooth_shade=False)


def torus(R, r, name='ring', seg=20, ring=8, scale=(1, 1, 1)):
    """A ring in the xy plane."""
    verts, faces = [], []
    for i in range(seg):
        a = i / seg * math.tau
        for k in range(ring):
            b = k / ring * math.tau
            rr = R + r * math.cos(b)
            verts.append((math.cos(a) * rr * scale[0], math.sin(a) * rr * scale[1], r * math.sin(b) * scale[2]))
    for i in range(seg):
        i2 = (i + 1) % seg
        for k in range(ring):
            k2 = (k + 1) % ring
            faces.append((i * ring + k, i2 * ring + k, i2 * ring + k2, i * ring + k2))
    return mesh_obj(name, verts, faces)


def shell(radius, cut=0.2, thickness=0.12, name='plate', seg=12, rings=8, scale=(1, 1, 1), subsurf=1, bevel=True):
    """A rounded armour plate: the cap of a sphere above z = cut * radius, given thickness and soft edges."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=radius)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < cut * radius - 1e-6], context='VERTS')
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], (v.co.z - cut * radius) * scale[2]))
    ob = from_bmesh(name, bm)
    mod(ob, 'SOLIDIFY', thickness=thickness * radius, offset=-1)
    if subsurf: mod(ob, 'SUBSURF', levels=subsurf, render_levels=subsurf)
    return ob


def crown(radius, height, points=5, band=0.4, flare=1.15, thickness=0.08, name='crown', dip=0.45):
    """A zig-zag crown around +z: a band with tall points, solidified and bevelled."""
    n = points * 2
    verts, faces = [], []
    for k in range(n):
        a = k / n * math.tau
        tip = k % 2 == 0
        verts.append((math.cos(a) * radius, math.sin(a) * radius, 0))
        top = height if tip else height * dip
        f = flare if tip else lerp(1, flare, dip)
        verts.append((math.cos(a) * radius * f, math.sin(a) * radius * f, top))
    for k in range(n):
        k2 = (k + 1) % n
        faces.append((k * 2, k2 * 2, k2 * 2 + 1, k * 2 + 1))
    ob = mesh_obj(name, verts, faces, smooth_shade=False)
    mod(ob, 'SOLIDIFY', thickness=thickness * radius, offset=0)
    return ob


def blob(balls, resolution=0.05, name='blob', threshold=0.6, decimate=None):
    """Smoothly merged spheres (metaballs): clouds, fur ruffs, moss, lumps. balls = [(centre, radius)]."""
    mb = bpy.data.metaballs.new(name + '_mb')
    mb.resolution = resolution; mb.render_resolution = resolution; mb.threshold = threshold
    for c, r in balls:
        e = mb.elements.new(); e.co = Vector(c); e.radius = r * 1.75
    tmp = bpy.data.objects.new(name + '_mb', mb)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if decimate: mod(ob, 'DECIMATE', ratio=decimate)
    return ob


def skin(verts, edges, radii, name='skin', subsurf=1):
    """An organic branching shape (antlers, coral, roots) from a stick skeleton, using the Skin modifier."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(Vector(v)) for v in verts], edges, [])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    mod(ob, 'SKIN', use_smooth_shade=True)
    data = me.skin_vertices[0].data
    for i, r in enumerate(radii):
        data[i].radius = (r, r); data[i].use_root = (i == 0)
    if subsurf: mod(ob, 'SUBSURF', levels=subsurf, render_levels=subsurf)
    return ob


def outline(points, thickness, name='bolt', bevel=0.0, axis='y'):
    """A flat shape cut from an outline in the xz plane and given thickness along y: bolts, stars, emblems."""
    bm = bmesh.new()
    vs = [bm.verts.new((p[0], -thickness / 2, p[1])) for p in points]
    face = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, thickness, 0))
    ob = from_bmesh(name, bm, smooth_shade=False)
    if bevel: mod(ob, 'BEVEL', width=bevel, segments=1)
    return ob


def lightning(length, width, name='bolt', thickness=None, kinks=3):
    """A classic zig-zag lightning bolt pointing along +z."""
    w, t = width, thickness or width * 0.45
    pts_l, pts_r = [], []
    for k in range(kinks + 1):
        z = length * k / kinks
        off = (w * 0.55) * (1 if k % 2 else -1) * (1 - k / (kinks + 0.6))
        half = w * 0.5 * (1 - k / (kinks + 0.25))
        pts_l.append((off - half, z)); pts_r.append((off + half, z + length / kinks * 0.28))
    pts = pts_l + [(pts_l[-1][0] + w * 0.1, length * 1.12)] + list(reversed(pts_r))
    return outline(pts, t, name)


def cloth(width, length, cols=6, rows=8, wave=0.0, flare=1.0, thickness=0.0, name='cloth', curl=0.0, split=0):
    """A hanging sheet in the xz plane (top edge at z = 0, hanging down -z), with folds along y.
    split > 0 cuts the bottom into that many pointed tails."""
    verts, faces = [], []
    for r in range(rows + 1):
        v = r / rows
        for c in range(cols + 1):
            u = c / cols - 0.5
            x = u * width * lerp(1, flare, v)
            y = math.sin(u * math.pi * 3) * wave * v + curl * v * v
            z = -length * v
            if split and v > 0.6:
                tooth = abs(((c / cols) * split) % 1 - 0.5) * 2    # 0 at a tail's centre, 1 between tails
                z = -length * lerp(v, lerp(0.6, v, 1 - tooth * 0.85), (v - 0.6) / 0.4)
            verts.append((x, y, z))
    for r in range(rows):
        for c in range(cols):
            a = r * (cols + 1) + c
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    ob = mesh_obj(name, verts, faces)
    if thickness: mod(ob, 'SOLIDIFY', thickness=thickness, offset=0)
    return ob


def duplicate(ob, name=None):
    new = ob.copy(); new.data = ob.data.copy()
    if name: new.name = name
    bpy.context.scene.collection.objects.link(new)
    return new
