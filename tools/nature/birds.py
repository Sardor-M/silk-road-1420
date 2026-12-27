"""The birds, standing, with their open wings spread and a second pair folded. +Z is forward, feet at y = 0, metres."""
import math

import numpy as np

from rig import BIRD, Clay, Model, V, blend, folded, paint_at, wing
from sculpt import wobble


def bird(share, k, body, neck, head, bill, legs, tail, wings, folded_as, extra=None):
    """
    k: size against a pigeon. All lengths below are in pigeon units.
      body    (half width, half height, half length, height of its middle, back colour, belly colour)
      neck    (thickness at the chest, at the head, colour)
      head    (height, forward, radius, colour, eye colour)
      bill    (length, thickness, droop, colour)
      legs    (height of the hip, thickness, colour, length of the toes, half distance between the feet)
      tail    (length, feather width, fan in radians, colour, tip colour)
      wings   (span, chord, point, slots, colours as in rig.wing)
      folded_as  (reach behind the tail root, colour, {row: colour of its tips}, colour of the flight feathers)
    """
    s = k
    bw, bh, bl, by, back, belly = body
    hy, hz, hr, hc, eye = head
    legy, legr, legc, toe, apart = legs
    tl, tw, fan, tc, tt = tail
    mid = by * s
    pivots = dict(
        body=(0, mid, 0), neck=(0, mid + bh * s * .35, bl * s * .55), head=(
            0, (hy - hr * .3) * s, (hz - hr * .5) * s,
        ), tail=(0, mid - bh * s * .1, -bl * s * .80),
        legL=(apart * s, legy * s, .004 * s), footL=(apart * s, legy * s * .52, -.008 * s), legR=(-apart * s, legy * s, .004 * s), footR=(
            -apart * s, legy * s * .52, -.008 * s,
        ),
        wingL=(bw * s * .80, mid + bh * s * .55, bl * s * .42), wingR=(-bw * s * .80, mid + bh * s * .55, bl * s * .42),
        foldL=(bw * s * .80, mid + bh * s * .55, bl * s * .42), foldR=(-bw * s * .80, mid + bh * s * .55, bl * s * .42))
    span, chord, point, slots, colors = wings
    for side, L in ((1, 'L'), (-1, 'R')):
        pivots['hand' + L] = tuple(V(*pivots['wing' + L]) + V(side * span * s * .40, .004 * s, chord * s * .16))
    m = Model(BIRD, pivots)

    b = Clay(BIRD, joint=.010 * s, cell=.0062 * s, tris=1700, blend=.026 * s, soft=.003 * s)
    over = lambda p: blend(
        paint_at(belly, p), paint_at(back, p), (p[:, 1] - (mid - bh * s * .15)) / (bh * s * .5) + .25 * wobble(p, .02 * s),
    )
    b.on('body').paint(over).ball((0, mid, 0), (bw * s, bh * s, bl * s))
    b.ball((0, mid - bh * s * .10, bl * s * .42), (bw * s * .88, bh * s * .86, bl * s * .52))
    b.limb((0, mid + bh * s * .05, -bl * s * .55), (0, mid - bh * s * .02, -bl * s * 1.05), bh * s * .52, bh * s * .18)
    n0, n1, nc = neck
    a, c = V(0, mid + bh * s * .18, bl * s * .62), V(0, (hy - hr * .5) * s, (hz - hr * .35) * s)
    bow = V(0, .0, .010 * s) if hy < by * 2.6 else V(0, 0, .035 * s)
    b.on('neck').paint(nc, .5).path(
        [a, (a * 2 + c) / 3 + bow, (a + c * 2) / 3 + bow * .4, c], [n0 * s, (n0 * 2 + n1) / 3 * s, (n0 + n1 * 2) / 3 * s, n1 * s],
    )
    for x in (1, -1):
        b.on('body').paint(belly).ball((x * apart * s, legy * s + .004 * s, .0), (.017 * s, .022 * s, .022 * s), blend=.012 * s)

    h = Clay(BIRD, joint=.008 * s, cell=.0040 * s, tris=1200, blend=.010 * s, soft=.0014 * s).on('head').paint(hc, .6)
    y, z, r = hy * s, hz * s, hr * s
    h.ball((0, y, z), (r * .92, r * .95, r * 1.10)).ball((0, y - r * .30, z + r * .35), (r * .70, r * .60, r * .75))
    bl_, bt, drop, bc = bill
    root, end = V(0, y - r * .12, z + r * .85), V(0, y - r * .12 - drop * s, z + r * .85 + bl_ * s)
    h.paint(bc, .4).path([root, (root + end) / 2 + V(0, .10 * bt * s, 0), end], [bt * s, bt * s * .72, bt * s * .20], blend=.0025 * s)
    for x in (1, -1):
        h.paint(hc, .6).ball((x * r * .74, y + r * .14, z + r * .30), (r * .16, r * .30, r * .32), blend=.004 * s)
        m.eye('head', (x * r * .86, y + r * .14, z + r * .32), (x, .10, .22), (r * .21, r * .22, r * .12), eye, share=share)
    if extra:
        extra(b, h, m, s, dict(head=V(0, y, z), r=r, mid=mid))
    m.clay(b, share=share, plume=.013 * s).clay(h, share=share, plume=.006 * s)

    # legs: a feathered thigh, a scaly shank, three toes forward and one back
    for side, L in ((1, 'L'), (-1, 'R')):
        x, hip, heel = side * apart * s, legy * s, V(side * apart * s, legy * s * .52, -.008 * s)
        g = Clay(BIRD, joint=.004 * s, cell=max(.0022 * s, legr * s * .8), tris=320, blend=.004 * s, soft=.002 * s)
        g.on('leg' + L).paint(legc, .6).limb((x, hip, .004 * s), heel, legr * s * 1.5, legr * s * 1.05)
        g.on('foot' + L).limb(heel, (x, legr * s * 1.1, .006 * s), legr * s, legr * s * .9)
        for turn, long in ((0, 1), (.62, .85), (-.62, .85), (math.pi, .5)):
            d = V(math.sin(turn), 0, math.cos(turn)) * toe * s * long
            f = V(x, legr * s * 1.1, .006 * s)
            g.path(
                [f, f + d * .55 + V(0, legr * s * .25, 0), f + d * .92, f + d + V(0, -legr * s * .5, 0)],
                [legr * s * .85, legr * s * .8, legr * s * .6, legr * s * .25], blend=.002 * s,
            )
        m.clay(g, share=share)

    # tail feathers, closed; the code spreads them in flight by scaling the bone sideways
    root = V(*pivots['tail'])
    count = 5 if share < 1 else 9
    for i in range(count):
        q = i / (count - 1) * 2 - 1
        m.feather(
            'tail', root + V(q * tw * s * .9, .004 * s * (1 - abs(q)), 0), (math.sin(q * fan), -.12, -math.cos(q * fan)), (0, 1, 0),
            tl * s * (1 + .0 * abs(q)), tw * s * 9 / count, tc, quarter=1, tip=tt, steps=1 if share < 1 else 2, bend=.06,
        )

    shoulders = [pivots['wingL'], pivots['wingR']]
    for side, sh in zip((1, -1), shoulders):
        wing(m, side, sh, span * s, chord * s, colors, point=point, slots=slots, share=share)
        L = 'L' if side > 0 else 'R'
        arm = Clay(BIRD, joint=.012 * s, cell=.0065 * s, tris=240, blend=.01 * s, soft=.002 * s).paint(colors[0])
        wrist = V(*pivots['hand' + L])
        arm.on('wing' + L).path([V(*sh), (V(*sh) + wrist) / 2 + V(0, 0, chord * s * .02), wrist], [.017 * s, .013 * s, .010 * s])
        arm.on('hand' + L).limb(wrist, wrist + V(side * span * s * .16, 0, -chord * s * .05), .010 * s, .004 * s)
        m.clay(arm, share=share)

        reach, fc, bars, tips = folded_as
        w = Clay(BIRD, joint=.01 * s, cell=.0058 * s, tris=420, blend=.012 * s, soft=.0016 * s).on('fold' + L).paint(fc)
        x = side * bw * s
        w.path(
            [
                (x * .66, mid + bh * s * .34, bl * s * .44), (x * .70, mid + bh * s * .26, -bl * s * .10),
                (x * .52, mid + bh * s * .20, -bl * s * .74),
            ],
            [.025 * s, .029 * s, .013 * s],
        )
        box = (bl * s * .56, -bl * s * .62, mid - bh * s * .16, mid + bh * s * .74)
        folded(m, side, (w, b), 'fold' + L, box, fc, bars, tips, (7, 6), share=share)
        m.clay(w, share=share)
        for i in range(3 if share < 1 else 6):
            q = i / 5
            m.feather('fold' + L, (x * (.70 - .10 * q), mid + bh * s * (.42 - .12 * q), -bl * s * (.42 + .05 * q)),
                (-side * (.10 + .05 * q), -.07 - .02 * q, -1), (side * .75, .7, 0),
                      (reach + bl * .55) * s * (1 - .13 * q), .024 * s, tips, bend=.05, steps=1 if share < 1 else 2)
    return m


def mixcolor(a, b, size, share=.5):
    return lambda p: blend(a, b, (wobble(p, size) + share - .5) * 2.2 + .5)


def pigeon(share):
    neck = lambda p: blend('#56746e', '#735a80', .5 + .5 * np.sin(p[:, 1] * 62 + p[:, 0] * 25))
    grey = ('#8d96a3', '#9aa2ad', '#7f8894', '#4a505b', '#2b2f37')
    return bird(share, 1.0, (.060, .060, .096, .118, '#8f97a3', '#a0a7b1'), (.039, .021, neck), (.232, .092, .0245, '#737d8b', '#d8672d'),
                (.021, .0056, .008, '#4c4642'), (.062, .0042, '#b0493e', .030, .026), (.105, .020, .20, '#7b8490', '#33373f'),
                (.33, .125, 1.0, .3, grey), (.070, '#9ba2ad', {2: '#2b2f37', 4: '#2b2f37'}, '#444a55'),
                lambda b, h, m, s, at: h.paint('#ece7dd', .7).ball(at['head'] + V(0, at['r'] * .05, at['r'] * 1.0), (.0065 * s,
                    .0045 * s, .0055 * s), blend=.002 * s))


def sparrow(share):
    k = .46
    back = lambda p: blend('#8f6038', '#3a2616', (np.sin(p[:, 0] * 560) > .3) * .8)

    def face(b, h, m, s, at):
        c, r = at['head'], at['r']
        h.paint('#6f6a64', .8).ball(c + V(0, r * .55, 0), (r * .60, r * .50, r * .95), blend=.002)
        h.paint('#17110d', .8).ball(c + V(0, -r * .75, r * .55), (r * .55, r * .60, r * .45), blend=.002)
        for x in (1, -1):
            h.paint('#e9e2d3', .8).ball(c + V(x * r * .66, -r * .30, r * .10), (r * .34, r * .34, r * .50), blend=.002)
    brown = ('#8c5b33', '#5a3a20', '#4c3826', '#3a2a1c', '#efe6d2')
    return bird(share, k, (.066, .066, .090, .112, back, '#c9bba4'), (.050, .036, '#8a6a4c'), (.196, .070, .040, '#7d4b2a', '#17110d'),
                (.024, .0125, .004, '#3f3833'), (.056, .0040, '#a8755b', .034, .024), (.105, .016, .12, '#4b3524', '#5c4430'),
                (.24, .125, .55, .3, brown), (.030, back, {1: '#efe6d2', 3: '#c9a578', 4: '#c9a578'}, '#4a3626'), face)


def myna(share):
    dark, brown = '#1b1816', '#5e4130'

    def patch(b, h, m, s, at):
        c, r = at['head'], at['r']
        for x in (1, -1):
            h.paint('#e8a81c', .5).ball(c + V(x * r * .74, r * .02, r * .10), (r * .26, r * .34, r * .55), blend=.002)
    return bird(share, .78, (.054, .056, .098, .132, brown, '#7a5a44'), (.043, .028, dark), (.236, .088, .0275, dark, '#a8886a'),
                (.032, .0070, .006, '#eab02a'), (.076, .0058, '#dba02c', .040, .026), (.110, .020, .16, '#1e1a18', '#f1ece2'),
                (.29, .125, .8, .4, (brown, '#4a3427', '#231d1a', '#1a1614', '#f3eee4')), (.040, brown, {4: '#f0ebe0'}, '#1d1917'), patch)


def hoopoe(share):
    pink = '#d79a68'

    def barred(p):
        k = np.sin((p[:, 2] - .25 * np.abs(p[:, 0])) * 190) > 0
        return blend('#f2ead9', '#1b1714', k)

    def crest(b, h, m, s, at):
        c, r = at['head'], at['r']
        for i in range(8):
            a = .1 + i * .19
            root, d = c + V(0, r * .75, -r * i * .10), V(0, math.cos(a), -math.sin(a))
            m.feather('head', root, d, (1, 0, 0), .058 * s, .012 * s, pink, quarter=2, tip='#16110e', steps=5)
            m.feather('head', root, d, (-1, 0, 0), .058 * s, .012 * s, pink, quarter=2, tip='#16110e', steps=5)
    return bird(share, .86, (.046, .048, .082, .112, pink, '#e0b48c'), (.036, .023, pink), (.196, .084, .0225, pink, '#2a1c14'),
                (.062, .0048, .018, '#38302c'), (.060, .0046, '#6b5a4c', .032, .022), (.115, .020, .14, '#191513', '#191513'),
                (.27, .150, .3, .5, ('#d79a68', '#f2ead9', '#1b1714', '#f2ead9', '#1b1714')), (.030, barred, {}, '#1b1714'), crest)


def swallow(share):
    blue = '#1d2a4a'

    def throat(b, h, m, s, at):
        c, r = at['head'], at['r']
        h.paint('#8c3b1e', .8).ball(c + V(0, -r * .55, r * .60), (r * .62, r * .50, r * .55), blend=.003)
        for x in (1, -1):                                  # the long outer tail streamers
            m.feather(
                'tail', m.pivots['tail'] + V(x * .014 * s, 0, 0), (x * .22, -.05, -1), (0, 1, 0), .23 * s, .010 * s, blue, quarter=0,
                steps=2,
            )
    return bird(share, .52, (.045, .044, .100, .070, blue, '#efe3cf'), (.040, .032, blue), (.098, .094, .034, blue, '#120e0b'),
                (.012, .0100, .003, '#1a1716'), (.030, .0036, '#2a2220', .020, .020), (.085, .016, .30, blue, '#efe9dc'),
                (.42, .130, 1.5, .0, (blue, '#26304a', '#23242c', '#1b1c22', '#23242c')), (.14, blue, {}, '#1d1e26'), throat)


def stork(share):
    white, black = '#ece7dc', '#191719'
    return bird(share, 3.2, (.058, .060, .110, .268, white, white), (.038, .015, white), (.455, .172, .0185, white, '#241a14'),
                (.092, .0085, .010, '#c0391f'), (.215, .0052, '#c2452a', .034, .022), (.075, .024, .22, white, white),
                (.36, .150, .35, 1.0, (white, white, black, black, white)), (.045, white, {}, black),
                lambda b, h, m, s, at: [h.paint('#1f1a18', .5).ball(at['head'] + V(x * at['r'] * .72, at['r'] * .10, at['r'] * .45),
                    (at['r'] * .20, at['r'] * .30, at['r'] * .50), blend=.003) for x in (1, -1)])


def hen(share, rooster=False):
    rust = mixcolor('#8f4e28', '#c07a40', .04) if not rooster else mixcolor('#7a2f16', '#b0571f', .05)
    gold = '#c98a3c' if not rooster else '#dc9a2e'
    tail_c = '#4a2c1a' if not rooster else '#12241e'

    def comb(b, h, m, s, at):
        c, r = at['head'], at['r']
        size = 1.0 if not rooster else 1.75
        h.paint('#b51d18', .5)
        for i in range(5):
            h.path(
                [c + V(0, r * .75, r * (.8 - i * .42)), c + V(0, r * (1.0 + .55 * size - abs(i - 1.6) * .10), r * (.75 - i * .50))],
                [r * .24, r * .16], blend=.003,
            )
        for x in (1, -1):
            h.path(
                [c + V(x * r * .25, -r * .50, r * .80), c + V(x * r * .30, -r * (.95 + .5 * size), r * .78)],
                [r * .20, r * .28 * size ** .5], blend=.003,
            )
            h.ball(c + V(x * r * .72, r * .02, r * .30), (r * .22, r * .46, r * .46), blend=.003)
        if rooster:
            for i in range(9):                             # sickle feathers
                q = i / 8 * 2 - 1
                m.feather(
                    'tail', m.pivots['tail'] + V(q * .012, .01, 0), (q * .35, 1.15 - .25 * abs(q), -.55), (0, .3, -1), .30 - .06 * abs(q),
                    .030, '#143028' if i % 2 else '#0f1d2a', quarter=0, bend=1.5, steps=4, rough=.35,
                )
    return bird(share, 1.72 if not rooster else 1.95, (.060, .062, .086, .118, rust, rust), (.050, .024, gold),
        (.222 if not rooster else .240, .082, .0205, '#b0522a', '#d98a2b'),
                (.018, .0070, .004, '#d6b066'), (.066, .0056, '#d0a047', .034, .024), (.075, .020, .16, tail_c, tail_c),
                (.20, .115, .3, .3, ('#a45c30', '#7d4524', '#4a2c1a', '#3a2315', '#7d4524')), (.012, rust, {}, '#5a3420'), comb)


def rooster(share):
    return hen(share, True)


BIRDS = dict(pigeon=pigeon, sparrow=sparrow, myna=myna, hoopoe=hoopoe, swallow=swallow, stork=stork, hen=hen, rooster=rooster)
