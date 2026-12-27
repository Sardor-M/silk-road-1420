"""Clay for small figures: soft shapes that melt into each other, turned into light meshes with exact normals.

A Sculpt collects simple solids. mesh() samples their blended distance field, builds a surface,
lets Blender thin it out, then snaps every corner back onto the true surface.
"""
import math
import bpy
import numpy as np

V = lambda *a: np.array(a, dtype=np.float64)


def srgb(value):
    """'#rrggbb' or a tuple 0..1, kept in sRGB."""
    if isinstance(value, str):
        value = value.lstrip('#')
        return np.array([int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.array(value, dtype=np.float64)


def frame(pos=(0, 0, 0), yaw=0.0, pitch=0.0, roll=0.0, scale=1.0):
    """4x4 matrix. yaw turns +Z toward +X, pitch looks up, roll leans toward +X."""
    cy, sy, cp, sp, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(-pitch), math.sin(-pitch), math.cos(-roll), math.sin(-roll)
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    m = np.eye(4)
    m[:3, :3] = ry @ rx @ rz * scale
    m[:3, 3] = pos
    return m


def apply(m, p):
    return p @ m[:3, :3].T + m[:3, 3]


def wobble(p, size, seed=0.0):
    """Cheap smooth noise, about -1..1."""
    q = p / size * 2.1 + seed
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    return (np.sin(x * 1.3 + 2.1 * np.sin(y * 0.9 + 1.7)) * np.cos(y * 1.1 + z * 1.4) + np.sin(z * 1.7 + 1.3 * np.sin(x * 1.1)) * np.cos(x * 0.7 - y * 1.9)) * 0.6


class Solid:
    __slots__ = ('dist', 'color', 'rough', 'blend', 'cut', 'inv', 'unit', 'lo', 'hi', 'relief', 'group', 'pull')


class Sculpt:
    def __init__(self, cell=0.012, tris=2500, blend=0.02, soft=0.004, crisp=False):
        """crisp: colours meet in a clean line instead of running into each other."""
        self.solids, self.cell, self.tris, self.blend, self.soft, self.crisp = [], cell, tris, blend, soft, crisp
        self.group, self.pull, self.pictures = None, 0.0, {}
        self.base = np.eye(4)
        self.color, self.rough = srgb('#888888'), 0.9

    # ---- where and what
    def at(self, *a, **k):
        """Everything added from now on is placed in this frame."""
        self.base = frame(*a, **k)
        return self

    def under(self, m):
        self.base = m
        return self

    def paint(self, color, rough=0.9, group=None, pull=0.0):
        """Solids of one colour, or of one named group, are not parted by a line. pull: metres by which a crisp colour reaches over its neighbours."""
        self.color, self.rough = (color if callable(color) else srgb(color)), rough
        self.pull = pull
        self.group = group or (color if callable(color) else tuple(self.color))
        return self

    def dress(self, picture, where, rough=0.95, **k):
        """Cloth or skin from the shared picture. where(points in the current frame) gives u, v, both 0..1."""
        self.paint('#ffffff', rough, group=(picture, len(self.pictures)), **k)
        self.pictures[self.group] = (picture, where)
        self.crisp = True
        return self

    def _add(self, dist, lo, hi, m=None, blend=None, cut=False, relief=None):
        s = Solid()
        full = self.base if m is None else self.base @ m
        s.unit = np.cbrt(np.linalg.det(full[:3, :3]))
        s.inv = np.linalg.inv(full)
        corners = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])], dtype=float)
        w = apply(full, corners)
        s.lo, s.hi = w.min(0), w.max(0)
        s.dist, s.color, s.rough, s.blend, s.cut, s.relief = dist, self.color, self.rough, self.blend if blend is None else blend, cut, relief
        s.group, s.pull = self.group, self.pull
        self.solids.append(s)
        return self

    # ---- solids
    def ball(self, c, r, m=None, **k):
        """r may be one number or three (an ellipsoid)."""
        c, r = V(*c), np.broadcast_to(np.asarray(r, dtype=float), (3,)).copy()

        def d(p):
            q = p - c
            a = np.linalg.norm(q / r, axis=1)
            b = np.linalg.norm(q / (r * r), axis=1)
            return np.where(b > 1e-9, a * (a - 1) / np.maximum(b, 1e-9), -r.min())
        if m is not None:   # turn about its own middle
            m = frame(c) @ m @ frame(-c)
        return self._add(d, c - r, c + r, m, **k)

    def limb(self, a, b, ra, rb=None, flat=1.0, **k):
        """A rounded cone from a to b."""
        a, b, rb = V(*a), V(*b), ra if rb is None else rb
        ab = b - a
        L2 = max(1e-9, ab @ ab)

        def d(p):
            t = np.clip(((p - a) @ ab) / L2, 0, 1)
            return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
        r = max(ra, rb)
        return self._add(d, np.minimum(a, b) - r, np.maximum(a, b) + r, **k)

    def path(self, points, radii, **k):
        """A chain of limbs, counted as one solid."""
        pts = [V(*p) for p in points]
        rs = list(np.broadcast_to(np.asarray(radii, dtype=float), (len(pts),)))

        def d(p):
            best = None
            for i in range(len(pts) - 1):
                a, ab = pts[i], pts[i + 1] - pts[i]
                t = np.clip(((p - a) @ ab) / max(1e-9, ab @ ab), 0, 1)
                e = np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (rs[i] + (rs[i + 1] - rs[i]) * t)
                best = e if best is None else np.minimum(best, e)
            return best
        R = max(rs)
        return self._add(d, np.min(pts, 0) - R, np.max(pts, 0) + R, **k)

    def box(self, c, half, m=None, round=0.01, **k):
        c, h = V(*c), V(*half)

        def d(p):
            q = np.abs(p - c) - (h - round)
            return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - round
        if m is not None:
            m = frame(c) @ m @ frame(-c)
        return self._add(d, c - h, c + h, m, **k)

    def ring(self, c, R, r, m=None, squash=1.0, **k):
        """A doughnut lying flat."""
        c = V(*c)

        def d(p):
            q = p - c
            return np.hypot(np.hypot(q[:, 0], q[:, 2]) - R, q[:, 1] / squash) * min(1, squash) - r
        if m is not None:
            m = frame(c) @ m @ frame(-c)
        e = V(R + r, r * squash + r, R + r)
        return self._add(d, c - e, c + e, m, **k)

    def cone(self, a, b, ra, rb, depth=1.0, **k):
        """Upright tapered body from height a to b (points), squeezed front to back by depth."""
        a, b = V(*a), V(*b)
        h = b[1] - a[1]

        def d(p):
            t = np.clip((p[:, 1] - a[1]) / h, 0, 1)
            cx, cz = a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t
            side = np.hypot(p[:, 0] - cx, (p[:, 2] - cz) / depth) - (ra + (rb - ra) * t)
            cap = np.abs(p[:, 1] - (a[1] + b[1]) / 2) - abs(h) / 2
            return np.where((side > 0) & (cap > 0), np.hypot(side, cap), np.maximum(side * min(1, depth), cap))
        R = max(ra, rb)
        lo, hi = np.minimum(a, b) - V(R, 0, R), np.maximum(a, b) + V(R, 0, R)
        return self._add(d, lo, hi, **k)

    def cut_ball(self, c, r, blend=0.01):
        return self.ball(c, r, blend=blend, cut=True)

    # ---- the field
    def _raw(self, s, p):
        q = apply(s.inv, p)
        d = s.dist(q) * s.unit
        if s.relief is not None:
            d = d + s.relief(q)
        return d

    def field(self, p):
        d = np.full(len(p), 9.0)
        for s in self.solids:
            e = self._raw(s, p)
            if s.cut:
                e = -e
                h = np.maximum(s.blend - np.abs(d - e), 0) / max(1e-6, s.blend)
                d = np.maximum(d, e) + h * h * s.blend / 4
            else:
                h = np.maximum(s.blend - np.abs(d - e), 0) / max(1e-6, s.blend)
                d = np.minimum(d, e) - h * h * s.blend / 4
        return d

    def gradient(self, p, e=0.0015):
        g = np.empty_like(p)
        for i in range(3):
            o = np.zeros(3)
            o[i] = e
            g[:, i] = self.field(p + o) - self.field(p - o)
        n = np.linalg.norm(g, axis=1, keepdims=True)
        return g / np.maximum(n, 1e-12), (n[:, 0] / (2 * e))

    def nearest(self, p):
        """The number of the colour group each point belongs to, and its distance to every group."""
        solid = [s for s in self.solids if not s.cut]
        order = list(dict.fromkeys(s.group for s in solid))
        d = np.stack([np.min([self._raw(s, p) - s.pull * s.unit for s in solid if s.group == g], 0) for g in order], 1)
        return d.argmin(1), d

    def shade(self, p, only=None):
        """Colour and roughness. only: the group to take them from."""
        solid = [s for s in self.solids if not s.cut and (only is None or s.group == only)]
        ds = np.stack([self._raw(s, p) for s in solid], 1)
        w = np.exp(-(ds - ds.min(1, keepdims=True)) / self.soft)
        w /= w.sum(1, keepdims=True)
        out = np.zeros((len(p), 4))
        for i, s in enumerate(solid):
            c = s.color(apply(s.inv, p)) if callable(s.color) else np.broadcast_to(s.color, (len(p), 3))
            out[:, :3] += w[:, i:i + 1] * c
            out[:, 3] += w[:, i] * s.rough
        return np.clip(out, 0, 1)

    # ---- to triangles
    def mesh(self):
        solid = [s for s in self.solids if not s.cut]
        pad = self.cell * 2.5 + max(s.blend for s in solid) * 0.3 + 0.006
        lo, hi = np.min([s.lo for s in solid], 0) - pad, np.max([s.hi for s in solid], 0) + pad
        n = np.ceil((hi - lo) / self.cell).astype(int) + 1
        gx, gy, gz = np.meshgrid(*[lo[i] + np.arange(n[i]) * self.cell for i in range(3)], indexing='ij')
        d = self.field(np.stack([gx.ravel(), gy.ravel(), gz.ravel()], 1)).reshape(n)
        verts, quads = surface_nets(d)
        if not len(verts):
            raise ValueError('empty sculpt')
        verts = verts * self.cell + lo
        verts, tris = thin(verts, quads, self.tris)
        verts = self.settle(verts)
        if not self.crisp:
            return dict(pos=verts, nor=self.gradient(verts, 0.0025)[0], col=self.shade(verts), idx=tris, pictures=[])
        verts, tris, label = self.part_colours(verts, tris)
        col, pictures = np.zeros((len(verts), 4)), []
        order = list(dict.fromkeys(s.group for s in solid))
        for i in np.unique(label):
            mine, group = np.flatnonzero(label == i), order[i]
            col[mine] = self.shade(verts[mine], group)
            if group in self.pictures:
                name, where = self.pictures[group]
                pictures.append((mine, name, *where(apply(next(s.inv for s in solid if s.group == group), verts[mine]))))
        return dict(pos=verts, nor=self.gradient(verts, 0.0025)[0], col=col, idx=tris, pictures=pictures)

    def settle(self, verts):
        """Moves corners back onto the true surface."""
        for _ in range(3):
            g, slope = self.gradient(verts)
            step = np.clip(self.field(verts) / np.maximum(slope, 0.4), -self.cell, self.cell)
            verts = verts - g * step[:, None]
        return verts

    def part_colours(self, verts, tris):
        """Cuts the triangles where two colours meet, and gives each side its own corners."""
        for _ in range(3):      # first make them small enough that no edge crosses a thin band unseen
            edges, of = edges_of(tris)
            a, b = verts[edges[:, 0]], verts[edges[:, 1]]
            seen = np.stack([self.nearest(a + (b - a) * t)[0] for t in np.linspace(0, 1, 7)], 1)
            split = ((seen[:, 1:] != seen[:, :-1]).sum(1) > 1) & (np.linalg.norm(b - a, axis=1) > .008)
            if not split.any():
                break
            number = np.full(len(edges), -1)
            number[split] = len(verts) + np.arange(split.sum())
            verts = np.concatenate([verts, self.settle((a + b)[split] / 2)])
            tris = subdivide(tris, number[of])
        label, _ = self.nearest(verts)
        edges, of = edges_of(tris)
        cross = np.flatnonzero(label[edges[:, 0]] != label[edges[:, 1]])
        a, b, la, lb = verts[edges[cross, 0]], verts[edges[cross, 1]], label[edges[cross, 0]], label[edges[cross, 1]]
        lo, hi, row = np.zeros(len(cross)), np.ones(len(cross)), np.arange(len(cross))
        for _ in range(9):
            mid = (lo + hi) / 2
            _, d = self.nearest(a + (b - a) * mid[:, None])
            first = d[row, la] < d[row, lb]
            lo, hi = np.where(first, mid, lo), np.where(first, hi, mid)
        number = np.full(len(edges), -1)
        number[cross] = len(verts) + row
        extra = [self.settle(a + (b - a) * lo[:, None])] if len(cross) else []
        count, corners = len(verts) + len(cross), []      # corners: (point, colour)
        for t, e in zip(tris, number[of]):
            l = label[t]
            if (e < 0).all():
                corners.append([(v, l[0]) for v in t])
            elif (e >= 0).all():
                extra.append(verts[t].mean(0)[None])
                for i in range(3):
                    corners += [[(t[i], l[i]), (e[i], l[i]), (count, l[i])], [(t[i], l[i]), (count, l[i]), (e[i - 1], l[i])]]
                count += 1
            else:
                i = next(i for i in range(3) if e[i] >= 0 and e[i - 1] >= 0)      # the corner that is alone
                j, k = (i + 1) % 3, (i + 2) % 3
                corners += [[(t[i], l[i]), (e[i], l[i]), (e[k], l[i])], [(e[i], l[j]), (t[j], l[j]), (t[k], l[j])], [(e[i], l[j]), (t[k], l[j]), (e[k], l[j])]]
        flat = np.array(corners).reshape(-1, 2)
        kept, idx = np.unique(flat, axis=0, return_inverse=True)
        return np.concatenate([verts, *extra])[kept[:, 0]], idx.reshape(-1, 3), kept[:, 1]


def edges_of(tris):
    """All edges once, and for each triangle the numbers of its edges 0-1, 1-2 and 2-0."""
    e = np.sort(np.stack([tris, np.roll(tris, -1, 1)], 2).reshape(-1, 2), 1)
    edges, of = np.unique(e, axis=0, return_inverse=True)
    return edges, of.reshape(-1, 3)


def subdivide(tris, middle):
    """Splits triangles at the given middle points of their edges (-1: none)."""
    out = []
    for t, m in zip(tris, middle):
        have = [i for i in range(3) if m[i] >= 0]
        if len(have) == 3:
            out += [[t[0], m[0], m[2]], [m[0], t[1], m[1]], [m[2], m[1], t[2]], [m[0], m[1], m[2]]]
        elif len(have) == 2:
            i = next(i for i in have if m[i - 1] >= 0)      # the corner between the two
            out += [[t[i], m[i], m[i - 1]], [m[i], t[(i + 1) % 3], t[i - 1]], [m[i], t[i - 1], m[i - 1]]]
        elif have:
            i = have[0]
            out += [[t[i], m[i], t[i - 1]], [m[i], t[(i + 1) % 3], t[i - 1]]]
        else:
            out.append(list(t))
    return np.array(out)


def surface_nets(d):
    inside = d < 0
    n = np.array(d.shape)
    c = n - 1
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    at = lambda a, o: a[o[0]:o[0] + c[0], o[1]:o[1] + c[1], o[2]:o[2] + c[2]]
    count = sum(at(inside, o).astype(np.int8) for o in corners)
    mixed = (count > 0) & (count < 8)
    ids = np.full(c, -1, dtype=np.int64)
    cells = np.argwhere(mixed)
    ids[mixed] = np.arange(len(cells))
    total, hits = np.zeros((len(cells), 3)), np.zeros(len(cells))
    for a in corners:
        for axis in range(3):
            if a[axis]:
                continue
            b = list(a)
            b[axis] = 1
            da, db = at(d, a)[mixed], at(d, tuple(b))[mixed]
            cross = (da < 0) != (db < 0)
            t = np.where(cross, da / np.where(cross, da - db, 1), 0)
            p = np.tile(np.array(a, dtype=float), (len(cells), 1))
            p[:, axis] = t
            total += p * cross[:, None]
            hits += cross
    verts = cells + total / hits[:, None]
    quads = []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        lo = [slice(1, None)] * 3
        lo[axis] = slice(None, -1)
        hi = [slice(1, None)] * 3
        hi[axis] = slice(1, None)
        a, b = inside[tuple(lo)], inside[tuple(hi)]
        edge = np.argwhere(a != b)
        if not len(edge):
            continue
        flip = a[tuple(edge.T)]
        base = edge.copy()
        base[:, u] += 1
        base[:, v] += 1
        keep = (base[:, u] < c[u]) & (base[:, v] < c[v])
        base, flip = base[keep], flip[keep]
        q = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)):
            o = base.copy()
            o[:, u] -= du
            o[:, v] -= dv
            q.append(ids[tuple(o.T)])
        q = np.stack(q, 1)
        q[~flip] = q[~flip][:, ::-1]
        quads.append(q[(q >= 0).all(1)])
    return verts, np.concatenate(quads)


def thin(verts, faces, target):
    """Blender's edge collapse, down to about `target` triangles."""
    me = bpy.data.meshes.new('clay')
    me.from_pydata(verts.tolist(), [], faces.tolist())
    ob = bpy.data.objects.new('clay', me)
    bpy.context.scene.collection.objects.link(ob)
    have = len(faces) * 2
    if have > target:
        mod = ob.modifiers.new('thin', 'DECIMATE')
        mod.ratio = target / have
    out = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out.calc_loop_triangles()
    v = np.empty(len(out.vertices) * 3)
    out.vertices.foreach_get('co', v)
    t = np.empty(len(out.loop_triangles) * 3, dtype=np.int32)
    out.loop_triangles.foreach_get('vertices', t)
    v, t = v.reshape(-1, 3).copy(), t.reshape(-1, 3).copy()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return v, t
