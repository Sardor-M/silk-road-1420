"""Sculpts the ibex of the gorge, with the clay tools of tools/finds.
  blender --background --factory-startup --python tools/pass/animals.py      -> public/models/pass-life.bin"""
import os
import sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../finds'))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
from pack import pack  # noqa: E402
from props import Part  # noqa: E402
from sculpt import Sculpt, srgb, wobble  # noqa: E402

EYE = '#14100d'


def legs(s, coat, dark, hoof, high, xs, front, back, thick=1.0, stride=(0, 0)):
    """Four legs with knee and hock. front, back: where they leave the body along z."""
    for x in (1, -1):
        d = stride[0] * x
        s.paint(coat).path([(x * xs, high * .92, front), (x * xs, high * .50, front + .015 + d * .5),
                             (x * xs, high * .09, front + d)], [.062 * thick, .032 * thick, .022 * thick], blend=.05)
        e = -stride[1] * x
        s.path([(x * xs, high * .96, back + .02), (x * xs * 1.06, high * .62, back + .035 + e * .3),
                (x * xs, high * .40, back - .055 + e * .7), (x * xs, high * .09, back - .035 + e)],
               [.095 * thick, .052 * thick, .030 * thick, .022 * thick], blend=.05)
        s.paint(dark)
        for z in (front + d, back - .035 + e):
            s.limb((x * xs, high * .30, z), (x * xs, high * .10, z), .0235 * thick, .0225 * thick, blend=.012)
        s.paint(hoof, .5)
        for z in (front + d, back - .035 + e):
            s.limb((x * xs, high * .075, z), (x * xs, .016, z + .012), .024 * thick, .029 * thick, blend=.006)


def ibex(male=True):
    """A Siberian ibex, standing and looking about. The old male has long ringed horns and a beard."""
    p = Part()
    base, belly, stripe = srgb('#755a3e'), srgb('#cbb491'), srgb('#4a3524')

    def coat(q):
        c = base * (1 + .10 * wobble(q, .10)[:, None])
        low = np.clip((.56 - q[:, 1]) / .12, 0, 1)[:, None] * np.clip(1 - np.abs(q[:, 2]) / .30, 0, 1)[:, None]
        c = c + (belly - c) * low * .8
        back = np.clip(1 - np.abs(q[:, 0]) / .035, 0, 1)[:, None] * np.clip((q[:, 1] - .70) / .05, 0, 1)[:, None]
        return c + (stripe - c) * back * .7
    hair = lambda q: .004 * wobble(q, .022) + .003 * np.sin(q[:, 2] * 120 + 4 * wobble(q, .07))
    s = Sculpt(cell=.0145, tris=3400, blend=.07, soft=.012).paint(coat, .95)
    s.ball((0, .66, -.02), (.150, .175, .36), relief=hair)
    s.ball((0, .69, .22), (.135, .185, .17), relief=hair)
    s.ball((0, .70, -.27), (.135, .165, .15), relief=hair)
    s.limb((0, .76, .28), (0, .98, .42), .115, .078, relief=hair)
    legs(s, coat, '#4a3524', '#211a15', .62, .088, .235, -.27, 1.05, (.03, .05))
    s.paint(stripe).path([(0, .79, -.40), (0, .80, -.47), (0, .74, -.50)], [.030, .022, .010], blend=.02)
    p.clay(s)
    h = Sculpt(cell=.0088, tris=2600, blend=.03, soft=.005).paint(coat, .9)
    h.limb((0, .96, .40), (0, 1.055, .475), .080, .068)
    h.limb((0, 1.06, .48), (0, .985, .650), .063, .038)
    h.ball((0, .972, .662), (.034, .030, .028))
    for x in (1, -1):
        h.paint(coat).path([(x * .052, 1.075, .450), (x * .120, 1.095, .425), (x * .165, 1.075, .420)], [.022, .027, .010], blend=.010)
        n = 13 if male else 7
        a = np.linspace(0, 2.25 if male else .8, n)
        R = .36 if male else .20
        line = [(x * (.026 + .050 * t), 1.105 + R * np.sin(t), .455 - R * (1 - np.cos(t)) * 1.05) for t in a]
        rings = lambda q: -.0045 * np.abs(np.sin((np.arctan2(q[:, 1] - 1.105, q[:, 2] - .455 + R) * R) * 78)) if male else np.zeros(len(q))
        h.paint('#5e5140', .6).path(line, np.linspace(.034 if male else .017, .010 if male else .005, n), blend=.010, relief=rings)
        h.paint('#b98d3c', .15).ball((x * .054, 1.052, .528), (.011, .0115, .0135), blend=.003)
        h.paint(EYE, .1).ball((x * .0625, 1.052, .531), (.0050, .0045, .0090), blend=.0005)
    if male:
        h.paint('#3d2b1d').path([(0, .945, .640), (0, .880, .625), (0, .800, .610)], [.026, .024, .005], blend=.012)
    h.paint(EYE).ball((0, .985, .688), (.020, .012, .006), blend=.004)
    p.clay(h)
    return p


if __name__ == '__main__':
    arrays, table = {}, {}
    for name, part in {'ibex': ibex(), 'doe': ibex(False)}.items():
        m = part.merged()
        size = np.abs(m['pos']).max()
        arrays[name + '-position'] = np.round(m['pos'] / size * 32767).astype(np.int16)
        arrays[name + '-normal'] = np.round(m['nor'] * 127).astype(np.int8)
        arrays[name + '-color'] = np.round(np.clip(m['col'][:, :3], 0, 1) * 255).astype(np.uint8)
        arrays[name + '-index'] = np.asarray(m['idx']).astype(np.uint16)
        table[name] = float(size)
        print(name, len(m['pos']), 'corners', len(m['idx']), 'triangles')
    path = os.path.join(HERE, '../../public/models/pass-life.bin')
    pack(path, arrays, {'sizes': table})
    print('MB', round(os.path.getsize(path) / 1e6, 3))
