import { Capacitor, CapacitorHttp } from '@capacitor/core';

export interface ExtractedStreamResult {
  streamUrl: string;
  fallbackUrl?: string;
  lowestMp4Url?: string;
  type: 'hls' | 'mp4';
  host: string;
  headers?: Record<string, string>;
  requiresHeaders?: boolean;
  resolvedLocally: boolean;
}

const pendingExtractions = new Map<string, Promise<ExtractedStreamResult | null>>();

const DEFAULT_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

const DRAMAFRE_CDN_PLATFORMS = new Set([
  'dramawave',
  'reelshort',
  'shortmax',
  'goodshort',
  'moboreels',
  'dramabite',
  'kalostv',
  'shotshort',
  'microdrama',
  'tvseries',
  'idrama',
  'flickreels',
]);

const localStreamCache = new Map<string, { result: ExtractedStreamResult; expiresAt: number }>();
const animeSamaJetonCache = new Map<string, { jeton: string; cookies?: string; expiresAt: number }>();

async function nativeGetResponse(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs: number = 6000
): Promise<{ text: string; cookie: string }> {
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({
      url,
      headers: {
        'User-Agent': DEFAULT_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8',
        ...headers,
      },
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
      responseType: 'text',
    });
    if (res.status >= 200 && res.status < 400) {
      const text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
      const rawSetCookie = String(res.headers?.['set-cookie'] || res.headers?.['Set-Cookie'] || '');
      const cookie = rawSetCookie
        .split(/,(?=[^;]+=[^;]+)/)
        .map((c) => c.split(';')[0].trim())
        .filter(Boolean)
        .join('; ');
      return { text, cookie };
    }
    throw new Error(`HTTP ${res.status}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { headers, signal: controller.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return { text: await resp.text(), cookie: '' };
  } finally {
    clearTimeout(timer);
  }
}

async function nativeGetText(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs: number = 6000
): Promise<string> {
  const { text } = await nativeGetResponse(url, headers, timeoutMs);
  return text;
}

function decodeVidzy(s: string, hostname: string = 'vidzy.cc'): string {
  let H = 0;
  for (let j = 0; j < hostname.length; j++) {
    H = (H + hostname.charCodeAt(j)) & 255;
  }
  const binary = atob(s);
  const reversed = binary.split('').reverse().join('');
  let out = '';
  for (let i = 0; i < reversed.length; i++) {
    const kk = (0x3d + i * 89 + H) & 255;
    out += String.fromCharCode(reversed.charCodeAt(i) ^ kk);
  }
  return out;
}

function unpackPackedJs(code: string): string {
  try {
    const m = code.match(/eval\(function\(p,a,c,k,e,[dr]\)\{[\s\S]*?\}\('([\s\S]*?)',\s*(\d+),\s*(\d+),\s*'([\s\S]*?)'\.split\(['"]\|['"]\)/);
    if (m) {
      const p = m[1];
      const a = parseInt(m[2], 10);
      let c = parseInt(m[3], 10);
      const ks = m[4].split('|');
      const enc = (n: number): string =>
        (n < a ? '' : enc(Math.floor(n / a))) +
        ((n = n % a) > 35 ? String.fromCharCode(n + 29) : n.toString(36));
      const dict: Record<string, string> = {};
      while (c--) dict[enc(c)] = ks[c] || enc(c);
      return p.replace(/\b\w+\b/g, (w) => dict[w] || w);
    }
    const trimmed = code.trim();
    if (trimmed.startsWith('eval(')) {
      const fn = new Function('return ' + trimmed.replace(/^eval\(/, '(').replace(/;\s*$/, ''));
      const depacked = fn();
      if (typeof depacked === 'string') return depacked;
    }
  } catch {
    // ignore unpack errors
  }
  return code;
}

function extractM3u8OrMp4FromScripts(html: string): { url: string; type: 'hls' | 'mp4' } | null {
  const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  let sMatch: RegExpExecArray | null;
  while ((sMatch = scriptRegex.exec(html)) !== null) {
    const body = sMatch[1].trim();
    const evalIdx = body.indexOf('eval(function(p,a,c,k,e');
    const candidateBody = evalIdx >= 0 ? body.slice(evalIdx) : (body.startsWith('eval(') ? body : '');
    if (!candidateBody) continue;
    const unpacked = unpackPackedJs(candidateBody);
    const m3u8Match =
      unpacked.match(/sources:\s*\[\{\s*(?:src|file):\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i) ||
      unpacked.match(/["'](https?:\/\/[^\s"'<>]+\/hls2\/[^\s"'<>]+master\.m3u8[^\s"'<>]*)["']/i) ||
      unpacked.match(/["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i);
    if (m3u8Match) {
      return { url: m3u8Match[1], type: 'hls' };
    }
    const mp4Match = unpacked.match(/["'](https?:\/\/[^"']+\.mp4[^"']*)["']/i);
    if (mp4Match) {
      return { url: mp4Match[1], type: 'mp4' };
    }
  }
  return null;
}

function extractBalancedJsonArray(str: string, startIdx: number): string | null {
  if (startIdx < 0 || str[startIdx] !== '[') return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < str.length; i++) {
    const ch = str[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) return str.slice(startIdx, i + 1);
      }
    }
  }
  return null;
}

export function prefetchAdultStream(embedUrl: string): void {
  if (!Capacitor.isNativePlatform()) return;
  if (
    !embedUrl ||
    (!/xvideos\.com\/(?:embedframe|video)/i.test(embedUrl) &&
      !/pornhub\.com\/(?:embed\/|view_video\.php)/i.test(embedUrl))
  ) {
    return;
  }
  extractStreamLocally(embedUrl).catch(() => {});
}

export function unwrapFsprotectUrl(rawUrl: string): string {
  const clean = String(rawUrl || '').trim();
  if (!clean || !clean.includes('fsprotect.link')) return clean;
  try {
    const parsed = new URL(clean);
    const t = parsed.searchParams.get('t') || '';
    if (!t) return clean;
    const d1 = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
    const urlPart = d1.split('|')[0] || '';
    if (!urlPart.startsWith('url:')) return clean;
    const decoded = atob(urlPart.slice(4).replace(/-/g, '+').replace(/_/g, '/')).trim();
    if (decoded.startsWith('http')) {
      return decoded.replace(/(https?:\/\/)|(\/)+/g, (m, p1) => p1 || '/');
    }
  } catch {}
  return clean;
}

export async function extractStreamLocally(
  rawEmbedUrl: string,
  bypassCache: boolean = false
): Promise<ExtractedStreamResult | null> {
  const embedUrl = unwrapFsprotectUrl(rawEmbedUrl);
  if (!embedUrl || !embedUrl.startsWith('http')) return null;

  // On web browsers (non-Capacitor), cross-origin HTML scraping is blocked by CORS;
  // let the backend /api/stream-url handle extraction cleanly without console CORS errors.
  if (!Capacitor.isNativePlatform()) return null;

  const now = Date.now();
  if (bypassCache) {
    localStreamCache.delete(embedUrl);
  } else {
    const cached = localStreamCache.get(embedUrl);
    if (cached && cached.expiresAt > now) {
      return cached.result;
    }
  }

  const existingInFlight = pendingExtractions.get(embedUrl);
  if (existingInFlight) {
    return existingInFlight;
  }

  const job = extractStreamLocallyUncached(embedUrl).finally(() => {
    pendingExtractions.delete(embedUrl);
  });
  pendingExtractions.set(embedUrl, job);
  return job;
}

async function extractStreamLocallyUncached(embedUrl: string): Promise<ExtractedStreamResult | null> {
  const now = Date.now();

  // 0. Anime-Sama on-demand link token (#lien=<id>) -> resolve real embed on the phone (zero VPS 429 rate-limit!)
  if (/anime-sama\.[a-z]+\/catalogue\/.*#lien=/i.test(embedUrl)) {
    try {
      const [rawPageUrl, hashPart] = embedUrl.split('#lien=');
      const pageUrl = (rawPageUrl || '').replace(/anime-sama\.(?:to|fr|me|org|eu|si)/gi, 'anime-sama.tv');
      const lid = (hashPart || '').trim();
      if (pageUrl && lid) {
        for (let attempt = 0; attempt < 2; attempt++) {
          let jetonEntry = animeSamaJetonCache.get(pageUrl);
          if (!jetonEntry || jetonEntry.expiresAt <= now) {
            const { text: pageHtml, cookie } = await nativeGetResponse(
              pageUrl,
              { Referer: 'https://anime-sama.tv/' },
              8000
            );
            const jm = pageHtml.match(/epsJeton\s*=\s*["']([^"']+)["']/);
            if (jm && jm[1]) {
              jetonEntry = { jeton: jm[1], cookies: cookie, expiresAt: now + 1200000 };
              animeSamaJetonCache.set(pageUrl, jetonEntry);
            }
          }
          if (!jetonEntry?.jeton) break;
          const apiUrl = `https://anime-sama.tv/api/lien.php?j=${encodeURIComponent(jetonEntry.jeton)}&l=${encodeURIComponent(lid)}`;
          try {
            const rawJson = await nativeGetText(
              apiUrl,
              {
                Referer: pageUrl,
                ...(jetonEntry.cookies ? { Cookie: jetonEntry.cookies } : {}),
              },
              7000
            );
            const parsed = JSON.parse(rawJson);
            if (parsed && typeof parsed.u === 'string' && parsed.u.startsWith('http')) {
              const inner = await extractStreamLocally(parsed.u);
              if (inner) {
                localStreamCache.set(embedUrl, { result: inner, expiresAt: now + 3600000 * 2 });
                return inner;
              }
            }
            animeSamaJetonCache.delete(pageUrl);
            break;
          } catch {
            animeSamaJetonCache.delete(pageUrl);
          }
        }
      }
    } catch {
      // fall through
    }
  }

  // 0b. XVideos iFrame (/embedframe/) client-side extraction via phone IP (zero VPS latency, direct CDN77 HLS/MP4)
  if (/xvideos\.com\/(?:embedframe|video)/i.test(embedUrl)) {
    try {
      const eidMatch = embedUrl.match(/\/embedframe\/([a-z0-9]+)/i) || embedUrl.match(/\/video\.([a-z0-9]+)\//i);
      const iframeUrl = eidMatch?.[1] ? `https://www.xvideos.com/embedframe/${eidMatch[1]}` : embedUrl;
      const candidates = iframeUrl !== embedUrl ? [iframeUrl, embedUrl] : [embedUrl];
      for (const candidate of candidates) {
        const pageHtml = await nativeGetText(
          candidate,
          {
            Referer: 'https://www.xvideos.com/',
            'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
          },
          8000
        ).catch(() => '');
        if (!pageHtml) continue;
        const hls = pageHtml.match(/html5player\.setVideoHLS\(['"](https?:\/\/[^'"]+)['"]\)/i)?.[1] || '';
        const mp4Hi = pageHtml.match(/html5player\.setVideoUrlHigh\(['"](https?:\/\/[^'"]+)['"]\)/i)?.[1] || '';
        const mp4Lo = pageHtml.match(/html5player\.setVideoUrlLow\(['"](https?:\/\/[^'"]+)['"]\)/i)?.[1] || '';
        const chosen = hls || mp4Hi || mp4Lo;
        if (chosen) {
          const result: ExtractedStreamResult = {
            streamUrl: chosen,
            fallbackUrl: mp4Hi || mp4Lo || undefined,
            type: hls && chosen === hls ? 'hls' : 'mp4',
            host: 'xvideos',
            requiresHeaders: false,
            resolvedLocally: true,
          };
          localStreamCache.set(embedUrl, { result, expiresAt: now + 1800000 });
          if (iframeUrl !== embedUrl) {
            localStreamCache.set(iframeUrl, { result, expiresAt: now + 1800000 });
          }
          return result;
        }
      }
    } catch {
      // fall through on web CORS
    }
  }

  // 0c. Pornhub client-side extraction via phone IP (zero VPS bandwidth, phncdn.com HLS + MP4 fallback)
  if (/pornhub\.com\/(?:embed\/|view_video\.php)/i.test(embedUrl)) {
    try {
      const vkey =
        embedUrl.match(/[?&]viewkey=([a-zA-Z0-9]+)/i)?.[1] ||
        embedUrl.match(/pornhub\.com\/embed\/([a-zA-Z0-9]+)/i)?.[1] ||
        '';
      if (vkey) {
        const phHeaders = {
          Cookie: 'accessAgeDisclaimerPH=1; age_verified=1',
          Referer: 'https://www.pornhub.com/',
          'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        };
        const candidates = [
          `https://www.pornhub.com/embed/${vkey}`,
          `https://fr.pornhub.com/embed/${vkey}`,
          `https://fr.pornhub.com/view_video.php?viewkey=${vkey}`,
          `https://www.pornhub.com/view_video.php?viewkey=${vkey}`,
        ];
        for (const candidate of candidates) {
          const pageHtml = await nativeGetText(candidate, phHeaders, 11000).catch(() => '');
          if (!pageHtml || !pageHtml.includes('mediaDefinitions')) continue;
          const mdMarker = pageHtml.indexOf('"mediaDefinitions":[');
          const arrStart =
            mdMarker >= 0
              ? mdMarker + '"mediaDefinitions":'.length
              : (() => {
                  const idx = pageHtml.indexOf('mediaDefinitions');
                  return idx >= 0 ? pageHtml.indexOf('[', idx) : -1;
                })();
          const arrJson = arrStart >= 0 ? extractBalancedJsonArray(pageHtml, arrStart) : null;
          if (!arrJson) continue;

          const defs: Array<{
            format?: string;
            videoUrl?: string;
            quality?: string | number | any[];
            height?: number;
            defaultQuality?: boolean;
            remote?: boolean;
          }> = JSON.parse(arrJson);

          const qVal = (d: { quality?: string | number | any[]; height?: number }) =>
            parseInt(String(Array.isArray(d.quality) ? d.height || '0' : d.quality || d.height || '0'), 10) || 0;

          const hlsList = defs.filter(
            (d) =>
              d &&
              !d.remote &&
              typeof d.videoUrl === 'string' &&
              d.videoUrl.startsWith('http') &&
              (d.format === 'hls' || d.videoUrl.includes('.m3u8'))
          );
          let chosenHls = '';
          if (hlsList.length > 0) {
            const picked =
              hlsList.find((d) => d.defaultQuality && qVal(d) >= 480) ||
              hlsList.filter((d) => qVal(d) <= 720).sort((a, b) => qVal(b) - qVal(a))[0] ||
              hlsList.sort((a, b) => qVal(b) - qVal(a))[0];
            chosenHls = picked?.videoUrl || '';
          }

          const directMp4List = defs
            .filter(
              (d) => d && !d.remote && d.format === 'mp4' && typeof d.videoUrl === 'string' && d.videoUrl.startsWith('http')
            )
            .sort((a, b) => qVal(a) - qVal(b));
          let lowestMp4 = directMp4List[0]?.videoUrl || '';
          let chosenMp4 =
            directMp4List.find((d) => d.defaultQuality && qVal(d) >= 480)?.videoUrl ||
            directMp4List.filter((d) => qVal(d) <= 720).slice(-1)[0]?.videoUrl ||
            directMp4List[directMp4List.length - 1]?.videoUrl ||
            '';

          if (!chosenMp4) {
            const remoteDef = defs.find(
              (d) => d && d.remote && typeof d.videoUrl === 'string' && d.videoUrl.startsWith('http')
            );
            if (remoteDef?.videoUrl) {
              try {
                const rawJson = await nativeGetText(remoteDef.videoUrl, { ...phHeaders, Referer: candidate }, 6000);
                const rArr = JSON.parse(rawJson);
                if (Array.isArray(rArr) && rArr.length > 0) {
                  const validMp4s = rArr
                    .filter((x: any) => typeof x?.videoUrl === 'string' && x.videoUrl.startsWith('http'))
                    .sort((a: any, b: any) => qVal(a) - qVal(b));
                  if (validMp4s.length > 0) {
                    lowestMp4 = validMp4s[0].videoUrl || '';
                    chosenMp4 =
                      validMp4s.find((x: any) => x?.defaultQuality && qVal(x) >= 480)?.videoUrl ||
                      validMp4s.filter((x: any) => qVal(x) <= 720).slice(-1)[0]?.videoUrl ||
                      validMp4s[validMp4s.length - 1].videoUrl ||
                      '';
                  }
                }
              } catch {}
            }
          }

          const chosen = chosenHls || chosenMp4;
          if (chosen) {
            const result: ExtractedStreamResult = {
              streamUrl: chosen,
              fallbackUrl: chosenMp4 || undefined,
              lowestMp4Url: lowestMp4 || chosenMp4 || undefined,
              type: chosenHls && chosen === chosenHls ? 'hls' : 'mp4',
              host: 'pornhub',
              headers: {
                Referer: 'https://www.pornhub.com/',
                'User-Agent': DEFAULT_UA,
              },
              requiresHeaders: true,
              resolvedLocally: true,
            };
            localStreamCache.set(embedUrl, { result, expiresAt: now + 900000 });
            localStreamCache.set(`https://www.pornhub.com/embed/${vkey}`, { result, expiresAt: now + 900000 });
            localStreamCache.set(`https://www.pornhub.com/view_video.php?viewkey=${vkey}`, {
              result,
              expiresAt: now + 900000,
            });
            return result;
          }
        }
      }
    } catch {
      // fall through on web CORS
    }
  }

  let host = '';
  let origin = '';
  try {
    const parsed = new URL(embedUrl);
    host = parsed.hostname.toLowerCase();
    origin = parsed.origin;
  } catch {
    return null;
  }

  const cleanUrl = embedUrl.split('?')[0].toLowerCase();
  if (cleanUrl.endsWith('.m3u8') || embedUrl.includes('.m3u8')) {
    const result: ExtractedStreamResult = {
      streamUrl: embedUrl,
      type: 'hls',
      host: 'direct',
      resolvedLocally: true,
    };
    localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 12 });
    return result;
  }
  if (cleanUrl.endsWith('.mp4') || cleanUrl.endsWith('.webm') || embedUrl.includes('storage.googleapis.com')) {
    const result: ExtractedStreamResult = {
      streamUrl: embedUrl,
      type: 'mp4',
      host: 'direct',
      resolvedLocally: true,
    };
    localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 12 });
    return result;
  }

  // On web browsers (non-native), cross-origin HTML scraping is blocked by CORS,
  // so return null immediately to let the edge/backend resolver handle it.
  if (!Capacitor.isNativePlatform()) {
    return null;
  }

  // 0. DramaPops (dramapops.dramafren.org)
  if (host.includes('dramapops.dramafren.org')) {
    try {
      const parsed = new URL(embedUrl);
      const dramaId = parsed.searchParams.get('id');
      const epNo = parsed.searchParams.get('ep') || parsed.searchParams.get('no') || '1';
      const lang = parsed.searchParams.get('lang') || 'fr';
      const watchUrl = dramaId
        ? `https://dramapops.dramafren.org/index.php?page=watch&id=${encodeURIComponent(dramaId)}&ep=${encodeURIComponent(epNo)}&lang=${encodeURIComponent(lang)}`
        : embedUrl;
      const html = await nativeGetText(watchUrl, { Referer: 'https://dramapops.dramafren.org/' });
      const srcMatch =
        html.match(/<source[^>]+src=["'](https?:\/\/[^"']+)["']/i) ||
        html.match(/["'](https?:\/\/[^\s"'<>]+\.(?:mp4|m3u8)[^\s"'<>]*)["']/i);
      if (srcMatch) {
        const streamUrl = srcMatch[1];
        const result: ExtractedStreamResult = {
          streamUrl,
          type: streamUrl.includes('.m3u8') ? 'hls' : 'mp4',
          host: 'dramapops',
          headers: { Referer: 'https://dramapops.dramafren.org/', 'User-Agent': DEFAULT_UA },
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
    } catch {
      // fall through
    }
  }

  // 1. DramaFren CDN platforms (DramaWave, ReelShort, ShortMax, etc.) — race servers in parallel for fastest response
  const dramafrenSubMatch = (host || embedUrl).match(/(?:cdn-)?([a-z0-9-]+)\.dramafren\.org/i);
  const dramafrenSub = dramafrenSubMatch ? dramafrenSubMatch[1].toLowerCase() : '';
  if (dramafrenSub && DRAMAFRE_CDN_PLATFORMS.has(dramafrenSub)) {
    try {
      const parsed = new URL(embedUrl);
      const dramaId = parsed.searchParams.get('id');
      const epNo = parsed.searchParams.get('ep') || parsed.searchParams.get('no') || '1';
      const lang = parsed.searchParams.get('lang') || 'fr-FR';
      const srvParam = parsed.searchParams.get('server');
      const serversToTry = srvParam ? [Number(srvParam) || 1] : [1, 2, 3];
      if (dramaId) {
        const fastest = await Promise.any(
          serversToTry.map(async (srv) => {
            const apiUrl = `https://cdn-${dramafrenSub}.dramafren.org/index.php?action=watch_source&id=${encodeURIComponent(dramaId)}&ep=${encodeURIComponent(epNo)}&server=${srv}&lang=${encodeURIComponent(lang)}`;
            const text = await nativeGetText(apiUrl, {
              Origin: `https://${dramafrenSub}.dramafren.org`,
              Referer: `https://${dramafrenSub}.dramafren.org/`,
            });
            const json = JSON.parse(text);
            if (json?.status === 'success' && json?.data?.url) {
              const streamUrl = String(json.data.url);
              return {
                streamUrl,
                type: (streamUrl.includes('.m3u8') || json.data.type === 'hls' ? 'hls' : 'mp4') as 'hls' | 'mp4',
                host: dramafrenSub,
                headers: { Referer: `https://${dramafrenSub}.dramafren.org/`, 'User-Agent': DEFAULT_UA },
                resolvedLocally: true,
              };
            }
            throw new Error('No stream URL');
          })
        );
        localStreamCache.set(embedUrl, { result: fastest, expiresAt: now + 3600000 * 2 });
        return fastest;
      }
    } catch {
      // fall through
    }
  }

  // 2. FlexTV watch page (auto-resolve ep_id if missing)
  if (host.includes('flextv.dramafren.org')) {
    try {
      let targetWatchUrl = embedUrl;
      if (!embedUrl.includes('ep_id=')) {
        const idMatch = embedUrl.match(/[?&]id=(\d+)/);
        const noMatch = embedUrl.match(/[?&](?:no|ep)=(\d+)/);
        const dramaId = idMatch ? idMatch[1] : '';
        const epNo = noMatch ? noMatch[1] : '1';
        if (dramaId) {
          const detailUrl = `https://flextv.dramafren.org/index.php?page=detail&id=${dramaId}`;
          const detailHtml = await nativeGetText(detailUrl, { Cookie: 'app_lang=fr' });
          const epRegex = new RegExp(`href="([^"]*page=watch&id=${dramaId}&ep_id=\\d+&no=${epNo}[^"]*)"`, 'i');
          const m =
            detailHtml.match(epRegex) ||
            detailHtml.match(/href="([^"]*page=watch&id=\d+&ep_id=\d+&no=\d+[^"]*)"/i);
          if (m) {
            targetWatchUrl = m[1].startsWith('http')
              ? m[1]
              : `https://flextv.dramafren.org/${m[1].replace(/^\//, '')}`;
          }
        }
      }
      const watchHtml = await nativeGetText(targetWatchUrl, { Cookie: 'app_lang=fr' });
      const atobMatch = watchHtml.match(/atob\(\s*["']([A-Za-z0-9+/=]{20,})["']\s*\)/);
      if (atobMatch) {
        const decoded = atob(atobMatch[1]);
        if (decoded.startsWith('http')) {
          const result: ExtractedStreamResult = {
            streamUrl: decoded,
            type: decoded.includes('.m3u8') ? 'hls' : 'mp4',
            host: 'flextv',
            resolvedLocally: true,
          };
          localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
          return result;
        }
      }
      const mp4Match = watchHtml.match(/https?:\/\/[^\s"'<>]+\.mp4[^\s"'<>]*/);
      if (mp4Match) {
        const result: ExtractedStreamResult = {
          streamUrl: mp4Match[0],
          type: 'mp4',
          host: 'flextv',
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
    } catch {
      // fall through
    }
  }

  // 3. VIDZY (vidzy.cc, vidzy.live, vidzy.org, etc.)
  if (host.includes('vidzy')) {
    try {
      const html = await nativeGetText(embedUrl, { Referer: 'https://french-stream.net/' });
      const vidzyHeaders = { Referer: `${origin}/`, 'User-Agent': DEFAULT_UA };

      const directSrcMatch =
        html.match(/sources:\s*\[\{\s*src:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i) ||
        html.match(/\bvar\s+RU\s*=\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i);
      if (directSrcMatch) {
        const result: ExtractedStreamResult = {
          streamUrl: directSrcMatch[1],
          type: 'hls',
          host: 'vidzy',
          headers: vidzyHeaders,
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }

      const unpackedMedia = extractM3u8OrMp4FromScripts(html);
      if (unpackedMedia) {
        const result: ExtractedStreamResult = {
          streamUrl: unpackedMedia.url,
          type: unpackedMedia.type,
          host: 'vidzy',
          headers: vidzyHeaders,
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }

      const obfMatch = html.match(/sources:\s*\[\{src:\s*\(function[\s\S]*?\)\("([A-Za-z0-9+/=]+)"\)/);
      if (obfMatch) {
        const decoded = decodeVidzy(obfMatch[1], host);
        if (decoded && decoded.startsWith('http')) {
          const result: ExtractedStreamResult = {
            streamUrl: decoded,
            type: 'hls',
            host: 'vidzy',
            headers: vidzyHeaders,
            requiresHeaders: true,
            resolvedLocally: true,
          };
          localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
          return result;
        }
      }

      const fileMatch =
        html.match(/file:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i) ||
        html.match(/["'](https?:\/\/[^"'\\\s<>]+\.m3u8[^"'\\\s<>]*)["']/i);
      if (fileMatch) {
        const result: ExtractedStreamResult = {
          streamUrl: fileMatch[1],
          type: 'hls',
          host: 'vidzy',
          headers: vidzyHeaders,
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
    } catch {
      // fall through
    }
  }

  // 3b. UQLOAD (uqload.vc, uqload.net, uqload.to — fetch without bad Referer so domain restriction is avoided & token binds to phone IP)
  if (host.includes('uqload.')) {
    try {
      const html = await nativeGetText(embedUrl, {}, 7000);
      if (!html || html.length < 800 || /file is no longer available|expired or has been deleted|video embed restricted/i.test(html)) {
        return null;
      }
      const uqHeaders = { Referer: `${origin}/`, 'User-Agent': DEFAULT_UA };
      const unpackedMedia = extractM3u8OrMp4FromScripts(html);
      if (unpackedMedia) {
        const result: ExtractedStreamResult = {
          streamUrl: unpackedMedia.url,
          type: unpackedMedia.type,
          host,
          headers: uqHeaders,
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
      const directM =
        html.match(/sources:\s*\[\{[^}]*(?:file|src):\s*["'](https?:\/\/[^"']+\.(?:m3u8|mp4)[^"']*)["']/i) ||
        html.match(/sources:\s*\[\s*["'](https?:\/\/[^"']+\.(?:m3u8|mp4)[^"']*)["']/i);
      if (directM?.[1]) {
        const isHls = directM[1].includes('.m3u8');
        const result: ExtractedStreamResult = {
          streamUrl: directM[1],
          type: isHls ? 'hls' : 'mp4',
          host,
          headers: uqHeaders,
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
    } catch {
      // fall through
    }
  }

  // 3c. KOKOFLIX / SUFGBVA / PIOQTHN / VIDARA (Vidara player API POST /api/stream on phone IP!)
  if (host.includes('kokoflix.') || host.includes('sufgbva.') || host.includes('pioqthn.') || host.includes('vidara') || host.includes('bysewihe.')) {
    try {
      const getEmbedPage = async (target: string, ref: string) => {
        const r = await CapacitorHttp.get({
          url: target,
          headers: { 'User-Agent': DEFAULT_UA, Referer: ref },
          connectTimeout: 8000,
          readTimeout: 8000,
          responseType: 'text',
        });
        return {
          status: r.status,
          finalUrl: r.url || target,
          html: typeof r.data === 'string' ? r.data : JSON.stringify(r.data ?? ''),
        };
      };
      let page = await getEmbedPage(embedUrl, 'https://french-stream.net/');
      if (page.status === 404 || /404\s*[—-]\s*Page Not Found|Just a moment/i.test(page.html)) {
        return null;
      }
      if (!page.html.includes('/api/stream')) {
        const mirrorM = page.html.match(/var\s+MIRROR\s*=\s*['"](https?:\/\/[^'"]+)['"]/i);
        if (mirrorM?.[1]) {
          page = await getEmbedPage(mirrorM[1], page.finalUrl);
        }
      }
      const pUrl = new URL(page.finalUrl);
      const finalOrigin = pUrl.origin;
      const filecode = pUrl.pathname.split('/').filter(Boolean).pop() || '';
      if (page.html.includes('/api/stream') && filecode) {
        const apiResp = await CapacitorHttp.post({
          url: `${finalOrigin}/api/stream`,
          headers: {
            'User-Agent': DEFAULT_UA,
            'Content-Type': 'application/json',
            Referer: page.finalUrl,
            Origin: finalOrigin,
          },
          data: { filecode, device: 'android', codecs: [] },
          connectTimeout: 8000,
          readTimeout: 8000,
        });
        const apiData = typeof apiResp.data === 'string' ? JSON.parse(apiResp.data) : apiResp.data;
        const sUrl = String(apiData?.streaming_url || '').trim();
        if (sUrl.startsWith('http')) {
          const isHls = sUrl.includes('.m3u8');
          const result: ExtractedStreamResult = {
            streamUrl: sUrl,
            type: isHls ? 'hls' : 'mp4',
            host: pUrl.hostname,
            headers: { Referer: `${finalOrigin}/`, Origin: finalOrigin, 'User-Agent': DEFAULT_UA },
            requiresHeaders: true,
            resolvedLocally: true,
          };
          localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
          return result;
        }
      }
    } catch {
      // fall through
    }
  }

  // 4. SIBNET (video.sibnet.ru)
  if (host.includes('sibnet.ru')) {
    try {
      const html = await nativeGetText(embedUrl, { Referer: 'https://video.sibnet.ru/' });
      const sibMatch =
        html.match(/src:\s*["'](\/v\/[^"']+\.mp4[^"']*)["']/i) ||
        html.match(/player\.src\(.*?["'](\/v\/[^"']+)["']/i);
      if (sibMatch) {
        const fullUrl = `https://video.sibnet.ru${sibMatch[1]}`;
        const result: ExtractedStreamResult = {
          streamUrl: fullUrl,
          type: 'mp4',
          host: 'sibnet',
          headers: { Referer: 'https://video.sibnet.ru/', 'User-Agent': DEFAULT_UA },
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
    } catch {
      // fall through
    }
  }

  // 5. VOE (voe.sx, etc.)
  if (host.includes('voe')) {
    try {
      let html = await nativeGetText(embedUrl, { Referer: 'https://french-stream.net/' });
      const redirMatch = html.match(/window\.location\.href\s*=\s*['"](https?:\/\/[^'"]+)['"]/i);
      if (redirMatch) {
        html = await nativeGetText(redirMatch[1], { Referer: embedUrl });
      }
      const voeMatch = html.match(/["']hls["']\s*:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i);
      if (voeMatch) {
        const result: ExtractedStreamResult = {
          streamUrl: voeMatch[1],
          type: 'hls',
          host: 'voe',
          headers: { Referer: `${origin}/`, 'User-Agent': DEFAULT_UA },
          requiresHeaders: false,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
      const voeB64 = html.match(/["']hls["']\s*:\s*["']([A-Za-z0-9+/=]{24,})["']/i);
      if (voeB64) {
        try {
          const decoded = atob(voeB64[1]);
          if (decoded.startsWith('http')) {
            const result: ExtractedStreamResult = {
              streamUrl: decoded,
              type: 'hls',
              host: 'voe',
              headers: { Referer: `${origin}/`, 'User-Agent': DEFAULT_UA },
              requiresHeaders: false,
              resolvedLocally: true,
            };
            localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
            return result;
          }
        } catch {
          // ignore invalid base64
        }
      }
    } catch {
      // fall through
    }
  }

  // 6. ANSEMBED / VIDMOLY / FSVID / LPLAYGO / LUPLAYLU / LULUSTREAM / LULUVID / SENDVID / FILELIONS / STREAMWISH
  if (
    host.includes('ansembed') ||
    host.includes('vidmoly') ||
    host.includes('fsvid') ||
    host.includes('lplaygo') ||
    host.includes('luplaylu') ||
    host.includes('lulustream') ||
    host.includes('luluvid') ||
    host.includes('sendvid') ||
    host.includes('filelions') ||
    host.includes('streamwish')
  ) {
    try {
      const isLuluFamily =
        host.includes('lplaygo') || host.includes('luplaylu') || host.includes('lulustream') || host.includes('luluvid');
      const isAnimeSamaHost = host.includes('ansembed') || host.includes('vidmoly');
      // LuluVid tokens are bound to (phone IP + User-Agent): always resolve here and always play with this exact UA.
      const referers = isLuluFamily
        ? ['https://french-stream.net/', 'https://w16.french-manga.net/', `${origin}/`]
        : isAnimeSamaHost
        ? ['https://anime-sama.tv/', `${origin}/`]
        : ['https://french-stream.net/'];
      let html = '';
      let unpackedMedia: { url: string; type: 'hls' | 'mp4' } | null = null;
      outer: for (let attempt = 0; attempt < (isLuluFamily ? 2 : 1); attempt++) {
        for (const ref of referers) {
          try {
            html = await nativeGetText(embedUrl, { Referer: ref }, isLuluFamily ? 10000 : 7000);
            unpackedMedia = extractM3u8OrMp4FromScripts(html);
            if (!unpackedMedia) {
              const directM = html.match(/(?:file|source|src)\s*:\s*["'](https?:\/\/[^"']+\.(?:m3u8|mp4)[^"']*)["']/i) ||
                html.match(/["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i);
              if (directM) {
                unpackedMedia = { url: directM[1], type: directM[1].includes('.m3u8') ? 'hls' : 'mp4' };
              }
            }
            if (unpackedMedia) break outer;
          } catch {
            // try next referer / attempt
          }
        }
      }
      const hostHeaders = { Referer: `${origin}/`, 'User-Agent': DEFAULT_UA };

      if (unpackedMedia) {
        const result: ExtractedStreamResult = {
          streamUrl: unpackedMedia.url,
          type: unpackedMedia.type,
          host,
          headers: hostHeaders,
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }

      const fileMatch = html.match(/(?:file|source|src):\s*["'](https?:\/\/[^"']+\.(?:m3u8|mp4)[^"']*)["']/i);
      if (fileMatch) {
        const directUrl = fileMatch[1];
        const result: ExtractedStreamResult = {
          streamUrl: directUrl,
          type: directUrl.includes('.m3u8') ? 'hls' : 'mp4',
          host,
          headers: hostHeaders,
          requiresHeaders: true,
          resolvedLocally: true,
        };
        localStreamCache.set(embedUrl, { result, expiresAt: now + 3600000 * 2 });
        return result;
      }
    } catch {
      // fall through
    }
  }

  return null;
}

export interface ResolvedAdultPreview {
  url: string;
  startSec: number;
  endSec: number;
  isClip: boolean;
}

const adultPreviewCache = new Map<string, { data: ResolvedAdultPreview; expiresAt: number }>();

function isAdultPreviewSignatureFresh(rawUrl?: string): boolean {
  const clean = String(rawUrl || '').trim();
  if (!clean) return false;
  const m = clean.match(/[?&](?:validto|exp)=(\d+)/i);
  if (!m?.[1]) return true;
  return Number(m[1]) > Math.floor(Date.now() / 1000) + 30;
}

async function extractPornhubMediabookLocally(vkey: string): Promise<string | null> {
  if (!vkey || !Capacitor.isNativePlatform()) return null;
  try {
    const resp = await CapacitorHttp.get({
      url: `https://www.pornhub.com/video/search?search=${encodeURIComponent(vkey)}`,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
        Cookie: 'accessAgeDisclaimerPH=1; platform=pc',
        Referer: 'https://www.pornhub.com/',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      },
      connectTimeout: 4500,
      readTimeout: 4500,
    });
    const html = typeof resp.data === 'string' ? resp.data : '';
    if (!html) return null;
    // Prefer the exact card matching vkey, otherwise first mediabook in search results
    const vkeyIdx = html.indexOf(vkey);
    if (vkeyIdx !== -1) {
      const slice = html.slice(Math.max(0, vkeyIdx - 800), vkeyIdx + 2500);
      const exactMb = slice.match(/data-mediabook=["'](https?:\/\/[^"']+)["']/i)?.[1];
      if (exactMb) return exactMb.replace(/&amp;/g, '&');
    }
    const anyMb = html.match(/data-mediabook=["'](https?:\/\/[^"']+)["']/i)?.[1];
    return anyMb ? anyMb.replace(/&amp;/g, '&') : null;
  } catch {
    return null;
  }
}

export async function resolveAdultPreview(
  video: {
    id: string;
    source?: string;
    sourceId?: string;
    previewMp4?: string;
    sourceUrl?: string;
    embedUrl?: string;
  },
  apiBaseUrl: string
): Promise<ResolvedAdultPreview | null> {
  if (!video?.id) return null;
  const now = Date.now();
  const cached = adultPreviewCache.get(video.id);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const isPh =
    video.source === 'pornhub' ||
    video.id.startsWith('ph-') ||
    /pornhub\.com/i.test(video.sourceUrl || video.embedUrl || '');

  // 1. Direct source preview clip (XVideos mp4 or still-fresh Pornhub mediabook webm) — ZERO VPS proxy!
  if (video.previewMp4 && (!isPh || isAdultPreviewSignatureFresh(video.previewMp4))) {
    const data: ResolvedAdultPreview = { url: video.previewMp4, startSec: 0, endSec: 0, isClip: true };
    adultPreviewCache.set(video.id, { data, expiresAt: now + 900000 });
    return data;
  }

  if (!isPh) return null;

  // 2. On Android/iOS (Capacitor): fetch tiny ~200KB Pornhub mediabook directly from source via phone IP (~200ms)
  const vkey =
    video.sourceId ||
    video.id.replace(/^ph-/, '') ||
    (video.sourceUrl || '').match(/viewkey=([a-zA-Z0-9]+)/i)?.[1] ||
    '';

  if (Capacitor.isNativePlatform() && vkey) {
    const directMediabook = await extractPornhubMediabookLocally(vkey);
    if (directMediabook) {
      const data: ResolvedAdultPreview = { url: directMediabook, startSec: 0, endSec: 0, isClip: true };
      adultPreviewCache.set(video.id, { data, expiresAt: now + 1800000 });
      return data;
    }
  }

  // 3. Fast JSON lookup from API returning direct source URL (no VPS byte proxying)
  const cleanBase = String(apiBaseUrl || '').replace(/\/+$/, '');
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    const resp = await fetch(`${cleanBase}/api/adult/preview/${encodeURIComponent(video.id)}`, {
      signal: controller?.signal,
    });
    if (timer) clearTimeout(timer);
    if (resp.ok) {
      const d = await resp.json();
      const directSourceUrl = String(d?.directUrl || d?.previewUrl || '');
      if (d?.success && directSourceUrl.startsWith('http')) {
        const data: ResolvedAdultPreview = {
          url: directSourceUrl,
          startSec: typeof d.startSec === 'number' ? d.startSec : 0,
          endSec: typeof d.endSec === 'number' ? d.endSec : 0,
          isClip: d.isClip !== false,
        };
        adultPreviewCache.set(video.id, { data, expiresAt: now + 1800000 });
        return data;
      }
    }
  } catch {
    // ignore preview error
  }
  return null;
}
