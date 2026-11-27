const fs = require('fs');
const path = require('path');

const serverPath = path.join(__dirname, 'backoffice', 'server.ts');
const catalogItems = JSON.parse(fs.readFileSync(path.join(__dirname, 'generated_verified_catalog.json'), 'utf8'));

let serverContent = fs.readFileSync(serverPath, 'utf8');

// 1. Replace VERIFIED_PLATFORM_CATALOG
const startMarker = "const VERIFIED_PLATFORM_CATALOG: any[] = [";
const startIndex = serverContent.indexOf(startMarker);
if (startIndex === -1) {
  console.error("Could not find startMarker");
  process.exit(1);
}

// Find the closing ]; of VERIFIED_PLATFORM_CATALOG
const afterStart = serverContent.slice(startIndex);
const endMarker = "\n];";
const endIndexRel = afterStart.indexOf(endMarker);
if (endIndexRel === -1) {
  console.error("Could not find endMarker");
  process.exit(1);
}
const endIndex = startIndex + endIndexRel + endMarker.length;

const catalogCode = `const VERIFIED_PLATFORM_CATALOG: any[] = ${JSON.stringify(catalogItems, null, 2)};`;

serverContent = serverContent.slice(0, startIndex) + catalogCode + serverContent.slice(endIndex);

// 2. Enhance parseFlexTvDramas to decode HTML entities and format properly
const parseOld = `function parseFlexTvDramas(html: string, isFrench: boolean = false) {
  const items: any[] = [];
  const regex = /<a[^>]+href="([^"]*detail[^"]*id=(\d+)[^"]*)"[^>]*>([\s\S]*?)<\\/a>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const link = match[1];
    const id = match[2];
    const inner = match[3];
    const imgMatch = inner.match(/<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/i);
    const titleMatch = inner.match(/<h[23][^>]*>([^<]+)<\\/h[23]>/i);
    const viewsMatch = inner.match(/▶\\s*([0-9.]+[KM]?)/i);
    const genreMatch = inner.match(/<p[^>]+text-slate-400[^>]*>([^<]+)<\\/p>/i);

    const title = (titleMatch ? titleMatch[1] : (imgMatch ? imgMatch[2] : '')).trim();`;

const parseNew = `function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function parseFlexTvDramas(html: string, isFrench: boolean = false) {
  const items: any[] = [];
  const regex = /<a[^>]+href="([^"]*detail[^"]*id=(\d+)[^"]*)"[^>]*>([\\s\\S]*?)<\\/a>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const link = match[1];
    const id = match[2];
    const inner = match[3];
    const imgMatch = inner.match(/<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/i);
    const titleMatch = inner.match(/<h[23][^>]*>([^<]+)<\\/h[23]>/i);
    const viewsMatch = inner.match(/▶\\s*([0-9.]+[KM]?)/i);
    const genreMatch = inner.match(/<p[^>]+text-slate-400[^>]*>([^<]+)<\\/p>/i);

    let rawTitle = (titleMatch ? titleMatch[1] : (imgMatch ? imgMatch[2] : '')).trim();
    const title = decodeHtmlEntities(rawTitle);`;

if (serverContent.includes(parseOld)) {
  serverContent = serverContent.replace(parseOld, parseNew);
} else {
  console.log("parseOld not matched directly, checking normalized CRLF");
  const parseOldNorm = parseOld.replace(/\r\n/g, '\n');
  const serverNorm = serverContent.replace(/\r\n/g, '\n');
  if (serverNorm.includes(parseOldNorm)) {
    serverContent = serverNorm.replace(parseOldNorm, parseNew);
  } else {
    console.warn("Could not find parseOld signature");
  }
}

// 3. Update /api/dramas/scrape-catalog to perform LIVE search when query is passed
const scrapeOld = `    // Attempt Live Scraping from FlexTV if requested or 'all'
    // Always use French cookie to get maximum French content
    if (source === 'all' || source === 'flextv') {
      try {
        const { data } = await fetchDramaUrl('https://flextv.dramafren.org/', frCookie);
        const parsed = parseFlexTvDramas(data, true); // true = flagged as French
        if (parsed.length > 0) {
          scrapedDramas.push(...parsed);
        }
      } catch (err) {
        // Continue to other sources
      }
    }`;

const scrapeNew = `    // 1. LIVE Search on flextv mirror if query is provided
    if (query && query.trim()) {
      try {
        const searchUrl = \`https://flextv.dramafren.org/index.php?page=search&q=\${encodeURIComponent(query.trim())}\`;
        const { data } = await fetchDramaUrl(searchUrl, frCookie);
        const searchResults = parseFlexTvDramas(data, true);
        if (searchResults.length > 0) {
          scrapedDramas.push(...searchResults);
        }
      } catch (err) {}
    }

    // 2. Attempt Live Scraping from FlexTV if requested or 'all'
    // Always use French cookie to get maximum French content
    if (source === 'all' || source === 'flextv') {
      try {
        const { data } = await fetchDramaUrl('https://flextv.dramafren.org/', frCookie);
        const parsed = parseFlexTvDramas(data, true); // true = flagged as French
        if (parsed.length > 0) {
          scrapedDramas.push(...parsed);
        }
      } catch (err) {
        // Continue to other sources
      }
    }`;

if (serverContent.includes(scrapeOld)) {
  serverContent = serverContent.replace(scrapeOld, scrapeNew);
} else {
  const scrapeOldNorm = scrapeOld.replace(/\r\n/g, '\n');
  const serverNorm = serverContent.replace(/\r\n/g, '\n');
  if (serverNorm.includes(scrapeOldNorm)) {
    serverContent = serverNorm.replace(scrapeOldNorm, scrapeNew);
  } else {
    console.warn("Could not find scrapeOld signature");
  }
}

fs.writeFileSync(serverPath, serverContent, 'utf8');
console.log('Successfully updated server.ts with rich verified catalog and live search!');
