"""Paints the cloth patterns and faces.

    blender --background --factory-startup --python tools/people/textures.py -- <folder>
    node tools/people/encode.mjs <folder>

Both sheets are stacks of squares. Cloth: red = second colour, green = accent colour,
blue = relief. Faces: red = hair (brows, lashes, beard shadow), green = blood (lips, cheeks), blue = fine creases.
"""
import struct, sys, zlib
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sdf
from sdf import smoothstep, noise
import heads

N = 512
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N        # 0..1, y down
rng = np.random.default_rng(1420)


def save(path, a):
    a = np.clip(a * 255 + .5, 0, 255).astype(np.uint8)
    h, w, _ = a.shape
    raw = b''.join(b'\0' + r.tobytes() for r in a)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT',
            zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def fbm(cells, octaves=4, sx=1, sy=1):
    """Tiling noise, 0..1."""
    out, amp = np.zeros((N, N), np.float32), 1.0
    for o in range(octaves):
        c = cells * 2 ** o
        gx, gy = max(1, int(c * sx)), max(1, int(c * sy))
        g = rng.random((gy, gx)).astype(np.float32)
        X, Y = xx * gx, yy * gy
        i, j = X.astype(int), Y.astype(int)
        f, h = X - i, Y - j
        f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
        a = g[j % gy, i % gx]
        b = g[j % gy, (i + 1) % gx]
        d = g[(j + 1) % gy, i % gx]
        e = g[(j + 1) % gy, (i + 1) % gx]
        out += amp * ((a * (1 - f) + b * f) * (1 - h) + (d * (1 - f) + e * f) * h)
        amp *= .5
    return (out - out.min()) / (out.max() - out.min())


def weave(threads=128):
    return .5 + .5 * np.sin(xx * threads * np.pi * 2) * np.sin(yy * threads * np.pi * 2)


def cell(nx, ny, stagger=True):
    """Local coordinates -0.5..0.5 inside a repeating (staggered) grid."""
    Y = yy * ny
    row = np.floor(Y)
    X = xx * nx + (.5 * (row % 2) if stagger else 0)
    return X - np.floor(X) - .5, Y - row - .5, np.floor(X) % nx, row


edge = lambda d, w=.02: smoothstep(w, -w, d)          # soft inside mask of a distance


def cloth(two=0, accent=0, relief=.5):
    return np.stack([np.broadcast_to(np.asarray(c, np.float32), (N, N)) for c in (two, accent, relief)], -1)


def plain():
    slub = fbm(6, 4, 1, 12)
    return cloth(.07 * slub, 0, .35 + .3 * weave() + .06 * (slub - .5))


def stripes(widths):
    w = np.array([a for a, _ in widths], float)
    w /= w.sum()
    e = np.concatenate([[0], np.cumsum(w)])
    two, acc = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32)
    wob = xx + .002 * (fbm(4, 3, 1, 6) - .5)
    for (a, b, (_, k)) in zip(e[:-1], e[1:], widths):
        m = smoothstep(a - .002, a + .002, wob) * smoothstep(b + .002, b - .002, wob)
        if k == 1: two += m
        if k == 2: acc += m
    return cloth(two * .95 + .05 * fbm(8, 3, 1, 10), acc, .4 + .25 * weave())


def channels():
    k = np.abs(np.sin(xx * 10 * np.pi)) ** .55
    stitch = (np.abs(np.sin(xx * 10 * np.pi)) < .10) * (np.sin(yy * 42 * np.pi * 2) > -.2)
    puff = fbm(10, 3, 1, 1)
    return cloth(.10 * fbm(6, 3), stitch * .35, np.clip(.08 + .72 * k + .28 * (puff - .5) - .1 * stitch, 0, 1))


def quilt():
    a, b = np.abs(np.sin((xx + yy) * 6 * np.pi)), np.abs(np.sin((xx - yy) * 6 * np.pi))
    k = np.minimum(a, b) ** .6
    u, v, _, _ = cell(6, 12)
    r = np.hypot(u * 1.0, v * .5)
    t = np.arctan2(v * .5, u)
    flower = edge(r - .15 * (1 + .35 * np.cos(5 * t)), .015)
    return cloth(flower * .9, edge(r - .045, .012), np.clip(.1 + .75 * k + .2 * (fbm(12, 2) - .5), 0, 1))


def scattered(nx, ny, seed, turn, sizes=(.8, 1.2)):
    """Staggered cells whose motifs differ in slant and size. Coordinates run from -1 to 1 inside a motif.
    Height on the body grows down the picture, so y does too."""
    u, v, i, j = cell(nx, ny)
    own = np.random.default_rng(seed).random((3, ny, nx)).astype(np.float32)[:, j.astype(int) % ny, i.astype(int) % nx]
    angle, size = (own[0] - .5) * 2 * turn, sizes[0] + (sizes[1] - sizes[0]) * own[1]
    x, y = u * 2 / size, v * 2 * nx / ny / size
    return x * np.cos(angle) - y * np.sin(angle), x * np.sin(angle) + y * np.cos(angle), own[2]


def printed(two, accent):
    """Block-printed colour is thin in places. It has no relief, which would not follow where the shader bends the print."""
    thin = .80 + .20 * smoothstep(.25, .5, fbm(24, 3))
    return cloth(two * thin, accent * thin, .4 + .2 * weave())


def sprigs():
    """Small flowers on bent stems."""
    x, y, side = scattered(6, 8, 5, .9)
    x = np.where(side < .5, x, -x)
    fx, fy = x - .10, y - .24
    t, r = np.arctan2(fy, fx), np.hypot(fx, fy)
    flower = edge(r - .30 * (.50 + .50 * np.abs(np.cos(2.5 * t)) ** .7), .03)
    stem = edge(np.abs(x - .10 + .35 * (y - .10) ** 2) - .030, .02) * (y < .10) * (y > -.62)
    leaf = lambda lx, ly, slant: edge(np.hypot((x - lx) + slant * (y - ly), (y - ly) * .42 + (x - lx) * slant * .4) - .075, .02)
    return printed(np.clip(stem + leaf(-.14, -.22, .7) + leaf(.20, -.32, -.7), 0, 1), flower)


def discs():
    x, y, big = scattered(7, 8, 8, 3, (.7, 1.25))
    disc = edge(np.hypot(x, y) - .30, .035)
    return printed(disc * (big < .7), disc * (big >= .7))


def stars():
    """Eight-pointed stars, as on tiles, among small lozenges."""
    x, y, kind = scattered(6, 6, 11, .35, (.85, 1.15))
    across, slant = np.maximum(np.abs(x), np.abs(y)), (np.abs(x) + np.abs(y)) * .7071
    star = edge(np.minimum(across, slant) - .27, .025)
    lozenge = edge(np.abs(x) + np.abs(y) - .22, .025)
    return printed(star * (kind < .6), lozenge * (kind >= .6))


def ikat():
    """Bands whose colours bleed along the warp, because the threads are dyed before they are woven."""
    n, bands = 170, 4
    thread = rng.random(n).astype(np.float32)[(xx * n).astype(int) % n] - .5
    band = xx * bands
    u, k = band % 1 - .5, np.floor(band)
    v = (yy * 2 + .5 * (k % 2) + .045 * thread + .035 * np.sin(u * 9)) % 1 - .5
    tall = np.abs(u) * 1.15 + np.abs(v) * .95
    flame, heart = edge(tall - .40, .035), edge(tall - .17, .03)
    stripe = edge(np.abs(np.abs(u) - .5) - .035, .01)
    return cloth(np.clip(flame - heart, 0, 1) * .9, np.clip(heart + stripe, 0, 1), .4 + .25 * weave())


def lotus():
    """Tall ogival lattice, each opening filled by a blossom between two leaves, as on brocades in the miniatures."""
    u, v, _, _ = cell(4, 2)
    y = v * 2
    lattice = edge(np.abs(np.abs(u) - .46 * np.cos(np.pi * v) ** 2 - .02) - .026, .014)
    t, r = np.arctan2(u, y + .24), np.hypot(u, y + .24)
    petals = edge(r - .44 * np.clip(np.cos(t * .62), 0, 1) * (.72 + .28 * np.abs(np.cos(t * 3.5))), .018) * (y > -.42)
    heart = edge(np.hypot(u * 1.7, y + .10) - .13, .018)
    leaf = edge(np.hypot((np.abs(u) - .15) * 1.0 - (y + .50) * .5, (y + .50) * .55) - .055, .016)
    stem = edge(np.abs(u) - .014, .010) * (y < -.2) * (y > -.80)
    two = np.clip(petals - heart + leaf + stem, 0, 1)
    gold = np.clip(lattice + heart, 0, 1)
    return cloth(two * .9, gold, .38 + .2 * weave() + .3 * np.clip(gold + .6 * two, 0, 1))


def patches():
    pts = rng.random((15, 2))
    w = .8 + rng.random(15) * .5
    tone = rng.random(15)
    best = np.full((N, N), 9.0)
    second = np.full((N, N), 9.0)
    who = np.zeros((N, N), int)
    for i, (px, py) in enumerate(pts):
        dx, dy = np.abs(xx - px), np.abs(yy - py)
        dx, dy = np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy)
        d = np.maximum(dx, dy * (.8 + .4 * tone[i])) / w[i]
        closer = d < best
        second = np.where(closer, best, np.minimum(second, d))
        who = np.where(closer, i, who)
        best = np.minimum(best, d)
    gap = second - best
    seam = smoothstep(.016, .004, gap)
    t = tone[who]
    stitch = smoothstep(.030, .024, gap) * smoothstep(.014, .020, gap) * (np.sin((xx + yy) * 260) > 0)
    two = np.where(t < .33, 0, np.where(t < .66, .55, .95))
    acc = np.where((t * 7) % 1 < .25, .7, 0)
    return cloth(np.clip(two + .25 * (fbm(5, 4) - .5), 0, 1), np.clip(acc + stitch * .6, 0, 1),
                 np.clip(.55 - .4 * seam + .15 * weave() + .15 * stitch, 0, 1))


def lamellar():
    """Rows of small laced plates, each overlapping the next."""
    ny = 7
    Y = yy * ny
    row = np.floor(Y)
    v = Y - row
    X = xx * 14 + .5 * (row % 2)
    u = X - np.floor(X)
    tilt = u * .55 + .25                                         # each plate lies over its neighbour
    side = smoothstep(.0, .10, u) * smoothstep(1, .93, u)
    ends = smoothstep(.0, .06, v) * smoothstep(1, .93, v)
    holes = np.minimum(np.hypot((u - .5) * .55, (v - .16)), np.hypot((u - .5) * .55, (v - .84)))
    lace = edge(np.abs(v - .5) - .050, .012) * edge(np.abs(u - .5) - .36, .03)
    h = tilt * side * ends * .8 + .12 * lace
    worn = fbm(8, 4)
    return cloth(np.clip(1 - side * ends + edge(holes - .035, .01), 0, 1), lace, np.clip(h + .1 * (worn - .5), 0, 1))


def felt():
    a = fbm(7, 5)
    b = fbm(40, 3)
    return cloth(np.clip(.55 * a + .25 * b - .15, 0, 1), 0, .3 + .5 * b)


def braid():
    """Edging: a running diamond braid."""
    u, v, _, _ = cell(16, 16, False)
    d = np.abs(u) + np.abs(v)
    return cloth(edge(d - .42, .03) * .85, edge(np.abs(d - .30) - .05, .03), .4 + .4 * edge(d - .42, .08))


def carpet():
    u, v, i, j = cell(2, 3, False)
    a = np.maximum(np.abs(u), np.maximum(np.abs(v), (np.abs(u) + np.abs(v)) * .72))
    oct1, oct2, oct3 = edge(a - .40, .01), edge(a - .30, .01), edge(a - .13, .01)
    star = edge(np.minimum(np.maximum(np.abs(u), np.abs(v)), (np.abs(u) + np.abs(v)) * .72) - .19, .01)
    corner = edge(np.abs(np.abs(u) - .5) + np.abs(np.abs(v) - .5) - .13, .01)
    pile = fbm(60, 2)
    return cloth(np.clip(oct1 - oct2 + star - oct3 + corner, 0, 1), np.clip(edge(np.abs(a - .35) - .012, .006) + oct3, 0, 1),
                 .3 + .4 * pile)


def fur():
    a = fbm(9, 5, 6, 1)
    return cloth(np.clip(a * 1.3 - .2, 0, 1), 0, a)


def hair():
    a = fbm(10, 4, 9, 1)
    return cloth(np.clip(a * .9 - .1, 0, 1), 0, a)


def wood():
    a = fbm(4, 5, 8, 1)
    return cloth(np.clip(a * 1.2 - .1, 0, 1), 0, a)


def wicker():
    n = 12
    X, Y = xx * n, yy * n
    over = (np.floor(X) + np.floor(Y)) % 2
    u, v = X - np.floor(X) - .5, Y - np.floor(Y) - .5
    h = np.where(over > 0, np.cos(u * np.pi) * (.6 + .4 * np.cos(v * 2 * np.pi * 1.0)),
                 np.cos(v * np.pi) * (.6 + .4 * np.cos(u * 2 * np.pi)))
    return cloth(np.clip(.9 - h * 1.1, 0, 1), 0, np.clip(h, 0, 1))


def crumple():
    """Creases of worn cloth, relief only. The portrait shader lays it over every garment."""
    h = np.zeros((N, N), np.float32)
    for cells, share in ((4, .5), (7, .3), (13, .2)):
        bend = fbm(cells, 2) + .35 * fbm(cells * 2, 2)
        h += share * (1 - np.abs(2 * ((bend * 2.2) % 1) - 1) ** .7)
    return cloth(fbm(3, 5), 0, (h - h.min()) / (h.max() - h.min()))


def pores():
    """Skin close up: fine crossing lines round scattered pores. Red is unevenness of colour."""
    pts = rng.random((2600, 2)).astype(np.float32)
    best, second = np.full((N, N), 9, np.float32), np.full((N, N), 9, np.float32)
    for px, py in pts:
        k = int(px * N), int(py * N)
        cols, rows = (k[0] + np.arange(-22, 23)) % N, (k[1] + np.arange(-22, 23)) % N
        dx = np.abs(xx[0, cols] - px)
        dy = np.abs(yy[rows, 0] - py)
        d = np.hypot(np.minimum(dx, 1 - dx)[None], np.minimum(dy, 1 - dy)[:, None])
        at = np.ix_(rows, cols)
        b, s = best[at], second[at]
        second[at] = np.where(d < b, b, np.minimum(s, d))
        best[at] = np.minimum(b, d)
    furrow = smoothstep(0, .010, second - best)
    pit = smoothstep(.0055, .0015, best) * (fbm(60, 1) > .45)
    return cloth(fbm(5, 5), fbm(24, 3), np.clip(.30 + .55 * furrow - .5 * pit + .15 * fbm(90, 1), 0, 1))


def threads():
    """Plain weave seen from a hand's breadth: single yarns of uneven thickness."""
    n = 48
    wave_x, wave_y = xx * n + .25 * (fbm(5, 3, 1, 8) - .5), yy * n + .25 * (fbm(5, 3, 8, 1) - .5)
    u, v = wave_x % 1 - .5, wave_y % 1 - .5
    over = (np.floor(wave_x) + np.floor(wave_y)) % 2
    round_ = lambda a: np.sqrt(np.clip(1 - (a / .47) ** 2, 0, 1))
    warp, weft = round_(u) * (.55 + .45 * np.cos(v * np.pi) * (2 * over - 1)), round_(v) * (.55 - .45 * np.cos(u * np.pi)
            * (2 * over - 1))
    twist = .06 * np.sin((wave_x + wave_y) * 2 * np.pi * 3)
    return cloth(fbm(24, 3), 0, np.clip(.85 * np.maximum(warp, weft) + twist, 0, 1))


BROAD = [(5, 0), (.5, 2), (3, 1), (.5, 2), (6, 0), (1, 1), (1, 0), (1, 1), (4, 0), (.4, 2), (2.4, 1), (.4, 2), (3, 0), (4, 1)]
NARROW = [(3, 0), (1, 1), (.5, 2), (1, 1)] * 5
CLOTH = [plain, lambda: stripes(BROAD), lambda: stripes(NARROW), channels, quilt, sprigs, lotus, patches, lamellar, felt, braid,
         carpet, fur, hair, wood, wicker, crumple, pores, threads, discs, stars, ikat]


# ---------------------------------------------------------------- faces
FACE_SIZE = 768


def on_face(f):
    """Points on the front half of the head, 180 degrees wide, on the finished sculpture."""
    field = heads.head_field(f, fine=True)
    fy, fx = np.mgrid[0:FACE_SIZE, 0:FACE_SIZE].astype(np.float32) / FACE_SIZE
    angle, y = (fx - .5) * np.pi, (1 - fy) * .24 - .12

    def trace(rows):
        a, h = angle[rows], y[rows]
        d = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
        o = np.stack([0 * h, h, 0 * h - .02], -1)
        r = np.full(a.shape, .165, np.float32)
        for _ in range(70):
            r = r - np.clip(field((o + d * r[..., None]).astype(np.float32)) * .55, -.004, .012)
        p = (o + d * r[..., None]).astype(np.float32)
        n, _ = sdf.gradient(field, p, .0008)
        shut = 0
        for reach, w in ((.0012, .8), (.0028, .8), (.006, .6)):
            shut = shut + w * np.clip((reach - field(p + n * reach)) / reach, -.3, 1.2)
        return p, shut
    parts = list(sdf.THREADS.map(trace, np.array_split(np.arange(FACE_SIZE), 12)))
    return np.concatenate([a for a, _ in parts]), np.concatenate([b for _, b in parts])


def face(f):
    p, shut = on_face(f)
    crease = np.clip(.62 - shut * (.16 + .14 * f.age) * (1 - .5 * max(f.round_, f.female)), 0, 1)
    q = heads.small_jaw(f, p)
    X, Y, Z = np.abs(q[..., 0]), q[..., 1], q[..., 2]
    front = smoothstep(.03, .06, Z)
    grain = noise(np.stack([p[..., 0] * 900 + Y * 500, Y * 260 - X * 260, Z * 0], -1).astype(np.float32))
    fine, soft = noise((p * 900).astype(np.float32)), noise((p * 60).astype(np.float32))

    middle, half = heads.brow_line(f, np.abs(p[..., 0]))
    brow = smoothstep(1.35, .30, np.abs(p[..., 1] - middle) / half + grain * .9)
    brow = brow * smoothstep(.0065, .0145, X) * smoothstep(.0545, .046, X) * front * .55
    u, v = heads.eye_uv2(f, np.abs(p[..., 0]), p[..., 1])
    top, low = heads.lids(f, u)
    inside = np.abs(u) < 1.05
    lash = np.exp(-((v - top - .05) / (.07 + .05 * f.female)) ** 2) * inside * (.75 + .2 * f.female)
    lash = lash + np.exp(-((v - low + .05) / .05) ** 2) * inside * (.25 + .2 * f.female)
    beard_line = np.interp(Z, [-.005, .012, .050, .072, .092], [.010, -.012, -.047, -.058, -.071])
    lip = heads.mouth_height(f)
    mouth = np.exp(-((X / .025) ** 4 + ((Y - lip) / .0095) ** 4))
    jaw = smoothstep(.012, -.008, Y - beard_line) * smoothstep(-.02, .01, Z) * (1 - mouth)
    jaw = jaw + np.exp(-(((Y - lip - .012) / .006) ** 4 + (X / .034) ** 6))
    stubble = np.clip(jaw, 0, 1) * (.24 + .42 * smoothstep(.15, .45, fine)) * (0 if f.female or f.round_ else 1)
    scalp = smoothstep(.0, .012, Y - np.interp(Z, [-.09, -.01, .02, .06, .09], [-.05, -.02, .02, .062, .075])) * .8 * (.8 + .3 * grain)
    hair_ = np.clip(np.maximum(np.maximum(brow, lash), np.maximum(stubble, scalp)), 0, 1)

    t = np.clip(X / heads.MOUTH, 0, 1.4)
    line = heads.mouth_line(f, X)
    upper = line + .0070 * f.lips * (1 - .75 * t ** 1.6) + .0012 * np.exp(-((X - .006) / .004) ** 2)
    lower = line - .0092 * f.lips * (1 - .85 * t ** 2)
    lips = smoothstep(.0022, -.0018, Y - upper) * smoothstep(-.0030, .0020, Y - lower) * smoothstep(.0262, .0195, X) * front
    lips = lips * (.80 + .20 * smoothstep(.004, .0, np.abs(Y - line))) * (.86 + .28 * soft)
    cheek = np.exp(-(((X - .042) / .020) ** 2 + ((Y + .032) / .018) ** 2)) * (.75 + .6 * soft)
    nose = np.exp(-((X / .015) ** 2 + ((Y + .036 + f.nose_len) / .015) ** 2)) * smoothstep(.085, .10, Z)
    ear = smoothstep(.066, .075, X) * smoothstep(.03, .0, np.abs(Y + .012) - .025)
    rims = np.exp(-(np.minimum(np.abs(v - top), np.abs(v - low)) / .10) ** 2) * inside * front
    chin = np.exp(-((X / .014) ** 2 + ((Y + .100) / .010) ** 2))
    blood = lips * (.74 + .20 * f.female) + .40 * cheek + .42 * nose + .45 * ear + .30 * rims + .16 * chin + .14 * soft
    blood = np.clip(np.where(lips > .3, np.minimum(blood, .95), blood), 0, 1)

    lines = lip_lines(X, Y - lip, lips) * .16
    if f.age > .4:
        lines = lines + old_lines(X, Y, f)
    crease = np.clip(crease - .22 * lines - .05 * rims, 0, 1)
    return np.stack([hair_, blood, crease], -1)


def lip_lines(x, y, lips):
    return lips * smoothstep(.2, .9, np.sin(x * 2 * np.pi / .0021 + 1.5 * np.sin(y * 500)))


def old_lines(x, y, f):
    crow = sum(np.exp(-((y - .004 - k * .006 - (x - .052) * (k * .55)) / .0009) ** 2) for k in (-1, 0, 1))
    crow = crow * smoothstep(.050, .054, x) * smoothstep(.068, .058, x)
    brow = np.exp(-((np.sin((y - .035 + .004 * np.cos(x * 60)) * np.pi / .0105)) / .18) ** 2)
    brow = brow * smoothstep(.030, .036, y) * smoothstep(.070, .060, y)
    under = np.exp(-((np.sin((y + .016 + 3.2 * (x - .032) ** 2) * np.pi / .0048)) / .22) ** 2)
    under = under * smoothstep(-.030, -.024, y) * smoothstep(-.010, -.014, y) * smoothstep(.016, .022, x) * smoothstep(.052, .046, x)
    cheek = np.exp(-((np.sin((x * .8 + y * .5) * np.pi / .0072)) / .16) ** 2)
    cheek = cheek * smoothstep(.036, .046, x) * smoothstep(-.03, -.045, y) * smoothstep(-.085, -.07, y)
    return (crow + brow * smoothstep(.05, .03, x) * .9 + under * .4 + cheek * .16) * f.age


def main():
    out = Path(sys.argv[sys.argv.index('--') + 1])
    out.mkdir(parents=True, exist_ok=True)
    save(out / 'cloth.png', np.concatenate([f() for f in CLOTH]))
    if 'cloth' not in sys.argv:                       # faces take a few minutes
        save(out / 'faces.png', np.concatenate([face(f) for f in heads.FACES]))
    print('painted', len(CLOTH), 'cloths and', len(heads.FACES), 'faces')


if __name__ == '__main__':
    main()
