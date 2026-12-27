"""The maps the page needs: ground heights, distances for scattering things, open sky, reflected light, and the walls the camel cannot pass.
  <python with numpy> tools/pass/build_maps.py <work folder>"""
import os
import sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pack import pack, split
from plan import ROAD, SUN, spline
from shape import BEDS, blur, cached, rock, smooth, sun_shadow

OUT = os.path.join(HERE, '../../public/models')
NEAR = dict(x0=-112, z0=-506, nx=481, nz=1153, step=.5)
WIDE = dict(x0=-300, z0=-560, nx=534, nz=641, step=1.5)


def relief_of(m):
    return np.maximum(m.ground, np.minimum(m.floor + np.clip(m.cl, 0, None) / np.maximum(m.lean, .05), m.top))


def distance(mask, step, far=40):
    """Distance in metres from each cell to the nearest true cell (chamfer, good to a few per cent)."""
    d = np.where(mask, 0, 1e6).astype(np.float32)
    a, b = step, step * 1.4142
    for _ in range(2):
        for flip in (1, -1):
            e = d[::flip]
            for j in range(1, len(e)):
                p = e[j - 1]
                row = np.minimum(e[j], p + a)
                row[1:] = np.minimum(row[1:], p[:-1] + b); row[:-1] = np.minimum(row[:-1], p[1:] + b)
                x = np.arange(len(row)) * a      # along the row, both ways
                row = np.minimum.accumulate(row - x) + x
                row = (np.minimum.accumulate((row + x)[::-1])[::-1]) - x
                e[j] = row
    return np.minimum(d, far)


def open_sky(relief, step, x0, z0, gx, gz, y, turns=16):
    """Share of the sky's light that reaches points (0..1), from the height map."""
    out = np.zeros(gx.shape, np.float32)
    nz, nx = relief.shape
    for k in range(turns):
        a = (k + .5) / turns * 2 * np.pi
        up, t = np.zeros(gx.shape, np.float32), 2.0
        while t < 190:
            i = np.clip(((gx + np.cos(a) * t - x0) / step).astype(np.int32), 0, nx - 1)
            j = np.clip(((gz + np.sin(a) * t - z0) / step).astype(np.int32), 0, nz - 1)
            up = np.maximum(up, (relief[j, i] - y) / t)
            t *= 1.22
        out += 1 / (1 + up * up)
    return out / turns


def outline(solid, free_from, step, x0, z0):
    """The edge of the ground that can be reached from the road, as closed lines."""
    nz, nx = solid.shape
    seen = np.zeros_like(solid)
    stack = [free_from]
    seen[free_from] = True
    while stack:
        j, i = stack.pop()
        for a, b in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
            if 0 <= a < nz and 0 <= b < nx and not solid[a, b] and not seen[a, b]:
                seen[a, b] = True; stack.append((a, b))
    f = blur(seen.astype(np.float32), 1.3) - .5
    # marching squares: each cell the edge runs through gives one or two steps of a line
    segs = {}
    cross = lambda a, b: a / (a - b)
    sign = f > 0
    count = sign[:-1, :-1].astype(int) + sign[1:, :-1] + sign[:-1, 1:] + sign[1:, 1:]
    for j, i in np.argwhere((count > 0) & (count < 4)):
        c = [f[j, i], f[j, i + 1], f[j + 1, i + 1], f[j + 1, i]]
        ends = [('h', j, i), ('v', j, i + 1), ('h', j + 1, i), ('v', j, i)]
        ins, outs, at = [], [], {}
        for k in range(4):
            a, b = c[k], c[(k + 1) % 4]
            if (a > 0) == (b > 0):
                continue
            t = cross(a, b)
            at[k] = [(i + t, j), (i + 1, j + t), (i + 1 - t, j + 1), (i, j + 1 - t)][k]
            (outs if a > 0 else ins).append(k)
        for p, q in zip(outs, ins):
            segs[ends[p]] = (ends[q], at[p], at[q])
    loops = []
    while segs:
        _, (nxt, a, b) = segs.popitem()
        line = [a, b]
        while nxt in segs:
            nxt, _, b = segs.pop(nxt)
            line.append(b)
        loops.append(np.array(line) * step + [x0, z0])
    return seen, loops


def drawn_ground(m, w, ground, edge, rocky):
    """Height of the ground where the page draws it, -99 elsewhere: the rules of createGround and createHills in land.js.
    Rock may be left out only below this."""
    corners = lambda a: np.stack([a[:-1, :-1], a[1:, :-1], a[:-1, 1:], a[1:, 1:]])
    near = np.zeros(ground.shape, bool)
    rise = np.ptp(corners(ground), 0)
    near[:-1, :-1] = (corners(edge).max(0) > -7) & ((rise < 1.3) | (edge[:-1, :-1] > -.2) | (m.soil[:-1, :-1] > .353))
    # the hills: cells of 3 m
    h, stony = w.ground[::2, ::2], rocky[::2, ::2]
    tall = np.ptp(corners(h), 0)
    i, j = ((m.gx - w.x0) / 3).astype(int), ((m.gz - w.z0) / 3).astype(int)
    hills = (corners(stony).min(0)[j, i] <= 150 / 255) & ((tall[j, i] <= 5) | (m.soil > .37))
    hill = np.stack([a[j, i] for a in corners(h)]).min(0) - .12
    out = np.where(near, ground, np.where(hills, hill, -99))
    # nothing is certain within a step of a place without ground
    bare = distance(out < -98, m.step) < .8
    return np.where(bare, -99, out).astype(np.float32)


def simplify(p, tol):
    if len(p) < 3:
        return p
    a, b = p[0], p[-1]
    d = b - a
    L = np.hypot(*d)
    off = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / L if L > 1 else np.hypot(*(p - a).T)
    k = int(off.argmax())
    return np.vstack([simplify(p[:k + 1], tol)[:-1], simplify(p[k:], tol)]) if off[k] > tol and 0 < k < len(p) - 1 else np.array([a, b])


if __name__ == '__main__':
    sys.setrecursionlimit(10000)
    m, w = cached(sys.argv[1], 'near', **NEAR), cached(sys.argv[1], 'wide', **WIDE)
    relief = relief_of(w)
    line, s = spline(ROAD, 1.0)
    X, Z, G = m.gx.ravel(), m.gz.ravel(), m.ground.ravel()

    # where a camel can stand: no rock between its knees and the rider's hat, and no steep slope (the brook's banks do not count)
    near = (m.road_d < 34).ravel()
    hit = np.zeros(len(X), bool)
    for up in (.35, .9, 1.6, 2.4, 3.2):
        hit[near] |= rock(m, X[near], G[near] + up, Z[near]) > -.10
    calm = m.floor + m.talus + np.maximum(np.minimum(m.wall, m.top - m.floor) - .35, 0) * m.soil
    dz, dx = np.gradient(blur(calm, 1.2), m.step)
    hit = hit.reshape(m.ground.shape) | (np.hypot(dx, dz) > .52) | ((m.ground - m.floor - m.talus > 3) & (m.soil < .4))
    hit |= (m.road_d >= 33.5) | (m.gz > 6) | (m.gz < -500)
    start = (int((-35 - m.z0) / m.step), int((-3.5 - m.x0) / m.step))
    grown = distance(hit, m.step) < .55
    seen, loops = outline(grown, start, m.step, m.x0, m.z0)
    boxes, deep = [], 2.6
    for loop in loops:
        if len(loop) < 12:
            continue
        cut = simplify(loop, .30)
        for a, b in zip(cut[:-1], cut[1:]):
            L = np.hypot(*(b - a))
            if L < .05:
                continue
            u = (b - a) / L
            n = np.array([u[1], -u[0]])
            mid = (a + b) / 2
            t = mid + n * .8                      # the box must lie on the rock's side of the line
            j, i = int(round((t[1] - m.z0) / m.step)), int(round((t[0] - m.x0) / m.step))
            if 0 <= j < seen.shape[0] and 0 <= i < seen.shape[1] and seen[j, i]:
                n = -n
            c = mid + n * deep / 2
            boxes.append([c[0], c[1], L + .3, deep, np.arctan2(-u[1], u[0])])
    print('walls', len(boxes), 'loops', [len(l) for l in loops], 'walkable m2', int(seen.sum() * .25))
    edge = distance(~seen, m.step) - distance(seen, m.step)
    width = [(float(edge[int((z - m.z0) / m.step), int((x - m.x0) / m.step)]), round(z)) for x, z in line[:, :2] if -440 < z < 0]
    print('narrowest, from the road to a wall:', sorted(width)[:8])

    # feet of the cliffs that stand up out of open ground without rock to back them are worn down to a slope
    worn, foot = m.ground.copy(), (edge > -1.2) & (m.ground - m.floor - m.talus > .3)
    for _ in range(40):
        low = worn.copy()
        low[1:] = np.minimum(low[1:], worn[:-1] + .35); low[:-1] = np.minimum(low[:-1], worn[1:] + .35)
        low[:, 1:] = np.minimum(low[:, 1:], worn[:, :-1] + .35); low[:, :-1] = np.minimum(low[:, :-1], worn[:, 1:] + .35)
        worn = np.where(foot, low, worn)
    print('worn down', int((m.ground - worn > .05).sum()), 'most', round(float((m.ground - worn).max()), 2))

    # light
    cx, cz = np.meshgrid(np.arange(m.x0, m.x0 + 241, 2.0), np.arange(m.z0, m.z0 + 577, 2.0))
    levels = np.arange(0, 72, 8.0)
    base = m.sample(m.floor, cx.ravel(), cz.ravel()).reshape(cx.shape)
    sky = np.stack([open_sky(relief, w.step, w.x0, w.z0, cx, cz, base + 1 + h) for h in levels])
    print('sky at the gate', sky[:, int((-252 - m.z0) / 2), int((-14 - m.x0) / 2)].round(2))
    shade = sun_shadow(relief, w.step, *SUN)
    gz, gx = np.gradient(relief, w.step)
    az, el = np.radians(SUN[0]), np.radians(SUN[1])
    facing = np.clip((-gx * np.cos(az) * np.cos(el) + np.sin(el) - gz * np.sin(az) * np.cos(el)), 0, 6)
    lit = (relief + .4 >= shade) * facing                 # light per square metre of plan, so steep sunny walls count fully
    glow = np.clip(.65 * blur(lit.astype(np.float32), 5) + .55 * blur(lit.astype(np.float32), 12), 0, 1.5) / 1.5

    u16 = lambda a, lo, k: np.clip(np.round((a - lo) * k), 0, 65535).astype(np.uint16)
    u8 = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
    d8 = lambda a: np.diff(u8(a).ravel(), prepend=np.uint8(0))
    path = os.path.join(OUT, 'pass-maps.bin')
    rocky = smooth(-1, 2, w.cl) * (1 - smooth(1.05, 1.3, w.wall / np.maximum(w.top - w.floor, 1))) * (1 - w.soil)
    np.save(os.path.join(sys.argv[1], 'drawn.npy'), drawn_ground(m, w, worn, edge, rocky))
    pack(path, {
        'ground': split(u16(worn, -60, 400)),            # 2.5 mm steps
        'edge': d8(edge * 10 + 128), 'road': d8(m.road_d * 5), 'brook': d8(m.brook_d * 20 + 40), 'soil': d8(m.soil * 255),
        'talus': d8(m.talus * 60),
        'relief': split(u16(relief, -60, 200)), 'hill': split(u16(w.ground, -60, 200)), 'rocky': d8(255 * rocky),
        'glow': d8(glow * 255), 'sky': d8(sky * 255), 'base': split(u16(base, -60, 200)),
    }, {'near': NEAR, 'wide': WIDE, 'sky': {'nx': cx.shape[1], 'nz': cx.shape[0], 'step': 2, 'levels': len(levels), 'rise': 8},
        'walls': np.round(np.array(boxes), 2).tolist(), 'brook': np.round(m.brook, 3).tolist(),
        'roadline': np.round(line[:, :3], 2).tolist(), 'beds': np.round(BEDS, 2).tolist()})
    print('MB', os.path.getsize(path) / 1e6)
