"""The finds of the Hungry Steppe. See samarkand.py for how scenes are put together."""
from common import *  # noqa: F403

SAND = '#b89567'


def shade():
    """A tall stone at the left end; its shadow falls toward +X, and the queue sits in it."""
    s, man, dog, dh, b, bh = Part(), Part('man', (-.62, 0, 0)), Part('dog', (.16, 0, 0)), Part('dog-head', (0, 0, 0)), Part('bird', (.84, 0, 0)), Part('bird-head', (0, 0, 0))
    rock = lambda p: srgb('#8d8069') * (1 + .22 * wobble(p, .16) + .12 * wobble(p, .04, 3))[:, None]
    k = Sculpt(cell=.026, tris=2600, blend=.05, soft=.01).paint(rock, .95)
    chip = lambda p: .030 * wobble(p, .30, 2) + .012 * wobble(p, .08, 5)
    k.box((-1.16, .60, 0), (.17, .85, .33), frame(yaw=.06), round=.06, relief=chip).box((-1.14, 1.72, .01), (.14, .68, .27), frame(yaw=-.05, roll=.02), round=.07, relief=chip)
    k.ball((-1.38, .06, .30), (.20, .13, .16), relief=chip).ball((-1.02, .05, -.36), (.16, .10, .15), relief=chip)
    s.clay(k)
    pose = dict(STAND, feet=[(.055, .06, .02), (-.055, .06, .02)], knees=[(.06, .50, .04), (-.06, .50, .04)], grip=(.15, .15))
    person(man, frame((-.62, 0, .02)), pose, [(.175, .80, .05), (-.175, .80, .05)], [(.205, 1.05, .0), (-.205, 1.05, .0)], coat='#6d5a8c', trim='#d9bd72', sash='#a4492c', hat='turban', hat_color='#e9e0cb', beard=HAIR, skin=1, look=(.05, .04), skirt=.20, tris=(3000, 2600), seed=12)
    m = frame((.16, 0, .02), yaw=.12)
    dh.pivot = tuple(at(m, 0, .46, .06))
    wild.sitting_dog(dog, m, dh, lambda p: srgb('#c49a63') + (srgb('#efe3cc') - srgb('#c49a63')) * (wobble(p, .15, 3) > .3)[:, None], 1)
    m = frame((.84, 0, .02), yaw=.20, scale=1.25)
    b.pivot, bh.pivot = tuple(at(m, 0, 0, 0)), tuple(at(m, 0, .13, .056))
    zoo.hoopoe(b, m, bh)
    wild.lizard(s, frame((1.36, .002, .02), yaw=.45, scale=1.15))
    return [s, man, dog, dh, b, bh]


def sentries():
    s, turned = Part(), Part('five', (.10, .10, .20))
    parts = [s, turned]
    dirt = lambda p: srgb('#9c7e59') * (1 + .16 * wobble(p, .07) + .10 * wobble(p, .025, 4))[:, None]
    k = Sculpt(cell=.022, tris=1700, blend=.07).paint(dirt, .97)
    k.ball((0, -.06, 0), (.80, .17, .48), relief=lambda p: .012 * wobble(p, .09)).ball((.10, -.02, .16), (.30, .13, .22), relief=lambda p: .010 * wobble(p, .07))
    k.paint('#3a2a1c').cut_ball((-.24, .085, .22), (.075, .10, .070), .02).cut_ball((.46, .07, .18), (.065, .09, .060), .02)
    s.clay(k)
    for x, z in ((-.24, .22), (.46, .18)):      # the ways down
        spin(s, [(.066, .0), (.0001, -.01)], '#1d140d', .95, frame((x, .052, z)), 16)
    for i, (x, y, z, yaw, size, fat) in enumerate([(-.50, .075, -.04, -1.9, 1.05, 1.05), (-.16, .100, -.16, -.75, .98, .95), (.20, .100, -.18, .9, 1.08, 1.0), (.56, .060, -.05, 2.1, .95, 1.12), (.10, .108, .20, 0, 1.12, 1.15)]):
        m = frame((x, y, z), yaw=yaw, scale=size)
        name = ('one', 'two', 'three', 'four', 'five-head')[i]
        h = Part(name, tuple(at(m, 0, .195, .006)))
        wild.souslik(turned if i == 4 else s, m, h, fat)
        parts.append(h)
    return parts


def slipper():
    s, b, h = Part(), Part('jerboa', (0, .02, -.05)), Part('jerboa-head', (0, .1, -.05))
    k = Sculpt(cell=.0095, tris=2300, blend=.03)
    k.dress('slipper', lambda p: (.5 + (p[:, 2] - .03) / .42, .5 + p[:, 0] / .15), .75).limb((0, .062, -.110), (0, .056, .02), .066, .064).limb((0, .054, .02), (0, .040, .160), .062, .036)
    k.path([(0, .040, .160), (0, .050, .215), (0, .096, .232), (0, .112, .205)], [.030, .018, .010, .007], blend=.02)
    k.cut_ball((0, .135, -.070), (.050, .098, .088), .008)
    k.paint('#4a3222', .8).ball((0, .010, .02), (.062, .014, .185), blend=.003)
    M = frame((0, 0, 0), yaw=.55, scale=1.2)
    s.clay(k, M)
    m = M @ frame((0, .062, -.070), pitch=.02, scale=1.18)
    b.pivot, h.pivot = tuple(at(m, 0, 0, 0)), tuple(at(m, 0, .075, .004))
    wild.jerboa(b, m, h)
    tail = [at(M, *p) for p in ((.01, .085, -.150), (.02, .125, -.178), (.05, .10, -.24), (.10, .035, -.30), (.17, .010, -.34))]      # it does not quite fit
    s.tube(tail, [.0035, .0033, .0030, .0028, .0026], '#c9a272', segs=5)
    s.clay(Sculpt(cell=.006, tris=260, blend=.006).paint('#2a211a').limb(tail[-1], tail[-1] + V(.045, .006, -.012), .009, .011).paint('#f2ecde').ball(tuple(tail[-1] + V(.066, .007, -.017)), (.012, .009, .009)))
    for i in range(6):      # one bare foot, hopping away
        p = frame((-.30 - i * .50, .0, -.22 - i * .16 + .03 * (i % 2)), yaw=-1.90)
        for x, z, rx, rz in ((0, -.055, .030, .034), (.006, .0, .026, .050), (.002, .055, .040, .034), (.028, .100, .013, .015), (.006, .106, .010, .013), (-.012, .102, .009, .012), (-.027, .094, .008, .010)):
            s.turned([(1, .0015), (.0001, .0025)], '#8f7f68', .95, 12, p @ frame((x, 0, z)) @ np.diag([rx, 1, rz, 1]))
    return [s, b, h]


def sand():
    s, man, flow = Part(), Part('man', (0, .3, -.1)), Part('man-flow', (0, 0, 0))
    grit = lambda p: srgb(SAND) * (1 + .08 * wobble(p, .05) + .06 * wobble(p, .015, 3))[:, None]
    k = Sculpt(cell=.020, tris=1500, blend=.08).paint(grit, .97)
    k.cone((.14, -.04, .80), (.14, .24, .80), .38, .04, blend=.10, relief=lambda p: .006 * wobble(p, .06)).ball((-.62, -.02, .62), (.34, .16, .30)).ball((.36, -.05, .86), (.36, .10, .28))
    s.clay(k)
    stone = Sculpt(cell=.024, tris=700, blend=.05).paint(lambda p: srgb('#8d8069') * (1 + .2 * wobble(p, .1))[:, None], .95).box((0, .20, -.12), (.34, .22, .26), round=.09, relief=lambda p: .02 * wobble(p, .2))
    s.clay(stone)
    pose = dict(SIT, chest=(0, .84, .02), head=(0, 1.115, .09), knees=[(.17, .49, .34), (-.17, .49, .34)], feet=[(.20, .07, .40), (-.21, .07, .44)], grip=(.8, .8))
    person(man, frame(), pose, [(.19, .94, .48), (.03, .92, .46)], [(.30, .86, .22), (-.28, .82, .20)], coat='#3f6a5a', trim='#e0c27a', sash='#a43f2c', trousers='#cfc0a0', boots='#b98560', hat='turban', hat_color='#d8c7a2', beard=GREY, skin=0, look=(.16, -.36), tris=(3200, 2700), seed=15)
    boot(man, frame((.155, .91, .60), yaw=.2, pitch=.12) @ frame(pitch=math.pi) @ frame((0, -.17, .04)), '#7a4426')
    boot(s, frame((-.60, .125, .60), yaw=.9, roll=.10), '#7a4426')
    flow.pivot = (.155, .74, .66)
    flow.tube([(.155, .755, .655), (.15, .58, .69), (.145, .40, .72), (.14, .20, .75)], [.020, .014, .013, .020], grit, .97, 7)
    return [s, man, flow]


SCENES = dict(shade=shade, sentries=sentries, slipper=slipper, sand=sand)
