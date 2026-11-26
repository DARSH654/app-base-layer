import { glamlySupabase, getMakeupStyleImageUrl } from '@/lib/glamlySupabase';
import {
  createSessionSeed,
  seededShuffle,
  spreadAdjacentGroups,
} from '@/services/feedAlgorithm';

export interface MakeupStyleItem {
  id: string;
  name: string;
  image: string | number;
  category?: string;
  height: number;
}

export interface MakeupStylesPage {
  items: MakeupStyleItem[];
  nextCursor: number | null;
  hasMore: boolean;
  source: 'supabase' | 'placeholder';
}

export const PAGE_SIZE = 24;

// 9:16 portrait heights for natural masonry rhythm
const PORTRAIT_HEIGHTS = [
  310, 285, 330, 295, 340, 300, 320, 290, 335, 305, 325, 298, 345, 315, 288, 332, 308, 322,
];

export function getDeterministicCardHeight(index: number): number {
  return PORTRAIT_HEIGHTS[index % PORTRAIT_HEIGHTS.length];
}

// Curated placeholder pool used when Supabase `makeup_styles` table has no rows yet.
// Generates up to PLACEHOLDER_TOTAL virtualized items in memory (nothing stored locally or in bucket).
const PLACEHOLDER_TOTAL = 1200;

const PLACEHOLDER_SEEDS: Array<{ slug: string; name: string; image: string | number }> = [
  { slug: 'bronze-copper-glam', name: 'Bronze Copper Glam', image: require('../../assets/makeup-styles/look-001.jpg') },
  { slug: 'parisian-crimson', name: 'Parisian Crimson', image: require('../../assets/makeup-styles/look-002.jpg') },
  { slug: 'rose-gold-cherry', name: 'Rose Gold Cherry', image: require('../../assets/makeup-styles/look-003.jpg') },
  { slug: 'emerald-gold-smoky', name: 'Emerald Gold Smoky', image: require('../../assets/makeup-styles/look-004.jpg') },
  { slug: 'terracotta-sunset', name: 'Terracotta Sunset', image: require('../../assets/makeup-styles/look-005.jpg') },
  { slug: 'sapphire-plum-glam', name: 'Sapphire Plum Glam', image: require('../../assets/makeup-styles/look-006.jpg') },
  { slug: 'charcoal-mauve-editorial', name: 'Charcoal Mauve', image: require('../../assets/makeup-styles/look-007.jpg') },
  { slug: 'champagne-berry-chic', name: 'Champagne Berry', image: require('../../assets/makeup-styles/look-008.jpg') },
  { slug: 'copper-plum-red-carpet', name: 'Velvet Red Carpet', image: require('../../assets/makeup-styles/look-009.jpg') },
];

// Cache the current session's shuffled index order so pagination stays consistent
// within one scroll session and completely re-shuffles on reload/refresh.
let cachedSeed: number | null = null;
let cachedShuffledOrder: number[] = [];

function getShuffledOrderForSeed(seed: number): number[] {
  if (cachedSeed === seed && cachedShuffledOrder.length === PLACEHOLDER_TOTAL) {
    return cachedShuffledOrder;
  }
  const indices = Array.from({ length: PLACEHOLDER_TOTAL }, (_, i) => i);
  const shuffled = seededShuffle(indices, seed);
  const spread = spreadAdjacentGroups(
    shuffled,
    (idx) => PLACEHOLDER_SEEDS[idx % PLACEHOLDER_SEEDS.length].slug,
    2
  );
  cachedSeed = seed;
  cachedShuffledOrder = spread;
  return spread;
}

function buildPlaceholderPage(
  cursor: number,
  limit: number,
  sessionSeed: number
): MakeupStylesPage {
  const order = getShuffledOrderForSeed(sessionSeed);
  const start = cursor;
  const end = Math.min(start + limit, PLACEHOLDER_TOTAL);
  const items: MakeupStyleItem[] = [];

  for (let pos = start; pos < end; pos++) {
    const rawIdx = order[pos];
    const seed = PLACEHOLDER_SEEDS[rawIdx % PLACEHOLDER_SEEDS.length];
    items.push({
      id: `${seed.slug}-${rawIdx}`,
      name: seed.name,
      image: seed.image,
      height: getDeterministicCardHeight(pos),
    });
  }

  const hasMore = end < PLACEHOLDER_TOTAL;
  return {
    items,
    nextCursor: hasMore ? end : null,
    hasMore,
    source: 'placeholder',
  };
}

/**
 * Fetches a page of makeup styles using cursor-based pagination + session-seeded shuffling.
 */
export async function fetchMakeupStylesPage(
  cursor: number = 0,
  limit: number = PAGE_SIZE,
  sessionSeed: number = createSessionSeed()
): Promise<MakeupStylesPage> {
  try {
    const { data, error } = await glamlySupabase
      .from('makeup_styles')
      .select('id, name, image_path, category, sort_order, aspect_height')
      .gt('sort_order', cursor)
      .order('sort_order', { ascending: true })
      .limit(limit + 1);

    if (!error && data && data.length > 0) {
      const hasMore = data.length > limit;
      const slice = hasMore ? data.slice(0, limit) : data;
      const mapped: MakeupStyleItem[] = slice.map((row, idx) => ({
        id: String(row.id),
        name: row.name,
        image: getMakeupStyleImageUrl(row.image_path),
        category: row.category ?? undefined,
        height:
          typeof row.aspect_height === 'number' && row.aspect_height > 0
            ? row.aspect_height
            : getDeterministicCardHeight(cursor + idx),
      }));

      const shuffled = spreadAdjacentGroups(
        seededShuffle(mapped, sessionSeed + cursor),
        (item) => item.category ?? item.name,
        2
      );

      const lastSortOrder = slice[slice.length - 1]?.sort_order ?? cursor + slice.length;
      return {
        items: shuffled,
        nextCursor: hasMore ? Number(lastSortOrder) : null,
        hasMore,
        source: 'supabase',
      };
    }
  } catch {
    // Fall through to placeholder pagination if table doesn't exist yet or offline
  }

  if (cursor > 0) {
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return buildPlaceholderPage(cursor, limit, sessionSeed);
}
