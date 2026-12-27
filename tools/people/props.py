"""Things people carry. Each is modelled in place in a pose, then handed to the bone that holds it."""
import numpy as np
import sdf
from sdf import union, ellipsoid, smoothstep, noise, vec, box
from mesh import Mesh, Piece, SLOT, build, join
from pose import solve, R0, unit
from clips import CLIPS, DROP, LUTE_BOWL, LUTE_NUT
from skeleton import INDEX


def held(clip, phase, bone):
    """(posed -> resting) transform of a bone at one moment of a clip, and the point the hand grips."""
    make = CLIPS[clip][0]
    f = solve(make(phase), CLIPS[clip][4])
    M, p = f[bone]
    grip = None
    if bone.startswith('hand'):
        sx = 1 if bone.endswith('L') else -1
        d0 = unit(R0['fingers.' + bone[-1]] - R0[bone])
        th0 = np.array([-.10 * sx, .20, .97])
        th0 = unit(th0 - d0 * (th0 @ d0))
        palm0 = np.array([-sx, 0, 0.])
        palm0 = unit(palm0 - d0 * (palm0 @ d0))
        grip = p + M @ (d0 * .080 + palm0 * .026)
        axis = M @ th0
        return M, p - M @ R0[bone], grip, axis
    return M, p - M @ R0[bone], grip, None


def give(mesh, to, bone):
    M, shift = to[0], to[1]
    mesh.p = ((mesh.p - shift) @ M).astype(np.float32)
    mesh.n = (mesh.n @ M).astype(np.float32)
    mesh.bones = np.zeros((len(mesh.p), 4), np.uint8)
    mesh.bones[:, 0] = INDEX[bone]
    mesh.weights = np.zeros((len(mesh.p), 4), np.float32)
    mesh.weights[:, 0] = 1
    return mesh


# ---------------------------------------------------------------- simple solids for thin things
def tube(points, radii, sides, slot, flat=None, cap=True):
    """Pipe through points. flat: scales the section across one direction."""
    P = np.array(points, float)
    n = len(P)
    radii = np.broadcast_to(np.array(radii, float), n)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    ref = np.array([1., 0, 0]) if abs(T[0][0]) < .9 else np.array([0, 0, 1.])
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    v, nn, uv = [], [], []
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    for i in range(n):
        u = unit(ref - T[i] * (ref @ T[i]))
        w = np.cross(T[i], u)
        k = flat if flat else 1
        for t in a:
            d = u * np.cos(t) + w * np.sin(t) * k
            v.append(P[i] + d * radii[i])
            nn.append(unit(u * np.cos(t) * k + w * np.sin(t)))
            uv.append((t * .05, L[i]))
    tri = []
    for i in range(n - 1):
        for j in range(sides):
            k = (j + 1) % sides
            A, B, C, D = i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j
            tri += [(A, B, C), (A, C, D)]
    if cap:
        for e, s in ((0, -1), (n - 1, 1)):
            c = len(v)
            v.append(P[e])
            nn.append(T[e] * s)
            uv.append((0, L[e]))
            for j in range(sides):
                k = (j + 1) % sides
                tri.append((c, e * sides + k, e * sides + j) if s < 0 else (c, e * sides + j, e * sides + k))
    v, nn, uv, tri = np.array(v, np.float32), np.array(nn, np.float32), np.array(uv, np.float32), np.array(tri)
    m = len(v)
    return Mesh(v, nn, tri, uv[tri], np.full(len(tri), SLOT[slot], np.uint8), np.full(m, .9, np.float32), np.zeros(m, np.float32), None,
                None)


def lathe(profile, center, sides, slot, wobble=0.0):
    """profile: (radius, height) from bottom to top."""
    P = np.array(profile, float)
    n = len(P)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    d = np.gradient(P, axis=0)
    nr, ny = d[:, 1], -d[:, 0]
    k = np.hypot(nr, ny)
    nr, ny = nr / k, ny / k
    L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
    v = np.array([[c * np.sin(t) * (1 + wobble * np.sin(t * 3)), y, c * np.cos(t)] for (c, y) in P for t in a]) + center
    nn = np.array([[nr[i] * np.sin(t), ny[i], nr[i] * np.cos(t)] for i in range(n) for t in a])
    uv = np.array([[t * P[:, 0].max(), L[i]] for i in range(n) for t in a])
    tri = []
    for i in range(n - 1):
        for j in range(sides):
            q = (j + 1) % sides
            A, B, C, D = i * sides + j, i * sides + q, (i + 1) * sides + q, (i + 1) * sides + j
            tri += [(A, B, C), (A, C, D)]
    tri = np.array(tri)
    u = uv[tri].astype(np.float32)
    per = 2 * np.pi * P[:, 0].max()
    for c in (1, 2):
        u[:, c, 0] -= np.round((u[:, c, 0] - u[:, 0, 0]) / per) * per
    m = len(v)
    return Mesh(v.astype(np.float32), nn.astype(np.float32), tri, u, np.full(len(tri), SLOT[slot], np.uint8), np.full(m, .9, np.float32),
                np.zeros(m, np.float32), None, None)


def join_free(ms):
    for m in ms:
        if m.bones is None:
            m.bones = np.zeros((len(m.p), 4), np.uint8)
            m.weights = np.zeros((len(m.p), 4), np.float32)
    return join(ms)


def sculpted(slot, field, lo, hi, step, tris, uv=None):
    zero = lambda p: (np.zeros((len(p), 4), np.uint8), np.zeros((len(p), 4), np.float32))
    return build(Piece(slot, field, tuple(lo), tuple(hi), step, tris, uv or (lambda p, n: np.stack([p[:, 0] + p[:, 2], p[:, 1]], -1)),
                       zero))


# ---------------------------------------------------------------- the props: each returns [portrait, near, middle, far]
def spear():
    to = held('guard', 0, 'hand.R')
    g, ax = to[2], unit(to[3])
    out = []
    for sides, blade in ((14, 10), (8, 6), (5, 5), (3, 4)):
        at = lambda y: g + ax * ((y - g[1]) / ax[1])
        shaft = tube([at(.01), at(1.0), at(2.12)], [.0135, .0135, .0105], sides, 'wood')
        socket = tube([at(2.08), at(2.18)], [.014, .010], sides, 'metal')
        leaf = tube([at(2.16), at(2.22), at(2.28), at(2.40)], [.009, .024, .021, .001], blade, 'metal', flat=.28, cap=False)
        ms = [shaft, socket, leaf]
        if sides > 3:
            ms.append(tube([at(2.10), at(2.075), at(2.02), at(1.955)], [.013, .027, .031, .017], sides + 2, 'sash'))
        out.append(give(join_free(ms), to, 'hand.R'))
    return out


def staff():
    to = held('lean_staff', 0, 'hand.R')
    g, ax = to[2], unit(to[3])
    out = []
    for sides, n in ((14, 14), (8, 9), (5, 5), (3, 3)):
        ys = np.linspace(.0, 1.52, n)
        pts = [g + ax * ((y - g[1]) / ax[1]) + np.array([.006 * np.sin(y * 7), 0, .006 * np.cos(y * 5)]) for y in ys]
        r = .0145 + .003 * np.sin(ys * 11) + .002 * ys
        ms = [tube(pts, r, sides, 'wood')]
        top = pts[-1]
        ms.append(tube([top - [0, .02, 0], top + [0, .012, 0], top + [0, .035, 0]], [.018, .024, .010], sides, 'wood'))
        out.append(give(join_free(ms), to, 'hand.R'))
    return out


def balance():
    to = held('weigh', 0, 'hand.R')
    g = to[2]
    out = []
    for sides, n in ((20, 7), (12, 5), (8, 4), (5, 3)):
        c = g + np.array([0, -.055, 0])
        ms = [tube([g + [0, .01, 0], c], [.0035, .0035], 4, 'metal'),
              tube([c + [-.20, .004, 0], c + [-.10, .008, 0], c, c + [.10, .008, 0], c + [.20, .004, 0]], [.0035, .005, .0065, .005,
                      .0035], 5, 'metal')]
        for sx in (-1, 1):
            e = c + np.array([.198 * sx, .002, 0])
            low = e + [0, -.27, 0]
            for k in range(3):
                a = k * 2.094 + .4
                ms.append(tube([e, low + [.066 * np.sin(a), 0, .066 * np.cos(a)]], [.0016, .0016], 3, 'wood', cap=False))
            ms.append(lathe([(.003, -.030), (.040, -.026), (.062, -.010), (.071, .004), (.066, .002), (.055, -.010), (.003, -.020)], low,
                            sides, 'metal'))
        ms.append(lathe([(.045, -.018), (.030, .012), (.003, .026)], c + [-.198, -.268, 0], sides, 'prop2'))
        out.append(give(join_free(ms), to, 'hand.R'))
    return out


def mallet():
    to = held('hammer', .18, 'hand.R')
    g, ax = to[2], unit(to[3])
    down = np.array([.45, -.55, .7])
    down = unit(down - ax * (down @ ax))
    out = []
    for sides in (12, 8, 5, 4):
        head = g + ax * .185
        ms = [tube([g - ax * .085, g + ax * .20], [.0125, .0105], sides, 'wood'),
              tube([head - down * .062, head - down * .055, head + down * .060, head + down * .068], [.012, .021, .024, .019], sides,
                   'metal')]
        out.append(give(join_free(ms), to, 'hand.R'))
    return out


def brick():
    to = held('hammer', .18, 'hand.L')
    f = lambda p: box(sdf.rotate(p, (-.015, 1.0, .515), 1, .25), (-.015, 1.0, .515), (.125, .026, .062), .004)
    return [give(m, to, 'hand.L') if m else None for m in sculpted('prop2', f, (-.18, .95, .41), (.15, 1.05, .62), .006, (120, 40, 12))]


def book():
    to = held('sit_read', .05, 'hand.L')
    c = np.array([0, to[2][1] + .030, to[2][2] + .035])
    out = []
    for n in (12, 7, 4, 2):
        ms = []
        for sx in (-1, 1):
            for slot, off, w, h in (('prop', 0, .150, .235), ('under', .009, .143, .222)):
                t = np.linspace(0, 1, n)
                x = sx * w * t
                y = .024 * t + (.012 * np.sin(np.pi * t) if slot == 'under' else 0) + off
                tilt = lambda z: -.42 * z
                rows = [np.stack([x, y + tilt(np.full(n, z)), np.full(n, z)], 1) for z in (h / 2, -h / 2)]
                v = np.concatenate(rows) + c
                tri = []
                for i in range(n - 1):
                    a, b, d, e = i, i + 1, n + i + 1, n + i
                    tri += [(a, b, d), (a, d, e)] if sx > 0 else [(a, d, b), (a, e, d)]
                tri = np.array(tri)
                nn = np.tile([0, .92, -.38], (len(v), 1))
                uv = np.stack([v[:, 0], v[:, 2]], 1)[tri]
                ms.append(Mesh(v.astype(np.float32), nn.astype(np.float32), tri, uv.astype(np.float32), np.full(len(tri), SLOT[slot],
                        np.uint8), np.full(len(v), .95, np.float32), np.zeros(len(v), np.float32), None, None))
        out.append(give(join_free(ms), to, 'hand.L'))
    return out


def sack():
    to = held('walk_shoulder', 0, 'chest')
    def f(p):
        q = p.copy()
        z = p[..., 2] + .03
        q[..., 1] = p[..., 1] + 1.15 * z * z                     # droops over the shoulder at both ends
        d = ellipsoid(q, (-.215, 1.585, -.03), (.135, .125, .315))
        ends = np.sin(np.arctan2(p[..., 0] + .21, p[..., 1] - 1.55) * 9 + 2) * .008 * smoothstep(.16, .30, np.abs(z))
        return d - ends - .022 * noise(p * vec(7, 7, 6)) - .004 * np.sin(p[..., 2] * 60 + p[..., 0] * 30)
    return [give(m, to, 'chest') for m in sculpted('prop', f, (-.40, 1.28, -.40), (-.04, 1.76, .34), .008, (700, 220, 70))]


def carpet():
    to = held('walk_shoulder', 0, 'chest')
    out = []
    for sides, n in ((28, 16), (16, 9), (10, 5), (6, 3)):
        z = np.linspace(-.72, .62, n)
        pts = [np.array([-.215 + .02 * t, 1.590 - .16 * (t * 1.2) ** 2 - .05 * t, t]) for t in z]
        ms = [tube(pts, .098, sides, 'prop')]
        for k in (.2, .78):
            i = k * (n - 1)
            a = pts[int(i)] + (pts[min(int(i) + 1, n - 1)] - pts[int(i)]) * (i % 1)
            ms.append(tube([a - [0, 0, .012], a + [0, 0, .012]], .101, sides, 'wood', cap=False))
        out.append(give(join_free(ms), to, 'chest'))
    return out


def _on_head(parts):
    to = held('walk_head', 0, 'head')
    to = (np.eye(3), np.zeros(3))      # modelled on the resting head
    return give(join_free(parts), to, 'head')


def basket():
    base = np.array([0, 1.752, -.005])
    loaves = [(.0, .150, .0, .095), (.095, .125, .055, .078), (-.090, .125, .060, .080), (.075, .128, -.085, .080),
              (-.080, .125, -.080, .082), (.005, .125, .125, .070), (.0, .125, -.135, .072)]
    def heap(p):
        d = np.full(p.shape[:-1], 9, np.float32)
        for x, y, z, r in loaves:
            d = union(d, ellipsoid(p, tuple(base + [x, y, z]), (r, r * .62, r)), .003)
        return d
    top = sculpted('prop2', heap, base + [-.22, .06, -.24], base + [.22, .23, .24], .008, (640, 200, 60))
    out = []
    for lod, sides in enumerate((40, 22, 12, 7)):
        ring = lathe([(.050, -.012), (.085, -.018), (.095, 0), (.080, .014), (.05, .010)], base - [0, .006, 0], sides, 'sash')
        bowl = lathe([(.02, .012), (.125, .012), (.155, .030), (.190, .085), (.212, .125), (.218, .134), (.205, .134), (.18, .100),
                      (.02, .09)], base, sides, 'prop')
        out.append(_on_head([ring, bowl, top[lod]]))
    return out


def jar():
    base = np.array([0, 1.755, -.005])
    out = []
    for sides in (36, 20, 11, 6):
        ring = lathe([(.050, -.012), (.080, -.018), (.090, 0), (.075, .014), (.05, .010)], base - [0, .006, 0], sides, 'sash')
        body = lathe([(.01, .005), (.062, .004), (.075, .02), (.118, .09), (.128, .15), (.105, .215), (.055, .26), (.044, .29),
                      (.050, .325), (.066, .340), (.055, .338), (.035, .30)], base, sides, 'prop')
        ms = [ring, body]
        if sides > 6:
            for sx in (-1, 1):
                ms.append(tube([base + [sx * .045, .315, 0], base + [sx * .095, .318, 0], base + [sx * .118, .27, 0],
                                base + [sx * .100, .215, 0]], .0095, 6, 'prop', cap=False))
        out.append(_on_head(ms))
    return out


def cloth_bolts():
    to = held('walk_hold', .25, 'chest')
    out = []
    c = np.array([0, 1.10, .345])
    for sides in (24, 14, 9, 5):
        ms = []
        for (x, y, z, r, L, slot) in ((.01, -.005, -.010, .052, .30, 'prop'), (-.02, .004, .075, .046, .27, 'prop2'),
                                      (.0, .080, .030, .046, .28, 'sash')):
            e = np.array([L, .012, .01])
            m = c + [x, y, z]
            ms.append(tube([m - e, m - e * .3, m + e], [r, r * 1.04, r], sides, slot))
        out.append(give(join_free(ms), to, 'chest'))
    return out


BOWL = [(.004, .004), (.026, .000), (.030, .006), (.052, .022), (.066, .044), (.070, .056), (.067, .056), (.050, .026), (.004, .010)]
SIDES = (36, 20, 12, 7)


def bowl():
    """On both palms, held out."""
    to = held('offer', 0, 'hand.R')
    return [give(join_free([lathe(BOWL, np.array([0, 1.082, .345]), n, 'prop')]), to, 'hand.R') for n in SIDES]


def pouring():
    """A bowl on the left palm and a long-necked brass ewer in the right hand."""
    left, right = held('pour', .45, 'hand.L'), held('pour', 0, 'hand.R')
    grip, up = right[2], unit(right[3])
    cup = left[2] + V_UP * .012
    side = unit(np.cross(V_UP, np.cross(np.array([1., 0, .25]), up)))
    body = [(.004, -.115), (.044, -.112), (.040, -.100), (.066, -.060), (.074, -.022), (.060, .020), (.028, .052), (.020, .090),
            (.026, .118), (.021, .120), (.004, .100)]
    out = []
    for n in SIDES:
        jug = lathe(body, np.zeros(3), n, 'metal')
        middle = grip + side * .088
        turn = np.stack([unit(side - up * (side @ up)), up, np.cross(unit(side - up * (side @ up)), up)], 1)
        jug.p, jug.n = (jug.p @ turn.T + middle).astype(np.float32), (jug.n @ turn.T).astype(np.float32)
        out_, up_ = turn[:, 0], up
        spout = tube([middle + out_ * .055 - up_ * .03, middle + out_ * .100 + up_ * .02, middle + out_ * .112 + up_ * .085,
                      middle + out_ * .140 + up_ * .108], [.012, .009, .0065, .006], max(4, n // 4), 'metal')
        loop = [middle - out_ * .058 - up_ * .055, middle - out_ * .092 - up_ * .030, middle - out_ * .094 + up_ * .045,
                middle - out_ * .060 + up_ * .092, middle - out_ * .020 + up_ * .100]
        handle = tube(loop, .0065, max(4, n // 4), 'metal')
        out.append(join([give(join_free([jug, spout, handle]), right, 'hand.R'), give(join_free([lathe(BOWL, cup, n, 'prop')]), left,
                'hand.L')]))
    return out


def lute():
    """A long-necked lute with a small pear-shaped bowl."""
    to = held('sit_lute', 0, 'chest')
    bowl_, nut = LUTE_BOWL + [0, DROP, 0], LUTE_NUT + [0, DROP, 0]
    along = unit(nut - bowl_)
    face = np.array([0, .10, 1.])
    face = unit(face - along * (face @ along))
    across = np.cross(along, face)
    out = []
    for n in SIDES:
        k = max(4, n // 4)
        s = np.array([-.115, -.105, -.075, -.02, .04, .09, .13])
        r = np.array([.004, .040, .068, .082, .062, .034, .020])
        body = tube([bowl_ + along * a - face * .012 for a in s], r, max(6, n // 2), 'wood')
        behind = (body.p - bowl_) @ face
        body.p = (body.p - np.maximum(behind - .004, 0)[:, None] * face * .92).astype(np.float32)       # the flat soundboard
        flat = behind > .004
        body.n[flat] = face
        ms = [body, tube([bowl_ + along * .10, nut + along * .06], [.0145, .0115], max(5, k), 'wood')]
        ms.append(tube([bowl_ - along * .045 - across * .022 + face * .006, bowl_ - along * .045 + across * .022 + face * .006], .0035, 4,
                       'prop2'))
        for j, shift in enumerate((-.006, 0, .006)):
            if n > 7:
                ms.append(tube([bowl_ - along * .10 + across * shift + face * .008, nut + across * shift * .8 + face * .014], .0007, 3,
                               'prop2', cap=False))
            peg = nut + along * (.012 + .018 * j)
            ms.append(tube([peg - across * .034 * (-1) ** j, peg + across * .018 * (-1) ** j], [.0055, .0040], 4, 'prop2'))
        if n > 7:
            for f in np.linspace(.16, .56, 11):
                ms.append(tube([bowl_ + along * f - across * .0125 + face * .0135, bowl_ + along * f + across * .0125 + face * .0135],
                               .0011, 3, 'prop2', cap=False))
        out.append(give(join_free(ms), to, 'chest'))
    return out


def rein():
    """The end of a lead rope, looped once in the fist. The animal's end belongs to the place."""
    to = held('walk_lead', 0, 'hand.R')
    g, ax = to[2], unit(to[3])
    out = []
    for n in (8, 6, 4, 3):
        pts = [g - ax * .05 + [0, -.16, -.03], g - ax * .045 + [0, -.05, -.01], g + ax * .02, g + ax * .055 + [0, .01, -.03],
               g + [-.01, -.05, -.16], g + [-.01, -.10, -.34]]
        out.append(give(join_free([tube(smooth_line(pts, n * 3), .0075, n, 'prop')]), to, 'hand.R'))
    return out


def smooth_line(points, count):
    """A curve through the points."""
    P = np.array(points, float)
    P = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]])
    out = []
    for x in np.linspace(0, len(points) - 1 - 1e-6, count):
        i, t = int(x), x % 1
        a, b, c, d = P[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def bale():
    """Cloth goods in sacking, corded twice each way."""
    to = held('heave', 0, 'hand.R')
    c = np.array([0, .60, .40])
    cord = lambda q: np.minimum(np.abs(np.abs(q[..., 0]) - .11), np.abs(q[..., 2]))

    def field(p):
        q = p - c
        k = cord(q)
        full = np.sqrt((np.maximum(np.abs(q) - vec(.155, .085, .105), 0) ** 2).sum(-1)) - .055
        return full + .012 * np.exp(-(k / .016) ** 2) - .009 * noise(p * vec(14, 14, 14)) - .003 * np.sin(p[..., 1] * 120 + p[...,
                0] * 40) * np.exp(-(k / .05) ** 2)

    def ropes(p):
        q = p - c
        k = cord(q)
        around = np.sqrt((np.maximum(np.abs(q) - vec(.155, .085, .105), 0) ** 2).sum(-1)) - .052
        return np.sqrt(around ** 2 + k ** 2) - .0062
    lo, hi = c - [.24, .17, .19], c + [.24, .17, .19]
    sacking, cords = sculpted('prop', field, lo, hi, .009, (520, 170, 60)), sculpted('prop2', ropes, lo, hi, .0062, (520, 160, 0))
    return [give(join([a, b]), to, 'hand.R') for a, b in zip(sacking, cords)]


def broom():
    """A short bundle of sorghum straw, bound at the neck."""
    to = held('sweep', 0, 'hand.R')
    g, ax = to[2], -unit(to[3])
    rng = np.random.default_rng(5)
    side = unit(np.cross(ax, [0, 0, 1.]))
    front = np.cross(side, ax)
    out = []
    for n, straws in ((12, 170), (8, 46), (6, 0), (4, 0)):
        ms = [tube([g - ax * .10, g + ax * .10, g + ax * .19], [.017, .019, .024], n, 'wood')]
        ms.append(tube([g + ax * .075, g + ax * .085, g + ax * .105, g + ax * .115], [.019, .0225, .0235, .021], n, 'prop'))
        ms.append(tube([g + ax * .17, g + ax * .30, g + ax * .47], [.024, .050, .075], n, 'prop2', flat=.42))
        for _ in range(straws):
            a, b = rng.normal(0, .030), rng.normal(0, .011)
            start = g + ax * .19 + side * a * .5 + front * b
            end = g + ax * rng.uniform(.46, .545) + side * a * 2.3 + front * b * 2.6
            ms.append(tube([start, (start + end) / 2 + front * rng.normal(0, .006), end], [.0018, .0015, .0006], 3, 'prop2', cap=False))
        out.append(give(join_free(ms), to, 'hand.R'))
    return out


def trough():
    """A shallow wooden bowl with dough, on the ground before somebody seated."""
    to = held('sit_knead', 0, 'pelvis')
    c = np.array([0, .845 + DROP, .50])

    def dough(p):
        q = p - c - vec(0, .070, 0)
        return ellipsoid(q, (0, 0, 0), (.115, .045, .095)) - .010 * noise(p * vec(16, 12,
                16)) + .006 * np.exp(-(np.hypot(np.abs(q[..., 0]) - .045, q[..., 2]) / .022) ** 2)
    heap = sculpted('prop2', dough, c + [-.15, 0, -.14], c + [.15, .15, .14], .007, (360, 120, 40))
    wall = [(.004, .004), (.12, .002), (.175, .030), (.205, .075), (.212, .078), (.198, .072), (.165, .036), (.004, .020)]
    return [give(join_free([lathe(wall, c, n, 'wood', .02), heap[i]]), to, 'pelvis') for i, n in enumerate(SIDES)]


V_UP = np.array([0, 1., 0])
PROPS = {f.__name__: f for f in (spear, staff, balance, mallet, brick, book, sack, carpet, basket, jar, cloth_bolts, bowl, pouring, lute,
                                 rein, bale, broom, trough)}
