/**
 * A ladder as two things, one for each way.
 *   foot, top   { x, y, z } where you stand before and after
 *   facing      the heading that looks at the rungs from below
 *   aside       where you step to once you are up, if the view from the last rung is blocked: { x, y, z, heading }
 *   level       the floor up there: { minX, maxX, minZ, maxZ, y, solid? }, for places where the walls below do not matter
 *   up, down    { name, note? }
 */
export function ladder(ctx, { id, foot, top, aside = null, facing, level, up, down }) {
  const high = () => ctx.player.position.y > (foot.y + top.y) / 2;
  const rungs = (y) => ({ x: foot.x + (top.x - foot.x) * 0.4, y, z: foot.z + (top.z - foot.z) * 0.4 });
  const shared = { kind: 'go', ladder: true, facing, reach: 2.2 };
  return [
    {
      ...shared,
      ...up,
      id,
      verb: 'climb',
      when: () => !high(),
      at: rungs(foot.y + 1.3),
      foot,
      to: { ...top, heading: facing + Math.PI },
      aside,
      level,
    },
    {
      ...shared,
      ...down,
      id: `${id} down`,
      verb: 'descend',
      when: high,
      at: rungs(top.y + 0.25),
      foot: top,
      to: { ...foot, heading: facing + Math.PI },
      keep: false,
    },
  ];
}
