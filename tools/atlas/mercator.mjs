/** Web Mercator: degrees to pixels of the whole world at a zoom level, with 256 pixels to a tile. */
export const toX = (lon, zoom) => ((lon + 180) / 360) * 256 * 2 ** zoom;
export const toY = (lat, zoom) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** zoom;
};

export function tilesOf({ west, east, south, north }, zoom) {
  const tiles = [];
  for (let y = Math.floor(toY(north, zoom) / 256); y <= Math.floor(toY(south, zoom) / 256); y++) {
    for (let x = Math.floor(toX(west, zoom) / 256); x <= Math.floor(toX(east, zoom) / 256); x++) tiles.push({ x, y });
  }
  return tiles;
}
