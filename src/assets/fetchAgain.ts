import { REALISTIC } from '../rendering/quality';

/**
 * Computers load about a hundred files before the game opens, and one of them lost on the way used to leave the
 * player in front of the loading note. A file that did not come is asked for again, twice at most.
 */
export async function fetchAgain(url: string): Promise<Response> {
  for (const pause of REALISTIC ? [600, 2500] : []) {
    try {
      const response = await fetch(url);
      if (response.ok || response.status < 500) return response;
    } catch {
      // the network: asked for again below
    }
    await new Promise((resolve) => setTimeout(resolve, pause));
  }
  return fetch(url);
}
