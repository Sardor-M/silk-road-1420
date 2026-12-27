"""Where the wool grows, which way it lies, and what colour everything is."""
import numpy as np
from sdf import F, along, curve, smoothstep as ss, noise, fbm
from anatomy import EAR, EAR_AT, EYE, NECK, to_head

_N = curve(NECK, 60)


def srgb(*c):
    return np.array(c, F) / 255


SAND, DARK, PALE = srgb(192, 136, 80), srgb(98, 57, 31), srgb(214, 172, 122)
MUZZLE, SKIN, PAD = srgb(198, 160, 120), srgb(92, 66, 52), srgb(98, 80, 68)


def regions(p):
    """Soft 0..1 masks for each part of the animal."""
    x, y, z = p.T
    ax = np.abs(x)
    t = along(p, _N[:, :3], 0.05)
    i = np.clip(t.round().astype(int), 0, 59)
    rel = p - _N[i, :3]
    tan = np.gradient(_N[:, :3], axis=0)[i]
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    up = np.cross(tan, np.array([1, 0, 0], F))
    h = (rel * up).sum(1) / np.where((rel * up).sum(1) > 0, _N[i, 4], _N[i, 5])     # 1 crest .. -1 throat
    neck = ss(0.62, 0.86, z) * (1 - ss(1.86, 1.98, y) * ss(1.25, 1.4, z))
    q = to_head(p)
    head = ss(0.0, 0.10, q[:, 2]) * (z > 1.3) * (y > 1.5)
    face = ss(0.10, 0.19, q[:, 2]) * head
    cup = (np.stack([ax, q[:, 1], q[:, 2]], 1) - EAR_AT) @ EAR.T
    ear = ss(1.50, 1.15, np.linalg.norm(cup / np.array([0.030, 0.043, 0.020], F), axis=1)) * (z > 1.3) * (y > 1.8)
    r = {
        'head': head, 'face': face, 'ear': ear, 'cup': cup, 'q': q, 't': t,
        'throat': neck * ss(0.15, -0.55, h) * ss(56, 50, t),
        'crest': neck * ss(0.35, 0.85, h),
        'neck': neck,
        'crown': ss(0.20, 0.10, q[:, 2]) * ss(-0.14, -0.06, q[:, 2]) * ss(0.030, 0.060, q[:, 1]) * ss(0.070, 0.045, ax) * (z > 1.3) * (y > 1.8),
        'beard': head * ss(-0.115, -0.145, q[:, 1]) * ss(0.36, 0.24, q[:, 2]),
        'humps': ss(1.76, 1.98, y) * (z < 0.9),
        'arm': ss(0.70, 0.78, y) * ss(1.30, 1.10, y) * ss(0.24, 0.13, np.abs(z - 0.43)) * ss(0.08, 0.13, ax),
        'shoulder': ss(1.02, 1.14, y) * ss(1.55, 1.36, y) * ss(0.28, 0.14, np.abs(z - 0.47)) * ss(0.12, 0.19, ax),
        'thigh': ss(0.80, 0.92, y) * ss(1.34, 1.16, y) * ss(-0.70, -0.88, z),
        'belly': ss(1.06, 0.96, y) * ss(0.70, 0.55, z) * ss(-0.75, -0.55, z) * ss(0.80, 0.86, y),
        'tail': ss(-1.105, -1.135, z) * ss(1.12, 1.0, y),
    }
    r['leg'] = np.where(z > -0.2, ss(0.84, 0.74, y), ss(0.93, 0.74, y)) * (1 - r['tail'])
    return r


def length(p, r=None):
    """Wool length in metres."""
    r = r or regions(p)
    L = 0.055 * (1 - r['leg']) * (1 - r['head'])
    for name, l in (('throat', 0.21), ('crest', 0.075), ('crown', 0.085), ('humps', 0.105), ('arm', 0.115), ('shoulder', 0.07), ('thigh', 0.065), ('belly', 0.07), ('tail', 0.15)):
        L = np.maximum(L, l * r[name] * (1 - r['face'] * (name != 'crown')))
    # short velvet everywhere, thinning to nothing on the lips; longer on the cheeks and under the jaw
    q = r['q']
    velvet = 0.004 + 0.004 * ss(0.9, 0.6, p[:, 1])
    L = np.maximum(L, velvet * (1 - ss(0.30, 0.42, q[:, 2]) * r['head']) * ss(0.02, 0.08, p[:, 1]))
    L = np.maximum(L, r['head'] * ss(0.17, 0.02, q[:, 2]) * 0.034)
    L = np.maximum(L, 0.055 * r['beard'])
    eye = np.linalg.norm(np.stack([np.abs(p[:, 0]), q[:, 1], q[:, 2]], 1) - EYE, axis=1)
    L = L * (1 - r['ear'])
    return L * ss(0.030, 0.050, np.where(r['head'] > 0, eye, 1)) * (0.75 + 0.5 * noise(p, 9, 3))


def comb(p, n, r=None):
    """Direction the hair lies in, along the skin."""
    r = r or regions(p)
    d = np.tile(np.array([0, -0.75, -0.65], F), (len(p), 1))
    d[:, 0] += np.sign(p[:, 0]) * 0.1
    down = np.array([0, -1, -0.1], F)
    for k in ('throat', 'arm', 'leg', 'thigh', 'tail', 'belly'):
        d = d * (1 - r[k][:, None]) + down * r[k][:, None]
    d = d * (1 - r['head'][:, None]) + np.array([0, -0.15, -1], F) * r['head'][:, None]
    crown = r['crown'][:, None]
    d = d * (1 - crown) + np.stack([p[:, 0] * 6, np.full(len(p), 0.1), np.full(len(p), 1.0)], 1) * crown
    d -= n * (d * n).sum(1, keepdims=True)
    return (d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-5)).astype(F)


def mix(c, target, w):
    return c * (1 - w[:, None]) + target * w[:, None]


def color(p, r=None, wool=False):
    """sRGB colour. wool=True gives the tint of the locks, otherwise the skin and short hair under them."""
    r = r or regions(p)
    x, y, z = p.T
    ax, q = np.abs(x), r['q']
    c = np.tile(SAND, (len(p), 1))
    c = mix(c, PALE, 0.55 * ss(1.15, 0.9, y) * ss(0.75, 0.55, z) * (1 - r['leg']))
    c = mix(c, PALE, 0.30 * r['leg'])
    for k, w in (('throat', 0.80), ('humps', 0.72), ('arm', 0.70), ('crown', 0.62), ('crest', 0.40), ('shoulder', 0.42), ('thigh', 0.30), ('tail', 0.85), ('beard', 0.5)):
        c = mix(c, DARK, w * r[k] * (1 - r['face'] * (k != 'crown')))
    c = mix(c, DARK, 0.22 * ss(0.50, 0.75, fbm(p, 3.2, 3, 5)) * (1 - r['head']))
    cup = r['cup']
    rim = np.maximum(ss(0.008, 0.036, cup[:, 1]), ss(0.018, 0.028, np.abs(cup[:, 0])) * ss(-0.03, 0.0, cup[:, 1]))
    c = mix(c, DARK, 0.80 * rim * r['ear'])
    if wool:
        return c * (0.86 + 0.28 * noise(p, 23, 8))[:, None]
    # face
    c = mix(c, MUZZLE, 0.75 * ss(0.22, 0.40, q[:, 2]) * r['head'])
    e = np.stack([ax, q[:, 1], q[:, 2]], 1) - EYE
    de = np.linalg.norm(e * np.array([0.8, 1.15, 0.85], F), axis=1)
    c = mix(c, DARK, 0.55 * ss(0.060, 0.030, de) * r['head'])
    c = mix(c, SKIN * 0.45, 0.95 * ss(0.0305, 0.0255, np.linalg.norm(e, axis=1)) * r['head'])
    nose = np.linalg.norm((np.stack([ax, q[:, 1], q[:, 2]], 1) - np.array([0.050, -0.031, 0.465], F)) * np.array([1, 1.5, 0.8], F), axis=1)
    c = mix(c, SKIN, 0.75 * ss(0.036, 0.012, nose) * r['head'])
    lip = ss(0.022, 0.004, np.abs(q[:, 1] + 0.123)) * ss(0.30, 0.42, q[:, 2]) * r['head']
    c = mix(c, SKIN, 0.55 * lip)
    c = mix(c, SKIN, 0.5 * ss(0.010, 0.002, ax) * ss(0.47, 0.50, q[:, 2]) * r['head'])
    c = mix(c, SKIN * 1.25, 0.7 * r['ear'] * ss(0.002, 0.008, cup[:, 2]) * ss(0.024, 0.014, np.abs(cup[:, 0])))
    # bare knees and soles
    fk = np.linalg.norm((p - np.stack([np.sign(x) * 0.174, np.full(len(p), 0.565, F), np.full(len(p), 0.485, F)], 1)) * np.array([1, 0.8, 1], F), axis=1)
    c = mix(c, PAD, 0.75 * ss(0.062, 0.028, fk) * (z > 0))
    c = mix(c, PAD, 0.7 * ss(0.030, 0.008, y))
    toe = ss(0.060, 0.035, np.linalg.norm(np.stack([np.abs(ax - 0.168) - 0.038, y - 0.055, z - np.where(z > 0, 0.615, -0.675)], 1), axis=1))
    c = mix(c, PAD * 0.7, 0.8 * toe)
    return c * (0.88 + 0.24 * fbm(p, 30, 3, 2))[:, None]


def roughness(p):
    r = regions(p)
    q = r['q']
    ax = np.abs(p[:, 0])
    wet = ss(0.030, 0.010, np.linalg.norm(np.stack([ax, q[:, 1], q[:, 2]], 1) - np.array([0.050, -0.031, 0.468], F), axis=1)) * r['head']
    return 0.88 - 0.42 * wet


def micro(p, n):
    """Tiny relief: lying hair and skin folds. Returns the height in metres as a function of position."""
    r = regions(p)
    d = comb(p, n, r)
    side = np.cross(n, d)
    wave = fbm(p, 40, 2, 4) * 2.5
    fold = 0.0016 * r['head'] * ss(0.30, 0.44, r['q'][:, 2])

    def height(q):
        g = np.stack([(q * side).sum(1) * 420 + wave, (q * d).sum(1) * 45, np.zeros(len(q), F)], 1)
        hair = noise(g, 1, 11) * 0.6 + noise(g * np.array([2.1, 1.7, 1], F), 1, 12) * 0.4
        return 0.0011 * hair + fold * fbm(q, 95, 2, 9)
    return height
