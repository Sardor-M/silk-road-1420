"""Single hairs, for the portrait level: thin ribbons that taper to a point."""
from dataclasses import replace

import numpy as np

import heads
import sdf
from mesh import Mesh, Piece, SLOT, build, join
from sdf import noise, smoothstep, vec
from skeleton import rigid


def portrait_only(mesh):
    return [mesh, None, None, None]


def on_skin(field, x, y):
    """Drops points onto the front of the head along z, returning the points and their normals."""
    z = np.full(len(x), .14, np.float32)
    p = np.stack([x, y, z], -1).astype(np.float32)
    for _ in range(60):
        p[:, 2] -= np.clip(field(p) * .6, -.003, .012)
    n, _ = sdf.gradient(field, p, .0012)
    return p, n.astype(np.float32)


def ribbons(paths, widths, normals, rng, slot='hair'):
    """paths: (hairs, points, 3) in head space. The last point is the tip."""
    count, points, _ = paths.shape
    along = np.gradient(paths, axis=1)
    side = np.cross(along, normals)
    side /= np.maximum(np.linalg.norm(side, axis=-1, keepdims=True), 1e-9)
    # thin where it leaves the skin, or a row of hairs looks like a row of wires
    taper = np.interp(np.linspace(0, 1, points), [0, .35, 1], [.45, 1, .4])[:-1]
    half = widths[:, None, None] * taper[None, :, None] * .5
    left, right = paths[:, :-1] - side[:, :-1] * half, paths[:, :-1] + side[:, :-1] * half
    v = np.concatenate([np.stack([left, right], 2).reshape(count, -1, 3), paths[:, -1:]], 1)
    n = np.concatenate([np.repeat(normals[:, :-1], 2, 1), normals[:, -1:]], 1)
    per = v.shape[1]
    tri = []
    for i in range(points - 2):
        a = i * 2
        tri += [(a, a + 1, a + 3), (a, a + 3, a + 2)]
    tri.append((per - 3, per - 2, per - 1))
    tri = (np.array(tri)[None] + np.arange(count)[:, None, None] * per).reshape(-1, 3)
    shade = np.repeat(rng.random(count)[:, None], per, 1) * 3.6
    reach = np.concatenate([np.repeat(np.linspace(0, 1, points)[:-1], 2), [1]])
    uv = np.stack([shade, np.broadcast_to(reach * .05, shade.shape)], -1).reshape(-1, 2).astype(np.float32)
    v, n = v.reshape(-1, 3).astype(np.float32), n.reshape(-1, 3)
    n = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)).astype(np.float32)
    ao = np.tile(.62 + .38 * reach, count).astype(np.float32)
    bones, weights = rigid('head')(v)
    return Mesh(v + heads.ORIGIN, n, tri, uv[tri], np.full(len(tri), SLOT[slot], np.uint8), ao, np.zeros(len(v), np.float32), bones,
                weights)


def grow(field, roots, normals, direction, lengths, points, lift, clear=.0006):
    """Hairs leave the skin at a slant and then follow `direction(p, n)`, never dipping back in."""
    p = roots - normals * .0006
    path = [p]
    step = lengths[:, None] / (points - 1)
    for i in range(1, points):
        d = direction(p, normals) + normals * (lift * (1.6 if i == 1 else .4))
        p = p + d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9) * step
        p = p + normals * np.maximum(clear * i - field(p.astype(np.float32)), 0)[:, None]
        path.append(p)
    return np.stack(path, 1).astype(np.float32)


def spread_over(mesh, rng, count):
    """Random points on a mesh, evenly by area."""
    a, b, c = (mesh.p[mesh.tri[:, k]] for k in range(3))
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = rng.choice(len(area), count, p=area / area.sum())
    u, v = rng.random((2, count, 1))
    flip = u + v > 1
    u, v = np.where(flip, 1 - u, u), np.where(flip, 1 - v, v)
    return (a[pick] + (b - a)[pick] * u + (c - a)[pick] * v).astype(np.float32)


def beard_hairs(beard, shell):
    """Hairs laid over the beard's shell, combed downward, a few of them stray."""
    f = heads.FACE[beard.face]
    field = heads.beard_field(beard, f, shell=True)
    rng = np.random.default_rng(len(beard.name) * 31 + int(f.seed))
    count = int((2500 if beard.cheeks else 420) + 6500 * beard.long)
    roots = spread_over(shell, rng, count * 2) - heads.ORIGIN
    jaw, tache = heads.beard_cover(beard, f, heads.sym(roots), roots[:, 1])
    hanging = roots[:, 1] < -.112
    roots = roots[(np.maximum(jaw, tache) > rng.uniform(.02, .80, len(roots))) | hanging][:count]
    normals, _ = sdf.gradient(field, roots, .002)
    _, tache = heads.beard_cover(beard, f, heads.sym(roots), roots[:, 1])
    above = roots[:, 1] > heads.mouth_height(f)
    lip = tache * above
    stray = rng.normal(0, 1, (len(roots), 3)) * np.where(rng.random(len(roots)) < .16, .60, .26)[:, None]
    phase = rng.random(len(roots)) * 6

    def direction(p, n):
        d = np.stack([np.sign(p[:, 0]) * lip * 1.7 - p[:, 0] * (1 - lip) * 5, np.full(len(p), -1.0), .25 * np.ones(len(p))], -1) + stray
        d[:, 0] += beard.wave * .35 * np.sin(p[:, 1] * 160 + phase)
        return d - n * (d * n).sum(1, keepdims=True) * .9
    lengths = rng.uniform(.010, .017, len(roots)) * (1 - .35 * lip) + np.where(roots[:, 1] < -.10, min(beard.long, .06) * .35, 0)
    if beard.full < .008:
        lengths *= .75
    paths = grow(field, roots, normals, direction, lengths, 4, .20, .0007)
    mesh = ribbons(paths, rng.uniform(.00038, .00062, len(roots)), np.repeat(normals[:, None], 4, 1), rng)
    mesh.bones, mesh.weights = heads.beard_weights(mesh.p)
    moves = np.where(above, 0, smoothstep(-.02, .045, roots[:, 2]))
    mesh.rig[:, 1] = np.repeat(moves, len(mesh.p) // len(roots))
    return mesh


def _roots(piece, count, rng):
    return spread_over(build(replace(piece, fine=0))[1], rng, count) - heads.ORIGIN


def pelt(piece, field, count):
    """Fur standing off a hat's brim."""
    rng = np.random.default_rng(count)
    roots = _roots(piece, count, rng)
    normals, _ = sdf.gradient(field, roots, .003)
    lean = rng.normal(0, .45, (count, 3)) + vec(0, -.35, 0)
    paths = grow(field, roots, normals, lambda p, n: lean + n * .55, rng.uniform(.009, .016, count), 3, .5, .001)
    return ribbons(paths, rng.uniform(.0007, .0012, count), np.repeat(normals[:, None], 3, 1), rng, 'fur')


def scalp(piece, field, count):
    """Short hair combed from the crown toward the hairline."""
    rng = np.random.default_rng(count)
    roots = _roots(piece, count, rng)
    normals, _ = sdf.gradient(field, roots, .003)
    lean = rng.normal(0, .28, (count, 3))
    crown = vec(0, .12, -.05)

    def direction(p, n):
        d = p - crown
        d = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6) + lean
        return d - n * (d * n).sum(1, keepdims=True) * .95
    paths = grow(field, roots, normals, direction, rng.uniform(.012, .022, count), 4, .12, .0006)
    return ribbons(paths, rng.uniform(.0006, .0010, count), np.repeat(normals[:, None], 4, 1), rng)


def temple_hairline(x):
    return np.interp(np.abs(x), [0, .030, .050, .060, .068, .074], [.0530, .0445, .0190, -.0060, -.0300, -.0400]).astype(np.float32)


def _under_scarf(q):
    """Beyond the opening for the face, whose shape headgear.veil_shape gives."""
    return np.hypot(q[:, 0] / .0665, (q[:, 1] + .022) / .083) > 1.0 + .09 * smoothstep(.0, .03, q[:, 1])


def temples(f):
    """Hair parted in the middle and drawn back over the temples, as far as a scarf leaves it to be seen."""
    skin = heads.head_field(f)
    reach = lambda q: q[..., 1] - temple_hairline(q[..., 0])

    def field(q):
        up = reach(q)
        locks = np.stack([up * 260 + noise(q * 40), q[..., 0] * 14, q[..., 2] * 14], -1)
        parting = np.exp(-(q[..., 0] / .0022) ** 2)
        thick = .0036 * np.sqrt(np.clip(up / .012, 0, 1)) * (1 - .8 * parting) + .0010 * noise(locks) - .0008
        return skin(q) - thick
    lo, hi = heads.ORIGIN + vec(-.085, -.045, .0), heads.ORIGIN + vec(.085, .072, .105)
    uv = lambda p, n: np.stack([reach(p - heads.ORIGIN) * .9, np.abs(p[:, 0]) + p[:, 2] * .4], -1)
    shell = Piece('hair', heads.in_body(field), lo, hi, .0024, (300, 110, 0), uv, rigid('head'), fine=5,
                  hidden=lambda p: (reach(p - heads.ORIGIN) < -.001) | _under_scarf(p - heads.ORIGIN),
                  fuzz=lambda p: smoothstep(.0065, .0, reach(p - heads.ORIGIN)) * .85)

    def hairs():
        rng = np.random.default_rng(int(f.seed) + 90)
        def edge(x, y):
            up = y - temple_hairline(x)
            return smoothstep(-.002, .003, up) * smoothstep(.016, .008, up)
        at = scatter(rng, 560, edge, (-.067, -.03), (.067, .068))
        roots, normals = on_skin(field, at[:, 0], at[:, 1])
        side = np.sign(at[:, 0])
        slope = (temple_hairline(np.abs(at[:, 0]) + .004) - temple_hairline(np.abs(at[:, 0]) - .004)) / .008
        flow = np.stack([side, slope + rng.normal(.10, .16, len(at)), np.full(len(at), -.5)], -1)
        paths = grow(field, roots, normals, lambda p, n: flow, rng.uniform(.008, .016, len(at)), 4, .05, .0004)
        return ribbons(paths, rng.uniform(.00030, .00050, len(at)), np.repeat(normals[:, None], 4, 1), rng)
    return [shell, lambda: portrait_only(hairs())]


def scatter(rng, count, weight, lo, hi):
    """Points inside a rectangle, as dense as weight(x, y) says."""
    out = np.zeros((0, 2), np.float32)
    while len(out) < count:
        q = rng.uniform(lo, hi, (count * 6, 2)).astype(np.float32)
        out = np.concatenate([out, q[rng.random(len(q)) < weight(q[:, 0], q[:, 1])]])
    return out[:count]


def brows_and_lashes(f):
    field, rng = heads.head_field(f), np.random.default_rng(int(f.seed) + 40)
    parts = [_brow(f, field, rng, s) for s in (1, -1)] + [_lashes(f, rng, s, upper) for s in (1, -1) for upper in (True, False)]
    return join(parts)


def _brow(f, field, rng, side):
    def dense(x, y):
        middle, half = heads.brow_line(f, x)
        return np.exp(-((y - middle) / (half * .72)) ** 2) * smoothstep(.0060, .015, x) * smoothstep(.0565, .044, x)
    at = scatter(rng, int(330 - 90 * f.female - 110 * f.round_), dense, (.007, .004), (.056, .032))
    roots, normals = on_skin(field, at[:, 0] * side, at[:, 1])
    middle, _ = heads.brow_line(f, at[:, 0])
    # inner hairs stand up, outer ones lie along the brow, and both edges lean toward its middle
    rise = np.interp(at[:, 0], [.008, .018, .034, .054], [1.5, .62, .12, -.42]) - (at[:, 1] - middle) * 130
    flow = np.stack([np.full(len(at), side), rise + rng.normal(0, .16, len(at)), np.full(len(at), -.35)], -1)
    lengths = rng.uniform(.0048, .0086, len(at)) * (1 + .35 * f.age) * (1 - .25 * f.round_)
    paths = grow(field, roots, normals, lambda p, n: flow, lengths, 3, .22, .0004)
    return ribbons(paths, rng.uniform(.00022, .00036, len(at)), np.repeat(normals[:, None], 3, 1), rng)


def _lashes(f, rng, side, upper):
    count = 54 if upper else 30
    u = np.sort(rng.uniform(-.86, .98, count)).astype(np.float32)
    top, low = heads.lids(f, u)
    v = top + .05 if upper else low - .04
    x = u * heads.EYE_R
    y = v * heads.EYE_R + f.eye_tilt * x
    r = heads.EYE_R + (.0024 if upper else .0019)
    z = np.sqrt(np.maximum(r * r - x * x - y * y, 0))
    out = np.stack([x, y, z], -1) / r
    root = np.stack([x, y, z], -1) + vec(*heads.EYE)
    length = rng.uniform(.0062, .0088, count) * (1 + .22 * f.female) if upper else rng.uniform(.0030, .0046, count)
    fan = np.stack([u * .55, np.full(count, -.30 if upper else -.75), np.ones(count)], -1)
    curl = np.stack([u * .85, np.full(count, .75 if upper else -.65), np.full(count, .55)], -1)
    unit = lambda a: a / np.linalg.norm(a, axis=1, keepdims=True)
    middle = root + unit(fan + out * .3) * length[:, None] * .5
    path = np.stack([root, middle, middle + unit(curl) * length[:, None] * .5], 1)
    path[..., 0] *= side
    normals = np.repeat((out * vec(side, 1, 1))[:, None], 3, 1)
    mesh = ribbons(path.astype(np.float32), np.full(count, .00034), normals, rng)
    lid = heads.face_rig(f)(np.repeat((root * vec(side, 1, 1)), 5, 0).astype(np.float32) + heads.ORIGIN)
    mesh.rig[:, 0] = lid[:, 0]
    return mesh


def beard(b):
    levels = build(heads.beard_piece(b))
    return [join([levels[0], beard_hairs(b, levels[0])]), *levels[1:]]
