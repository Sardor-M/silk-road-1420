"""From distance field to a light mesh with an atlas and baked maps."""
import os
import numpy as np
import bpy
from sdf import F, mesh, project, normals, smoothstep


def to_blender(p):
    return np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)


def from_blender(p):
    return np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1).astype(F)


def make_object(name, p, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_blender(p).tolist(), [], faces.tolist() if hasattr(faces, 'tolist') else faces)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    return ob


def triangles(ob):
    me = ob.data
    me.calc_loop_triangles()
    p = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', p)
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    return from_blender(p.reshape(-1, 3)), t.reshape(-1, 3)


def reduce(p, faces, target, detail=None):
    """Collapses edges down to `target` triangles, keeping more where detail (0..1 per point) is high."""
    ob = make_object('reduce', p, faces)
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = target / sum(len(f) - 2 for f in faces)
    m.use_symmetry, m.symmetry_axis = True, 'X'
    if detail is not None:
        g = ob.vertex_groups.new(name='g')
        levels = np.round(detail * 10) / 10
        for v in np.unique(levels):
            g.add(np.nonzero(levels == v)[0].tolist(), float(1 - 0.72 * v), 'REPLACE')
        m.vertex_group, m.vertex_group_factor = 'g', 1.0
    bpy.ops.object.modifier_apply(modifier=m.name)
    out = triangles(ob)
    bpy.data.objects.remove(ob)
    return out


def sculpt(field, bounds, voxel, target, detail=None, mirror=True):
    """Mesh a field, thin it out, then pull every point back onto the exact surface."""
    p, tris, quads = mesh(field, *bounds, voxel, mirror=mirror)
    faces = quads.tolist() + tris.tolist()
    p, t = reduce(p, faces, target, detail(p) if detail else None)
    p = project(field, p, 3, limit=0.004)
    return p, t, normals(field, p, 0.004)


def unwrap(p, t, groups, margin=0.004):
    """Smart UVs. groups: list of (triangle mask, (u, v, size)) squares in the atlas. Points split at seams."""
    ob = make_object('uv', p, t)
    ob.data.uv_layers.new(name='uv')
    tri_uv = np.zeros((len(t), 3, 2), F)
    for pick, (u0, v0, size) in groups:
        ob.data.polygons.foreach_set('select', pick)
        ob.data.vertices.foreach_set('select', np.isin(np.arange(len(p)), t[pick]))
        bpy.context.tool_settings.mesh_select_mode = (False, False, True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.uv.smart_project(angle_limit=1.20, island_margin=margin, area_weight=0.6, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        uv = np.empty(len(t) * 6, F)
        ob.data.uv_layers.active.data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 3, 2)
        # map the used square into its place
        lo, hi = uv[pick].reshape(-1, 2).min(0), uv[pick].reshape(-1, 2).max(0)
        tri_uv[pick] = (uv[pick] - lo) / (hi - lo).max() * size + np.array([u0, v0], F)
    order = np.empty(len(t) * 3, np.int32)
    ob.data.polygons.foreach_get('vertices', order)
    order = order.reshape(-1, 3)
    bpy.data.objects.remove(ob)
    key = np.concatenate([order.reshape(-1, 1), np.round(tri_uv.reshape(-1, 2) * 16384).astype(np.int64)], 1)
    _, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return order.reshape(-1)[first], inverse.reshape(-1, 3).astype(np.int32), tri_uv.reshape(-1, 2)[first]


def thin(p, t, uv, target):
    """Fewer triangles for a mesh that already has its atlas. Returns points, triangles and uv."""
    _, first, same = np.unique(np.round(p * 20000).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    whole = same.reshape(-1)[t]
    good = (whole[:, 0] != whole[:, 1]) & (whole[:, 1] != whole[:, 2]) & (whole[:, 0] != whole[:, 2])
    ob = make_object('thin', p[first], whole[good])
    layer = ob.data.uv_layers.new(name='uv')
    layer.data.foreach_set('uv', uv[t[good]].astype(F).ravel())
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = target / good.sum()
    bpy.ops.object.modifier_apply(modifier=m.name)
    q, tri = triangles(ob)
    corner = np.empty(len(tri) * 3, np.int32)
    ob.data.loop_triangles.foreach_get('loops', corner)
    flat = np.empty(len(ob.data.loops) * 2, F)
    ob.data.uv_layers.active.data.foreach_get('uv', flat)
    flat = flat.reshape(-1, 2)[corner]
    bpy.data.objects.remove(ob)
    key = np.concatenate([tri.reshape(-1, 1), np.round(flat * 16384).astype(np.int64)], 1)
    _, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return q[tri.reshape(-1)[first]], inverse.reshape(-1, 3).astype(np.int32), flat[first]


def nearest(p, among):
    """Index of the closest of `among` for every point."""
    from mathutils.kdtree import KDTree
    tree = KDTree(len(among))
    for i, q in enumerate(among):
        tree.insert(q, i)
    tree.balance()
    return np.array([tree.find(q)[1] for q in p])


def raster(uv, t, w, h):
    """For every texel: the triangle covering it (or -1) and its barycentric weights."""
    tri, bary = np.full((h, w), -1, np.int32), np.zeros((h, w, 3), F)
    q = uv[t] * np.array([w, h]) - 0.5
    for i, (a, b, c) in enumerate(q):
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int)
        x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9 or x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        v = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / area
        u = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / area
        inside = (v >= -0.02) & (u >= -0.02) & (u + v <= 1.02)
        tri[y0:y1, x0:x1][inside] = i
        bary[y0:y1, x0:x1][inside] = np.stack([1 - u - v, v, u], -1)[inside]
    return tri, bary


def spread(img, filled, rounds=6):
    """Grows colours past island edges so mipmaps do not show seams."""
    img, filled = img.copy(), filled.copy()
    for _ in range(rounds):
        acc, cnt = np.zeros_like(img), np.zeros(filled.shape, F)
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            f = np.roll(filled, s, ax)
            acc += np.roll(img, s, ax) * f[..., None]
            cnt += f
        new = ~filled & (cnt > 0)
        img[new] = acc[new] / cnt[new][:, None]
        filled |= new
    img[~filled] = img[filled].mean(0)
    return img


def tangent_frame(p, uv, t):
    """Per triangle directions of growing u and v, as three.js works them out in the shader."""
    e1, e2 = p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]
    d1, d2 = uv[t[:, 1]] - uv[t[:, 0]], uv[t[:, 2]] - uv[t[:, 0]]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]
    return (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det, (e2 * d1[:, :1] - e1 * d2[:, :1]) / det


def bake(field, p, n, uv, t, w, h, color, rough, relief=None, snap=0.006, eps=0.0008):
    """Returns colour (sRGB), tangent normal and (ao, roughness) pictures, bottom row first."""
    tri, bary = raster(uv, t, w, h)
    on = tri >= 0
    ti, bc = tri[on], bary[on]
    P = np.einsum('ij,ijk->ik', bc, p[t[ti]])
    N = np.einsum('ij,ijk->ik', bc, n[t[ti]])
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    T, B = tangent_frame(p, uv, t)
    T, B = T[ti], B[ti]
    T = T - N * (T * N).sum(1, keepdims=True)
    B = B - N * (B * N).sum(1, keepdims=True)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    B /= np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-9)
    col, nor, orm = (np.zeros((h, w, 3), F) for _ in range(3))
    c_, n_, o_ = [], [], []
    for a in range(0, len(P), 300000):
        s = slice(a, a + 300000)
        S = project(field, P[s], 2, limit=snap / 2)
        G = normals(field, S, eps)
        flip = (G * N[s]).sum(1) < 0.1
        G[flip] = N[s][flip]
        ao = np.ones(len(S), F)
        for d, k in ((0.012, 0.35), (0.035, 0.35), (0.09, 0.3)):
            ao -= k * np.clip(1 - field(S + G * d) / d, 0, 1)
        if relief:
            f = relief(S, G)
            g = np.empty_like(S)
            f0 = f(S)
            for i in range(3):
                o = np.zeros(3, F)
                o[i] = 0.0005
                g[:, i] = (f(S + o) - f0) / 0.0005
            g -= G * (g * G).sum(1, keepdims=True)
            G = G - g
            G /= np.linalg.norm(G, axis=1, keepdims=True)
        c_.append(color(S))
        n_.append(np.stack([(G * T[s]).sum(1), (G * B[s]).sum(1), (G * N[s]).sum(1)], 1))
        o_.append(np.stack([ao, rough(S), np.zeros(len(S), F)], 1))
    col[on], nor[on], orm[on] = np.concatenate(c_), np.concatenate(n_) * 0.5 + 0.5, np.concatenate(o_)
    return [spread(i, on) for i in (col, nor, orm)]


def save_image(path, img, quality=88):
    """img: rows bottom first, values 0..1, 3 or 4 channels."""
    h, w, c = img.shape
    if c == 3:
        img = np.concatenate([img, np.ones((h, w, 1), F)], 2)
    im = bpy.data.images.new('out', w, h, alpha=c == 4)
    im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(np.clip(img, 0, 1).astype(F).ravel())
    s = bpy.context.scene.render.image_settings
    s.file_format, s.color_mode, s.quality = 'WEBP', 'RGBA' if c == 4 else 'RGB', quality
    im.file_format = 'WEBP'
    im.save(filepath=path, quality=quality)
    bpy.data.images.remove(im)
    print(f'  {os.path.basename(path)}: {w}x{h}, {os.path.getsize(path) / 1e3:.0f} KB')
