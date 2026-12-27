/** Milliseconds to wait before a file that did not arrive is asked for once more. */
const PAUSES = [700, 2000];

/** A file that did not arrive, although it was asked for three times. The page then says so and offers to try again. */
export class Lost extends Error {}

/** Asks for something from the network, and asks again after a short pause if it does not come. */
export async function patiently(ask) {
  for (const pause of PAUSES) {
    try {
      return await ask();
    } catch {
      await new Promise((resume) => setTimeout(resume, pause));
    }
  }
  try {
    return await ask();
  } catch (error) {
    throw error instanceof Lost ? error : new Lost(error?.message || 'a file did not arrive', { cause: error });
  }
}

/** Reads a whole file. as: 'arrayBuffer', 'blob' or 'json'. */
export const download = (url, as = 'arrayBuffer') =>
  patiently(async () => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    return answer[as]();
  });

/** Reads a gzipped file. Some hosts have already unpacked it on the way. */
export async function downloadZipped(url) {
  const data = await download(url),
    [a, b] = new Uint8Array(data, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
