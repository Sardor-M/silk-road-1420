"""
Builds public/models/nature-animals.bin: skin, bones and two degrees of detail for every animal.
  blender --background --factory-startup --python tools/nature/animals.py
src/nature/animals/library.js reads the file:
gzip of [length of the header][header as JSON][arrays].
"""
import gzip
import json
import os
import struct
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
from beasts import BEASTS  # noqa: E402
from birds import BIRDS  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'public', 'models', 'nature-animals.bin')
# share of the triangles that is left for animals seen from far away
FAR = .16

made = {name: (make(1.0), make(FAR)) for name, make in {**BIRDS, **BEASTS}.items()}

blob, header = bytearray(), {}


def put(a):
    while len(blob) % 4:
        blob.append(0)
    at = len(blob)
    blob.extend(a.tobytes())
    return at


for name, models in made.items():
    levels = []
    for m in (model.merged() for model in models):
        reach, n = float(np.abs(m['pos']).max()), len(m['pos'])
        nor = np.nan_to_num(m['nor'] / np.maximum(np.linalg.norm(m['nor'], axis=1, keepdims=True), 1e-9))
        levels.append(dict(
            count=n, corners=int(m['idx'].size), reach=reach,
            position=put(np.round(m['pos'] / reach * 32767).astype('<i2')), normal=put(np.round(nor * 127).astype('i1')),
            color=put(np.round(np.clip(m['col'], 0, 1) * 255).astype('u1')), uv=put(np.round(m['uv'] * 16383).astype('<i2')),
            bone=put(m['bone'].astype('u1')), weight=put(np.round(np.clip(m['weight'], 0, 1) * 255).astype('u1')),
            hair=put(np.round(np.clip(m['hair'] / .06, 0, 1) * 255).astype('u1')), index=put(m['idx'].astype('<u2'))))
    near = models[0]
    header[name] = dict(bones=near.bones, pivots=[[round(float(v), 5) for v in near.pivots[b]] for b in near.bones], levels=levels)

text = json.dumps(header, separators=(',', ':')).encode()
text += b' ' * (-(len(text) + 4) % 4)
with open(OUT, 'wb') as raw, gzip.GzipFile(filename='', mode='wb', fileobj=raw, mtime=0) as f:
    f.write(struct.pack('<I', len(text)) + text + bytes(blob))
print(f'{len(made)} animals, {os.path.getsize(OUT) / 1000:.0f} KB')
