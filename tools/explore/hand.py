"""An open left hand, as a distance field with colour, roughness and relief. The right hand is its mirror image.

Hand space: +x back of the hand, +y thumb side, +z along the fingers; the wrist is the origin.
"""
import numpy as np
import rig
from sdf import F, along, curve, ellipsoid, fbm, noise, smax, smin, tube, smoothstep as ss

SKIN, PALM, NAIL, RED = (np.array(c, F) / 255 for c in ((172, 118, 86), (196, 142, 112), (200, 152, 126), (170, 92, 70)))
NAIL_EDGE, NAIL_MOON = np.array([0.86, 0.76, 0.66], F), np.array([0.88, 0.72, 0.64], F)
FINGERS = ('index', 'middle', 'ring', 'little')
NAMES = (*FINGERS, 'thumb')
SCALE = dict(index=1.0, middle=1.03, ring=0.97, little=0.84, thumb=1.0)
SAMPLES = 64
SIDEWAYS = np.array([1, 1, 0.45], F)
BOX = ((-0.062, -0.058, -0.075), (0.034, 0.096, 0.205))

# place along the digit (joint number + share of the next bone), half width, thickness at the back, at the palm side
FINGER = [
    (-0.45, 0.0098, 0.0085, 0.0100), (0.00, 0.0102, 0.0112, 0.0104), (0.30, 0.0092, 0.0090, 0.0102),
    (0.62, 0.0089, 0.0082, 0.0102), (1.00, 0.0096, 0.0092, 0.0082), (1.50, 0.0084, 0.0074, 0.0088),
    (2.00, 0.0083, 0.0073, 0.0070), (2.45, 0.0080, 0.0062, 0.0082), (2.75, 0.0071, 0.0052, 0.0072),
    (2.92, 0.0048, 0.0036, 0.0046),
]
THUMB = [
    (0.00, 0.0150, 0.0120, 0.0150), (0.50, 0.0142, 0.0112, 0.0165), (1.00, 0.0118, 0.0112, 0.0122),
    (1.50, 0.0104, 0.0094, 0.0108), (2.00, 0.0112, 0.0096, 0.0092), (2.45, 0.0112, 0.0074, 0.0096),
    (2.78, 0.0092, 0.0056, 0.0080), (2.93, 0.0060, 0.0038, 0.0050),
]


def unit(v):
    return v / np.linalg.norm(v)


def _place(points, k):
    if k < 0:
        return points[0] + unit(points[1] - points[0]) * 0.045 * k
    i = min(int(k), 2)
    return points[i] + (points[i + 1] - points[i]) * (k - i)


def _digit(name):
    points, scale = rig.DIGITS[name], SCALE[name]
    way = unit(points[3] - points[0])
    back = np.array((0.62, 0.70, -0.34) if name == 'thumb' else (1, 0, 0), F)
    back = unit(back - way * (back @ way))
    rows = THUMB if name == 'thumb' else FINGER
    stations = [(*_place(points, k), *(np.array(radii) * scale)) for k, *radii in rows]
    line = curve(stations, SAMPLES)[:, :3]
    joints = [int(np.argmin(np.linalg.norm(line - p, axis=1))) for p in points[:3]]
    return dict(points=points, back=back, side=np.cross(back, way), stations=stations, line=line, joints=joints)


DIGITS = {name: _digit(name) for name in NAMES}


def _nail_frame(name):
    d, scale = DIGITS[name], SCALE[name]
    a, b = d['points'][2], d['points'][3]
    way = unit(b - a)
    back = unit(d['back'] - way * (d['back'] @ way))
    wide, long, high = (0.0078, 0.0082, 0.0072) if name == 'thumb' else (0.0062 * scale, 0.0066 * scale, 0.0061 * scale)
    return dict(at=a + (b - a) * 0.66, way=way, back=back, side=np.cross(back, way), wide=wide, long=long, high=high)


NAILS = [_nail_frame(name) for name in NAMES]


def digit(q, name):
    d = DIGITS[name]
    return tube(q, d['stations'], 56, d['side'], 0.004)


# where each of the four long bones of the palm starts, and its thickness there
METACARPALS = {
    'index': (0.004, 0.0140, 0.016), 'middle': (0.006, 0.0045, 0.014),
    'ring': (0.005, -0.0065, 0.016), 'little': (0.001, -0.0170, 0.018),
}
PALM_ROWS = [
    (0, 0, -0.16, 0.030, 0.024, 0.024), (0, 0, -0.03, 0.0275, 0.0195, 0.0195),
    (0.001, 0.001, 0.006, 0.0290, 0.0180, 0.0170), (0.002, 0.002, 0.035, 0.0350, 0.0135, 0.0135),
    (0.002, 0.000, 0.068, 0.0385, 0.0105, 0.0105), (0.001, -0.001, 0.088, 0.0360, 0.0080, 0.0085),
]
_c, _s = np.cos(np.radians(28)), np.sin(np.radians(28))
THUMB_BALL_TURN = np.array([[1, 0, 0], [0, _c, -_s], [0, _s, _c]], F)


def palm(q):
    side = (0, 1, 0)
    d = tube(q, PALM_ROWS, side=side, soft=0.012)
    for name, start in METACARPALS.items():
        a, b = np.array(start, F), rig.DIGITS[name][0]
        ridge = [(*a, 0.0095, 0.010, 0.010), (*(a * 0.45 + b * 0.55), 0.0092, 0.0095, 0.0098), (*b, 0.0100, 0.0108, 0.0102)]
        d = smin(d, tube(q, ridge, 24, side, 0.010), 0.010)
    heel = ellipsoid(q, (-0.0125, -0.0225, 0.034), (0.0125, 0.0145, 0.036))
    thumb_ball = ellipsoid(q, (-0.0130, 0.0200, 0.033), (0.0140, 0.0165, 0.031), THUMB_BALL_TURN)
    pads = ellipsoid(q, (-0.0060, 0.0000, 0.083), (0.0085, 0.036, 0.0110))
    hollow = ellipsoid(q, (-0.0310, -0.0010, 0.055), (0.0200, 0.0150, 0.0260))
    d = smin(smin(smin(d, heel, 0.014), thumb_ball, 0.012), pads, 0.008)
    return smax(d, -hollow, 0.016)


WEB = [
    (-0.010, 0.030, 0.030, 0.008, 0.005, 0.005), (-0.012, 0.040, 0.052, 0.007, 0.0045, 0.0045),
    (-0.007, 0.036, 0.074, 0.006, 0.005, 0.005),
]


def _in_nail(q, nail):
    r = q - nail['at']
    return r @ nail['side'], r @ nail['back'], r @ nail['way']


def _nail_bed(q, nail):
    """Shaves the fingertip to the slightly arched flat a nail lies on."""
    x, y, z = _in_nail(q, nail)
    edge = (np.abs(x / nail['wide']) ** 3 + np.abs(z / nail['long']) ** 3) ** (1 / 3)
    return np.maximum((edge - 1) * nail['wide'], nail['high'] - 0.0011 - 0.0009 * (x / 0.006) ** 2 - y)


def skin(q):
    fingers = digit(q, FINGERS[0])
    for name in FINGERS[1:]:
        fingers = smin(fingers, digit(q, name), 0.0022)
    d = smin(palm(q), fingers, 0.0050)
    d = smin(d, digit(q, 'thumb'), 0.0100)
    d = smin(d, tube(q, WEB, 24, (0, 1, 0), 0.012), 0.012)
    for nail in NAILS:
        d = smax(d, -_nail_bed(q, nail), 0.0012)
    return d


def nails(q):
    """Distance from the middle of the nearest nail (1 at its edge), and how far toward its tip (-1..1)."""
    best, tip = np.full(len(q), 9.0, F), np.zeros(len(q), F)
    for nail in NAILS:
        x, y, z = _in_nail(q, nail)
        e = (np.abs(x / nail['wide']) ** 2.6 + np.abs(z / nail['long']) ** 2.6) ** (1 / 2.6)
        e = np.where(y > 0.0015, e, 9)
        tip = np.where(e < best, z / nail['long'], tip)
        best = np.minimum(best, e)
    return best, tip


def on_digits(q):
    """For each digit: its name and record, how much a point belongs to it, its place along it, its offset from the bone."""
    for name in NAMES:
        d = DIGITS[name]
        t = along(q, d['line'], 0.003)
        offset = q - d['line'][np.clip(t.round().astype(int), 0, SAMPLES - 1)]
        yield name, d, ss(0.0032, 0.0004, digit(q, name)), t, offset


def _bump(x, width):
    return np.exp(-(x / width) ** 2)


def _finger_creases(q):
    c = np.zeros(len(q), F)
    wander, broken = 2.4 * (fbm(q, 210, 2, 17) - 0.5), ss(0.25, 0.65, noise(q, 420, 19))
    for name, d, on, t, offset in on_digits(q):
        back = offset @ d['back']
        inner, outer = ss(0.001, -0.004, back), ss(0.001, 0.005, back)
        for i, joint in enumerate(d['joints']):
            if i == 0 and name != 'thumb':
                c = np.maximum(c, 0.8 * on * ss(0, -0.004, back) * _bump(t - joint - 8.5, 0.55))
                continue
            for shift, depth in ((-1.1, 0.75), (0.9, 1.0)):
                c = np.maximum(c, depth * on * inner * _bump(t - joint - shift, 0.42))
            for shift, depth in ((-2.3, 0.22), (-1.1, 0.38), (0.1, 0.46), (1.4, 0.30)):
                c = np.maximum(c, depth * on * outer * broken * _bump(t - joint - shift + wander, 0.36))
    return c


def creases(q):
    """Folds of the skin, 0..1: finger joints, knuckles, the lines of the palm and the wrist."""
    c = _finger_creases(q)
    y, z = q[:, 1], q[:, 2]
    inside = ss(-0.004, -0.009, q[:, 0]) * ss(0.100, 0.090, z)
    wobble = 0.0014 * (fbm(q, 90, 2, 31) - 0.5) * 2
    across = ss(-0.040, -0.026, y) * ss(0.036, 0.026, y)
    heart, head = 0.0695 + 0.35 * np.abs(y - 0.026), 0.0600 + 0.10 * (y + 0.02) + 9 * (y - 0.004) ** 2
    for path in (heart, head):
        c = np.maximum(c, 0.60 * inside * across * _bump(z - path + wobble, 0.0016))
    life = np.sqrt((y - 0.034) ** 2 + (0.62 * (z - 0.026)) ** 2)
    c = np.maximum(c, 0.65 * inside * _bump(life - 0.0262 + wobble, 0.0016) * ss(0.030, 0.022, y))
    for at in (-0.004, 0.0015):
        c = np.maximum(c, 0.55 * (q[:, 0] < 0.004) * _bump(z - at + wobble, 0.0010))
    return c * (0.55 + 0.6 * noise(q, 300, 4))


def _veins(q):
    on_back = ss(0.006, 0.012, q[:, 0]) * ss(-0.02, 0.02, q[:, 2]) * ss(0.082, 0.062, q[:, 2])
    return on_back * _bump(fbm(q * SIDEWAYS, 60, 2, 9) - 0.5, 0.030)


def color(q):
    outside, warm = ss(-0.002, 0.007, q[:, 0]), np.zeros(len(q), F)
    for name, d, on, t, offset in on_digits(q):
        outside = outside * (1 - on) + ss(-0.0045, 0.0015, offset @ d['back']) * on
        for joint in d['joints'][name == 'thumb':]:
            warm = np.maximum(warm, on * _bump(t - joint, 3.2))
        warm = np.maximum(warm, 0.8 * on * ss(56, 63, t))

    def mix(c, to, w):
        return c * (1 - w[:, None]) + to * w[:, None]

    c = mix(np.tile(PALM, (len(q), 1)), SKIN, outside)
    c = c * (0.86 + 0.26 * fbm(q, 85, 3, 1))[:, None]
    c = mix(c, RED, 0.34 * warm * (0.6 + 0.6 * noise(q, 160, 8)))
    c = mix(c, RED * 1.15, 0.22 * (1 - outside) * ss(0.45, 0.65, fbm(q, 55, 2, 14)))
    c = mix(c, np.array([0.45, 0.42, 0.36], F), 0.16 * _veins(q))
    c = c * (1 - np.array([0.20, 0.30, 0.32], F) * np.clip(creases(q), 0, 1)[:, None])
    c = c * (1 - 0.05 * ss(0.62, 0.95, noise(q, 460, 21)) * outside)[:, None]
    edge, tip = nails(q)
    c = mix(c, NAIL, ss(1.02, 0.94, edge))
    c = mix(c, NAIL_EDGE, 0.75 * ss(0.96, 0.92, edge) * ss(0.70, 0.84, tip))
    c = mix(c, NAIL_MOON, 0.45 * ss(0.95, 0.85, edge) * ss(-0.55, -0.80, tip))
    return (c * (1 - 0.28 * ss(0.10, 0.03, np.abs(edge - 1.04)))[:, None]).astype(F)


def roughness(q):
    shine = 0.20 * ss(1.0, 0.85, nails(q)[0])
    return (0.50 + 0.14 * noise(q, 320, 3) + 0.10 * np.clip(creases(q), 0, 1) - shine).astype(F)


def relief(points, normals):
    def height(q):
        back = ss(0.004, 0.012, q[:, 0]) * ss(-0.01, 0.02, q[:, 2]) * ss(0.092, 0.070, q[:, 2])
        fan = q[:, 1] / (0.30 + 7.6 * np.clip(q[:, 2], 0, 0.092))
        tendons = sum(_bump(fan - KNUCKLE_Y[name], 0.0036) for name in FINGERS)
        edge = nails(q)[0]
        h = back * 0.0008 * tendons + 0.0003 * _veins(q) - 0.00036 * np.clip(creases(q), 0, 1.1)
        h = h + 0.00016 * fbm(q, 620, 2, 8) + 0.0005 * fbm(q, 60, 2, 12)
        return h + 0.00045 * ss(1.0, 0.86, edge) - 0.00055 * _bump(edge - 1.04, 0.05)
    return height


KNUCKLE_Y = {name: rig.KNUCKLE[name][1] for name in FINGERS}


def weights(q, side):
    """Each finger bone takes over around its joint; the wrist bends over three centimetres."""
    W = np.zeros((len(q), len(rig.NAMES)), F)
    near = {name: np.maximum(digit(q, name), 0) for name in NAMES}
    belong = np.stack([np.exp(-near[name] / 0.0014) for name in NAMES], 1)
    belong = belong / np.maximum(belong.sum(1, keepdims=True), 1e-9)
    rest = np.ones(len(q), F)
    for i, name in enumerate(NAMES):
        t = along(q, DIGITS[name]['line'], 0.003)
        base, middle, end = DIGITS[name]['joints']
        thumb = name == 'thumb'
        starts = ss(base - 1, base + 15, t) * 0.92 if thumb else ss(base - 6, base + 6.5, t)
        mine = belong[:, i] * starts * ss(0.016 if thumb else 0.012, 0.003, near[name])
        second, third = ss(middle - 4.2, middle + 4.2, t), ss(end - 3.8, end + 3.8, t)
        rest = rest - mine
        W[:, rig.ID[f'{name}1{side}']] += mine * (1 - second)
        W[:, rig.ID[f'{name}2{side}']] += mine * second * (1 - third)
        W[:, rig.ID[f'{name}3{side}']] += mine * second * third
    wrist = ss(-0.026, 0.012, q[:, 2])
    W[:, rig.ID[f'hand{side}']] += np.maximum(rest, 0) * wrist
    W[:, rig.ID[f'fore{side}']] += np.maximum(rest, 0) * (1 - wrist)
    return W
