"""The shared skeleton: a 1.72 m adult, standing, arms a little away from the body."""
import numpy as np

JOINTS = {  # name: (parent, position)
    'pelvis': (None, (0, 0.95, 0)),
    'spine': ('pelvis', (0, 1.07, -0.010)),
    'chest': ('spine', (0, 1.24, -0.015)),
    'neck': ('chest', (0, 1.455, -0.025)),
    'head': ('neck', (0, 1.535, -0.012)),
    'shoulder.L': ('chest', (0.163, 1.392, -0.015)),
    'elbow.L': ('shoulder.L', (0.252, 1.122, -0.022)),
    'hand.L': ('elbow.L', (0.315, 0.877, 0.020)),
    'fingers.L': ('hand.L', (0.332, 0.797, 0.038)),
    'tips.L': ('fingers.L', (0.336, 0.760, 0.047)),
    'thumb.L': ('hand.L', (0.306, 0.838, 0.076)),
    'cuff.L': ('elbow.L', (0.310, 0.897, 0.012)),
    'thigh.L': ('pelvis', (0.092, 0.92, 0)),
    'shin.L': ('thigh.L', (0.100, 0.50, 0.012)),
    'foot.L': ('shin.L', (0.105, 0.085, -0.015)),
}
for name in [n for n in JOINTS if n.endswith('.L')]:
    parent, (x, y, z) = JOINTS[name]
    JOINTS[name[:-1] + 'R'] = (parent[:-1] + 'R' if parent.endswith('.L') else parent, (-x, y, z))
# Skirt: eight hinges round the waist, each with a second one lower down. Angle 0 is the front, 90 the left.
SKIRT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]
for a in SKIRT_ANGLES:
    s, c = np.sin(np.radians(a)), np.cos(np.radians(a))
    JOINTS[f'skirt{a}'] = ('pelvis', (0.150 * s, 1.0, 0.115 * c))
    JOINTS[f'hem{a}'] = (f'skirt{a}', (0.205 * s, 0.66, 0.170 * c))
# A veil or cloak hanging down the back
JOINTS['veil'] = ('chest', (0, 1.36, -0.12))
JOINTS['veil_end'] = ('veil', (0, 0.95, -0.20))

NAMES = list(JOINTS)
INDEX = {n: i for i, n in enumerate(NAMES)}
REST = np.array([JOINTS[n][1] for n in NAMES], np.float32)
PARENT = [INDEX[JOINTS[n][0]] if JOINTS[n][0] else -1 for n in NAMES]


def rigid(name):
    """Weights for something fixed to one bone."""
    def f(p):
        b = np.zeros((len(p), 4), np.uint8)
        b[:, 0] = INDEX[name]
        w = np.zeros((len(p), 4), np.float32)
        w[:, 0] = 1
        return b, w
    return f


def pack(dense):
    """Keeps the four strongest of a (points, bones) weight table."""
    b = np.argsort(-dense, axis=1)[:, :4]
    w = np.take_along_axis(dense, b, 1)
    return b.astype(np.uint8), (w / np.maximum(w.sum(1, keepdims=True), 1e-9)).astype(np.float32)
