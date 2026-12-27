"""
The plan of the gorge in numbers: where the road, the side valley and the stream run, and how high and steep the rock stands beside them.
Metres. +X north, +Y up, +Z east. The rider goes toward -Z. "Right" is the rider's right.
"""
import numpy as np

SUN = (65.0, 9.0)   # azimuth and elevation at dawn; place.js uses the same

#  x, z, floor height, free width left, right, cliff height, lean (metres back per metre up)
ROAD = np.array([
    (-62, 128, -1.2, 26, 26, 34, 1.7),
    (-26, 62, -.6, 24, 22, 38, 1.7),
    (0, 12, 0, 24, 22, 38, 2.0),
    (-2, -20, .2, 23, 21, 34, 2.0),
    (-6, -55, .6, 20, 18, 32, 1.75),
    (-13, -95, 1.1, 15, 14, 33, 1.0),
    (-16, -135, 1.7, 11, 10, 38, .42),
    (-26, -178, 2.3, 9, 9, 42, .22),
    (-42, -212, 2.8, 9, 8, 46, .16),
    (-54, -242, 3.2, 9, 8, 48, .16),
    (-53, -266, 3.5, 10, 8, 48, .16),
    (-42, -280, 3.8, 10, 7, 50, .16),
    (-30, -276, 4.0, 8, 6.5, 52, .12),
    (-23, -266, 4.2, 6.4, 6.6, 54, .08),
    (-14, -252, 4.4, 5.8, 6.3, 54, .07),
    (-5, -238, 4.6, 6.6, 6.8, 50, .10),
    (8, -219, 5.0, 14, 9, 42, .22),
    (24, -208, 5.4, 18, 12, 38, .30),
    (42, -212, 5.8, 20, 14, 36, .32),
    (53, -230, 6.2, 22, 15, 40, .26),
    (54, -256, 6.8, 14, 14, 44, .24),
    (46, -290, 8.2, 12, 12, 42, .26),
    (34, -322, 10.3, 12, 12, 38, .34),
    (22, -352, 13, 13, 13, 33, .46),
    (8, -382, 15.6, 16, 15, 25, .70),
    (0, -406, 17, 20, 20, 18, 1.1),
    (-3, -426, 17.5, 27, 27, 13, 1.5),
    # over the top: no steeper than a camel likes, as far as the caravan walks on
    (1, -441, 16.3, 34, 34, 10, 1.8),
    (9, -455, 13.2, 45, 45, 7, 2.2),
    (17, -470, 9.0, 60, 60, 6, 2.5),
    (21, -488, 3.6, 76, 76, 6, 2.6),
    (18, -540, -20, 110, 110, 6, 3),
    (0, -640, -70, 200, 200, 6, 4),
], float)

#  The side valley that lets the first sun in. Same columns.
SIDE = np.array([
    (30, -232, 5.6, 19, 19, 38, .30),
    (52, -188, 6.6, 20, 22, 34, .50),
    (76, -136, 9.5, 24, 26, 30, .95),
    (106, -72, 15, 30, 30, 28, 1.3),
    (146, 14, 25, 38, 38, 26, 1.6),
    (190, 108, 38, 48, 48, 22, 2.0),
], float)

#  The brook, from the spring down to the foothills: x, z, width. It crosses the road where the lines cross.
BROOK = np.array([
    (71, -242, 1.0), (67.5, -234, 1.6), (63.5, -219, 1.9), (54, -204.5, 2.0), (39, -199.5, 2.1), (22, -198, 2.1),
    (9, -206, 2.1), (0, -220, 2.0),
    (-1.6, -233, 1.7), (-9.2, -249.5, 1.6), (-18, -263, 1.7), (-25, -270.5, 2.1), (-32, -278.5, 2.6), (-41, -286.5, 2.2), (-53, -283, 2.2),
    (-60.5, -268, 2.2),
    (-61, -243, 2.1),
    (-50, -211.5, 2.1), (-33.5, -178, 2.1), (-25.5, -150, 2.2), (-23, -128, 2.4), (-17.5, -113, 2.9), (-8, -102, 2.9), (-1.5, -88, 2.5),
    (4, -62, 2.4),
    (9, -30, 2.5), (12.5, 0, 2.6), (10, 28, 2.7), (-6, 62, 2.8), (-38, 118, 3.0),
], float)
#  Small falls: distance along the brook, drop in metres.
FALLS = [(9, .5), (47, .35), (88, .45), (109, .35), (127, .30), (178, .40), (232, .35), (275, .25)]


def spline(points, step):
    """Centripetal curve through the points, one row every `step` metres."""
    p = np.asarray(points, float)
    xy = p[:, :2]
    t = np.concatenate([[0], np.cumsum(np.sqrt(np.linalg.norm(np.diff(xy, axis=0), axis=1)))])
    # Hermite with finite-difference slopes on the centripetal knots
    m = np.empty_like(p)
    d = np.diff(p, axis=0) / np.diff(t)[:, None]
    h = np.diff(t)
    m[1:-1] = (d[:-1] * h[1:, None] + d[1:] * h[:-1, None]) / (h[1:] + h[:-1])[:, None]
    m[0], m[-1] = d[0], d[-1]
    out = []
    for i in range(len(p) - 1):
        u = np.linspace(0, 1, 60, endpoint=False)[:, None]
        a, b, H = p[i], p[i + 1], h[i]
        out.append((2 * u**3 - 3 * u**2 + 1) * a + (u**3 - 2 * u**2 + u) * H * m[i]
                   + (-2 * u**3 + 3 * u**2) * b + (u**3 - u**2) * H * m[i + 1])
    fine = np.concatenate(out + [p[-1:]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine[:, :2], axis=0), axis=1))])
    at = np.linspace(0, s[-1], max(2, int(round(s[-1] / step)) + 1))
    return np.stack([np.interp(at, s, fine[:, k]) for k in range(fine.shape[1])], 1), at


def nearest(x, z, line, chunk=60000):
    """For many points: distance to a polyline, index as a fraction, and which side (+1 is right of the direction of travel)."""
    a, b = line[:-1, :2], line[1:, :2]
    ab = b - a
    L = (ab**2).sum(1)
    n = len(x)
    dist, at, side = np.empty(n, np.float32), np.empty(n, np.float32), np.empty(n, np.float32)
    for i in range(0, n, chunk):
        px, pz = x[i:i + chunk, None] - a[None, :, 0], z[i:i + chunk, None] - a[None, :, 1]
        t = np.clip((px * ab[:, 0] + pz * ab[:, 1]) / L, 0, 1)
        dx, dz = px - t * ab[:, 0], pz - t * ab[:, 1]
        d2 = dx * dx + dz * dz
        k = d2.argmin(1)
        r = np.arange(len(k))
        dist[i:i + chunk] = np.sqrt(d2[r, k])
        at[i:i + chunk] = k + t[r, k]
        side[i:i + chunk] = np.sign(ab[k, 0] * -dz[r, k] + ab[k, 1] * dx[r, k])
    return dist, at, -side


def pick(line, at, col):
    return np.interp(at, np.arange(len(line)), line[:, col])
