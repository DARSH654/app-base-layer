/**
 * Seeded Recommendation & Shuffle Feed Engine for Glamly Makeup Looks.
 *
 * Uses a fast Mulberry32 PRNG + Fisher-Yates shuffle + anti-clumping pass:
 * - Every app reload or pull-to-refresh creates a new `sessionSeed`, producing
 *   a fresh, varied feed order.
 * - Within a single scroll session, the same `sessionSeed` keeps pagination
 *   deterministic so pages never duplicate or skip items.
 * - Anti-clumping ensures two identical/adjacent seeds never appear right next
 *   to each other in the 2-column masonry grid.
 */

export function createSessionSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

/**
 * Mulberry32 fast 32-bit seeded PRNG returning [0, 1).
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically shuffles an array using Fisher-Yates for a given seed.
 * Does not mutate the input array.
 */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const result = items.slice();
  const rand = createSeededRng(seed);

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }

  return result;
}

/**
 * Prevents items with the same group key (e.g. style slug or category) from
 * appearing back-to-back or side-by-side in a 2-column grid.
 */
export function spreadAdjacentGroups<T>(
  items: T[],
  getGroupKey: (item: T) => string,
  minDistance = 2
): T[] {
  const result = items.slice();

  for (let i = 1; i < result.length; i++) {
    const currentKey = getGroupKey(result[i]);
    let hasNearbyDuplicate = false;

    for (let back = 1; back <= minDistance && i - back >= 0; back++) {
      if (getGroupKey(result[i - back]) === currentKey) {
        hasNearbyDuplicate = true;
        break;
      }
    }

    if (hasNearbyDuplicate) {
      // Look ahead for the nearest item that satisfies the spacing rule
      for (let lookAhead = i + 1; lookAhead < Math.min(i + 12, result.length); lookAhead++) {
        const candidateKey = getGroupKey(result[lookAhead]);
        let candidateSafe = true;
        for (let back = 1; back <= minDistance && i - back >= 0; back++) {
          if (getGroupKey(result[i - back]) === candidateKey) {
            candidateSafe = false;
            break;
          }
        }
        if (candidateSafe) {
          const tmp = result[i];
          result[i] = result[lookAhead];
          result[lookAhead] = tmp;
          break;
        }
      }
    }
  }

  return result;
}
