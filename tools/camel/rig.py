"""Skeleton and skin weights. Every bone is axis-aligned at rest, so code can turn it directly."""
import numpy as np
from sdf import F, along, curve, smoothstep
from anatomy import NECK, TAIL, HUMP_F, HUMP_R, from_head, EYE, to_head

# name: (parent, x, y, z)
BONES = {
    'root': (None, 0, 0, 0),
    'spine': ('root', 0, 1.38, -0.10),
    'pelvis': ('spine', 0, 1.40, -0.62),
    'chest': ('spine', 0, 1.30, 0.32),
    'humpF': ('chest', 0, 1.62, 0.33), 'humpR': ('pelvis', 0, 1.62, -0.56),
    'neck1': ('chest', 0, 1.22, 0.60), 'neck2': ('neck1', 0, 1.10, 0.89), 'neck3': ('neck2', 0, 1.15, 1.15),
    'neck4': ('neck3', 0, 1.42, 1.34), 'neck5': ('neck4', 0, 1.72, 1.415),
    'head': ('neck5', 0, 1.955, 1.46),
    'mane': ('neck2', 0, 0.98, 1.00), 'beard': ('neck4', 0, 1.50, 1.45),
    'tail1': ('pelvis', 0, 1.43, -1.06), 'tail2': ('tail1', 0, 1.24, -1.145), 'tail3': ('tail2', 0, 1.04, -1.155),
}
_h = lambda q: tuple(float(v) for v in from_head(np.array([q], F))[0])
BONES['jaw'] = ('head', *_h((0, -0.075, 0.09)))
for side, s in (('L', 1), ('R', -1)):
    BONES[f'ear{side}'] = ('head', *_h((s * 0.064, 0.045, 0.008)))
    BONES[f'lid{side}'] = ('head', *_h(EYE * (s, 1, 1)))
    BONES[f'fUp{side}'] = ('chest', s * 0.17, 1.38, 0.44)
    BONES[f'fElbow{side}'] = (f'fUp{side}', s * 0.200, 1.04, 0.42)
    BONES[f'fKnee{side}'] = (f'fElbow{side}', s * 0.174, 0.560, 0.425)
    BONES[f'fFoot{side}'] = (f'fKnee{side}', s * 0.168, 0.145, 0.432)
    BONES[f'hUp{side}'] = ('pelvis', s * 0.14, 1.36, -0.76)
    BONES[f'hStifle{side}'] = (f'hUp{side}', s * 0.192, 1.02, -0.70)
    BONES[f'hHock{side}'] = (f'hStifle{side}', s * 0.173, 0.595, -0.895)
    BONES[f'hFoot{side}'] = (f'hHock{side}', s * 0.167, 0.145, -0.862)
# things that hang and swing, and the rider
BONES.update({
    'saddle': ('spine', 0, 1.62, -0.10),
    'bagL': ('saddle', 0.36, 1.50, -0.36), 'bagR': ('saddle', -0.36, 1.50, -0.36),
    'bell': ('neck2', 0, 0.90, 0.80), 'fringe': ('saddle', 0, 1.35, -0.05), 'breast': ('chest', 0, 1.25, 0.72),
    'hips': ('saddle', 0, 1.80, -0.12), 'waist': ('hips', 0, 1.98, -0.14), 'ribs': ('waist', 0, 2.18, -0.14), 'skull': ('ribs', 0, 2.44, -0.11),
})
for side, s in (('L', 1), ('R', -1)):
    BONES[f'arm{side}'] = ('ribs', s * 0.185, 2.32, -0.13)
    BONES[f'fore{side}'] = (f'arm{side}', s * 0.245, 2.085, -0.035)
    BONES[f'hand{side}'] = (f'fore{side}', s * 0.115, 2.10, 0.190)

NAMES = list(BONES)
ID = {n: i for i, n in enumerate(NAMES)}
REST = {n: np.array(BONES[n][1:], F) for n in NAMES}


def _chain(t, stops, widths):
    """Weights along a chain: bone i takes over from i-1 around stops[i]."""
    steps = [np.ones_like(t)] + [smoothstep(s - w, s + w, t) for s, w in zip(stops, widths)] + [np.zeros_like(t)]
    return [steps[i] - steps[i + 1] if i + 1 < len(steps) - 1 else steps[i] for i in range(len(steps) - 1)]


def skin_weights(p):
    """Full weight table (points x bones) for the camel's skin and wool roots."""
    W = np.zeros((len(p), len(NAMES)), F)
    x, y, z = p.T
    ax = np.abs(x)

    # trunk
    back = smoothstep(-0.22, -0.62, z)
    front = smoothstep(-0.05, 0.42, z)
    trunk = np.zeros_like(W)
    trunk[:, ID['pelvis']], trunk[:, ID['chest']] = back, front
    trunk[:, ID['spine']] = 1 - back - front
    for hump, at in ((HUMP_F, 'humpF'), (HUMP_R, 'humpR')):
        zc = np.interp(y, [s[1] for s in hump], [s[2] for s in hump])
        w = (smoothstep(1.66, 2.02, y) * smoothstep(0.42, 0.25, np.abs(z - zc)))[:, None]
        trunk *= 1 - w
        trunk[:, ID[at]] += w[:, 0]

    # neck and head, by position along the neck's own curve
    c = curve(NECK, 60)[:, :3]
    t = along(p, c, 0.05)
    joints = [along(REST[f'neck{i}'][None], c, 0.05)[0] for i in range(1, 6)] + [56.0]
    parts = _chain(t, joints, [6.5, 5.5, 4.5, 4.5, 4.5, 2.6])
    q = to_head(p)
    on_head = smoothstep(0.035, 0.085, q[:, 2]) * (z > 1.3) * (y > 1.6)
    neck = np.zeros_like(W)
    neck[:, ID['chest']] = parts[0]
    for i in range(5):
        neck[:, ID[f'neck{i + 1}']] = parts[i + 1]
    neck[:, ID['head']] = parts[6]
    neck *= (1 - on_head)[:, None]
    neck[:, ID['head']] += on_head
    far = smoothstep(0.52, 0.74, z)[:, None]
    W[:] = trunk * (1 - far) + neck * far

    # jaw: below the mouth line
    line = -0.120 - 0.010 * smoothstep(0.35, 0.48, q[:, 2])
    jaw = smoothstep(0.004, -0.010, q[:, 1] - line) * smoothstep(0.10, 0.30, q[:, 2]) * (z > 1.3) * (y > 1.6)
    _move(W, 'jaw', jaw)
    for side, s in (('L', 1), ('R', -1)):
        ear = smoothstep(0.045, 0.075, q[:, 1] + 0.35 * (s * x - 0.06)) * smoothstep(0.045, 0.062, s * x) * (np.abs(q[:, 2]) < 0.06) * (z > 1.3)
        _move(W, f'ear{side}', ear)

    # limbs
    for side, s in (('L', 1), ('R', -1)):
        on = x * s > 0
        for kind, zc, joints_y in (('f', 0.43, (1.04, 0.560, 0.145)), ('h', -0.78, (1.02, 0.595, 0.145))):
            names = ('Up', 'Elbow', 'Knee', 'Foot') if kind == 'f' else ('Up', 'Stifle', 'Hock', 'Foot')
            top, low = (1.48, 1.00) if kind == 'f' else (1.52, 1.02)
            dz = np.abs(z - zc)
            reach = smoothstep(0.34, 0.12, dz) if kind == 'f' else smoothstep(0.42, 0.14, np.abs(z + 0.80))
            leg = np.maximum(smoothstep(top, low, y) * reach * smoothstep(0.03, 0.17, ax), smoothstep(0.86, 0.78, y) * (dz < 0.6)) * on
            ch = _chain(-y, [-v for v in joints_y], (0.13, 0.055, 0.045))
            W *= (1 - leg)[:, None]
            for n, w in zip(names, ch):
                W[:, ID[f'{kind}{n}{side}']] += leg * w

    # tail
    tc = curve(TAIL, 30)[:, :3]
    tt = along(p, tc, 0.03)
    dist = np.linalg.norm(p - tc[np.clip(tt.round().astype(int), 0, 29)], axis=1)
    tail = smoothstep(0.085, 0.045, dist) * smoothstep(2.0, 7.0, tt) * (z < -1.0)
    ch = _chain(tt, (13, 21), (4, 4))
    W *= (1 - tail)[:, None]
    for n, w in zip(('tail1', 'tail2', 'tail3'), ch):
        W[:, ID[n]] += tail * w
    return W


def _move(W, name, amount):
    W *= (1 - amount)[:, None]
    W[:, ID[name]] += amount


def only(n, name):
    W = np.zeros((n, len(NAMES)), F)
    W[:, ID[name]] = 1
    return W


def pack(W):
    """Best four bones per point, as bytes that add up to 255."""
    idx = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, idx, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
    b = np.round(w * 255).astype(int)
    b[:, 0] += 255 - b.sum(1)
    return idx.astype(np.uint8), b.astype(np.uint8)
