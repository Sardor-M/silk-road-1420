"""
Makes the seamless textures of the gorge as PNG files. tools/pass/encode.mjs stacks them and turns them into WebP.
  <python with numpy> tools/pass/textures.py <out folder> [rock] [face] [pebbles] [scree] [grain] [crust] [blots]
Colour files are what they say. Surface files hold slope x, slope y and height, as in tools/landscape.
"""
import os
import sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../landscape'))
from texkit import blur, cells, hollow, noise, normal_map, smooth, turn, warp, window, write_png

OUT, ONLY = sys.argv[1], sys.argv[2:]
os.makedirs(OUT, exist_ok=True)


def save(name, height, mm, depth, color):
    print(name, 'height', round(float(height.min()), 1), round(float(height.max()), 1), 'mm of', depth)
    write_png(f'{OUT}/{name}-surface.png', normal_map(height, mm, depth))
    write_png(f'{OUT}/{name}-color.png', color)


def rock():
    """Broken limestone, 3 m across. The beds run along x, so the page can line them up with the big beds of the cliff."""
    n, mm = 1536, 3000 / 1536
    rng = np.random.default_rng(31)
    gy, gx = np.mgrid[0:n, 0:n].astype(np.float32)
    wave = noise(rng, n, n, 1.9, 1, 14) * 13 + noise(rng, n, n, 1.4, 8, 90) * 2.6
    # thin beds of uneven thickness; each stands out or sits back a little
    edges = np.cumsum(np.clip(rng.lognormal(2.95, .72, 120), 7, 150))
    edges = np.concatenate([[0], edges[edges < n - 12], [n]])
    v = (gy + wave) % n
    bed = np.clip(np.searchsorted(edges, v, 'right') - 1, 0, len(edges) - 2)
    rest = np.minimum(v - edges[bed], edges[bed + 1] - v)
    step = rng.normal(0, 1, len(edges))
    thick = np.diff(edges)
    h = step[bed] * np.clip(thick[bed] / 26, .35, 1.25) * 6.5
    # upright breaks, different in each bed: every block between two breaks has its own face, a little turned
    col = np.zeros((n, n), np.float32)
    ident = np.zeros((n, n), int)
    sway = noise(rng, n, n, 1.5, 3, 60) * 5
    near = np.full((n, n), 1e3, np.float32)
    for b in range(len(edges) - 1):
        m = bed == b
        width = float(np.clip(thick[b] * rng.uniform(1.6, 5), 34, 330))
        k = max(3, int(n / width))
        at = np.sort((np.arange(k) + rng.uniform(-.38, .38, k)) * n / k) % n
        at.sort()
        x = (gx[m] + sway[m] + (v[m] - edges[b]) * rng.normal(0, .25)) % n
        i = np.searchsorted(at, x) % k
        lo, hi = at[i - 1], at[i]
        near[m] = np.minimum((x - lo) % n, (hi - x) % n)
        mid = ((x - lo) % n) / np.maximum((hi - lo) % n, 1) - .5
        out, tilt, lean = rng.normal(0, 3.4, k), rng.normal(0, 5.5, k), rng.normal(0, .10, k)
        col[m] = out[i] + tilt[i] * mid + lean[i] * (v[m] - edges[b] - thick[b] / 2)
        ident[m] = b * 1000 + i
    h += col * smooth(4, 16, thick)[bed]
    # chipped facets, like the marks left where a flake has sprung off
    for count, amp in ((9, 7.0), (23, 3.6), (61, 1.6)):
        edge, cell = cells(rng, n, n, count)
        px = n / count
        dx, dy = rng.normal(0, 1, count * count)[cell], rng.normal(0, 1, count * count)[cell]
        a = noise(rng, n, n, 1.6, 2, 60)
        h += amp * .5 * (dx * np.sin(gx / px * 1.1 + a) + dy * np.cos(gy / px * 1.1 + a)) * (.4 + .6 * smooth(0, .25, edge))
    h = warp(h, noise(rng, n, n, 1.3, 12, 200) * 2.2, noise(rng, n, n, 1.3, 12, 200) * 2.2)
    h = blur(h, .9)
    # partings between beds, upright cracks, and a net of hair cracks
    parting = np.exp(-(rest / 2.0) ** 2) * (.35 + .65 * (rng.random(len(edges)) < .5)[bed])
    crack = np.exp(-(near / 1.7) ** 2) * smooth(-1.2, .8, noise(rng, n, n, 1.5, 1, 16))
    edge, _ = cells(rng, n, n, 13)
    hair = smooth(.030, 0, np.abs(edge + noise(rng, n, n, 1.2, 10, 120) * .02)) * smooth(.2, 1.4, noise(rng, n, n, 1.7, 1, 9))
    pits = np.clip(noise(rng, n, n, .55, 50, 420) - 1.35, 0, 2.5) * smooth(-.4, 1.4, noise(rng, n, n, 1.7, 1, 12))
    grain = noise(rng, n, n, .45, 60, 760)
    h = h - 9 * parting - 11 * crack - 5 * hair - 3.0 * pits + .55 * grain + noise(rng, n, n, 1.1, 20, 300) * .9
    h -= blur(h, n / 5)

    deep = np.clip(hollow(h, 5), -9, 14)
    wide = np.clip(hollow(h, 26), -16, 22)
    r2 = lambda s: rng.normal(0, s, len(edges))[bed]
    base = np.stack([.560 + 0 * h, .515 + 0 * h, .445 + 0 * h], -1)
    warmth = (r2(.5) + noise(rng, n, n, 1.6, 1, 20) * .5)[..., None]
    base = base * (1 + np.array([.055, .012, -.050]) * warmth)
    rnd = np.random.default_rng(5).random(int(ident.max()) + 1)
    base *= (1 + (rnd[ident] - .5) * .17 + r2(.055) + .035 * noise(rng, n, n, 1.2, 6, 200) + .045 * grain)[..., None]
    rust = np.clip(smooth(.3, 2.2, noise(rng, n, n, 1.6, 2, 40) + .5 * parting + .8 * crack), 0, 1)[..., None]
    base = base * (1 - .50 * rust) + np.array([.565, .385, .225]) * .50 * rust
    fresh = smooth(1.5, 2.5, noise(rng, n, n, 1.5, 3, 40))[..., None]
    base = base * (1 - .35 * fresh) + np.array([.700, .660, .590]) * .35 * fresh
    base *= (1 - np.clip(deep * .034, -.14, .52) - np.clip(wide * .012, -.10, .24) - .28 * np.maximum(parting, crack))[..., None]
    save('rock', h, mm, 80, base)


def face():
    """The broken face of one thick bed, 3.4 m across: flat facets, long cracks, scars where flakes sprang off. No layers."""
    n, mm = 1024, 3400 / 1024
    rng = np.random.default_rng(12)
    gy, gx = np.mgrid[0:n, 0:n].astype(np.float32)
    h = noise(rng, n, n, 1.9, 1, 12) * 16
    seams = np.zeros((n, n), np.float32)
    for count, tilt, depth in ((5, .13, 9), (12, .10, 6), (29, .09, 3)):
        wx, wy = noise(rng, n, n, 2.2, 2, 60) * n / count * .09, noise(rng, n, n, 2.2, 2, 60) * n / count * .09
        edge, cell = cells(rng, n, n, count)
        edge, cell = edge[(gy + wy).astype(int) % n, (gx + wx).astype(int) % n], cell[(gy + wy).astype(int) % n, (gx + wx).astype(int) % n]
        px, k = n / count, count * count
        a, b, up = rng.normal(0, tilt, k)[cell], rng.normal(0, tilt, k)[cell], rng.normal(0, depth * .55, k)[cell]
        # each facet leans its own way; sine keeps the pattern seamless
        h += up + px * mm * .16 * (a * np.sin(gx / n * 6.2832 * round(count * .8)) + b * np.cos(gy / n * 6.2832 * round(count * .8)))
        line = smooth(.020, 0, edge) * smooth(-.5, .8, noise(rng, n, n, 1.6, 1, 14))
        h -= line * depth * .6
        seams = np.maximum(seams, line * (1 if count < 20 else .6))
    pits = np.clip(noise(rng, n, n, .6, 30, 300) - 1.2, 0, 2.5) * smooth(-.2, 1.4, noise(rng, n, n, 1.7, 1, 10))
    grain = noise(rng, n, n, .5, 40, 510)
    h = warp(h, noise(rng, n, n, 1.4, 8, 150) * 2.5, noise(rng, n, n, 1.4, 8, 150) * 2.5)
    h = blur(h, 1.1)          # warping moves whole dots and leaves little steps
    h = h - 4.5 * pits + .8 * grain + noise(rng, n, n, 1.2, 12, 200) * 1.8
    h -= blur(h, n / 5)
    deep, wide = np.clip(hollow(h, 4), -9, 14), np.clip(hollow(h, 22), -16, 22)
    base = np.array([.585, .540, .470]) * (1 + .05 * noise(rng, n, n, 1.4, 3, 120) + .05 * grain)[..., None]
    warm = noise(rng, n, n, 1.7, 1, 18)[..., None]
    base = base * (1 + np.array([.05, .008, -.05]) * warm)
    rust = smooth(.6, 2.2, noise(rng, n, n, 1.6, 2, 40) + .8 * seams)[..., None]
    base = base * (1 - .45 * rust) + np.array([.575, .400, .240]) * .45 * rust
    # threads of white calcite
    vein = smooth(.035, 0, np.abs(noise(rng, n, n, 1.9, 2, 60))) * smooth(.5, 1.5, noise(rng, n, n, 1.7, 1, 8))
    base = base + (np.array([.80, .77, .72]) - base) * (.55 * vein)[..., None]
    base *= (1 - np.clip(deep * .040, -.14, .50) - np.clip(wide * .014, -.10, .24) - .30 * seams)[..., None]
    save('face', h, mm, 110, base)


STONES = np.array([[.47, .44, .40], [.56, .52, .46], [.36, .35, .34], [.55, .44, .34], [.44, .36, .31],
                   [.64, .61, .56], [.30, .30, .31], [.50, .47, .38], [.41, .44, .43], [.62, .50, .38]])


def pebbles():
    """River gravel: rounded stones of all sizes lying on each other in coarse sand, 2.4 m across."""
    n, mm = 1024, 2400 / 1024
    rng = np.random.default_rng(77)
    h = noise(rng, n, n, 1.6, 1, 30) * 5 + noise(rng, n, n, .5, 90, 700) * .8 - 8
    color = np.array([.545, .475, .385]) * (1 + noise(rng, n, n, .4, 80, 760) * .09 + noise(rng, n, n, 1.4, 2, 40) * .06)[..., None]
    sizes = np.sort(np.concatenate([rng.uniform(46, 82, 34), rng.uniform(24, 46, 230), rng.uniform(12, 24, 1500),
                                    rng.uniform(5.5, 12, 5200)]))[::-1] / mm
    thick = noise(rng, n, n, 1.7, 1, 7)
    for r in sizes:
        cx, cy = rng.random(2) * n
        if thick[int(cy), int(cx)] < -.35 and r * mm < 40 and rng.random() < .75:
            continue          # sandy patches
        at, x, y = window(h.shape, cx, cy, r * 1.3)
        x, y = turn(x, y, rng.random() * 6.3)
        aspect = rng.uniform(.58, .95)
        a = np.arctan2(y / aspect, x)
        lump = 1 + .085 * np.sin(2 * a + rng.random() * 6) + .06 * np.sin(3 * a + rng.random() * 6)
        lump += .035 * np.sin(5 * a + rng.random() * 6)
        d = np.hypot(x, y / aspect) / (r * lump)
        rise = r * mm * rng.uniform(.42, .66)
        dome = (1 - np.clip(d, 0, 1) ** 2.7) ** .62 * rise
        here = h[at]
        sit = np.percentile(here[d < .8], 42) if (d < .8).any() else here.mean()
        top = sit - rise * .30 + dome + (x * rng.normal(0, .05) + y * rng.normal(0, .05)) * mm
        on = (d < 1) & (top > here)
        h[at] = np.where(on, top, here)
        tint = STONES[rng.integers(len(STONES))] * rng.uniform(.80, 1.18)
        part = color[at]
        shade = .80 + .22 * (1 - np.clip(d, 0, 1) ** 3)
        vein = 1 + .25 * np.exp(-((x * .4 + y - r * rng.uniform(-.6, .6)) / (r * .07)) ** 2) * (rng.random() < .22)
        speck = 1 + rng.normal(0, .035, d.shape)
        rim = (d >= 1) & (d < 1.22)
        part = np.where(rim[..., None], part * .92, part)
        color[at] = np.where(on[..., None], tint * (shade * vein * speck)[..., None], part)
    h = blur(h, .55)
    h -= blur(h, n / 6)
    color *= (1 - np.clip(hollow(h, 5) * .030, -.10, .50))[..., None]
    save('pebbles', h, mm, 110, color)


def blots():
    """Three quiet masks for the page to mix with: red, crusts of lichen; green, streaks of water running down; blue, soft clouds."""
    n = 512
    rng = np.random.default_rng(9)
    crust = np.zeros((n, n), np.float32)
    for _ in range(520):
        r = min(3 + rng.pareto(1.5) * 3.2, 30)
        at, x, y = window((n, n), *(rng.random(2) * n), r * 1.5)
        a = np.arctan2(y, x)
        edge = 1 + sum(k * np.sin(n * a + rng.random() * 6) for n, k in ((3, .16), (7, .11), (13, .07)))
        d = np.hypot(x, y) / (r * edge)
        ring = smooth(1.05, .82, d) * (.62 + .38 * smooth(.35, .9, d))
        crust[at] = np.maximum(crust[at], ring * rng.uniform(.6, 1))
    crust *= .8 + .2 * noise(rng, n, n, .5, 30, 250)
    streak = noise(rng, n, n, 1.1, 2, 250, stretch=(1, 14)) + .5 * noise(rng, n, n, 1.4, 1, 60, stretch=(1, 5))
    cloud = noise(rng, n, n, 1.7, 1, 120)
    unit = lambda a: np.clip(a / a.std() * .19 + .5, 0, 1)
    write_png(f'{OUT}/blots.png', np.stack([crust, unit(streak), unit(cloud)], -1))


def scree():
    """Broken limestone under a cliff: sharp flat chips of all sizes, thrown over each other, 2 m across."""
    n, mm = 1024, 2000 / 1024
    rng = np.random.default_rng(41)
    h = noise(rng, n, n, 1.6, 1, 30) * 4 + noise(rng, n, n, .5, 90, 700) * 1.1 - 9
    color = np.array([.500, .440, .350]) * (1 + noise(rng, n, n, .4, 80, 760) * .10 + noise(rng, n, n, 1.4, 2, 40) * .07)[..., None]
    sizes = np.concatenate([rng.uniform(45, 95, 90), rng.uniform(22, 45, 620), rng.uniform(9, 22, 4200), rng.uniform(4, 9, 9000)])
    for r in np.sort(sizes)[::-1] / mm:
        at, x, y = window(h.shape, *(rng.random(2) * n), r * 1.4)
        sides = rng.integers(4, 7)
        angles = (np.arange(sides) + rng.uniform(-.32, .32, sides)) / sides * 2 * np.pi + rng.random() * 6.3
        far = rng.uniform(.55, 1.0, sides)
        # a chip is what its edges leave over; each edge has a small bevel where it broke
        d = np.max([(x * np.cos(a) + y * np.sin(a)) / (r * f) for a, f in zip(angles, far)], axis=0)
        rise = r * mm * rng.uniform(.16, .40)
        top = np.clip((1 - d) * 7, 0, 1) ** .7 * rise + (x * rng.normal(0, .13) + y * rng.normal(0, .13)) * mm
        here = h[at]
        inside = d < .8
        top = top + (np.percentile(here[inside], 60) if inside.any() else here.mean()) - rise * .25
        on = (d < 1) & (top > here)
        h[at] = np.where(on, top, here)
        warm = rng.normal(0, 1)
        tint = np.array([.600, .545, .455]) * rng.uniform(.72, 1.16) * (1 + np.array([.05, .008, -.06]) * warm)
        if rng.random() < .10:
            tint = np.array([.545, .400, .270]) * rng.uniform(.8, 1.1)
        dust = 1 - .16 * smooth(.72, 1, d)
        part = np.where(((d >= 1) & (d < 1.18))[..., None], color[at] * .82, color[at])
        color[at] = np.where(on[..., None], tint * (dust * (1 + rng.normal(0, .03, d.shape)))[..., None], part)
    h = blur(h, .5)
    h -= blur(h, n / 6)
    color *= (1 - np.clip(hollow(h, 5) * .036, -.10, .55))[..., None]
    save('scree', h, mm, 90, color)


def grain():
    """The skin of the limestone at arm's length, 0.5 m across: grain, small cups eaten by rain, hair cracks, bits of shell."""
    n, mm = 1024, 500 / 1024
    rng = np.random.default_rng(23)
    gy, gx = np.mgrid[0:n, 0:n].astype(np.float32)
    h = noise(rng, n, n, 1.5, 2, 60) * 1.0 + noise(rng, n, n, .7, 40, 420) * .24
    cups = np.zeros((n, n), np.float32)
    for r in np.sort(np.clip(3 + rng.pareto(1.6, 420) * 5, 3, 46))[::-1]:
        at, x, y = window((n, n), *(rng.random(2) * n), r * 1.4)
        d = np.hypot(x, y * rng.uniform(.8, 1.25)) / r
        cups[at] = np.maximum(cups[at], (1 - np.clip(d, 0, 1) ** 2) * min(1, r / 18) * rng.uniform(.5, 1))
    keep = smooth(-.6, 1.0, noise(rng, n, n, 1.6, 1, 9))
    h -= cups * keep * 2.1
    edge, cell = cells(rng, n, n, 5)
    edge = warp(edge, noise(rng, n, n, 1.4, 5, 200) * 5, noise(rng, n, n, 1.4, 5, 200) * 5)
    cracks = smooth(.016, 0, edge) * smooth(-.2, .9, noise(rng, n, n, 1.6, 1, 10))
    h += rng.normal(0, .35, 25)[cell] * smooth(0, .05, edge) - cracks * 1.8
    color = np.array([.52, .50, .47]) * (1 + .07 * noise(rng, n, n, .5, 60, 500) + .05 * noise(rng, n, n, 1.3, 3, 60))[..., None]
    shell = np.zeros((n, n), np.float32)
    for _ in range(70):
        r = rng.uniform(5, 17)
        at, x, y = window((n, n), *(rng.random(2) * n), r * 1.3)
        x, y = turn(x, y, rng.random() * 6.3)
        d = np.hypot(x, y * rng.uniform(1, 2.4))
        ring = np.exp(-((d - r * .8) / 1.7) ** 2) * (x > -r * rng.uniform(-.2, 1))
        shell[at] = np.maximum(shell[at], ring)
    h += shell * .35
    flecks = smooth(2.0, 2.8, noise(rng, n, n, .5, 60, 300))
    color += (np.array([.74, .72, .67]) - color) * np.maximum(shell * .55, flecks * .5)[..., None]
    h -= blur(h, n / 4)
    color *= (1 - np.clip(hollow(h, 6) * .30, -.12, .42) - .38 * cracks - .16 * cups * keep)[..., None]
    save('grain', h, mm, 9, color)


def crust():
    """Lichens, 1.1 m across: grey-green and white rosettes, orange ones, black dots. The height channel holds how much is covered."""
    n, mm = 1024, 1100 / 1024
    rng = np.random.default_rng(14)
    h, cover = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)
    color = np.tile(np.array([.42, .42, .35], np.float32), (n, n, 1))
    kinds = [([.520, .535, .440], .42), ([.640, .630, .560], .25), ([.590, .385, .150], .13), ([.120, .118, .108], .20)]
    ragged = noise(rng, n, n, 1.0, 12, 260) * .13
    for r in np.sort(np.clip(5 + rng.pareto(1.35, 620) * 7, 5, 105))[::-1]:
        at, x, y = window((n, n), *(rng.random(2) * n), r * 1.5)
        a = np.arctan2(y, x)
        lobes = rng.integers(9, 17)
        wave = .10 * np.sin(3 * a + rng.random() * 6) + .07 * np.sin(5 * a + rng.random() * 6) + .055 * np.sin(lobes * a + rng.random() * 6)
        d = np.hypot(x, y) / (r * (1 + wave)) + ragged[at]
        tint, _ = kinds[rng.choice(4, p=[share for _, share in kinds])]
        # the middle of an old one dies and falls off
        hole = smooth(.55, .15, d + ragged[at] * 1.6) * (r > 34) * rng.uniform(.3, 1)
        on = smooth(1.02, .93, d) * (1 - hole)
        lit = 1 + .16 * smooth(.6, .95, d) + .10 * np.cos(lobes * a) * smooth(.3, .9, d) + rng.normal(0, .04)
        color[at] = color[at] * (1 - on[..., None]) + (np.array(tint) * lit[..., None]) * on[..., None]
        cover[at] = np.maximum(cover[at] * (1 - on * .3), on * rng.uniform(.75, 1))
        h[at] = np.maximum(h[at], on * (.55 + .45 * smooth(.4, .95, d)) * min(1.6, .5 + r / 40))
    h += noise(rng, n, n, .5, 60, 420) * .22 * cover
    color *= (1 + .09 * noise(rng, n, n, .5, 50, 420))[..., None]
    slopes = normal_map(h, mm, 12)
    slopes[..., 2] = cover
    write_png(f'{OUT}/crust-surface.png', slopes)
    write_png(f'{OUT}/crust-color.png', np.clip(color, 0, 1))


for job in (rock, face, pebbles, scree, grain, crust, blots):
    if not ONLY or job.__name__ in ONLY:
        job()
        print('made', job.__name__, flush=True)
