"""The visitor's bones: a body to look down at, and two arms that belong to the eyes.

Axes are the website's: +X the visitor's left, +Y up, +Z forward. Metres. Every bone is axis-aligned at rest.
The arms rest side by side, stretched forward: thumb up, palms facing each other.
"""
import numpy as np

F = np.float32
SIDES = (('L', 1), ('R', -1))
WRIST = np.array([0.30, 0, 0], F)

# hand space: +x back of the hand, +y thumb side, +z along the fingers
KNUCKLE = {
    'index': (0.0030, 0.0300, 0.0900),
    'middle': (0.0060, 0.0085, 0.0945),
    'ring': (0.0040, -0.0125, 0.0890),
    'little': (-0.0015, -0.0315, 0.0790),
}
LENGTHS = {
    'index': (0.0450, 0.0260, 0.0230),
    'middle': (0.0490, 0.0300, 0.0240),
    'ring': (0.0450, 0.0280, 0.0240),
    'little': (0.0355, 0.0205, 0.0205),
}
BEND = {'index': (10, 16, 10), 'middle': (12, 18, 11), 'ring': (15, 20, 12), 'little': (18, 22, 13)}
SPREAD = {'index': 4.5, 'middle': 0.5, 'ring': -4.0, 'little': -10.0}


def _finger(name):
    """Four points, knuckle to tip."""
    aside, angle = np.radians(SPREAD[name]), 0.0
    points = [np.array(KNUCKLE[name], float)]
    for bend, length in zip(BEND[name], LENGTHS[name]):
        angle += np.radians(bend)
        way = [-np.sin(angle), np.cos(angle) * np.sin(aside), np.cos(angle) * np.cos(aside)]
        points.append(points[-1] + length * np.array(way))
    return np.array(points, F)


DIGITS = {name: _finger(name) for name in KNUCKLE}
DIGITS['thumb'] = np.array([
    (-0.0080, 0.0200, 0.0120), (-0.0190, 0.0465, 0.0500), (-0.0250, 0.0655, 0.0800), (-0.0275, 0.0750, 0.1080),
], F)

REST, BONES = {}, {}


def _bone(name, parent, at):
    BONES[name] = (parent,)
    REST[name] = np.asarray(at, F)


_bone('root', None, (0, 0, 0))
_bone('pelvis', 'root', (0, 0.98, 0))
_bone('spine', 'pelvis', (0, 1.12, 0))
_bone('head', 'spine', (0, 1.50, 0.02))
for side, k in SIDES:
    _bone(f'thigh{side}', 'pelvis', (k * 0.095, 0.93, 0))
    _bone(f'shin{side}', f'thigh{side}', (k * 0.100, 0.50, 0.01))
    _bone(f'foot{side}', f'shin{side}', (k * 0.105, 0.085, -0.02))
for side, k in SIDES:
    mirror = np.array([k, 1, 1], F)
    _bone(f'fore{side}', 'root', (WRIST + (0, 0, -0.26)) * mirror)
    _bone(f'hand{side}', f'fore{side}', WRIST * mirror)
    for digit, points in DIGITS.items():
        for i in range(3):
            parent = f'{digit}{i}{side}' if i else f'hand{side}'
            _bone(f'{digit}{i + 1}{side}', parent, (WRIST + points[i]) * mirror)

NAMES = list(REST)
ID = {name: i for i, name in enumerate(NAMES)}


def pack(weights):
    """The four strongest bones of every point, as bytes that add up to 255."""
    bones = np.argsort(-weights, axis=1)[:, :4]
    share = np.take_along_axis(weights, bones, 1)
    share = np.round(share / share.sum(1, keepdims=True) * 255).astype(int)
    share[:, 0] += 255 - share.sum(1)
    return np.where(share > 0, bones, 0).astype(np.uint8), share.astype(np.uint8)
