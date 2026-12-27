import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

/** The files of a zip archive whose names end in one of these. */
function unzip(file, endings) {
  const zip = readFileSync(file),
    found = {};
  let at = zip.readUInt32LE(zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])) + 16);
  while (zip.readUInt32LE(at) === 0x02014b50) {
    const nameLength = zip.readUInt16LE(at + 28),
      name = zip.toString('latin1', at + 46, at + 46 + nameLength),
      ending = endings.find((e) => name.endsWith(e));
    if (ending) {
      const local = zip.readUInt32LE(at + 42),
        from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const packed = zip.subarray(from, from + zip.readUInt32LE(at + 20));
      found[ending] = zip.readUInt16LE(at + 10) ? inflateRawSync(packed) : packed;
    }
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return found;
}

/** Reads the zipped shapefiles of Natural Earth: [{ fields, parts: [[[lon, lat], …], …] }] */
export function readShapes(file) {
  const { '.shp': shp, '.dbf': dbf } = unzip(file, ['.shp', '.dbf']);
  const records = dbf.readUInt32LE(4),
    header = dbf.readUInt16LE(8),
    size = dbf.readUInt16LE(10),
    columns = [];
  for (let o = 32, from = 1; dbf[o] !== 0x0d; o += 32) {
    const length = dbf[o + 16];
    columns.push({ name: dbf.toString('latin1', o, o + 11).replace(/\0.*$/, ''), from, length });
    from += length;
  }
  const shapes = [];
  for (let at = 100, i = 0; at < shp.length && i < records; i++) {
    const length = shp.readInt32BE(at + 4) * 2,
      o = at + 8,
      type = shp.readInt32LE(o),
      parts = [],
      fields = {};
    for (const { name, from, length: wide } of columns) {
      fields[name.toLowerCase()] = dbf
        .toString('utf8', header + i * size + from, header + i * size + from + wide)
        .replaceAll('\0', ' ')
        .trim();
    }
    const point = (p) => [shp.readDoubleLE(p), shp.readDoubleLE(p + 8)];
    if (type === 1) parts.push([point(o + 4)]);
    if (type === 3 || type === 5) {
      const count = shp.readInt32LE(o + 36),
        points = shp.readInt32LE(o + 40),
        first = o + 44 + count * 4;
      for (let k = 0; k < count; k++) {
        const a = shp.readInt32LE(o + 44 + k * 4),
          b = k + 1 < count ? shp.readInt32LE(o + 48 + k * 4) : points;
        parts.push(Array.from({ length: b - a }, (_, n) => point(first + (a + n) * 16)));
      }
    }
    shapes.push({ fields, parts });
    at += 8 + length;
  }
  return shapes;
}

/** Joins lines that share their ends into closed rings. */
export function joinRings(lines) {
  const left = lines.map((line) => [...line]),
    rings = [],
    same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (left.length) {
    const ring = left.pop();
    while (!same(ring[0], ring.at(-1))) {
      const next = left.findIndex((line) => same(line[0], ring.at(-1)) || same(line.at(-1), ring.at(-1)));
      if (next < 0) break;
      const [line] = left.splice(next, 1);
      ring.push(...(same(line[0], ring.at(-1)) ? line : line.reverse()).slice(1));
    }
    rings.push(ring);
  }
  return rings;
}
