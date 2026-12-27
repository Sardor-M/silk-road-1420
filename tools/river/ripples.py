"""
Seamless ripples for the river: slopes in red and green, height in blue, wind patches in alpha-free form.
  blender --background --python tools/river/ripples.py -- <out folder>
x runs along the current. Short waves are steeper across it, as wind and current make them.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'landscape'))
from texkit import write_png

OUT, N = sys.argv[sys.argv.index('--') + 1], 512
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1420)
fy, fx = np.fft.fftfreq(N)[:, None] * N, np.fft.rfftfreq(N)[None, :] * N
f = np.sqrt(fx * fx + fy * fy)
f[0, 0] = 1


def waves(lo, hi, beta, along):
    """Noise between lo and hi waves per tile. along > 1 draws it out along x."""
    k = np.sqrt((fx * along) ** 2 + fy * fy)
    band = np.exp(-(np.log(np.maximum(k, 0.5) / np.sqrt(lo * hi)) / np.log(hi / lo) * 2) ** 2)
    a = band * f ** -beta
    a[0, 0] = 0
    h = np.fft.irfft2(a * np.fft.rfft2(rng.standard_normal((N, N))), s=(N, N))
    return h / h.std()


h = 1.0 * waves(4, 14, 1.0, 1.5) + 0.34 * waves(14, 48, 0.6, 1.15) + 0.10 * waves(48, 120, 0.4, 1.0)
# crests are sharper than troughs
h = h + 0.16 * h * np.abs(h)
gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
k = 3.2 * np.sqrt((gx ** 2 + gy ** 2).mean())
write_png(os.path.join(OUT, 'ripples.png'), np.dstack([gx / k * 0.5 + 0.5, gy / k * 0.5 + 0.5, h / 7 + 0.5]))
