"""Saddle, blanket, bags, carpet roll, halter, collar and bell, fitted to the camel's own shape."""
import numpy as np
import rig
from anatomy import body, from_head
from patterns import RECT
from sdf import F, normals, project, smoothstep as ss


def rect(name, u, v):
    a, b, c, d = RECT[name]
    e = 0.0015
    return np.stack([a + e + (c - a - 2 * e) * u, b + e + (d - b - 2 * e) * v], -1).astype(F)


def bone(n, name, other=None, w=None):
    """All points on one bone, or shared with a second by weight w."""
    W = rig.only(n, name)
    if other:
        w = np.broadcast_to(np.asarray(w, F).ravel(), (n,))
        W *= (1 - w)[:, None]
        W[:, rig.ID[other]] += w
    return W


def sheet(P, uv, weights, normal=None, double=False, closed=False):
    """Grid of points (rows, cols, 3) as a mesh."""
    r, c = P.shape[:2]
    i, j = np.meshgrid(np.arange(r - 1), np.arange(c - 1), indexing='ij')
    a = i * c + j
    idx = np.concatenate([np.stack([a, a + 1, a + c + 1], -1).reshape(-1, 3), np.stack([a, a + c + 1, a + c], -1).reshape(-1, 3)])
    if normal is None:
        du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
        if closed:
            du[:, 0] = du[:, -1] = P[:, 1] - P[:, -2]
        normal = np.cross(du, dv)
        normal /= np.maximum(np.linalg.norm(normal, axis=-1, keepdims=True), 1e-9)
    p = dict(pos=P.reshape(-1, 3).astype(F), nor=normal.reshape(-1, 3).astype(F), uv=uv.reshape(-1, 2).astype(F), weights=weights, index=idx)
    g = np.cross(p['pos'][idx[:, 1]] - p['pos'][idx[:, 0]], p['pos'][idx[:, 2]] - p['pos'][idx[:, 0]])
    if (g * p['nor'][idx[:, 0]]).sum() < 0:
        p['index'] = idx = idx[:, ::-1]
    if double:
        p = join([p, dict(p, nor=-p['nor'], index=idx[:, ::-1])])
    return p


def join(parts):
    base, index = 0, []
    for q in parts:
        index.append(q['index'] + base)
        base += len(q['pos'])
    out = {k: np.concatenate([q[k] for q in parts]) for k in ('pos', 'nor', 'uv', 'weights')}
    return dict(out, index=np.concatenate(index))


def mirror(part):
    """The same thing on the right side."""
    f = np.array([-1, 1, 1], F)
    W = part['weights'].copy()
    for n in rig.NAMES:
        if n.endswith('L') and n[:-1] + 'R' in rig.ID:
            a, b = rig.ID[n], rig.ID[n[:-1] + 'R']
            W[:, [a, b]] = W[:, [b, a]]
    return dict(part, pos=part['pos'] * f, nor=part['nor'] * f, index=part['index'][:, ::-1], weights=W)


def sides(part):
    return [part, mirror(part)]


# ---------- shapes ----------
def lathe(profile, at, name, weights, segs=16, axis=(0, 1, 0)):
    """profile: rows of (radius, height)."""
    pr = np.array(profile, F)
    a = np.linspace(0, 2 * np.pi, segs + 1)
    ax = np.asarray(axis, F) / np.linalg.norm(axis)
    e = np.cross(ax, [0, 0, 1] if abs(ax[2]) < 0.9 else [1, 0, 0]); e /= np.linalg.norm(e)
    g = np.cross(ax, e)
    P = np.asarray(at, F) + pr[:, None, 1:] * ax + pr[:, None, :1] * (np.cos(a)[None, :, None] * e + np.sin(a)[None, :, None] * g)
    v = np.linspace(0, 1, len(pr))
    uv = rect(name, *np.meshgrid(np.linspace(0, 1, segs + 1), v))
    part = sheet(P, uv, weights(P.reshape(-1, 3)) if callable(weights) else weights, closed=True)
    # outward normals, whichever way the profile runs
    mid = P.mean(1, keepdims=True)
    if ((part['nor'].reshape(P.shape) * (P - mid)).sum() < 0):
        part['nor'], part['index'] = -part['nor'], part['index'][:, ::-1]
    return part


def tube(points, r, name, weights, segs=7, turns=1.0):
    """Round cord through points."""
    P = np.asarray(points, F)
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    up = np.array([0, 1, 0.01], F)
    e = np.cross(t, up); e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-6)
    g = np.cross(e, t)
    a = np.linspace(0, 2 * np.pi, segs + 1)
    r = np.broadcast_to(np.asarray(r, F), (len(P),))
    N = np.cos(a)[None, :, None] * e[:, None] + np.sin(a)[None, :, None] * g[:, None]
    Q = P[:, None] + N * r[:, None, None]
    uv = rect(name, *np.meshgrid(np.linspace(0, 1, segs + 1), (np.linspace(0, 1, len(P)) * turns) % 1.0001))
    return sheet(Q, uv, weights(Q.reshape(-1, 3)) if callable(weights) else weights, N)


def ribbon(points, width, name, weights, lift, repeat=1.0, normal=None, on=body):
    """Flat band lying on the animal: centre line, pushed out to `lift` from the skin."""
    P = np.asarray(points, F)
    n = normals(on, P, 0.01) if normal is None else normal
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(n, t)
    b /= np.linalg.norm(b, axis=1, keepdims=True)
    e = np.linspace(-0.5, 0.5, 4)
    Q = P[:, None] + b[:, None] * (e * width)[None, :, None]
    if lift is not None:
        Q = project(on, Q.reshape(-1, 3), 4, lift, 0.03).reshape(Q.shape)
    Q[:, [0, 3]] -= n[:, None] * 0.004
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    U, V = np.meshgrid(s / 1.6 * repeat % 1.0001, e + 0.5, indexing='ij')
    return sheet(Q, rect(name, np.clip(U, 0, 1), V), weights(Q.reshape(-1, 3)) if callable(weights) else weights, np.repeat(n[:, None], 4, 1))


def tassel(at, length, r, weights, name='tassel'):
    """Hangs from `at`."""
    pr = [(0.004, 0), (r * 0.75, -length * 0.06), (r * 0.42, -length * 0.17), (r * 0.85, -length * 0.45), (r, -length), (r * 0.35, -length * 0.98)]
    part = lathe(pr, at, name, weights, 7)
    a, b, c, d = RECT[name]
    part['uv'][:, 1] = np.repeat(np.interp([0, .06, .17, .45, 1, .98], [0, 1], [d - 0.002, b + 0.002]), 8)
    return part


def pompom(at, r, weights, name='pom'):
    a = np.linspace(0, np.pi, 7)
    return lathe(np.stack([np.maximum(np.sin(a), 0.02) * r, np.cos(a) * r], 1), at, name, weights, 9)


# ---------- fitting ----------
def drape(z_top, z_low, half, lift, hem, n=26):
    """Centre-out curves of a cloth laid over the back. Returns points (n, columns, 3) for x >= 0."""
    cols = []
    for zt, zl in zip(z_top, z_low):
        y = np.linspace(2.4, 1.3, 600, dtype=F)
        d = body(np.stack([np.zeros_like(y), y, np.full_like(y, zt)], 1)) - lift
        p = np.array([0, y[np.argmax(d < 0)], zt], F)
        path, falling = [p.copy()], False
        while p[1] > hem and len(path) < 400:
            reach = p[0]
            z = zt + (zl - zt) * ss(0.02, 0.33, reach)
            if not falling:
                g = normals(body, p[None], 0.01)[0]
                t = np.array([max(g[1], 0.0), -abs(g[0]), 0], F)
                t /= np.linalg.norm(t)
                q = p + t * 0.012
                q[2] = z
                g2 = normals(body, q[None], 0.01)[0]
                g2[2] = 0
                q -= g2 * (body(q[None])[0] - lift)
                falling = g[1] < 0.10 and q[1] < 1.45
                p = q
            else:
                p = p + np.array([0.0007, -0.012, 0], F)
                p[2] = z
            path.append(p.copy())
        path = np.array(path)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        cols.append(np.stack([np.interp(np.linspace(0, s[-1], n), s, path[:, k]) for k in range(3)], 1))
    P = np.stack(cols, 1)
    return P * np.array([half, 1, 1], F)


def ring(centre, a, b, angles, lift, extent=0.6, on=body):
    """Points where rays from `centre` (in the plane of a and b) leave the skin."""
    out = []
    r = np.linspace(0.02, extent, 400, dtype=F)
    for t in angles:
        d = a * np.cos(t) + b * np.sin(t)
        f = on((centre + r[:, None] * d).astype(F)) - lift
        k = np.argmax(f > 0)
        out.append(centre + r[k] * d)
    return np.array(out, F)


def blanket():
    m = 25
    t = np.linspace(-1, 1, m)
    P = drape(-0.095 + t * 0.215, -0.095 + t * 0.43, 1, 0.030, 0.93)
    rows = P.shape[0]
    s = np.linspace(0, 1, rows)
    # soft folds that deepen toward the hem
    fold = 0.010 * np.sin(t * 9 + 0.6)[None, :] * ss(0.5, 1, s)[:, None] + 0.004 * np.sin(t * 23)[None, :] * ss(0.3, 1, s)[:, None]
    P[..., 0] += fold + 0.010 * ss(0.6, 1, s)[:, None]
    # turned edge so the cloth looks thick
    inner = P[-1:] + np.array([-0.014, 0.004, 0], F)
    Q = np.concatenate([P, inner], 0)
    U, V = np.meshgrid((t + 1) / 2, np.concatenate([1 - s, [0.004]]))
    W = lambda p: bone(len(p), 'saddle', 'fringe', ss(1.30, 0.95, p[:, 1]) * 0.8)
    half = sheet(Q[:, ::-1], rect('blanket', U[:, ::-1], V), W(Q[:, ::-1].reshape(-1, 3)))
    if half['nor'][: m * 20].mean(0)[0] < 0:
        half['nor'], half['index'] = -half['nor'], half['index'][:, ::-1]
    # side edges
    rim = []
    for k, sgn in ((0, -1), (-1, 1)):
        E = np.stack([P[:, k], P[:, k] + np.array([-0.012, -0.004, -sgn * 0.004], F)], 1)
        uv = rect('blanket', np.full((rows, 2), 0.01), np.stack([1 - s, 1 - s], 1))
        e = sheet(E, uv, W(E.reshape(-1, 3)), np.tile(np.array([0.2, 0, sgn], F), (rows, 2, 1)), double=True)
        rim.append(e)
    fringe = []
    for i, x in enumerate(np.linspace(0.03, 0.97, 13)):
        at = np.array([np.interp(x, (t + 1) / 2, P[-1, :, k]) for k in range(3)], F)
        fringe.append(tassel(at, 0.115, 0.017, bone(48, 'fringe'), 'tassel' if i % 2 else 'tasselB'))
    return sides(join([half] + rim + fringe)), P


def saddle(P):
    """Quilted pad on the blanket with a low wooden arch in front and behind."""
    rows = 9
    t = np.linspace(-1, 1, 11)
    top = drape(-0.095 + t * 0.185, -0.095 + t * 0.21, 1, 0.045, 1.50, rows)
    s = np.linspace(0, 1, rows)
    puff = 0.075 * (1 - np.abs(t) ** 5)[None, :] * (1 - s ** 6)[:, None]
    n = normals(body, top.reshape(-1, 3), 0.01).reshape(top.shape)
    top = top + n * puff[..., None]
    U, V = np.meshgrid((t + 1) / 2, s / 2 + 0.5)
    half = sheet(top[:, ::-1], rect('pad', U[:, ::-1], V), bone(top.shape[0] * top.shape[1], 'saddle'))
    if half['nor'].mean(0)[1] < 0:
        half['nor'], half['index'] = -half['nor'], half['index'][:, ::-1]
    parts = sides(half)
    for z, y in ((0.100, 1.795), (-0.290, 1.80)):
        a = np.linspace(-1.35, 1.35, 15)
        arch = np.stack([0.165 * np.sin(a), y - 0.10 + 0.125 * np.cos(a), np.full(15, z)], 1)
        parts.append(tube(arch, 0.017 + 0.012 * np.exp(-(a / 0.5) ** 2), 'wood', bone(15 * 8, 'saddle'), 7, 1))
    return parts


def bags():
    """Striped saddlebag, soft and full, hung behind the rider's leg."""
    c = np.array([0.462, 1.42, -0.345], F)
    y = np.array([0, -0.015, -0.05, -0.12, -0.20, -0.29, -0.37, -0.42, -0.44, -0.445], F)
    a = np.array([0.150, 0.178, 0.190, 0.198, 0.206, 0.212, 0.210, 0.190, 0.130, 0.01], F)
    b = np.array([0.014, 0.022, 0.036, 0.056, 0.076, 0.090, 0.092, 0.076, 0.046, 0.01], F)
    th = np.linspace(0, 2 * np.pi, 25)
    sq = lambda v: np.sign(v) * np.abs(v) ** 0.72
    R = np.stack([sq(np.sin(th))[None] * b[:, None], np.repeat(y[:, None], 25, 1), sq(np.cos(th))[None] * a[:, None]], -1)
    R[..., 0] += 0.010 * np.sin(R[..., 2] * 26 + y[:, None] * 14)
    R[..., 1] -= 0.018 * (R[..., 2] / 0.19) ** 2 * -1
    P = c + R
    U, V = np.meshgrid(th / 6.2832, 1 + y / 0.445)
    bag = sheet(P, rect('bag', U, V), bone(P.shape[0] * 25, 'bagL'), closed=True)
    if ((P - P.mean(1, keepdims=True)) * bag['nor'].reshape(P.shape)).sum() < 0:
        bag['nor'], bag['index'] = -bag['nor'], bag['index'][:, ::-1]
    parts = [bag]
    for z in (-0.11, 0, 0.11):      # loops that lace it shut, and tassels
        parts.append(tassel(c + np.array([0.050 - abs(z) * 0.1, -0.06, z], F), 0.115, 0.018, bone(48, 'bagL'), 'tasselB' if z else 'tassel'))
    for z in (-0.15, -0.05, 0.05, 0.15):
        parts.append(tassel(c + np.array([0.02, -0.43, z], F), 0.10, 0.017, bone(48, 'bagL')))
    # band over the blanket up to the saddle
    g = np.array([(0.462, 1.415, -0.335), (0.430, 1.47, -0.32), (0.375, 1.53, -0.31), (0.31, 1.60, -0.300), (0.22, 1.69, -0.29)], F)
    lifted = project(body, g[2:], 5, 0.055, 0.05)
    g = np.concatenate([g[:2], lifted])
    parts.append(ribbon(g, 0.13, 'band', lambda p: bone(len(p), 'saddle', 'bagL', ss(1.60, 1.45, p[:, 1])), None))
    return sides(join(parts))


def roll():
    """Rolled carpet tied across the rump."""
    x = np.linspace(-0.47, 0.47, 13)
    at = np.array([0, 1.745, -0.925], F)
    a = np.linspace(0, 2 * np.pi, 17)
    r = 0.100 - 0.012 * np.exp(-((np.abs(x) - 0.22) / 0.03) ** 2)
    droop = -0.05 * (x / 0.47) ** 2
    P = np.stack([np.repeat(x[:, None], 17, 1), at[1] + droop[:, None] + np.sin(a)[None] * r[:, None], at[2] + np.cos(a)[None] * r[:, None]], -1)
    U, V = np.meshgrid(a / 6.2832, (x + 0.47) / 0.94)
    W = lambda n: bone(n, 'pelvis')
    body_ = sheet(P, rect('carpet', V, U), W(P.shape[0] * 17), closed=True)
    if ((P - P.mean(1, keepdims=True)) * body_['nor'].reshape(P.shape)).sum() < 0:
        body_['nor'], body_['index'] = -body_['nor'], body_['index'][:, ::-1]
    parts = [body_]
    for k, sgn in ((0, -1), (-1, 1)):
        c = P[k].mean(0) + np.array([sgn * 0.004, 0, 0], F)
        E = np.stack([np.repeat(c[None], 17, 0), P[k]], 0)
        uv = np.stack([np.full((17, 2), 0.5), np.stack([np.cos(a) / 2 + 0.5, np.sin(a) / 2 + 0.5], 1)], 0)
        parts.append(sheet(E, rect('rollend', uv[..., 0], uv[..., 1]), W(34), np.tile(np.array([sgn, 0, 0], F), (2, 17, 1)), double=True))
    for s in (-0.22, 0.22):
        c = np.stack([np.full(17, s), at[1] + np.interp(s, x, droop) + np.sin(a) * 0.094, at[2] + np.cos(a) * 0.094], 1)
        parts.append(tube(c, 0.009, 'rope', W(17 * 7), 6, 3))
    return parts


def girth():
    """Straps under the belly, round the chest and under the tail."""
    X, Y, Z = np.eye(3, dtype=F)
    parts = []
    for z in (0.10, -0.22):
        a = np.linspace(np.radians(112), np.radians(248), 23)
        parts.append(ribbon(ring(np.array([0, 1.25, z], F), Y, X, a, 0.022), 0.055, 'strap', rig.skin_weights, 0.022))
    a = np.linspace(-np.radians(118), np.radians(118), 35)
    centre, tip = np.array([0, 1.27, 0.33], F), np.array([0, -0.16, 0.99], F)
    chest = ring(centre, tip / np.linalg.norm(tip), X, a, 0.028, 0.9)
    parts.append(ribbon(chest, 0.075, 'band', rig.skin_weights, 0.028))
    n = normals(body, chest, 0.01)
    for i in range(6, 29, 2):
        at = chest[i] + n[i] * 0.012 - Y * 0.034
        parts.append(tassel(at, 0.12, 0.018, bone(48, 'chest', 'breast', 0.8), 'tassel' if i % 4 else 'tasselB'))
    for i in (11, 17, 23):
        parts.append(lathe([(0.001, 0.010), (0.016, 0.008), (0.024, 0.0), (0.025, -0.006)], chest[i] + n[i] * 0.004, 'bronze', rig.skin_weights, 12, n[i]))
    crup = np.array([(0.30, 1.40, -0.50), (0.29, 1.36, -0.70), (0.245, 1.34, -0.90), (0.15, 1.335, -1.05), (0.0, 1.335, -1.13)], F)
    crup = np.stack([np.interp(np.linspace(0, 4, 17), range(5), crup[:, k]) for k in range(3)], 1)
    parts += sides(ribbon(project(body, crup, 8, 0.022, 0.05), 0.045, 'strap', rig.skin_weights, 0.022))
    return parts


def halter():
    X = np.array([1, 0, 0], F)
    h = lambda *q: from_head(np.array([q], F))[0]
    d = lambda *q: from_head(np.array([q], F))[0] - h(0, 0, 0)
    head = lambda p: bone(len(p), 'head')
    skull = lambda p: body(p, ears=False)
    parts = []
    nose = ring(h(0, -0.065, 0.315), d(0, 1, 0.10), X, np.linspace(0, 2 * np.pi, 29), 0.007)
    parts.append(ribbon(nose, 0.026, 'strap', head, 0.007))
    crown = ring(h(0, -0.03, 0.004), d(0, 1, -0.42), X, np.linspace(-np.radians(138), np.radians(138), 27), 0.013, on=skull)
    parts.append(ribbon(crown, 0.024, 'strap', head, 0.013, on=skull))
    brow = ring(h(0, -0.03, 0.016), d(0, 1, 0.80), X, np.linspace(-np.radians(92), np.radians(92), 17), 0.013, on=skull)
    parts.append(ribbon(brow, 0.026, 'band', head, 0.013, on=skull))
    cheek = project(skull, np.linspace(crown[23], nose[8], 9), 5, 0.010, 0.03)
    parts += sides(ribbon(cheek, 0.022, 'strap', head, None, on=skull))
    n = normals(skull, brow, 0.01)
    for i, name, r in ((8, 'pom', 0.024), (4, 'pomB', 0.018), (12, 'pomB', 0.018)):
        parts.append(pompom(brow[i] + n[i] * 0.016, r, head, name))
    parts += sides(join([pompom(cheek[0] + X * 0.012, 0.021, head), tassel(cheek[0] + X * 0.014 - np.array([0, 0.014, 0], F), 0.13, 0.017, head, 'tasselB'),
                         lathe([(0.001, 0.004), (0.017, 0.004), (0.020, 0.0), (0.017, -0.004)], nose[7] + X * 0.004, 'bronze', head, 12, (1, 0.1, 0.1))]))
    # carved peg through the nostril wing
    peg = np.linspace(h(0.052, -0.012, 0.440), h(0.074, -0.004, 0.432), 6)
    parts.append(tube(peg, [0.0035, 0.0035, 0.004, 0.007, 0.006, 0.0004], 'wood', head, 7, 1))
    return parts


def collar():
    """Woven neck band with the big bronze bell."""
    X = np.array([1, 0, 0], F)
    c = np.array([0, 1.135, 0.80], F)
    fwd = np.array([0, -0.42, 0.9], F)
    up = np.cross(fwd / np.linalg.norm(fwd), X)
    loop = ring(c, up, X, np.linspace(0, 2 * np.pi, 37), 0.040)
    parts = [ribbon(loop, 0.062, 'band', rig.skin_weights, 0.040)]
    low = loop[np.argmin(loop[:, 1])]
    W = lambda p: bone(len(p), 'bell')
    top = np.array([0, low[1] - 0.012, low[2]], F)
    rig_at = top.copy()
    cord = np.linspace(top + [0, 0.02, 0], top - [0, 0.085, 0], 4)
    parts.append(tube(cord, 0.009, 'rope', W, 6, 1))
    y = -0.075
    bell = [(0.004, y + 0.012), (0.020, y + 0.006), (0.038, y - 0.010), (0.047, y - 0.045), (0.053, y - 0.095), (0.066, y - 0.140), (0.074, y - 0.158), (0.070, y - 0.160), (0.050, y - 0.100), (0.02, y - 0.04)]
    parts.append(lathe(bell, top, 'bronze', W, 22))
    parts.append(lathe([(0.001, y - 0.12), (0.013, y - 0.135), (0.015, y - 0.155), (0.001, y - 0.172)], top, 'bronze', W, 10))
    n = normals(body, loop, 0.01)
    for i in range(3, 34, 3):
        if abs(loop[i, 0]) > 0.03:
            parts.append(tassel(loop[i] + n[i] * 0.010 - np.array([0, 0.026, 0], F), 0.10, 0.016, rig.skin_weights, 'tassel' if i % 2 else 'tasselB'))
    return parts, rig_at


def build():
    cloth, P = blanket()
    neck, bell_at = collar()
    full = join(cloth + saddle(P) + bags() + roll() + girth() + halter() + neck)
    print('  bell hangs from', bell_at.round(3))
    return full


def bales():
    """Two big sacks of goods, roped, one on each flank."""
    c = np.array([0.50, 1.37, -0.10], F)
    lon, lat = np.linspace(0, 2 * np.pi, 21), np.linspace(-np.pi / 2, np.pi / 2, 11)
    sq = lambda v, e: np.sign(v) * np.abs(v) ** e
    X = 0.185 * sq(np.cos(lat), 0.45)[:, None] * sq(np.cos(lon), 0.55)[None]
    Y = 0.270 * sq(np.cos(lat), 0.45)[:, None] * sq(np.sin(lon), 0.55)[None]
    Z = np.repeat((0.46 * sq(np.sin(lat), 0.7))[:, None], 21, 1)
    X = X + 0.018 * np.sin(Z * 13 + Y * 9) + 0.030 * (Y < 0)
    for at in (-0.2, 0.2):                                        # the ropes bite into the sack
        k = 1 - 0.10 * np.exp(-((Z - at) / 0.035) ** 2)
        X, Y = X * k, Y * k
    P = np.stack([X, Y - 0.05 * (Z / 0.46) ** 2, Z], -1) + c
    U, V = np.meshgrid(lon / 6.2832, (np.sin(lat) + 1) / 2)
    sack = sheet(P, rect('sack', U, V), bone(P.shape[0] * 21, 'bagL'), closed=True)
    if ((P - c) * sack['nor'].reshape(P.shape)).sum() < 0:
        sack['nor'], sack['index'] = -sack['nor'], sack['index'][:, ::-1]
    parts = [sack]
    for at in (-0.2, 0.2):
        a = np.linspace(0, 2 * np.pi, 17)
        hoop = c + np.stack([0.176 * sq(np.cos(a), 0.6) + 0.02 * (np.sin(a) < 0), 0.252 * sq(np.sin(a), 0.6), np.full(17, at)], 1)
        parts.append(tube(hoop.astype(F), 0.010, 'rope', bone(17 * 6, 'bagL'), 5, 4))
        over = np.array([(0.44, 1.60, at - 0.10), (0.30, 1.68, at - 0.10), (0.15, 1.76, at - 0.10), (0.0, 1.79, at - 0.10)], F)
        parts.append(tube(over, 0.011, 'rope', bone(4 * 6, 'saddle'), 5, 1))
    return join(sides(join(parts)))


def herd():
    """Tack for the caravan, in pieces that can be combined."""
    cloth, P = blanket()
    return dict(halter=join(halter() + collar()[0]), cloth=join(cloth), bales=bales(), seat=join(saddle(P) + roll()))


def clearance(points):
    """0 where wool would be crushed under something, 1 in the open."""
    cells = {}
    for q in np.round(points / 0.05).astype(int):
        cells[tuple(q)] = 1
    near = np.array([k for k in cells], F) * 0.05

    def free(p):
        out = np.empty(len(p), F)
        for a in range(0, len(p), 4000):
            d = np.sqrt(((p[a:a + 4000, None] - near[None]) ** 2).sum(-1)).min(1)
            out[a:a + 4000] = ss(0.022, 0.050, d)
        return out
    return free
