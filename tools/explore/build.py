"""Builds the visitor: two hands with sleeves, and the body seen when looking down.

    blender --background --python tools/explore/build.py -- [stage ...]

Stages: hand, paint-hand, sleeve, body, paint-body, export (default: all). Each keeps its result in a cache folder,
so one can be redone alone. DRAFT=1 halves the pictures.
"""
import os
import pickle
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../camel'))
import bpy
import numpy as np
import rider

# the rider brings the camel's rig along under the same name; everything below uses the visitor's
del sys.modules['rig']
sys.path.insert(0, HERE)
sys.modules.pop('hand', None)
import figure
import glb
import hand as hand_shape
import rig
import sleeve as sleeve_shape
import surface
from sdf import F

OUT = os.path.join(HERE, '../../public/models')
CACHE = os.path.join(HERE, '.cache')
os.makedirs(CACHE, exist_ok=True)
SHRINK = 2 if os.environ.get('DRAFT') else 1


def keep(name, value=None):
    path = os.path.join(CACHE, f'{name}.pkl')
    if value is None:
        with open(path, 'rb') as file:
            return pickle.load(file)
    with open(path, 'wb') as file:
        pickle.dump(value, file)
    return value


def sculpt(name, field, box, voxel, triangles, detail=None):
    p, t, n = surface.sculpt(field, box, voxel, triangles, detail, mirror=False)
    whole = [(np.ones(len(t), bool), (0.002, 0.002, 0.996))]
    pick, t, uv = surface.unwrap(p, t, whole, margin=0.006)
    keep(name, dict(p=p[pick], n=n[pick], t=t, uv=uv))


def paint(name, field, size, color, shape, coarse_normal=1, snap=0.003, eps=0.0004):
    m = keep(name)
    size //= SHRINK
    pictures = surface.bake(field, m['p'], m['n'], m['uv'], m['t'], size, size, color, shape.roughness, shape.relief, snap=snap, eps=eps)
    for kind, picture, step, quality in zip(('', '-normal', '-orm'), pictures, (1, coarse_normal, 2), (88, 86, 82)):
        surface.save_image(f'{OUT}/explore-{name}{kind}.webp', picture[::step, ::step], quality)


def hand():
    sculpt('hand', hand_shape.skin, hand_shape.BOX, 0.0015, 13000, lambda p: 0.25 + 0.6 * (p[:, 2] > 0.06))


def paint_hand():
    paint('hand', hand_shape.skin, 2048, hand_shape.color, hand_shape, snap=0.002)


def sleeve():
    sculpt('sleeve', sleeve_shape.field, sleeve_shape.BOX, 0.0032, 7000)
    paint('sleeve', sleeve_shape.field, 1024, sleeve_shape.color(rider.stripes, rider.C['lining']), sleeve_shape)


def body():
    sculpt('body', figure.dressed, figure.BOX, 0.0065, 11000)
    p, t, n = surface.sculpt(figure.head, figure.HEAD_BOX, 0.008, 2500, mirror=False)
    keep('head', dict(p=p, n=n, t=t, uv=np.zeros((len(p), 2), F)))


def paint_body():
    paint('body', figure.dressed, 2048, figure.color, figure, coarse_normal=2, snap=0.006, eps=0.0008)


def pair(m, weights):
    """Both arms from the left one."""
    parts = []
    for side, k in rig.SIDES:
        mirror = np.array([k, 1, 1], F)
        index = m['t'][:, ::k] + len(m['p']) * len(parts)
        parts.append(dict(pos=(m['p'] + rig.WRIST) * mirror, nor=m['n'] * mirror, uv=m['uv'], index=index, weights=weights(m['p'], side)))
    return {key: np.concatenate([part[key] for part in parts]) for key in parts[0]}


def single(m):
    return dict(pos=m['p'], nor=m['n'], uv=m['uv'], index=m['t'], weights=figure.weights(m['p']))


def export():
    parts = {
        'hands': pair(keep('hand'), hand_shape.weights),
        'sleeves': pair(keep('sleeve'), sleeve_shape.weights),
        'body': single(keep('body')),
        'shade': single(keep('head')),
    }
    glb.write(f'{OUT}/explore-visitor.glb', parts, rig)


STAGES = {'hand': hand, 'paint-hand': paint_hand, 'sleeve': sleeve, 'body': body, 'paint-body': paint_body, 'export': export}
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    chosen = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(STAGES)
    for stage in chosen:
        began = time.time()
        STAGES[stage]()
        print(f'[{stage}] {time.time() - began:.1f} s')
