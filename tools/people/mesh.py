"""From distance fields to light triangle meshes at four levels of detail: portrait, near, middle, far."""
from dataclasses import dataclass, replace
from typing import Callable
import bpy
import numpy as np
import sdf

# What a triangle is made of. The shader looks up colour and pattern per person and slot.
SLOTS = ['face', 'skin', 'hair', 'eye', 'robe', 'trim', 'lining', 'under', 'sash', 'trousers',
         'boots', 'head_cloth', 'cap', 'fur', 'metal', 'prop', 'prop2', 'wood', 'teeth']
SLOT = {n: i for i, n in enumerate(SLOTS)}
HEM = .06          # the portrait shader knows how far cloth is from its edge, up to this many metres


@dataclass
class Piece:
    """One material worth of surface."""
    slot: str
    field: Callable
    lo: tuple
    hi: tuple
    step: float
    tris: tuple                      # triangle budget near, middle, far (0 leaves it out)
    uv: Callable                     # (p, n) -> metres of cloth, per point; see wrap
    weights: Callable                # p -> (bones (n,4), weights (n,4))
    wrap: float = 0.0                # length after which u repeats, to mend the seam
    sewn: bool = False               # uv also takes the triangle's centre, so each triangle belongs to one cut of cloth
    seams: tuple = ()                # functions p -> signed distance; triangles are split where one is 0, for clean seams
    hidden: Callable = None          # p -> True where other clothes cover it
    fuzz: Callable = None            # p -> 0..1, hair that frays at its edge
    detail: Callable = None          # p -> 0..1, where to keep triangles when thinning
    cut: Callable = None             # makes it an open sheet: cloth remains where cut(p) > 0
    thick: float = 0.0045            # thickness of that sheet
    back_depth: float = 9.0          # how far in from the edge the inner face reaches
    back: str = None                 # slot of the sheet's inner face (None: same as outside)
    ambient: Callable = None         # field used for shading creases (defaults to the piece)
    fine: float = 3.5                # triangles of the portrait level, times those of the near one (0 leaves it out)
    fine_step: float = .55           # its sampling step, times the usual one
    fine_field: Callable = None      # its own sculpture, with details the others are too coarse for
    after: Callable = None           # p -> p, moves the finished portrait points
    rig: Callable = None             # p -> (n, 4) in -1..1, what the portrait shader moves or marks


@dataclass
class Mesh:
    p: np.ndarray
    n: np.ndarray
    tri: np.ndarray
    uv: np.ndarray                   # per corner (t,3,2)
    slot: np.ndarray                 # per triangle
    ao: np.ndarray
    fuzz: np.ndarray
    bones: np.ndarray
    weights: np.ndarray
    rig: np.ndarray = None

    def __post_init__(self):
        if self.rig is None:
            self.rig = np.zeros((len(self.p), 4), np.float32)


ENLARGE = 100      # Blender's thinning loses its sense of shape on millimetre triangles


def _to_blender(v, faces, weight=None):
    me = bpy.data.meshes.new('m')
    me.from_pydata((v * ENLARGE).tolist(), [], faces.tolist())
    ob = bpy.data.objects.new('m', me)
    bpy.context.scene.collection.objects.link(ob)
    if weight is not None:
        g = ob.vertex_groups.new(name='keep')
        q = np.clip((weight * 20).round() / 20, 0, 1)
        for level in np.unique(q):
            g.add(np.nonzero(q == level)[0].tolist(), float(level), 'REPLACE')
    return ob


def _thin(ob, ratio, weighted):
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = max(0.0005, min(1, ratio))
    m.use_collapse_triangulate = True
    if weighted:
        m.vertex_group = 'keep'
        m.invert_vertex_group = True
        m.vertex_group_factor = 1.0
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', v)
    me.calc_loop_triangles()
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    ev.to_mesh_clear()
    ob.modifiers.remove(m)
    return v.reshape(-1, 3) / ENLARGE, t.reshape(-1, 3)


def _compact(v, t):
    used = np.unique(t)
    remap = np.full(len(v), -1)
    remap[used] = np.arange(len(used))
    return v[used], remap[t]


def build(piece):
    """Returns [portrait, near, middle, far]; None where the piece is left out. A piece may also be a function that makes them."""
    if callable(piece):
        return piece()
    if not piece.fine:
        return [None, *_levels(piece)]
    fine = replace(piece, field=piece.fine_field or piece.field, step=piece.step * piece.fine_step,
                   tris=(int((piece.tris[0] or 100) * piece.fine),))
    return [*_levels(fine, portrait=True), *_levels(piece)]


def _levels(piece, portrait=False):
    if not any(piece.tris):
        return [None] * len(piece.tris)
    v, q = sdf.surface(piece.field, piece.lo, piece.hi, piece.step)
    if piece.cut is not None:
        q = q[(piece.cut(v)[q] > -piece.step * .7).all(1)]
        v, q = _compact(v, q)
        v = _to_edge(piece, v, _rim(np.concatenate([q[:, :3], q[:, [0, 2, 3]]])))
    if piece.hidden is not None:
        gone = piece.hidden(v)
        q = q[~gone[q].all(1)]
        v, q = _compact(v, q)
    if not len(q):
        return [None] * len(piece.tris)
    w = piece.detail(v) if piece.detail is not None else None
    ob = _to_blender(v, q, w)
    out = []
    for target in piece.tris:
        if not target:
            out.append(None)
            continue
        pv, t = _thin(ob, target / (2 * len(q)), w is not None)
        out.append(_finish(piece, pv, t, far=len(out) == 2, portrait=portrait))
    me = ob.data
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return out


def _rim(t):
    """Directed edges that belong to one triangle only."""
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    _, inverse, count = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True)
    return e[count[inverse.ravel()] == 1]


def _to_edge(piece, v, rim):
    """Slides the border of a sheet onto the line where it is cut."""
    ids = np.unique(rim)
    if not len(ids):
        return v
    w = v[ids].astype(np.float32)
    for _ in range(6):
        g, slope = sdf.gradient(piece.cut, w, .002)
        n, _ = sdf.gradient(piece.field, w, .002)
        g = g - n * (g * n).sum(1, keepdims=True)
        w = w - g * np.clip(piece.cut(w) / np.maximum(slope, .3), -.004, .004)[:, None]
        w = sdf.settle(piece.field, w, 1)
    v = v.copy()
    v[ids] = w
    return v


def _split(v, t, side):
    """Cuts triangles in two where `side`, given per point, changes its sign. Neighbours keep sharing their points."""
    above = side > 0
    count = above[t].sum(1)
    crossed = (count == 1) | (count == 2)
    if not crossed.any():
        return v, t
    c = t[crossed]
    lone = above[c] == (count[crossed] == 1)[:, None]          # the corner that is on its own side
    turned = (np.argmax(lone, 1)[:, None] + np.arange(3)) % 3
    a, b, d = np.take_along_axis(c, turned, 1).T
    edges = np.sort(np.concatenate([np.stack([a, b], 1), np.stack([a, d], 1)]), 1)
    pairs, index = np.unique(edges, axis=0, return_inverse=True)
    s0, s1 = side[pairs[:, 0]], side[pairs[:, 1]]
    k = np.clip(s0 / (s0 - s1), .03, .97)[:, None]
    middle = v[pairs[:, 0]] * (1 - k) + v[pairs[:, 1]] * k
    ab, ad = (index.ravel() + len(v)).reshape(2, -1)
    pieces = [np.stack(x, 1) for x in ((a, ab, ad), (ab, b, d), (ab, d, ad))]
    return np.concatenate([v, middle.astype(v.dtype)]), np.concatenate([t[~crossed], *pieces]).astype(t.dtype)


def _finish(piece, v, t, far, portrait):
    v = sdf.settle(piece.field, v)
    if not far:
        for seam in piece.seams:
            v, t = _split(v, t, seam(v))
        v = sdf.settle(piece.field, v, 1)
    if piece.cut is not None:
        v = _to_edge(piece, v, _rim(t))
    n, _ = sdf.gradient(piece.field, v, 0.002)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    fn = np.cross(b - a, c - a)
    back = (fn * (n[t[:, 0]] + n[t[:, 1]] + n[t[:, 2]])).sum(1) < 0
    if back.mean() > 0.5:
        t = t[:, ::-1]
        fn = -fn
    keep = np.linalg.norm(fn, axis=1) > 1e-9
    v2, t = _compact(np.concatenate([v, n], 1), t[keep])
    v, n = v2[:, :3], v2[:, 3:]
    if piece.sewn:
        uv = piece.uv(v[t].reshape(-1, 3), np.repeat(v[t].mean(1), 3, 0)).reshape(-1, 3, 2)
    else:
        uv = piece.uv(v, n)[t]
    if piece.wrap:
        for k in (1, 2):
            uv[:, k, 0] -= np.round((uv[:, k, 0] - uv[:, 0, 0]) / piece.wrap) * piece.wrap
    bones, weights = piece.weights(v)
    ao = sdf.openness(piece.ambient or piece.field, v, n)
    fuzz = piece.fuzz(v) if piece.fuzz is not None else np.zeros(len(v))
    rig = None
    if portrait and piece.rig is not None:
        rig = piece.rig(v)
    elif portrait and piece.cut is not None:
        rig = np.zeros((len(v), 4), np.float32)
        rig[:, 0] = 1 - np.clip(piece.cut(v) / HEM, 0, 1)
    if portrait and piece.after is not None:
        v = piece.after(v).astype(np.float32)
    front = Mesh(v, n, t, uv.astype(np.float32), np.full(len(t), SLOT[piece.slot], np.uint8), ao, np.clip(fuzz, 0, 1), bones, weights,
                 rig)
    return front if piece.cut is None or far else _back(piece, front)


def _back(piece, m):
    """Gives a sheet its inner face and the thin rim between the two."""
    near = (piece.cut(m.p) < piece.back_depth)[m.tri].any(1)         # deeper in, nobody sees it
    inner = m.p - m.n * piece.thick
    rim = _rim(m.tri)
    k = len(m.p)
    slot = SLOT[piece.back or piece.slot]
    under = Mesh(inner.astype(np.float32), -m.n, m.tri[near][:, ::-1], m.uv[near][:, ::-1], np.full(near.sum(), slot, np.uint8),
                 m.ao * .55, m.fuzz, m.bones, m.weights, m.rig)
    # rim corners get normals pointing out of the cut
    g, _ = sdf.gradient(piece.cut, m.p, .002)
    a, b = rim[:, 0], rim[:, 1]
    tri = np.concatenate([np.stack([b, a, a + k], 1), np.stack([b, a + k, b + k], 1)])
    uv = np.zeros((len(tri), 3, 2), np.float32)
    uv[..., 0] = np.concatenate([m.p, inner])[tri][..., 0]
    uv[..., 1] = np.concatenate([m.p, inner])[tri][..., 1]
    edge = Mesh(np.concatenate([m.p, inner]).astype(np.float32), np.concatenate([-g, -g]).astype(np.float32), tri, uv,
                np.full(len(tri), SLOT[piece.slot], np.uint8),
                np.concatenate([m.ao, m.ao]), np.concatenate([m.fuzz] * 2), np.concatenate([m.bones] * 2),
                np.concatenate([m.weights] * 2))
    v, t = _compact(np.arange(2 * k)[:, None], tri)
    v = v[:, 0]
    edge = Mesh(edge.p[v], edge.n[v], t, uv, edge.slot, edge.ao[v], edge.fuzz[v], edge.bones[v], edge.weights[v])
    return join([m, under, edge])


def join(meshes):
    meshes = [m for m in meshes if m is not None]
    off = np.cumsum([0] + [len(m.p) for m in meshes[:-1]])
    cat = lambda k: np.concatenate([getattr(m, k) for m in meshes])
    return Mesh(cat('p'), cat('n'), np.concatenate([m.tri + o for m, o in zip(meshes, off)]), cat('uv'), cat('slot'), cat('ao'),
                cat('fuzz'), cat('bones'), cat('weights'), cat('rig'))
