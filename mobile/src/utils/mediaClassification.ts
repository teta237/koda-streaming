import { MediaItem } from '../types';

export function isDramaShort(m: MediaItem): boolean {
  const id = String(m.id || '').toLowerCase();
  const t = String(m.title || '').toLowerCase();
  const g = (m.genres || []).map((x) => String(x).toLowerCase());
  return (
    id.startsWith('dramawave-') ||
    id.startsWith('flextv-') ||
    id.startsWith('dramapops-') ||
    id.startsWith('reelshort-') ||
    id.startsWith('shortmax-') ||
    id.startsWith('drama-short-') ||
    m.type === ('short-drama' as any) ||
    m.category === 'drama-short' ||
    m.category === 'drama' ||
    g.some((x) =>
      [
        'short drama',
        'drama short',
        'shorts',
        'short',
        'dramabox',
        'dramawave',
        'netshort',
        'mini-série',
        'vertical',
        'flextv',
        'reelshort',
      ].includes(x)
    ) ||
    Boolean((m as any).isShortDrama) ||
    t.includes('wedding takeover') ||
    t.includes('operation love')
  );
}

export function isSwimmingItem(m: MediaItem): boolean {
  const g = (m.genres || []).map((x) => String(x).toLowerCase());
  return g.some((x) =>
    ['crawl', 'brasse', 'papillon', 'natation', 'swim', 'technique', 'respiration'].includes(x)
  );
}

/**
 * Strictly identifies Anime / Manga contents originating from Anime-Sama
 * (direct `as-*` imports and migrated `fm-*` Anime-Sama entries).
 */
export function isAnimeSamaItem(m: MediaItem): boolean {
  if (isDramaShort(m) || isSwimmingItem(m)) return false;
  const id = String(m.id || '').toLowerCase();
  if (id.startsWith('as-') || id.startsWith('fm-')) return true;
  const source = String((m as any).source || '').toLowerCase();
  if (source.includes('anime-sama') || source.includes('animesama')) return true;
  if ((m as any).animeSamaSlug || (m as any).animeSamaUrl || (m as any).migratedToAnimeSama) {
    return true;
  }
  const directUrl = String(m.directVideoUrl || '').toLowerCase();
  if (directUrl.includes('anime-sama') || directUrl.includes('ansembed.net')) return true;
  if (Array.isArray(m.servers)) {
    const hasAsServer = m.servers.some((s) => {
      const u = String((s as any)?.url || (s as any)?.embedUrl || (s as any)?.streamUrl || '').toLowerCase();
      return u.includes('anime-sama') || u.includes('ansembed.net');
    });
    if (hasAsServer) return true;
  }
  return false;
}

/**
 * Broader anime/animation check for excluding cartoons/anime from live-action Horror/Sci-Fi rows.
 */
export function isAnyAnimeOrAnimation(m: MediaItem): boolean {
  if (isAnimeSamaItem(m)) return true;
  const g = (m.genres || []).map((x) => String(x).toLowerCase());
  return g.some((x) => ['animation', 'animé', 'anime', 'manga', 'japanim', 'dessin animé'].includes(x));
}

/**
 * Classic TV Series (excludes Anime-Sama and Drama Shorts).
 */
export function isClassicSeries(m: MediaItem): boolean {
  if (isDramaShort(m) || isAnimeSamaItem(m) || isSwimmingItem(m)) return false;
  const t = String(m.title || '').toLowerCase();
  const orig = String(m.originalTitle || '').toLowerCase();
  if (/\b(film|movie|le\s*film)\b/i.test(t) || /\b(film|movie)\b/i.test(orig)) {
    return false;
  }
  if (
    Array.isArray(m.seasons) &&
    m.seasons.length > 0 &&
    m.seasons.some((s) => Array.isArray(s.episodes) && s.episodes.length > 0)
  ) {
    return true;
  }
  if (/\b(saison\s*\d+|season\s*\d+|s\d+\b)/i.test(t)) {
    return true;
  }
  return m.type === 'series';
}

/**
 * Classic Movies (excludes Anime-Sama, Drama Shorts, and TV Series).
 */
export function isClassicMovie(m: MediaItem): boolean {
  if (isDramaShort(m) || isAnimeSamaItem(m) || isSwimmingItem(m)) return false;
  if (isClassicSeries(m)) return false;
  return m.type === 'movie' || !m.type;
}

/**
 * Normalizes any category label or slug from HomeScreen "Voir plus" buttons
 * into a canonical ExploreScreen category key.
 */
export function normalizeCategoryKey(raw: string): string {
  const s = String(raw || 'all')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (!s || s === 'all' || s === 'tout' || s === 'tous') return 'all';
  if (s.includes('trending movie') || s === 'films' || s === 'movie' || s === 'movies') return 'movies';
  if (s.includes('trending serie') || s === 'series' || s === 'serie') return 'series';
  if (s.includes('drama') && s.includes('short')) return 'drama-short';
  if (s === 'drama-short' || s === 'shorts') return 'drama-short';
  if (s.includes('anime') || s.includes('manga') || s === 'animation') return 'animation';
  if (s.includes('4k') || s.includes('ultra hd') || s === 'uhd') return '4k';
  if (s.includes('box-office') || s.includes('boxoffice') || s.includes('box office')) return 'boxoffice';
  if (s.includes('horreur') || s.includes('epouvante') || s.includes('horror')) return 'horreur';
  if (s.includes('science') || s.includes('sci-fi') || s === 'sf') return 'sci-fi';
  if (s.includes('action') || s.includes('aventure')) return 'action';
  if (s.includes('thriller') || s.includes('policier') || s.includes('enquete') || s.includes('crime')) return 'thriller';
  if (s.includes('romance') || s.includes('drame')) return 'romance';
  if (s.includes('fantastique') || s.includes('fantasy')) return 'fantastique';
  if (s.includes('comedie') || s.includes('comedy')) return 'comedie';
  if (s.includes('documentaire') || s.includes('doc')) return 'documentaire';
  if (s.includes('famille') || s.includes('jeunesse')) return 'famille';
  if (s.includes('natation') || s.includes('swim')) return 'natation';
  return s;
}
