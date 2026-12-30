import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  getCategoryBrowseUrl,
  getCategoryImage,
  getNairobiTodayDate,
  HOMEPAGE_CATEGORIES,
  KENYAN_LOCATIONS,
} from './kenya';

describe('Kenyan market utilities', () => {
  it('formats KES amounts cleanly without unnecessary decimals', () => {
    expect(formatCurrency(3500)).toBe('KES 3,500');
    expect(formatCurrency('12500.50', 'kes')).toBe('KES 12,500.50');
    expect(formatCurrency(0, 'USD')).toBe('USD 0');
  });

  it('provides the 8 homepage categories with valid image paths and browse links', () => {
    expect(HOMEPAGE_CATEGORIES).toHaveLength(8);
    expect(HOMEPAGE_CATEGORIES.map((cat) => cat.displayName)).toEqual([
      'Plumbing',
      'Electrical',
      'Carpentry',
      'Masonry',
      'Cleaning',
      'Moving',
      'Gardening',
      'General help',
    ]);
    expect(
      HOMEPAGE_CATEGORIES.every((cat) => cat.image.startsWith('/images/trades/') && cat.image.endsWith('.webp')),
    ).toBe(true);
    expect(getCategoryBrowseUrl(HOMEPAGE_CATEGORIES[0])).toBe('/browse?category=Plumbing');
    expect(getCategoryBrowseUrl(HOMEPAGE_CATEGORIES[3])).toBe('/browse?category=Masonry');
    expect(getCategoryBrowseUrl(HOMEPAGE_CATEGORIES[6])).toBe('/browse?category=Gardening');
    expect(getCategoryBrowseUrl(HOMEPAGE_CATEGORIES[7])).toBe('/browse?category=General+help');
  });

  it('maps catalog category names to authentic image paths and nationwide location suggestions', () => {
    expect(getCategoryImage('Plumbing')).toBe('/images/trades/plumbing.webp');
    expect(getCategoryImage('Masonry')).toBe('/images/trades/masonry.webp');
    expect(getCategoryImage('masonry')).toBe('/images/trades/masonry.webp');
    expect(getCategoryImage('Gardening')).toBe('/images/trades/gardening.webp');
    expect(getCategoryImage('General help')).toBe('/images/trades/general-helpers.webp');
    expect(getCategoryImage('Unknown')).toBe('/images/cat-other.jpg');
    expect(KENYAN_LOCATIONS.some((loc) => loc.includes('Juja'))).toBe(true);
    expect(KENYAN_LOCATIONS.some((loc) => loc.includes('Mombasa'))).toBe(true);
  });

  it('formats current date in Africa/Nairobi timezone instead of UTC', () => {
    // 2026-06-15T22:30:00Z is already 2026-06-16 01:30 EAT (UTC+3).
    expect(getNairobiTodayDate(new Date('2026-06-15T22:30:00.000Z'))).toBe('2026-06-16');
  });
});
