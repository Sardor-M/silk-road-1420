"""Writes one GLB with a shared skeleton. Bones keep axis-aligned rest poses, which Blender's exporter cannot do."""
import json
import struct
import numpy as np
import rig

TYPES = {np.dtype(np.float32): 5126, np.dtype(np.uint8): 5121, np.dtype(np.int8): 5120, np.dtype(np.uint16): 5123, np.dtype(np.uint32): 5125}


def write(path, parts, rig=rig):
    """parts: {name: dict(pos, nor, index, weights, uv, color?, extra={name: array})}"""
    blob, views, accessors = bytearray(), [], []

    def add(a, target, normalized=False, bounds=False):
        while len(blob) % 4:
            blob.append(0)
        a = np.ascontiguousarray(a)
        view = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes}
        if target:
            view['target'] = target
        if target == 34962 and a.strides[0] % 4 == 0:
            view['byteStride'] = a.strides[0]
        views.append(view)
        blob.extend(a.tobytes())
        width = 1 if a.ndim == 1 else a.shape[1]
        acc = {'bufferView': len(views) - 1, 'componentType': TYPES[a.dtype], 'count': len(a), 'type': {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}[width]}
        if normalized:
            acc['normalized'] = True
        if bounds:
            acc['min'], acc['max'] = a.min(0).tolist(), a.max(0).tolist()
        accessors.append(acc)
        return len(accessors) - 1

    def snorm(a):
        a = np.pad(a, ((0, 0), (0, 4 - a.shape[1])))
        return np.round(np.clip(a, -1, 1) * 127).astype(np.int8)

    nodes = []
    for n in rig.NAMES:
        parent = rig.BONES[n][0]
        at = rig.REST[n] - (rig.REST[parent] if parent else 0)
        nodes.append({'name': n, 'translation': [round(float(v), 5) for v in at]})
    for i, n in enumerate(rig.NAMES):
        kids = [rig.ID[k] for k in rig.NAMES if rig.BONES[k][0] == n]
        if kids:
            nodes[i]['children'] = kids
    inv = np.tile(np.eye(4, dtype=np.float32), (len(rig.NAMES), 1, 1))
    for i, n in enumerate(rig.NAMES):
        inv[i, 3, :3] = -rig.REST[n]
    skin = {'joints': list(range(len(rig.NAMES))), 'skeleton': 0, 'inverseBindMatrices': add(inv.reshape(-1, 16), None)}

    meshes, scene = [], [0]
    for name, part in parts.items():
        at = {'POSITION': add(part['pos'].astype(np.float32), 34962, bounds=True)}
        nor = add(snorm(part['nor']), 34962, True)
        accessors[nor]['type'] = 'VEC3'
        at['NORMAL'] = nor
        if part.get('uv') is not None:
            uv = part['uv']
            small = uv.min() >= 0 and uv.max() <= 1
            at['TEXCOORD_0'] = add(np.round(uv * 65535).astype(np.uint16) if small else uv.astype(np.float32), 34962, small)
        joints, weights = rig.pack(part['weights'])
        at['JOINTS_0'], at['WEIGHTS_0'] = add(joints, 34962), add(weights, 34962, True)
        if part.get('color') is not None:
            rgba = np.pad(np.clip(part['color'], 0, 1), ((0, 0), (0, 4 - part['color'].shape[1])), constant_values=1)
            at['COLOR_0'] = add(np.round(rgba * 255).astype(np.uint8), 34962, True)
        for k, a in part.get('extra', {}).items():
            at[f'_{k.upper()}'] = add(snorm(a), 34962, True)
        idx = part['index'].astype(np.uint16 if len(part['pos']) < 65535 else np.uint32).reshape(-1)
        meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': add(idx, 34963)}]})
        scene.append(len(nodes))
        nodes.append({'name': name, 'mesh': len(meshes) - 1, 'skin': 0})
        print(f'  {name}: {len(part["pos"])} points, {len(idx) // 3} triangles')

    used = ['KHR_mesh_quantization']
    doc = {'asset': {'version': '2.0', 'generator': 'silk-road tools/camel'}, 'extensionsUsed': used, 'extensionsRequired': used,
           'scene': 0, 'scenes': [{'nodes': scene}], 'nodes': nodes, 'meshes': meshes, 'skins': [skin],
           'buffers': [{'byteLength': len(blob)}], 'bufferViews': views, 'accessors': accessors}
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    blob.extend(b'\0' * (-len(blob) % 4))
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
    print(f'{path}: {(len(js) + len(blob)) / 1e6:.2f} MB')
