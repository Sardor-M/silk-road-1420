"""Sculpts the cliffs: 16 m cubes of rock, each in up to three degrees of detail.
  <python with numpy> tools/pass/build_rock.py <work folder> 0 .. 5      one part of the cliffs, under a minute each
  <python with numpy> tools/pass/build_rock.py <work folder> join        puts the parts into public/models/pass-rock.bin"""
import os
import pickle
import sys
import time
from multiprocessing import get_context
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_maps import NEAR, WIDE, open_sky, relief_of
from nets import corners_in_order, extract, gradient, rim
from pack import pack, zigzag
from plan import ROAD, SIDE, spline
from shape import cached, rock

SIZE, CELLS, PARTS = 16, (.25, .5, 1.0), 6
FINE = 28           # corners are kept in steps of this share of a cell
STATE = {}


def setup(work=sys.argv[1] if len(sys.argv) > 1 else '.'):
    m, w = cached(work, 'near', **NEAR), cached(work, 'wide', **WIDE)
    STATE.update(m=m, relief=relief_of(w), ground=np.load(os.path.join(work, 'drawn.npy')))


def solid(p):
    return rock(STATE['m'], p[:, 0], p[:, 1], p[:, 2])


def cube(job):
    (x, y, z), finest = job
    m, out = STATE['m'], []
    for cell in CELLS:
        if cell < finest:
            continue
        r = extract(solid, (x, y, z), int(SIZE / cell), cell)
        if r is None:
            continue
        v, faces = r
        # leave out what lies under the ground
        deep = v[:, 1] < m.sample(STATE['ground'], v[:, 0], v[:, 2]) - .25 - cell * .6
        faces = faces[~deep[faces[:, :4]].all(1)]
        if len(faces) < 6:
            continue
        used = np.unique(faces[:, :4])
        remap = np.zeros(len(v), int); remap[used] = np.arange(len(used))
        v = v[used].astype(np.float32)
        faces = np.column_stack([remap[faces[:, :4]], faces[:, 4]])
        n = gradient(solid, v, max(.07, cell * .32))
        # shade in cracks and under ledges, then the open sky above
        shut = 0
        for d, k in ((.22, .30), (.7, .34), (2.0, .30)):
            shut = shut + k * np.clip((d + solid(v + n * d)) / d, 0, 1.4)
        cave = np.clip(1 - shut, 0, 1)
        q = v + n * 1.2
        sky = open_sky(STATE['relief'], 1.5, WIDE['x0'], WIDE['z0'], q[:, 0], q[:, 2], q[:, 1], 12)
        out.append((cell, v, n, cave, sky, faces))
    return (x, y, z), out


def all_jobs():
    line = spline(ROAD, 2.0)[0]
    line = line[(line[:, 1] > -452) & (line[:, 1] < 30)]
    side = spline(SIDE, 4.0)[0]
    side = side[side[:, 1] < -120]
    away = lambda c, p: np.linalg.norm(np.maximum(np.abs(p - c) - SIZE / 2, 0), axis=1).min()
    jobs = []
    for x in range(-112, 112, SIZE):
        for z in range(-464, 48, SIZE):
            for y in range(-8, 88, SIZE):
                c = np.array([x, y, z]) + SIZE / 2
                d = away(c, np.stack([line[:, 0], line[:, 2] + 3, line[:, 1]], 1))
                e = away(c[[0, 2]], side[:, :2]) + 25
                if min(d, e) <= 54:
                    jobs.append(((x, y, z), .25 if d < 4.5 else .5 if d < 32 else 1.0))
    return jobs


def make(work, part):
    setup(work)
    jobs = all_jobs()[part::PARTS]
    with get_context('spawn').Pool(5, setup, (work,)) as pool:
        pieces = [p for p in pool.imap_unordered(cube, jobs, 2) if p[1]]
    with open(os.path.join(work, f'rock-{part}.pkl'), 'wb') as f:
        pickle.dump(pieces, f, 4)
    print('part', part, 'jobs', len(jobs), 'pieces', len(pieces))


def drop_crumbs(pieces, cell, largest=9.0):
    """Noise leaves lumps that hang in the air. Each is a closed skin of its own, so it can be found and left out whole."""
    parts = [(row, k) for _, row in pieces for k, level in enumerate(row) if level[0] == cell]
    verts, sizes = np.concatenate([row[k][1] for row, k in parts]), [len(row[k][1]) for row, k in parts]
    starts = np.concatenate([[0], np.cumsum(sizes)])
    _, weld = np.unique(np.round(verts / .02).astype(np.int64) @ np.array([1, 1 << 20, 1 << 40]), return_inverse=True)
    faces = [weld[row[k][5][:, :4] + starts[i]] for i, (row, k) in enumerate(parts)]
    every = np.concatenate([corners_in_order(np.column_stack([f, row[k][5][:, 4]])) for f, (row, k) in zip(faces, parts)])
    a, b = every.ravel(), np.roll(every, -1, 1).ravel()
    label = np.arange(weld.max() + 1)
    while True:                                   # every corner takes the lowest number among its neighbours, then that one's own
        old = label.copy()
        low = np.minimum(label[a], label[b])
        np.minimum.at(label, label[a], low); np.minimum.at(label, label[b], low)
        label = label[label]; label = label[label]
        if (label == old).all():
            break
    key, count = np.unique(np.minimum(a, b).astype(np.int64) << 32 | np.maximum(a, b), return_counts=True)
    is_open = np.zeros(len(label), bool)
    is_open[label[(key >> 32)[count == 1]]] = True
    p = np.zeros((len(label), 3), np.float32); p[weld] = verts
    lo, hi = np.full((len(label), 3), 1e9, np.float32), np.full((len(label), 3), -1e9, np.float32)
    np.minimum.at(lo, label, p); np.maximum.at(hi, label, p)
    crumb = ~is_open & (np.linalg.norm(hi - lo, axis=1) < largest)
    gone = 0
    for f, (row, k) in zip(faces, parts):
        keep = ~crumb[label[f[:, 0]]]
        gone += int((~keep).sum())
        row[k] = (*row[k][:5], row[k][5][keep])
    print('crumbs', cell, 'faces left out', gone)


def join(work):
    pieces = []
    for part in range(PARTS):
        with open(os.path.join(work, f'rock-{part}.pkl'), 'rb') as f:
            pieces += pickle.load(f)
    for cell in CELLS:
        drop_crumbs(pieces, cell)
    pieces = [(o, [level for level in row if len(level[5])]) for o, row in pieces]
    pieces = [p for p in pieces if p[1]]
    pieces.sort(key=lambda p: (p[0][2], p[0][0], p[0][1]))
    streams = {k: [] for k in ('x', 'y', 'z', 'na', 'nb', 'cave', 'sky', 'base', 'u', 'v', 'uv', 'flip', 'rim', 'to')}
    add = lambda name, a: streams[name].append(np.asarray(a))
    table, nv, nf, nr = [], 0, 0, 0
    for origin, levels in pieces:
        row = []
        for cell, v, n, cave, sky, faces in levels:
            q = np.round((v - np.array(origin)) / cell * FINE).astype(np.int64) + 200
            for k, name in enumerate('xyz'):
                add(name, zigzag(q[:, k]))
            # a direction folded onto a square, 6 bits each way
            o = n / np.abs(n).sum(1, keepdims=True)
            fold = np.where(o[:, 1:2] < 0, (1 - np.abs(o[:, [2, 0]])) * np.where(o[:, [0, 2]] >= 0, 1, -1), o[:, [0, 2]])
            o = np.round((fold * .5 + .5) * 63).astype(np.uint8)
            add('na', np.diff(o[:, 0], prepend=np.uint8(0))); add('nb', np.diff(o[:, 1], prepend=np.uint8(0)))
            add('cave', np.diff(np.round(cave * 15).astype(np.uint8), prepend=np.uint8(0)))
            add('sky', np.diff(np.round(sky * 31).astype(np.uint8), prepend=np.uint8(0)))
            b = faces[:, 0]
            add('base', zigzag(b))
            for k, name in ((1, 'u'), (2, 'v'), (3, 'uv')):
                add(name, zigzag(b - faces[:, k]))
            add('flip', np.diff(faces[:, 4].astype(np.uint8), prepend=np.uint8(0)))
            e = rim(faces)
            add('rim', zigzag(e[:, 0])); add('to', zigzag(e[:, 0] - e[:, 1]))
            row.append([cell, nv, len(v), nf, len(faces), nr, len(e)]); nv += len(v); nf += len(faces); nr += len(e)
        table.append([list(origin), row])
    arrays = {}
    for name, parts in streams.items():
        a = np.concatenate(parts)
        if a.dtype == np.uint8:
            arrays[name] = a
        else:
            arrays[name] = np.concatenate([(a & 255).astype(np.uint8), (a >> 8).astype(np.uint8)])
    path = os.path.join(HERE, '../../public/models/pass-rock.bin')
    pack(path, arrays, {'pieces': table, 'size': SIZE, 'fine': FINE})
    by = {c: 2 * sum(r[4] for _, rows in table for r in rows if r[0] == c) for c in CELLS}
    print('pieces', len(table), 'corners', nv, 'triangles', by, 'rims', nr, 'MB', round(os.path.getsize(path) / 1e6, 2))


if __name__ == '__main__':
    began = time.time()
    join(sys.argv[1]) if sys.argv[2] == 'join' else make(sys.argv[1], int(sys.argv[2]))
    print('seconds', round(time.time() - began))
