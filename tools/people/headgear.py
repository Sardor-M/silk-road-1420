"""Turbans, caps, helmets and head coverings, all fitted to the same skull."""
import numpy as np
import hair
from sdf import union, ellipsoid, cone, sphere, polyline, smoothstep, noise, vec, rotate, loft
from cloth import flutes
from heads import ORIGIN, in_body
from mesh import Piece
from skeleton import rigid, INDEX, pack

HEAD = rigid('head')


def round_uv(r, y0=0.0):
    """Cloth running round the head."""
    return lambda p, n: np.stack([np.arctan2(p[:, 0] - ORIGIN[0], p[:, 2] - ORIGIN[2]) * r, (p[:, 1] - ORIGIN[1] - y0) * 1.2], -1)


def dome_uv(p, n):
    q = p - ORIGIN
    return np.stack([np.arctan2(q[:, 0], q[:, 2]) * .09, np.hypot(q[:, 0], q[:, 2]) + q[:, 1]], -1)


# ---------------------------------------------------------------- turbans
def around_band(q, band, i):
    """One turn of the scarf: distance to it, angle round the head, and angle round the scarf's own bulge."""
    y, rx, rz, thick, high, tilt, roll, cz = band
    w = rotate(rotate(q, (0, y, cz), 0, tilt), (0, y, cz), 2, roll)
    angle = np.arctan2(w[..., 0] / rx, (w[..., 2] - cz) / rz)
    out = (np.hypot(w[..., 0] / rx, (w[..., 2] - cz) / rz) - 1) * (rx + rz) * .5
    up = w[..., 1] - y - .003 * np.sin(angle * 2 + i * 2.1)
    swell = 1 + .10 * np.sin(angle * 3 + i * 1.7) + .06 * np.sin(angle * 5 + i)
    ring = (np.sqrt((out / (thick * swell)) ** 2 + (up / (high * swell)) ** 2) - 1) * min(thick, high) * swell
    return ring, angle, np.arctan2(up / high, out / thick)


def pleats(angle, bulge, i, fine):
    """Folds running along the scarf. They wander, merge and part."""
    soft = np.sin(bulge * 5 + np.sin(angle * 2 + i) * 1.3 + i * 1.9) * .5 + np.sin(bulge * 9 - angle * 1.5 + i) * .25
    if not fine:
        return .0016 * soft
    drift = noise(np.stack([np.sin(angle) * 1.6 + i * 3.1, np.cos(angle) * 1.6, bulge * .7], -1).astype(np.float32))
    sharp = 1 - 1.7 * np.abs(np.sin(bulge * 4.2 + drift * 3.2 + i)) ** .55
    small = 1 - 1.7 * np.abs(np.sin(bulge * 9.5 - drift * 4.5 + angle * .5 + i * 2.2)) ** .6
    return .0011 * soft + .0017 * sharp + .0008 * small * (.6 + drift)


def wraps_field(bands, crease=.007, fine=False):
    """A turban is a long scarf wound at changing slants: each turn is a flattened, tilted ring."""
    def field(q):
        d = np.full(q.shape[:-1], 9, np.float32)
        for i, band in enumerate(bands):
            ring, angle, bulge = around_band(q, band, i)
            d = union(d, ring - pleats(angle, bulge, i, fine), crease * (.45 if fine else 1))
        return d
    return field


def wound_uv(bands):
    """Runs the cloth's pattern along each turn; the triangle's centre decides which turn it belongs to."""
    def uv(p, c):
        q, qc = p - ORIGIN, c - ORIGIN
        at = [around_band(qc, band, i) for i, band in enumerate(bands)]
        turn = np.argmin([ring for ring, _, _ in at], 0)
        out = np.zeros((len(p), 2), np.float32)
        for i, band in enumerate(bands):
            m = turn == i
            _, angle, bulge = around_band(q[m], band, i)
            # the scarf's own seam faces the crown, out of sight
            middle_bulge = (at[i][2][m] + 1.25 * np.pi) % (2 * np.pi) - 1.25 * np.pi
            near = lambda a, middle: middle + (a - middle + np.pi) % (2 * np.pi) - np.pi
            out[m, 0] = near(bulge, middle_bulge) * band[3] * 1.25 + i * .23
            out[m, 1] = near(angle, at[i][1][m]) * (band[1] + band[2]) * .5
        return out
    return uv


def bands(count, y0, y1, rx0, rx1, thick, high, slant, seed, lean=-.16):
    r = np.random.default_rng(seed)
    out = []
    for i in range(count):
        t = i / max(1, count - 1)
        bulge = np.sin(np.pi * (t * .8 + .12))
        rx = (rx0 + (rx1 - rx0) * bulge) * (1 - .22 * max(0, t - .45) / .55)     # draws in toward the crown
        out.append((y0 + (y1 - y0) * t, rx, rx * 1.17, thick * (.85 + .3 * bulge) * r.uniform(.92, 1.1), high * r.uniform(.92, 1.12),
                    lean + slant * .35 * r.uniform(-1, 1), slant * (1 if i % 2 else -1) * r.uniform(.6, 1.15), -.012 - .004 * t))
    return out


def turban(name, count, y0, y1, rx0, rx1, thick, high, slant, seed, peak=None, tail=0, tris=(1300, 380, 100)):
    b = bands(count, y0, y1, rx0, rx1, thick, high, slant, seed)
    wound, wound_fine = wraps_field(b), wraps_field(b, fine=True)
    top = y1 + high * .2
    core = lambda q: ellipsoid(q, (0, top - .055, -.014), (rx1 * .93, .068, rx1 * 1.08)) - .0016 * np.sin(np.arctan2(q[..., 0],
            q[..., 2]) * 3 + np.hypot(q[..., 0], q[..., 2]) * 210)

    def cloth(q, wound=wound):
        d = union(wound(q), core(q), .012)
        if tail:
            # loose end hanging behind the left ear
            pts = [(.030, y0 + .005, -.105), (.036, y0 - .05, -.118), (.040, y0 - tail * .6, -.128), (.044, y0 - tail, -.125)]
            dist, s = polyline(q, pts)
            wide = .020 + .010 * s / tail
            fold = .0030 * np.sin((q[..., 0] - .036) * 330 + s * 14)
            zc = np.interp(q[..., 1], [y0 - tail, y0 - tail * .6, y0 - .05, y0 + .005], [-.125, -.128, -.118, -.100]).astype(np.float32)
            across = np.maximum(np.abs(q[..., 0] - .030 - .10 * np.clip(y0 - q[..., 1], 0, 1)) - wide, 0)
            along = np.maximum(np.maximum(y0 - tail - q[..., 1], q[..., 1] - y0 - .01), 0)
            ribbon = np.sqrt(across ** 2 + along ** 2 + (q[..., 2] - zc - fold) ** 2) - .0042
            d = union(d, ribbon, .006)
        return d
    f = in_body(cloth)
    r = rx1 + thick
    lo = ORIGIN + vec(-r - .03, y0 - .06 - tail, -r * 1.2 - .06)
    hi = ORIGIN + vec(r + .03, y1 + high + .065, r * 1.2 + .03)

    def hidden(p):
        q = p - ORIGIN
        return (ellipsoid(q, (0, .030, -.010), (.072, .086, .086)) < 0)

    def weights(p):
        dense = np.zeros((len(p), len(INDEX)), np.float32)
        q = p - ORIGIN
        t = smoothstep(y0 - .05, y0 - .22, q[:, 1]) * .8
        dense[:, INDEX['head']] = 1 - t
        dense[:, INDEX['chest']] = t
        return pack(dense)
    def scarf_uv(p, c):
        loose = c[:, 1] - ORIGIN[1] < y0 - .03
        return np.where(loose[:, None], p[:, :2] - ORIGIN[:2], wound_uv(b)(p, c))
    pieces = [Piece('head_cloth', f, lo, hi, .0026, tris, scarf_uv, weights, sewn=True, hidden=hidden,
                    fine_field=in_body(lambda q: cloth(q, wound_fine)), fine=5)]
    if peak:
        h, w, ribs = peak
        def cap(q):
            y = q[..., 1]
            t = np.clip((y - top + .03) / (h + .03), 0, 1)
            rr = w * np.sqrt(np.clip(1 - t ** 2.2, 0, 1)) + .002
            a = np.arctan2(q[..., 0], q[..., 2] + .014)
            ridge = .0016 * np.cos(a * ribs) * (1 - t)
            return np.maximum((np.hypot(q[..., 0], q[..., 2] + .014) - rr - ridge) * .85, np.maximum(top - .035 - y, y - top - h))
        g = in_body(cap)
        pieces.append(Piece('cap', g, ORIGIN + vec(-w - .01, top - .05, -w - .03), ORIGIN + vec(w + .01, top + h + .01, w + .01), .0026,
                            (220, 80, 26), dome_uv, HEAD, wrap=2 * np.pi * .09, hidden=lambda p: f(p) < -.004,
                            ambient=lambda p: np.minimum(f(p), g(p))))
    return name, pieces


# ---------------------------------------------------------------- caps
def cap_shell(q, grow=0.0):
    return ellipsoid(q, (0, .034, -.011), (.0815 + grow, .092 + grow, .0965 + grow))


def felt_hat(name, crown, brim, split, tris=(700, 220, 80)):
    """Timurid riding hat: tall felt crown with the brim turned up, split at the front."""
    def cap(q):
        y = q[..., 1]
        t = np.clip((y - .045) / crown, 0, 1)
        r = .083 * (1 - t ** 1.7 * .80) + .004 * np.sin(np.pi * t)
        d = (np.hypot(q[..., 0], (q[..., 2] + .011) / 1.16) - r) * .82
        a = np.arctan2(q[..., 0], q[..., 2] + .011)
        d = d - .0014 * np.cos(a * 6) * (1 - t)
        tip = sphere(q, (0, .045 + crown, -.012), .0085)
        return union(np.maximum(d, np.maximum(.028 - y, y - .045 - crown)), tip, .008)
    def rim(q):
        y = q[..., 1]
        a = np.arctan2(q[..., 0], q[..., 2] + .011)
        gap = smoothstep(split + .05, split - .05, np.abs(a)) if split else 0
        high = brim * (1 + .18 * np.cos(a * 2) + (.25 * np.exp(-((np.abs(a) - split - .22) / .16) ** 2) if split else 0)) * (1 - gap)
        t = np.clip((y - .036) / brim, 0, 1.3)
        r = .0905 + .016 * t ** 1.5
        d = np.abs(np.hypot(q[..., 0], (q[..., 2] + .011) / 1.16) - r) - .0048
        return -union(-d * .85, -np.maximum(.030 - y, y - .038 - high), .006)
    g, h = in_body(cap), in_body(rim)
    both_ = lambda p: np.minimum(g(p), h(p))
    s = .0026
    lo, hi = ORIGIN + vec(-.13, .015, -.145), ORIGIN + vec(.13, .07 + crown, .125)
    return name, [Piece('cap', g, lo, hi, s, tris, dome_uv, HEAD, wrap=2 * np.pi * .09,
                        hidden=lambda p: (cap_shell(p - ORIGIN, -.010) < 0), ambient=both_),
                  Piece('trim', h, lo, ORIGIN + vec(.13, .06 + brim * 1.5, .125), s, (620, 200, 70), round_uv(.1), HEAD,
                        wrap=2 * np.pi * .1, hidden=lambda p: g(p) < -.003, ambient=both_)]


def fur_hat(name, crown=.085):
    def cap(q):
        a = np.arctan2(q[..., 0], q[..., 2] + .011)
        d = ellipsoid(q, (0, .050, -.011), (.083, .035 + crown, .094))
        panels = np.abs(np.sin(a * 3)) ** .5
        d = d - .0030 * panels + .002
        return union(np.maximum(d, .035 - q[..., 1]), sphere(q, (0, .086 + crown, -.011), .0095), .006)
    def fur(q):
        w = rotate(q, (0, .035, -.01), 0, -.12)
        R = (np.hypot(w[..., 0] / .092, (w[..., 2] + .011) / .107) - 1) * .099
        d = (np.sqrt((R / .021) ** 2 + ((w[..., 1] - .037) / .026) ** 2) - 1) * .021
        tuft = noise(q * 150) * .6 + noise(q * vec(70, 40, 70)) * .6
        return d - .0048 * tuft
    g, h = in_body(cap), in_body(fur)
    both_ = lambda p: np.minimum(g(p), h(p))
    lo, hi = ORIGIN + vec(-.13, -.005, -.145), ORIGIN + vec(.13, .11 + crown, .135)
    pelt = Piece('fur', h, lo, ORIGIN + vec(.13, .085, .135), .0026, (900, 260, 80), round_uv(.1), HEAD, wrap=2 * np.pi * .1,
                 ambient=both_, fuzz=lambda p: np.full(len(p), .30),
                 hidden=lambda p: ellipsoid(p - ORIGIN, (0, .030, -.010), (.074, .088, .089)) < 0, fine=2)
    return name, [Piece('cap', g, lo, hi, .0026, (600, 200, 70), dome_uv, HEAD, wrap=2 * np.pi * .09,
                        hidden=lambda p: (cap_shell(p - ORIGIN, -.010) < 0) | (h(p) < -.003), ambient=both_),
                  pelt, lambda: hair.portrait_only(hair.pelt(pelt, fur, 1500))]


def skullcap(name):
    def cap(q):
        a = np.arctan2(q[..., 0], q[..., 2] + .011)
        d = ellipsoid(q, (0, .052, -.013), (.082, .078, .095))
        d = d - .0014 * np.abs(np.cos(a * 4))
        band = np.maximum(np.abs(q[..., 1] - .062 + .06 * (q[..., 2])) - .012, np.abs(d) - .0030)
        return union(np.maximum(d, .050 - q[..., 1] - .06 * q[..., 2]), band, .002)
    g = in_body(cap)
    return name, [Piece('cap', g, ORIGIN + vec(-.1, .03, -.125), ORIGIN + vec(.1, .145, .1), .0026, (520, 170, 60), dome_uv, HEAD,
                        wrap=2 * np.pi * .09,
                        hidden=lambda p: cap_shell(p - ORIGIN, -.012) < 0)]


def dervish_hat(name):
    """Tall felt cap with a wound band."""
    def cap(q):
        t = np.clip((q[..., 1] - .03) / .20, 0, 1)
        r = .082 - .030 * t ** 1.3 + .0016 * np.sin(q[..., 1] * 60 + q[..., 0] * 20)
        d = np.hypot(q[..., 0], (q[..., 2] + .012) / 1.14) - r
        return -union(-d, -np.maximum(.03 - q[..., 1], np.abs(q[..., 1] - .03 + (q[..., 2]) * .12) - .185), .045)
    turns = [(.045, .0905, .104, .011, .013, -.12, .05, -.011), (.064, .088, .101, .010, .013, -.10, -.07, -.011)]
    band = wraps_field(turns, .004)
    g, h = in_body(cap), in_body(band)
    both_ = lambda p: np.minimum(g(p), h(p))
    lo, hi = ORIGIN + vec(-.125, .005, -.14), ORIGIN + vec(.125, .235, .125)
    return name, [Piece('cap', g, lo, hi, .0028, (420, 150, 60), dome_uv, HEAD, wrap=2 * np.pi * .09,
                        hidden=lambda p: (h(p) < -.003) | (cap_shell(p - ORIGIN, -.01) < 0), ambient=both_),
                  Piece('head_cloth', h, lo, ORIGIN + vec(.125, .10, .125), .0026, (560, 180, 50), wound_uv(turns), HEAD, sewn=True,
                        ambient=both_,
                        hidden=lambda p: g(p) < -.002, fine_field=in_body(wraps_field(turns, .004, fine=True)))]


def helmet(name):
    """Pointed steel helmet with a mail curtain."""
    def bowl(q):
        y = q[..., 1]
        t = np.clip((y - .035) / .125, 0, 1)
        r = .088 * np.sqrt(np.clip(1 - t ** 1.75, 0, 1)) + .0035
        a = np.arctan2(q[..., 0], q[..., 2] + .011)
        d = (np.hypot(q[..., 0], (q[..., 2] + .011) / 1.15) - r - .0014 * np.abs(np.cos(a * 6))) * .8
        d = np.maximum(d, np.maximum(.032 - y, y - .162))
        rim = np.maximum(np.abs(np.hypot(q[..., 0], (q[..., 2] + .011) / 1.15) - .0915) - .0035, np.abs(y - .040) - .009)
        spike = cone(q, (0, .150, -.011), (0, .215, -.011), .0075, .0022)
        return union(union(d, rim, .002), spike, .012)
    def mail(q):
        a = np.abs(np.arctan2(q[..., 0], q[..., 2] + .011))
        y = q[..., 1]
        t = np.clip((.04 - y) / .15, 0, 1)
        r = .0905 + .020 * t + .0030 * np.sin(a * 9) * t
        d = np.abs(np.hypot(q[..., 0], (q[..., 2] + .011) / 1.13) - r) - .0035
        lowest = -.115 + .015 * np.cos(a * 9)
        return np.maximum(np.maximum(d, np.maximum(lowest - y, y - .045)), (.98 - a) * .09)
    g, h = in_body(bowl), in_body(mail)
    both_ = lambda p: np.minimum(g(p), h(p))
    def weights(p):
        dense = np.zeros((len(p), len(INDEX)), np.float32)
        t = smoothstep(-.03, -.12, (p - ORIGIN)[:, 1]) * .5
        dense[:, INDEX['head']] = 1 - t
        dense[:, INDEX['chest']] = t
        return pack(dense)
    return name, [Piece('metal', g, ORIGIN + vec(-.11, .02, -.125), ORIGIN + vec(.11, .225, .11), .0026, (720, 240, 80), dome_uv, HEAD,
                        wrap=2 * np.pi * .09, hidden=lambda p: cap_shell(p - ORIGIN, -.01) < 0, ambient=both_),
                  Piece('trim', h, ORIGIN + vec(-.13, -.14, -.145), ORIGIN + vec(.13, .055, .11), .0030, (620, 180, 60), round_uv(.1),
                        weights, wrap=2 * np.pi * .1, ambient=both_)]


# ---------------------------------------------------------------- women's coverings
SHORT_VEIL = (1.10, .94)


def veil_shape(length, spread, room=0.0):
    """Outside of the cloth, and the line where it ends."""
    def cloth_solid(p):
        q = p - ORIGIN
        y = p[..., 1]
        a = np.arctan2(p[..., 0], p[..., 2] + .02)
        head = ellipsoid(q, (0, .026, -.014), (.0905, .102, .106))
        # neck and shoulders, then hanging
        body = loft(p, [(length - .1, .245 * spread, .20 * spread, -.075), (1.0, .285 * spread, .185 * spread, -.052),
                        (1.22, .290 * spread, .198, -.034), (1.33, .266, .180, -.030), (1.415, .222, .150, -.028),
                        (1.47, .128, .102, -.022), (1.52, .097, .100, -.010), (1.58, .092, .100, 0)])
        across = p.copy()
        across[..., 0] = np.abs(p[..., 0])
        body = union(body, cone(across, (.050, 1.428, -.026), (.192, 1.345, -.018), .086, .078), .03)     # room for the shoulders
        d = union(head, body - room * smoothstep(1.55, 1.475, y), .035)
        fall = smoothstep(1.50, 1.05, y)
        drift = noise(np.stack([np.sin(a) * 1.8, y * 2.4, np.cos(a) * 1.8], -1))
        gather = flutes(a, 13, 2.6 * drift) * (.45 + .5 * drift) + flutes(a, 23, 1.0 - 3.1 * drift + y * 3) * .22
        soft = noise(p * vec(9, 5, 9)) * .008
        slack = (y + np.abs(p[..., 0]) * .75 + .05 * drift) * 9.5                      # swags from one shoulder to the other
        lines = (1 - 2 * np.abs(np.sin(slack * np.pi)) ** .7) * smoothstep(1.24, 1.42, y) * smoothstep(1.62, 1.50, y) * .0050
        return d - gather * (.004 + .017 * fall) - soft - lines

    def fine(p):
        warp = noise(p * vec(6, 4, 6))
        creased = 1 - 2 * np.abs(noise(p * vec(20, 9, 20) + 1.7 * warp[..., None])) ** .6
        return cloth_solid(p) - .0016 * creased

    def edge(p):
        q = p - ORIGIN
        y = p[..., 1]
        # opening: oval for the face, then parted down the front
        x = np.abs(p[..., 0])
        face = (np.sqrt((x / .0665) ** 2 + ((q[..., 1] + .022) / .083) ** 2) - 1) * .066
        slit = x - (.018 + .30 * np.clip(1.44 - y, 0, .35) + .10 * np.clip(1.44 - y, 0, 1.2))
        slit = np.maximum(slit, y - 1.475)
        hole = np.maximum(union(face, slit, .03), .012 - p[..., 2])
        # long only behind: moving arms would come through a front and sides that hang below the shoulders
        behind = smoothstep(-.075, -.150, p[..., 2])
        low = length * behind + 1.285 * (1 - behind)
        hem = (y - low - .012 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 5)) * (.45 + .55 * np.abs(2 * behind - 1))
        return np.minimum(hole, hem)
    return cloth_solid, edge, fine


def veil(name, length, spread, room=0.0, tris=(1500, 520, 240)):
    """A long cloth laid over the head, framing the face and falling over shoulders and back."""
    cloth_solid, edge, fine = veil_shape(length, spread, room)

    def weights(p):
        y = p[:, 1]
        dense = np.zeros((len(p), len(INDEX)), np.float32)
        h = smoothstep(1.455, 1.535, y)
        chest = (1 - h)
        side = smoothstep(.10, .24, np.abs(p[:, 0])) * smoothstep(.98, 1.20, y) * chest * .90
        back = smoothstep(.02, -.10, p[:, 2]) * smoothstep(1.36, 1.12, y) * chest
        end = back * smoothstep(1.05, .82, y)
        dense[:, INDEX['head']] = h
        dense[:, INDEX['veil']] = np.maximum(back - end, 0) * .9
        dense[:, INDEX['veil_end']] = end * .9
        left = p[:, 0] > 0
        rest = 1 - dense.sum(1)
        low = smoothstep(1.10, .85, y) * rest * .6
        dense[:, INDEX['pelvis']] = low
        rest = rest - low
        dense[left, INDEX['shoulder.L']] = np.minimum(side, rest)[left]
        dense[~left, INDEX['shoulder.R']] = np.minimum(side, rest)[~left]
        dense[:, INDEX['chest']] = np.maximum(1 - dense.sum(1), 0)
        return pack(dense)
    uv = lambda p, n: np.stack([np.arctan2(p[:, 0], p[:, 2] + .02) * .2, p[:, 1]], -1)
    w = .33 * spread + room
    pieces = [Piece('head_cloth', cloth_solid, (-w, length - .03, -.33), (w, 1.76, .20), .006, tris, uv, weights, wrap=2 * np.pi * .2,
                    cut=edge, fine_field=fine, fine=5)]

    def fillet(q):
        tilted = rotate(q, (0, .055, 0), 0, -.10)
        s = ellipsoid(q, (0, .026, -.014), (.0925, .104, .108))
        return np.maximum(np.abs(s) - .0042, np.abs(tilted[..., 1] - .060) - .0095)
    band = in_body(fillet)
    pieces.append(Piece('trim', band, ORIGIN + vec(-.11, .02, -.135), ORIGIN + vec(.11, .10, .11), .0026, (300, 100, 36), round_uv(.1),
                        HEAD,
                        wrap=2 * np.pi * .1, ambient=lambda p: np.minimum(band(p), cloth_solid(p)),
                        hidden=lambda p: cloth_solid(p) < -.003))
    return name, pieces


def hair_cap():
    """Short hair under a small cap, close to the skull."""
    def hair_field(q):
        d = ellipsoid(q, (0, .030, -.012), (.0800, .0920, .0950))
        edge = np.interp(q[..., 2], [-.09, -.01, .02, .06, .09], [-.055, -.030, .010, .050, .058]).astype(np.float32)
        a = np.arctan2(q[..., 0], q[..., 2])
        s = noise(np.stack([a * 14, q[..., 1] * 12, q[..., 2] * 20], -1))
        return np.maximum(d - .003 * s, edge - q[..., 1])
    g = in_body(hair_field)
    scalp = Piece('hair', g, ORIGIN + vec(-.09, -.07, -.12), ORIGIN + vec(.09, .13, .095), .0028, (560, 180, 60), dome_uv, HEAD,
                  wrap=2 * np.pi * .09,
                 hidden=lambda p: cap_shell(p - ORIGIN, -.008) < 0, fuzz=lambda p: smoothstep(.02, .0,
                         (p - ORIGIN)[:, 1] - np.interp((p - ORIGIN)[:, 2], [-.09, -.01, .02, .06, .09], [-.055, -.030, .010, .050,
                                 .058])) * .8, fine=2)
    return [scalp, lambda: hair.portrait_only(hair.scalp(scalp, hair_field, 1300))]


def all_headgear():
    items = [
        turban('turban', 7, .053, .128, .092, .104, .020, .021, .20, 3, peak=(.050, .042, 10), tail=.16),
        turban('turban_scholar', 10, .053, .170, .098, .134, .028, .024, .24, 5, peak=(.035, .038, 12), tail=.30, tris=(1600, 460, 130)),
        turban('turban_small', 4, .052, .088, .088, .092, .014, .016, .16, 8, peak=(.036, .070, 6), tris=(1000, 300, 90)),
        turban('turban_wide', 6, .057, .114, .100, .128, .026, .021, .30, 11, peak=(.040, .055, 8)),
        felt_hat('felt_hat', .125, .050, .42),
        felt_hat('felt_cone', .165, .030, 0),
        fur_hat('fur_hat'),
        skullcap('skullcap'),
        dervish_hat('dervish_hat'),
        helmet('helmet'),
        veil('veil_long', .74, 1.0),
        veil('veil_short', *SHORT_VEIL),
        veil('veil_child', *SHORT_VEIL, room=.034),
    ]
    out = dict(items)
    out['skullcap'].extend(hair_cap())
    return out
