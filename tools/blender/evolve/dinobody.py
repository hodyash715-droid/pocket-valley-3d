"""Hides for creatures that are modelled whole, not made from a body of the pack: pieces melt into one skin (voxel remesh),
the skin takes its colours from functions with clean borders, and follows the bones by how near they are.
Used by dinos.py on the skeletons of dinorig.py."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
from kit import *


def segments(c): return {b.name: (c.arm.matrix_world @ b.head_local, c.arm.matrix_world @ b.tail_local) for b in c.arm.data.bones}


def near_bones(c, radii, power=4.0):
    """p -> {bone: weight}: the nearer a bone (measured in its own thickness), the more it says. radii = {bone: thickness}, sides written once."""
    seg = segments(c); rows = []
    for n, r in radii.items():
        for m in ((n + '.L', n + '.R') if n not in seg else (n,)): a, b = seg[m]; rows.append((m, a, b - a, (b - a).length_squared, r))
    def f(p):
        p = Vector(p); w = {}
        for m, a, d, l2, r in rows:
            t = max(0.0, min(1.0, (p - a).dot(d) / l2)) if l2 else 0.0; q = (p - a - d * t).length / r; w[m] = 1.0 / (q ** power + 0.02)
        top = sorted(w.items(), key=lambda e: -e[1])[:4]; cut = top[0][1] * 0.06; return {k: v for k, v in top if v > cut}
    return f


def melt(pieces, voxel=0.05, soft=6, tris=6000, name='hide', keep=0.5):
    """Many closed shapes -> one smooth skin."""
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); bm = bmesh.new()
    for ob in pieces:
        ev = ob.evaluated_get(dg); me = ev.to_mesh(); tmp = bmesh.new(); tmp.from_mesh(me); tmp.transform(ob.matrix_world); m2 = bpy.data.meshes.new('t'); tmp.to_mesh(m2); tmp.free(); bm.from_mesh(m2); ev.to_mesh_clear(); bpy.data.meshes.remove(m2)
    for ob in pieces: bpy.data.objects.remove(ob, do_unlink=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    mod(ob, 'REMESH', mode='VOXEL', voxel_size=voxel, use_smooth_shade=True); mod(ob, 'SMOOTH', factor=keep, iterations=soft)
    dg.update(); n = sum(len(p.vertices) - 2 for p in ob.evaluated_get(dg).data.polygons)
    if n > tris: mod(ob, 'DECIMATE', ratio=tris / n)
    dg.update(); out = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob, do_unlink=True)
    return out


def surface(me):
    """The finished skin, for putting things on it: f(from, towards) -> point, normal."""
    bvh = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    def f(o, d, far=6.0):
        """Seen from outside, looking back at o from the direction d."""
        o, d = Vector(o), Vector(d).normalized(); p, n, _, _ = bvh.ray_cast(o + d * far, -d, far * 2)
        if p is None: p, n, _, _ = bvh.find_nearest(o)
        return p, n
    f.near = lambda p: bvh.find_nearest(Vector(p))[:2]
    return f


def dress(c, me, base, areas, bind, name='hide'):
    """Cuts the skin into its colours. areas = [(colour, f)]: painted where f(p, n) > 0, the first that says so wins; the rest is `base`."""
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update()
    nor = {v: v.normal.copy() for v in bm.verts}
    for _, f in areas:
        val = {v: f(v.co, nor[v]) for v in bm.verts}
        for v in val:
            if abs(val[v]) < 1e-4: val[v] = 0.0
        for e in [e for e in bm.edges if val[e.verts[0]] * val[e.verts[1]] < 0]:
            a, b = e.verts
            if val[a] * val[b] >= 0: continue
            k = val[a] / (val[a] - val[b])
            if k < 0.12: val[a] = 0.0; continue
            if k > 0.88: val[b] = 0.0; continue
            n = nor[a].lerp(nor[b], k).normalized(); _, v = bmesh.utils.edge_split(e, a, k); nor[v] = n; val[v] = 0.0
        bmesh.ops.connect_verts(bm, verts=[v for v in bm.verts if val[v] == 0.0]); bmesh.ops.triangulate(bm, faces=[g for g in bm.faces if len(g.verts) > 3])
        for v in bm.verts:
            if v not in nor: nor[v] = v.normal.copy()
    groups = {}
    for g in bm.faces:
        p = sum((v.co for v in g.verts), Vector()) / 3; n = sum((nor[v] for v in g.verts), Vector()).normalized(); groups.setdefault(next((col for col, f in areas if f(p, n) > 0), base), []).append(g)
    memo = {}
    def w(p):
        k = (round(p[0], 4), round(p[1], 4), round(p[2], 4))
        if k not in memo: memo[k] = bind(p)
        return memo[k]
    for col, gs in groups.items():
        idx, V_, F_, N_ = {}, [], [], []
        for g in gs:
            q = []
            for v in g.verts:
                if v not in idx: idx[v] = len(V_); V_.append(v.co.copy()); N_.append(nor[v])
                q.append(idx[v])
            F_.append(q)
        ob = mesh_obj(name + '_' + col, V_, F_); ob.data.normals_split_custom_set_from_vertices([tuple(n) for n in N_]); c.add(ob, col, w)
    bm.free()


def two(fn):
    """The same piece on both sides."""
    out = []
    for s in (1, -1): r = fn(s); out += r if isinstance(r, (list, tuple)) else [r]
    return out


def bean(at, r, scale=(1, 1, 1), d=(0, 0, 1), seg=20, rings=14): return put(orb(r, 'bean', seg=seg, rings=rings, scale=scale), at, d)


def tube(pts, r, flat=1.0, up=None, ring=16, samples=6): return sweep(pts, r, flat=flat, up=up, ring=ring, samples=samples, name='tube')
