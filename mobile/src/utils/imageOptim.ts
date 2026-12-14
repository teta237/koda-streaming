/**
 * Lightweight image URL optimizer:
 * - Downscales oversized TMDB posters/thumbs to match rendered mobile card dimensions
 *   so cards decode quickly and consume far less cellular data & RAM.
 */
export function optimizeImageUrl(
  url?: string,
  preset: 'thumb' | 'poster' | 'hero' | 'avatar' = 'poster'
): string {
  const raw = String(url || '').trim();
  if (!raw) return '';

  // IMDb actor/poster CDN: downscale large full-res portraits cleanly (e.g. UX160)
  if (raw.includes('media-amazon.com/images/') && preset === 'avatar') {
    if (/_V1_[^.]*\./i.test(raw)) {
      return raw.replace(/_V1_[^.]*\./i, '_V1_QL75_UX160_.');
    }
    return raw.replace(/\.(jpg|jpeg|png|webp)$/i, '._V1_QL75_UX160_.$1');
  }

  if (!raw.includes('image.tmdb.org/t/p/')) {
    return raw;
  }

  if (preset === 'thumb' || preset === 'avatar') {
    return raw.replace(/\/t\/p\/(original|w1280|w780|w500|w400|w342|w300)\//i, '/t/p/w185/');
  }
  if (preset === 'poster') {
    return raw.replace(/\/t\/p\/(original|w1280|w780|w500|w400)\//i, '/t/p/w342/');
  }
  // hero backdrop
  return raw.replace(/\/t\/p\/(original|w1280)\//i, '/t/p/w780/');
}
