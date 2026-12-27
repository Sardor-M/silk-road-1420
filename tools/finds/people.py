"""Small townspeople: a coat, two arms, two legs and a head with a face, set by a list of joints.

+Z is forward, +Y up, +X the person's left. Sizes are for an adult 1.68 m tall; scale the frame for children.
"""
import math
import numpy as np
from sculpt import Sculpt, V, frame, srgb, wobble

SKIN = ['#b98560', '#a97250', '#c4916b', '#9c6847']
HAIR, GREY = '#33251c', '#9a9186'

STAND = dict(hip=(0, .93, 0), chest=(0, 1.27, .01), head=(0, 1.55, .03), knees=[(.095, .50, .04), (-.095, .50, .04)], feet=[(.10, .06, .02), (-.10, .06, .02)])
CROSS = dict(hip=(0, .13, -.06), chest=(0, .47, -.02), head=(0, .755, .03), knees=[(.33, .12, .16), (-.33, .12, .16)], feet=[(-.10, .07, .27), (.10, .06, .22)])


def folds(amount, n=9, seed=0.0, top=None, bottom=0.0):
    """Cloth gathers more toward the hem."""
    def relief(p):
        a = np.arctan2(p[:, 0], p[:, 2])
        k = 1.0 if top is None else np.clip((top - p[:, 1]) / max(1e-6, top - bottom), 0, 1)
        return -amount * k * (np.sin(a * n + seed + 2.2 * np.sin(p[:, 1] * 5 + seed)) * .7 + np.sin(a * (n * 1.7) + seed * 2 + p[:, 1] * 3) * .3)
    return relief


class Cloth:
    """A coat cut from one of the shared pictures. Thin stripes need this: the corners of a mesh are too far apart to hold them."""

    def __init__(self, picture):
        self.picture = picture


def round_line(a, b, share=1.0):
    """For Sculpt.dress: u goes round the line from a to b, out to the back and home again so that no seam shows, v along it."""
    a, b = V(*a), V(*b)
    along = (b - a) / np.linalg.norm(b - a)
    ahead = V(0, 0, 1) - along * along[2]
    ahead = ahead / np.linalg.norm(ahead) if np.linalg.norm(ahead) > .2 else V(0, 1, 0) - along * along[1]
    aside = np.cross(along, ahead)

    def where(p):
        q = p - a
        return np.abs(np.arctan2(q @ aside, q @ ahead)) / math.pi * share, np.clip(q @ along, 0, 1)
    return where


def cloth(sculpt, coat, where, **k):
    """Goes on in the coat's cloth: a picture laid by `where`, or a colour."""
    return sculpt.dress(coat.picture, where, **k) if isinstance(coat, Cloth) else sculpt.paint(coat, **k)


def crease(amount, seed=0.0):
    return lambda p: amount * wobble(p * V(1, 2.2, 1), .11, seed)


def person(part, m, pose, hands, elbows, coat='#5b6e7c', trim=None, under='#d9cdb4', sash='#8c2f27', trousers='#cbbd9f', boots='#4a2f20',
           hat='turban', hat_color='#e6dfcd', hat_band=None, beard=None, skin=0, look=(0, 0), twist=0.0, shut=False, tris=(3900, 2700), seed=0.0, skirt=.27, arms=(True, True), slim=1.0):
    """hands and elbows: (left, right). look: (yaw, pitch) of the head. shut: eyes closed. slim: below 1 for the narrow bodies of children. The head goes into its own finer mesh."""
    tone = SKIN[skin]
    hip, chest, head = V(*pose['hip']), V(*pose['chest']), V(*pose['head'])
    up = (chest - hip) / np.linalg.norm(chest - hip)
    side = V(math.cos(twist), 0, -math.sin(twist))
    side = side - up * (side @ up)
    side /= np.linalg.norm(side)
    front = np.cross(side, up)
    neck = chest + up * .13
    sh = [chest + side * .165 * slim + up * .085, chest - side * .165 * slim + up * .085]
    standing = pose['knees'][0][1] > .3 and hip[1] > .6

    b = Sculpt(cell=.0145, tris=tris[0], blend=.05, soft=.006, crisp=True)
    body = np.eye(4)
    body[:3, 0], body[:3, 1], body[:3, 2], body[:3, 3] = side * slim, up, front * slim, chest
    h = np.linalg.norm(chest - hip)
    cloth(b, coat, round_line((0, .3, 0), (0, -.7, 0))).under(body)
    b.ball((0, .0, 0), (.185, .19, .125), relief=crease(.006, seed))
    b.ball((0, -h * .55, .012), (.168, h * .62, .135), relief=crease(.007, seed + 1))
    b.limb((.13, .095, -.008), (-.13, .095, -.008), .062)
    b.paint(under).ball((0, .115, .055), (.05, .07, .055), blend=.012)
    b.paint(trim or coat, pull=.011).path([(.055, .15, .055), (.035, .03, .118), (-.012, -.16, .142), (-.02, -h * .78, .145)], [.019, .019, .018, .017], blend=.008)
    b.under(np.eye(4))
    if standing:
        hem = .30
        cloth(b, coat, round_line((hip[0], 1.3, hip[2]), (hip[0], .3, hip[2])), pull=.022).cone((hip[0], hem, hip[2] + .01), (hip[0], hip[1] + .08, hip[2]), skirt, .165 * slim, depth=.78, relief=folds(.030, 8, seed, hip[1], hem), blend=.045)
        b.cut_ball((hip[0], hem - .09, hip[2] + .01), (skirt * .92, .16, skirt * .70), blend=.02)
    sit = hip + up * .035
    b.paint(sash, pull=.004).ring(tuple(sit + up * .10), .150 * slim, .030, frame(yaw=twist, pitch=-math.atan2(front[1] * 0 + up[2], up[1])), squash=1.5, blend=.012, relief=lambda p: .006 * np.sin(p[:, 1] * 160 + np.arctan2(p[:, 0], p[:, 2]) * 3))
    for i in (0, 1):
        knee, foot = V(*pose['knees'][i]), V(*pose['feet'][i])
        s = 1 if i == 0 else -1
        root = hip + side * s * .085 * slim
        if standing:
            b.paint(trousers).limb(root, knee, .085, .068, blend=.02).limb(knee, foot + V(0, .06, -.01), .066, .050, blend=.02)
        else:
            cloth(b, coat, round_line(root, knee, .6)).limb(root, knee, .112 * slim, .092 * slim, blend=.07, relief=crease(.010, seed + i))
            b.paint(trousers).limb(knee, foot, .078 * slim, .052, blend=.03, relief=crease(.006, seed + 3 + i))
        d = V(0, 0, 1) if standing else (foot - knee) / max(1e-6, np.linalg.norm(foot - knee))
        d = V(*(pose.get('toes', [d, d])[i]))
        b.paint(boots, .6, pull=.008).limb(foot - d * .04 + V(0, .0, 0), foot + d * .13 - V(0, .012, 0), .047, .036, blend=.02)
        if standing:
            b.limb(foot + V(0, .02, -.01), foot + V(0, .20, -.012), .046, .053, blend=.02)
    for i in (0, 1):
        if not arms[i]:
            continue
        e, w = V(*elbows[i]), V(*hands[i])
        f = (w - e) / max(1e-6, np.linalg.norm(w - e))
        cuff = w - f * .055
        cloth(b, coat, round_line(sh[i], e, .45)).limb(sh[i], e, .066 * slim, .056 * slim, blend=.045, relief=crease(.007, seed + 5 + i))
        cloth(b, coat, round_line(e, cuff, .45)).limb(e, cuff, .056 * slim, .058 * slim, blend=.04, relief=crease(.008, seed + 7 + i))
        b.paint(trim or coat, pull=.009).limb(cuff - f * .012, cuff, .060, .060, blend=.006)
    part.clay(b, m)

    # ---- head and hands, sculpted finer
    H = frame(head, look[0] + twist * .5, look[1])
    f = Sculpt(cell=.0074, tris=tris[1], blend=.018, soft=.0022, crisp=True)
    skin_c = srgb(tone)

    def flush(p):   # warmer cheeks, nose and ears, a little darker round the eyes
        warm = np.exp(-((np.abs(p[:, 0]) - .042) ** 2 + (p[:, 1] + .018) ** 2) / .0009) + np.exp(-(p[:, 0] ** 2 + (p[:, 1] + .015) ** 2) / .0003) * (p[:, 2] > .08)
        dark = np.exp(-((np.abs(p[:, 0]) - .031) ** 2 + (p[:, 1] - .012) ** 2) / .00030)
        return np.clip(skin_c * (1 - .28 * dark[:, None]) + warm[:, None] * V(.07, -.012, -.02), 0, 1)
    f.under(H).paint(flush, .62, group='skin')
    f.ball((0, .022, -.008), (.077, .098, .094))
    f.ball((0, -.045, .018), (.057, .062, .066), blend=.035)
    f.ball((0, -.092, .055), (.026, .018, .022), blend=.03)
    for s in (1, -1):
        f.ball((s * .038, -.012, .058), (.026, .024, .026), blend=.025)
        f.ball((s * .079, .002, -.006), (.012, .027, .018), blend=.008)
    f.path([(0, .030, .084), (0, .0, .100), (0, -.017, .108)], [.011, .0115, .0145], blend=.012)
    for s in (1, -1):
        f.ball((s * .012, -.021, .097), .009, blend=.008)
        f.cut_ball((s * .031, .012, .102), (.018, .011, .016), blend=.012)
    f.limb((.036, .031, .076), (-.036, .031, .076), .011, blend=.014)
    f.paint(tuple(skin_c * V(.80, .56, .54)), .6, group='skin')
    f.ball((0, -.047, .083), (.024, .0055, .010), blend=.006)
    f.ball((0, -.058, .081), (.019, .006, .010), blend=.006)
    f.paint(GREY if beard == GREY else HAIR).ball((0, -.002, -.036), (.079, .066, .076), blend=.008, relief=lambda p: .004 * wobble(p, .02, seed))
    if beard:
        curl = lambda p: .005 * np.sin(p[:, 1] * 210 + 5 * np.sin(p[:, 0] * 90)) + .004 * wobble(p, .016, seed)
        f.paint(beard)
        f.ball((0, -.092, .052), (.044, .058, .036), blend=.02, relief=curl)
        for s in (1, -1):
            f.path([(s * .070, -.005, .018), (s * .061, -.050, .038), (s * .03, -.082, .062)], [.014, .021, .022], blend=.02, relief=curl)
            f.path([(s * .004, -.034, .096), (s * .026, -.043, .084)], [.0075, .005], blend=.005)
    # eyes and brows need a finer mesh than the rest, or their colours run
    e = Sculpt(cell=.0030, tris=760, blend=.001, soft=.0004).under(H)
    for s in (1, -1):
        if shut:
            e.paint('#2a1a12').path([(s * .016, .006, .0875), (s * .031, .001, .0895), (s * .046, .006, .0815)], .0026)
        else:
            e.paint('#d8cfc2', .3).ball((s * .031, .0105, .0775), (.0140, .0078, .0112))
            e.paint('#1c120c', .2).ball((s * .031, .0105, .0850), (.0066, .0070, .0046))
            e.paint('#2a1a12').path([(s * .016, .0125, .0850), (s * .031, .0190, .0880), (s * .047, .0125, .0775)], .0028)
        e.paint(GREY if beard == GREY else HAIR).path([(s * .013, .032, .0890), (s * .032, .039, .0865), (s * .053, .031, .0720)], [.0042, .0050, .0030], blend=.002)
    part.clay(e, m)
    f.paint(tone, group='skin').limb((0, -.06, -.014), tuple(np.linalg.inv(H)[:3, :3] @ (neck - head)), .046, .055, blend=.03)

    if hat == 'turban':
        c0 = srgb(hat_color)
        w = Sculpt(cell=.0068, tris=1500, blend=.006, soft=.002).under(H)
        wind = lambda k: (lambda p: -.0018 * np.sin(np.hypot(p[:, 0], p[:, 2]) * 190 + p[:, 1] * 190 + k))
        w.paint(hat_band or tuple(c0 * .90), .9).ball((0, .086, -.012), (.087, .066, .096))
        for k, (y, R, r, yaw, tip) in enumerate([(.060, .083, .026, .4, .16), (.078, .088, .029, 2.0, .20), (.098, .083, .028, 3.6, .16), (.117, .070, .026, 5.2, .20), (.074, .092, .022, 4.4, .30)]):
            w.paint(tuple(np.clip(c0 * (1 - .06 * (k % 3)), 0, 1))).ring((0, y, -.012), R, r, frame(yaw=yaw, pitch=tip), relief=wind(k * 1.7))
        w.path([(-.055, .06, -.085), (-.075, -.03, -.115), (-.07, -.13, -.115)], [.018, .022, .026], blend=.01, relief=wind(2))
        part.clay(w, m)
    elif hat == 'cap':
        band = srgb(hat_band or '#e8dcc0')

        def pattern(p):
            a = np.arctan2(p[:, 0], p[:, 2]) * 8
            k = ((np.abs(((p[:, 1] - .066) / .015)) + np.abs(np.sin(a / 2))) < .75).astype(float)[:, None]
            return srgb(hat_color) * (1 - k) + band * k
        f.paint(pattern).ball((0, .078, -.014), (.086, .060, .100), blend=.002)
    elif hat == 'felt':
        f.paint(hat_color).cone((0, .055, -.012), (0, .205, -.022), .089, .045, blend=.01, relief=crease(.003, seed))
        f.paint(hat_band or '#3d2b20').ring((0, .062, -.012), .086, .019, frame(pitch=.10), squash=1.3, blend=.004, relief=lambda p: .004 * wobble(p, .014, 3))

    f.under(np.eye(4))
    for i in (0, 1):
        if not arms[i]:
            continue
        e, w = V(*elbows[i]), V(*hands[i])
        d = (w - e) / max(1e-6, np.linalg.norm(w - e))
        s = 1 if i == 0 else -1
        palm = np.cross(d, side * s)
        palm = palm / max(1e-6, np.linalg.norm(palm))
        across = np.cross(palm, d)
        grip = pose.get('grip', (.5, .5))[i]
        f.paint(tone, .62, group='skin').limb(w - d * .07, w - d * .01, .026, .027, blend=.012).limb(w - d * .005 + across * .012, w + d * .032 + across * .014, .020, .021, blend=.014).limb(w - d * .005 - across * .012, w + d * .032 - across * .014, .020, .021, blend=.014)
        for k in range(4):
            q0 = w + d * .042 + across * (.027 - k * .018)
            bend = d * (1 - grip) + palm * grip
            q1 = q0 + d * .012 + bend * .026
            q2 = q1 + (d * (1 - 1.7 * grip) + palm * grip) * .024
            f.path([q0, q1, q2], [.0100, .0092, .0078], blend=.003)
        t0 = w + d * .010 + across * .028
        f.path([t0, t0 + d * .022 + across * .014 + palm * .008, t0 + d * .046 + across * .008 + palm * (.012 + .02 * grip)], [.0125, .011, .0085], blend=.008)
    part.clay(f, m)
    return part
