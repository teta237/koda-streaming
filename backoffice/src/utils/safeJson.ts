/**
 * Ultra-safe JSON serialization utility preventing circular structure crashes,
 * DOM element leaks (HTMLVideoElement, FiberNode, etc.), and malformed objects.
 */

export function cleanMediaItemForSerialization(item: any): any {
  if (!item || typeof item !== 'object') return null;
  return {
    id: String(item.id || ''),
    title: String(item.title || ''),
    originalTitle: String(item.originalTitle || item.title || ''),
    type: item.type === 'series' ? 'series' : 'movie',
    category: item.category || (item.type === 'series' ? 'series' : 'movie'),
    year: Number(item.year) || new Date().getFullYear(),
    quality: String(item.quality || '1080p FHD'),
    rating: typeof item.rating === 'number' ? item.rating : 8.8,
    matchRate: typeof item.matchRate === 'number' ? item.matchRate : 98,
    duration: String(item.duration || '1h 45min'),
    ageLimit: String(item.ageLimit || 'Tous publics'),
    synopsis: String(item.synopsis || ''),
    genres: Array.isArray(item.genres) ? item.genres.map(String) : ['Action'],
    languages: Array.isArray(item.languages) ? item.languages.map(String) : ['VF', 'VOSTFR'],
    poster: String(item.poster || ''),
    backdrop: String(item.backdrop || item.poster || ''),
    trailerUrl: item.trailerUrl ? String(item.trailerUrl) : undefined,
    trailerYoutubeKey: item.trailerYoutubeKey ? String(item.trailerYoutubeKey) : undefined,
    directVideoUrl: item.directVideoUrl ? String(item.directVideoUrl) : undefined,
    servers: Array.isArray(item.servers)
      ? item.servers.map((s: any, idx: number) => ({
          id: String(s?.id || `srv-${idx}`),
          name: String(s?.name || `Serveur ${idx + 1}`),
          host: String(s?.host || 'vidzy'),
          quality: String(s?.quality || '1080p FHD'),
          language: String(s?.language || 'VF'),
          embedUrl: String(s?.embedUrl || ''),
          directUrl: s?.directUrl ? String(s.directUrl) : undefined,
          status: s?.status || 'online',
          pingMs: typeof s?.pingMs === 'number' ? s.pingMs : 20
        }))
      : [],
    seasons: Array.isArray(item.seasons)
      ? item.seasons.map((s: any, sIdx: number) => ({
          seasonNumber: Number(s?.seasonNumber) || (sIdx + 1),
          title: String(s?.title || `Saison ${sIdx + 1}`),
          episodesCount: Number(s?.episodesCount) || (Array.isArray(s?.episodes) ? s.episodes.length : 0),
          episodes: Array.isArray(s?.episodes)
            ? s.episodes.map((ep: any, epIdx: number) => ({
                id: String(ep?.id || `ep-s${sIdx + 1}-e${epIdx + 1}`),
                episodeNumber: Number(ep?.episodeNumber) || (epIdx + 1),
                title: String(ep?.title || `Épisode ${epIdx + 1}`),
                duration: String(ep?.duration || '45min'),
                thumbnail: String(ep?.thumbnail || ''),
                synopsis: String(ep?.synopsis || ''),
                servers: Array.isArray(ep?.servers)
                  ? ep.servers.map((es: any, esIdx: number) => ({
                      id: String(es?.id || `srv-ep-${esIdx}`),
                      name: String(es?.name || `Serveur ${esIdx + 1}`),
                      host: String(es?.host || 'vidzy'),
                      quality: String(es?.quality || '1080p FHD'),
                      language: String(es?.language || 'VF'),
                      embedUrl: String(es?.embedUrl || ''),
                      directUrl: es?.directUrl ? String(es.directUrl) : undefined,
                      status: es?.status || 'online',
                      pingMs: typeof es?.pingMs === 'number' ? es.pingMs : 20
                    }))
                  : []
              }))
            : []
        }))
      : undefined,
    cast: Array.isArray(item.cast) ? item.cast.map(String) : [],
    director: String(item.director || 'Production Studio'),
    sourceSite: String(item.sourceSite || 'french-stream.net'),
    isPublished: item.isPublished !== undefined ? Boolean(item.isPublished) : true,
    publishedAt: item.publishedAt ? String(item.publishedAt) : undefined,
    featured: item.featured !== undefined ? Boolean(item.featured) : false,
    top10Rank: typeof item.top10Rank === 'number' ? item.top10Rank : undefined
  };
}

/**
 * Recursively deep-cleans an object by stripping any DOM nodes,
 * React internal Fiber nodes, Window objects, functions, and circular references.
 */
export function deepCleanObject(obj: any, seen = new WeakSet()): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') {
    if (typeof obj === 'function' || typeof obj === 'symbol') return undefined;
    return obj;
  }

  // Detect DOM elements, FiberNodes, Window, Events, or cyclic React nodes
  if (
    typeof (obj as any).nodeType === 'number' ||
    typeof (obj as any).tagName === 'string' ||
    typeof (obj as any).addEventListener === 'function' ||
    (typeof Element !== 'undefined' && obj instanceof Element) ||
    (typeof Node !== 'undefined' && obj instanceof Node) ||
    (typeof Event !== 'undefined' && obj instanceof Event) ||
    (typeof Window !== 'undefined' && (obj instanceof Window || obj === window)) ||
    (obj as any).constructor?.name?.startsWith('HTML') ||
    (obj as any).constructor?.name === 'FiberNode' ||
    (obj as any).constructor?.name === 'SyntheticBaseEvent' ||
    (obj as any).nativeEvent !== undefined ||
    (obj as any).window === obj
  ) {
    return undefined;
  }

  // Circular reference detection
  if (seen.has(obj)) {
    return undefined;
  }
  seen.add(obj);

  if (Array.isArray(obj)) {
    return obj
      .map(item => deepCleanObject(item, seen))
      .filter(item => item !== undefined);
  }

  const clean: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    if (
      key.startsWith('__react') ||
      key.startsWith('_react') ||
      key === 'ref' ||
      key === 'current' ||
      key === 'target' ||
      key === 'currentTarget' ||
      key === 'stateNode' ||
      key === '_owner' ||
      key === '_store'
    ) {
      continue;
    }
    try {
      const val = obj[key];
      const cleanedVal = deepCleanObject(val, seen);
      if (cleanedVal !== undefined) {
        clean[key] = cleanedVal;
      }
    } catch {
      // Ignore inaccessible getters
    }
  }
  return clean;
}

export function safeJsonStringify(obj: any, indent?: number): string {
  const seen = new WeakSet();
  try {
    return JSON.stringify(
      obj,
      (key, value) => {
        if (
          key.startsWith('__react') ||
          key.startsWith('_react') ||
          key === 'ref' ||
          key === 'current' ||
          key === 'target' ||
          key === 'currentTarget' ||
          key === 'stateNode' ||
          key === 'nativeEvent' ||
          key === '_owner' ||
          key === '_store'
        ) {
          return undefined;
        }
        if (value !== null && typeof value === 'object') {
          if (
            typeof (value as any).nodeType === 'number' ||
            typeof (value as any).tagName === 'string' ||
            typeof (value as any).addEventListener === 'function' ||
            (typeof Element !== 'undefined' && value instanceof Element) ||
            (typeof Node !== 'undefined' && value instanceof Node) ||
            (typeof Event !== 'undefined' && value instanceof Event) ||
            (typeof Window !== 'undefined' && (value instanceof Window || value === window)) ||
            (value as any).constructor?.name?.startsWith('HTML') ||
            (value as any).constructor?.name === 'FiberNode' ||
            (value as any).constructor?.name === 'SyntheticBaseEvent' ||
            (value as any).window === value
          ) {
            return undefined;
          }
          if (seen.has(value)) {
            return undefined;
          }
          seen.add(value);
        }
        return value;
      },
      indent
    );
  } catch (err) {
    console.warn('[safeJsonStringify] Primary circular clean fallback triggered:', err);
    try {
      if (Array.isArray(obj)) {
        const fallbackCleaned = obj.map(cleanMediaItemForSerialization).filter(Boolean);
        return JSON.stringify(fallbackCleaned, null, indent);
      }
      if (obj && typeof obj === 'object') {
        const fallbackCleaned = cleanMediaItemForSerialization(obj);
        return JSON.stringify(fallbackCleaned, null, indent);
      }
      return '[]';
    } catch {
      return '[]';
    }
  }
}
