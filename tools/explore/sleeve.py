"""The left sleeve of the quilted robe, in hand space (see hand.py). It runs past the elbow so that its end is never seen."""
import numpy as np
import rig
from sdf import F, fbm, noise, smax, tube, smoothstep as ss

ROWS = [
    (0.004, -0.030, -0.60, 0.082, 0.080, 0.080), (0.003, -0.022, -0.42, 0.076, 0.074, 0.074),
    (0.002, -0.010, -0.26, 0.064, 0.061, 0.061), (0, -0.002, -0.12, 0.0525, 0.0480, 0.0480),
    (0, 0, -0.045, 0.0480, 0.0420, 0.0420), (0, 0, 0.02, 0.0490, 0.0425, 0.0425),
]
CUFF, GIRTH, THICK = -0.022, 0.056, 0.0042
BRAID = np.array([0.70, 0.49, 0.22], F)
BOX = ((-0.10, -0.13, -0.58), (0.10, 0.10, 0.0))


def _around(q):
    return np.arctan2(q[:, 0], q[:, 1])


def _outside(q):
    """Distance to the outer cloth: rings where it is pushed together over the wrist, slow dents above."""
    a = _around(q)
    z = q[:, 2] + 0.010 * np.sin(a + 0.8) + 0.006 * np.sin(2 * a + 2.1) + 0.016 * (fbm(q, 16, 2, 3) - 0.5)
    rings = np.sin(z * 2 * np.pi / 0.037 + 1.2 * np.sin(z * 31)) * ss(-0.30, -0.10, q[:, 2]) * ss(-0.030, -0.055, q[:, 2])
    dents = fbm(q * np.array([1, 1, 0.55], F), 17, 3, 6) - 0.5
    return tube(q, ROWS, 48, (0, 1, 0), 0.03) + 0.0036 * rings + 0.012 * dents


def field(q):
    cloth = np.abs(_outside(q) + THICK) - THICK
    return smax(cloth, q[:, 2] - CUFF - 0.0025 * np.sin(_around(q) * 2 + 1), 0.006)


def color(stripes, lining):
    def paint(q):
        u = _around(q) * GIRTH
        cross_threads = 0.90 + 0.20 * noise(q * np.array([1, 1, 3], F), 260, 2)
        c = stripes(u) * ((0.84 + 0.30 * fbm(q, 40, 3, 7)) * cross_threads)[:, None]
        hem, inner = q[:, 2] > CUFF - 0.0085, _outside(q) < -0.0050
        twist = np.where(np.sin(u / GIRTH * 26 + q[:, 2] * 900) > 0, 1.0, 0.55)[:, None]
        c[hem] = (BRAID * twist)[hem]
        c[inner] = lining * (0.8 + 0.3 * noise(q[inner], 90, 3))[:, None]
        return c.astype(F)
    return paint


def roughness(q):
    return (0.86 - 0.10 * noise(q, 60, 5)).astype(F)


def relief(points, normals):
    def height(q):
        u = _around(q) * GIRTH
        stitches = np.abs(np.sin(u / 0.0140 * np.pi)) ** 0.35 * (q[:, 2] < CUFF - 0.012)
        weave = 0.00022 * noise(q * np.array([1, 1, 2.5], F), 190, 4)
        return 0.0011 * stitches + weave + 0.0012 * fbm(q, 70, 2, 5)
    return height


def weights(q, side):
    W = np.zeros((len(q), len(rig.NAMES)), F)
    follow = 0.45 * ss(-0.075, -0.015, q[:, 2])
    W[:, rig.ID[f'hand{side}']], W[:, rig.ID[f'fore{side}']] = follow, 1 - follow
    return W
