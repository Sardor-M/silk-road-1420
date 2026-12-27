"""The traveller: quilted striped robe, sash, turban and beard, seated astride. The hands are in hand.py."""
import numpy as np
import rig
from sdf import F, along, curve, tube, ellipsoid, smin, fbm, noise, smoothstep as ss

R = rig.REST
C = {k: np.array(v, F) / 255 for k, v in dict(
    robe=(50, 60, 74), stripe=(150, 108, 54), wine=(104, 40, 36), pale=(186, 170, 138), lining=(150, 44, 34), sash=(168, 74, 34), skin=(168, 112, 78), dark=(96, 56, 38),
    beard=(62, 48, 40), turban=(212, 200, 174), cap=(120, 32, 34), boot=(70, 44, 30), trouser=(120, 104, 82)).items()}

ARM = [(*R['armL'] + (-0.03, 0.01, 0), 0.080, 0.078, 0.080), (*R['armL'] + (0.012, -0.05, 0.005), 0.080, 0.078, 0.080),
       (*R['foreL'] + (0, 0.035, -0.015), 0.070, 0.070, 0.068)]
THIGH = [(0.085, 1.85, -0.12, 0.125, 0.115, 0.125), (0.215, 1.80, 0.02, 0.118, 0.108, 0.120), (0.335, 1.655, 0.125, 0.104, 0.104, 0.112), (0.395, 1.48, 0.120, 0.090, 0.104, 0.118), (0.425, 1.30, 0.085, 0.082, 0.112, 0.130)]
SHIN = [(0.355, 1.62, 0.13, 0.055, 0.058, 0.058), (0.412, 1.36, 0.075, 0.046, 0.050, 0.054), (0.440, 1.16, 0.035, 0.040, 0.042, 0.046), (0.446, 1.09, 0.035, 0.042, 0.045, 0.048)]


def fold(p):
    return np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)


def torso(p):
    d = tube(p, [(0, 1.78, -0.12, 0.205, 0.175, 0.17), (0, 1.90, -0.135, 0.185, 0.150, 0.150), (0, 1.99, -0.14, 0.166, 0.126, 0.126), (0, 2.14, -0.14, 0.196, 0.142, 0.138),
                 (0, 2.28, -0.137, 0.200, 0.122, 0.128), (0, 2.355, -0.13, 0.135, 0.084, 0.095), (0, 2.42, -0.115, 0.062, 0.058, 0.066)])
    sash = tube(p, [(0, 1.955, -0.14, 0.182, 0.146, 0.144), (0, 2.01, -0.14, 0.182, 0.146, 0.144)])
    return smin(d, sash, 0.012)


def skull(p):
    m = fold(p)
    d = ellipsoid(p, (0, 2.560, -0.095), (0.076, 0.100, 0.096))
    d = smin(d, ellipsoid(p, (0, 2.515, -0.048), (0.058, 0.075, 0.062)), 0.03)
    d = smin(d, ellipsoid(p, (0, 2.532, 0.022), (0.013, 0.022, 0.020)), 0.018)            # nose
    d = smin(d, ellipsoid(m, (0.030, 2.560, -0.012), (0.026, 0.008, 0.012)), 0.016)       # brows
    d = smin(d, ellipsoid(m, (0.040, 2.520, -0.022), (0.020, 0.016, 0.018)), 0.02)        # cheeks
    d = smin(d, tube(p, [(0, 2.36, -0.115, 0.055, 0.055, 0.055), (0, 2.47, -0.10, 0.050, 0.050, 0.050)]), 0.03)
    beard = ellipsoid(p, (0, 2.448, -0.014), (0.040, 0.062, 0.034))
    beard = smin(beard, ellipsoid(m, (0.046, 2.485, -0.040), (0.022, 0.045, 0.035)), 0.03)
    return smin(d, smin(beard, ellipsoid(m, (0.018, 2.503, 0.012), (0.020, 0.008, 0.012)), 0.012), 0.012)


def turban(p):
    q = p - np.array([0, 2.625, -0.098], F)
    d = ellipsoid(q, (0, 0, 0), (0.112, 0.062, 0.122))
    d = smin(d, ellipsoid(q, (0, 0.040, 0), (0.072, 0.052, 0.078)), 0.03)
    a = np.arctan2(q[:, 0], q[:, 2])
    wind = 0.004 * np.sin((q[:, 1] * 105 + 1.3 * np.sin(a + 0.6) + q[:, 0] * 14))
    tail = tube(p, [(0.040, 2.625, -0.185, 0.030, 0.016, 0.016), (0.046, 2.53, -0.212, 0.036, 0.011, 0.011), (0.050, 2.40, -0.238, 0.042, 0.011, 0.011), (0.052, 2.25, -0.283, 0.046, 0.010, 0.010)])
    return smin(d + wind, tail, 0.012)


def figure(p):
    m = fold(p)
    d = torso(p)
    d = smin(d, tube(m, ARM), 0.040)
    d = smin(d, tube(m, THIGH), 0.055)
    d = smin(d, tube(p, [(0, 1.86, -0.20, 0.17, 0.10, 0.10), (0, 1.80, -0.24, 0.20, 0.075, 0.075), (0, 1.76, -0.255, 0.20, 0.05, 0.05)]), 0.05)     # robe spread behind
    d = smin(d, tube(m, SHIN), 0.010)
    d = smin(d, ellipsoid(m, (0.448, 1.075, 0.085), (0.043, 0.036, 0.105)), 0.03)                                                                  # boot
    d = smin(d, ellipsoid(m, (0.448, 1.100, 0.175), (0.020, 0.022, 0.035)), 0.03)
    d = smin(d, skull(p), 0.012)
    return smin(d, turban(p), 0.004)


def weights(p):
    W = np.zeros((len(p), len(rig.NAMES)), F)
    x, y, z = p.T
    ax = np.abs(x)
    a, b, c = ss(1.88, 2.02, y), ss(2.04, 2.22, y), ss(2.38, 2.48, y)
    tail = (z < -0.185) & (y < 2.55)
    c = np.where(tail, c * 0.4, c)
    W[:, rig.ID['hips']], W[:, rig.ID['waist']], W[:, rig.ID['ribs']], W[:, rig.ID['skull']] = 1 - a, a * (1 - b), b * (1 - c), c
    m = fold(p)
    line = R['armL'] + np.linspace(0, 1, 9)[:, None] * (R['foreL'] - R['armL'])
    near = np.sqrt(((m[:, None] - line[None]) ** 2).sum(-1)).min(1)
    arm = ss(0.115, 0.070, near) * ss(0.115, 0.195, ax) * (y > 1.95)
    low = ss(2.135, 2.075, y) * 0.5
    for s, n in ((1, 'L'), (-1, 'R')):
        w = arm * (x * s > 0)
        W *= (1 - w)[:, None]
        W[:, rig.ID[f'arm{n}']] += w * (1 - low)
        W[:, rig.ID[f'fore{n}']] += w * low
    leg = ss(1.86, 1.70, y) * ss(0.12, 0.26, ax)
    W *= (1 - leg)[:, None]
    W[:, rig.ID['saddle']] += leg
    return W


def stripes(u, period=0.075):
    """Bekasab robe cloth: narrow stripes of a few colours running down the garment."""
    k = (u / period) % 1
    c = np.tile(C['robe'], (len(u), 1))
    for lo, hi, col in ((0.10, 0.17, 'pale'), (0.24, 0.42, 'wine'), (0.49, 0.53, 'stripe'), (0.60, 0.78, 'stripe'), (0.84, 0.88, 'pale')):
        c[(k >= lo) & (k < hi)] = C[col]
    return c


def color(p):
    x, y, z = p.T
    m = fold(p)
    ax = m[:, 0]
    a = np.arctan2(x, z + 0.14)
    c = stripes(a * 0.155)
    thigh = (y < 1.93) & (ax > 0.09)
    leg = curve(THIGH, 30)[:, :3]
    rel = m - leg[np.clip(along(m, leg).round().astype(int), 0, 29)]
    thigh &= along(m, leg) > 5
    c[thigh] = stripes(np.arctan2(rel[:, 0], rel[:, 2]) * 0.110)[thigh]
    line = R['armL'] + np.linspace(0, 1, 9)[:, None] * (R['foreL'] - R['armL'])
    on_arm = (np.sqrt(((m[:, None] - line[None]) ** 2).sum(-1)).min(1) < 0.09) & (ax > 0.165) & (y > 1.97)
    c[on_arm] = stripes(np.arctan2(z + 0.1, ax - 0.21) * 0.062)[on_arm]
    sash = (np.abs(y - 1.983) < 0.040) & (ax < 0.19) & (z < 0.05)
    c[sash] = (C['sash'] * (0.75 + 0.5 * noise(np.stack([a * 5, y * 130, z * 0], 1), 1, 3))[:, None])[sash]
    front = (np.abs(x - 0.012 * np.sin(y * 9)) < 0.007) & (z > -0.1) & (y < 2.40) & (y > 1.80)
    c[front] = C['lining']
    hem = (y < 1.262)
    c[hem] = C['lining']
    shin = (tube(m, THIGH) > 0.012) & (y < 1.42)
    c[shin] = np.where(y[shin, None] > 1.24, C['trouser'], C['boot'])
    v = (z > -0.075) & (y > 2.285) & (y < 2.42) & (ax < (y - 2.27) * 0.55)
    c[v] = C['pale']
    head = y > 2.40
    face = C['skin'] * (0.85 + 0.3 * fbm(p, 60, 2, 1))[:, None]
    face = face * (1 - 0.35 * ss(0.016, 0.006, np.linalg.norm((m - np.array([0.031, 2.545, -0.008], F)) * np.array([.8, 1.6, .6], F), axis=1)))[:, None]
    c[head] = face[head]
    jaw = 2.488 + 0.040 * ss(0.040, 0.068, ax) + 0.004 * noise(p, 220, 4)
    lips = ((ax / 0.017) ** 2 + ((y - 2.4925) / 0.0045) ** 2) < 1
    cheek = (ax < 0.030) & (y > 2.4985) & (y < 2.5005)
    hair = head & (y < jaw + 0.012 * (ax < 0.027)) & (z > -0.062 - 0.3 * (2.50 - y)) & (z > -0.095) & ~lips & ~cheek
    c[hair] = (C['beard'] * (0.6 + 1.0 * noise(p * np.array([400, 60, 400], F), 1, 5))[:, None])[hair]
    eye = np.linalg.norm((m - np.array([0.031, 2.543, -0.004], F)) * np.array([1, 2.1, 0.5], F), axis=1)
    c[head & (eye < 0.011)] = np.array([0.06, 0.04, 0.03], F)
    brow = head & (np.abs(y - 2.562 + 0.12 * np.maximum(ax - 0.035, 0)) < 0.0032) & (ax > 0.014) & (ax < 0.052) & (z > -0.04)
    c[brow] = C['beard']
    tb = (turban(p) < skull(p) - 0.0005) & (turban(p) < 0.006)
    wrap = C['turban'] * (0.80 + 0.25 * noise(p, 160, 6))[:, None]
    wrap[(np.abs((y * 60 + a * 2) % 6 - 1) < 0.12)] = C['wine']
    c[tb] = wrap[tb]
    c[tb & (y > 2.690)] = C['cap']
    # faded and dusty toward the bottom
    c = c * (0.86 + 0.22 * fbm(p, 14, 3, 7))[:, None]
    dust = 0.35 * ss(1.5, 1.05, y)[:, None]
    return (c * (1 - dust) + np.array([0.55, 0.44, 0.32], F) * dust).astype(F)


def roughness(p):
    return np.where((p[:, 1] < 1.25), 0.6, 0.93).astype(F)


def quilting(p, n):
    """Lines of running stitch down the robe, plus cloth folds."""
    def height(q):
        a = np.arctan2(q[:, 0], q[:, 2] + 0.14)
        stitch = np.abs(np.sin(a * 0.155 / 0.0375 * np.pi)) ** 0.4
        soft = fbm(q * np.array([1, 0.35, 1], F), 22, 3, 6)
        robe = (q[:, 1] < 2.36) & (q[:, 1] > 1.33)
        return robe * (0.0022 * stitch + 0.010 * soft) + (~robe) * 0.0010 * fbm(q, 190, 2, 3)
    return height


FIGURE_BOX = ((-0.60, 1.02, -0.42), (0.60, 2.76, 0.32))
