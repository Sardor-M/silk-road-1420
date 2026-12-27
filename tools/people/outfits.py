"""What each kind of person wears, as lists of pieces."""
from dataclasses import replace
import numpy as np
import sdf
from sdf import union, ellipsoid, cone, polyline, smoothstep, noise, vec, box, outside
from cloth import Robe, Sleeve, sash, trousers, boots, hands, arm, turn, sym, BIG, UPPER, WRIST, body_weights
from mesh import Piece
from headgear import SHORT_VEIL, veil_shape
from skeleton import INDEX, pack

BELTED = [(.10, .272, .235, .0), (.30, .262, .225, .0), (.60, .232, .200, 0), (.80, .203, .170, .0), (.95, .176, .142, .002),
          (1.045, .158, .124, .004),
          (1.13, .172, .134, .004), (1.27, .172, .130, -.008), (1.37, .148, .108, -.020), (1.45, .088, .080, -.028)]
LOOSE = [(.05, .292, .250, .0), (.35, .276, .230, .0), (.70, .252, .200, .0), (1.0, .222, .172, .0), (1.20, .194, .150, -.004),
         (1.33, .168, .128, -.014), (1.39, .144, .108, -.022), (1.45, .088, .080, -.028)]
NARROW = [(-.02, .057, 1.12), (.10, .062, 1.08), (UPPER, .064, 1), (.45, .058, 1.05), (.7, .062, 1.1)]


def wider(slices, x, z=None):
    return [(y, a * x, b * (z or x), c) for y, a, b, c in slices]


def tucked(piece, over, gap=.007, bulge=0):
    """Keeps an inner garment inside the one worn over it, and drops what nobody can see.
    bulge: how freely it may come forward where the outer one stands open."""
    def inside(p):
        uncovered = np.maximum(.5 * np.clip(over.hem - p[..., 1], 0, 1), bulge * np.clip(-over.edge(p), 0, .06))
        return over.solid(p) + gap - uncovered

    def field(p):
        return np.maximum(piece.field(p), inside(p))
    def hidden(p):
        gone = (over.edge(p) > .070) & (p[:, 1] > over.hem)
        return gone | piece.hidden(p) if piece.hidden else gone
    fine = None
    if piece.fine_field:
        fine = lambda p: np.maximum(piece.fine_field(p), inside(p))
    return replace(piece, field=field, fine_field=fine, hidden=hidden)


def under(robe, over, tris=(520, 180, 50), slot='under', arms=False, hidden=None, gap=.007):
    """The layer beneath, kept only where the outer robe lets it show."""
    layer = robe.pieces(tris, slot=slot, back=slot, hidden=hidden)[0]
    if not arms:
        layer = replace(layer, hidden=lambda p: robe.sleeve.field(p) < robe.trunk(p))
    return tucked(layer, over, gap)


def covered_hands(sleeve_end, **kw):
    return hands(hidden=lambda p: arm(p)[0] < sleeve_end - .16, **kw)


def merchant():
    """Long robe, left side over right, sash, a second robe beneath, soft boots."""
    end = WRIST + .035
    outer = Robe(BELTED, Sleeve(NARROW, end, .0060, seed=1.3), hem=.335, neck=1.30, folds=.022, seed=1.0)
    inner = replace(outer, inside=outer, hem=.265, neck=1.40, neck_wide=.062, front='closed', sleeve=Sleeve(NARROW, .1))
    return [*outer.pieces(trim=.026), under(inner, outer), sash(outer),
            tucked(trousers(top=.60, bottom=.350, tris=(260, 100, 24)), inner, gap=.045), boots(), *covered_hands(end)]


def chapan():
    """Quilted coat worn open, its long sleeves hiding the hands."""
    end = WRIST + .150
    outer = Robe(LOOSE, Sleeve([(-.02, .062, 1.15), (.12, .070, 1.1), (UPPER, .072, 1.1), (.48, .062, 1.1), (.8, .056, 1.1)], end, .0085,
                               seed=2.1), hem=.40, neck=1.36, front='open',
                 folds=.016, count=8, seed=2.0, belted=False, hem_wave=.006)
    inner = Robe(wider(BELTED, .97), Sleeve(NARROW, .1), hem=.50, neck=1.38, neck_wide=.062, front='closed', folds=.018, count=9,
                 seed=6.0)
    return [*outer.pieces(trim=.034), under(inner, outer, gap=.022), tucked(sash(inner, tails=.22, side=1, tris=(420, 140, 40)), outer),
            tucked(trousers(top=.51, bottom=.290, thigh=.084, knee=.076, ankle=.074, tris=(460, 150, 46)), inner, gap=.045),
            boots(top=.30), *covered_hands(end)]


def scholar():
    """Full, plain, ankle-long robe with wide sleeves over a belted one."""
    end = WRIST + .100
    wide = Sleeve([(-.02, .062, 1.15), (.12, .070, 1.2), (UPPER, .076, 1.45), (.48, .078, 1.75), (.8, .084, 1.9)], end, .0050, drop=.045,
                  seed=3.1)
    outer = Robe(wider(LOOSE, 1.02), wide, hem=.125, neck=1.34, front='open', folds=.024, count=10, seed=3.0, belted=False, hem_wave=.007)
    inner = Robe(wider(BELTED, .97), Sleeve(NARROW, .1), hem=.150, neck=1.39, neck_wide=.062, front='closed', folds=.020, count=9,
                 seed=7.0)
    return [*outer.pieces((2500, 800, 240)), under(inner, outer, (620, 200, 60), gap=.014),
            tucked(sash(inner, knot=False, tris=(360, 120, 36)), outer), boots(top=.2, tris=(420, 140, 44)), *covered_hands(end)]


def worker():
    """Short tunic, sleeves rolled above the elbow, loose trousers, slippers."""
    end = UPPER + .030
    roll = Sleeve([(-.02, .057, 1.12), (.12, .064, 1), (UPPER - .05, .068, 1.05), (UPPER, .069, 1.05), (.6, .069, 1.05)], end, .0075,
                  seed=4.4)
    coat = Robe(wider(BELTED, .98), roll, hem=.64, neck=1.33, folds=.020, count=9, seed=5.0, part=.86, spread=.22, hem_wave=.010)

    def cuff(p):
        s, side, fore, _ = arm(p)
        ring = np.hypot(side, fore) - .073
        folds = np.sin(np.arctan2(side, fore) * 3 + s * 160)
        return np.sqrt((ring / .017) ** 2 + ((s - end + .012) / .030) ** 2) * .017 - .017 - .0016 * folds

    hem = Piece('lining', cuff, (-.41, .99, -.14), (.41, 1.23, .11), .0046, (360, 120, 36),
                lambda p, n: np.stack([np.arctan2(p[:, 0], p[:, 2]) * .1, p[:, 1]], -1),
                lambda p: body_weights(p, np.full(len(p), 1.0)))
    return [*coat.pieces((1700, 560, 170), trim=.018, trim_tris=(300, 100, 36)), hem, sash(coat, half=.036, tails=.18,
            tris=(620, 190, 54)),
            tucked(trousers(top=.96, bottom=.088, thigh=.098, knee=.086, ankle=.062, gather=.010, tris=(1300, 400, 120)), coat, gap=.050),
            boots(low=True, tris=(420, 140, 44)), *hands(tris=(1000, 260, 60), forearm=.24, curl=.5)]


def guard():
    """Lamellar coat over a robe, belt, sabre, bow case and quiver."""
    plate = Sleeve([(-.02, .068, 1.1), (.12, .080, 1.05), (.26, .094, 1.05), (.6, .094, 1.05)], .235, .0008, seed=1)
    coat = Robe(wider(BELTED, 1.05), plate, hem=.60, neck=1.41, neck_wide=.066, front='lap', folds=.006, count=8, seed=8.0, part=.90,
                spread=.30, shoulder=.058, hem_wave=.0, drag=.0008)
    end = WRIST - .005
    robe = replace(coat, inside=Robe(wider(BELTED, 1.05), plate, hem=.36, folds=.016, count=9, seed=8.0), hem=.36,
                   sleeve=Sleeve(NARROW, end, .0055, seed=5.2), front='closed', neck=1.45, inset=.012)
    belt = sash(coat, half=.024, thick=.010, knot=False, tris=(420, 140, 40))

    def bowcase(p):
        q = sdf.rotate(p, (.215, .90, -.02), 0, .42)
        y = q[..., 1]
        curve = .035 * np.sin((y - .62) * 5.0)
        w = np.interp(y, [.58, .72, .95, 1.06], [.030, .058, .080, .070]).astype(np.float32)
        d = outside(np.abs(q[..., 2] + .02 - curve) - w, np.abs(q[..., 0] - .222) - .010, np.maximum(.60 - y, y - 1.04)) - .010
        bow, _ = polyline(q, [(.222, 1.0, .0), (.222, 1.10, .035), (.222, 1.20, .010), (.222, 1.27, .040)])
        return union(d, bow - .0095, .006)

    def quiver(p):
        q = sdf.rotate(p, (-.215, .90, -.05), 0, .50)
        y = q[..., 1]
        w = np.interp(y, [.62, .70, .98], [.060, .050, .042]).astype(np.float32)
        return outside(np.abs(q[..., 2] + .05) - w, np.abs(q[..., 0] + .222) - .016, np.maximum(.64 - y, y - .98)) - .010

    def arrows(p):
        q = sdf.rotate(p, (-.215, .90, -.05), 0, .50)
        d = np.full(p.shape[:-1], BIG, np.float32)
        for i in range(6):
            x, z = -.222 + (.009 if i % 2 else -.009), -.05 + (i - 2.5) * .014
            top = 1.10 + .012 * np.sin(i * 2.3)
            fin = np.sqrt(np.maximum(np.abs(q[..., 2] - z) - .0065, 0) ** 2 + (q[..., 0] - x) ** 2 + np.maximum(np.abs(q[...,
                    1] - top) - .032, 0) ** 2) - .0036
            d = np.minimum(d, np.minimum(fin, cone(q, (x, .95, z), (x, top + .05, z), .0035, .0035)))
        return d

    def sabre(p):
        q = sdf.rotate(p, (.17, .95, .06), 0, .95)
        d, s = polyline(q, [(.205, 1.03, .06), (.208, .85, .06), (.210, .62, .045), (.212, .40, .010), (.212, .27, -.025)])
        d = d - np.interp(s, [0, .7, .78], [.0155, .012, .006])
        grip = cone(q, (.205, 1.03, .06), (.203, 1.13, .072), .011, .0125)
        bar = box(q, (.205, 1.035, .06), (.008, .007, .045), .005)
        return np.minimum(d, np.minimum(grip, bar))
    flat = lambda p, n: np.stack([p[:, 2], p[:, 1]], -1)
    hip = lambda p: _hip(p)
    gear = [Piece('prop', bowcase, (.17, .45, -.42), (.28, 1.36, .25), .0052, (420, 140, 50), flat, hip),
            Piece('prop', quiver, (-.28, .55, -.40), (-.17, 1.06, .16), .0050, (260, 90, 30), flat, hip),
            Piece('prop2', arrows, (-.26, .84, -.36), (-.18, 1.24, -.02), .0030, (420, 120, 30), flat, hip),
            Piece('metal', sabre, (.17, .30, -.75), (.25, 1.20, .20), .0044, (320, 110, 30), flat, hip)]
    return [*coat.pieces((1500, 520, 170), trim=.020, trim_tris=(360, 120, 40)), under(robe, coat, (1100, 360, 100), arms=True), belt,
            tucked(trousers(top=.55, bottom=.385, tris=(160, 70, 16)), robe), boots(top=.40), *covered_hands(end), *gear]


def _hip(p):
    dense = np.zeros((len(p), len(INDEX)), np.float32)
    dense[:, INDEX['pelvis']] = 1
    return pack(dense)


def woman():
    """Long dress under an open robe; the veil is a separate piece of headgear."""
    end = WRIST + .070
    slim = [(-.02, .050, 1.1), (.12, .053, 1), (UPPER, .056, 1.05), (.45, .055, 1.25), (.75, .062, 1.6)]
    dress = Robe([(.03, .272, .245, .0), (.30, .240, .212, .0), (.62, .206, .180, .0), (.85, .180, .152, .0), (1.0, .156, .126, .0),
                  (1.09, .134, .106, .002), (1.17, .140, .110, .004), (1.27, .150, .112, -.004), (1.37, .140, .096, -.018),
                  (1.45, .085, .074, -.026)],
                 Sleeve(slim, end, .0055, seed=6.6), hem=.075, neck=1.40, neck_wide=.058, front='closed', folds=.022, count=12, seed=9.0,
                 waist=1.09, shoulder=.046, bust=.024)
    coat = Robe(wider(dress.slices, 1.075, 1.09), Sleeve([(s, r + .012, e) for s, r, e in slim], WRIST - .10, .0060, seed=7.6), hem=.20,
                neck=1.30, front='open', folds=.022, count=12, seed=9.0, waist=1.09, shoulder=.052, bust=.026)
    # every woman wears a veil: what the shorter one always covers is left out, so no shoulder comes through it
    solid, edge, _ = veil_shape(*SHORT_VEIL)
    veiled = lambda p: (solid(p) < -.004 + .04 * smoothstep(1.28, 1.34, p[:, 1])) & (edge(p) > .045) & (arm(p)[0] < .13)
    return [*coat.pieces((1700, 560, 170), trim=.028, trim_tris=(440, 150, 50), hidden=veiled), under(dress, coat, (1000, 340, 100),
            arms=True, hidden=veiled), tucked(sash(dress, y0=1.09, half=.026, thick=.024, tails=.42, tris=(480, 150, 44)), coat, bulge=.9),
            boots(top=.12, low=True, tris=(260, 90, 30)), *covered_hands(end, size=.9)]


def dervish():
    """Patched wool cloak with a ragged hem over a coarse shirt."""
    end = UPPER + .10
    cloak = Robe(wider(LOOSE, .92, 1.0), Sleeve([(-.02, .074, 1.1), (.12, .076, 1.2), (UPPER, .072, 1.45), (.7, .074, 1.7)], end, .0085,
                                                drop=.03, seed=8.2), hem=.30, neck=1.33, front='open', folds=.024, count=7, seed=11.0,
                 belted=False, hem_wave=.022)
    e2 = WRIST - .04
    shirt = Robe(wider(BELTED, .97), Sleeve(NARROW, e2, .0070, seed=3.3), hem=.42, neck=1.36, neck_wide=.064, front='closed', folds=.020,
                 count=8, seed=12.0, hem_wave=.014)
    belt = sash(shirt, half=.022, thick=.012, tails=.34, tris=(420, 140, 40))
    return [*cloak.pieces(), under(shirt, cloak, (900, 300, 90), arms=True), tucked(belt, cloak, bulge=.9),
            tucked(trousers(top=.60, bottom=.088, tris=(460, 150, 44)), shirt, gap=.045),
            boots(low=True, tris=(380, 120, 40)), *covered_hands(e2)]


def child():
    """Belted tunic and trousers, cut chunky; drawn at child scale with a larger head."""
    end = WRIST - .02
    fat = [(s, r + .008, e) for s, r, e in NARROW]
    coat = Robe(wider(BELTED, 1.05, 1.12), Sleeve(fat, end, .0080, seed=9.1), hem=.47, neck=1.38, folds=.022, count=8, seed=13.0,
                part=.75)
    return [*coat.pieces((1300, 440, 140), trim=.030, trim_tris=(560, 160, 50)), sash(coat, half=.044, tails=.22, tris=(480, 150, 44)),
            tucked(trousers(top=.66, bottom=.088, thigh=.080, knee=.078, ankle=.070, gather=.010, tris=(560, 180, 54)), coat, gap=.022),
            boots(low=True, tris=(320, 110, 36)), *covered_hands(end, size=1.0)]


def traveller():
    """The visitor's own coat: belted, cut close to the body and clear of the boots, with bare hands."""
    end = WRIST - .010
    cut = [(.10, .236, .214, .0), (.30, .228, .206, .0), (.60, .208, .184, 0), (.80, .186, .160, .0), (.95, .165, .134, .002),
           (1.045, .147, .116, .004), (1.13, .158, .124, .004), (1.27, .164, .122, -.008), (1.37, .144, .104, -.020),
           (1.45, .086, .078, -.028)]
    slim = Sleeve([(-.02, .053, 1.12), (.10, .056, 1.08), (UPPER, .053, 1), (.42, .046, 1.03), (.53, .040, 1.06), (.7, .040, 1.06)], end,
                  .0042, seed=4.1)
    outer = Robe(cut, slim, hem=.415, neck=1.31, folds=.017, count=10, seed=4.0, shoulder=.046, hem_wave=.005, drag=.0035)
    inner = replace(outer, inside=outer, hem=.44, neck=1.40, neck_wide=.060, front='closed')
    return [*outer.pieces((2700, 900, 260), trim=.020), under(inner, outer, gap=.018),
            sash(outer, half=.036, thick=.012, tails=.26, tris=(820, 260, 70)),
            tucked(trousers(top=.66, bottom=.300, thigh=.084, knee=.074, ankle=.070, tris=(620, 200, 56)), inner, gap=.045),
            boots(top=.33, wide=.058, tris=(900, 280, 80)), *hands(tris=(1000, 260, 60), curl=.42)]


class Seated(Robe):
    """Cross-legged. The hips stay at standing height here; the sitting clips lower them."""
    FLOOR = .835

    def folded(self, p):
        q = sym(p)
        d = cone(q, (.085, .925, -.01), (.300, .905, .235), .092, .070)                     # thigh
        shin = cone(p, (.300, .895, .240), (-.050, .872, .315), .064, .048)
        shin = np.minimum(shin, cone(p, (-.300, .895, .240), (.060, .872, .270), .064, .048))
        d = union(d, shin, .06)
        d = union(d, ellipsoid(p, (0, .860, .03), (.265, .060, .235)), .06)                  # cloth pooled on the ground
        ray = np.arctan2(q[..., 0] - .06, p[..., 2] + .05)
        dist = np.hypot(q[..., 0] - .06, p[..., 2] + .05)
        fold = np.sin(ray * 13 + 3 * noise(p * 6) + self.seed) * smoothstep(.06, .20, dist) * smoothstep(.985, .93, p[..., 1])
        return d - .0075 * fold - .010 * noise(p * vec(10, 12, 10) + 4)

    def drape(self, p):
        return union(super().drape(p), self.folded(p), .075)

    def armness(self, p):
        # at rest the hands hang beside the knees, which must not follow them
        return np.minimum(super().armness(p), self.folded(p) - self.sleeve.field(p))

    def opening(self, p):
        return np.full(p.shape[:-1], BIG, np.float32)

    def edge(self, p):
        floor = p[..., 1] - self.FLOOR
        return np.minimum(super().edge(p), floor)

    def weights(self, p):
        b, w = super().weights(p)
        skirt = np.array([n.startswith(('skirt', 'hem')) for n in INDEX])
        b = b.copy()
        b[skirt[b]] = INDEX['pelvis']
        dense = np.zeros((len(p), len(INDEX)), np.float32)
        np.add.at(dense, (np.arange(len(p))[:, None].repeat(4, 1), b), w)
        return pack(dense)


def seated():
    end = WRIST + .02
    slices = [(.80, .185, .150, .0), (.95, .172, .140, .002), *BELTED[5:]]
    robe = Seated(slices, Sleeve(NARROW, end, .0065, seed=2.7), hem=.80, neck=1.30, folds=.012, seed=14.0)
    shirt = replace(robe, inside=robe, neck=1.40, neck_wide=.062, front='closed', sleeve=Sleeve(NARROW, .1))
    def feet(p):
        d = cone(p, (.085, .868, .285), (.205, .868, .320), .034, .028)
        return np.minimum(union(d, cone(p, (.205, .868, .320), (.255, .872, .318), .028, .016), .01), cone(p, (-.10, .866, .325),
                (-.215, .868, .345), .034, .020))
    lo, hi = robe.bounds()
    wide = (.42, hi[1], .43)
    low = (-.42, .815, -.26)
    def fit(piece):
        return replace(piece, lo=low, hi=wide)
    def shows(p):
        return ((robe.edge(p) > .07) & (robe.solid(p) < .004)) | (p[:, 1] < 1.2)
    out = [fit(x) for x in robe.pieces((2300, 760, 230), trim=.026)]
    out.append(fit(replace(shirt.pieces((240, 80, 24), slot='under', back='under')[0], hidden=shows)))
    return [*out, sash(robe, tails=.13, tris=(620, 190, 54)), Piece('boots', feet, (-.30, .82, .22), (.32, .92, .40), .0045,
                                                                    (260, 90, 30), lambda p, n: p[:, [0, 2]], _hip,
                                                                    hidden=lambda p: robe.solid(p) < -.004), *covered_hands(end)]


OUTFITS = {f.__name__: f for f in (merchant, chapan, scholar, worker, guard, woman, dervish, child, seated,
                                     traveller)}
