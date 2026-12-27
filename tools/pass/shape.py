"""The shape of the land: smooth maps seen from above, and the solid rock as one function of (x, y, z)."""
import numpy as np
from noise3 import fbm2, fbm3, hash2, noise3
from plan import BROOK, FALLS, ROAD, SIDE, SUN, nearest, pick, spline


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, sigma):
    """Gaussian blur of a map, edges repeated."""
    r = int(np.ceil(sigma * 3))
    k = np.exp(-.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        b = np.pad(a, [(r, r) if i == axis else (0, 0) for i in (0, 1)], mode='edge')
        n = b.shape[axis] + 2 * r
        size = 1 << int(np.ceil(np.log2(n)))
        shape = [1, 1]
        shape[axis] = -1
        f = np.fft.irfft(np.fft.rfft(b, size, axis) * np.fft.rfft(k, size).reshape(shape), size, axis)
        a = np.take(f, np.arange(2 * r, 2 * r + a.shape[axis]), axis)
    return a.astype(np.float32)


# ---- layers of rock
def strat(x, y, z):
    """Height within the pile of layers. The beds dip toward the west and are gently folded. The shader has the same formula."""
    return y + .16 * x - .27 * z + 2.2 * np.sin(x / 61 + z / 83) + 1.1 * np.sin(z / 37 - x / 53 + 1.3)


Q0, Q1, DQ = -90.0, 330.0, .04


def make_beds(seed=5):
    rng = np.random.default_rng(seed)
    q, beds = Q0, []           # start, thickness, hardness, protrusion
    while q < Q1:
        for _ in range(rng.integers(4, 9)):       # a cliff-forming group
            t = float(np.clip(rng.lognormal(-.05, .55), .32, 2.6))
            beds.append((q, t, 1.0, rng.normal(.08, .20)))
            q += t
            if rng.random() < .45:                # a thin parting between thick beds
                t = rng.uniform(.10, .26)
                beds.append((q, t, .45, -rng.uniform(.18, .42)))
                q += t
        for _ in range(rng.integers(3, 9)):       # a slope-forming group of thin beds
            t = rng.uniform(.14, .42)
            hard = rng.random() < .4
            beds.append((q, t, .3 if hard else 0, rng.uniform(-.25, .05) if hard else -rng.uniform(.35, .7)))
            q += t
    return np.array(beds)


BEDS = make_beds()
_q = np.arange(Q0, Q1, DQ)
_i = np.clip(np.searchsorted(BEDS[:, 0], _q, 'right') - 1, 0, len(BEDS) - 1)
_u = (_q - BEDS[_i, 0]) / BEDS[_i, 1]
_soft = np.where(BEDS[_i, 2] > .6, .22, 2.6 - 1.6 * BEDS[_i, 2])
CUM = np.concatenate([[0], np.cumsum(_soft / _soft.mean() * DQ)[:-1]]).astype(np.float32)
_edge = np.minimum(_u, 1 - _u) * BEDS[_i, 1]        # metres to the nearer face of the bed
OUT = (BEDS[_i, 3] - .16 * np.exp(-_edge / .07) * (BEDS[_i, 2] > .6)).astype(np.float32)
BED = _i.astype(np.int32)
GROUP = np.cumsum((BEDS[:, 2] > .6) & (np.roll(BEDS[:, 2], 1) < .4))[_i].astype(np.int32)


def table(t, q):
    f = np.clip((q - Q0) / DQ, 0, len(t) - 2)
    i = f.astype(np.int32)
    if t.dtype.kind == 'i':
        return t[i]
    return t[i] + (t[i + 1] - t[i]) * (f - i).astype(np.float32)


# ---- maps from above
class Maps:
    """All the smooth maps on one grid; sample() reads them anywhere."""

    def __init__(self, x0, z0, nx, nz, step):
        self.x0, self.z0, self.nx, self.nz, self.step = x0, z0, nx, nz, step
        gx, gz = np.meshgrid(x0 + np.arange(nx) * step, z0 + np.arange(nz) * step)      # rows run along z
        self.gx, self.gz = gx.astype(np.float32), gz.astype(np.float32)
        X, Z = self.gx.ravel(), self.gz.ravel()
        # natural outlines: the plan is pushed about a little, except where the road needs its width
        wx = X + 3.2 * fbm2(X / 27, Z / 27, 3, 1) + .9 * fbm2(X / 6.5, Z / 6.5, 2, 2)
        wz = Z + 3.2 * fbm2(X / 27, Z / 27, 3, 3) + .9 * fbm2(X / 6.5, Z / 6.5, 2, 4)
        line, _ = spline(ROAD, 2.0)
        side, _ = spline(SIDE, 3.0)
        layers = []
        for pts in (line, side):
            d, at, sg = nearest(wx, wz, pts)
            w = np.where(sg > 0, pick(pts, at, 4), pick(pts, at, 3))
            layers.append([d - w, pick(pts, at, 2), pick(pts, at, 5), pick(pts, at, 6), d, at])
        r, s = layers
        true, at, sg = nearest(X, Z, line)
        self.road_d, self.road_at = true.reshape(nz, nx), at.reshape(nz, nx)
        # however the outline wanders, the road keeps nearly all of its width
        r[0] = np.minimum(r[0], true - .90 * np.where(sg > 0, pick(line, at, 4), pick(line, at, 3)))
        k = 1 / (1 + np.exp(np.clip((r[0] - s[0]) / 3.5, -30, 30)))      # 1 near the road, 0 near the side valley
        cl = np.minimum(r[0], s[0])
        shape = lambda a: a.reshape(nz, nx).astype(np.float32)
        mix = lambda i: shape(s[i] + (r[i] - s[i]) * k)
        self.cl = shape(cl)
        px = 1 / step
        self.floor, H, self.lean = blur(mix(1), 5 * px), blur(mix(2), 7 * px), blur(mix(3), 5 * px)
        back = np.clip(self.cl, 0, 400)
        # behind the rim the land is worn into crests and gullies, lower toward the valley so that they never hide it
        wild = smooth(22, 70, back)
        swell = shape(1 + .20 * fbm2(X / 46, Z / 46, 3, 5) + .13 * fbm2(X / 15, Z / 15, 3, 6))
        swell -= wild * shape(.12 * fbm2(X / 15, Z / 15, 3, 6))
        crests = shape(1 - np.abs(fbm2(X / 88 + .5 * fbm2(X / 60, Z / 60, 2, 21), Z / 88, 4, 20)) * 1.9)
        gullies = shape(1 - np.abs(fbm2(X / 31, Z / 31 + .6 * fbm2(X / 40, Z / 40, 2, 23), 3, 22)) * 2)
        worn = (26 * (np.clip(crests, 0, 1) ** 2 - .4) + 8 * (np.clip(gullies, 0, 1) - .5)) * smooth(-445, -350, shape(Z))
        self.top = self.floor + H * swell + 13 * smooth(0, 70, back) + np.minimum(back * .12, 26) + wild * worn
        # a thin fin of rock cannot stand as high as a broad mountain, or it would be all holes
        broad = self.widest(self.cl, 9.0)
        self.top = np.minimum(self.top, self.floor + 3 + np.maximum(broad - 6, 0) / np.maximum(self.lean, .05) * .75)
        # the first sun must pass: nothing north-east of the basin may stand higher than its rays, less a margin
        az, el = np.radians(SUN[0]), np.radians(SUN[1])
        ox, oz = X - 22, Z + 236
        t = ox * np.cos(az) + oz * np.sin(az)
        off = np.abs(-ox * np.sin(az) + oz * np.cos(az))
        rays = shape(5 + np.clip(t, 0, None) * np.tan(el) * .74 + np.clip(off - 26, 0, None) * .8 + np.clip(-6 - t, 0, 99) * 6)
        self.top = np.minimum(self.top, np.maximum(rays, self.floor + 1))
        # talus at the foot of the walls, soil on the gentle slopes, and the plateau above
        rubble = shape(.5 + .75 * fbm2(X / 19, Z / 19, 3, 7))
        foot = smooth(-6.5, 1.0, self.cl) ** 1.6
        tight = smooth(.10, .30, self.lean)
        pool = np.hypot(shape(X) - BROOK[0][0], shape(Z) - BROOK[0][1] - 1)       # feet have trodden the ground flat round the spring
        self.talus = smooth(2.0, 8.0, pool) * foot * np.clip(rubble, .08, 1.3) * (0.35 + 2.5 * tight)
        self.soil = smooth(.55, 1.05, self.lean)
        small = shape(.22 * fbm2(X / 9, Z / 9, 3, 8) + .05 * fbm2(X / 1.7, Z / 1.7, 2, 9))
        wall = np.maximum(self.cl, 0) / np.maximum(self.lean, .05)
        slope = np.minimum(wall * (1 + .16 * shape(fbm2(X / 23, Z / 23, 3, 10))) - .35, self.top - self.floor)
        base = self.floor + self.talus + small * (.35 + .65 * smooth(1.5, 6, self.road_d.astype(np.float32)))
        self.ground = np.where(wall > 0, base + np.maximum(slope, 0) * self.soil, base).astype(np.float32)
        plateau = smooth(1.0, 1.25, wall / np.maximum(self.top - self.floor, 1))
        self.ground = np.maximum(self.ground, np.where(plateau > 0, self.top - 1.6 + 2.0 * plateau + small * 2, -99)).astype(np.float32)
        self.wall = wall
        self.carve_brook()

    def widest(self, a, reach):
        """The highest value within `reach` metres."""
        n = int(round(reach / self.step))
        for axis in (0, 1):
            p = np.pad(a, [(n, n) if i == axis else (0, 0) for i in (0, 1)], mode='edge')
            a = np.max(np.stack([np.take(p, np.arange(k, k + a.shape[axis]), axis) for k in range(0, 2 * n + 1, max(1, n // 6))]), 0)
        return blur(a, n / 3)

    def carve_brook(self):
        """Cuts the bed of the brook and works out where its water stands."""
        line, s = spline(np.column_stack([BROOK, np.zeros(len(BROOK))]), 1.0)
        bed = self.sample(self.floor, line[:, 0], line[:, 1]) - .52
        falls = np.zeros_like(s)
        for at, drop in FALLS:
            falls += drop * smooth(at - .25, at + .25, s)
        # water never runs uphill: smooth between the falls, step at them
        level = np.minimum.accumulate(bed + falls)
        k = np.exp(-.5 * (np.arange(-24, 25) / 8) ** 2)
        level = np.convolve(np.pad(level, 24, mode='edge'), k / k.sum(), 'valid')
        level = np.minimum.accumulate(level) - falls
        self.brook = np.column_stack([line[:, 0], line[:, 1], line[:, 2], level + .20])      # x, z, width, water level
        d, at, _ = nearest(self.gx.ravel(), self.gz.ravel(), line)
        d, at = d.reshape(self.gx.shape), at.reshape(self.gx.shape)
        half = np.interp(at, np.arange(len(line)), line[:, 2]) / 2 + 1.0 * smooth(4.5, 1.5, at)      # it begins as a pool
        # the water's edge wanders, and bars of gravel lie in the bed
        n = lambda size, k: fbm2(self.gx.ravel() / size, self.gz.ravel() / size, 2, k).reshape(d.shape)
        d = np.maximum(d + .75 * n(4.2, 14) + .28 * n(1.3, 15), 0)
        base = np.interp(at, np.arange(len(line)), level).astype(np.float32)
        self.brook_d, self.brook_at = d - half, at
        # gentle banks at the fords, steeper elsewhere
        ford = smooth(5.0, 1.8, self.road_d)
        reach = 1.1 + 2.2 * ford
        rough = .07 * n(.9, 11) + .30 * smooth(.05, .55, n(3.1, 16)) * smooth(5, 9, self.road_d) * (d < half)
        bank = base + rough + np.where(d < half, .10 * (d / half) ** 2, .10 + (d - half) / reach * .55
                                        + np.clip(d - half - reach, 0, 99) * .9)
        k = .18                              # rounded where the bank meets the meadow
        a, b = self.ground, bank
        h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
        self.ground = (b * (1 - h) + a * h - k * h * (1 - h)).astype(np.float32)

    def sample(self, a, x, z):
        fx, fz = np.clip((x - self.x0) / self.step, 0, self.nx - 1.001), np.clip((z - self.z0) / self.step, 0, self.nz - 1.001)
        i, j = fx.astype(np.int32), fz.astype(np.int32)
        u, v = (fx - i).astype(np.float32), (fz - j).astype(np.float32)
        return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v


def cached(folder, name, **grid):
    """The same maps for every step of the build; worked out once per version of the scripts."""
    import hashlib, os, pickle
    here = os.path.dirname(os.path.abspath(__file__))
    sources = b''.join(open(os.path.join(here, f), 'rb').read() for f in ('plan.py', 'shape.py', 'noise3.py'))
    key = hashlib.md5(sources + repr(grid).encode()).hexdigest()[:10]
    path = os.path.join(folder, f'{name}-{key}.pkl')
    if not os.path.exists(path):
        os.makedirs(folder, exist_ok=True)
        with open(path, 'wb') as f:
            pickle.dump(Maps(**grid), f, 4)
    with open(path, 'rb') as f:
        return pickle.load(f)


# ---- joints: upright cracks that cut the beds into blocks
def lattice(u, v, seed, jitter=.32):
    """Uneven rectangular cells. Returns the cell numbers and the distance to the nearest edge, in cells."""
    iu, iv = np.floor(u), np.floor(v)
    def shift(k, s): return (hash2(k.astype(np.int64), np.full_like(k, s, dtype=np.int64), seed) - .5) * 2 * jitter
    a, b = iu + shift(iu, 1), iu + 1 + shift(iu + 1, 1)
    iu2 = np.where(u < a, iu - 1, np.where(u >= b, iu + 1, iu))
    eu = np.minimum(np.abs(u - a), np.abs(u - b))
    a, b = iv + shift(iv, 2), iv + 1 + shift(iv + 1, 2)
    iv2 = np.where(v < a, iv - 1, np.where(v >= b, iv + 1, iv))
    ev = np.minimum(np.abs(v - a), np.abs(v - b))
    return iu2.astype(np.int64), iv2.astype(np.int64), eu, ev


A1, A2 = np.radians(24), np.radians(118)


def rock(maps, x, y, z, detail=True):
    """Positive inside the rock, in metres (roughly)."""
    m = maps
    cl, lean, floor, top, away = (m.sample(a, x, z) for a in (m.cl, m.lean, m.floor, m.top, m.road_d))
    q = strat(x, y, z)
    qf = strat(x, floor - 1.5, z)
    back = lean * (table(CUM, q) - table(CUM, qf))
    f = 0
    # big buttresses and chimneys along the master joints
    bx, bz = x + 1.2 * noise3(x / 9, y / 14, z / 9), z + 1.2 * noise3(x / 9 + 7, y / 14, z / 9 + 3)
    u, v = bx * np.cos(A1) + bz * np.sin(A1), bx * np.cos(A2) + bz * np.sin(A2)
    group = table(GROUP, q)
    i, j, eu, ev = lattice(u / 7.5, v / 6.2, 3)
    strong = smooth(-2.0, 4.0, y - floor) * .65 + .35
    f = f + strong * (2.9 * (hash2(i, j, 11) - .5) + 1.0 * (hash2(i * 7 + group, j, 12) - .5))
    edge = np.minimum(eu * 7.5, ev * 6.2)
    f = f - .75 * strong * np.exp(-(edge / .30) ** 2)
    f = f + 1.5 * fbm3(x / 13, y / 17, z / 13, 3) - .3
    if detail:
        bed = table(BED, q)
        f = f + table(OUT, q)
        # each bed has its own finer cracks
        k = (hash2(bed, bed * 0 + 5, 21) * 40)
        cell = .9 + 1.6 * hash2(bed, bed * 0 + 6, 22)
        i, j, eu, ev = lattice((u + k) / cell, (v - k) / (cell * 1.2), 31, .36)
        f = f + .55 * (hash2(i * 13 + bed, j * 5 - bed, 32) - .55)
        edge = np.minimum(eu * cell, ev * cell * 1.2)
        f = f - .20 * np.exp(-(edge / .085) ** 2)
        f = f + .13 * fbm3(x / 1.3, y / 1.0, z / 1.3, 3)
    over = top - y + 1.3 * fbm3(x / 5.5, y * 0 + 3.3, z / 5.5, 3) + (table(OUT, q) * .8 if detail else 0)
    # over the road itself the rock may only stand back, not reach out
    room = smooth(4.0, 11.0, away + np.clip(y - floor - 6, 0, 9) * .5)
    f = cl - back + np.where(f > 0, f * room, f)
    n = np.sqrt(1 + (lean * .8) ** 2)
    return np.minimum(f / n, over * .8)


def sun_shadow(height, step, azimuth, elevation, far=420.0):
    """For a height map with rows along +Z and columns along +X: the height below which each point lies in shade."""
    dx, dz, rise = np.cos(np.radians(azimuth)), np.sin(np.radians(azimuth)), np.tan(np.radians(elevation))
    out = np.full(height.shape, -1e3, np.float32)
    nz, nx = height.shape
    gx, gz = np.meshgrid(np.arange(nx, dtype=np.float32), np.arange(nz, dtype=np.float32))
    t = 1.5 * step
    while t < far:
        fx, fz = gx + dx * t / step, gz + dz * t / step
        i, j = np.clip(fx.astype(np.int32), 0, nx - 2), np.clip(fz.astype(np.int32), 0, nz - 2)
        u, v = np.clip(fx - i, 0, 1), np.clip(fz - j, 0, 1)
        h = (height[j, i] * (1 - u) + height[j, i + 1] * u) * (1 - v) + (height[j + 1, i] * (1 - u) + height[j + 1, i + 1] * u) * v
        out = np.maximum(out, h - t * rise)
        t *= 1.0 + .012
        t += step * .6
    return out
