"""Builds the camel, its tack and its rider.

    blender --background --python tools/camel/build.py -- [stage ...]

Stages: body, bake (slow; DRAFT=1 halves the size), paint, tack, rider, wool, herd, export (default: all). Each keeps its result in a cache folder, so one can be redone alone.
"""
import os
import pickle
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import numpy as np
import anatomy
import coat
import glb
import hand
import paint
import patterns
import rider
import rig
import surface
import tack
import wool
from sdf import F, normals, smoothstep as ss

OUT = os.path.join(HERE, '../../public/models')
CACHE = os.path.join(HERE, '.cache')
os.makedirs(CACHE, exist_ok=True)


def keep(name, value=None):
    path = os.path.join(CACHE, name + '.pkl')
    if value is not None:
        pickle.dump(value, open(path, 'wb'))
        return value
    return pickle.load(open(path, 'rb'))


EYE_UV, LID_UV, HEAD_SIZE = (0.507, 0.938, 0.024), (0.540, 0.938, 0.024), 0.92   # places in the 2:1 body atlas


def ball(centre, axis_out, r, rings, segs, span=np.pi):
    """Part of a sphere whose pole looks along axis_out. Returns points, normals, triangles, polar angles."""
    a = np.asarray(axis_out, F)
    a = a / np.linalg.norm(a)
    e = np.cross(a, [0, 1, 0]); e /= np.linalg.norm(e)
    g = np.cross(e, a)
    th, ph = np.meshgrid(np.linspace(0, span, rings), np.linspace(0, 2 * np.pi, segs, endpoint=False), indexing='ij')
    d = np.cos(th)[..., None] * a + np.sin(th)[..., None] * (np.cos(ph)[..., None] * e + np.sin(ph)[..., None] * g)
    i, j = np.meshgrid(np.arange(rings - 1), np.arange(segs), indexing='ij')
    v = lambda i, j: i * segs + j % segs
    t = np.concatenate([np.stack([v(i, j), v(i + 1, j + 1), v(i + 1, j)], -1).reshape(-1, 3), np.stack([v(i, j), v(i, j + 1), v(i + 1, j + 1)], -1).reshape(-1, 3)])
    d = d.reshape(-1, 3).astype(F)
    return centre + d * r, d, t, np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), th], -1).reshape(-1, 3)


def eyes():
    """Eyeballs and heavy upper lids. The lid is a cap that turns about the eye's long axis."""
    parts, lashes = [], []
    for side, s in (('L', 1), ('R', -1)):
        c = anatomy.from_head(anatomy.EYE * np.array([s, 1, 1], F))
        out = anatomy.from_head(np.array([[s * 1.0, -0.02, 0.32]], F))[0] - anatomy.HEAD_AT
        p, n, t, k = ball(c, out, anatomy.EYE_R, 11, 20, 2.0)
        rad = k[:, 2] / 2.0 * 0.5
        flat = np.stack([np.cos(np.arctan2(k[:, 1], k[:, 0])), np.sin(np.arctan2(k[:, 1], k[:, 0]))], 1) * rad[:, None] + 0.5
        parts.append(dict(pos=p, nor=n, index=t, uv=np.array(EYE_UV[:2]) + flat * np.array([EYE_UV[2], EYE_UV[2] * 2]), weights=rig.only(len(p), 'head')))
        up = anatomy.from_head(np.array([[s * 0.55, 1.0, 0.10]], F))[0] - anatomy.HEAD_AT
        p, n, t, k = ball(c, up, anatomy.EYE_R * 1.10, 9, 20, 1.52)
        flat = np.stack([(np.arctan2(k[:, 1], k[:, 0]) / 6.2832) % 1, 1 - k[:, 2] / 1.52], 1)
        parts.append(dict(pos=p, nor=n, index=t, uv=np.array(LID_UV[:2]) + flat * np.array([LID_UV[2], LID_UV[2] * 2]), weights=rig.only(len(p), f'lid{side}')))
        up /= np.linalg.norm(up)
        out = out - up * (out @ up)
        lashes.append(wool.lashes(c, out / np.linalg.norm(out), up, f'lid{side}'))
    return join(parts), wool.merge(lashes)


def join(parts):
    out, base = {}, 0
    index = []
    for q in parts:
        index.append(q['index'] + base)
        base += len(q['pos'])
    for k in ('pos', 'nor', 'uv', 'weights', 'color'):
        if k in parts[0]:
            out[k] = np.concatenate([q[k] for q in parts])
    out['index'] = np.concatenate(index)
    return out


def head_detail(p):
    q = anatomy.to_head(p)
    on = ss(0.0, 0.08, q[:, 2]) * (p[:, 2] > 1.35) * (p[:, 1] > 1.7)
    ear = (np.abs(q[:, 0]) > 0.05) * (q[:, 1] > 0.045) * (p[:, 2] > 1.35)
    toes = ss(0.2, 0.1, p[:, 1])
    return np.clip(0.80 * on + 0.35 * on * ss(0.32, 0.40, q[:, 2]) + 0.6 * ear + 0.35 * toes, 0, 1)


def body():
    p, t, n = surface.sculpt(anatomy.body, anatomy.BOUNDS, 0.0055, 27000, head_detail)
    c = p[t].mean(1)
    is_head = (c[:, 2] > 1.34) & (c[:, 1] > 1.72)
    pick, tri, uv = surface.unwrap(p, t, [(~is_head, (0, 0, 1)), (is_head, (0, 0, 1))])
    # two squares side by side: body left, head right with a strip kept for the eyes
    on_head = np.zeros(len(uv), bool)
    on_head[tri[is_head].ravel()] = True
    uv = np.where(on_head[:, None], uv * np.array([HEAD_SIZE / 2, HEAD_SIZE]) + np.array([0.502, 0.002]), uv * np.array([0.497, 0.995]) + 0.001).astype(F)
    keep('body', dict(p=p[pick], n=n[pick], t=tri, uv=uv))
    # a coarser skin for the shells and for the caravan
    p, t, n = surface.sculpt(anatomy.body, anatomy.BOUNDS, 0.012, 9000)
    pick, tri, uv = surface.unwrap(p, t, [(np.ones(len(t), bool), (0, 0, 1))], margin=0.002)
    keep('coarse', dict(p=p[pick], n=n[pick], t=tri, uv=uv))


def bake():
    m = keep('body')
    size = 1024 if os.environ.get('DRAFT') else 2048
    keep('maps', surface.bake(anatomy.body, m['p'], m['n'], m['uv'], m['t'], size * 2, size, coat.color, coat.roughness, coat.micro))


def paint_maps():
    col, nor, orm = keep('maps')
    h, w = col.shape[:2]
    # eyes: wet, dark brown, with a wide pupil
    x0, y0, s = int(EYE_UV[0] * w), int(EYE_UV[1] * h), int(EYE_UV[2] * w)
    Y, X = np.meshgrid(np.linspace(-1, 1, s), np.linspace(-1, 1, s), indexing='ij')
    d = np.hypot(X, Y)
    ang = np.arctan2(Y, X)
    iris = np.array([0.30, 0.16, 0.07]) * (0.75 + 0.35 * np.sin(ang * 23 + 3 * np.sin(ang * 7)))[..., None]
    pupil = ss(0.40, 0.30, np.hypot(X * 0.8, Y * 1.5))[..., None]
    white = ss(0.60, 0.72, d)[..., None]
    eye = (iris * (1 - 0.75 * ss(0.45, 0.62, d)[..., None])) * (1 - white) + np.array([0.23, 0.15, 0.11]) * white
    pad = 8
    col[y0 - pad:y0 + s + pad, x0 - pad:x0 + s + pad] = [0.2, 0.13, 0.1]
    col[y0:y0 + s, x0:x0 + s] = eye * (1 - pupil) + 0.012 * pupil
    nor[y0 - pad:y0 + s + pad, x0 - pad:x0 + s + pad] = [0.5, 0.5, 1]
    orm[y0 - pad:y0 + s + pad, x0 - pad:x0 + s + pad] = [1, 0.06, 0]
    x0, y0, sx, sy = int(LID_UV[0] * w), int(LID_UV[1] * h), int(LID_UV[2] * w), int(LID_UV[2] * 2 * h)
    V = np.linspace(0, 1, sy)[:, None]
    fold = 0.8 * (1 - 0.6 * ss(0.12, 0.0, V)) * (0.96 + 0.08 * np.sin(V * 60) * ss(0.5, 0.1, V))
    lid = np.broadcast_to((fold * coat.DARK)[:, None], (sy, sx, 3))
    col[y0 - 8:y0 + sy + 8, x0 - 8:x0 + sx + 8] = coat.DARK * 0.7
    col[y0:y0 + sy, x0:x0 + sx] = lid
    nor[y0 - 8:y0 + sy + 8, x0 - 8:x0 + sx + 8] = [0.5, 0.5, 1]
    orm[y0 - 8:y0 + sy + 8, x0 - 8:x0 + sx + 8] = [1, 0.7, 0]
    surface.save_image(f'{OUT}/camel-color.webp', col, 86)
    surface.save_image(f'{OUT}/camel-normal.webp', nor, 86)
    surface.save_image(f'{OUT}/camel-orm.webp', orm[::2, ::2], 80)
    surface.save_image(f'{OUT}/camel-locks.webp', paint.lock_atlas(), 86)
    surface.save_image(f'{OUT}/camel-fuzz.webp', paint.strand_tile(), 90)


def dress():
    keep('tack', tack.build())
    col, nor, orm = patterns.build()
    surface.save_image(f'{OUT}/camel-tack.webp', col, 86)
    surface.save_image(f'{OUT}/camel-tack-normal.webp', nor[::2, ::2], 84)
    surface.save_image(f'{OUT}/camel-tack-orm.webp', orm[::4, ::4], 84)


def person():
    p, t, n = surface.sculpt(rider.figure, rider.FIGURE_BOX, 0.008, 9000, lambda p: 0.6 * ss(2.36, 2.44, p[:, 1]), mirror=False)
    fp, ft, fuv = surface.unwrap(p, t, [(np.ones(len(t), bool), (0, 0, 1))])
    a = dict(p=p[fp], n=n[fp], t=ft, uv=fuv * np.array([0.50, 0.99], F) + 0.003)
    # one hand is painted; the other is its mirror image and shares the picture
    p, t, n = surface.sculpt(hand.field, hand.BOX, 0.0021, 15000, lambda p: 0.8 * ~hand.is_sleeve(p))
    t = t[p[t].mean(1)[:, 0] > 0]
    used, t = np.unique(t, return_inverse=True)
    p, n, t = p[used], n[used], t.reshape(-1, 3)
    cloth = hand.is_sleeve(p[t].mean(1))
    hp, ht, huv = surface.unwrap(p, t, [(~cloth, (0, 0.355, 0.645)), (cloth, (0, 0, 0.345))], margin=0.016)
    b = dict(p=p[hp], n=n[hp], t=ht, uv=huv * np.array([0.735, 0.99], F) + np.array([0.514, 0.003], F))
    w, h = 2048, 1024
    one = surface.bake(rider.figure, a['p'], a['n'], a['uv'], a['t'], w, h, rider.color, rider.roughness, rider.quilting)
    two = surface.bake(hand.field, b['p'], b['n'], b['uv'], b['t'], w, h, lambda p: hand.color(p, rider.stripes, rider.C['lining']), hand.roughness, hand.relief, snap=0.003, eps=0.0005)
    cut = int(w * 0.5085)
    for name, x, y, q in zip(('', '-normal', '-orm'), one, two, (86, 84, 80)):
        img = np.concatenate([x[:, :cut], y[:, cut:]], 1)
        surface.save_image(f'{OUT}/camel-rider{name}.webp', img if name != '-orm' else img[::2, ::2], q)
    keep('rider', dict(figure=dict(pos=a['p'], nor=a['n'], uv=a['uv'], index=a['t'], weights=rider.weights(a['p'])),
                       hands=join([dict(pos=b['p'] * side, nor=b['n'] * side, uv=b['uv'], index=b['t'][:, ::s], weights=hand.weights(b['p'] * side))
                                   for s, side in ((1, np.array([1, 1, 1], F)), (-1, np.array([-1, 1, 1], F)))])))


def grow():
    m, c = keep('body'), keep('coarse')
    free = tack.clearance(keep('tack')['pos'])
    keep('locks', wool.locks(anatomy.body, m['p'], m['n'], m['t'], 14000, free))
    # metres per unit of the coarse atlas, so hairs have one size everywhere
    a = c['p'][c['t']]; b = c['uv'][c['t']]
    world = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1).sum()
    e1, e2 = b[:, 1] - b[:, 0], b[:, 2] - b[:, 0]
    scale = np.sqrt(world / np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum())
    keep('fuzz', wool.fuzz_base(c['p'], c['n'], c['t'], c['uv'] * scale, free))


def lighten():
    """The caravan's camels: same bones and pictures, about an eighth of the triangles."""
    m = keep('body')
    p, t, uv = surface.thin(m['p'], m['t'], m['uv'], 8000)
    free = tack.clearance(keep('tack')['pos'])
    keep('herd', dict(skin=dict(p=p, t=t, uv=uv), locks=wool.locks(anatomy.body, m['p'], m['n'], m['t'], 2300, free, seed=5, wide=2.1), **tack.herd()))
    who = keep('rider')
    for name, count in (('figure', 5000), ('hands', 3000)):
        q = who[name]
        p, t, uv = surface.thin(q['pos'], q['index'], q['uv'], count)
        near = surface.nearest(p, q['pos'])
        keep(f'herd-{name}', dict(pos=p, nor=q['nor'][near], uv=uv, index=t, weights=q['weights'][near]))


def export():
    m, h = keep('body'), keep('herd')
    dressed = lambda p, uv, t: dict(pos=p, nor=normals(anatomy.body, p, 0.004), uv=uv, index=t, weights=rig.skin_weights(p))
    balls, lashes = eyes()
    glb.write(f'{OUT}/camel.glb', {'body': join([dressed(m['p'], m['uv'], m['t']), balls]), 'locks': wool.merge([keep('locks'), lashes]), 'fuzz': keep('fuzz'), 'tack': keep('tack'), **keep('rider')})
    glb.write(f'{OUT}/camel-herd.glb', {'body': join([dressed(h['skin']['p'], h['skin']['uv'], h['skin']['t']), balls]), 'locks': h['locks'],
                                        **{k: h[k] for k in ('halter', 'cloth', 'bales', 'seat')}, 'figure': keep('herd-figure'), 'hands': keep('herd-hands')})


STAGES = {'body': body, 'bake': bake, 'paint': paint_maps, 'tack': dress, 'rider': person, 'wool': grow, 'herd': lighten, 'export': export}
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    chosen = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(STAGES)
    for s in chosen:
        t0 = time.time()
        STAGES[s]()
        print(f'[{s}] {time.time() - t0:.1f} s')
