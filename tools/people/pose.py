"""Turns a short description of a pose into one rotation and position per bone.

Hands and feet are placed, not angled: two-bone inverse kinematics finds elbows and knees.
That is what keeps feet planted and hands on the things they hold.
"""
from dataclasses import dataclass, field
import numpy as np
from skeleton import REST, INDEX, NAMES, PARENT, SKIRT_ANGLES

V = lambda *a: np.array(a, float)
unit = lambda v: v / max(np.linalg.norm(v), 1e-9)
R0 = {n: REST[i].astype(float) for n, i in INDEX.items()}


def rot(axis, deg):
    a = unit(np.asarray(axis, float))
    t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def euler(yaw=0, pitch=0, roll=0):
    """yaw turns left, pitch leans forward, roll leans to the person's right."""
    return rot((0, 1, 0), yaw) @ rot((1, 0, 0), pitch) @ rot((0, 0, 1), roll)


def frame(a, b):
    """Axes with the first along a and the second as near to b as possible."""
    x = unit(a)
    y = unit(b - x * (b @ x))
    return np.stack([x, y, np.cross(x, y)], 1)


@dataclass
class Hand:
    at: tuple                        # wrist position
    fingers: tuple = None            # direction the fingers point; None follows the forearm
    thumb: tuple = None              # direction of the thumb side
    elbow: tuple = None              # which way the elbow points
    curl: float = 0.0                # degrees
    tips: float = None               # curl of the outer finger joints; None follows curl
    pinch: float = None              # thumb toward the fingers; None follows curl


@dataclass
class Foot:
    at: tuple = None                 # ankle
    pitch: float = 0.0               # toes down is positive
    out: float = 9.0                 # toes turned out
    knee: tuple = (0.12, 0, 1)


@dataclass
class Pose:
    move: tuple = (0, 0, 0)
    pelvis: tuple = (0, 0, 0)        # each is yaw, pitch, roll in degrees, on top of its parent
    spine: tuple = (0, 0, 0)
    chest: tuple = (0, 0, 0)
    neck: tuple = (0, 0, 0)
    head: tuple = (0, 0, 0)
    left: Hand = None
    right: Hand = None
    foot_l: Foot = field(default_factory=Foot)
    foot_r: Foot = field(default_factory=Foot)
    veil: float = 0.0                # degrees the cloth trails behind


def two_bone(root, target, la, lb, pole):
    """Middle joint between root and target."""
    d = target - root
    L = np.linalg.norm(d)
    if L > (la + lb) * .9985:
        target = root + d / L * (la + lb) * .9985
        d = target - root
        L = np.linalg.norm(d)
    n = unit(d)
    p = unit(pole - n * (pole @ n))
    c = (la * la + L * L - lb * lb) / (2 * L)
    return root + n * c + p * np.sqrt(max(la * la - c * c, 0)), target, p


def solve(pose, seated=False):
    """Returns {bone: (3x3 rotation from rest, position)}."""
    out = {}
    M = euler(*pose.pelvis)
    out['pelvis'] = (M, R0['pelvis'] + V(*pose.move))
    for name in ('spine', 'chest', 'neck', 'head'):
        PM, pp = out[NAMES[PARENT[INDEX[name]]]]
        out[name] = (PM @ euler(*getattr(pose, name)), pp + PM @ (R0[name] - R0[NAMES[PARENT[INDEX[name]]]]))
    CM, cp = out['chest']

    for tag, sx, hand in (('L', 1, pose.left), ('R', -1, pose.right)):
        s0, e0, w0, f0 = (R0[n + tag] for n in ('shoulder.', 'elbow.', 'hand.', 'fingers.'))
        shoulder = cp + CM @ (s0 - R0['chest'])
        target = V(*hand.at)
        # the shoulder follows a raised or reaching arm a little
        lift = np.clip((target[1] - shoulder[1] + .10) / .5, 0, 1)
        shoulder = shoulder + V(-.022 * sx, .045, 0) * lift
        pole = V(*(hand.elbow or (.55 * sx, -.35, -.75)))
        elbow, wrist, p = two_bone(shoulder, target, np.linalg.norm(e0 - s0), np.linalg.norm(w0 - e0), pole)
        back = V(0, 0, -1)
        U = frame(elbow - shoulder, p) @ frame(e0 - s0, back).T
        F = frame(wrist - elbow, p) @ frame(w0 - e0, back).T
        fd0 = unit(f0 - w0)
        th0 = V(-.10 * sx, .20, .97)
        fd = V(*hand.fingers) if hand.fingers else F @ fd0
        th = V(*hand.thumb) if hand.thumb else F @ th0
        H = frame(fd, th) @ frame(fd0, th0).T
        palm = np.cross(th, fd) * (-sx)
        palm = unit(palm)
        C = rot(np.cross(unit(fd), palm), hand.curl) @ H
        out['shoulder.' + tag] = (U, shoulder)
        out['elbow.' + tag] = (F, elbow)
        out['hand.' + tag] = (H, wrist)
        out['fingers.' + tag] = (C, wrist + H @ (f0 - w0))
        bent = hand.curl * 1.05 if hand.tips is None else hand.tips
        side = np.cross(unit(fd), palm)
        out['tips.' + tag] = (rot(side, bent) @ C, out['fingers.' + tag][1] + C @ (R0['tips.' + tag] - f0))
        close = hand.curl * .45 if hand.pinch is None else hand.pinch
        out['thumb.' + tag] = (rot(np.cross(unit(fd), palm) + .7 * unit(fd), close) @ H, wrist + H @ (R0['thumb.' + tag] - w0))
        out['cuff.' + tag] = (F, wrist + F @ (R0['cuff.' + tag] - w0))

    PM, pp = out['pelvis']
    for tag, sx, foot in (('L', 1, pose.foot_l), ('R', -1, pose.foot_r)):
        h0, k0, a0 = (R0[n + tag] for n in ('thigh.', 'shin.', 'foot.'))
        hip = pp + PM @ (h0 - R0['pelvis'])
        if seated:
            for n in ('thigh.', 'shin.', 'foot.'):
                out[n + tag] = (PM, pp + PM @ (R0[n + tag] - R0['pelvis']))
            continue
        ankle = V(*(foot.at or a0))
        knee, ankle, p = two_bone(hip, ankle, np.linalg.norm(k0 - h0), np.linalg.norm(a0 - k0), V(foot.knee[0] * sx, foot.knee[1],
                foot.knee[2]))
        front = V(0, 0, 1)
        out['thigh.' + tag] = (frame(knee - hip, p) @ frame(k0 - h0, front).T, hip)
        out['shin.' + tag] = (frame(ankle - knee, p) @ frame(a0 - k0, front).T, knee)
        out['foot.' + tag] = (rot((0, 1, 0), foot.out * sx) @ rot((1, 0, 0), foot.pitch), ankle)

    # veil: hangs from the shoulders but falls straight down when the wearer leans
    yaw = np.degrees(np.arctan2(CM[0, 2], CM[2, 2]))
    hang = rot((0, 1, 0), yaw) @ rot((1, 0, 0), pose.veil)
    lean = np.degrees(np.arcsin(np.clip(-CM[1, 2], -1, 1)))
    vm = rot((0, 1, 0), yaw) @ rot((1, 0, 0), pose.veil * .6 + max(lean, 0) * .55)
    vp = cp + CM @ (R0['veil'] - R0['chest'])
    out['veil'] = (vm, vp)
    out['veil_end'] = (hang, vp + vm @ (R0['veil_end'] - R0['veil']))
    return out


# ---------------------------------------------------------------- skirts
def skirt_radius(y, a):
    s, c = np.sin(np.radians(a)), np.cos(np.radians(a))
    x = np.interp(y, [.3, .6, .8, .95], [.262, .232, .203, .176])
    z = np.interp(y, [.3, .6, .8, .95], [.225, .200, .170, .142])
    return 1 / np.sqrt((s / x) ** 2 + (c / z) ** 2)


def swing_skirts(frames, seconds, seated=False):
    """Eight cloth hinges pushed out by the legs, then let swing: a damped spring that legs can only push outward."""
    n = len(frames)
    k = len(SKIRT_ANGLES)
    need = np.zeros((n, k, 2))
    follow = np.zeros((n, k, 2))
    for i, f in enumerate(frames):
        PM, pp = f['pelvis']
        pts = []
        for tag in 'LR':
            h, kn, an = f['thigh.' + tag][1], f['shin.' + tag][1], f['foot.' + tag][1]
            for t in np.linspace(.35, 1, 5):
                pts.append((h + (kn - h) * t, .092 + .043 * t))
            for t in np.linspace(.15, .8, 5):
                pts.append((kn + (an - kn) * t, .130 - .055 * t))
            M = f['foot.' + tag][0]
            for toe in (-.055, .10):                          # long hems are kicked along by the foot
                pts.append((an + M @ V(0, -.055, toe), .070))
        for j, a in enumerate(SKIRT_ANGLES):
            u = V(np.sin(np.radians(a)), 0, np.cos(np.radians(a)))
            side = V(u[2], 0, -u[0])
            for p, r in pts:
                q = PM.T @ (p - pp) + R0['pelvis']
                w = np.exp(-((q @ side) / .27) ** 2)
                push = (q @ u + r - skirt_radius(q[1], a)) * w
                if push <= 0:
                    continue
                need[i, j, 0] = max(need[i, j, 0], np.degrees(np.arctan2(push, max(1.0 - q[1], .12))) * (1 if q[1] > .5 else .75))
                if q[1] < .62:
                    need[i, j, 1] = max(need[i, j, 1], np.degrees(np.arctan2(push * .45, max(.66 - q[1], .12))))
            sway = sum((f['shin.' + t][1] - f['thigh.' + t][1]) @ (PM @ u) for t in 'LR')
            follow[i, j] = sway * 22, sway * 14
    if seated:
        return np.zeros((n, k, 2))
    dt = seconds / n
    sub = 4
    x = need.copy()
    v = np.zeros_like(x[0])
    cur = x[0].copy()
    for loop in range(4):
        for i in range(n):
            target = np.maximum(need[i], follow[i])
            for _ in range(sub):
                acc = (target - cur) * np.array([95, 60]) - v * np.array([9.5, 6.5])
                v = v + acc * dt / sub
                cur = cur + v * dt / sub
                low = cur < need[i]
                v = np.where(low, np.maximum(v, 0), v)
                cur = np.maximum(cur, need[i])
            x[i] = cur
    # soften the kinks where a leg lets go
    for _ in range(2):
        x = np.maximum(need, (np.roll(x, 1, 0) + 2 * x + np.roll(x, -1, 0)) / 4)
    return x


def add_skirts(f, angles):
    PM, pp = f['pelvis']
    for j, a in enumerate(SKIRT_ANGLES):
        s, c = np.sin(np.radians(a)), np.cos(np.radians(a))
        A = PM @ rot((-c, 0, s), angles[j, 0])
        hinge = pp + PM @ (R0[f'skirt{a}'] - R0['pelvis'])
        f[f'skirt{a}'] = (A, hinge)
        f[f'hem{a}'] = (A @ rot((-c, 0, s), angles[j, 1]), hinge + A @ (R0[f'hem{a}'] - R0[f'skirt{a}']))


# ---------------------------------------------------------------- baking
def quaternion(M):
    w = np.sqrt(max(0, 1 + M[0, 0] + M[1, 1] + M[2, 2])) / 2
    if w > .1:
        return np.array([(M[2, 1] - M[1, 2]) / (4 * w), (M[0, 2] - M[2, 0]) / (4 * w), (M[1, 0] - M[0, 1]) / (4 * w), w])
    i = int(np.argmax(np.diag(M)))
    j, k = (i + 1) % 3, (i + 2) % 3
    s = np.sqrt(max(1e-12, 1 + M[i, i] - M[j, j] - M[k, k])) * 2
    q = np.zeros(4)
    q[i] = s / 4
    q[j] = (M[j, i] + M[i, j]) / s
    q[k] = (M[k, i] + M[i, k]) / s
    q[3] = (M[k, j] - M[j, k]) / s
    return q


def bake(make, frames, seconds, seated=False):
    """make(phase 0..1) -> Pose. Returns (frames, bones, 7): turn (quaternion) and shift, both relative to the resting body."""
    solved = [solve(make(i / frames), seated) for i in range(frames)]
    skirts = swing_skirts(solved, seconds, seated)
    out = np.zeros((frames, len(NAMES), 7))
    for i, f in enumerate(solved):
        add_skirts(f, skirts[i])
        # wide cuffs arrive a moment after the arm
        for tag in 'LR':
            late = solved[(i - max(1, round(.10 / seconds * frames))) % frames]['elbow.' + tag][0]
            f['cuff.' + tag] = (late, f['cuff.' + tag][1])
        for n, b in INDEX.items():
            M, p = f[n]
            q = quaternion(M)
            if i and q @ out[i - 1, b, :4] < 0:
                q = -q
            elif not i and q[3] < 0:
                q = -q
            out[i, b, :4] = q
            out[i, b, 4:] = p - M @ R0[n]
    return out
