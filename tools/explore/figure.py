"""The visitor's own body, standing: what the eyes see when they look down, and a head that only throws a shadow.

It wears the robe of the camel's rider (tools/camel/rider.py), let down to its full length.
"""
import numpy as np
import rider
import rig
from sdf import F, fbm, noise, smax, smin, tube, smoothstep as ss

TO_SEATED = np.array([0, 0.885, -0.14], F)         # the same point of the seated rider
C = rider.C
BRAID = np.array([0.70, 0.49, 0.22], F)
HEM, SASH = 0.31, 1.10
SKIRT = [
    (0, 1.16, -0.005, 0.178, 0.138, 0.132), (0, 1.02, -0.005, 0.192, 0.158, 0.156), (0, 0.80, -0.014, 0.212, 0.180, 0.180),
    (0, 0.55, -0.034, 0.236, 0.200, 0.200), (0, 0.30, -0.052, 0.258, 0.215, 0.220), (0, 0.10, -0.060, 0.264, 0.220, 0.226),
]
LEG = [
    (0.100, 0.62, 0.005, 0.070, 0.072, 0.072), (0.102, 0.45, 0.005, 0.062, 0.064, 0.066),
    (0.105, 0.28, -0.005, 0.052, 0.056, 0.058), (0.106, 0.16, -0.012, 0.048, 0.052, 0.054),
    (0.107, 0.075, -0.012, 0.045, 0.050, 0.052),
]
SHAFT = [
    (0.105, 0.265, -0.004, 0.058, 0.060, 0.062), (0.106, 0.16, -0.012, 0.051, 0.054, 0.056),
    (0.107, 0.075, -0.012, 0.047, 0.050, 0.052),
]
FOOT = [
    (0, 0.052, -0.070, 0.034, 0.038, 0.050), (0, 0.054, -0.010, 0.037, 0.050, 0.052), (0.002, 0.045, 0.060, 0.045, 0.036, 0.043),
    (0.002, 0.040, 0.120, 0.046, 0.028, 0.036), (0, 0.038, 0.165, 0.036, 0.022, 0.028), (-0.002, 0.044, 0.190, 0.017, 0.013, 0.014),
]
BOX = ((-0.34, 0.0, -0.32), (0.34, 1.50, 0.32))
HEAD_BOX = ((-0.20, 1.30, -0.32), (0.20, 1.86, 0.26))


def _fold(p):
    return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)


def _around(p):
    return np.arctan2(p[:, 0], p[:, 2])


def _overlap(p):
    """Distance from the slanting edge where the left side of the robe crosses the right."""
    return p[:, 0] - 0.040 + (p[:, 1] - 1.12) * 0.16


def skirt(p):
    a, low = _around(p), ss(1.05, 0.45, p[:, 1])
    pleats = 0.014 * low * np.sin(a * 9 + 1.7 * np.sin(a * 2 + 0.6) + 2.0 * (fbm(p, 3.0, 2, 4) - 0.5))
    dents = 0.016 * (0.4 + low) * (fbm(p * np.array([1, 0.35, 1], F), 9, 2, 8) - 0.5)
    outer = tube(p, SKIRT, 40, (1, 0, 0), 0.05) + pleats + dents
    d = smax(outer, -(outer + 0.011), 0.003)
    opening = 0.004 + 0.160 * ss(0.95, 0.30, p[:, 1]) - np.abs(p[:, 0] - 0.030 - 0.02 * np.sin(p[:, 1] * 5))
    d = np.where(p[:, 2] > 0, smax(d, opening, 0.006), d)
    return smax(smax(d, HEM + 0.010 * np.sin(a * 3 + 1) - p[:, 1], 0.006), p[:, 1] - 1.13, 0.01)


def torso(p):
    lap = 0.0045 * ss(0.006, -0.006, _overlap(p)) * (p[:, 2] > 0) * ss(1.13, 1.16, p[:, 1])
    return smax(rider.torso(p + TO_SEATED) - lap, p[:, 1] - 1.485, 0.02)


def legs(p):
    m = _fold(p)
    trousers = tube(m, LEG, 30, (1, 0, 0), 0.03) + 0.010 * (fbm(p * np.array([1, 2, 1], F), 22, 2, 3) - 0.5)
    trousers = smax(trousers, 0.225 - p[:, 1], 0.006)
    shaft = smax(tube(m, SHAFT, 20, (1, 0, 0), 0.03), p[:, 1] - 0.262, 0.004)
    c, s = np.cos(0.13), np.sin(0.13)
    x, y, z = m[:, 0] - 0.107, m[:, 1], m[:, 2]
    q = np.stack([x * c - z * s, y, x * s + z * c], 1)
    foot = smax(tube(q, FOOT, 34, (1, 0, 0), 0.02), 0.004 - y, 0.004)
    toe_creases = 0.0024 * np.sin(q[:, 2] * 260 + q[:, 0] * 40) * ss(0.03, 0.06, q[:, 2]) * ss(0.12, 0.09, q[:, 2])
    ankle_creases = 0.004 * np.sin(y * 170 + 5 * noise(p, 20, 2)) * ss(0.08, 0.11, y) * ss(0.21, 0.17, y)
    return np.minimum(trousers, smin(foot, shaft, 0.022) + toe_creases + ankle_creases)


def dressed(p):
    return np.minimum(smin(torso(p), skirt(p), 0.010), legs(p))


def head(p):
    q = p + TO_SEATED
    return smin(rider.skull(q), rider.turban(q), 0.004)


def _is_leg(p):
    return legs(p) < np.minimum(skirt(p), torso(p)) + 0.001


def color(p):
    """The mean of a few neighbours, so that stripes end softly in the picture."""
    corners = np.array([(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)], F) * 0.0004
    return sum(_paint(p + corner) for corner in corners) / len(corners)


def _paint(p):
    y, a = p[:, 1], _around(p)
    skirt_side = tube(p, SKIRT, 40, (1, 0, 0), 0.05)
    c = rider.stripes(a * 0.155 + 0.02 * np.sin(y * 3))
    c *= (0.93 + 0.14 * noise(p * np.array([1, 4, 1], F), 420, 2))[:, None]
    front = p[:, 2] > 0.02
    c[front & (np.abs(_overlap(p)) < 0.0045) & (y > 1.14)] = C['lining']
    c[front & (y > 1.40) & (np.abs(p[:, 0]) < (y - 1.385) * 0.60)] = C['pale']
    inside = (y < 1.0) & (skirt_side < -0.014)
    c[inside] = C['lining'] * (0.75 + 0.35 * noise(p[inside], 50, 3))[:, None]
    hem = (y < HEM + 0.022) & (skirt_side > -0.02)
    c[hem] = np.where((np.sin(a[hem] * 60) > 0)[:, None], C['lining'], BRAID)
    sash = (np.abs(y - SASH) < 0.052) & (skirt_side > -0.05)
    winding = noise(np.stack([a * 5, y * 130 + 5 * np.sin(a * 2), y * 0], 1), 1, 3)
    c[sash] = (C['sash'] * (0.66 + 0.50 * winding)[:, None])[sash]

    leg = _is_leg(p)
    trousers, boot = leg & (y > 0.25), leg & (y <= 0.262)
    c[trousers] = C['pale'] * (0.85 + 0.3 * noise(p[trousers], 120, 3))[:, None]
    leather = C['boot'] * (0.85 + 0.5 * fbm(p, 45, 3, 2))[:, None]
    leather[y < 0.013] = np.array([0.16, 0.12, 0.09], F)
    leather[np.abs(y - 0.250) < 0.010] = np.array([0.62, 0.40, 0.18], F)
    leather[(np.abs(np.abs(p[:, 0]) - 0.110) < 0.0016) & front] = np.array([0.50, 0.34, 0.18], F)
    c[boot] = leather[boot]
    c = c * (0.86 + 0.24 * fbm(p, 12, 3, 7))[:, None]
    dust = (0.55 * ss(0.62, 0.0, y) * (0.5 + 0.7 * fbm(p, 24, 3, 11)))[:, None]
    return (c * (1 - dust) + np.array([0.56, 0.45, 0.33], F) * dust).astype(F)


def roughness(p):
    return np.where((p[:, 1] < 0.262) & _is_leg(p), 0.58 + 0.25 * noise(p, 60, 2), 0.88).astype(F)


def relief(points, normals):
    def height(q):
        y, a = q[:, 1], _around(q)
        stitched = 0.0014 * np.abs(np.sin(a * 0.155 / 0.0190 * np.pi)) ** 0.35 + 0.005 * fbm(q * np.array([1, 0.5, 1], F), 26, 2, 6)
        winding = 0.006 * noise(np.stack([a * 4, y * 90 + 4 * np.sin(a * 2), y * 0], 1), 1, 3)
        leather = 0.0012 * fbm(q, 130, 3, 3)
        return np.where((np.abs(y - SASH) > 0.055) & (y > HEM), stitched, np.where(y > 1.0, winding, leather))
    return height


def weights(p):
    W = np.zeros((len(p), len(rig.NAMES)), F)
    x, y, _ = p.T
    ID, leg = rig.ID, _is_leg(p)
    up, neck = ss(1.02, 1.20, y), ss(1.47, 1.56, y)
    low = np.where(leg, 1.0, 0.70 * ss(1.0, 0.72, y))
    W[:, ID['pelvis']], W[:, ID['spine']], W[:, ID['head']] = (1 - up) * (1 - low), up * (1 - neck), up * neck
    for side, s in rig.SIDES:
        # cloth between the legs belongs to both
        share = low * np.where(leg, x * s > 0, ss(-0.09, 0.09, x * s))
        knee = np.where(leg, ss(0.56, 0.44, y), 0.55 * ss(0.66, 0.36, y))
        ankle = np.where(leg, ss(0.135, 0.075, y), 0)
        W[:, ID[f'thigh{side}']] += share * (1 - knee)
        W[:, ID[f'shin{side}']] += share * knee * (1 - ankle)
        W[:, ID[f'foot{side}']] += share * knee * ankle
    return W + 1e-9
