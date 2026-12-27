"""What the scenes of every place share: colours, a sitting pose, crates, straw and turned things."""
import math
import numpy as np
from sculpt import Sculpt, V, frame, srgb, wobble, apply
from props import Part, uv
from people import person, Cloth, STAND, CROSS, GREY, HAIR, folds
import animals as zoo
import wild

WOOD, OLD_WOOD, STRAW, CLAY, BRASS, IRON = '#8a6238', '#6d4e31', '#c9a95e', '#a8683f', '#c99a48', '#9b9791'
SIT = dict(hip=(0, .50, -.05), chest=(0, .84, -.02), head=(0, 1.12, .03), knees=[(.13, .50, .36), (-.13, .50, .36)], feet=[(.12, .06, .42), (-.12, .06, .38)], toes=[(0, 0, 1), (0, 0, 1)])


def crate(p, c, size, m=None, color=WOOD, seed=1):
    """A slatted box with a frame, c is the middle of its foot."""
    x, y, z = size
    M = frame(c) if m is None else m @ frame(c)
    rng = np.random.default_rng(seed)
    tone = lambda: tuple(srgb(color) * rng.uniform(.82, 1.1))
    n = max(2, round(y / .13))
    for i in range(n):
        h = y / n
        for s in (1, -1):
            p.box((0, h * (i + .5), s * (z / 2 - .012)), (x - .01, h - .012, .02), tone(), .88, .004, M)
            p.box((s * (x / 2 - .012), h * (i + .5), 0), (.02, h - .012, z - .03), tone(), .88, .004, M)
    for sx in (1, -1):
        for sz in (1, -1):
            p.box((sx * (x / 2 - .015), y / 2, sz * (z / 2 - .015)), (.05, y, .05), tone(), .88, .005, M)
    k = max(2, round(z / .12))
    for i in range(k):
        p.box((0, y + .009, -z / 2 + z / k * (i + .5)), (x + .02, .018, z / k - .008), tone(), .88, .004, M)
    return y + .018


def straw(p, c, r, n=60, seed=2, lift=.05):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        a, q, t = rng.uniform(0, 6.28), r * math.sqrt(rng.uniform(0, 1)), rng.uniform(0, 6.28)
        l = rng.uniform(.05, .13)
        o = V(c[0] + math.cos(a) * q, c[1] + rng.uniform(.003, lift), c[2] + math.sin(a) * q)
        d = V(math.cos(t) * l, rng.uniform(-.01, .02), math.sin(t) * l)
        p.tube([o - d / 2, o + V(0, .006, 0), o + d / 2], .0024, tuple(srgb(STRAW) * rng.uniform(.7, 1.15)), segs=3)


def spin(p, profile, color, rough=.7, at=(0, 0, 0), segs=28, **k):
    return p.turned(profile, color, rough, segs, frame(at) if not isinstance(at, np.ndarray) else at, **k)


def jar_profile(h, r, mouth):
    return [(r * .45, 0), (r * .62, h * .06), (r * .93, h * .34), (r, h * .55), (r * .90, h * .76), (mouth * 1.02, h * .92), (mouth * 1.0, h * .95), (mouth * 1.16, h * .975), (mouth * 1.16, h), (mouth * .98, h), (mouth * .92, h * .95), (r * .80, h * .74), (r * .86, h * .5)]


def drops(p, points, r=.05):
    for i, (x, z, k) in enumerate(points):
        spin(p, [(r * k, .003), (r * k * .9, .0055), (.0001, .006)], '#4a3b2b', .06, (x, 0, z), 18)


def at(m, *p):
    """A point of frame m in the scene's own space."""
    return apply(m, V(*p)[None])[0]


def round_about(axis, back, length, middle=0.0):
    """For Sculpt.dress: u runs once round an axis, v along it over `length` metres. The seam lies on the side of `back`."""
    axis, back = 'xyz'.index(axis), V(*back)
    other = np.cross(np.eye(3)[axis], back)

    def where(p):
        return .5 + np.arctan2(p @ other, -(p @ back)) / 6.2832, .5 + (p[:, axis] - middle) / length
    return where


def laid_over(x, y, z, width, length):
    """For Sculpt.dress: a blanket over someone lying along z, with its middle at x, y, z."""
    return lambda p: (.5 + np.arctan2(p[:, 0] - x, np.maximum(p[:, 1] - y, -.05) + .02) / 3.1416 * width, .5 + (p[:, 2] - z) / length)


def boot(p, m, color, sole='#33241a', tris=700):
    """A tall soft boot for the left foot, 34 cm high, toe toward +Z, open at the top."""
    s = Sculpt(cell=.0095, tris=tris, blend=.03, soft=.003, crisp=True).under(m).paint(color, .62)
    s.limb((0, .055, -.05), (0, .31, -.055), .046, .062).limb((0, .050, -.04), (0, .038, .11), .046, .034)
    s.path([(0, .036, .11), (0, .046, .145), (0, .068, .158)], [.026, .015, .007], blend=.014)
    s.paint('#d8b661').ring((0, .335, -.056), .056, .009, blend=.004)
    s.cut_ball((0, .365, -.056), (.048, .075, .048), .006)
    s.paint(sole, .8).ball((0, .008, .025), (.044, .012, .14), blend=.003)
    p.clay(s)


def lying(x, z, yaw, scale=.8, y=.135):
    """A frame in which a standing person lies on their back with the head at x, z and the feet toward yaw."""
    return frame((x, y, z), yaw=yaw, scale=scale) @ frame(pitch=math.pi / 2) @ frame((0, -1.55, 0))


def surface(sculpt, origin, direction, far=2.0):
    """The outermost point of a Sculpt seen from origin along direction, and the way the surface faces there."""
    o, d = V(*origin), V(*direction) / np.linalg.norm(direction)
    t = np.linspace(0, far, 160)
    inside = np.flatnonzero(sculpt.field(o + t[:, None] * d) < 0)
    lo, hi = t[inside[-1]], min(far, t[inside[-1]] + far / 159)
    for _ in range(12):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if sculpt.field((o + mid * d)[None])[0] < 0 else (lo, mid)
    p = o + lo * d
    return p, sculpt.gradient(p[None])[0][0]


def blades(p, list_, color, rough=.95):
    """Flat stalks of hay or grass, two sided. list_ holds (from, to, across, brightness)."""
    pos, nor, idx, col = [], [], [], []
    for a, b, w, k in list_:
        n = np.cross(b - a, w)
        n /= max(1e-9, np.linalg.norm(n))
        for sg in (1, -1):
            i = len(pos)
            pos += [a - w, a + w, b + w * .3, b - w * .3]
            nor += [n * sg] * 4
            col += [np.clip(srgb(color) * k, 0, 1)] * 4
            idx += [[i, i + 2, i + 1], [i, i + 3, i + 2]] if sg > 0 else [[i, i + 1, i + 2], [i, i + 2, i + 3]]
    col = np.array(col)
    p.raw(pos, nor, idx, lambda _: col, rough)
