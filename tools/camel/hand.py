"""A closed fist with a rein through it, worked out for the left side and mirrored.

Hand space: +x back of the hand, +y thumb side, +z along the forearm; the wrist is the origin.
"""
import numpy as np
import rig
from sdf import F, along, curve, ellipsoid, fbm, noise, smax, smin, tube, smoothstep as ss

WRIST, ELBOW = rig.REST['handL'], rig.REST['foreL']
_z = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)
_x = np.cross([0, 1, 0], _z); _x /= np.linalg.norm(_x)
AXES = np.stack([_x, np.cross(_z, _x), _z]).astype(F)
LENGTH = float(np.linalg.norm(WRIST - ELBOW))
SKIN, NAIL, RED = (np.array(c, F) / 255 for c in ((174, 119, 86), (196, 146, 116), (168, 92, 68)))

# from the back of the hand over the knuckle, round the rein and back to the palm: x, z, radius
_FINGER = [(0.004, 0.040, 0.0095), (0.0165, 0.070, 0.0122), (-0.006, 0.0815, 0.0098), (-0.030, 0.080, 0.0110), (-0.0385, 0.066, 0.0093), (-0.0365, 0.050, 0.0096), (-0.021, 0.041, 0.0080)]
FINGERS = [[(x * s, y, 0.040 + (z - 0.040) * s, r * k, r * k, r * k) for x, z, r in _FINGER]
           for y, s, k in ((0.0310, 1.00, 1.00), (0.0105, 1.05, 1.03), (-0.0100, 0.99, 0.99), (-0.0285, 0.86, 0.87))]
THUMB = [(-0.002, 0.016, 0.000, 0.015, 0.014, 0.014), (-0.012, 0.034, 0.018, 0.0150, 0.0140, 0.0145), (-0.018, 0.0480, 0.036, 0.0126, 0.0114, 0.0120), (-0.021, 0.0580, 0.051, 0.0134, 0.0116, 0.0112),
         (-0.021, 0.0605, 0.065, 0.0130, 0.0094, 0.0100), (-0.020, 0.0585, 0.077, 0.0100, 0.0066, 0.0074)]
KNUCKLES = (1 / 6, 3 / 6, 5 / 6)      # places along a finger
SLEEVE = [(*(ELBOW + (WRIST - ELBOW) * t), r, r, r * 1.08) for t, r in ((-0.05, 0.056), (0.30, 0.051), (0.62, 0.046), (0.80, 0.0425), (0.86, 0.0455), (1.10, 0.0465))]


def local(p):
    m = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    return m, ((m - WRIST) @ AXES.T).astype(F)


def sleeve(p):
    m, q = local(p)
    d = tube(m, SLEEVE)
    fold = fbm(m * np.array([1, 1, 1.6], F), 34, 2, 6) - 0.5
    d = d - 0.009 * fold * ss(-0.045, -0.075, q[:, 2])
    d = smax(d, q[:, 2] + 0.010, 0.005)
    return smax(d, -tube(q, [(0, 0, -0.07, 0.035, 0.035, 0.035), (0, 0, 0.06, 0.0385, 0.0385, 0.0385)]), 0.004)


def skin(q):
    y_side = (0, 1, 0)
    d = tube(q, [(0, 0, -0.10, 0.029, 0.022, 0.022), (0, 0, -0.012, 0.0265, 0.0185, 0.0185), (0.003, 0.001, 0.022, 0.034, 0.0165, 0.0165), (0.005, 0.001, 0.052, 0.039, 0.0145, 0.0145)], side=y_side)
    d = smin(d, ellipsoid(q, (-0.007, -0.018, 0.018), (0.016, 0.019, 0.030)), 0.012)       # heel of the hand
    d = smin(d, ellipsoid(q, (-0.010, 0.022, 0.016), (0.016, 0.017, 0.030)), 0.012)        # ball of the thumb
    for f in FINGERS:
        d = smin(d, tube(q, f, 48, y_side, 0.006), 0.0035)
    return smin(d, tube(q, THUMB, 48, (1, 0, 0), 0.008), 0.006)


def field(p):
    return np.minimum(sleeve(p), skin(local(p)[1]))


def is_sleeve(p):
    m, q = local(p)
    return sleeve(p) < skin(q)


_LINES = [curve(f, 60)[:, :3] for f in FINGERS]
_THUMB = curve(THUMB, 60)[:, :3]


def _digits(q):
    """For each finger: how much a point belongs to it, and how far along it is (0..1)."""
    for f, line in zip(FINGERS, _LINES):
        yield ss(0.0030, 0.0005, tube(q, f, 48, (0, 1, 0), 0.006)), along(q, line, 0.004) / 59


def _nail(q):
    """Below 1 on a nail; one on the thumb's upper side, one on each fingertip facing the rider."""
    t = q - np.array([-0.0205, 0.0670, 0.0715], F)
    best = np.where(q[:, 1] > 0.0605, (t[:, 0] / 0.0082) ** 2 + (t[:, 2] / 0.0092) ** 2, 9)
    for f in FINGERS:
        a, b = np.array(f[5][:3], F), np.array(f[6][:3], F)
        go = (b - a) / np.linalg.norm(b - a)
        out = np.array([go[2], 0, -go[0]], F); out = out if out[2] < 0 else -out
        r = q - (a * 0.32 + b * 0.68)
        best = np.where(r @ out > 0.004, np.minimum(best, (r[:, 1] / 0.0050) ** 2 + ((r @ go) / 0.0060) ** 2), best)
    return best


def _creases(q):
    """0..1 where the skin folds: over the finger joints and round the base of the thumb."""
    c = np.zeros(len(q), F)
    for on, t in _digits(q):
        for j, spread in zip(KNUCKLES, (0.030, 0.022, 0.015)):
            for o in (-1, 0, 1):
                c = np.maximum(c, on * np.exp(-((t - j - o * spread) / 0.0050) ** 2) * (1 - 0.55 * abs(o)) * (0.45 if j < 0.3 else 1))
    t = along(q, _THUMB, 0.004) / 59
    on = ss(0.003, 0.0005, tube(q, THUMB, 48, (1, 0, 0), 0.008))
    for o in (-0.9, 0.0, 1.1):
        c = np.maximum(c, on * np.exp(-((t - 0.60 - o * 0.020) / 0.0060) ** 2))
    return c * (0.25 + 1.0 * noise(q, 260, 4))


def color(p, stripes, lining):
    m, q = local(p)
    cloth = stripes(np.arctan2(q[:, 0], q[:, 1]) * 0.052) * (0.88 + 0.2 * fbm(p, 40, 3, 7))[:, None]
    cloth[q[:, 2] > -0.047] = lining
    c = SKIN * (0.86 + 0.26 * fbm(q, 90, 3, 1))[:, None]
    joint = np.zeros(len(q), F)
    for on, t in _digits(q):
        for j in KNUCKLES:
            joint = np.maximum(joint, on * np.exp(-((t - j) / 0.050) ** 2))
    mix = lambda c, to, w: c * (1 - w[:, None]) + to * w[:, None]
    c = mix(c, RED, 0.38 * joint)
    c = mix(c, SKIN * 1.12, 0.45 * ss(-0.004, -0.016, q[:, 0]) * ss(0.06, 0.03, q[:, 2]))
    c = c * (1 - 0.20 * np.clip(_creases(q), 0, 1))[:, None]
    n = _nail(q)
    c = mix(c, NAIL, ss(1.05, 0.90, n))
    c = c * (1 - 0.15 * ss(0.30, 0.06, np.abs(np.sqrt(n) - 1.04)))[:, None]
    return np.where(is_sleeve(p)[:, None], cloth, c).astype(F)


def roughness(p):
    q = local(p)[1]
    return np.where(is_sleeve(p), 0.93, 0.56 + 0.12 * noise(q, 300, 3) - 0.22 * ss(1.0, 0.8, _nail(q))).astype(F)


def relief(p, n):
    on_cloth = is_sleeve(p)

    def height(s):
        q = local(s)[1]
        weave = 0.00005 * np.sin(q[:, 2] * 2400) + 0.003 * fbm(q, 40, 2, 5)
        # tendons run from the wrist to each knuckle; a few veins cross them
        back = ss(0.004, 0.014, q[:, 0]) * ss(-0.01, 0.02, q[:, 2]) * ss(0.075, 0.055, q[:, 2])
        fan = q[:, 1] / (0.35 + 9.5 * np.clip(q[:, 2], 0, 0.07))
        tendon = sum(np.exp(-((fan - y) / 0.0045) ** 2) for y in (0.031, 0.0105, -0.0100, -0.0285))
        vein = np.exp(-((fbm(q, 48, 2, 9) - 0.5) / 0.035) ** 2)
        h = back * (0.0012 * tendon + 0.0006 * vein)
        h = h - 0.0005 * _creases(q) + 0.00030 * fbm(q, 420, 2, 8)
        e = np.sqrt(_nail(q))
        h = h + 0.0006 * ss(1.0, 0.88, e) - 0.0006 * np.exp(-((e - 1.04) / 0.07) ** 2)
        return np.where(on_cloth, weave, h)
    return height


def weights(p):
    """The wrist bends inside the cuff; the cuff only follows a little."""
    W = np.zeros((len(p), len(rig.NAMES)), F)
    q = local(p)[1]
    h = ss(-0.040, 0.010, q[:, 2]) * np.where(is_sleeve(p), 0.35, 1.0)
    for on, n in ((p[:, 0] > 0, 'L'), (p[:, 0] <= 0, 'R')):
        W[:, rig.ID[f'fore{n}']] += on * (1 - h)
        W[:, rig.ID[f'hand{n}']] += on * h
    return W


BOX = ((-0.36, 1.98, -0.16), (0.36, 2.24, 0.34))
