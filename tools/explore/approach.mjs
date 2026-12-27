const WITHIN = 2.2,
  STRIDES = 24;

/**
 * Puts the visitor on a free spot within reach of a thing, looking at it. Returns whether E would touch it from there.
 * On a roof, where only its own stair leads, the visitor walks up to the thing instead.
 */
export async function approach(page, id) {
  const place = await page.evaluate((name) => {
    const { ctx } = window.__app,
      thing = [...ctx.explore.things].find((t) => t.id === name);
    if (!thing) return null;
    const { x, y, z } = ctx.explore.placeOf(thing),
      { position: p, onFoot } = ctx.player;
    return { thing: y, visitor: onFoot ? p.y : 0, raised: onFoot ? p.y - ctx.heightAt(p.x, p.z) : 0, far: Math.hypot(p.x - x, p.z - z) };
  }, id);
  if (!place) return false;
  const sameRoof = place.raised > WITHIN && Math.abs(place.thing - place.visitor) < WITHIN && place.far < 40;
  return sameRoof ? walk(page, id) : land(page, id);
}

async function walk(page, id) {
  for (let i = 0; i < STRIDES; i++) {
    const there = await page.evaluate(async (name) => {
      const { explore } = window.__app.ctx;
      explore.face(name);
      for (let k = 0; k < 6; k++) await new Promise(requestAnimationFrame);
      return explore.focus?.id === name;
    }, id);
    if (there) return true;
    await page.keyboard.down('KeyW');
    await new Promise((done) => setTimeout(done, 500));
    await page.keyboard.up('KeyW');
  }
  return false;
}

const land = (page, id) =>
  page.evaluate(
    async (name, within) => {
      const { ctx } = window.__app,
        { explore } = ctx;
      const thing = [...explore.things].find((t) => t.id === name),
        at = explore.placeOf(thing),
        { kind } = thing;
      const frames = async (n) => {
        for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
      };
      for (const far of [1.1, 1.5, 1.9]) {
        for (let turn = 0; turn < 8; turn++) {
          const angle = (turn * Math.PI) / 4,
            x = at.x + Math.sin(angle) * far,
            z = at.z + Math.cos(angle) * far;
          const above = at.y - ctx.heightAt(x, z),
            raised = above > within;
          explore.stand({ x, z, y: raised || (kind === 'sit' && above > 0.5) ? at.y : undefined, heading: angle + Math.PI });
          const { position: p } = ctx.player;
          if (Math.hypot(p.x - x, p.z - z) > 0.1) continue;
          await frames(25);
          // floors are read when somebody comes near them, and only then is there something to land on
          for (let i = 0; raised && i < 12 && p.y > at.y - 0.05; i++) await frames(10);
          if (raised) await frames(20);
          if (at.y - p.y > within) continue;
          explore.face(name);
          await frames(6);
          if (explore.focus?.id === name) return true;
        }
      }
      return false;
    },
    id,
    WITHIN,
  );
