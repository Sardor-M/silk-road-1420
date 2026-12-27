"""What people do. Every clip loops. Heights are for a 1.72 m adult."""
import numpy as np
from pose import Pose, Hand, Foot, V, unit

TAU = 2 * np.pi
sin = lambda t, n=1, off=0.0: np.sin(TAU * (t * n + off))


def keys(t, rows):
    """Smooth looping path through (time, value...) rows, resting at each."""
    rows = sorted(rows)
    t = t % 1
    rows = [(rows[-1][0] - 1, *rows[-1][1:])] + rows + [(rows[0][0] + 1, *rows[0][1:])]
    for a, b in zip(rows[:-1], rows[1:]):
        if a[0] <= t <= b[0]:
            k = (t - a[0]) / max(b[0] - a[0], 1e-6)
            k = k * k * k * (k * (k * 6 - 15) + 10)
            v = np.array(a[1:], float) * (1 - k) + np.array(b[1:], float) * k
            return v if len(v) > 1 else float(v[0])


SIDE_L = (.268, .892, .035)
SIDE_R = (-.268, .892, .035)


# ---------------------------------------------------------------- walking
def step(p, stride, lift=.075, strike=17, push=48, stance=.60, reach=.30, roll=.36, early=1.0):
    """Ankle position and foot pitch at phase p. While it bears weight the foot is fixed to the ground:
    it moves back at exactly the walking speed, rolling over heel and then toe.
    roll: when the heel leaves the ground. early: below 1 the foot is highest soon after it has left the ground, as in running."""
    ankle, heel, ball = np.array([-.015, .085]), np.array([-.060, 0.0]), np.array([.095, .012])

    def planted(q):
        z = reach - stride * q
        pitch = -strike * (1 - np.clip(q / .09, 0, 1)) ** 1.5 + push * np.clip((q - roll) / (stance - roll), 0, 1) ** 1.8
        pivot = heel if pitch < 0 else ball
        a = np.radians(pitch)
        r = ankle - pivot
        return np.array([z + pivot[0] + r[0] * np.cos(a) + r[1] * np.sin(a), pivot[1] + r[1] * np.cos(a) - r[0] * np.sin(a)]), pitch
    if p <= stance:
        return planted(p)
    k = (p - stance) / (1 - stance)
    (a, pa), (b, pb) = planted(stance), planted(0)
    e = .004
    va = (a - planted(stance - e)[0]) / e * (1 - stance)
    vb = (planted(e)[0] - b) / e * (1 - stance)
    h = np.array([2 * k ** 3 - 3 * k ** 2 + 1, k ** 3 - 2 * k ** 2 + k, -2 * k ** 3 + 3 * k ** 2, k ** 3 - k ** 2])
    q = a * h[0] + va * h[1] * .5 + b * h[2] + vb * h[3] * .5
    q[1] += lift * np.sin(np.pi * k ** early) ** 1.6
    s = k * k * (3 - 2 * k)
    return q, pa * (1 - s) ** 1.4 + pb * s


def walk(stride=1.12, lean=2.5, bounce=.015, sway=.020, arms='swing', swing=.19, twist=5, narrow=.088, reach=.29, lift=.07, push=46):
    def make(t):
        (zl, yl), pl = step(t, stride, lift, reach=reach, push=push)
        (zr, yr), pr = step((t + .5) % 1, stride, lift, reach=reach, push=push)
        c, s = np.cos(TAU * t), np.sin(TAU * t)
        move = (sway * s, -.030 - bounce * np.cos(2 * TAU * t), .006 * np.sin(2 * TAU * t))
        P = Pose(move=move, pelvis=(-twist * c, 1 + .3 * lean, 2.2 * s), spine=(twist * .6 * c, .5 * lean, -1.2 * s),
                 chest=(twist * 1.1 * c, .5 * lean, -1.4 * s),
                 neck=(-twist * .4 * c, -.4 * lean, 0), head=(-twist * .5 * c, -.5 * lean + .8 * np.cos(2 * TAU * t), .4 * s),
                 foot_l=Foot((narrow, yl, zl), pl, 7), foot_r=Foot((-narrow, yr, zr), pr, 7), veil=7 + 3 * np.sin(2 * TAU * t))
        y = move[1]
        zl_, zr_ = -swing * c, swing * c
        P.left = Hand((.272 + .01 * abs(c), .905 + y + 1.1 * zl_ ** 2 + .05 * max(zl_, 0), .03 + zl_))
        P.right = Hand((-.272 - .01 * abs(c), .905 + y + 1.1 * zr_ ** 2 + .05 * max(zr_, 0), .03 + zr_))
        if arms == 'folded':
            P.left = Hand((.060, 1.115 + y, .235), (-1, -.05, .15), (0, .7, .5), (.42, -.75, -.5), 20)
            P.right = Hand((-.055, 1.090 + y, .262), (1, -.05, .1), (0, .7, .5), (-.42, -.75, -.5), 20)
        elif arms == 'behind':
            P.left = Hand((.050, .985 + y, -.255), (-1, -.3, 0), (0, .3, -1), (.9, -.1, -.5), 25)
            P.right = Hand((-.060, .965 + y, -.280), (1, -.2, 0), (0, .3, -1), (-.9, -.1, -.5), 40)
        elif arms == 'shoulder':     # a sack on the right shoulder, held with both hands
            P.right = Hand((-.205, 1.600 + y, .165), (.2, .45, -.85), (.9, .3, .3), (-.75, -.6, .3), 35)
            P.chest = (twist * .5 * c, 6, -5 - s)
            P.head = (3, -5, 5)
            P.neck = (0, 0, 3)
        elif arms == 'head':         # a basket on the head, steadied with one hand
            P.right = Hand((-.180, 1.775 + y, .020), (.22, .97, 0), (.15, 0, 1), (-1, -.1, .15), 18)
            P.spine = P.chest = (twist * .5 * c, 0, -.6 * s)
            P.head = (0, 0, 0)
            P.neck = (0, 0, .6 * s)
        elif arms == 'hold':         # a bundle against the chest
            P.left = Hand((.115, 1.075 + y, .300), (-.75, -.1, .55), (.2, .95, .3), (.8, -.5, -.4), 25)
            P.right = Hand((-.125, 1.055 + y, .295), (.75, -.1, .55), (-.2, .95, .3), (-.8, -.5, -.4), 25)
        elif arms == 'hem':          # hurrying, one hand lifting the robe
            P.left = Hand((.215, .92 + y, .175), (-.1, -.9, .4), (-.5, .2, .8), (.7, 0, -.8), 60)
        elif arms == 'lead':         # the rope of an animal that follows, held behind the hip
            P.right = Hand((-.300, 1.06 + y, -.12 + .02 * c), (-.1, -.25, -.95), (.5, .8, -.2), (-.6, -.3, -.7), 70)
        elif arms == 'staff':
            plant = t < .56
            tip = np.array([-.36, 0, .50 - stride * t]) if plant else np.array([-.36, .10 * np.sin(np.pi * (t - .56) / .44),
                    keys((t - .56) / .44 * .5, [(0, .50 - stride * .56), (.5, .50)])])
            hand = np.array([-.335, 1.12 + y, .30 - .20 * np.sin(np.pi * np.clip(t / .56, 0,
                    1) / 2) if plant else .10 + .20 * (t - .56) / .44])
            up = unit(hand - tip)
            P.right = Hand(tuple(hand - V(0, 0, .07)), (.25, -.1, .95), tuple(up), (-.35, -.8, -.5), 62)
            P.left = Hand((.262, .915 + y, .03 - .5 * swing * c))
        return P
    return make


def own_walk(t, stride=1.46):
    """The visitor's walk, seen from behind all day: long steps, loose arms, hips and shoulders turning against each other."""
    (zl, yl), pl = step(t, stride, .055, strike=20, push=50, reach=.37)
    (zr, yr), pr = step((t + .5) % 1, stride, .055, strike=20, push=50, reach=.37)
    c, s, beat = np.cos(TAU * t), np.sin(TAU * t), np.cos(2 * TAU * (t - .04))
    move = (.020 * s, -.046 - .015 * beat, .006 * np.sin(2 * TAU * t))
    P = Pose(move=move, pelvis=(-7 * c, 1.5, 2.8 * s), spine=(5 * c, 1, -1.8 * s), chest=(8 * c, .5, -1.5 * s),
             neck=(-2.5 * c, 0, .2 * s), head=(-3.5 * c, -2 + .7 * beat, .3 * s),
             foot_l=Foot((.080, yl, zl), pl, 7), foot_r=Foot((-.080, yr, zr), pr, 7), veil=9 + 3 * np.sin(2 * TAU * t))
    late = TAU * (t - .03)                                       # the arms trail the legs a little

    def hand(side):
        k = -side * np.cos(late)                                 # 1 with the hand in front
        ahead, behind = max(k, 0), max(-k, 0)
        return Hand((side * (.247 - .040 * ahead), .884 + move[1] + .085 * ahead ** 1.5 + .040 * behind ** 1.5, .055 + .215 * k),
                    elbow=(.14 * side, -.35, -.95), curl=20)
    P.left, P.right = hand(1), hand(-1)
    return P


def own_run(t, stride=2.60):
    """An easy run: both feet leave the ground, the heels come up behind, the elbows stay bent."""
    foot = lambda q: step(q % 1, stride, .27, strike=8, push=62, stance=.34, reach=.33, roll=.11, early=.80)
    (zl, yl), pl = foot(t)
    (zr, yr), pr = foot(t + .5)
    c, s, beat = np.cos(TAU * (t - .02)), np.sin(TAU * t), np.cos(2 * TAU * (t - .17))
    move = (.012 * s, -.066 - .034 * beat, .02)
    P = Pose(move=move, pelvis=(-9 * c, 6, 2.5 * s), spine=(6 * c, 3, -1.5 * s), chest=(11 * c, 2, -1.5 * s),
             neck=(-3 * c, -3, 0), head=(-5 * c, -5 + beat, 0),
             foot_l=Foot((.068, yl, zl), pl, 5), foot_r=Foot((-.068, yr, zr), pr, 5), veil=22 + 5 * np.sin(2 * TAU * t))

    def hand(side):
        k = -side * c
        ahead, behind = max(k, 0), max(-k, 0)
        return Hand((side * (.235 - .075 * ahead + .015 * behind), 1.065 + move[1] + .150 * ahead - .035 * behind, .130 + .235 * k),
                    elbow=(.18 * side, -.35, -.95), curl=48)
    P.left, P.right = hand(1), hand(-1)
    return P


# ---------------------------------------------------------------- standing
def standing(t, shift=0.0, left=None, right=None, wide=.112, turn=0.0, breath=3, **kw):
    """Feet fixed; weight moves between them."""
    b = sin(t, breath)
    base = dict(move=(.034 * shift, -.012 - .010 * abs(shift), .002 * b), pelvis=(turn * .4 - 3 * shift, 0, 3.2 * shift),
                spine=(turn * .3, .4 * b, -2.2 * shift), chest=(turn * .3 + 2 * shift, 1 - .8 * b, -1.6 * shift),
                neck=(0, 2, 0), head=(0, -2, .8 * shift), foot_l=Foot((wide, .085, .012), 0, 14), foot_r=Foot((-wide, .085, -.022), 0,
                        16), veil=2 + b)
    for k in ('pelvis', 'spine', 'chest', 'neck', 'head', 'move'):
        if k in kw:
            base[k] = tuple(np.add(base[k], kw.pop(k)))
    base.update(kw)
    P = Pose(**base)
    P.left = left or Hand((.262 + .02 * shift, .895, .040 + .004 * b))
    P.right = right or Hand((-.262 + .02 * shift, .895, .035 + .004 * b))
    return P


BELT_L = Hand((.150, 1.045, .175), (-.95, -.15, .2), (0, .9, .3), (.7, -.3, -.7), 45)
CLASP_L = Hand((.058, 1.050, .215), (-1, -.25, .1), (0, .5, .8), (.40, -.75, -.5), 22)
CLASP_R = Hand((-.052, 1.030, .240), (1, -.25, .1), (0, .5, .8), (-.40, -.75, -.5), 22)
BACK_L = Hand((.050, .985, -.250), (-1, -.3, 0), (0, .3, -1), (.9, -.1, -.5), 25)
BACK_R = Hand((-.060, .965, -.278), (1, -.2, 0), (0, .3, -1), (-.9, -.1, -.5), 40)


def stand(t):
    s = keys(t, [(0, -1), (.40, -.8), (.55, 1), (.92, .8)])
    look = keys(t, [(0, 0, 0), (.15, 14, 0), (.32, 10, 2), (.5, -6, 0), (.68, -24, -1), (.82, -18, 3)])
    return standing(t, s, head=(look[0], look[1], 0), neck=(look[0] * .3, 0, 0), chest=(look[0] * .15, 0, 0))


def own_stand(t):
    """The visitor at rest: the weight wanders, the arms hang close. The head is left to the mouse."""
    s = keys(t, [(0, -.8), (.42, -.6), (.58, .8), (.93, .6)])
    hand = lambda side: Hand((side * .244 + .020 * s, .888, .030 + .012 * side * s), elbow=(.16 * side, -.3, -.95), curl=20)
    return standing(t, s, hand(1), hand(-1), wide=.100)


def stand_clasped(t):
    s = keys(t, [(0, .8), (.45, .6), (.6, -.8), (.95, -.6)])
    look = keys(t, [(0, 0, 0), (.2, 0, 4), (.3, 0, 0), (.36, 0, 5), (.44, 0, 0), (.7, 16, 0), (.85, 12, 2)])
    return standing(t, s, CLASP_L, CLASP_R, head=(look[0], look[1], 0))


def stand_behind(t):
    s = keys(t, [(0, -.9), (.5, .9)])
    look = keys(t, [(0, 0, -4), (.25, 18, -8), (.5, 6, -5), (.75, -20, -7)])
    return standing(t, s, BACK_L, BACK_R, head=(look[0], look[1], 0), chest=(0, -2, 0))


def talk(t):
    s = keys(t, [(0, .7), (.5, .5), (.62, -.6), (.95, -.5)])
    # wrist path of the speaking hand: opens, counts, turns over, returns
    h = keys(t, [(0, -.17, 1.10, .26), (.10, -.24, 1.24, .33), (.17, -.22, 1.17, .35), (.24, -.27, 1.26, .32), (.34, -.20, 1.15, .33),
                 (.46, -.36, 1.20, .28), (.60, -.22, 1.08, .29), (.70, -.23, 1.22, .34), (.76, -.22, 1.15, .36), (.82, -.23, 1.22, .34),
                 (.92, -.16, 1.09, .26)])
    open_ = keys(t, [(0, .2), (.10, 1), (.34, .5), (.46, 1), (.60, .3), (.70, 0), (.82, 0), (.92, .2)])
    nod = keys(t, [(0, 0, 0), (.1, 3, -4), (.2, 2, 4), (.3, 4, -3), (.46, -10, -5), (.6, 0, 2), (.72, 2, 6), (.78, 2, 1), (.83, 2, 7),
                   (.92, 0, 0)])
    thumb = (-.75 * open_ - .1, .7 - .5 * open_, .1)
    return standing(t, s, BELT_L, Hand(tuple(h), (.15 + .1 * open_, .28, .9), thumb, (-.6, -.75, -.3), 28 - 16 * open_),
                    head=(nod[0], nod[1], 0), chest=(nod[0] * .3, 2, 0), spine=(0, 1.5, 0))


def talk_both(t):
    s = keys(t, [(0, -.6), (.45, -.4), (.6, .7), (.95, .5)])
    w = keys(t, [(0, .12, 1.09, .27), (.12, .22, 1.20, .34), (.22, .19, 1.13, .35), (.32, .27, 1.24, .31), (.48, .12, 1.10, .29),
                 (.62, .16, 1.17, .35), (.70, .14, 1.12, .36), (.78, .24, 1.21, .32)])
    nod = keys(t, [(0, 0, 0), (.12, -5, -4), (.24, -3, 3), (.34, 7, -6), (.5, 0, 3), (.64, 3, 5), (.72, 3, 0), (.8, -8, -5)])
    k = (w[0] - .12) / .15
    mk = lambda sx: Hand((sx * w[0], w[1] + .02 * sx * np.sin(TAU * t * 2), w[2]), (-.2 * sx, .25, .9), (sx * (.3 + .7 * k), .75 - .5 * k,
            .1), (.6 * sx, -.75, -.3), 22 - 10 * k)
    return standing(t, s, mk(1), mk(-1), head=(nod[0], nod[1], 0), chest=(nod[0] * .35, 2, 0))


def listen(t):
    s = keys(t, [(0, 1), (.55, .8), (.7, -.6), (.95, -.4)])
    nod = keys(t, [(0, 2), (.10, 7), (.15, 1), (.20, 6), (.26, 0), (.5, 1), (.56, 8), (.64, 0), (.8, 3)])
    hand = keys(t, [(0, -.075, 1.36, .205), (.40, -.075, 1.35, .205), (.55, -.052, 1.035, .235), (.85, -.052, 1.035, .235)])
    up = (hand[1] - 1.035) / .325
    return standing(t, s, Hand((.045, 1.075, .225), (-1, 0, .1), (0, .8, .4), (.8, -.6, -.2), 25),
                    Hand(tuple(hand), (.55 * (1 - up) + .25, .9 * up - .2 * (1 - up), .35 * up + .1), (.4 * up, .3, .8),
                         (-.45, -.85, -.1), 40), head=(3, nod, -3), neck=(0, 2, 0))


def sell(t):
    """Shows the goods with an open hand, then calls out."""
    s = keys(t, [(0, .6), (.45, .4), (.6, -.5), (.9, -.3)])
    r = keys(t, [(0, -.18, 1.12, .30), (.10, -.10, 1.06, .44), (.26, -.40, 1.05, .40), (.36, -.38, 1.08, .38), (.50, -.13, 1.47, .20),
                 (.72, -.13, 1.48, .21), (.84, -.30, 1.25, .34), (.94, -.20, 1.12, .30)])
    call = keys(t, [(0, 0), (.38, 0), (.50, 1), (.72, 1), (.84, 0)])
    look = keys(t, [(0, 0, 6), (.10, 6, 14), (.26, -16, 12), (.38, -6, 2), (.50, 20, -10), (.62, -14, -11), (.72, -20, -9), (.86, 0, 0)])
    l = keys(t, [(0, .16, 1.05, .30), (.2, .22, 1.02, .40), (.5, .15, 1.05, .19), (.8, .15, 1.05, .19)])
    fingers = tuple(np.array([.1, -.1, .95]) * (1 - call) + np.array([.35, .9, .25]) * call)
    thumb = tuple(np.array([-.95, .25, .1]) * (1 - call) + np.array([-.2, .2, .9]) * call)
    return standing(t, s, Hand(tuple(l), (-.5, -.15, .8), (.2, .9, .1), (.8, -.4, -.5), 25), Hand(tuple(r), fingers, thumb,
            (-.7, -.7, -.1), 12), head=(look[0], look[1], 0), neck=(look[0] * .3, 0, 0), chest=(look[0] * .25, 6 - 9 * call, 0),
                    spine=(0, 4 - 5 * call, 0))


def weigh(t):
    """Holds a balance in the right hand and adds to the pan with the left."""
    s = keys(t, [(0, -.4), (.5, .4)])
    r = V(-.16, 1.32 + .008 * sin(t, 2), .34)
    l = keys(t, [(0, .20, 1.02, .36), (.16, .20, .98, .42), (.30, -.02, 1.08, .42), (.40, -.02, 1.05, .43), (.55, .20, 1.02, .38),
                 (.72, .02, 1.09, .42), (.80, .02, 1.06, .43)])
    look = keys(t, [(0, 4, 14), (.16, 10, 18), (.32, -4, 12), (.55, 6, 0), (.75, -4, 13)])
    return standing(t, s, Hand(tuple(l), (-.5, -.6, .6), (-.5, .6, .4), (.8, -.5, -.3), 40), Hand(tuple(r), (.35, .05, .93),
            (.9, .1, -.35), (-.75, -.6, -.2), 68), head=(look[0], look[1], 0), chest=(0, 4, 0))


def buy(t):
    """Leans over the stall, picks something up, looks at it, puts it back."""
    lean = keys(t, [(0, .4), (.14, 1), (.30, .9), (.44, .1), (.66, .1), (.80, .95), (.92, .6)])
    r = keys(t, [(0, -.16, 1.00, .34), (.14, -.12, .93, .60), (.24, -.05, .92, .63), (.42, -.08, 1.26, .33), (.52, -.05, 1.29, .32),
                 (.66, -.10, 1.25, .34), (.80, -.10, .94, .60), (.92, -.18, 1.00, .36)])
    turn_ = keys(t, [(0, 0), (.42, 0), (.50, 1), (.58, 0), (.66, 1), (.8, 0)])
    look = keys(t, [(0, 0, 8), (.14, -4, 14), (.28, 4, 14), (.44, -3, 20), (.62, -4, 20), (.80, -3, 12)])
    return standing(t, keys(t, [(0, .5), (.42, -.4), (.8, .4)]), Hand((.10 + .05 * lean, 1.02 - .02 * lean, .19 + .10 * lean),
                                                                      (-.8, -.3, .5), (.1, .9, .3), (.9, -.2, -.5), 35),
                    Hand(tuple(r), (.35, -.35 + .5 * (1 - lean), .85), (-.5 * turn_ + .3, .85 - .6 * turn_, .1), (-.75, -.5, -.3), 38),
                    pelvis=(0, 9 * lean, 0), spine=(0, 11 * lean, 0), chest=(0, 9 * lean, 0), neck=(0, 2, 0),
                    head=(look[0], look[1] - 8 * lean, 0), move=(0, -.012 * lean, -.050 * lean))


def guard(t):
    s = keys(t, [(0, -.35), (.5, -.15), (.6, .35), (.95, .25)])
    look = keys(t, [(0, 0, 0), (.12, 28, 0), (.32, 26, 0), (.45, 0, 0), (.58, -26, 0), (.80, -24, 1)])
    return standing(t, s, Hand((.205, 1.045, .105), (-.2, -.45, .85), (-.6, .7, .2), (.85, 0, -.6), 55),
                    Hand((-.330, 1.16, .150), (.12, -.05, 1), (.02, 1, .03), (-.75, -.55, -.35), 66),
                    wide=.135, head=(look[0], look[1], 0), neck=(look[0] * .25, 0, 0), chest=(0, -3, 0))


def lean_staff(t):
    s = keys(t, [(0, -.9), (.5, -.7), (.65, -.2), (.9, -.8)])
    look = keys(t, [(0, 0, 6), (.2, 12, 4), (.45, 8, 0), (.65, -14, -2), (.85, -6, 6)])
    return standing(t, s, Hand((-.10, 1.185, .285), (-.85, .1, .3), (.25, .8, .5), (.8, -.6, 0), 40),
                    Hand((-.235, 1.13, .250), (.3, -.05, .95), (.0, 1, -.06), (-.75, -.6, -.3), 62), head=(look[0], look[1], 0),
                    spine=(0, 5, 0), chest=(0, 4, 0))


# ---------------------------------------------------------------- work
def hammer(t):
    """Dressing a brick held against the work: two taps, then a look."""
    up = keys(t, [(0, 0), (.10, 1), (.18, 0), (.30, .9), (.38, 0), (.52, 1), (.60, 0), (.75, .15)])
    r = V(-.12, 1.06, .44) * (1 - up) + V(-.24, 1.36, .30) * up
    return standing(t, .3, Hand((.10, 1.00, .44), (-.7, -.2, .6), (.1, .9, .2), (.8, -.5, -.3), 45),
                    Hand(tuple(r), tuple(np.array([.35, -.25, .9]) * (1 - up) + np.array([.1, .6, .75]) * up),
                         tuple(np.array([.45, .85, .1]) * (1 - up) + np.array([.3, .75, -.6]) * up), (-.8, -.45, -.3), 66),
                    spine=(0, 7, 0), chest=(4 * up, 8 - 5 * up, 0), head=(0, 14, 0), wide=.14)


def lay(t):
    """Bends, takes a brick from the heap at the side, sets it, taps it level."""
    bend = keys(t, [(0, .75), (.14, 1), (.24, .9), (.40, .55), (.52, .7), (.68, .7), (.85, .5)])
    r = keys(t, [(0, -.30, .80, .35), (.14, -.42, .60, .32), (.22, -.42, .60, .32), (.42, -.06, .92, .52), (.52, -.05, .86, .55),
                 (.60, -.05, .92, .53), (.66, -.05, .86, .55), (.74, -.05, .92, .53), (.80, -.05, .87, .55)])
    look = keys(t, [(0, -14, 8), (.16, -26, 10), (.40, 0, 10), (.8, 2, 14)])
    return standing(t, keys(t, [(0, -.4), (.15, -1), (.45, .4), (.8, .3)]), Hand((.17, .90 - .04 * bend, .50), (-.5, -.4, .75),
            (.1, .8, .3), (.8, -.3, -.5), 35), Hand(tuple(r), (.15, -.65, .7), (.3, .6, .4), (-.8, 0, -.6), 35),
                    pelvis=(0, 22 * bend, 0), spine=(0, 18 * bend, 0), chest=(look[0] * .3, 12 * bend, 0),
                    head=(look[0] * .5, look[1] - 12 * bend, 0), move=(0, -.075 * bend, -.085 * bend), wide=.16)


# ---------------------------------------------------------------- reactions
def wave(t):
    a = sin(t, 3)
    return standing(t, .6, None, Hand((-.33 - .045 * a, 1.70, .13), (-.05 - .35 * a, 1, .05), (.95, .05 + .3 * a, .25), (-.9, -.45, .1),
                                      6), head=(-3, -9, -3), chest=(-4, -3, 3))


def laugh(t):
    k = .5 + .5 * sin(t, 5)
    big = keys(t, [(0, 1), (.4, .7), (.7, 1)])
    return standing(t, -.5, Hand((.085, 1.115, .225), (-.95, 0, .2), (0, .9, .3), (.85, -.4, -.4), 18),
                    Hand((-.235, 1.00, .10), (.1, -.6, .7), (.5, .6, .3), (-.85, .1, -.6), 40),
                    chest=(0, 3 - 7 * big - 3 * k, 0), spine=(0, 2 - 4 * k * big, 0), head=(5, -12 * big + 3 * k, 5),
                    move=(0, -.006 * k, 0))


# ---------------------------------------------------------------- sitting (the seated body is modelled at standing height)
DROP = -.828


def sitting(t, left=None, right=None, **kw):
    b = sin(t, 3)
    base = dict(move=(0, DROP, 0), pelvis=(0, -2, 0), spine=(0, 3 + .5 * b, 0), chest=(0, 4 - .8 * b, 0), neck=(0, 2, 0), head=(0, -3, 0),
                veil=0)
    for k in ('pelvis', 'spine', 'chest', 'neck', 'head'):
        if k in kw:
            base[k] = tuple(np.add(base[k], kw.pop(k)))
    P = Pose(**base)
    P.left = left or Hand((.235, 1.045 + DROP, .185), (.10, -.45, .9), (-.9, .3, .1), (.75, -.1, -.6), 14)
    P.right = right or Hand((-.235, 1.045 + DROP, .185), (-.10, -.45, .9), (.9, .3, .1), (-.75, -.1, -.6), 14)
    return P


def sit(t):
    look = keys(t, [(0, 0, 2), (.16, 20, 0), (.36, 16, 3), (.5, -4, 8), (.66, -22, 0), (.86, -14, 2)])
    r = sin(t, 1) * 1.5
    return sitting(t, spine=(0, 0, r), chest=(look[0] * .2, 0, -r * .6), head=(look[0], look[1], 0))


def sit_sell(t):
    r = keys(t, [(0, -.20, 1.10, .28), (.12, -.12, 1.02, .50), (.28, -.42, 1.03, .42), (.40, -.24, 1.24, .32), (.48, -.22, 1.18, .34),
                 (.56, -.24, 1.25, .32), (.70, -.22, 1.06, .20), (.90, -.22, 1.06, .20)])
    look = keys(t, [(0, 0, -4), (.12, 4, 8), (.28, -12, 6), (.42, 0, -10), (.56, 8, -8), (.74, 2, 4), (.9, 0, -2)])
    return sitting(t, right=Hand((r[0], r[1] + DROP, r[2]), (.15, .0, .95), (-.9, .4, .1), (-.75, -.5, -.3), 16),
                   head=(look[0], look[1] - 4, 0), chest=(look[0] * .3, 3, 0))


def sit_read(t):
    look = keys(t, [(0, 8, 20), (.20, -7, 21), (.24, 8, 21), (.44, -7, 22), (.48, 6, 22), (.62, 0, 2), (.74, 0, 0), (.85, 6, 20)])
    turn_ = keys(t, [(0, 0), (.50, 0), (.56, 1), (.62, 0)])
    return sitting(t, Hand((.115, 1.165 + DROP, .285), (-.45, .15, .85), (.75, .45, -.35), (.75, -.6, -.2), 22),
                   Hand((-.115 + .10 * turn_, 1.165 + DROP + .05 * turn_, .285), (.45, .15, .85), (-.75, .45, -.35), (-.75, -.6, -.2),
                        22), head=(look[0], look[1], 0), chest=(0, 4, 0))


# ---------------------------------------------------------------- courtesy, stories and more work
def to_heart(k):
    """The right hand from the side to the heart as k goes from 0 to 1."""
    at = V(-.262, .895, .035) * (1 - k) + V(.030, 1.285, .165) * k + V(-.05, 0, .10) * np.sin(np.pi * k)
    fingers = V(-.05, -.95, .3) * (1 - k) + V(.95, .30, .08) * k
    thumb = V(.1, .2, .97) * (1 - k) + V(-.25, .95, .2) * k
    return Hand(tuple(at), tuple(fingers), tuple(thumb), (-.75, -.6, -.2), 6 + 6 * k)


def bow(t):
    """A greeting: the hand goes to the heart, the head and shoulders follow."""
    k = keys(t, [(0, 0), (.20, 1), (.62, 1), (.90, 0)])
    low = keys(t, [(0, 0), (.12, .05), (.32, 1), (.46, 1), (.66, .1), (.90, 0)])
    return standing(t, -.3, None, to_heart(k), pelvis=(0, 7 * low, 0), spine=(0, 8 * low, 0), chest=(0, 7 * low, 0),
                    head=(0, 9 * low - 2, 2 * k),
                    move=(0, 0, -.045 * low))


def story(t):
    """Tells of something huge, then of something far away."""
    s = keys(t, [(0, -.7), (.3, .6), (.55, .4), (.75, -.6)])
    l = keys(t, [(0, .16, 1.08, .28), (.10, .20, 1.16, .34), (.22, .52, 1.40, .20), (.34, .50, 1.44, .22), (.46, .14, 1.06, .30),
                 (.62, .16, 1.02, .26), (.90, .15, 1.05, .27)])
    r = keys(t, [(0, -.16, 1.10, .28), (.10, -.18, 1.18, .34), (.22, -.52, 1.42, .20), (.34, -.50, 1.46, .22), (.46, -.12, 1.08, .32),
                 (.60, -.38, 1.50, .38), (.76, -.44, 1.54, .34),
                 (.88, -.20, 1.14, .30)])
    wide = keys(t, [(0, 0), (.10, .2), (.22, 1), (.34, 1), (.46, 0)])
    far = keys(t, [(.46, 0), (.60, 1), (.76, 1), (.88, 0)])
    look = keys(t, [(0, 0, 2), (.12, 0, 5), (.24, 8, -9), (.36, -6, -8), (.48, 0, 4), (.62, -26, -6), (.76, -22, -7), (.90, 4, 0)])
    left = Hand(tuple(l), (.1 + .75 * wide, .25 + .35 * wide, .9 - .5 * wide), (.45 + .2 * wide, .75, .1 - .4 * wide), (.7, -.65, -.3),
                18 - 8 * wide)
    right = Hand(tuple(r), (-.1 - .75 * wide - .5 * far, .25 + .35 * wide + .15 * far, .9 - .5 * wide),
                 (-.45 - .2 * wide, .75, .1 - .4 * wide), (-.7, -.65, -.3), 18 - 8 * wide + 10 * far)
    return standing(t, s, left, right, head=(look[0], look[1], 0), chest=(look[0] * .35, 3 - 7 * wide, 0),
                    spine=(look[0] * .2, 2 - 3 * wide, 0))


def offer(t):
    """Holds out a bowl on both palms, waits, and draws it back."""
    k = keys(t, [(0, 0), (.22, 1), (.58, 1), (.82, 0)])
    at, low = V(0, 1.10, .30) + V(0, .02, .16) * k, k * 6
    return standing(t, .3 - .6 * k, Hand((.085, at[1] - .045, at[2] - .055), (-.35, .06, .93), (.85, .35, .3), (.7, -.7, -.2), 16),
                    Hand((-.085, at[1] - .045, at[2] - .055), (.35, .06, .93), (-.85, .35, .3), (-.7, -.7, -.2), 16),
                    spine=(0, low, 0), chest=(0, low, 0), head=(0, keys(t, [(0, 10), (.22, -4), (.40, 6), (.52, -5), (.82, 10)]), 0),
                    move=(0, 0, -.02 * k))


def pour(t):
    """Water from a ewer into a bowl held in the left hand."""
    k = keys(t, [(0, 0), (.18, .3), (.30, 1), (.62, 1), (.72, .2), (.90, 0)])
    tip = V(-.10, 1.10, .30) * (1 - k) + V(-.075, 1.275, .345) * k
    turn = np.radians(8 + 62 * k)
    across = V(np.cos(turn), -np.sin(turn), .15)                 # the ewer leans toward the bowl
    return standing(t, .2, Hand((.150, 1.015, .285), (-.72, .05, .70), (.55, .30, .75), (.8, -.6, -.2), 14),
                    Hand(tuple(tip + V(-.10, 0, -.03)), tuple(across * .55 + V(0, 0, .85)), tuple(V(np.sin(turn), np.cos(turn), 0)),
                         (-.8, -.45, -.2), 62),
                    head=(2, 14, 0), chest=(0, 4, 0), spine=(0, 3, 0))


def heave(t):
    """Lifts a bale from the knees to the height of a saddle, and takes the next one."""
    up = keys(t, [(0, 0), (.10, 0), (.36, .55), (.50, 1), (.66, 1), (.92, 0)])
    bend = keys(t, [(0, 1), (.10, 1), (.36, .25), (.50, -.15), (.66, -.15), (.92, 1)])
    c = V(0, .60, .40) * (1 - up) + V(0, 1.30, .42) * up + V(0, 0, -.10) * np.sin(np.pi * up)
    hold = lambda s: Hand((.235 * s, c[1] - .03, c[2] - .10), (-.22 * s, -.30, .93), (.25 * s, .92, .28), (.75 * s, -.4, -.5), 24)
    return standing(t, 0, hold(1), hold(-1), pelvis=(0, 26 * bend, 0), spine=(0, 14 * bend, 0), chest=(0, 8 * bend, 0),
                    head=(0, -12 * bend + 6, 0),
                    move=(0, -.155 * max(bend, 0), -.125 * max(bend, 0)), wide=.17)


def sweep(t):
    """Bent low over a short broom, the other hand resting on the back."""
    a = sin(t, 3)
    walk_ = sin(t, 1)
    x = -.12 + .20 * a
    return standing(t, .5 * walk_, Hand((.055, 1.055, -.215), (-.9, .2, -.3), (.1, .3, -.9), (.9, .2, -.4), 28),
                    Hand((x, .545 + .035 * abs(a), .50), (.30, -.72, .62), (.18 - .45 * a, .80, .55), (-.75, .1, -.6), 64),
                    pelvis=(4 * walk_, 34, 0), spine=(3 * a, 17, 0), chest=(5 * a, 10, 0), head=(3 * a, -14, 0), move=(0, -.085, -.17),
                    wide=.15)


def sit_bow(t):
    k = keys(t, [(0, 0), (.20, 1), (.62, 1), (.90, 0)])
    low = keys(t, [(0, 0), (.32, 1), (.46, 1), (.68, 0)])
    at = V(-.235, 1.045, .185) * (1 - k) + V(.030, 1.285, .165) * k + V(-.03, 0, .09) * np.sin(np.pi * k)
    fingers, thumb = V(-.10, -.45, .9) * (1 - k) + V(.95, .3, .08) * k, V(.9, .3, .1) * (1 - k) + V(-.25, .95, .2) * k
    return sitting(t, right=Hand((at[0], at[1] + DROP, at[2]), tuple(fingers), tuple(thumb), (-.75, -.5, -.3), 12), spine=(0, 7 * low, 0),
                   chest=(0, 6 * low, 0), head=(0, 10 * low, 0))


def sit_talk(t):
    r = keys(t, [(0, -.20, 1.10, .27), (.12, -.26, 1.24, .32), (.20, -.22, 1.16, .34), (.30, -.36, 1.22, .28), (.44, -.18, 1.08, .30),
                 (.58, -.24, 1.26, .31), (.66, -.22, 1.18, .33), (.74, -.24, 1.25, .31),
                 (.90, -.20, 1.08, .24)])
    open_ = keys(t, [(0, 0), (.12, .7), (.30, 1), (.44, .1), (.58, .5), (.74, .5), (.90, 0)])
    nod = keys(t, [(0, 0, 0), (.12, 4, -5), (.22, 2, 4), (.32, -8, -4), (.46, 0, 3), (.60, 5, -5), (.70, 3, 5), (.90, 0, 0)])
    return sitting(t, right=Hand((r[0], r[1] + DROP, r[2]), (-.1 * open_ + .15, .25, .9), (-.35 - .5 * open_, .75 - .4 * open_, .1),
                                 (-.7, -.65, -.3), 24 - 12 * open_), head=(nod[0], nod[1], 0),
                   chest=(nod[0] * .3, 0, 0))


def sit_lute(t):
    """Plays a long-necked lute: the right hand strums over the bowl, the left runs along the neck."""
    beat = sin(t, 16) * keys(t, [(0, 1), (.45, .8), (.50, .1), (.56, 1), (.92, .7), (.97, .1)])
    run = keys(t, [(0, .1), (.12, .5), (.20, .35), (.32, .9), (.42, .7), (.55, .2), (.68, .6), (.80, 1), (.90, .4)])
    neck = LUTE_NUT * (.78 - .36 * run) + LUTE_BOWL * (.22 + .36 * run)
    look = keys(t, [(0, 10, 10), (.3, 16, 8), (.5, -6, 0), (.62, -10, -3), (.8, 12, 9)])
    sway = sin(t, 2) * 2
    return sitting(t, Hand(tuple(neck + V(.025, DROP - .055, -.030)), (-.55, .55, .55), (.35, .75, .5), (.7, -.6, -.2), 48, 55, 10),
                   Hand((-.155 + .006 * beat, 1.085 + DROP + .022 * beat, .275), (.80, -.38 - .12 * beat, -.05), (.25, .55, .75),
                        (-.85, .1, -.3), 26, 30, 20),
                   spine=(0, 2, sway), chest=(0, 2, -sway), head=(look[0], look[1], sway))


def sit_knead(t):
    """Leans into the dough with both fists, folds it, turns it."""
    k = keys(t, [(0, 0), (.13, 1), (.25, 0), (.38, 1), (.50, 0), (.63, 1), (.75, 0), (.86, .3)])
    fold = keys(t, [(.75, 0), (.86, 1), (.97, 0)])
    mk = lambda s: Hand(((.050 + .05 * fold) * s, .985 + .06 * (1 - k) + .05 * fold + DROP, .44 + .085 * k),
                        (-.12 * s, -.62 - .2 * k, .78), (-.75 * s, .45, .45), (.8 * s, -.1, -.5), 46 - 30 * fold)
    return sitting(t, mk(1), mk(-1), pelvis=(0, 0, 0), spine=(0, 9 + 6 * k, 0), chest=(0, 9 + 5 * k, 0), head=(0, 4 - 3 * k, 0))


LUTE_BOWL, LUTE_NUT = V(-.13, 1.055, .235), V(.43, 1.345, .300)          # on a seated player, before the drop

CLIPS = {  # name: (function, seconds, frames, metres walked per loop)
    'walk': (walk(), 1.12, 28, 1.12), 'walk_folded': (walk(.92, 2, arms='folded', reach=.24, push=36), 1.02, 28, .92),
    'walk_behind': (walk(.98, 4, arms='behind', reach=.25), 1.16, 28, .98),
    'walk_shoulder': (walk(1.02, 6, arms='shoulder', reach=.27, sway=.026), 1.08, 28, 1.02),
    'walk_head': (walk(.88, 0, .010, .026, arms='head', reach=.23, push=34), .98, 28, .88),
    'walk_hold': (walk(.96, 1, arms='hold', reach=.25, push=38), 1.04, 28, .96), 'walk_staff': (walk(.92, 5, arms='staff', reach=.24),
            1.22, 28, .92),
    'hurry': (walk(1.46, 9, .022, .014, arms='hem', swing=.24, twist=7, reach=.33, lift=.11, push=55), .80, 24, 1.46),
    'stand': (stand, 11, 110, 0), 'stand_clasped': (stand_clasped, 9, 90, 0), 'stand_behind': (stand_behind, 10, 80, 0),
    'talk': (talk, 7, 105, 0), 'talk_both': (talk_both, 6.5, 98, 0), 'listen': (listen, 9, 100, 0), 'sell': (sell, 8, 112, 0),
    'weigh': (weigh, 7, 84, 0), 'buy': (buy, 8.5, 112, 0),
    'guard': (guard, 12, 96, 0), 'lean_staff': (lean_staff, 11, 88, 0), 'hammer': (hammer, 2.6, 52, 0), 'lay': (lay, 5.5, 84, 0),
    'wave': (wave, 1.9, 36, 0), 'laugh': (laugh, 2.4, 48, 0),
    'walk_lead': (walk(.96, 2, arms='lead', reach=.25), 1.08, 28, .96), 'run': (walk(1.62, 9, .030, .012, swing=.27, twist=8, reach=.36,
            lift=.15, push=58), .70, 24, 1.62),
    'bow': (bow, 3.0, 45, 0), 'story': (story, 8.5, 119, 0), 'offer': (offer, 6, 72, 0), 'pour': (pour, 6.5, 78, 0),
    'heave': (heave, 5, 75, 0), 'sweep': (sweep, 4.2, 84, 0),
    'sit_bow': (sit_bow, 3.0, 45, 0), 'sit_talk': (sit_talk, 7, 98, 0), 'sit_lute': (sit_lute, 8, 160, 0), 'sit_knead': (sit_knead, 4.6,
            69, 0),
    'own_stand': (own_stand, 9, 72, 0), 'own_walk': (own_walk, .90, 36, 1.46), 'own_run': (own_run, .62, 32, 2.60),
    'sit': (sit, 10, 80, 0), 'sit_sell': (sit_sell, 7, 90, 0), 'sit_read': (sit_read, 10, 100, 0),
}
CLIPS = {n: (*c, n.startswith('sit')) for n, c in CLIPS.items()}       # and whether it is a seated one
