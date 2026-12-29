const ORIGIN_BASE = 'http://92.4.142.34.sslip.io:3000';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': '*',
};

function withCors(headers = {}) {
  return { ...CORS_HEADERS, ...headers };
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: withCors({
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    }),
  });
}

function buildOriginHeaders(request) {
  const headers = new Headers(request.headers);
  const clientIp = request.headers.get('CF-Connecting-IP') || '';
  if (clientIp) {
    headers.set('X-Real-Client-IP', clientIp);
    headers.set('X-Forwarded-For', clientIp);
  }
  const cf = request.cf || {};
  if (cf.country) headers.set('X-Real-Country', String(cf.country));
  if (cf.city) headers.set('X-Real-City', String(cf.city));
  if (cf.region) headers.set('X-Real-Region', String(cf.region));
  return headers;
}

const CDN_PLATFORMS = new Set([
  'dramawave', 'reelshort', 'shortmax', 'goodshort', 'moboreels',
  'dramabite', 'kalostv', 'shotshort', 'microdrama', 'tvseries',
  'idrama', 'flickreels',
]);

async function resolveDramafrenAtEdge(embedUrl) {
  try {
    const parsed = new URL(embedUrl);
    const subMatch = parsed.hostname.match(/(?:cdn-)?([a-z0-9-]+)\.dramafren\.org/i);
    if (!subMatch) return null;
    const platform = subMatch[1].toLowerCase();
    const dramaId = parsed.searchParams.get('id');
    const epNo = parsed.searchParams.get('ep') || parsed.searchParams.get('no') || '1';
    const lang = parsed.searchParams.get('lang') || 'fr-FR';

    if (CDN_PLATFORMS.has(platform) && dramaId) {
      for (const serverId of [1, 2, 3]) {
        try {
          const apiUrl = `https://cdn-${platform}.dramafren.org/index.php?action=watch_source&id=${encodeURIComponent(dramaId)}&ep=${encodeURIComponent(epNo)}&server=${serverId}&lang=${encodeURIComponent(lang)}`;
          const resp = await fetch(apiUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
              'Origin': `https://${platform}.dramafren.org`,
              'Referer': `https://${platform}.dramafren.org/`,
              'Accept': 'application/json, text/plain, */*',
            },
          });
          if (resp.ok) {
            const json = await resp.json();
            if (json?.status === 'success' && json?.data?.url) {
              const streamUrl = String(json.data.url);
              const type = streamUrl.includes('.m3u8') || json.data.type === 'hls' ? 'hls' : 'mp4';
              return {
                success: true,
                streamUrl,
                proxyUrl: `/api/proxy-stream?url=${encodeURIComponent(streamUrl)}`,
                type,
                host: platform,
                isEmbedOnly: false,
                edgeResolved: true,
              };
            }
          }
        } catch {}
      }
    }
    return null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: withCors() });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const cache = caches.default;

    if (path === '/api/ping') {
      return jsonResponse(
        { success: true, ok: true, edge: true, timestamp: Date.now() },
        200,
        { 'Cache-Control': 'public, max-age=30, s-maxage=60' }
      );
    }

    if (path === '/api/mobile/events') {
      const sseBody = 'retry: 60000\nevent: connected\ndata: {"edge":true}\n\n';
      return new Response(sseBody, {
        status: 200,
        headers: withCors({
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
        }),
      });
    }

    if (request.method === 'GET' && path.startsWith('/api/adult/thumb/')) {
      const cacheKey = new Request(url.toString(), { method: 'GET' });
      const cached = await cache.match(cacheKey);
      if (cached) {
        const resp = new Response(cached.body, cached);
        Object.entries(CORS_HEADERS).forEach(([k, v]) => resp.headers.set(k, v));
        resp.headers.set('X-Koda-Edge-Cache', 'HIT');
        return resp;
      }

      const originResp = await fetch(`${ORIGIN_BASE}${path}${url.search}`, {
        headers: { 'User-Agent': request.headers.get('User-Agent') || 'Koda-Edge-Worker/1.0' },
      });
      if (originResp.ok) {
        const body = await originResp.arrayBuffer();
        const headers = new Headers(originResp.headers);
        Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
        headers.set('Cache-Control', 'public, max-age=86400, s-maxage=604800');
        headers.set('X-Koda-Edge-Cache', 'MISS');
        const toCache = new Response(body, { status: 200, headers });
        ctx.waitUntil(cache.put(cacheKey, toCache.clone()));
        return toCache;
      }
      return new Response(originResp.body, {
        status: originResp.status,
        headers: withCors(),
      });
    }

    const isCacheableCatalog =
      request.method === 'GET' &&
      (path === '/api/mobile/home' ||
        path === '/api/mobile/catalog' ||
        path === '/api/mobile/sync' ||
        path === '/api/catalog' ||
        path.startsWith('/api/catalog/') ||
        path.startsWith('/api/media/') ||
        path === '/api/app-config' ||
        path === '/api/ads' ||
        path === '/api/ad-config');

    if (isCacheableCatalog) {
      const ttlMaxAge = path === '/api/app-config' || path === '/api/ads' ? 60 : 120;
      const ttlSMaxAge = path === '/api/app-config' || path === '/api/ads' ? 120 : 300;
      const cacheKey = new Request(url.toString(), { method: 'GET' });
      const cached = await cache.match(cacheKey);
      if (cached) {
        const resp = new Response(cached.body, cached);
        Object.entries(CORS_HEADERS).forEach(([k, v]) => resp.headers.set(k, v));
        resp.headers.set('X-Koda-Edge-Cache', 'HIT');
        return resp;
      }

      const originUrl = `${ORIGIN_BASE}${path}${url.search}`;
      const originResp = await fetch(originUrl, {
        headers: {
          'Accept-Encoding': 'gzip',
          'User-Agent': request.headers.get('User-Agent') || 'Koda-Edge-Worker/1.0',
        },
      });

      if (originResp.ok) {
        const body = await originResp.arrayBuffer();
        const headers = new Headers(originResp.headers);
        Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
        headers.set('Cache-Control', `public, max-age=${ttlMaxAge}, s-maxage=${ttlSMaxAge}, stale-while-revalidate=600`);
        headers.set('X-Koda-Edge-Cache', 'MISS');

        const toCache = new Response(body, { status: 200, headers });
        ctx.waitUntil(cache.put(cacheKey, toCache.clone()));
        return toCache;
      }
      return new Response(originResp.body, {
        status: originResp.status,
        headers: withCors({ 'Content-Type': 'application/json' }),
      });
    }

    if (request.method === 'GET' && (path === '/api/stream-url' || path === '/api/resolve-stream')) {
      const embedUrl = url.searchParams.get('url') || url.searchParams.get('embedUrl') || '';
      if (!embedUrl) {
        return jsonResponse({ success: false, error: 'Paramètre url manquant' }, 400);
      }

      const cacheKey = new Request(url.toString(), { method: 'GET' });
      const cached = await cache.match(cacheKey);
      if (cached) {
        const resp = new Response(cached.body, cached);
        Object.entries(CORS_HEADERS).forEach(([k, v]) => resp.headers.set(k, v));
        resp.headers.set('X-Koda-Edge-Cache', 'HIT');
        return resp;
      }

      let resolved = await resolveDramafrenAtEdge(embedUrl);

      if (!resolved) {
        const originResp = await fetch(`${ORIGIN_BASE}${path}${url.search}`, {
          headers: { 'User-Agent': request.headers.get('User-Agent') || 'Koda-Edge-Worker/1.0' },
        });
        if (originResp.ok) {
          resolved = await originResp.json().catch(() => null);
        }
      }

      if (resolved && resolved.success && resolved.streamUrl && !resolved.streamUrl.includes('/sample.mp4')) {
        const resp = jsonResponse(resolved, 200, {
          'Cache-Control': 'public, max-age=1800, s-maxage=1800',
          'X-Koda-Edge-Cache': 'MISS',
        });
        ctx.waitUntil(cache.put(cacheKey, resp.clone()));
        return resp;
      }

      return jsonResponse(
        resolved || { success: false, error: 'Impossible de résoudre le flux' },
        200,
        { 'Cache-Control': 'no-store' }
      );
    }

    const originUrl = `${ORIGIN_BASE}${path}${url.search}`;
    const init = {
      method: request.method,
      headers: buildOriginHeaders(request),
      redirect: 'follow',
    };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }
    const originResp = await fetch(originUrl, init);
    const resp = new Response(originResp.body, originResp);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => resp.headers.set(k, v));
    return resp;
  },
};
