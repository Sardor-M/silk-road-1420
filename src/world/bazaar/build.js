import { Site } from './kit/site.js';
import { setFineness } from './kit/shapes.js';
import { buildStreet } from './street/index.js';
import { spills } from './street/spills.js';
import { buildStalls } from './square/stalls.js';
import { buildSouth } from './square/south.js';
import { buildCaravanserai } from './square/caravanserai.js';
import { buildInnYard } from './square/innyard.js';
import { buildMarket } from './square/market.js';
import { buildPitches } from './square/pitches.js';
import { buildRest } from './square/rest.js';
import { buildShows } from './square/shows.js';
import { furnishCell } from './square/cell.js';
import { furnishLookout } from './square/lookout.js';
import { buildKhanaqahSite } from './khanaqah/index.js';

/** Builds the whole set into a Site. No GPU work here, so the light baker can run it too. */
export function build(site) {
  buildStreet(site);
  buildStalls(site);
  buildSouth(site);
  buildPitches(site);
  buildMarket(site);
  buildRest(site);
  buildShows(site);
  buildCaravanserai(site);
  buildInnYard(site);
  buildKhanaqahSite(site);
  furnishCell(site);
  furnishLookout(site);
  spills(site);
  return site;
}

/** Everything once more with plain edges and few sides, for when it is far away. */
export function buildFar(heightAt) {
  setFineness(0.45);
  const site = build(new Site(heightAt));
  setFineness(1);
  return site;
}
