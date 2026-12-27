"""Builds public/models/finds-<place>.glbz, one file for each place, and finds-visitor.glbz for the sparrow of all of them.
An ordinary GLB, gzipped, because many hosts do not compress .glb files.

  blender --background --factory-startup --python tools/finds/build.py -- [tashkent] [cat bowl ...]

Place names write only those files; scene names make those scenes again. Everything else comes from tools/finds/.cache.
Corners are stored small (16-bit positions, 8-bit normals and colours) and unpacked by src/finds/library.js.
"""
import gzip
import importlib
import json
import os
import pickle
import struct
import sys
import time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

CACHE = os.path.join(HERE, '.cache')
MODELS = os.path.join(HERE, '..', '..', 'public', 'models')
PLACES = ['tashkent', 'river', 'steppe', 'inn', 'pass', 'samarkand', 'visitor']
os.makedirs(CACHE, exist_ok=True)
asked = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
names = [a for a in asked if a not in PLACES]


def collect(scenes):
    """The finished parts of each scene, from the cache unless it was asked for or is new."""
    made = {}
    for name, make in scenes.items():
        path = os.path.join(CACHE, name + '.pickle')
        if name in names or not os.path.exists(path):
            t = time.time()
            parts = [(p.name, tuple(float(v) for v in p.pivot), p.merged()) for p in make()]
            with open(path, 'wb') as f:
                pickle.dump(parts, f)
            print(f'{name}: {sum(len(m["idx"]) for _, _, m in parts)} triangles, {len(parts)} parts, {time.time() - t:.1f} s', flush=True)
        with open(path, 'rb') as f:
            made[name] = pickle.load(f)
    return made


def packed(values, dtype, pad):
    return np.pad(values.astype(dtype), ((0, 0), (0, pad))).tobytes()


def write(place, made):
    blob, views, accessors, meshes, nodes = bytearray(), [], [], [], []

    def add(data, kind, count, component, normalized=False, target=34962, stride=None, lo=None, hi=None):
        while len(blob) % 4:
            blob.append(0)
        view = dict(buffer=0, byteOffset=len(blob), byteLength=len(data), target=target)
        if stride:
            view['byteStride'] = stride
        blob.extend(data)
        views.append(view)
        a = dict(bufferView=len(views) - 1, componentType=component, count=count, type=kind)
        if normalized:
            a['normalized'] = True
        if lo is not None:
            a['min'], a['max'] = lo, hi
        accessors.append(a)
        return len(accessors) - 1

    triangles = 0
    for name, parts in made.items():
        for part, pivot, m in parts:
            n = len(m['pos'])
            reach = float(np.abs(m['pos']).max())
            pos = np.round(m['pos'] / reach * 32767)
            idx = m['idx'].astype('<u4' if n > 65535 else '<u2')
            prim = dict(attributes=dict(
                POSITION=add(packed(pos, '<i2', 1), 'VEC3', n, 5122, True, stride=8, lo=[int(v) for v in pos.min(0)], hi=[int(v) for v in pos.max(0)]),
                NORMAL=add(packed(np.round(np.nan_to_num(m['nor']) * 127), 'i1', 1), 'VEC3', n, 5120, True, stride=4),
                COLOR_0=add(np.round(np.clip(m['col'], 0, 1) * 255).astype('u1').tobytes(), 'VEC4', n, 5121, True),
                TEXCOORD_0=add(np.round(np.clip(m['uv'], 0, 1) * 65535).astype('<u2').tobytes(), 'VEC2', n, 5123, True)),
                indices=add(idx.tobytes(), 'SCALAR', idx.size, 5125 if n > 65535 else 5123, target=34963))
            meshes.append(dict(primitives=[prim]))
            nodes.append(dict(mesh=len(meshes) - 1, name=f'{name}__{part}', translation=[round(v, 5) for v in pivot], scale=[reach] * 3))
            triangles += len(idx)

    while len(blob) % 4:
        blob.append(0)
    gltf = dict(asset=dict(version='2.0', generator='silk-road finds'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'],
                scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    text = json.dumps(gltf, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    out = os.path.join(MODELS, f'finds-{place}.glbz')
    with open(out, 'wb') as raw, gzip.GzipFile(filename='', mode='wb', fileobj=raw, mtime=0) as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(blob)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text)
        f.write(struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))
    print(f'finds-{place}.glbz: {len(nodes)} parts, {triangles} triangles, {os.path.getsize(out) / 1000:.0f} KB')


for place in PLACES:
    if os.path.exists(os.path.join(HERE, 'scenes', f'{place}.py')):
        scenes = importlib.import_module(f'scenes.{place}').SCENES
        if not asked or place in asked or any(n in scenes for n in names):
            write(place, collect(scenes))
