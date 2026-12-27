"""Clay that knows its bones: every solid belongs to a bone, and skin near a joint follows both."""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'finds'))
from sculpt import Sculpt, V, srgb  # noqa: E402

EYE = '#120e0b'
BIRD = ['body', 'neck', 'head', 'tail', 'legL', 'footL', 'legR', 'footR', 'wingL', 'handL', 'wingR', 'handR', 'foldL', 'foldR']
BEAST = ['hips', 'chest', 'neck', 'head', 'earL', 'earR', 'tail', 'brush',
         'armL', 'shinL', 'hoofL', 'armR', 'shinR', 'hoofR', 'thighL', 'shankL', 'heelL', 'thighR', 'shankR', 'heelR']


class Clay(Sculpt):
    """A Sculpt with on(bone) and hair(length). joint: metres over which two bones share the skin."""

    def __init__(self, bones, joint=.02, **k):
        super().__init__(**k)
        self.bones, self.joint, self.bone, self.length, self.tags = bones, joint, bones[0], 0.0, []

    def on(self, bone):
        self.bone = bone
        return self

    def hair(self, metres):
        self.length = metres
        return self

    def _add(self, *a, **k):
        super()._add(*a, **k)
        self.tags.append((self.bones.index(self.bone), self.length))
        return self

    def skin(self, p):
        """For each point its two strongest bones, the weight of the first, and the length of its hair."""
        far = np.full((len(p), len(self.bones)), 9.0)
        hair, total = np.zeros(len(p)), np.zeros(len(p))
        solids = [(s, t) for s, t in zip(self.solids, self.tags) if not s.cut]
        d = np.stack([self._raw(s, p) for s, _ in solids], 1)
        near = np.exp(-(d - d.min(1, keepdims=True)) / .006)
        for i, (_, (bone, length)) in enumerate(solids):
            far[:, bone] = np.minimum(far[:, bone], d[:, i])
            hair += near[:, i] * length
            total += near[:, i]
        w = np.exp(-(far - far.min(1, keepdims=True)) / self.joint)
        order = np.argsort(-w, axis=1)[:, :2]
        a, b = np.take_along_axis(w, order, 1).T
        return order, a / (a + b), hair / total


class Model:
    """An animal: skin from several clays, feathers on cards, and the rest position of its joints."""

    def __init__(self, bones, pivots):
        self.bones, self.pivots = bones, {k: V(*v) for k, v in pivots.items()}
        self.parts = []

    def clay(self, *clays, share=1.0, plume=0.0):
        """share: how many triangles to keep, for the copy seen from far away. plume: length of the body feathers."""
        for c in clays:
            c.tris = max(60, int(c.tris * share))
            c.cell *= 1 if share == 1 else 1.35
            m = c.mesh()
            order, weight, hair = c.skin(m['pos'])
            n = len(m['pos'])
            self.parts.append(
                dict(
                    pos=m['pos'], nor=m['nor'], col=m['col'], uv=np.tile([-1.0, plume * 10], (n, 1)), bone=order, weight=weight,
                    hair=hair, idx=m['idx'],
                )
            )
        return self

    def feather(self, bone, root, direction, up, long, wide, tint, quarter=0, bend=0.0, steps=2, rough=.75, tip=None):
        """One feather on a bent card. quarter: 0 flight, 1 tail, 2 covert, 3 down. tip: colour of its outer third."""
        root, d, up = V(*root), V(*direction), V(*up)
        d /= np.linalg.norm(d)
        right = np.cross(d, up)
        right /= np.linalg.norm(right)
        u0, v0 = quarter % 2 * .5, .5 if quarter < 2 else 0.0
        # the feather fills only the middle of its quarter
        u1, u2 = u0 + .25 - .135, u0 + .25 + .135
        pos, nor, col, uv = [], [], [], []
        p = root.copy()
        for i in range(steps + 1):
            t = i / steps
            n = np.cross(right, d)
            c = srgb(tint) if tip is None or t < .7 else srgb(tip)
            for s, u in ((-1, u1), (1, u2)):
                pos.append(p + right * s * wide / 2)
                nor.append(n if n @ up > 0 else -n)
                col.append([*c, rough])
                uv.append([u, v0 + .01 + t * .48])
            d = d - up / np.linalg.norm(up) * bend / steps
            d /= np.linalg.norm(d)
            p = p + d * long / steps
        idx = [t for i in range(steps) for t in ([2 * i, 2 * i + 1, 2 * i + 2], [2 * i + 1, 2 * i + 3, 2 * i + 2])]
        n = len(pos)
        k = self.bones.index(bone)
        self.parts.append(
            dict(
                pos=np.array(pos), nor=np.array(nor), col=np.array(col), uv=np.array(uv), bone=np.full((n, 2), k), weight=np.ones(n),
                hair=np.zeros(n), idx=np.array(idx),
            )
        )

    def eye(self, bone, at, out, r, iris, rim='#1a1310', pupil=(.45, .45), share=1.0):
        """A wet ball with a rim, an iris and a pupil that looks along `out`. r: (up, forward, thickness);
        pupil: its height and width against the eye."""
        rings, turns = (7, 16) if share == 1 else (2, 6)
        out = V(*out) / np.linalg.norm(out)
        side = np.cross((0, 1, 0), out)
        side /= np.linalg.norm(side)
        up = np.cross(out, side)
        pos, nor, col = [V(*at) + out * r[2]], [out], [[*srgb(EYE), .06]]
        for i in range(1, rings + 1):
            a = i / rings * math.pi / 2
            for k in range(turns):
                b = k / turns * 2 * math.pi
                n = out * math.cos(a) + (up * math.sin(b) + side * math.cos(b)) * math.sin(a)
                pos.append(V(*at) + out * r[2] * math.cos(a) + (up * math.sin(b) * r[0] + side * math.cos(b) * r[1]) * math.sin(a))
                nor.append(n)
                inside = math.hypot(math.sin(b) * math.sin(a) / pupil[0], math.cos(b) * math.sin(a) / pupil[1]) < 1
                col.append([*srgb(EYE if inside else iris if i < rings - 1 else rim), .08])
        idx = [[0, 1 + k, 1 + (k + 1) % turns] for k in range(turns)]
        for i in range(rings - 1):
            for k in range(turns):
                a, b = 1 + i * turns + k, 1 + i * turns + (k + 1) % turns
                idx += [[a, a + turns, b], [b, a + turns, b + turns]]
        n, k = len(pos), self.bones.index(bone)
        self.parts.append(
            dict(
                pos=np.array(pos), nor=np.array(nor), col=np.array(col), uv=np.tile([-1.0, 0.0], (n, 1)), bone=np.full((n, 2), k),
                weight=np.ones(n), hair=np.zeros(n), idx=np.array(idx),
            )
        )

    def merged(self):
        out, base = {k: [] for k in ('pos', 'nor', 'col', 'uv', 'bone', 'weight', 'hair', 'idx')}, 0
        for p in self.parts:
            for k in out:
                out[k].append(p[k] + base if k == 'idx' else p[k])
            base += len(p['pos'])
        return {k: np.concatenate(v) for k, v in out.items()}


def blend(a, b, k):
    k = np.clip(k, 0, 1)[:, None]
    return srgb(a) * (1 - k) + srgb(b) * k


def paint_at(color, p):
    """A colour, or what a painting function gives at these points."""
    return color(p) if callable(color) else srgb(color)


def wing(model, side, shoulder, span, chord, colors, primaries=10, secondaries=9, point=1.0, slots=0.0, share=1.0):
    """
    An open wing in the plane of the back. point: how much longer the outer feathers are. slots: gaps at the tip.
    colors: covert, second row, flight feather, its tip, and the bar.
    """
    L = 'L' if side > 0 else 'R'
    s = V(*shoulder)
    wrist = s + V(side * span * .40, .004, chord * .16)
    covert, second, flight, tip, bar = colors
    up = (0, 1, 0)
    step = 1 if share == 1 else 2
    for i in range(0, secondaries, step):
        t = (i + .5) / secondaries
        root = s + (wrist - s) * t + V(0, .002, -.05 * chord)
        model.feather(
            'wing' + L, root, (side * (.10 + .25 * t), 0, -1), up, chord * (.92 + .1 * t), chord * .32 * step, flight, bend=.10, tip=tip,
            steps=1 if share < 1 else 2,
        )
    for i in range(0, primaries, step):
        t = i / (primaries - 1)
        a = .30 + 1.02 * t ** .85                          # 0 points back, 1.57 points out
        root = wrist + V(side * span * .10 * t, .003 + .0006 * i, chord * (.02 - .06 * t))
        long = span * (.40 + .22 * t * point) * (1 - .22 * max(0, t - .85) * 6 * (1 - point * .8))
        model.feather(
            'hand' + L, root, (side * math.sin(a), 0, -math.cos(a)), up, long,
            chord * (.27 - .08 * t * slots) * (1 if step == 1 else 1.7), flight, bend=.12, tip=tip, steps=1 if share < 1 else 3,
        )
    if share < 1:
        rows = ((.62, .5, covert, .010),)
    else:
        rows = ((.66, .24, bar or second, .006), (.52, .22, second, .010), (.34, .20, covert, .014))
    for long, wide, tint, lift in rows:
        count = 5 if share < 1 else 9
        for i in range(count):
            t = (i + .3) / count
            root = s + (wrist - s) * t + V(0, lift * chord * 3, chord * .10)
            model.feather(
                'wing' + L, root, (side * (.05 + .3 * t), -.02, -1), up, chord * long, chord * wide * 9 / count * .8, tint, quarter=2,
                bend=.15, steps=1,
            )
        for i in range(max(3, count // 2)):
            t = i / max(2, count // 2 - 1)
            root = wrist + V(side * span * .09 * t, lift * chord * 3, chord * (.10 - .08 * t))
            a = .35 + .85 * t
            model.feather(
                'hand' + L, root, (side * math.sin(a), -.02, -math.cos(a)), up, chord * long * .95, chord * wide * 1.3, tint, quarter=2,
                bend=.15, steps=1,
            )


def folded(model, side, clays, bone, box, colors, bars, tips, count, share=1.0):
    """
    Feathers in rows on a closed wing. box: (front z, back z, bottom y, top y). colors: a tint or a painting function.
    bars: {row: tint of its tips}. The rows run from the shoulder to the tail; the last ones are the flight feathers.
    """
    front, back, low, high = box
    rows, across = count if share == 1 else (3, 3)
    long = (front - back) / rows

    def surface(p):
        x = np.full(len(p), side * .5 * (high - low) * 4)
        for _ in range(24):
            q = np.column_stack([x, p])
            x = x - side * np.min([c.field(q) for c in clays], 0) * .9
        q = np.column_stack([x, p])
        g = np.stack([c.gradient(q)[0] for c in clays])
        return q, g[np.argmin([c.field(q) for c in clays], 0), np.arange(len(p))]

    # from the tail forward, so that every row lies on the one behind it
    for r in reversed(range(rows)):
        t = r / rows
        z = np.full(across, front - (front - back) * t)
        y = low + (high - low) * (1 - (np.arange(across) + (.5 if r % 2 else .15)) / across) * (1 - .35 * t) + (high - low) * .22 * t
        at, out = surface(np.column_stack([y, z]))
        ahead, _ = surface(np.column_stack([y - long * .30, z - long]))
        for i in range(across):
            d = ahead[i] - at[i]
            tint = colors(at[i:i + 1])[0] if callable(colors) else colors
            late = t > .62
            model.feather(bone, at[i] + out[i] * long * (.05 + .05 * (1 - t)), d - out[i] * np.dot(d, out[i]) * .5, out[i],
                long * (1.7 if not late else 2.2), (high - low) / across * 2.1,
                          tips if late else tint, quarter=0 if late else 2, bend=.10, steps=1 if share < 1 or not late else 2,
                              tip=bars.get(r))
