"""Things with clean edges: boxes, turned shapes, tubes, sheets and cut tiles. All write into a Part."""
import json
import math
import os
import numpy as np
from sculpt import srgb, frame, apply

ATLAS = json.load(open(os.path.join(os.path.dirname(__file__), 'atlas.json')))
WHITE = None


def uv(rect, u, v):
    """u to the right, v downward, both 0..1 inside a named picture."""
    x, y, w, h = ATLAS['rects'][rect]
    W, H = ATLAS['size']
    return np.stack([(x + np.asarray(u) * w) / W, 1 - (y + np.asarray(v) * h) / H], -1)


def normals(p, idx):
    n = np.zeros_like(p)
    f = np.cross(p[idx[:, 1]] - p[idx[:, 0]], p[idx[:, 2]] - p[idx[:, 0]])
    for i in range(3):
        np.add.at(n, idx[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


class Part:
    """One mesh of the file. pivot: where it turns, in the scene's own space."""

    def __init__(self, name='static', pivot=(0, 0, 0)):
        self.name, self.pivot, self.chunks = name, pivot, []

    def raw(self, pos, nor, idx, color, rough=0.85, uvs=None, m=None, plain=None):
        pos, nor, idx = np.asarray(pos, float), np.asarray(nor, float), np.asarray(idx, int).reshape(-1, 3)
        if m is not None:
            pos = apply(m, pos)
            nor = nor @ np.linalg.inv(m[:3, :3])
            nor = nor / np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-12)
            if np.linalg.det(m[:3, :3]) < 0:
                idx = idx[:, ::-1]
        c = color(pos) if callable(color) else np.array(np.broadcast_to(srgb(color), (len(pos), 3)))
        if plain is not None:
            c[plain] = 1.0
        col = np.concatenate([c, np.full((len(pos), 1), rough)], 1)
        self.chunks.append(dict(pos=pos, nor=nor, col=col, idx=idx, uv=np.tile(uv('white', .5, .5), (len(pos), 1)) if uvs is None else np.asarray(uvs)))
        return self

    def clay(self, sculpt, m=None):
        """Adds a finished Sculpt."""
        k = sculpt.mesh()
        k['uv'] = np.tile(uv('white', .5, .5), (len(k['pos']), 1))
        for mine, picture, u, v in k.pop('pictures'):
            k['uv'][mine] = uv(picture, np.clip(u, .01, .99), np.clip(v, .01, .99))
        if m is not None:
            s = np.cbrt(np.linalg.det(m[:3, :3]))
            k['pos'], k['nor'] = apply(m, k['pos']), k['nor'] @ (m[:3, :3] / s).T
        self.chunks.append(k)
        return self

    def box(self, c, size, color='#888888', rough=0.85, bevel=0.006, m=None, faces=None):
        """Slightly rounded edges. faces: {'+y': 'carpetRed'} puts a picture on a side."""
        h = np.array(size, float) / 2
        b = min(bevel, h.min() * 0.9)
        pos, nor, idx, uvs, key = [], [], [], [], {}
        plain = uv('white', .5, .5)
        for axis in range(3):
            for s in (1, -1):
                u, v = (axis + 1) % 3, (axis + 2) % 3
                name = ('+' if s > 0 else '-') + 'xyz'[axis]
                pic = (faces or {}).get(name)
                quad = []
                for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3)
                    p[axis], p[u], p[v] = s * h[axis], su * (h[u] - b), sv * (h[v] - b)
                    n = np.zeros(3)
                    n[axis] = s
                    sign = [0, 0, 0]
                    sign[axis], sign[u], sign[v] = s, su, sv
                    key[(tuple(sign), axis)] = len(pos)
                    quad.append(len(pos))
                    if pic:   # seen from outside: x or z runs right, the other runs down
                        a, d = {1: (p[0], p[2] * s), 0: (-p[2] * s, -p[1]), 2: (p[0] * s, -p[1])}[axis]
                        ha, hd = {1: (h[0], h[2]), 0: (h[2], h[1]), 2: (h[0], h[1])}[axis]
                        uvs.append(uv(pic, 0.5 + a / ha / 2, 0.5 + d / hd / 2))
                    else:
                        uvs.append(plain)
                    pos.append(p)
                    nor.append(n)
                q = quad if s > 0 else quad[::-1]
                idx += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        pos, nor = np.array(pos), np.array(nor)

        def face(ids):   # turn it outward
            a, bb, cc = pos[ids[0]], pos[ids[1]], pos[ids[2]]
            if np.cross(bb - a, cc - a) @ pos[ids].mean(0) < 0:
                ids = ids[::-1]
            for i in range(1, len(ids) - 1):
                idx.append([ids[0], ids[i], ids[i + 1]])
        for a in range(3):
            u, v = (a + 1) % 3, (a + 2) % 3
            for su in (1, -1):
                for sv in (1, -1):
                    s0, s1 = [0] * 3, [0] * 3
                    s0[a], s1[a] = -1, 1
                    s0[u] = s1[u] = su
                    s0[v] = s1[v] = sv
                    face([key[(tuple(s0), u)], key[(tuple(s1), u)], key[(tuple(s1), v)], key[(tuple(s0), v)]])
        for sx in (1, -1):
            for sy in (1, -1):
                for sz in (1, -1):
                    face([key[((sx, sy, sz), i)] for i in range(3)])
        t = frame(c)
        pictured = np.repeat([bool((faces or {}).get(s + a)) and isinstance(color, str) for a in 'xyz' for s in '+-'], 4)
        return self.raw(pos, nor, idx, color, rough, np.array(uvs), t if m is None else m @ t, pictured)

    def turned(self, profile, color='#888888', rough=0.7, segs=28, m=None, picture=None, repeat=1, wrap=None):
        """Spins (radius, height) points round the y axis, listed from the bottom outside upward. Repeat a point for a sharp edge."""
        pr = np.array(profile, float)
        a = np.linspace(0, 2 * math.pi, segs + 1)
        runs, start = [], 0
        for i in range(1, len(pr)):
            if np.allclose(pr[i], pr[i - 1]):
                runs.append((start, i))
                start = i
        runs.append((start, len(pr)))
        lengths = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
        for lo, hi in runs:
            q = pr[lo:hi]
            if len(q) < 2:
                continue
            t = np.gradient(q, axis=0)
            n2 = np.stack([t[:, 1], -t[:, 0]], 1)
            n2 /= np.maximum(np.linalg.norm(n2, axis=1, keepdims=True), 1e-9)
            k = len(q)
            pos = np.stack([np.outer(np.sin(a), q[:, 0]), np.tile(q[:, 1], (segs + 1, 1)), np.outer(np.cos(a), q[:, 0])], -1).reshape(-1, 3)
            nor = np.stack([np.outer(np.sin(a), n2[:, 0]), np.tile(n2[:, 1], (segs + 1, 1)), np.outer(np.cos(a), n2[:, 0])], -1).reshape(-1, 3)
            idx = [[i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1] for i in range(segs) for j in range(k - 1)] + [[i * k + j, (i + 1) * k + j + 1, i * k + j + 1] for i in range(segs) for j in range(k - 1)]
            uvs = None
            if picture and (wrap is None or lo in wrap):
                U = np.repeat((np.linspace(0, repeat, segs + 1) % 1.0001), k)
                L = lengths[lo:hi]
                W = np.tile(1 - (L - L[0]) / max(1e-9, L[-1] - L[0]), segs + 1)
                uvs = uv(picture, U, W)
            self.raw(pos, nor, idx, color, rough, uvs, m)
        return self

    def tube(self, points, r, color='#6b4a2c', rough=0.9, segs=7, m=None):
        """A rope, stick or handle. r may be one number or one per point."""
        p = np.array(points, float)
        rs = np.broadcast_to(np.asarray(r, float), (len(p),))
        t = np.gradient(p, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        up = np.array([0, 1.0, 0]) if abs(t[0][1]) < 0.9 else np.array([1.0, 0, 0])
        pos, nor = [], []
        for i in range(len(p)):
            s = np.cross(up, t[i])
            s /= max(1e-9, np.linalg.norm(s))
            up = np.cross(t[i], s)
            for j in range(segs + 1):
                a = j / segs * 2 * math.pi
                n = math.cos(a) * s + math.sin(a) * up
                pos.append(p[i] + n * rs[i])
                nor.append(n)
        k = segs + 1
        idx = []
        for i in range(len(p) - 1):
            for j in range(segs):
                a, b, c, d = i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j
                idx += [[a, b, c], [a, c, d]]
        for end, sign in ((0, -1), (len(p) - 1, 1)):
            o = len(pos)
            pos.append(p[end])
            nor.append(t[end] * sign)
            ring = [end * k + j for j in range(segs)]
            for j in range(segs):
                tri = [o, ring[j], ring[(j + 1) % segs]]
                idx.append(tri if sign > 0 else tri[::-1])
        return self.raw(pos, nor, idx, color, rough, None, m)

    def sheet(self, fn, nu=8, nv=8, color='#ffffff', rough=0.9, picture=None, m=None, thick=0.0015):
        """Cloth or paper: fn(u, v) gives a point; both sides are drawn. v runs down the picture."""
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij')
        u, v = u.ravel(), v.ravel()
        pos = np.array([fn(a, b) for a, b in zip(u, v)], float)
        idx = []
        for i in range(nu):
            for j in range(nv):
                a, b, c, d = i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1
                idx += [[a, c, b], [a, d, c]]
        idx = np.array(idx)
        n = normals(pos, idx)
        uvs = uv(picture, u, v) if picture else None
        self.raw(pos + n * thick / 2, n, idx, color, rough, uvs, m)
        return self.raw(pos - n * thick / 2, -n, idx[:, ::-1], color, rough, uvs, m)

    def slab(self, outline, thick, color, rough=0.2, m=None, side=None, bevel=0.0015):
        """A flat cut tile: outline is a list of (x, z) seen from above, top at y = thick."""
        o = np.array(outline, float)
        if np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]) > 0:
            o = o[::-1]     # so that the top faces up
        c = o.mean(0)
        inner = c + (o - c) * (1 - bevel / max(1e-6, np.linalg.norm(o - c, axis=1).mean()))
        n = len(o)
        top = np.concatenate([[[c[0], thick, c[1]]], np.stack([inner[:, 0], np.full(n, thick), inner[:, 1]], 1)])
        self.raw(top, np.tile([0, 1.0, 0], (n + 1, 1)), [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)], color, rough, None, m)
        pos, nor, idx = [], [], []
        for i in range(n):
            a, b = o[i], o[(i + 1) % n]
            e = b - a
            q = np.array([-e[1], e[0]])
            q /= max(1e-9, np.linalg.norm(q))
            if q @ ((a + b) / 2 - c) < 0:
                q = -q
            k = len(pos)
            pos += [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], thick, b[1]], [a[0], thick, a[1]]]
            nor += [[q[0], 0, q[1]]] * 4
            t = [[k, k + 1, k + 2], [k, k + 2, k + 3]]
            f = np.cross(np.subtract(pos[k + 1], pos[k]), np.subtract(pos[k + 2], pos[k]))
            idx += t if f @ np.array(nor[k]) > 0 else [x[::-1] for x in t]
        return self.raw(pos, nor, idx, side or color, 0.9, None, m)

    def merged(self):
        base, out = 0, dict(pos=[], nor=[], col=[], uv=[], idx=[])
        for c in self.chunks:
            for k in ('pos', 'nor', 'col', 'uv'):
                out[k].append(c[k])
            out['idx'].append(np.asarray(c['idx']) + base)
            base += len(c['pos'])
        out = {k: np.concatenate(v) for k, v in out.items()}
        out['pos'] = out['pos'] - np.array(self.pivot, float)
        return out
