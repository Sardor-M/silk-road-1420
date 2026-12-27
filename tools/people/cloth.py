"""Building blocks for clothes: robes, sleeves, sashes, trousers, boots and hands.

Everything is cut for the resting pose of the skeleton. Left and right share formulas
(|x|), but folds are driven by noise in true space so the two sides never match.
"""
from dataclasses import dataclass, replace
import numpy as np
from sdf import union, cut, ellipsoid, cone, sphere, polyline, smoothstep, noise, vec, loft, segment, outside
from mesh import Piece
from skeleton import JOINTS, INDEX, SKIRT_ANGLES, pack

J = {k: vec(*v[1]) for k, v in JOINTS.items()}
S, E, W = J['shoulder.L'], J['elbow.L'], J['hand.L']
UPPER, FORE = float(np.linalg.norm(E - S)), float(np.linalg.norm(W - E))
U_DIR, F_DIR = (E - S) / UPPER, (W - E) / FORE
WRIST = UPPER + FORE                      # arc length from shoulder to wrist
BIG = 9.0


def sym(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


def turn(p, cz=-.01):
    return np.arctan2(p[..., 0], p[..., 2] - cz)


def flutes(a, n, warp):
    """Hanging cloth: rounded ridges with narrow valleys between them, about -1..1."""
    return 1 - 2 * (np.sin(a * n / 2 + warp) ** 2 + .02) ** .375


# ---------------------------------------------------------------- arms
def arm(p):
    """Position relative to the arm: arc length s, sideways and fore-aft offsets from its axis."""
    q = sym(p)
    d1, t1 = segment(q, S - U_DIR * .02, E)
    far = E + F_DIR * .60
    d2, t2 = segment(q, E, far)
    first = (d1 * d1).sum(-1) < (d2 * d2).sum(-1)
    v = np.where(first[..., None], d1, d2)
    s = np.where(first, t1 * (UPPER + .02) - .02, UPPER + t2 * .60)
    side = v[..., 0] * .945 + v[..., 1] * .326
    along = v[..., 1] * .945 - v[..., 0] * .326
    return s, side, v[..., 2], along


@dataclass
class Sleeve:
    radii: list                      # (arc length, radius, depth ratio)
    end: float                       # arc length where it stops; WRIST is .53
    folds: float = .004
    drop: float = 0.0                # how far a wide cuff sags backward
    seed: float = 0.0

    def field(self, p):
        s, side, fore, along = arm(p)
        t = np.array(self.radii, np.float32)
        r = np.interp(s, t[:, 0], t[:, 1]).astype(np.float32)
        e = np.interp(s, t[:, 0], t[:, 2]).astype(np.float32)
        sag = self.drop * smoothstep(UPPER * .7, self.end, s)
        f = fore + sag
        k = np.sqrt((side / r) ** 2 + (f / (r * e)) ** 2 + (along / r) ** 2)
        d = (k - 1) * r
        phi = np.arctan2(side, f)
        n = noise(np.stack([s * 9 + self.seed, np.sign(p[..., 0]) * 3 + phi * .8, phi * 0 + 2.3], -1))
        bunch = .35 + .9 * np.exp(-((s - UPPER) / .055) ** 2) + .8 * smoothstep(self.end - .16, self.end - .03, s)
        rings = (np.sin((s + n * .035) * np.pi / .046 + 1.1 * np.cos(phi + self.seed)) ** 2 + .015) ** .4 - .5
        long_ = flutes(phi, 5, self.seed + n * 2) * smoothstep(UPPER, self.end, s) * np.clip((r * e - .06) / .05, 0, 1) * 2.2
        return d - self.folds * (rings * bunch * 1.5 + n * 1.6 + long_)

    def edge(self, p):
        """Positive on the kept side of the cuff."""
        s, *_ = arm(p)
        return self.end - s


# ---------------------------------------------------------------- robes
@dataclass
class Robe:
    slices: list                     # (y, half width, half depth, centre z)
    sleeve: Sleeve
    hem: float
    neck: float = 1.34               # lowest point of the neckline
    neck_wide: float = .070
    front: str = 'lap'               # lap: left panel over right; open: parted all the way; closed
    part: float = .82                # below this height the front opens
    spread: float = .32              # how quickly it opens
    folds: float = .017
    count: int = 11
    seed: float = 0.0
    waist: float = 1.045
    belted: bool = True
    shoulder: float = .050
    hem_wave: float = .008
    inside: object = None            # another robe worn over this one: follow its folds, a little further in
    inset: float = .013
    bust: float = 0.0
    drag: float = .0050

    def lap_x(self, y):
        return np.interp(y, [self.hem, .8, self.waist, self.neck, 1.5], [-.085, -.075, -.055, -.004,
                0]).astype(np.float32) if self.front == 'lap' else y * 0

    def trunk(self, p):
        """Body of the robe without sleeves, smooth."""
        q = sym(p)
        d = loft(p, self.slices)
        r = self.shoulder
        d = union(d, cone(q, (.020, 1.436, -.030), (S[0] - .012, S[1] - .008, S[2]), r * 1.02, r), .06)
        if self.bust:
            d = union(d, ellipsoid(q, (.075, 1.265, .085), (.085, .085, self.bust)), .07)
        return union(d, cone(p, (0, 1.42, -.028), (0, 1.515, -.026), .092, .062), .06)

    def free(self, p):
        """0 at the armhole, 1 further down, where the sleeve must hang clear of the body."""
        return smoothstep(.07, .15, arm(p)[0])

    def clear(self, p, body, sleeve):
        """Hollows the side under a loose sleeve: cloth that has grown together there tears when the arm is raised."""
        return np.maximum(body, ARM_GAP - sleeve - .25 * (1 - self.free(p)))

    def armness(self, p):
        """Positive on the sleeve, negative on the body."""
        sleeve = self.sleeve.field(p)
        return (self.clear(p, self.trunk(p), sleeve) - sleeve) * (1 + 1.6 * self.free(p))

    def joined(self, p, body):
        sleeve = self.sleeve.field(p)
        return union(self.clear(p, body, sleeve), sleeve, .042 - .037 * self.free(p))

    def solid(self, p):
        if self.inside is not None:
            return union(self.inside.drape(p), self.sleeve.field(p), .042) + self.inset
        d = self.joined(p, self.drape(p))
        return d - self.lap_step(p) if self.front == 'lap' else d

    def lap_step(self, p):
        y = p[..., 1]
        x = p[..., 0] - self.lap_x(y)
        return .0085 * smoothstep(-.003, .003, x) * smoothstep(.16, .05, x) * (p[..., 2] > 0) * smoothstep(1.47, 1.40, y)

    def drape(self, p):
        y = p[..., 1]
        a = turn(p)
        slow = noise(np.stack([a * .9 + self.seed, y * 1.3, a * 0 + self.seed], -1))
        low = smoothstep(self.waist - .02, self.hem + .15, y) if self.belted else smoothstep(1.35, self.hem + .1, y)
        # seam-free round the back: every count is whole
        fork = noise(np.stack([np.sin(a) * 2.2 + self.seed, y * 2.6, np.cos(a) * 2.2], -1))
        hang = flutes(a, self.count, self.seed + 1.8 * slow + .9 * fork) * (.95 + .9 * slow)
        hang = hang + flutes(a, self.count * 2 - 3, self.seed * 2 + y * 3 + 1.6 * fork) * (.34 + .5 * fork)
        d = self.trunk(p) - self.folds * low * hang
        if self.belted:   # cloth gathers just above and below the belt
            near = np.exp(-((y - self.waist) / .085) ** 2)
            d = d - .0055 * near * flutes(a, 21, self.seed + 2.5 * slow)
        chest = smoothstep(self.waist, self.waist + .12, y)
        q = np.abs(p[..., 0])
        drag = np.sin((y * 1.0 - q * .55 + slow * .10) * 58 + self.seed) * np.exp(-((q - .10) / .07) ** 2)
        return d - (self.drag * drag + .012 * noise(p * vec(8, 6, 8) + self.seed)) * chest

    def fine(self, p):
        """The robe as the portrait level sees it, with the small creases of worn cloth."""
        y, a = p[..., 1], turn(p)
        slow = noise(np.stack([a * .9 + self.seed, y * 1.3, a * 0 + self.seed], -1))
        low = smoothstep(self.waist - .02, self.hem + .15, y) if self.belted else smoothstep(1.35, self.hem + .1, y)
        narrow = flutes(a, self.count * 3 + 1, self.seed * 1.7 + 4.5 * slow + 1.5 * np.sin(y * 5)) * (.3 + slow)
        warp = noise(p * vec(5, 4, 5) + self.seed * 3)
        pulled = 1 - 2 * np.abs(noise(p * vec(19, 11, 19) + 1.4 * warp[..., None] + self.seed)) ** .6
        ripples = 1 - 2 * np.abs(noise(p * vec(34, 26, 34) + 2.2 * warp[..., None])) ** .7
        low = low * smoothstep(.02, .10, np.abs(y - self.waist))
        still = np.exp(-((y - self.waist) / .045) ** 2) if self.belted else 0
        return self.solid(p) - .0032 * low * narrow - (.0021 * pulled + .0007 * ripples) * (1 - .55 * low) * (1 - still)

    def neckline(self, p):
        y, q = p[..., 1], np.abs(p[..., 0])
        ring = ellipsoid(p, (0, 1.520, -.026), (self.neck_wide - .004, .048, .070))
        half, high = self.neck_wide, 1.490 - self.neck
        L = np.hypot(half, high)
        vee = np.maximum((q * high - (y - self.neck) * half) / L, -(p[..., 2] - .0))
        return union(ring, vee, .015) if self.neck < 1.46 else ring

    def opening(self, p):
        if self.front == 'closed':
            return np.full(p.shape[:-1], BIG, np.float32)
        y = p[..., 1]
        top = self.part if self.front == 'lap' else 1.47
        w = np.clip(top - y, 0, None) * self.spread
        if self.front == 'open':
            w = np.interp(y, [self.hem, .9, 1.2, self.neck, 1.47], [.115, .070, .050, .046, .02]).astype(np.float32)
        x = np.abs(p[..., 0] - self.lap_x(y)) - w
        return np.maximum(np.maximum(x * .95, (y - top) * .6), -p[..., 2])

    def edge(self, p):
        """Positive where there is cloth; about the distance to the nearest edge."""
        y = p[..., 1]
        a = turn(p)
        hem = y - self.hem - self.hem_wave * np.sin(a * 3 + self.seed) - self.hem_wave * .6 * np.sin(a * 7 + self.seed * 3)
        e = np.minimum(np.minimum(self.neckline(p), self.opening(p)), hem)
        on_sleeve = self.armness(p) > .004
        return np.where(on_sleeve, np.minimum(self.sleeve.edge(p), np.where(y > 1.3, self.neckline(p), BIG)), e)

    def band(self, p, width):
        """Positive on a strip that follows every edge, and the edge of the overlapping front."""
        e = self.edge(p)
        strip = np.minimum(e + .001, width - e)
        if self.front != 'lap':
            return strip
        y = p[..., 1]
        x = p[..., 0] - self.lap_x(y)
        lap = np.minimum(np.minimum(np.minimum(x, width - x), e + .001), np.minimum(self.neck + .03 - y,
                np.minimum(p[..., 2], self.sleeve.field(p) - .03)))
        return np.maximum(strip, lap)

    def weights(self, p):
        return body_weights(p, self.armness(p))

    def set_in(self, p):
        """The seam of the sleeve: positive on its far side."""
        return np.minimum(self.armness(p), arm(p)[0] - DROPPED)

    def shoulder_seam(self, p):
        """Where front and back meet, down the side and over the shoulder."""
        return np.where(p[:, 1] > 1.12, np.pi / 2 - np.abs(turn(p)), 1)

    def back_seam(self, p):
        return np.where(p[:, 2] < 0, p[:, 0], 1)

    def uv(self, p, c):
        """Sleeves are set in with a seam: c, the middle of the triangle, decides which cut of cloth it is."""
        def near(angle, middle):
            return middle + (angle - middle + np.pi) % (2 * np.pi) - np.pi
        s, side, fore, _ = arm(p)
        _, side_c, fore_c, _ = arm(c)
        on = self.set_in(c) > 0
        # wound round the body below; cut straight, front and back, over chest and shoulders
        ac = turn(c)
        a = near(turn(p), ac)
        flat = p[:, 0] * 1.15
        flat = np.where(np.abs(ac) < np.pi / 2, flat, np.sign(c[:, 0]) * np.pi * TURN - flat)
        k = smoothstep(1.12, 1.27, p[:, 1])
        u = np.where(on, near(np.arctan2(side, fore), np.arctan2(side_c, fore_c)) * .075 + 3, a * TURN * (1 - k) + flat * k)
        # over the shoulders the cloth leans back, so height alone would stretch the pattern
        over = np.where(np.abs(ac) < np.pi / 2, CHEST_Z - p[:, 2], p[:, 2] - BACK_Z) * smoothstep(1.30, 1.42, p[:, 1])
        v = np.where(on, -s, p[:, 1] + over)
        return np.stack([u, v], -1)

    def bounds(self, extra=0.0):
        t = np.array(self.slices)
        wide = max(t[:, 1].max() + self.folds * 2, S[0] + U_DIR[0] * UPPER + F_DIR[0] * (self.sleeve.end - UPPER) + .10) + .02
        low = min(self.hem, S[1] + U_DIR[1] * UPPER + F_DIR[1] * max(0, self.sleeve.end - UPPER)) - .05
        deep = max(t[:, 2].max() + self.folds * 2 + .03, .19)
        return (-wide, low, -deep - .06 - self.sleeve.drop), (wide, 1.56, deep + .05)

    def pieces(self, tris=(2300, 760, 230), slot='robe', back='lining', step=.0065, trim=0, trim_tris=(520, 170, 60), hidden=None,
               grow=0.0):
        lo, hi = self.bounds()
        body = (lambda p: self.solid(p)) if not grow else (lambda p: self.solid(p) - grow)
        seams = (self.set_in, self.shoulder_seam, self.back_seam)
        out = [Piece(slot, body, lo, hi, step, tris, self.uv, self.weights, sewn=True, seams=seams, cut=self.edge, back=back,
                     back_depth=.20, hidden=hidden, fine_field=self.fine, fine=4)]
        if trim:
            # the coarse levels need more room, or the robe's large triangles cut through
            raised = lambda p: self.solid(p) - grow - .0055
            band = lambda p: self.band(p, trim)
            out.append(Piece('trim', raised, lo, hi, step, trim_tris, self.uv, self.weights, sewn=True, seams=seams, cut=band, thick=.003,
                             back_depth=-1, hidden=hidden, ambient=body,
                             fine_field=lambda p: self.fine(p) - .0032, fine=4))
        return out


ARM_GAP = .024
DROPPED = .045                          # how far down the arm the seam of a sleeve sits
CHEST_Z, BACK_Z = .100, -.135          # front and back of the robe where the shoulders begin
TURN = .16    # metres of cloth per radian round the body


def body_weights(p, armness, legs=False):
    """Shares every point of a robe between trunk, arms and skirt hinges."""
    dense = np.zeros((len(p), len(INDEX)), np.float32)
    y = p[:, 1]
    s, side, fore, _ = arm(p)
    a = smoothstep(-.030, .030, armness) * smoothstep(-.045, .055, s)
    left = p[:, 0] >= 0
    bend = smoothstep(UPPER - .055, UPPER + .055, s)
    droop = smoothstep(.055, .12, np.hypot(side, fore)) * smoothstep(UPPER + .08, WRIST, s) * .85
    for tag, m in (('L', left), ('R', ~left)):
        dense[m, INDEX['shoulder.' + tag]] = (a * (1 - bend))[m]
        dense[m, INDEX['elbow.' + tag]] = (a * bend * (1 - droop))[m]
        dense[m, INDEX['cuff.' + tag]] = (a * bend * droop)[m]
    rest = 1 - a
    chest = smoothstep(1.13, 1.30, y)
    spine = smoothstep(.99, 1.12, y) * (1 - chest)
    hips = 1 - chest - spine
    dense[:, INDEX['chest']] = rest * chest
    dense[:, INDEX['spine']] = rest * spine
    swing = smoothstep(1.03, .84, y)
    low = smoothstep(.76, .52, y)
    dense[:, INDEX['pelvis']] = rest * hips * (1 - swing)
    ang = np.degrees(turn(p, 0)) % 360
    for i, c in enumerate(SKIRT_ANGLES):
        gap = np.abs((ang - c + 180) % 360 - 180)
        w = np.clip(1 - gap / 45, 0, 1)
        dense[:, INDEX[f'skirt{c}']] = rest * hips * swing * (1 - low) * w
        dense[:, INDEX[f'hem{c}']] = rest * hips * swing * low * w
    return pack(dense)


# ---------------------------------------------------------------- sash
def sash(robe, y0=1.045, half=.042, thick=.013, knot=True, tails=.30, tris=(800, 240, 64), side=1):
    def wrap(p):
        y = p[..., 1]
        a = turn(p)
        slope = .012 * np.sin(a + .6)
        d = robe.trunk(p) - .009
        v = (y - y0 - slope) / half
        roll = np.sin(v * 5.2 + 1.2 * np.sin(a * 2 + robe.seed) + a * .5) * .0035 + np.sin(v * 10 - a) * .0012
        pad = thick * np.sqrt(np.clip(1 - v * v, 0, 1)) + roll * np.clip(1 - v * v, 0, 1)
        out = np.maximum(d - pad, np.abs(y - y0 - slope) - half)
        return out
    x0 = .055 * side
    z0 = float(np.interp(y0, *zip(*[(r[0], r[2] + r[3]) for r in sorted(robe.slices)]))) + .012
    def field(p):
        d = np.maximum(wrap(p), -(robe.trunk(p) + .012))
        if knot:
            d = union(d, ellipsoid(p, (x0, y0 - .004, z0 + .012), (.030, .026, .019)) - .0025 * np.sin(p[..., 1] * 300 + p[..., 0] * 160),
                      .008)
            for k, (dx, L) in enumerate(((.022, tails), (-.016, tails * .8))):
                y = p[..., 1]
                t = np.clip((y0 - y) / L, 0, 1)
                cx = x0 + side * dx * (.4 + t)
                w = .013 + .015 * t
                lie = robe.trunk(p) - robe.folds * 1.1 * smoothstep(1.0, .7, y) - .010 - k * .003
                fold = .0030 * np.sin((p[..., 0] - cx) * 380 + k * 2)
                strip = outside(np.abs(p[..., 0] - cx) - w, np.maximum(y0 - L - y, y - y0), np.abs(lie - fold)) - .0052
                d = union(d, np.maximum(strip, -p[..., 2]), .003)
        return d
    wide = float(np.interp(y0, *zip(*[(r[0], r[1]) for r in sorted(robe.slices)]))) + .06
    uv = lambda p, n: np.stack([p[:, 1], turn(p) * TURN], -1)
    return Piece('sash', field, (-wide, y0 - tails - .03, -.22), (wide, y0 + half + .04, .28), .0048, tris, uv,
                 lambda p: body_weights(p, np.full(len(p), -1.0)), hidden=lambda p: robe.trunk(p) < -.003,
                 ambient=lambda p: np.minimum(field(p), robe.solid(p)))


# ---------------------------------------------------------------- legs
def leg_weights(p):
    y = p[:, 1]
    left = p[:, 0] >= 0
    dense = np.zeros((len(p), len(INDEX)), np.float32)
    hip = smoothstep(.98, .82, y)
    knee = smoothstep(.56, .44, y)
    ankle = np.clip(smoothstep(.125, .055, y) + smoothstep(.03, .07, p[:, 2]) * smoothstep(.16, .08, y), 0, 1)
    dense[:, INDEX['pelvis']] = 1 - hip
    for tag, m in (('L', left), ('R', ~left)):
        dense[m, INDEX['thigh.' + tag]] = (hip * (1 - knee))[m]
        dense[m, INDEX['shin.' + tag]] = (hip * knee * (1 - ankle))[m]
        dense[m, INDEX['foot.' + tag]] = (hip * knee * ankle)[m]
    return pack(dense)


def trousers(top=.98, bottom=.12, thigh=.092, knee=.078, ankle=.066, gather=.007, tris=(900, 280, 80), slot='trousers', hidden=None):
    """bottom: where the leg ends (inside a boot or loose above the foot)."""
    def field(p):
        q = sym(p)
        y = p[..., 1]
        d = cone(q, (.092, .90, -.004), (.100, .50, .006), thigh, knee)
        d = union(d, cone(q, (.100, .50, .006), (.105, min(bottom, .13) - .12, -.015), knee, ankle), .03)
        d = union(d, ellipsoid(p, (0, .96, -.005), (.160, .12, .115)), .05)
        side = np.sign(p[..., 0])
        phi = np.arctan2(p[..., 0] - side * .1, p[..., 2])
        n = noise(np.stack([y * 7, phi, side * 2.0], -1))
        rings = np.abs(np.sin((y + n * .04 + .012 * np.cos(phi)) * np.pi / .052)) ** .8 - .5
        d = d - gather * (rings * (smoothstep(.36, bottom + .02, y) * 1.3 + .10) + n * 2.0 + .5 * flutes(phi, 5,
                side + n) * smoothstep(.8, .5, y))
        gap = .004 - q[..., 0] + .5 * np.maximum(y - .74, 0)
        return -union(-d, -np.maximum(gap, y - top), .012)
    cut_ = lambda p: p[..., 1] - bottom - .004 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 3)
    uv = lambda p, n: np.stack([np.arctan2(p[:, 0] - np.sign(p[:, 0]) * .1, p[:, 2]) * .08, p[:, 1]], -1)
    return Piece(slot, field, (-.24, bottom - .05, -.17), (.24, top + .02, .17), .0062, tris, uv, leg_weights, wrap=2 * np.pi * .08,
                 cut=cut_, back=slot, back_depth=.05, hidden=hidden)


def boots(top=.36, wide=.064, toe=.022, tris=(700, 220, 70), slot='boots', low=False):
    """Soft leather boots with a slightly upturned toe. low: slippers."""
    def field(p):
        q = sym(p)
        y = p[..., 1]
        foot = cone(q, (.103, .046, -.052), (.112, .040, .075), .037, .040)
        foot = union(foot, cone(q, (.112, .038, .075), (.119, .034 + toe, .158), .038, .013), .02)
        foot = union(foot, ellipsoid(q, (.106, .060, .015), (.038, .044, .075)), .02)
        if not low:
            shaft = cone(q, (.105, .10, -.018), (.101, top + .10, .000), .046, wide + .010)
            crease = np.abs(np.sin((y + .02 * np.sin(np.arctan2(q[..., 0] - .1, q[..., 2]) + 1)) * np.pi / .034)) * smoothstep(.24, .10,
                    y) * smoothstep(.05, .10, y)
            foot = union(foot, np.maximum(shaft - .0035 * crease, y - top - .035 * smoothstep(-.02, .06, q[..., 2])), .024)
            foot = -union(-foot, -(y - top - .030 * smoothstep(-.02, .06, q[..., 2])), .006)
        sole = np.maximum(foot - .0045, np.abs(y - .010) - .010)
        return union(np.maximum(foot, .004 - y), sole, .002)
    hi = (.20, (.13 if low else top + .06), .20)
    uv = lambda p, n: np.stack([p[:, 2] + p[:, 0] * .5, p[:, 1]], -1)
    return Piece(slot, field, (-.20, -.015, -.12), hi, .0048, tris, uv, leg_weights)


# ---------------------------------------------------------------- hands
def hand_frame(p):
    """Hand space for either hand: x across the palm toward the thumb (forward), y down the fingers, z out of the back of the hand."""
    q = sym(p) - W
    down = (J['fingers.L'] - W)
    down = down / np.linalg.norm(down)
    fwd = vec(-.10, .20, .97)
    fwd = fwd - down * (fwd @ down)
    fwd = fwd / np.linalg.norm(fwd)
    outward = np.cross(down, fwd)
    if outward[0] < 0:
        outward = -outward
    return np.stack([q @ fwd, q @ down, q @ outward], -1)


# across the palm, knuckle down from the wrist, length, radius
FINGERS = [(.0290, .087, .072, .0083), (.0100, .091, .080, .0087), (-.0090, .088, .073, .0082), (-.0265, .081, .058, .0072)]
BENDS = [(0, .47), (.47, .29), (.76, .24)]          # start and length of each finger bone, as a share of the finger


def finger_joints(x, y0, L, curl):
    a = curl * np.array([.45, 1.25, 1.9])
    points = [np.array([x * .95, y0 - .010, .0015])]
    for (_, share), angle, spread in zip(BENDS, a, (x * .9, 0, -x * .6)):
        points.append(points[-1] + L * share * np.array([spread, np.cos(angle), -np.sin(angle)]))
    return points, a


def finger(h, x, y0, L, r, curl, fine):
    points, a = finger_joints(x, y0, L, curl)
    d = cone(h, points[0], points[1], r * 1.06, r * .98)
    d = union(d, cone(h, points[1], points[2], r * .96, r * .88), .002)
    d = union(d, cone(h, points[2], points[3], r * .88, r * .74), .002)
    if not fine:
        return d
    for k, size in ((1, .92), (2, .80)):          # knuckles, with a skin fold over each
        back = np.array([0, np.sin(a[k] * .5), np.cos(a[k] * .5)])
        d = union(d, sphere(h, points[k] + back * r * .22, r * size), .0025)
        folds = np.sin((h[..., 1] - points[k][1]) * 2 * np.pi / .0030) * smoothstep(.0065, .002, np.abs(h[..., 1] - points[k][1]))
        d = d + .00022 * folds * (h[..., 2] > points[k][2])
    return nail(h, d, points[2], points[3], r * .74, np.array([0, np.sin(a[2]), np.cos(a[2])]))


def nail_plate(h, base, tip, r, up):
    """Distance to the outline of a nail, negative inside, and the height above the finger's axis."""
    along = (tip - base) / np.linalg.norm(tip - base)
    q = h - (tip + along * r * .05)
    u, v, w = q @ np.cross(along, up), q @ along, q @ up
    outline = np.sqrt((u / (r * .76)) ** 2 + ((v + r * .10) / (r * 1.15)) ** 2) - 1
    return np.where(w > 0, outline, np.maximum(outline, 1)) * r, w + .20 * u * u / r


def nail(h, d, base, tip, r, up):
    outline, height = nail_plate(h, base, tip, r, up)
    return union(d, np.maximum(np.maximum(outline, height - r * .93), r * .3 - height), .0012)


THUMB = [np.array(t) for t in ((.022, .018, -.007), (.0425, .050, -.0165), (.0475, .068, -.0215), (.0490, .0865, -.0250))]
THUMB_UP = np.array([.80, .10, .59])


def nail_marks(size, curl):
    """Portrait marks for a hand: 1 on the nails, 0 on skin, .5 at their outline."""
    def rig(p):
        h = hand_frame(p) / size
        nearest = nail_plate(h, THUMB[2], THUMB[3], .0076, THUMB_UP)[0]
        for i, (x, y0, L, r) in enumerate(FINGERS):
            points, a = finger_joints(x, y0, L, curl * (1 + .22 * i))
            nearest = np.minimum(nearest, nail_plate(h, points[2], points[3], r * .74, np.array([0, np.sin(a[2]), np.cos(a[2])]))[0])
        out = np.zeros((len(p), 4), np.float32)
        out[:, 0] = np.clip(.5 - nearest / .006, 0, 1)
        return out
    return rig


def hand_field(size, curl, forearm, fine=False):
    def field(p):
        h = hand_frame(p) / size
        d = ellipsoid(h, (.001, .046, -.0005), (.0405, .052, .0150))
        d = union(d, ellipsoid(h, (.024, .034, -.0085), (.0175, .031, .0150)), .012)
        d = union(d, ellipsoid(h, (-.024, .038, -.0075), (.0130, .032, .0120)), .012)
        for i, (x, y0, L, r) in enumerate(FINGERS):
            d = union(d, finger(h, x, y0, L, r, curl * (1 + .22 * i), fine), .0045)
            if fine:
                d = union(d, sphere(h, (x * .95, y0 - .010, .0062), r * .74), .006)
                d = union(d, cone(h, (x * .30, .014, .0085), (x * .93, y0 - .014, .0098), .0016, .0018), .0055)
        t0, t1, t2, t3 = THUMB
        d = union(d, cone(h, t0, t1, .0130, .0102), .010)
        d = union(d, union(cone(h, t1, t2, .0100, .0098), cone(h, t2, t3, .0098, .0074), .002), .003)
        if fine:
            d = nail(h, d, t2, t3, .0076, THUMB_UP)
            for start, middle, end in (((.030, .064, -.018), (.006, .060, -.016), (-.030, .070, -.018)),
                                       ((.036, .050, -.018), (.010, .046, -.017), (.004, .016, -.016))):
                line, _ = polyline(h, [start, middle, end])
                d = cut(d, line - .0004, .0018)
        if forearm:
            d = union(d, cone(h, (0, -forearm, 0), (0, .012, 0), .027 + .055 * max(0, forearm - .10), .0225), .018)
            if fine:
                d = union(d, sphere(h, (-.020, -.012, .010), .0065), .012)
        return d * size
    return field


def hand_weights(size):
    def weights(p):
        h = hand_frame(p) / size
        left = p[:, 0] >= 0
        dense = np.zeros((len(p), len(INDEX)), np.float32)
        thumb = smoothstep(.040, .056, h[:, 1]) * smoothstep(.034, .041, h[:, 0] - .10 * np.clip(h[:, 1] - .07, 0, 1)) * smoothstep(-.006,
                -.013, h[:, 2])
        fingers = smoothstep(.068, .098, h[:, 1]) * (1 - thumb)
        tips = smoothstep(.112, .126, h[:, 1] + np.clip(-h[:, 2] - .006, 0, 1) * .6) * (1 - thumb)
        elbow = smoothstep(.0, -.03, h[:, 1])
        for tag, m in (('L', left), ('R', ~left)):
            for bone, share in (('fingers.', fingers - tips), ('tips.', tips), ('thumb.', thumb), ('elbow.', elbow),
                                ('hand.', 1 - fingers - thumb - elbow)):
                dense[m, INDEX[bone + tag]] = np.maximum(share, 0)[m]
        return pack(dense)
    return weights


def hands(size=1.0, tris=(800, 200, 40), curl=.35, forearm=.10, hidden=None):
    c = (W + J['fingers.L']) / 2

    left = Piece('skin', hand_field(size, curl, forearm), tuple(np.maximum(c - vec(.075, .150, .080) * size, vec(.2, 0, -1))),
                 tuple(c + vec(.075, .060 + forearm, .090) * size), .0026, tuple(t // 2 for t in tris), lambda p, n: p[:, :2],
                 hand_weights(size),
                 hidden=hidden, fine=5, fine_step=.42, fine_field=hand_field(size, curl, forearm, fine=True), rig=nail_marks(size, curl))
    return [left, mirrored(left)]


def mirrored(piece):
    flip = vec(-1, 1, 1)
    return replace(piece, field=lambda p: piece.field(p * flip),
                   fine_field=(lambda p: piece.fine_field(p * flip)) if piece.fine_field else None, lo=(-piece.hi[0], *piece.lo[1:]),
                   hi=(-piece.lo[0], *piece.hi[1:]),
                   hidden=(lambda p: piece.hidden(p * flip)) if piece.hidden else None,
                   rig=(lambda p: piece.rig(p * flip)) if piece.rig else None)
