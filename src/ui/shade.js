const STEPS = 64;
/** How bright the shade may be in a dust storm, so that white words stay readable on it, and its share of the dust's own light. */
const BRIGHTEST = 0.1,
  DEEPER = 0.32;

const brightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const toScreen = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** The shade behind the words in the air has the colour of the sky: that of the hour, or of the dust in a storm. */
export function createShade(ctx, element) {
  let hour = null,
    veil = 0,
    dye = null;

  function update() {
    const {
        time,
        weather: { dust, color },
      } = ctx.sky,
      share = Math.round((1 - (1 - dust) ** 3) * STEPS) / STEPS;
    if (time !== hour) element.dataset.time = hour = time;
    if (share === veil && (color === dye || !share)) return;
    veil = share;
    dye = color;
    const part = Math.min(DEEPER, BRIGHTEST / brightness(color));
    element.style.setProperty('--dust', color.map((v) => toScreen(v * part)).join(' '));
    element.style.setProperty('--veil', `${veil * 100}%`);
  }
  return { update };
}
