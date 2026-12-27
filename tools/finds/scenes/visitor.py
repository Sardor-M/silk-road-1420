"""Not counted, and at home in every place: a sparrow that sometimes lands on the camel's head."""
from common import *  # noqa: F403


def visitor():
    b, h = Part('body', (0, 0, 0)), Part('body-head', (0, .09, .015))
    m = frame(scale=1.45)
    h.pivot = tuple(apply(m, V(0, .066, .012)[None])[0])
    zoo.sparrow(b, m, head=h)
    w1, w2 = Part('body-left', (0, 0, 0)), Part('body-right', (0, 0, 0))
    for sg, p in ((1, w1), (-1, w2)):
        p.pivot = tuple(apply(m, V(sg * .018, .072, .008)[None])[0])
        p.sheet(lambda u, v: tuple(apply(m, V(sg * (.018 + u * .095), .072 + .006 * math.sin(u * 3), .020 - v * (.052 - .030 * u) - u * .012)[None])[0]), 8, 5, lambda q: srgb('#7a5033') * (1 - .45 * (np.sin(q[:, 0] * 260) > .2))[:, None], .85)
    return [b, h, w1, w2]


SCENES = dict(visitor=visitor)
