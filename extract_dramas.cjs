const https = require('https');
const fs = require('fs');

function fetchPage(url) {
  return new Promise((resolve) => {
    https.get(url, { headers: { 'Cookie': 'app_lang=fr', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(d));
    }).on('error', () => resolve(''));
  });
}

function decodeHtml(html) {
  return html
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function run() {
  const tabs = [
    'https://flextv.dramafren.org/',
    'https://flextv.dramafren.org/index.php?page=home&tab=1',
    'https://flextv.dramafren.org/index.php?page=home&tab=2',
    'https://flextv.dramafren.org/index.php?page=home&tab=13',
    'https://flextv.dramafren.org/index.php?page=home&tab=7',
    'https://flextv.dramafren.org/index.php?page=home&tab=8',
    'https://flextv.dramafren.org/index.php?page=home&tab=11',
    'https://flextv.dramafren.org/index.php?page=search&q=mariage',
    'https://flextv.dramafren.org/index.php?page=search&q=milliardaire',
    'https://flextv.dramafren.org/index.php?page=search&q=amour',
    'https://flextv.dramafren.org/index.php?page=search&q=vengeance',
    'https://flextv.dramafren.org/index.php?page=search&q=secret'
  ];

  const dramas = new Map();

  for (const url of tabs) {
    console.log('Fetching:', url);
    const html = await fetchPage(url);
    const regex = /<a[^>]+href="([^"]*detail[^"]*id=(\d+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
      const link = match[1];
      const id = match[2];
      const inner = match[3];
      const imgMatch = inner.match(/<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/i);
      if (imgMatch && imgMatch[2]) {
        const rawTitle = decodeHtml(imgMatch[2].trim());
        const poster = imgMatch[1];
        if (rawTitle && !dramas.has(id)) {
          dramas.set(id, {
            id,
            title: rawTitle,
            poster,
            seriesUrl: `https://flextv.dramafren.org/index.php?page=detail&id=${id}`,
            watchBaseUrl: `https://flextv.dramafren.org/index.php?page=watch&id=${id}&no=1`
          });
        }
      }
    }
  }

  console.log('Extracted unique real dramas:', dramas.size);
  const list = Array.from(dramas.values());
  fs.writeFileSync('extracted_real_dramas.json', JSON.stringify(list, null, 2), 'utf8');
  console.log('Saved to extracted_real_dramas.json');
}

run();
