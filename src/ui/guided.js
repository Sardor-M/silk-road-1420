/**
 * Returns a function that is true while only the guide of the tour speaks: during a flight, and at the end of the last one until
 * the visitor lands or tries to, rides or stays.
 */
export function watchGuide(ctx) {
  let moved = false;
  ctx.events.on('hint', (mode) => {
    if (mode === 'tour') moved = false;
    if (['busy', 'foot', 'ride'].includes(mode)) moved = true;
  });
  return () => {
    const { carpet, params } = ctx;
    if (!carpet || carpet.state === 'touring') return !!carpet;
    return params.tour && !moved && carpet.progress >= 1;
  };
}
