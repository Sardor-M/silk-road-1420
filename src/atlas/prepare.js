import { download } from '../core/download.js';
import { openPlace } from '../places/index.js';

const begun = new Set();
let lists = null;

/**
 * Fetches the code and the files of a place while the visitor still looks at its picture, so that they are at hand when it is
 * chosen. public/atlas/files.json says which files each place asks for; tools/atlas/files.mjs writes it.
 */
export function preparePlace(id, listUrl) {
  if (begun.has(id) || navigator.connection?.saveData) return;
  openPlace(id)
    .then(({ modules }) => Promise.all(Object.values(modules).map((load) => load())))
    .catch(() => {});
  void fetchPlace(id, listUrl);
}

/** Only the files, for a place that will run in a frame of its own. */
export async function fetchPlace(id, listUrl) {
  if (begun.has(id) || navigator.connection?.saveData) return;
  begun.add(id);
  try {
    lists ??= await download(listUrl, 'json');
    const queue = [...lists[id]];
    const next = async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        const answer = await fetch(new URL(name, document.baseURI), { priority: 'low' });
        if (answer.ok) await answer.blob();
      }
    };
    await Promise.all([next(), next(), next(), next()]);
  } catch {
    // the place will ask for whatever is missing itself
  }
}
