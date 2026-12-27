"""Writes named arrays into one gzipped file: a JSON list, then the bytes. Read by src/places/pass/world/unpack.js."""
import gzip
import json
import numpy as np


def pack(path, arrays, info):
    head, body, at = {}, [], 0
    for name, a in arrays.items():
        a = np.ascontiguousarray(a)
        raw = a.tobytes()
        pad = -len(raw) % 4
        head[name] = [a.dtype.str[1:], at, a.size]
        body.append(raw + b'\0' * pad)
        at += len(raw) + pad
    text = json.dumps({'arrays': head, **info}, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(gzip.compress(np.uint32(len(text)).tobytes() + text + b''.join(body), 9, mtime=0))


def zigzag(a):
    """Differences between neighbours, with small numbers of either sign made small."""
    d = np.diff(np.asarray(a).ravel().astype(np.int64), prepend=0)
    return ((d << 1) ^ (d >> 63)).astype(np.uint16)


def split(a):
    """16-bit numbers, counted from the middle of their range, as zigzag differences: all the low bytes and then all the high ones."""
    a = np.asarray(a).ravel().astype(np.int64) - 32768
    assert np.abs(np.diff(a, prepend=0)).max() < 32768, 'a step is too large for 16 bits'
    z = zigzag(a)
    return np.concatenate([(z & 255).astype(np.uint8), (z >> 8).astype(np.uint8)])
