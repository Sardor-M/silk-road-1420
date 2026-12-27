"""Builds everything the townspeople need.

    blender --background --factory-startup --python tools/people/build.py -- [all | part ...]

`all` makes everything (about ten minutes). Finished parts are kept in tools/people/.cache, so naming
a few parts (or the start of their names) rebuilds only those; movements are always baked again.
Writes public/models/people.bin (near, middle, far and movements) and people-near.bin (the portrait level), each with its .json.
"""
import gzip
import json
import pickle
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import clips, hair, headgear, heads, mesh, outfits, pose, props
from skeleton import NAMES, REST

CACHE = HERE / '.cache'
CACHE.mkdir(exist_ok=True)
OUT = HERE.parents[1] / 'public' / 'models'


def parts():
    """name -> function returning [portrait, near, middle, far]"""
    def pieces(make):
        def run():
            levels = [mesh.build(p) for p in make()]
            return [mesh.join([l[i] for l in levels]) for i in range(4)]
        return run
    out = {}
    for n, f in outfits.OUTFITS.items():
        out['body.' + n] = pieces(f)
    for f in heads.FACES:
        out['head.' + f.name] = pieces(lambda f=f: heads.head_pieces(f))
    for b in heads.BEARDS:
        out['beard.' + b.name] = lambda b=b: hair.beard(b)
    for n in headgear.all_headgear():
        out['hat.' + n] = pieces(lambda n=n: headgear.all_headgear()[n])
    for n, f in props.PROPS.items():
        out['prop.' + n] = f
    return out


def octahedral(n):
    n = n / np.abs(n).sum(1, keepdims=True)
    xy, low = n[:, [0, 2]], n[:, 1] < 0
    folded = (1 - np.abs(xy[:, ::-1])) * np.where(xy >= 0, 1, -1)
    return np.where(low[:, None], folded, xy)


# the fourth weight is what the others leave
VERTEX = np.dtype([('p', '<i2', 3), ('n', '<i2', 2), ('uv', '<i2', 2), ('slot', 'u1'), ('ao', 'u1'), ('fuzz', 'u1'), ('b', 'u1', 4),
                   ('w', 'u1', 3)])
PORTRAIT = np.dtype([('v', VERTEX), ('rig', 'i1', 4)])


def along_curve(m):
    """Triangles in the order of a space-filling curve: neighbours in the file are neighbours on the body, which packs small."""
    at = ((m.p[m.tri].mean(1) + [1, .2, 1]) * 400).astype(np.int64)
    code = np.zeros(len(at), np.int64)
    for bit in range(10):
        for axis in range(3):
            code |= ((at[:, axis] >> bit) & 1) << (bit * 3 + axis)
    return np.lexsort((code, m.slot))


def pack(m, portrait):
    turn = along_curve(m)
    c = m.tri[turn].ravel()
    v = np.zeros(len(c), VERTEX)
    v['p'], v['n'] = np.round(m.p[c] * 8192), np.round(octahedral(m.n[c]) * 511) * 64
    v['uv'] = np.round(np.clip(m.uv[turn].reshape(-1, 2), -3.99, 3.99) * 4096) * 2
    v['slot'], v['ao'], v['fuzz'] = np.repeat(m.slot[turn], 3), np.round(m.ao[c] * 63) * 4, np.round(np.clip(m.fuzz[c], 0, 1) * 63) * 4
    w = np.round(m.weights[c] * 51).astype(int) * 5
    w[:, 0] += 255 - w.sum(1)
    v['b'], v['w'] = np.where(w > 0, m.bones[c], 0), w[:, :3]
    if portrait:
        full = np.zeros(len(c), PORTRAIT)
        full['v'], full['rig'] = v, np.round(np.clip(m.rig[c], -1, 1) * 127)
        v = full
    u, first, inverse = np.unique(v.view(f'V{v.dtype.itemsize}').ravel(), return_index=True, return_inverse=True)
    order = np.argsort(first)
    rank = np.empty(len(u), int)
    rank[order] = np.arange(len(u))
    assert len(u) < 65536
    return u[order].view(v.dtype), rank[inverse.ravel()]


def split(values):
    """16-bit numbers as all their low bytes and then all their high bytes."""
    values = values.astype('<u2')
    return (values & 255).astype(np.uint8).tobytes() + (values >> 8).astype(np.uint8).tobytes()


def signless(values):
    """Small steps up and down as small numbers."""
    values = values.astype(np.int16).astype(np.int32)
    return (values << 1) ^ (values >> 15)


def columns(v):
    """Points column by column, each as steps from the point before: gzip likes that far better than whole points."""
    words, rest = v.view('<i2').reshape(len(v), -1)[:, :7], v.view(np.uint8).reshape(len(v), -1)[:, 14:]
    out = [split(signless(np.diff(words[:, k], prepend=np.int16(0)))) for k in range(7)]
    return b''.join(out + [np.diff(rest[:, k], prepend=np.uint8(0)).tobytes() for k in range(rest.shape[1])])


def write(name, levels, portrait=False, moves=b'', **extra):
    """levels: part name -> list of meshes. Points are numbered in the order of use, so a corner is stored as
    how far back its point was first met, and 0 stands for a new one."""
    vertices, corners, data, nv, ni = [], [], {}, 0, 0
    for part, meshes in levels.items():
        data[part] = []
        for m in meshes:
            v, i = pack(m, portrait)
            newest = np.maximum.accumulate(np.concatenate([[-1], i[:-1]])) + 1
            vertices.append(v)
            corners.append(newest - i)
            data[part].append([nv, len(v), ni, len(i)])
            nv, ni = nv + len(v), ni + len(i)
    blob = gzip.compress(columns(np.concatenate(vertices)) + split(np.concatenate(corners)) + moves, 9, mtime=0)
    (OUT / f'{name}.bin').write_bytes(blob)
    info = dict(points=nv, corners=ni, parts=data, **extra)
    (OUT / f'{name}.json').write_text(json.dumps(info, separators=(',', ':')))
    print(name, round(len(blob) / 1e6, 2), 'MB;', nv, 'points;', ni // 3, 'triangles')


def built(wanted):
    """Every part from the cache, made again where asked for or missing."""
    for name, make in parts().items():
        store = CACHE / f'{name}.pickle'
        if not store.exists() or 'all' in wanted or any(name.startswith(w) for w in wanted):
            t = time.time()
            store.write_bytes(pickle.dumps(make()))
            print('built', name, round(time.time() - t, 1), 's', flush=True)
        yield name, pickle.loads(store.read_bytes())


def main():
    levels = dict(built(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []))
    moves, blob, frame = {}, [], 0
    for name, (make, seconds, frames, stride, seated) in clips.CLIPS.items():
        a = pose.bake(make, frames, seconds, seated)
        moves[name] = dict(first=frame, frames=frames, seconds=seconds, stride=stride)
        frame += frames
        blob.append(np.concatenate([np.round(a[..., :4] * 32767), np.round(a[..., 4:] * 8192)], -1).reshape(-1, len(NAMES) * 7))
    OUT.mkdir(parents=True, exist_ok=True)
    steps = np.diff(np.concatenate(blob).astype('<i2'), axis=0, prepend=np.zeros((1, len(NAMES) * 7), '<i2'))
    write('people', {n: l[1:] for n, l in levels.items()}, frames=frame, bones=NAMES, rest=np.round(REST, 4).tolist(), slots=mesh.SLOTS,
          clips=moves,
          moves=split(signless(steps.T.ravel())))
    write('people-near', {n: l[:1] for n, l in levels.items()}, portrait=True)


main()
