"""The Bactrian camel as one distance field. All proportions live here."""
import numpy as np
from sdf import F, tube, ellipsoid, smin, smax, tilt, curve, smoothstep

# z, top, bottom, half width, height of the widest point (0 bottom .. 1 top)
TORSO = np.array([
    (-1.12, 1.40, 1.30, 0.03), (-1.05, 1.49, 1.24, 0.12), (-0.94, 1.58, 1.18, 0.20), (-0.74, 1.67, 1.10, 0.27), (-0.50, 1.69, 1.045, 0.315),
    (-0.22, 1.64, 0.975, 0.345), (0.05, 1.62, 0.905, 0.36), (0.28, 1.62, 0.86, 0.345), (0.48, 1.57, 0.85, 0.295),
    (0.66, 1.46, 0.90, 0.205), (0.82, 1.34, 0.97, 0.125), (1.00, 1.18, 1.05, 0.03)], F)

FRONT_LEG = [
    (0.150, 1.46, 0.38, 0.080, 0.15, 0.16), (0.200, 1.24, 0.50, 0.092, 0.145, 0.16), (0.208, 1.05, 0.43, 0.084, 0.112, 0.118),
    (0.195, 0.86, 0.415, 0.070, 0.081, 0.086), (0.180, 0.69, 0.420, 0.053, 0.055, 0.058), (0.174, 0.565, 0.432, 0.066, 0.070, 0.057),
    (0.171, 0.46, 0.426, 0.045, 0.046, 0.050), (0.169, 0.32, 0.422, 0.036, 0.039, 0.044), (0.168, 0.18, 0.424, 0.048, 0.050, 0.055),
    (0.168, 0.09, 0.452, 0.055, 0.053, 0.064)]
HIND_LEG = [
    (0.110, 1.46, -0.80, 0.110, 0.20, 0.20), (0.165, 1.24, -0.81, 0.120, 0.21, 0.205), (0.192, 1.04, -0.735, 0.092, 0.145, 0.165),
    (0.188, 0.86, -0.755, 0.066, 0.084, 0.099), (0.178, 0.70, -0.850, 0.045, 0.050, 0.066), (0.173, 0.595, -0.905, 0.055, 0.057, 0.064),
    (0.170, 0.49, -0.893, 0.042, 0.042, 0.051), (0.168, 0.33, -0.876, 0.035, 0.036, 0.043), (0.167, 0.18, -0.865, 0.047, 0.048, 0.053),
    (0.167, 0.09, -0.835, 0.052, 0.051, 0.062)]
NECK = [
    (0, 1.30, 0.40, 0.21, 0.27, 0.33), (0, 1.19, 0.68, 0.165, 0.215, 0.245), (0, 1.095, 0.92, 0.126, 0.165, 0.190), (0, 1.13, 1.13, 0.108, 0.140, 0.162),
    (0, 1.31, 1.295, 0.098, 0.122, 0.142), (0, 1.54, 1.385, 0.090, 0.108, 0.128), (0, 1.76, 1.425, 0.082, 0.098, 0.116), (0, 1.94, 1.45, 0.074, 0.086, 0.100)]
TAIL = [(0, 1.44, -1.00, 0.040, 0.045, 0.045), (0, 1.38, -1.105, 0.030, 0.028, 0.028), (0, 1.22, -1.150, 0.019, 0.018, 0.018),
        (0, 1.02, -1.155, 0.014, 0.013, 0.013), (0, 0.86, -1.15, 0.011, 0.010, 0.010)]
# rising stations: x, y, z, half width, half length behind, in front
HUMP_F = [(0, 1.34, 0.30, 0.27, 0.38, 0.40), (0, 1.58, 0.32, 0.230, 0.305, 0.330), (0, 1.78, 0.345, 0.178, 0.232, 0.250), (0, 1.94, 0.365, 0.134, 0.172, 0.178), (0, 2.05, 0.385, 0.100, 0.122, 0.122)]
HUMP_R = [(0, 1.34, -0.60, 0.27, 0.42, 0.38), (0, 1.58, -0.575, 0.230, 0.350, 0.290), (0, 1.78, -0.545, 0.178, 0.265, 0.222), (0, 1.94, -0.52, 0.134, 0.184, 0.165), (0, 2.05, -0.50, 0.100, 0.126, 0.120)]

HEAD_AT = np.array([0, 2.005, 1.455], F)   # poll
HEAD_TILT = -13.0                          # nose slightly below level: the haughty look

_T = curve(TORSO, 160)


def torso(p):
    z = p[:, 2]
    i = np.clip(np.searchsorted(_T[:, 0], z), 1, len(_T) - 1)
    a, b = _T[i - 1], _T[i]
    u = np.clip((z - a[:, 0]) / (b[:, 0] - a[:, 0]), 0, 1)[:, None]
    s = a * (1 - u) + b * u
    mid = s[:, 2] + (s[:, 1] - s[:, 2]) * 0.52
    ry = np.maximum(np.where(p[:, 1] > mid, s[:, 1] - mid, mid - s[:, 2]), 0.01)
    rx = np.maximum(s[:, 3], 0.01)
    over = np.maximum(np.maximum(_T[0, 0] - z, z - _T[-1, 0]), 0)
    y = p[:, 1] - mid
    k0 = np.sqrt((p[:, 0] / rx) ** 2 + (y / ry) ** 2)
    k1 = np.sqrt((p[:, 0] / rx ** 2) ** 2 + (y / ry ** 2) ** 2)
    d = np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -np.minimum(rx, ry))
    return np.sqrt(np.maximum(d, 0) ** 2 + over ** 2) + np.minimum(d, 0)


def to_head(p):
    """Head space: x lateral, y up from the poll, z along the face."""
    return ((p - HEAD_AT) @ tilt(HEAD_TILT).T).astype(F)


def from_head(q):
    return (np.asarray(q, F) @ tilt(HEAD_TILT) + HEAD_AT).astype(F)


EYE = np.array([0.0665, 0.004, 0.168], F)      # in head space
EYE_R = 0.0255


def head(p, ears=True):
    q = to_head(p)
    ax = np.abs(q[:, 0])
    m = np.stack([ax, q[:, 1], q[:, 2]], 1)
    # skull and face, back to front
    d = ellipsoid(q, (0, -0.008, 0.050), (0.078, 0.080, 0.115))
    d = smin(d, tube(q, [(0, -0.020, 0.08, 0.068, 0.062, 0.09), (0, -0.026, 0.19, 0.060, 0.056, 0.088), (0, -0.040, 0.30, 0.051, 0.047, 0.072),
                         (0, -0.050, 0.40, 0.047, 0.043, 0.054), (0, -0.058, 0.48, 0.040, 0.036, 0.036)]), 0.04)
    d = smin(d, ellipsoid(m, (0.040, -0.070, 0.090), (0.036, 0.074, 0.100), tilt(-10)), 0.045)         # cheek muscle
    d = smin(d, tube(q, [(0, -0.118, 0.05, 0.046, 0.04, 0.032), (0, -0.126, 0.17, 0.043, 0.04, 0.028), (0, -0.122, 0.30, 0.036, 0.03, 0.023),
                         (0, -0.118, 0.42, 0.032, 0.022, 0.021)]), 0.045)                              # jaw
    # eyes: a mound, a brow shelf above it, and an almond opening
    d = smin(d, ellipsoid(m, EYE + (-0.018, 0.003, -0.002), (0.041, 0.037, 0.050), tilt(-6)), 0.030)
    d = smin(d, ellipsoid(m, (0.054, 0.034, 0.158), (0.024, 0.013, 0.046), tilt(-8)), 0.026)
    d = smin(d, ellipsoid(m, (0.050, -0.046, 0.180), (0.024, 0.020, 0.075), tilt(-14)), 0.045)         # cheekbone
    d = smax(d, -ellipsoid(m, EYE + (0.016, -0.003, 0.003), (0.024, 0.0165, 0.0265), tilt(-8)), 0.007)
    # nose: soft bridge ending in long slanted slit nostrils with a fleshy rim
    d = smin(d, ellipsoid(m, (0.024, -0.027, 0.448), (0.024, 0.026, 0.060), tilt(-20)), 0.030)
    slit = np.array([[0.90, 0.0, 0.43], [0.20, 0.88, -0.42], [-0.38, 0.47, 0.80]], F)
    d = smin(d, ellipsoid(m, (0.046, -0.030, 0.462), (0.008, 0.015, 0.030), slit), 0.012)
    d = smax(d, -ellipsoid(m, (0.052, -0.031, 0.465), (0.016, 0.0045, 0.024), slit), 0.006)
    # split upper lip hanging over the lower one
    d = smin(d, ellipsoid(m, (0.023, -0.088, 0.474), (0.027, 0.043, 0.043), tilt(-14)), 0.022)
    d = smin(d, ellipsoid(m, (0.037, -0.090, 0.395), (0.020, 0.032, 0.080)), 0.030)
    d = smax(d, -ellipsoid(q, (0, -0.090, 0.532), (0.0035, 0.055, 0.032)), 0.008)
    d = smin(d, ellipsoid(q, (0, -0.139, 0.440), (0.031, 0.020, 0.050), tilt(4)), 0.020)               # lower lip
    d = smax(d, -ellipsoid(m, (0.050, -0.123, 0.400), (0.026, 0.0035, 0.085), tilt(2)), 0.006)          # mouth line
    return smin(d, ear(m), 0.012) if ears else d


# ears: short and round, set far back, standing clear of the skull and turned a little out
EAR_AT = np.array([0.085, 0.086, 0.000], F)
_long, _open = np.array([0.42, 0.90, -0.10]), np.array([0.42, -0.10, 0.90])
_long /= np.linalg.norm(_long)
_wide = np.cross(_long, _open); _wide /= np.linalg.norm(_wide)
EAR = np.stack([_wide, _long, np.cross(_wide, _long)]).astype(F)


def ear(m):
    cup = (m - EAR_AT) @ EAR.T
    e = ellipsoid(cup, (0, 0, 0), (0.030, 0.043, 0.016))
    e = smax(e, -ellipsoid(cup, (0, 0.005, 0.013), (0.022, 0.033, 0.013)), 0.005)
    return smin(e, ellipsoid(m, (0.064, 0.050, 0.004), (0.018, 0.024, 0.020)), 0.010)


def foot(m, x, z):
    """Broad soft pad with two toes and small nails."""
    d = ellipsoid(m, (x, 0.040, z + 0.055), (0.083, 0.050, 0.115))
    d = smin(d, ellipsoid(m, (x + 0.040, 0.034, z + 0.110), (0.045, 0.040, 0.080)), 0.02)
    d = smin(d, ellipsoid(m, (x - 0.040, 0.034, z + 0.110), (0.045, 0.040, 0.080)), 0.02)
    d = smax(d, -ellipsoid(m, (x, 0.070, z + 0.185), (0.007, 0.060, 0.060)), 0.02)
    return smax(d, 0.004 - m[:, 1], 0.012)     # flat sole


def body(p, ears=True):
    """The whole skin, without wool."""
    m = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    d = torso(p)
    d = smin(d, tube(p, HUMP_F), 0.12)
    d = smin(d, tube(p, HUMP_R), 0.12)
    d = smin(d, tube(p, NECK), 0.20)
    d = smin(d, tube(m, FRONT_LEG), 0.055)
    d = smin(d, tube(m, HIND_LEG), 0.060)
    d = smin(d, ellipsoid(p, (0, 0.885, 0.43), (0.085, 0.045, 0.115)), 0.05)                            # chest pad
    d = smin(d, foot(m, FRONT_LEG[-1][0], 0.425), 0.035)
    d = smin(d, foot(m, HIND_LEG[-1][0], -0.865), 0.035)
    d = smin(d, tube(p, TAIL), 0.03)
    near = p[:, 2] > 1.2
    if near.any():
        d[near] = smin(d[near], head(p[near], ears), 0.035)
    return d.astype(F)


BOUNDS = ((-0.42, -0.02, -1.20), (0.42, 2.25, 2.05))
