/** What the sound of the place asks about a spot. place.js needs it before the maps are loaded, so create() fills it later. */
export const nearby = { water: () => null, wet: () => false, hard: () => false, enclosed: () => 0 };

export function fillNearby(maps, light) {
  const { brook, heightAt } = maps;
  /** Falls are heard further than the quiet reaches. */
  const loud = brook.map(
    (_, i) => 0.45 + Math.min(0.55, Math.max(0, brook[Math.max(0, i - 2)][3] - brook[Math.min(brook.length - 1, i + 2)][3] - 0.08) * 1.6),
  );
  nearby.water = (x, z) => {
    let best = null,
      most = 0;
    for (let i = 0; i < brook.length; i++) {
      const score = loud[i] / (4 + (brook[i][0] - x) ** 2 + (brook[i][1] - z) ** 2);
      if (score > most) {
        most = score;
        best = i;
      }
    }
    return best === null ? null : { x: brook[best][0], z: brook[best][1], y: brook[best][3], kind: 'stream', level: loud[best] };
  };
  nearby.wet = (x, z) => maps.brookAt(x, z) < 0;
  nearby.hard = (x, z) => maps.edge(x, z) < 1.7 && maps.soil(x, z) < 0.4;
  nearby.enclosed = (x, z) => Math.min(1, Math.max(0, (0.86 - light.openAt({ x, z, y: heightAt(x, z) + 2 })) / 0.5));
}
