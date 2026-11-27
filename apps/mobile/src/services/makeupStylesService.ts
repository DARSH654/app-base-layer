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

// Portrait heights (3:4 to 9:16) tuned so columns stay cleanly staggered (>=105px offset)
const PORTRAIT_HEIGHTS = [
  335, 230, 225, 275, 305, 285, 295, 265, 310, 325, 240, 232, 255, 345, 315, 245, 248, 330,
];

export function getDeterministicCardHeight(index: number): number {
  return PORTRAIT_HEIGHTS[index % PORTRAIT_HEIGHTS.length];
}

// Intentionally skipped numbers during library generation (not present in bucket)
const SKIPPED_LOOK_NUMBERS = new Set([83, 84, 166, 169, 177, 215]);
const MAX_LOOK_NUMBER = 214;

function getLookCategory(num: number): string {
  if (num <= 14) return 'latina';
  if (num <= 28) return 'black-us';
  if (num <= 42) return 'white-us';
  if (num <= 57) return 'east-asian-us';
  if (num <= 72) return 'south-asian-us';
  if (num <= 87) return 'indigenous-us';
  if (num <= 102) return 'mena-us';
  if (num <= 117) return 'mixed-us';
  if (num <= 138) return 'indigenous-na';
  if (num <= 145) return 'indigenous-mixed';
  if (num <= 151) return 'western-eu';
  if (num <= 157) return 'nordic-eu';
  if (num <= 163) return 'mediterranean-eu';
  if (num <= 171) return 'slavic-eu';
  if (num <= 178) return 'black-eu';
  if (num <= 184) return 'south-asian-mena-eu';
  if (num <= 194) return 'k-beauty';
  if (num <= 201) return 'j-beauty';
  return 'white-editorial';
}

interface CatalogSeed {
  id: string;
  name: string;
  image: string;
  category: string;
}

const LOOK_NAMES: Record<string, string> = {
  '001': 'Rosewood Satin',
  '002': 'Parisian Crimson',
  '003': 'Ruby Glow',
  '004': 'Gilded Chartreuse',
  '005': 'Terracotta Sunset',
  '006': 'Mulberry Kajal',
  '007': 'Smoky Nude',
  '008': 'Peachy Sunbeam',
  '009': 'Scarlet Silk',
  '010': 'Molten Bronze',
  '011': 'Bordeaux Wing',
  '012': 'Honey Caramel',
  '013': 'Porcelain Rouge',
  '014': 'Copper Sunset',
  '015': 'Cobalt Wing',
  '016': 'Lilac Noir',
  '017': 'Fuchsia Sunset',
  '018': 'Emerald Rouge',
  '019': 'Burgundy Grunge',
  '020': 'Sapphire Siren',
  '021': 'Cherry Blossom',
  '022': 'Teal Amber',
  '023': 'Golden Mocha',
  '024': 'French Poppy',
  '025': 'Spiced Plum',
  '026': 'Jade Goddess',
  '027': 'Midnight Plum',
  '028': 'Toasted Latte',
  '029': 'Nordic Berry',
  '030': 'Desert Kajal',
  '031': 'Sunlit Apricot',
  '032': 'Charcoal Garnet',
  '033': 'Magenta Mist',
  '034': 'Smoky Merlot',
  '035': 'Midnight Kohl',
  '036': 'Cranberry Velvet',
  '037': 'Espresso Gold',
  '038': 'Silver Crimson',
  '039': 'Lime Electric',
  '040': 'Royal Burgundy',
  '041': 'Sunkissed Bronze',
  '042': 'Tokyo Rose',
  '043': 'Cinnamon Shimmer',
  '044': 'Velvet Scarlet',
  '045': 'Mauve Champagne',
  '046': 'Forest Smokey',
  '047': 'Coral Siren',
  '048': 'Orchid Glow',
  '049': 'Sienna Bronze',
  '050': 'Dark Cherry',
  '051': 'Cinnamon Spice',
  '052': 'Graphite Noir',
  '053': 'Golden Honey',
  '054': 'Burnt Terracotta',
  '055': 'Beachside Caramel',
  '056': 'Berry Smokey',
  '057': 'Ultraviolet Wing',
  '058': 'Auburn Velvet',
  '059': 'Glazed Crimson',
  '060': 'Tangerine Glow',
  '061': 'Onyx Nude',
  '062': 'Neon Coral',
  '063': 'Icy Lavender',
  '064': 'Emerald Copper',
  '065': 'Hot Magenta',
  '066': 'Mint Espresso',
  '067': 'Amber Teal',
  '068': 'Frosted Taupe',
  '069': 'Cosmic Violet',
  '070': 'Plum Chrome',
  '071': 'Berry Radiance',
  '072': 'Copper Poppy',
  '073': 'Peacock Gold',
  '074': 'Rose Quartz',
  '075': 'Cobalt Tangerine',
  '076': 'Sage Obsidian',
  '077': 'Neon Orchid',
  '078': 'Crimson Cat-Eye',
  '079': 'Rusty Smokey',
  '080': 'Electric Azure',
  '081': 'Slate Wine',
  '082': 'Fuchsia Pop',
  '085': 'Fiery Vermilion',
  '086': 'Plum Velvet',
  '087': 'Turquoise Graphic',
  '088': 'Frostbite Noir',
  '089': 'Mandarin Smokey',
  '090': 'Gilded Espresso',
  '091': 'Arabian Kohl',
  '092': 'Coral Emerald',
  '093': 'Mint Noir',
  '094': 'Laser Magenta',
  '095': 'Mint Ruby',
  '096': 'Olive Amber',
  '097': 'Pewter Nude',
  '098': 'Bronze Garnet',
  '099': 'Platinum Rouge',
  '100': 'Amethyst Haze',
  '101': 'Peony Blush',
  '102': 'Tangerine Kohl',
  '103': 'Olive Bronze',
  '104': 'Glacier Espresso',
  '105': 'Prism Tropical',
  '106': 'Sugar Plum',
  '107': 'Cobalt Tang',
  '108': 'Teal Crimson',
  '109': 'Toasted Almond',
  '110': 'Strawberry Dew',
  '111': 'Classic Noir-Red',
  '112': 'Gilded Honey',
  '113': 'Soft Cashmere',
  '114': 'Berry Highlight',
  '115': 'Rosewater Glow',
  '116': 'Charcoal Cocoa',
  '117': 'Lavender Frost',
  '118': 'Apricot Nectar',
  '119': 'Dewy Terracotta',
  '120': 'Cherry Lacquer',
  '121': 'Caramel Foxy',
  '122': 'Paprika Sunset',
  '123': 'Wine Editorial',
  '124': 'Sunburnt Peach',
  '125': 'Smoky Olive',
  '126': 'Soft Rose',
  '127': 'Ultraviolet Blush',
  '128': 'Golden Cocoa',
  '129': 'Russet Glow',
  '130': 'Emerald Matte',
  '131': 'Mango Sun',
  '132': 'Royal Amethyst',
  '133': 'Glass Nude',
  '134': 'Tanghulu Lip',
  '135': 'Spiced Fig',
  '136': 'Cloud Lilac',
  '137': 'Warm Honey',
  '138': 'Velvet Fig',
  '139': 'Aqua Bronze',
  '140': 'Cinnamon Dew',
  '141': 'Berry Bronze',
  '142': 'Chrome Tangerine',
  '143': 'Moss Terracotta',
  '144': 'Orchid Cocoa',
  '145': 'Gold Leaf Crimson',
  '146': 'Ice Blue Wine',
  '147': 'Champagne Oxblood',
  '148': 'Mercury Chrome',
  '149': 'Chartreuse Rust',
  '150': 'Lilac Magenta',
  '151': 'Rosewood Foil',
  '152': 'Arctic Plum',
  '153': 'Stormy Mauve',
  '154': 'Periwinkle Rust',
  '155': 'Aurora Berry',
  '156': 'Silver Vermilion',
  '157': 'Iris Espresso',
  '158': 'Olive Poppy',
  '159': 'Midnight Indigo',
  '160': 'Lagoon Bronze',
  '161': 'Cobalt Caramel',
  '162': 'Gold Berry',
  '163': 'Rose Chrome',
  '164': 'Icy Doll',
  '165': 'Jet Noir',
  '167': 'Silver Graphic',
  '168': 'Smoky Claret',
  '170': 'Sapphire Frost',
  '171': 'Cyan Mauve',
  '172': 'Sky Blue Espresso',
  '173': 'Crystal Wing',
  '174': 'Emerald Foil',
  '175': 'Sunset Plum',
  '176': 'Electric Cobalt',
  '178': 'Solaris Coral',
  '179': 'Deep Teal Gloss',
  '180': 'Gilded Crimson',
  '181': 'Matte Suede',
  '182': 'Violet Foil',
  '183': 'Saffron Terracotta',
  '184': 'Jade Obsidian',
  '185': 'Lilac Igari',
  '186': 'Frosty Tangerine',
  '187': 'Mocha Matte',
  '188': 'Bubblegum Lavender',
  '189': 'Bitten Cherry',
  '190': 'Mint Midnight',
  '191': 'Marigold Rouge',
  '192': 'Denim Coral',
  '193': 'White Wing Espresso',
  '194': 'Aqua Neon',
  '195': 'Gothic Doll',
  '196': 'Matcha Tangerine',
  '197': 'Copper Persimmon',
  '198': 'Cyber Lilac',
  '199': 'Canary Cocoa',
  '200': 'Snowflake Ruby',
  '201': 'Plum Persimmon',
  '202': 'Disco Obsidian',
  '203': 'Molten Gold',
  '204': 'Greige Editorial',
  '205': 'Aqua Pastel',
  '206': 'Sapphire Espresso',
  '207': 'Steel Slate',
  '208': 'Acid Lime Rust',
  '209': 'Periwinkle Frost',
  '210': 'Moss Eggplant',
  '211': 'Teal Copper',
  '212': 'Avant-Garde Noir',
  '213': 'Glacier Chrome',
  '214': 'Bronzed Tangerine',
};

const SUPABASE_CDN_CATALOG: CatalogSeed[] = (() => {
  const list: CatalogSeed[] = [];
  for (let n = 1; n <= MAX_LOOK_NUMBER; n++) {
    if (SKIPPED_LOOK_NUMBERS.has(n)) continue;
    const padded = String(n).padStart(3, '0');
    list.push({
      id: `look-${padded}`,
      name: LOOK_NAMES[padded] ?? `Glam Look ${padded}`,
      image: getMakeupStyleImageUrl(`look-${padded}.jpg`),
      category: getLookCategory(n),
    });
  }
  return list;
})();

export const TOTAL_STYLES_COUNT = SUPABASE_CDN_CATALOG.length;

export function getAllMakeupStyles(): MakeupStyleItem[] {
  return SUPABASE_CDN_CATALOG.map((item, idx) => ({
    id: item.id,
    name: item.name,
    image: item.image,
    category: item.category,
    height: getDeterministicCardHeight(idx),
  }));
}

// Curated, fixed 10-look showcase for free users.
// Heights (+8px item paddingBottom) are mathematically balanced so BOTH columns
// end at the exact same 1430px horizontal line (0px difference) with no white gap:
// Left [0,3,5,7,9] = 318+268+293+293+258 = 1430px
// Right [1,2,4,6,8] = 263+318+268+318+263 = 1430px
const FREE_CURATED_LOOKS: Array<{ num: string; height: number }> = [
  { num: '203', height: 310 }, // 1. Molten Gold
  { num: '132', height: 255 }, // 2. Royal Amethyst
  { num: '009', height: 310 }, // 3. Scarlet Silk
  { num: '184', height: 260 }, // 4. Jade Obsidian
  { num: '206', height: 260 }, // 5. Sapphire Espresso
  { num: '204', height: 285 }, // 6. Greige Editorial
  { num: '201', height: 310 }, // 7. Plum Persimmon
  { num: '198', height: 285 }, // 8. Cyber Lilac
  { num: '141', height: 255 }, // 9. Look 141
  { num: '097', height: 250 }, // 10. Look 097
  { num: '144', height: 260 }, // 11. Look 144 (covered by Unlock Full Access gradient)
  { num: '140', height: 260 }, // 12. Look 140 (covered by Unlock Full Access gradient)
];

export function getFreeCuratedStyles(): MakeupStyleItem[] {
  return FREE_CURATED_LOOKS.map(({ num, height }) => {
    const padded = num.padStart(3, '0');
    const found = SUPABASE_CDN_CATALOG.find((item) => item.id === `look-${padded}`);
    return {
      id: found?.id ?? `look-${padded}`,
      name: found?.name ?? LOOK_NAMES[padded] ?? `Glam Look ${padded}`,
      image: found?.image ?? getMakeupStyleImageUrl(`look-${padded}.jpg`),
      category: found?.category,
      height,
    };
  });
}

// Cache the current session's globally shuffled feed so pagination stays deterministic
// within one scroll session and completely re-randomizes on reload/refresh without looping.
let cachedSeed: number | null = null;
let cachedFeed: MakeupStyleItem[] = [];
let cachedSource: 'supabase' | 'placeholder' = 'supabase';

async function getOrBuildSessionFeed(sessionSeed: number): Promise<{
  items: MakeupStyleItem[];
  source: 'supabase' | 'placeholder';
}> {
  if (cachedSeed === sessionSeed && cachedFeed.length > 0) {
    return { items: cachedFeed, source: cachedSource };
  }

  // 1. Try reading full table from Supabase Postgres if `makeup_styles` exists & is seeded
  try {
    const { data, error } = await glamlySupabase
      .from('makeup_styles')
      .select('id, name, image_path, category, sort_order, aspect_height')
      .order('sort_order', { ascending: true })
      .limit(1000);

    if (!error && data && data.length > 0) {
      const mapped: MakeupStyleItem[] = data.map((row, idx) => ({
        id: String(row.id),
        name: row.name,
        image: getMakeupStyleImageUrl(row.image_path),
        category: row.category ?? undefined,
        height:
          typeof row.aspect_height === 'number' && row.aspect_height > 0
            ? row.aspect_height
            : getDeterministicCardHeight(idx),
      }));

      const shuffled = spreadAdjacentGroups(
        seededShuffle(mapped, sessionSeed),
        (item) => item.category ?? item.name,
        2
      ).map((item, pos) => ({
        ...item,
        height: getDeterministicCardHeight(pos),
      }));

      cachedSeed = sessionSeed;
      cachedFeed = shuffled;
      cachedSource = 'supabase';
      return { items: cachedFeed, source: cachedSource };
    }
  } catch {
    // Fall through to the full 209-item Supabase Storage CDN catalog
  }

  // 2. Use the full 209-item Supabase Storage CDN catalog (no looping, all unique)
  const shuffledCatalog = spreadAdjacentGroups(
    seededShuffle(SUPABASE_CDN_CATALOG, sessionSeed),
    (item) => item.category,
    2
  ).map((item, pos) => ({
    id: item.id,
    name: item.name,
    image: item.image,
    category: item.category,
    height: getDeterministicCardHeight(pos),
  }));

  cachedSeed = sessionSeed;
  cachedFeed = shuffledCatalog;
  cachedSource = 'supabase';
  return { items: cachedFeed, source: cachedSource };
}

/**
 * Fetches a page of makeup styles using cursor-based pagination + global session-seeded shuffling.
 * Never loops or repeats items once all unique looks have been shown.
 */
export async function fetchMakeupStylesPage(
  cursor: number = 0,
  limit: number = PAGE_SIZE,
  sessionSeed: number = createSessionSeed()
): Promise<MakeupStylesPage> {
  const { items: allItems, source } = await getOrBuildSessionFeed(sessionSeed);
  const start = Math.max(0, cursor);
  const end = Math.min(start + limit, allItems.length);
  const slice = allItems.slice(start, end);
  const hasMore = end < allItems.length;

  return {
    items: slice,
    nextCursor: hasMore ? end : null,
    hasMore,
    source,
  };
}
