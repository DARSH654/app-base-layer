import type { MakeupStyleItem } from '@/services/makeupStylesService';

/**
 * Beauty & makeup keyword synonyms so natural user queries
 * (e.g. "red", "coffee", "goth", "korean") surface all matching looks.
 */
const BEAUTY_SYNONYMS: Record<string, string[]> = {
  red: ['crimson', 'scarlet', 'ruby', 'rouge', 'poppy', 'cherry', 'vermilion', 'garnet', 'bordeaux', 'wine', 'claret'],
  pink: ['rose', 'blush', 'peony', 'fuchsia', 'magenta', 'bubblegum', 'strawberry', 'rosewood', 'rosewater'],
  brown: ['espresso', 'mocha', 'latte', 'cocoa', 'almond', 'caramel', 'bronze', 'russet', 'toasted', 'sienna', 'suede'],
  coffee: ['espresso', 'mocha', 'latte', 'cocoa'],
  green: ['emerald', 'jade', 'matcha', 'moss', 'sage', 'mint', 'olive', 'chartreuse', 'lime', 'forest'],
  blue: ['cobalt', 'sapphire', 'aqua', 'cyan', 'indigo', 'periwinkle', 'turquoise', 'azure', 'denim', 'ice', 'glacier', 'lagoon'],
  purple: ['lilac', 'lavender', 'violet', 'amethyst', 'plum', 'orchid', 'ultraviolet', 'mulberry', 'eggplant', 'iris'],
  orange: ['tangerine', 'coral', 'mandarin', 'apricot', 'peach', 'persimmon', 'terracotta', 'paprika', 'mango', 'saffron', 'marigold'],
  yellow: ['gold', 'gilded', 'canary', 'honey', 'sunbeam', 'marigold'],
  black: ['noir', 'obsidian', 'onyx', 'jet', 'gothic', 'midnight', 'kohl', 'charcoal'],
  dark: ['noir', 'obsidian', 'midnight', 'gothic', 'espresso', 'smoky', 'oxblood', 'burgundy', 'plum'],
  silver: ['chrome', 'platinum', 'steel', 'mercury', 'pewter', 'slate', 'frost', 'icy'],
  nude: ['cashmere', 'taupe', 'greige', 'glass', 'dew', 'soft', 'suede', 'sand'],
  gloss: ['glazed', 'dew', 'dewy', 'glass', 'lacquer', 'tanghulu', 'frosted'],
  matte: ['velvet', 'suede', 'smoky'],
  goth: ['noir', 'obsidian', 'gothic', 'midnight', 'oxblood'],
  korean: ['k-beauty', 'igari', 'tanghulu', 'dewy', 'glass'],
  japanese: ['j-beauty', 'igari', 'gothic'],
  indian: ['kajal', 'south-asian', 'kohl'],
  natural: ['nude', 'dew', 'soft', 'rosewater', 'cashmere', 'glass'],
  bold: ['neon', 'electric', 'laser', 'graphic', 'ultraviolet', 'avant-garde'],
};

function expandToken(token: string): string[] {
  const synonyms = BEAUTY_SYNONYMS[token];
  return synonyms ? [token, ...synonyms] : [token];
}

/**
 * Checks if `needle` appears as an ordered subsequence in `haystack`
 * (handles abbreviated/fast typing like "mns" or "mltn").
 */
function isSubsequence(needle: string, haystack: string): boolean {
  if (needle.length < 2 || needle.length > haystack.length) return false;
  let ni = 0;
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) ni++;
  }
  return ni === needle.length;
}

/**
 * Scores and ranks makeup styles against a user search query.
 */
export function searchMakeupStyles(
  items: readonly MakeupStyleItem[],
  rawQuery: string
): MakeupStyleItem[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];

  const tokens = query.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: MakeupStyleItem; score: number }> = [];

  for (const item of items) {
    const nameLower = item.name.toLowerCase();
    const catLower = (item.category ?? '').toLowerCase();
    const combined = `${nameLower} ${catLower}`;
    const nameWords = nameLower.split(/[\s-]+/);

    let score = 0;

    // Full phrase bonus
    if (nameLower === query) score += 120;
    else if (nameLower.startsWith(query)) score += 90;
    else if (nameLower.includes(query)) score += 65;
    else if (catLower.includes(query)) score += 45;

    let allTokensMatched = true;
    for (const token of tokens) {
      const candidates = expandToken(token);
      let tokenScore = 0;

      for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
        const cand = candidates[cIdx];
        const isDirect = cIdx === 0;
        const weight = isDirect ? 1 : 0.65;

        if (nameWords.some((w) => w === cand)) {
          tokenScore = Math.max(tokenScore, 50 * weight);
        } else if (nameWords.some((w) => w.startsWith(cand))) {
          tokenScore = Math.max(tokenScore, 40 * weight);
        } else if (nameLower.includes(cand)) {
          tokenScore = Math.max(tokenScore, 30 * weight);
        } else if (catLower.includes(cand)) {
          tokenScore = Math.max(tokenScore, 22 * weight);
        } else if (isDirect && isSubsequence(cand, nameLower.replace(/\s+/g, ''))) {
          tokenScore = Math.max(tokenScore, 12);
        }
      }

      if (tokenScore === 0) {
        allTokensMatched = false;
      } else {
        score += tokenScore;
      }
    }

    if (allTokensMatched && score > 0) {
      scored.push({ item, score });
    } else if (tokens.length === 1 && score >= 12) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}
