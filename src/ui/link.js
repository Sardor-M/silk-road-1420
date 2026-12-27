/** Links that keep the time of day and the place: ?time=night&at=x,z,heading */
export function shareLink(ctx, extra = {}) {
  const q = new URLSearchParams({ place: ctx.place.id, time: ctx.sky.time });
  const p = ctx.player;
  if (p) {
    const heading = Math.atan2(Math.sin(p.heading), Math.cos(p.heading));
    q.set('at', [p.position.x.toFixed(1), p.position.z.toFixed(1), heading.toFixed(2)].join(','));
  }
  for (const [key, value] of Object.entries(extra)) q.set(key, value);
  if (ctx.params.webgl) q.set('webgl', '');
  return `${location.origin}${location.pathname}?${q.toString().replaceAll('%2C', ',')}`;
}

/** The same page with other settings, for a visitor who is in the middle of something. */
export function againLink(ctx, extra) {
  const { by, tour } = ctx.params,
    lang = new URLSearchParams(location.search).get('lang'),
    kept = {};
  if (lang) kept.lang = lang;
  if (by) kept.by = by;
  if (tour) kept.tour = 1;
  return shareLink(ctx, { ...kept, ...extra });
}

export function applyLink(ctx) {
  const { at } = ctx.params;
  if (!at) return;
  const { position, heading } = ctx.rider.state;
  position.set(at[0], ctx.heightAt(at[0], at[1]), at[1]);
  ctx.collision.resolve(position);
  ctx.rider.state.heading = at[2] ?? heading;
}
