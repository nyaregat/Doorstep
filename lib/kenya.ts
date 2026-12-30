export const KENYAN_LOCATIONS = [
  'Juja Town',
  'Kalimoni, Juja',
  'Highpoint, Juja',
  'Gachororo, Juja',
  'Juja South Estate',
  'Gate A, Juja',
  'Gate C, Juja',
  'Witeithie, Juja',
  'Murera, Juja',
  'Theta, Juja',
  'Kenyatta Road, Juja',
  'Ruiru, Kiambu',
  'Kimbo, Ruiru',
  'Thika Town',
  'Nairobi CBD',
  'Westlands, Nairobi',
  'Kilimani, Nairobi',
  'Kasarani, Nairobi',
  'Mombasa — Nyali',
  'Mombasa — Bamburi',
  'Kisumu — Milimani',
  'Nakuru — Section 58',
  'Uasin Gishu — Eldoret',
  'Nyeri Town',
  'Naivasha, Nakuru',
  'Machakos — Athi River',
  'Kajiado — Kitengela',
] as const;

export const QUICK_AREA_FILTERS = [
  { label: 'All Kenya', value: '' },
  { label: 'Juja', value: 'Juja' },
  { label: 'Kalimoni', value: 'Kalimoni' },
  { label: 'Highpoint', value: 'Highpoint' },
  { label: 'Gachororo', value: 'Gachororo' },
  { label: 'Juja South', value: 'Juja South' },
  { label: 'Witeithie', value: 'Witeithie' },
  { label: 'Ruiru', value: 'Ruiru' },
  { label: 'Thika', value: 'Thika' },
  { label: 'Nairobi', value: 'Nairobi' },
  { label: 'Mombasa', value: 'Mombasa' },
  { label: 'Kisumu', value: 'Kisumu' },
  { label: 'Nakuru', value: 'Nakuru' },
  { label: 'Eldoret', value: 'Eldoret' },
] as const;

export type HomepageCategory = {
  slug: string;
  displayName: string;
  filterCategory?: string;
  filterQuery?: string;
  description: string;
  image: string;
  imageAlt?: string;
  imagePosition?: string;
  iconName:
    | 'Droplets'
    | 'Zap'
    | 'Sparkles'
    | 'Hammer'
    | 'Paintbrush'
    | 'Wrench'
    | 'Truck'
    | 'Scissors'
    | 'Car'
    | 'Cpu'
    | 'HardHat'
    | 'Camera'
    | 'Sprout';
};

export const HOMEPAGE_CATEGORIES: readonly HomepageCategory[] = [
  {
    slug: 'plumbing',
    displayName: 'Plumbing',
    filterCategory: 'Plumbing',
    description: 'Pipe leaks, fixtures, drainage, and bathroom installs',
    image: '/images/trades/plumbing.webp',
    imageAlt: 'Plumber checking copper pipework in a workshop',
    iconName: 'Droplets',
  },
  {
    slug: 'electrical',
    displayName: 'Electrical',
    filterCategory: 'Electrical',
    description: 'Wiring, distribution boards, solar backup, and lighting',
    image: '/images/trades/electrical.webp',
    imageAlt: 'Electrician working on a household electrical panel',
    iconName: 'Zap',
  },
  {
    slug: 'carpentry',
    displayName: 'Carpentry',
    filterCategory: 'Carpentry',
    description: 'Custom cabinetry, doors, repairs, and hardwood furniture',
    image: '/images/trades/carpentry.webp',
    imageAlt: 'Carpenter shaping timber in a woodworking workshop',
    iconName: 'Hammer',
  },
  {
    slug: 'masonry',
    displayName: 'Masonry',
    filterCategory: 'Masonry',
    description: 'Blockwork, plastering, tiling, repairs and walls',
    image: '/images/trades/masonry.webp',
    imageAlt: 'Construction workers building on a Nairobi site',
    iconName: 'HardHat',
  },
  {
    slug: 'cleaning',
    displayName: 'Cleaning',
    filterCategory: 'Cleaning',
    description: 'Deep cleaning, offices and upholstery care',
    image: '/images/trades/cleaning.webp',
    imageAlt: 'Cleaner vacuuming a bright home interior',
    iconName: 'Sparkles',
  },
  {
    slug: 'moving',
    displayName: 'Moving',
    filterCategory: 'Moving',
    description: 'Home relocations, packing and local deliveries',
    image: '/images/trades/moving.webp',
    imageAlt: 'People carrying a sofa during a home move',
    imagePosition: 'center center',
    iconName: 'Truck',
  },
  {
    slug: 'gardening',
    displayName: 'Gardening',
    filterCategory: 'Gardening',
    description: 'Hedge trimming, lawn care and compound upkeep',
    image: '/images/trades/gardening.webp',
    imageAlt: 'Gardener trimming plants in a residential garden',
    imagePosition: '72% center',
    iconName: 'Sprout',
  },
  {
    slug: 'general-help',
    displayName: 'General help',
    filterCategory: 'General help',
    description: 'Loading, assembly, mounting and everyday tasks',
    image: '/images/trades/general-helpers.webp',
    imageAlt: 'Household helper repairing a light with a toolbox',
    imagePosition: '58% center',
    iconName: 'Wrench',
  },
] as const;

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  Plumbing: '/images/trades/plumbing.webp',
  Electrical: '/images/trades/electrical.webp',
  Cleaning: '/images/trades/cleaning.webp',
  'Home repairs': '/images/trades/general-helpers.webp',
  'Home Repairs': '/images/trades/general-helpers.webp',
  Painting: '/images/cat-painting.jpg',
  Carpentry: '/images/trades/carpentry.webp',
  Beauty: '/images/cat-beauty.jpg',
  'Beauty & Wellness': '/images/cat-beauty.jpg',
  Photography: '/images/cat-other.jpg',
  'Event planning': '/images/cat-other.jpg',
  Moving: '/images/trades/moving.webp',
  Gardening: '/images/trades/gardening.webp',
  Catering: '/images/cat-other.jpg',
  'IT support': '/images/cat-technology.jpg',
  'Web and design': '/images/cat-technology.jpg',
  Technology: '/images/cat-technology.jpg',
  Tutoring: '/images/cat-other.jpg',
  Automotive: '/images/cat-automotive.jpg',
  Construction: '/images/trades/masonry.webp',
  Masonry: '/images/trades/masonry.webp',
  'General help': '/images/trades/general-helpers.webp',
};

const CATEGORY_IMAGE_ALT: Record<string, string> = {
  Plumbing: 'Plumber checking copper pipework in a workshop',
  Electrical: 'Electrician working on a household electrical panel',
  Cleaning: 'Cleaner vacuuming a bright home interior',
  'Home repairs': 'Household helper repairing a light with a toolbox',
  'Home Repairs': 'Household helper repairing a light with a toolbox',
  Carpentry: 'Carpenter shaping timber in a woodworking workshop',
  Moving: 'People carrying a sofa during a home move',
  Gardening: 'Gardener trimming plants in a residential garden',
  Construction: 'Construction workers building on a Nairobi site',
  Masonry: 'Construction workers building on a Nairobi site',
  'General help': 'Household helper repairing a light with a toolbox',
};

const CATEGORY_IMAGE_POSITION: Record<string, string> = {
  Gardening: '72% center',
  'Home repairs': '58% center',
  'Home Repairs': '58% center',
  'General help': '58% center',
};

export function getCategoryImage(categoryName: string): string {
  const trimmed = (categoryName || '').trim();
  if (CATEGORY_IMAGE_MAP[trimmed]) return CATEGORY_IMAGE_MAP[trimmed];
  const lower = trimmed.toLocaleLowerCase();
  const match = Object.entries(CATEGORY_IMAGE_MAP).find(([key]) => key.toLocaleLowerCase() === lower);
  return match ? match[1] : '/images/cat-other.jpg';
}

export function getCategoryImageAlt(categoryName: string): string {
  return CATEGORY_IMAGE_ALT[categoryName] || 'Service provider at work';
}

export function getCategoryImagePosition(categoryName: string): string {
  return CATEGORY_IMAGE_POSITION[categoryName] || 'center center';
}

export function getCategoryBrowseUrl(item: HomepageCategory): string {
  const params = new URLSearchParams();
  if (item.filterCategory) params.set('category', item.filterCategory);
  else if (item.filterQuery) params.set('q', item.filterQuery);
  const query = params.toString();
  return query ? `/browse?${query}` : '/browse';
}

export function formatCurrency(amount: number | string, currency = 'KES'): string {
  const numeric = Number(amount);
  const code = (currency || 'KES').trim().toUpperCase();
  if (!Number.isFinite(numeric)) return `${code} 0`;
  const formattedNumber = numeric.toLocaleString('en-KE', {
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${code} ${formattedNumber}`;
}

export function formatKenyanDateTime(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Nairobi',
  }).format(date);
}

/** Returns YYYY-MM-DD in East Africa Time (Africa/Nairobi). */
export function getNairobiTodayDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
