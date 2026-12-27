"""Heads, ears, eyes and beards. Head space: origin between the eyes' centres, inside the skull."""
from dataclasses import dataclass

import numpy as np

import hair
import sdf
from mesh import Piece
from sdf import union, cut, ellipsoid, cone, sphere, polyline, smoothstep, noise, vec
from skeleton import rigid, INDEX, pack

ORIGIN = vec(0, 1.603, 0.012)    # head space origin in the body
EYE = (0.0315, 0.0, 0.0715)
EYE_R = 0.0122
MOUTH = 0.0245                   # half its width
LID_TURN = np.radians(60)        # a lid with weight 1 turns this far round the eye


@dataclass
class Face:
    name: str
    nose_len: float = 0.0            # + longer, metres
    nose_out: float = 0.0            # + further forward
    nose_w: float = 1.0
    nose_root: float = 0.0           # - flatter between the eyes
    hook: float = 0.0                # bump on the bridge
    cheek: float = 0.0               # cheekbones outward
    jaw: float = 1.0                 # jaw width
    chin: float = 0.0
    fat: float = 0.0                 # cheeks and chin
    brow: float = 1.0                # brow ridge
    deep: float = 1.0                # how deep the eyes are set
    eye_open: float = 1.0
    eye_tilt: float = 0.0            # outer corner up
    fold: float = 0.0                # upper lid fullness (epicanthic fold)
    lips: float = 1.0
    age: float = 0.0
    round_: float = 0.0              # child: rounder and shorter lower face
    female: float = 0.0
    seed: float = 0.0                # which way this face is a little uneven


FACES = [
    Face('persian', nose_len=.003, nose_out=.004, hook=.0022, brow=1.05, deep=1.15, age=.25, seed=1),
    Face('tajik', nose_len=.001, nose_out=.002, nose_w=1.08, jaw=1.05, fat=.004, lips=1.12, brow=.8, age=.12, seed=2),
    Face('turkic', nose_out=-.003, nose_w=1.1, nose_root=-.002, cheek=.004, jaw=1.06, deep=.5, eye_open=.82, eye_tilt=.10, fold=.6,
         age=.2, seed=3),
    Face('steppe', nose_len=.001, nose_out=-.002, nose_w=1.2, nose_root=-.002, cheek=.006, jaw=1.14, chin=.002, fat=.003, deep=.6,
         eye_open=.80,
         eye_tilt=.07, fold=.75, lips=.9, age=.45, seed=4),
    Face('elder', nose_len=.005, nose_out=.004, nose_w=1.12, hook=.0018, cheek=.003, jaw=.95, fat=.000, deep=1.1, eye_open=.84, age=1,
         seed=5),
    Face('elder_turkic', nose_len=.003, nose_out=-.001, nose_w=1.16, nose_root=-.001, cheek=.005, jaw=1.0, fat=.000, deep=.7,
         eye_open=.74,
         eye_tilt=.06, fold=.5, lips=.85, age=1, seed=6),
    Face('indian', nose_len=.001, nose_out=.002, nose_w=1.12, lips=1.15, eye_open=1.1, fat=.002, age=.1, seed=7),
    Face('chinese', nose_len=-.002, nose_out=-.005, nose_w=1.05, nose_root=-.003, cheek=.003, deep=.4, eye_open=.80, eye_tilt=.12,
         fold=.9, brow=.6,
         fat=.002, seed=8),
    Face('woman', nose_len=-.005, nose_out=-.004, nose_w=.78, nose_root=-.001, jaw=.84, chin=-.004, brow=.1, deep=.35, eye_open=1.18,
         cheek=.002, lips=1.0, fat=.004, female=1, seed=9),
    Face('woman_turkic', nose_len=-.006, nose_out=-.007, nose_w=.86, nose_root=-.002, jaw=.88, chin=-.004, brow=.1, cheek=.004, deep=.2,
         eye_open=.92, eye_tilt=.12, fold=.55, lips=.96, fat=.005, female=1, seed=10),
    Face('woman_old', nose_len=.000, nose_out=.000, nose_w=.92, jaw=.90, chin=-.002, brow=.25, deep=.8, eye_open=.84, lips=.78, fat=.004,
         age=.9, female=1, seed=11),
    Face('child', nose_len=-.011, nose_out=-.010, nose_w=.88, nose_root=-.002, jaw=.92, chin=-.007, brow=0, deep=.3, eye_open=1.25,
         lips=.86, fat=.008,
         round_=1, female=.5, seed=12),
    Face('girl', nose_len=-.012, nose_out=-.011, nose_w=.84, nose_root=-.003, jaw=.88, chin=-.008, brow=0, deep=.2, eye_open=1.12,
         eye_tilt=.08, fold=.35,
         lips=.92, fat=.007, round_=1, female=1, seed=13),
    Face('woman_persian', nose_len=-.001, nose_out=.001, nose_w=.84, hook=.0008, jaw=.87, chin=-.002, brow=.2, cheek=.002, deep=.6,
         eye_open=1.12, eye_tilt=.04, lips=1.08, fat=.002, age=.22, female=1, seed=14),
]
FACE = {f.name: f for f in FACES}


def sym(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


def length3(e):
    return np.sqrt((e * e).sum(-1))


def small_jaw(f, p):
    """Maps the smaller lower face of women and children onto the grown man's face that everything is measured on."""
    k = .15 * f.round_ + .085 * f.female * (1 - f.round_)
    if not k:
        return p
    low = smoothstep(-.012, -.050, p[..., 1]) * smoothstep(-.16, -.115, p[..., 1])
    q = p.copy()
    narrow = .24 * f.round_ * np.exp(-(p[..., 0] / .030) ** 4)            # a child's mouth, more than the jaw
    q[..., 0] = p[..., 0] * (1 + (.7 * k + narrow) * low)
    q[..., 1] = p[..., 1] - .055 * k * low
    return q


# ---------------------------------------------------------------- lines shared by sculpture, paint and hair
def lids(f, u):
    """Heights of the upper and lower lid's edge above the eye's centre, in eye radii; u runs from nose to temple."""
    t = np.clip((u + 1.10) / 2.18, 0, 1)
    a, b = t ** .84, t ** 1.18
    top = (.45 * f.eye_open - .05 * f.fold) * (4 * a * (1 - a)) ** .62 - .02
    low = -(.17 + .19 * f.eye_open) * (4 * b * (1 - b)) ** .72 - .02
    return top, low


def eye_uv2(f, x, y):
    """Position relative to the eye in radii, along and across the slanting lids."""
    e = x - EYE[0]
    return e / EYE_R, (y - f.eye_tilt * e) / EYE_R


def brow_line(f, x):
    arch = .0045 * f.female
    bx = np.array([.009, .020, .032, .043, .054])
    by = np.array([.0185 + arch * .5, .0208 + arch * .8, .0222 + arch, .0190 + arch * .6, .0108]) + .1 * f.eye_tilt * (bx - .02)
    half = np.array([.0034, .0042, .0037, .0026, .0007]) * (1 - .46 * f.female) * (1 + .25 * f.age) * (1 - .3 * f.round_)
    return np.interp(x, bx, by).astype(np.float32), np.interp(x, bx, half).astype(np.float32)


def mouth_height(f):
    return -.066 - f.nose_len * .6 + f.round_ * .003


def mouth_line(f, x):
    """Where the lips meet: a shallow bow whose corners turn up a little, as in a friendly face at rest."""
    t = np.clip(np.abs(x) / MOUTH, 0, 1.3)
    return mouth_height(f) + .0005 * np.cos(t * 5) + (.0010 + .0007 * max(f.female, f.round_)) * t * t


def lip_front(f, x):
    return .0980 - .0065 * f.round_ - .0128 * np.clip(np.abs(x) / MOUTH, 0, 1.4) ** 2


# ---------------------------------------------------------------- the sculpture
def _skull(f, q):
    d = ellipsoid(q, (0, .030, -.010), (.0765, .088, .091))
    d = union(d, ellipsoid(q, (0, .006, .030), (.066, .074, .0585)), .03)
    d = union(d, ellipsoid(q, (0, -.056, .032), (.050 * f.jaw + f.fat * .5, .052, .056)), .03)
    jaw = cone(q, (.049 * f.jaw, -.058, .010), (.015, -.099 - f.chin * .3, .070), .0140 + f.fat * .4, .0115)
    d = union(d, jaw, .020)
    d = union(d, ellipsoid(q, (0, -.100 - f.chin * .5, .0785 - .008 * f.round_), (.0165 * f.jaw * (1 - .16 * f.round_), .0145, .0150)),
              .016 + .012 * max(f.female, f.round_))
    d = union(d, ellipsoid(q, (.0535 * f.jaw, -.046, .020), (.0145, .036, .027)), .020)
    d = union(d, ellipsoid(q, (.045 + f.cheek, -.021, .054 + f.cheek * .6), (.021, .013, .021)), .022)
    d = union(d, cone(q, (.048 + f.cheek, -.017, .050), (.068, -.012, .010), .0100, .0075), .020)
    d = union(d, ellipsoid(q, (.035, -.046, .058), (.022 + f.fat, .025 + .004 * f.round_, .021 + f.fat)), .02 + .012 * f.female)
    if f.brow:
        ridge, _ = polyline(q, [(.009, .017, .082), (.030, .0205, .0805), (.049, .013, .064)])
        d = union(d, ridge - .0072 * (.55 + .45 * f.brow), .016)
    return cut(d, ellipsoid(q, (.0325, .001, .0985), (.0180, .0118, .0149 + .0016 * f.deep)), .016)


def _nose(f, q):
    base, out, w = -.036 - f.nose_len, f.nose_out, f.nose_w
    root = .0815 + f.nose_root
    d = cone(q, (0, .009, root), (0, base + .013, .0995 + out * .85), .0062, .0066 * w)
    d = union(d, cone(q, (.0045, .002, root - .006), (.0105 * w, base + .006, .0885 + out * .3), .0060, .0072), .010)
    if f.hook:
        d = union(d, ellipsoid(q, (0, -.010, .0955 + f.hook), (.0060, .011, .0072)), .009)
    d = union(d, ellipsoid(q, (0, base + .0008, .1060 + out), (.0092 * w, .0084, .0100)), .012)
    wing = sdf.rotate(q, (.0118 * w, base - .002, .094), 1, .30)
    d = union(d, ellipsoid(wing, (.0118 * w, base - .0020, .0945 + out * .6), (.0056, .0066, .0112)), .0095)
    return union(d, ellipsoid(q, (0, base - .0070, .0985 + out * .6), (.0038, .0042, .0090)), .005)


def nostril_hole(f, q):
    base, out, w = -.036 - f.nose_len, f.nose_out, f.nose_w
    hole = sdf.rotate(q, (.0070 * w, base - .010, .0985 + out * .6), 1, -.45)
    return ellipsoid(hole, (.0070 * w, base - .0090, .0985 + out * .6), (.0028, .0044, .0058))


def _nostrils(f, q, d):
    base, w = -.036 - f.nose_len, f.nose_w
    d = cut(d, nostril_hole(f, q), .0025)
    crease, _ = polyline(q, [(.0140 * w, base + .0090, .0905), (.0190 * w, base + .0020, .0880), (.0180 * w, base - .0070, .0885)])
    return d + .0013 * np.exp(-(crease / .0042) ** 2)


def _mouth(f, p, q, d, fine):
    lip, L = mouth_height(f), f.lips
    x, y, z = q[..., 0], p[..., 1], q[..., 2]
    soft = max(f.female, f.round_)
    d = union(d, ellipsoid(q, (0, lip + .002, .0712 - .0065 * f.round_ - .003 * soft), (.031 - .003 * soft, .022, .0245)),
              .016 + .018 * soft)
    t = np.clip(x / MOUTH, 0, 1.4)
    front = lip_front(f, x)
    bow = .0014 * np.exp(-((x - .0060) / .0045) ** 2) - .0006 * np.exp(-(x / .0025) ** 2)
    up = np.sqrt(np.maximum(x - .021, 0) ** 2 + ((y - lip - .0043 * L + .0024 * t ** 2 - bow) / 1.2) ** 2 + (z - front + .0034) ** 2)
    d = union(d, up - .0058 * L * (1 - .62 * np.clip(t, 0, 1) ** 2), .0048)
    pillow = 1 + .10 * np.exp(-((x - .0075) / .006) ** 2)
    lo = np.sqrt(np.maximum(x - .017, 0) ** 2 + ((y - lip + .0058 * L - .0060 * t ** 2) / 1.15) ** 2 + (z - front + .0046) ** 2)
    d = union(d, lo - .0071 * L * pillow * (1 - .64 * np.clip(t, 0, 1) ** 2), .0050)
    d = d + .0016 * np.exp(-((x / .015) ** 2 + ((y - lip + .0185) / .0055) ** 2)) * smoothstep(.05, .07, z)
    line = y - mouth_line(f, x)
    if fine:
        slit = np.maximum(np.maximum(np.abs(line) - .0007, x - .0222), front - .017 - z)
        d = cut(d, slit, .0014)
    else:
        d = d + .0016 * np.exp(-(np.maximum(x - .019, 0) ** 2 + line ** 2) / .0022 ** 2) * smoothstep(.05, .07, z)
    if not f.round_:
        corner = np.exp(-(((x - .0268) / .0042) ** 2 + ((y - mouth_line(f, x)) / .0050) ** 2)) * smoothstep(.05, .07, z)
        d = d + .0008 * corner
    return cut(d, cone(q, (0, lip + .0100, .1035), (0, lip + .017, .1045), .0022, .0018), .005)


def _eyes(f, q, d, fine):
    e = q - vec(*EYE)
    r = length3(e)
    u, v = eye_uv2(f, q[..., 0], q[..., 1])
    top, low = lids(f, u)
    d = union(d, r - (EYE_R + .0017), .0065)
    ends = np.maximum(np.abs(u) - 1.0, 0) ** 2 * EYE_R ** 2
    d = union(d, np.sqrt((v - top - .10) ** 2 * EYE_R ** 2 + (r - EYE_R - .0016) ** 2 + ends) - .0013, .002)
    d = union(d, np.sqrt((v - low + .09) ** 2 * EYE_R ** 2 + (r - EYE_R - .0013) ** 2 + ends) - .0010, .003)
    if f.fold:
        d = union(d, ellipsoid(q, (.0325, .0085, .0815), (.016, .0052 * f.fold + .002, .0065)), .007)
    if fine and f.fold < .8:
        crease = np.sqrt((v - top * 1.12 - .30 + .10 * u * u) ** 2 * EYE_R ** 2 + (r - EYE_R - .0032) ** 2 + ends)
        d = cut(d, crease - .0004, .0036 * (1 - .5 * f.fold))
    opening = np.maximum(v - top, low - v) * EYE_R * .8
    hollow = np.maximum(opening, np.maximum(.062 - q[..., 2], r - EYE_R - .008))
    return cut(d, hollow, .0010)


def _years(f, p, q, d):
    a, m = f.age, f.nose_len
    fold, _ = polyline(q, [(.0195, -.036 - m, .0915), (.0265, -.052, .0880), (.0315, -.068, .0790)])
    d = d + (.0003 + .0017 * a) * (1 - .4 * f.female) * np.exp(-(fold / (.0050 + .0015 * a)) ** 2)
    if a > .6:
        d = d + .0028 * a * np.exp(-(length3(q - vec(.042, -.054, .066)) / .017) ** 2)
        d = union(d, ellipsoid(q, (.036, -.083, .058), (.010, .009, .011)), .016)
    if a > .15:
        bag, _ = polyline(q, [(.018, -.0145, .0835), (.032, -.0175, .0825), (.045, -.012, .072)])
        d = union(d, bag - .0026 * a, .008)
        rows = np.sin((p[..., 1] - .035 + .006 * np.cos(q[..., 0] * 60)) * 2 * np.pi / .0125)
        forehead = smoothstep(.03, .04, p[..., 1]) * smoothstep(.075, .06, p[..., 1]) * smoothstep(.03, .06, p[..., 2])
        d = d + .0005 * a * rows * forehead
    return d


HELIX = [(-.002, -.006), (.010, .002), (.016, .016), (.010, .027), (-.003, .030), (-.013, .021), (-.016, .006), (-.012, -.010),
         (-.004, -.021)]
ANTIHELIX = [(-.001, .017), (-.008, .012), (-.0095, .000), (-.004, -.012), (.004, -.0155)]


def _ear(q):
    """In the ear's own plane: x away from the head, y up, z toward the face."""
    w = sdf.rotate(q, (.072, -.014, -.006), 1, -.40)
    w = sdf.rotate(w, (.072, -.014, -.006), 0, -.16)
    at = lambda line, out: [(.0745 + out + .0022 * (abs(a) > .012), -.012 + b, -.008 + a) for a, b in line]
    d = ellipsoid(w, (.0752, -.010, -.0085), (.0036, .0290, .0168))
    d = union(d, ellipsoid(w, (.0745, -.036, -.004), (.0036, .0085, .0070)), .006)
    rim, _ = polyline(w, at(HELIX, .0030))
    d = union(d, rim - .0026, .0040)
    inner, _ = polyline(w, at(ANTIHELIX, .0022))
    d = union(d, inner - .0019, .0035)
    d = union(d, ellipsoid(w, (.0755, -.0165, .0065), (.0032, .0050, .0028)), .003)
    return cut(d, ellipsoid(w, (.0790, -.0165, -.0015), (.0060, .0088, .0060)), .003)


def _neck(f, p, q, d):
    thick = .052 - .012 * f.female - .008 * f.round_
    d = union(d, cone(p, (0, -.085, -.018), (0, -.190, -.036), thick, thick + .004), .026)
    cord = cone(q, (.050, -.050, -.026), (.012, -.200, .012), .0085, .0070)
    d = union(d, cord, .014 + .01 * f.female)
    if not f.female and not f.round_:
        d = union(d, ellipsoid(q, (0, -.128, .031), (.008, .013, .009)), .016)
    return d


def unevenness(f, p):
    """0 at the eyes, whose lids must keep hugging them, and at the thin gaps of mouth and nostrils, which would fill up."""
    q = sym(p)
    eye = smoothstep(.014, .030, length3(q - vec(*EYE)))
    beside = np.maximum(q[..., 0] - MOUTH, 0)
    mouth = smoothstep(.004, .016, np.hypot(beside, q[..., 1] - mouth_height(f)))
    nose = smoothstep(.006, .016, length3(q - vec(.007, -.045 - f.nose_len, .0985 + f.nose_out * .6)))
    return eye * np.where(q[..., 2] > .05, mouth * nose, 1)


def head_field(f, fine=False):
    def field(p):
        # nobody's two halves match
        uneven = noise(p * 16 + f.seed * 7.3) * .0022 * unevenness(f, p)
        p = small_jaw(f, p)
        q = sym(p)
        d = _skull(f, q)
        d = union(d, _nose(f, q), .008)
        d = _mouth(f, p, q, d, fine)
        d = _nostrils(f, q, d)
        d = _eyes(f, q, d, fine)
        d = _years(f, p, q, d)
        if f.round_ or not f.female:            # a woman's veil covers hers
            d = union(d, _ear(q), .004)
        return _neck(f, p, q, d) - uneven
    return field


def in_body(f):
    """A head-space field used in body space."""
    return lambda p: f(p - ORIGIN)


def neck_weights(p):
    q = p - ORIGIN
    h = smoothstep(-.150, -.095, q[:, 1] + np.clip(-q[:, 2], 0, .1) * .3)
    c = smoothstep(-.155, -.195, q[:, 1])
    dense = np.zeros((len(p), len(INDEX)), np.float32)
    dense[:, INDEX['head']] = h
    dense[:, INDEX['chest']] = (1 - h) * c
    dense[:, INDEX['neck']] = (1 - h) * (1 - c)
    return pack(dense)


def face_uv(p, n):
    """Unrolled round the head: u = angle from the nose, v = height. The painted face uses the same map."""
    q = p - ORIGIN
    return np.stack([np.arctan2(q[:, 0], q[:, 2] + .02) / np.pi * .5 + .5, (q[:, 1] + .12) / .24], -1)


def face_detail(p):
    q = sym(p - ORIGIN)
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    front = smoothstep(.03, .075, z) * smoothstep(-.115, -.10, y) * smoothstep(.045, .025, y)
    eye = np.exp(-(((x - .0315) / .020) ** 2 + (y / .013) ** 2)) * smoothstep(.05, .07, z)
    mouth = np.exp(-((x / .028) ** 2 + ((y + .062) / .016) ** 2)) * smoothstep(.05, .08, z)
    nose = np.exp(-((x / .020) ** 2 + ((y + .036) / .018) ** 2)) * smoothstep(.05, .08, z)
    ear = np.exp(-(((x - .078) / .016) ** 2)) * smoothstep(-.055, -.04, y) * smoothstep(.03, .015, y) * .35
    return np.clip(.03 + .25 * front + .75 * eye + .5 * mouth + .45 * nose + ear * 1.7, 0, 1)


# ---------------------------------------------------------------- what moves in a face
def jaw_share(f, q):
    """1 on the lower lip and chin, 0 on the upper lip; the change is sudden at the mouth and soft on the cheeks."""
    x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    soft = .0002 + np.clip((x - .0225) / .03, 0, 1) * .032
    below = smoothstep(-soft, soft, mouth_line(f, np.minimum(x, MOUTH)) - y)
    throat = smoothstep(-.150, -.108, y)
    return below * throat * smoothstep(-.02, .045, z)


def face_rig(f):
    """Lid (turn round the eye), jaw, mouth corner, and the dark insides of mouth and nostrils."""
    def rig(p):
        q = small_jaw(f, p - ORIGIN)
        x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
        u, v = eye_uv2(f, x, y)
        top, low = lids(f, u)
        r = length3(np.stack([x, y, z], -1) - vec(*EYE)) / EYE_R
        at_eye = smoothstep(1.95, 1.25, r) * smoothstep(1.35, .95, np.abs(u))
        # a lid's turn that brings its edge to the closing line, a little above the lower lid
        meet = low + .10
        down = np.arcsin(np.clip(top, -1, 1)) - np.arcsin(np.clip(meet, -1, 1))
        up = np.arcsin(np.clip(meet, -1, 1)) - np.arcsin(np.clip(low, -1, 1))
        above = v > (top + low) / 2
        upper = smoothstep(1.02, .12, (v - top) / 1.0)
        lower = smoothstep(.55, .05, low - v)
        lid = at_eye * np.where(above, upper * down, -lower * up) / LID_TURN
        line = y - mouth_line(f, x)
        corner = np.exp(-(((x - MOUTH) / .013) ** 2 + (line / .014) ** 2)) * smoothstep(.03, .06, z)
        depth = lip_front(f, x) - z
        inside = smoothstep(.0042, .0075, depth) * (np.abs(line) < .0016) * smoothstep(.0215, .0180, x + .0030 * f.round_) * (z > .06)
        nostril = (.85 - .6 * f.round_) * smoothstep(.0016, -.0002, nostril_hole(f, np.stack([x, y, z], -1)))
        return np.stack([lid, jaw_share(f, q), corner, np.maximum(inside, nostril)], -1).astype(np.float32)
    return rig


def close_mouth(f):
    """The lips are sculpted a little apart, so that they part cleanly in speech; at rest they touch."""
    def after(p):
        q = small_jaw(f, p - ORIGIN)
        line = q[:, 1] - mouth_line(f, q[:, 0])
        near = smoothstep(.0040, .0016, np.abs(line)) * smoothstep(.0262, .0232, np.abs(q[:, 0])) * (q[:, 2] > .06)
        p = p.copy()
        p[:, 1] -= np.sign(line) * np.minimum(np.abs(line), .00125) * near
        return p
    return after


def eye_piece(side, field):
    c = ORIGIN + vec(side * EYE[0], EYE[1], EYE[2])
    uv = lambda p, n: ((p - c) / EYE_R)[:, :2]
    return Piece('eye', lambda p: sphere(p, c, EYE_R), c - .015, c + .015, .0022, (70, 20, 0), uv, rigid('head'), fine=7, fine_step=.45,
                 hidden=lambda p: (p - c)[:, 2] < .0015, ambient=lambda p: field(p))


def teeth_piece(f):
    """Upper teeth: they lie inside the lips and show only when the jaw drops."""
    lip = mouth_height(f)

    def field(p):
        q = sym(small_jaw(f, p - ORIGIN))
        z = lip_front(f, q[..., 0] * .92) - .0085
        gaps = .0006 * np.abs(np.cos(q[..., 0] * np.pi / .0076)) ** .25
        row = np.abs(q[..., 2] - z + .002) - .0020 - gaps
        return np.maximum(row, np.maximum(np.abs(q[..., 1] - lip - .0035) - .0050, q[..., 0] - .0215))
    lo, hi = ORIGIN + vec(-.025, lip - .004, .06), ORIGIN + vec(.025, lip + .011, .096)
    return Piece('teeth', field, lo, hi, .0016, (0, 0, 0), lambda p, n: p[:, :2] - ORIGIN[:2], rigid('head'), fine_step=.5)


def head_pieces(f):
    field = in_body(head_field(f))
    lo, hi = ORIGIN + vec(-.10, -.20, -.115), ORIGIN + vec(.10, .135, .135)
    under_hat = lambda p: (p - ORIGIN)[:, 1] > .088
    face = Piece('face', field, lo, hi, .0021, (2700, 700, 170), face_uv, neck_weights, wrap=1.0, hidden=under_hat, detail=face_detail,
                 fine_field=in_body(head_field(f, fine=True)), fine=3.6, fine_step=.45, rig=face_rig(f), after=close_mouth(f))
    pieces = [face, eye_piece(1, field), eye_piece(-1, field), teeth_piece(f), lambda: hair.portrait_only(hair.brows_and_lashes(f))]
    return pieces + hair.temples(f) if f.female == 1 else pieces


# ---------------------------------------------------------------- beards
@dataclass
class Beard:
    name: str
    face: str
    full: float                      # thickness on jaw and chin
    long: float = 0.0                # how far it hangs below the chin
    width: float = 1.0
    cheeks: float = 1.0              # 1 joins the sideburns, 0 only chin and lip
    lip: float = 0.005               # moustache thickness
    wave: float = 0.0
    point: float = 0.5


BEARDS = [
    Beard('short', 'persian', .009, .012),
    Beard('full', 'persian', .014, .055, 1.05, wave=.5),
    Beard('pointed', 'indian', .010, .042, .8, point=1),
    Beard('trim', 'indian', .0065, .004),
    Beard('chin_tuft', 'turkic', .006, .045, .42, cheeks=0, lip=.0042, point=1),
    Beard('moustache', 'turkic', .0, .0, .4, cheeks=0, lip=.0060),
    Beard('wisp', 'chinese', .005, .060, .36, cheeks=0, lip=.0032, point=1),
    Beard('long', 'elder', .014, .125, 1.0, wave=1, point=.6),
    Beard('elder_short', 'elder', .011, .035, 1.0, wave=.6),
]


def beard_cover(b, f, q, y):
    """1 where hair grows, fading to 0 at the edge: once for jaw and chin, once for the moustache."""
    x, z, lip = q[..., 0], q[..., 2], mouth_height(f)
    line = np.interp(z, [-.005, .012, .050, .072, .092], [.010, -.012, -.047, -.058, -.071]).astype(np.float32)
    jaw = smoothstep(.018, -.012, y - line) * smoothstep(-.014, .006, z) * smoothstep(-.082, -.066, y + .85 * np.maximum(z, 0))
    if b.cheeks < 1:
        jaw = jaw * smoothstep(.026, .012, x) * smoothstep(-.073, -.082, y) * smoothstep(.045, .065, z)
    mouth = np.exp(-((x / .026) ** 4 + ((y - lip) / .0105) ** 4))
    # clear of the corners of the mouth: hair hanging past them reads as a frown
    middle = lip + .0138 - .0068 * (x / .030) ** 2
    tache = np.exp(-(((y - middle) / .0056) ** 4 + (x / .033) ** 6)) * smoothstep(.055, .07, z)
    return jaw * (1 - mouth), tache


def beard_field(b, f, shell=False):
    """shell: the smooth body under the single hairs of the portrait level."""
    skin, chin = head_field(f), -.100 - f.chin * .5

    def field(p):
        y = p[..., 1]
        jaw, tache = beard_cover(b, f, sym(p), y)
        lift = np.maximum(b.full * jaw, (b.lip + .0015) * tache)
        angle = np.arctan2(p[..., 0], p[..., 2])
        locks = np.stack([angle * 11 + 1.5 * b.wave * np.sin(y * 45), y * 9, p[..., 2] * 9], -1)
        strands = noise(locks) * .55 + noise(locks * 2.7) * .35
        body = skin(p) - lift * (.42 if shell else 1) + (.0008 if shell else .0022) * smoothstep(.0, .5, 1 - jaw - tache)
        if b.long:
            tip, half = chin - .012 - b.long, .040 * b.width
            t = np.clip((chin + .012 - y) / (b.long + .024), 0, 1)
            half = half * (1 - (t ** (1.4 + 1.2 * (1 - b.point))) * .86) * (.85 if shell else 1)
            cz = .062 + .018 * t - .020 * t * t + .004 * b.wave * np.sin(y * 70)
            hang = (np.sqrt((p[..., 0] / half) ** 2 + ((p[..., 2] - cz) / (half * .62 + .004)) ** 2) - 1) * half * .62
            body = union(body, np.maximum(hang, np.maximum(tip - y, y - chin - .010)), .016)
        return body - .0042 * strands * smoothstep(.0, .006, lift + (y < chin) * (.01 if b.long else 0))
    return field


def beard_piece(b):
    f = FACE[b.face]
    chin = -.100 - f.chin * .5
    body, base = in_body(beard_field(b, f)), in_body(head_field(f))

    def fuzz(p):
        q = p - ORIGIN
        jaw, tache = beard_cover(b, f, sym(q), q[:, 1])
        tip = smoothstep(chin - .012 - b.long * .55, chin - .012 - b.long, q[:, 1]) * .75 if b.long else 0
        below = q[:, 1] <= chin - .02
        return np.maximum(1 - smoothstep(.12, .85, np.maximum(jaw, tache)) * ~below - below, tip)

    def rig(p):
        q = p - ORIGIN
        out = np.zeros((len(p), 4), np.float32)
        out[:, 1] = np.where(q[:, 1] < mouth_height(f), smoothstep(-.02, .045, q[:, 2]) * (mouth_line(f, q[:, 0]) > q[:, 1]), 0)
        return out
    lo, hi = ORIGIN + vec(-.088, -.150 - b.long, -.02), ORIGIN + vec(.088, .02, .135)
    uv = lambda p, n: np.stack([np.arctan2(p[:, 0], p[:, 2] - ORIGIN[2]) * .085, p[:, 1] - 1], -1)
    big = 1 if b.cheeks else .55
    return Piece('hair', body, lo, hi, .0022, (int(760 * big), int(230 * big), int(64 * big)), uv, beard_weights,
                 hidden=lambda p: base(p) < .0004, fuzz=fuzz, fine=1.6, fine_field=in_body(beard_field(b, f, shell=True)), rig=rig)


def beard_weights(p):
    dense = np.zeros((len(p), len(INDEX)), np.float32)
    t = smoothstep(-.12, -.24, p[:, 1] - ORIGIN[1])          # a long beard rests on the chest
    dense[:, INDEX['head']] = 1 - .55 * t
    dense[:, INDEX['chest']] = .55 * t
    return pack(dense)
