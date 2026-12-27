"""The animals on four legs, and the lizard and the insects. +Z is forward, feet at y = 0, metres."""
import math

import numpy as np

from rig import BEAST, BIRD, EYE, Clay, Model, V, blend, srgb
from sculpt import wobble


# this roughness tells src/nature/animals/material.js to curl the hair
WOOL = 1.0


def beast(share, name, joints, thick, coat, make_body, make_head, hoof, hair, cell, tris=6500):
    """
    joints: chest, neck, head, tail and brush as (y, z); arm, shin, hoof, thigh, shank, heel as (x, y, z).
    thick: radii down the front leg and down the hind leg.
    """
    pivots = dict(
        hips=(0, joints['thigh'][1], joints['thigh'][2]), **{k: (0, *joints[k]) for k in ('chest', 'neck', 'head', 'tail', 'brush')},
    )
    ears = joints['ear']
    for L, x in (('L', 1), ('R', -1)):
        pivots['ear' + L] = (x * ears[0], ears[1], ears[2])
        for k in ('arm', 'shin', 'hoof', 'thigh', 'shank', 'heel'):
            a = joints[k]
            pivots[k + L] = (x * a[0], a[1], a[2])
    m = Model(BEAST, pivots)
    size = joints['chest'][0]
    b = Clay(BEAST, joint=.05 * size, cell=cell, tris=tris, blend=.10 * size, soft=.008)
    make_body(b)
    front, back = thick
    for L, x in (('L', 1), ('R', -1)):
        arm, shin, foot = (V(*pivots[k + L]) for k in ('arm', 'shin', 'hoof'))
        toe = V(foot[0], hoof[0], foot[2] + hoof[2])
        b.paint(coat, .9).hair(hair * .5)
        b.on('arm' + L).path([arm, (arm + shin) / 2 + V(0, 0, -.010 * size), shin], front[:3], blend=.07 * size)
        b.hair(hair * .2).on('shin' + L).path([shin, (shin + foot) / 2, foot], [front[2] * 1.12, front[3], front[4]], blend=.02 * size)
        b.on('hoof' + L).limb(foot, toe, front[4] * 1.06, front[4] * .92, blend=.02 * size)
        thigh, shank, heel = (V(*pivots[k + L]) for k in ('thigh', 'shank', 'heel'))
        b.hair(hair * .6).on('thigh' + L).path([thigh, (thigh + shank) / 2 + V(0, 0, .02 * size), shank], back[:3], blend=.10 * size)
        b.hair(hair * .3).on('shank' + L).path(
            [shank, (shank + heel) / 2 + V(0, 0, -.012 * size), heel], [back[2], back[3], back[4]], blend=.04 * size,
        )
        end = V(heel[0], hoof[0], heel[2] + hoof[3])
        b.hair(hair * .15).on('heel' + L).path([heel, (heel + end) / 2, end], [back[4] * 1.12, back[5], back[5] * 1.05], blend=.02 * size)
        b.hair(0)
        for bone, at in (('hoof' + L, toe), ('heel' + L, end)):
            hoof[1](b.on(bone), at, x)
    m.clay(b, share=share)
    make_head(m, share)
    return m


def cloven(r, tint):
    def make(b, at, _):
        b.paint(tint, .5)
        for q in (-1, 1):
            b.path([at + V(q * r * .42, r * .2, 0), at + V(q * r * .45, -at[1] + r * .32, r * .62)], [r * .62, r * .55], blend=.004)
    return make


def round_hoof(r, tint):
    return lambda b, at, _: b.paint(tint, .5).path(
        [at + V(0, r * .3, 0), at + V(0, -at[1] + r * .5, r * .42)], [r * .82, r * 1.12], blend=.006,
    )


def paw(r, tint):
    def make(b, at, _):
        b.paint(tint, .85).ball((at[0], r * .62, at[2] + r * .75), (r * 1.0, r * .62, r * 1.35), blend=r * .5)
        for q in (-1.05, -.36, .36, 1.05):
            b.ball((at[0] + q * r * .62, r * .48, at[2] + r * (1.95 - .22 * abs(q))), (r * .33, r * .42, r * .52), blend=r * .14)
    return make


def face(m, share, coat, points, radii, eye, eye_r, eye_c, nose, ears, cell, tris, hair, extra=None, slit=None, joint=.03, aim=0.0):
    """points and radii: neck, back of the skull, brow, muzzle. ears: (points, radii, inner colour), for the left side.
    eye: a point inside the head from which the left eye is found; aim: 0 looks sideways, 1.57 ahead.
    """
    h = Clay(BEAST, joint=joint, cell=cell, tris=tris, blend=radii[1] * .42, soft=min(.003, cell * .4)).paint(coat, .9)
    p = [V(*q) for q in points]
    h.hair(hair).on('neck').limb(p[0], p[1] * .55 + p[0] * .45, radii[0], radii[1] * 1.02, blend=radii[1])
    h.hair(hair * .35).on('head').ball(p[1], radii[1])
    h.limb(p[1], p[2], radii[1] * .92, radii[2]).limb(p[2], p[3], radii[2], radii[3])
    h.hair(0)
    for x, L in ((1, 'L'), (-1, 'R')):
        s = V(x, 1, 1)
        e = V(*eye) * s
        h.on('head').paint(coat, .9).ball(e + V(-x * eye_r * 1.1, eye_r * .9, 0), (eye_r * 1.2, eye_r * .8, eye_r * 1.7), blend=eye_r)
        pts, rs, inner = ears
        pts = [V(*q) * s for q in pts]
        h.on('ear' + L).paint(coat, .9).hair(hair * .3).path(pts, rs, blend=rs[0] * .5)
        if inner:
            h.paint(inner, .8).path(
                [q + V(0, 0, rs[1] * .55) for q in pts[:-1]] + [pts[-1] * .75 + pts[-2] * .25 + V(0, 0, rs[1] * .4)],
                [r * .55 for r in rs], blend=.003,
            )
        h.hair(0)
    h.on('head')
    nose(h)
    if extra:
        extra(h)
    for x in (1, -1):
        # the eye sits on the skin, wherever the shapes above have put it
        way = V(x * math.cos(aim), 0, math.sin(aim))
        at = V(0, *eye[1:]) + way * .2
        for _ in range(30):
            at -= way * h.field(at[None])[0] * .9
        out = h.gradient(at[None], eye_r * .6)[0][0] + V(0, 0, .25)
        m.eye('head', at - out * eye_r * .25, out, (eye_r * 1.0, eye_r * 1.25, eye_r * .75), eye_c, pupil=slit or (.55, .55), share=share)
    m.clay(h, share=share)


def sheep(share):
    """The fat-tailed sheep of the steppe: dirty cream wool, dark below, a bare dark face and hanging ears."""
    near = share == 1
    # the copy seen from far away has no fur, so its body is as thick as the fleece
    grown = 1 if near else 1.07
    curls = (lambda p: -.011 * np.abs(wobble(p, .052)) ** .7) if near else None

    def wool(p):
        fleece = blend('#a88d69', '#cbb794', .55 + .5 * wobble(p, .38))
        dirt = np.clip((.50 + .03 * wobble(p, .12) - p[:, 1]) / .16, 0, 1)[:, None]
        return fleece * (1 - dirt) + fleece * srgb('#ab8a68') * dirt

    dark = lambda p: blend('#2b1f18', '#5f4836', .32 + .5 * wobble(p, .05) + np.clip((p[:, 2] - .62) * 5, 0, .4))

    def body(b):
        ball = lambda at, r: b.ball(at, tuple(v * grown for v in r), relief=curls)
        b.paint(wool, WOOL).hair(.021)
        b.on('hips')
        ball((0, .565, -.25), (.168, .182, .235))
        ball((0, .545, -.02), (.172, .188, .29))
        b.on('chest')
        ball((0, .56, .21), (.158, .195, .20))
        for L, x in (('L', 1), ('R', -1)):
            b.on('thigh' + L)
            ball((x * .098, .490, -.262), (.088, .135, .128))
            b.on('arm' + L)
            ball((x * .098, .500, .228), (.068, .110, .088))
        b.on('neck').limb((0, .60, .32), (0, .812, .458), .118 * grown, .084 * grown, relief=curls)
        b.on('tail')
        for x in (-.062, .062):
            ball((x, .490, -.475), (.092, .150, .090))
        b.on('brush').ball((0, .365, -.505), (.034, .070, .032), relief=curls)

    joints = dict(
        chest=(.60, .10), neck=(.64, .32), head=(.845, .47), tail=(.60, -.44), brush=(.42, -.50), arm=(.095, .50, .235),
        shin=(.092, .275, .245), hoof=(.090, .105, .240), thigh=(.100, .50, -.255), shank=(.108, .345, -.200),
        heel=(.100, .230, -.300), ear=(.055, .885, .455),
    )

    def nose(h):
        for x in (1, -1):
            h.paint('#150f0c', .4).ball((x * .013, .787, .711), (.0065, .005, .006), blend=.002)
        h.paint('#5a4636').path([(.023, .764, .699), (0, .758, .709), (-.023, .764, .699)], .0035, blend=.001)
        # the arched nose of the breed
        h.paint(dark).path([(0, .880, .550), (0, .850, .630), (0, .798, .696)], [.022, .023, .015], blend=.02)

    def poll(h):
        h.paint(wool, WOOL).hair(.018).ball((0, .916, .456), (.048, .030, .052), relief=curls)
        h.on('neck').limb((0, .68, .405), (0, .815, .455), .104 * grown, .078 * grown, relief=curls)

    def head(m, share):
        face(
            m, share, dark, [(0, .74, .43), (0, .862, .485), (0, .835, .590), (0, .778, .690)], [.080, .064, .046, .027],
            (.050, .862, .560), .0112, '#9a7433', nose,
            ([(.055, .885, .455), (.118, .845, .452), (.142, .765, .470)], [.017, .030, .014], '#7a5747'), .0085, 3400, .008,
            poll, slit=(.30, .75),
        )

    return beast(
        share, 'sheep', joints, ([.058, .044, .031, .023, .024], [.085, .066, .044, .030, .028, .023]), dark, body, head,
        (.055, cloven(.026, '#1c1613'), .018, .020), .0, .0125 if near else .0145, 8500 if near else 6500,
    )


def goat(share):
    coat = lambda p: blend('#4a3426', '#d9d0c2', .5 + 2.4 * (wobble(p, .34, 1.4) + .12))
    shag = lambda p: .005 * np.sin(p[:, 0] * 90 + p[:, 2] * 70 + 3 * np.sin(p[:, 1] * 22)) * np.clip((.62 - p[:, 1]) / .2, 0, 1)

    def body(b):
        b.paint(coat, .95).hair(.022)
        b.on('hips').ball((0, .555, -.20), (.135, .165, .22), relief=shag).ball((0, .545, .00), (.150, .175, .26), relief=shag)
        b.on('chest').ball((0, .565, .20), (.125, .170, .17), relief=shag)
        b.on('neck').limb((0, .63, .28), (0, .82, .40), .092, .064, relief=shag)
        b.on('tail').path([(0, .665, -.36), (0, .735, -.415)], [.032, .024], blend=.02)
        b.on('brush').limb((0, .735, -.415), (0, .735, -.455), .024, .010)
    joints = dict(chest=(.60, .08), neck=(.64, .27), head=(.875, .425), tail=(.66, -.34), brush=(.735, -.41), arm=(.085, .50, .215),
        shin=(.086, .285, .230), hoof=(.086, .105, .222),
                  thigh=(.090, .53, -.235), shank=(.098, .350, -.190), heel=(.094, .235, -.292), ear=(.048, .915, .435))

    def horns(h):
        ring = lambda p: .0022 * np.sin(p[:, 1] * 260 - p[:, 2] * 260)
        for x in (1, -1):
            h.paint('#5c5044', .55).path(
                [(x * .024, .945, .440), (x * .038, 1.035, .405), (x * .066, 1.105, .325), (x * .098, 1.110, .235)],
                [.021, .018, .013, .004], blend=.008, relief=ring,
            )
        h.paint('#cfc4b2').hair(.03).path([(0, .805, .605), (0, .750, .598), (0, .700, .606)], [.019, .016, .004], blend=.012).hair(0)
    return beast(share, 'goat', joints, ([.058, .040, .030, .021, .022], [.092, .072, .042, .027, .026, .021]), coat, body,
                 lambda m, share: face(m, share, coat, [(0, .79, .385), (0, .900, .455), (0, .875, .550), (0, .835, .625)], [.068, .061,
                     .046, .031], (.045, .900, .510), .0125, '#c9a24c',
                                       lambda h: [
                                           h.paint('#2a1a14', .4).ball(
                                               (x * .013, .845, .652), (.006, .0045, .005), blend=.003,
                                           ) for x in (1, -1)
                                       ]
                                       + [h.path([(.024, .822, .638), (0, .817, .652), (-.024, .822, .638)], .0028, blend=.001)],
                                       ([(.048, .915, .435), (.112, .890, .425), (.152, .835, .432)], [.019, .025, .010], '#8d6a55'),
                                           .0085, 3200, .008, horns, slit=(.28, .80)),
                 (.052, cloven(.024, '#2a201a'), .015, .018), .022, .0130)


def donkey(share):
    def coat(p):
        low = np.clip((.62 - p[:, 1]) / .12, 0, 1) * (np.abs(p[:, 0]) < .20) * (p[:, 1] > .50) * (np.abs(p[:, 2]) < .42)
        cross = np.exp(-(p[:, 0] / .015) ** 2) * (p[:, 1] > .88) * (p[:, 2] < .5) + np.exp(
            -((p[:, 2] - .235) / .018) ** 2
        ) * (p[:, 1] > .72) * (p[:, 1] < 1.1)
        return blend('#827669', '#d6cdbd', low) * (1 - .62 * np.clip(cross, 0, 1))[:, None] * (1 + .06 * wobble(p, .06))[:, None]
    grain = lambda p: .003 * wobble(p, .05)

    def body(b):
        b.paint(coat, .95).hair(.012)
        b.on('hips').ball((0, .835, -.30), (.180, .205, .215), relief=grain).ball((0, .785, -.05), (.205, .225, .34), relief=grain)
        b.on('chest').ball((0, .805, .25), (.172, .222, .22), relief=grain)
        b.on('neck').limb((0, .89, .37), (0, 1.12, .575), .150, .100)
        b.paint('#332b25', .95).hair(.05).path([(0, 1.005, .330), (0, 1.115, .425), (0, 1.235, .545)], [.022, .026, .022], blend=.010)
        b.paint(coat, .95).hair(.006).on('tail').path([(0, .905, -.485), (0, .74, -.550)], [.032, .021], blend=.02)
        b.on('brush').limb((0, .74, -.550), (0, .52, -.555), .019, .017).paint('#2f2823').hair(.05).ball(
            (0, .43, -.555), (.028, .090, .028), blend=.015,
        )
    joints = dict(chest=(.86, .08), neck=(.90, .36), head=(1.19, .615), tail=(.90, -.47), brush=(.73, -.55), arm=(.110, .72, .31),
        shin=(.112, .415, .335), hoof=(.112, .165, .330),
                  thigh=(.115, .78, -.335), shank=(.128, .530, -.285), heel=(.122, .365, -.425), ear=(.052, 1.255, .615))

    def soft(h):
        h.paint('#e0d9cc').ball((0, 1.000, .915), (.057, .053, .055), blend=.03)
        h.paint('#3b322c').path([(.036, .980, .945), (0, .970, .966), (-.036, .980, .945)], .0042, blend=.001)
        for x in (1, -1):
            h.paint('#2b2420').ball((x * .028, 1.014, .957), (.011, .014, .010), blend=.006)
    return beast(share, 'donkey', joints, ([.088, .066, .047, .032, .034], [.130, .098, .064, .042, .043, .032]), coat, body,
                 lambda m, share: face(m, share, coat, [(0, 1.09, .565), (0, 1.205, .650), (0, 1.130, .775), (0, 1.030, .885)], [.102,
                     .092, .074, .058], (.082, 1.168, .728), .0195, '#2e1d12',
                                       soft, ([(.052, 1.262, .615), (.080, 1.375, .590), (.098, 1.490, .575)], [.030, .042, .014],
                                           '#cdbba6'), .0125, 3600, .008, slit=(.40, .62)),
                 (.085, round_hoof(.040, '#2b2420'), .022, .026), .012, .0190)


def dog(share):
    """A town dog, a small cousin of the shepherds' dogs: sandy, dark muzzle, curled tail."""
    coat = lambda p: blend('#b48a58', '#d8c09a', .5 + 1.3 * np.clip((.36 - p[:, 1]) / .12, -1, 1) * .5 + .3 * wobble(p, .06))
    grain = lambda p: .003 * wobble(p, .03)

    def body(b):
        b.paint(coat, .93).hair(.016)
        b.on('hips').ball((0, .455, -.20), (.088, .100, .135), relief=grain).ball((0, .450, -.02), (.095, .105, .20), relief=grain)
        b.on('chest').ball((0, .445, .16), (.102, .135, .150), relief=grain)
        b.on('neck').limb((0, .52, .24), (0, .635, .335), .080, .066)
        b.on('tail').path([(0, .500, -.305), (0, .590, -.395), (0, .680, -.390)], [.028, .030, .029], blend=.02)
        b.on('brush').path([(0, .680, -.390), (0, .735, -.335), (0, .725, -.275)], [.029, .026, .012], blend=.01)
    joints = dict(chest=(.47, .05), neck=(.52, .23), head=(.665, .345), tail=(.50, -.30), brush=(.68, -.39), arm=(.062, .395, .165),
        shin=(.064, .235, .150), hoof=(.064, .085, .160),
                  thigh=(.064, .430, -.215), shank=(.070, .275, -.170), heel=(.066, .165, -.278), ear=(.046, .725, .335))

    def snout(h):
        h.paint('#1a1412', .3).ball((0, .656, .541), (.013, .010, .010), blend=.004)
        h.paint('#3a2a20').path(
            [(.026, .640, .450), (.017, .633, .510), (0, .636, .537), (-.017, .633, .510), (-.026, .640, .450)], .0024, blend=.002,
        )
    face_c = lambda p: blend(srgb('#5b4331'), srgb('#bd9461'), (.490 - p[:, 2]) / .06)
    return beast(share, 'dog', joints, ([.050, .034, .025, .019, .020], [.074, .055, .033, .022, .021, .017]), coat, body,
                 lambda m, share: face(m, share, face_c, [(0, .62, .325), (0, .690, .372), (0, .670, .440), (0, .648, .520)], [.068,
                     .058, .032, .021], (.0335, .705, .378), .0098, '#5b3a1c',
                                       snout, ([(.046, .728, .345), (.066, .755, .335), (.086, .722, .362)], [.022, .022, .008],
                                           '#6d4c3a'), .0070, 3200, .010, slit=(.60, .60), joint=.02, aim=.80),
                 (.032, paw(.024, '#c9ab7e'), .008, .012), .016, .0098)


def cat(share):
    def tabby(p):
        w = np.sin(p[:, 2] * 82 + 2.0 * wobble(p, .09, 2)) + .35 * wobble(p, .03, 1)
        c = blend('#9b8468', '#4c3a29', (w - .25) * 2.2 * (p[:, 1] > .12))
        low = np.clip((.150 - p[:, 1]) / .03, 0, 1) * (np.abs(p[:, 0]) < .05)
        return c + (srgb('#e6d9c2') - c) * low[:, None]

    def body(b):
        b.paint(tabby, .93).hair(.010)
        b.on('hips').ball((0, .208, -.115), (.050, .060, .080)).ball((0, .202, -.005), (.050, .056, .105))
        b.on('chest').ball((0, .205, .090), (.048, .062, .070))
        b.on('neck').limb((0, .225, .130), (0, .262, .170), .042, .038)
        b.on('tail').path([(0, .235, -.180), (0, .275, -.255), (0, .335, -.285)], [.016, .015, .0145], blend=.012)
        b.on('brush').path([(0, .335, -.285), (0, .400, -.290), (0, .445, -.265)], [.0145, .0140, .009], blend=.006)
    joints = dict(chest=(.215, .03), neck=(.230, .125), head=(.268, .170), tail=(.235, -.175), brush=(.335, -.285), arm=(.032, .185,
        .100), shin=(.033, .105, .092), hoof=(.033, .035, .100),
                  thigh=(.034, .200, -.125), shank=(.037, .125, -.100), heel=(.035, .070, -.165), ear=(.026, .312, .185))

    def muzzle(h):
        h.paint('#efe4d0', .9)
        for x in (1, -1):
            h.ball((x * .0085, .262, .240), (.0115, .0085, .0095), blend=.006)
            for q in (-1, 0, 1):
                h.paint('#f5efe2').path(
                    [(x * .012, .263 + q * .0025, .243), (x * .050, .262 + q * .009, .240)], [.0008, .0005], blend=0,
                ).paint('#efe4d0', .9)
        h.paint('#b9695a', .5).ball((0, .2705, .2465), (.0052, .0040, .0038), blend=.002)
    return beast(share, 'cat', joints, ([.026, .0185, .0140, .0115, .0115], [.041, .030, .0185, .0125, .0125, .0110]), tabby, body,
                 lambda m, share: face(m, share, tabby, [(0, .258, .165), (0, .286, .195), (0, .276, .215), (0, .268, .228)], [.039,
                     .0415, .031, .020], (.0190, .2900, .1980), .0088, '#a9a540',
                                       muzzle, ([(.028, .310, .190), (.034, .342, .186)], [.0170, .0040], '#c08f7c'), .0040, 3400, .007,
                                           slit=(.80, .26), joint=.012, aim=1.02),
                 (.014, paw(.0125, '#e6d9c2'), .004, .006), .010, .0056)


def lizard(share):
    """A steppe racerunner, 18 cm, flat on the sand. Uses the bones of the big animals; the legs only swing."""
    skin = lambda p: blend('#8f7c56', '#4b3f2a', (np.sin(p[:, 0] * 900) * np.sin(p[:, 2] * 260) > .25) * .8)
    pivots = dict(
        hips=(0, .010, -.018), chest=(0, .011, .010), neck=(0, .013, .032), head=(0, .014, .040), tail=(0, .009, -.032),
        brush=(0, .006, -.075), earL=(.004, .016, .045), earR=(-.004, .016, .045),
    )
    for L, x in (('L', 1), ('R', -1)):
        pivots |= {
            'arm' + L: (x * .008, .010, .024), 'shin' + L: (x * .022, .012, .024), 'hoof' + L: (x * .027, .003, .034),
            'thigh' + L: (x * .008, .009, -.022), 'shank' + L: (x * .024, .012, -.014), 'heel' + L: (x * .029, .003, -.026),
        }
    m = Model(BEAST, pivots)
    b = Clay(BEAST, joint=.004, cell=.0019, tris=2600, blend=.006, soft=.001).paint(skin, .6)
    b.on('hips').limb((0, .010, -.028), (0, .0105, .0), .0072, .0088).on('chest').limb((0, .0105, .0), (0, .012, .028), .0088, .0072)
    b.on('neck').limb((0, .012, .028), (0, .014, .040), .0066, .0066)
    b.on('head').limb((0, .014, .042), (0, .0125, .058), .0068, .0034)
    b.on('tail').path([(0, .009, -.030), (0, .007, -.052), (0, .005, -.076)], [.0066, .0044, .0032]).on('brush').path(
        [(0, .005, -.076), (0, .004, -.100), (0, .003, -.128)], [.0032, .0021, .0008],
    )
    for L, x in (('L', 1), ('R', -1)):
        b.paint(EYE, .1).on('head').ball((x * .0052, .0165, .0475), .0017, blend=.0003).paint(skin, .6)
        for a, c, d, r in (('arm', 'shin', 'hoof', .0030), ('thigh', 'shank', 'heel', .0038)):
            p = [V(*pivots[k + L]) for k in (a, c, d)]
            b.on(a + L).limb(p[0], p[1], r, r * .75).on(c + L).limb(p[1], p[2], r * .75, r * .5).on(d + L)
            for q in (-.7, -.2, .3, .8):
                b.limb(p[2], p[2] + V(x * math.cos(q) * .007, -.0015, math.sin(q) * .007 + .003), r * .38, r * .22, blend=.001)
    return m.clay(b, share=share)


def dragonfly(share):
    """Two pairs of glassy wings on the wing bones of a bird."""
    pivots = {k: (0, 0, 0) for k in BIRD}
    for L, x in (('L', 1), ('R', -1)):
        pivots |= {'wing' + L: (x * .003, .003, .006), 'hand' + L: (x * .003, .003, -.001)}
    m = Model(BIRD, pivots)
    b = Clay(BIRD, joint=.002, cell=.0013, tris=900, blend=.002, soft=.0006).on('body').paint('#2f7f8f', .3)
    b.ball((0, 0, .004), (.0036, .0040, .0068)).limb(
        (0, .0005, -.002), (0, -.001, -.040), .0016, .0013, relief=lambda p: .0002 * np.sin(p[:, 2] * 1300),
    )
    b.paint('#5fae6a', .2).ball((.0022, .0008, .0120), .0026, blend=.0008).ball((-.0022, .0008, .0120), .0026, blend=.0008)
    m.clay(b, share=share)
    for L, x in (('L', 1), ('R', -1)):
        for bone, z, slant in (('wing', .006, .10), ('hand', -.001, -.14)):
            m.feather(bone + L, (x * .003, .003, z), (x, 0, slant), (0, 1, 0), .036, .0095, '#cfe0e2', quarter=2, steps=1, rough=.15)
    return m


BEASTS = dict(sheep=sheep, goat=goat, donkey=donkey, dog=dog, cat=cat, lizard=lizard, dragonfly=dragonfly)
