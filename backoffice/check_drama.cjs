const https = require('https');

async function get(url) {
  return new Promise((resolve) => {
    https.get(url, { headers: { 'Cookie': 'app_lang=fr; lang=fr-FR', 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, data }));
    }).on('error', e => resolve({ error: e.message }));
  });
}

async function main() {
  const hosts = [
    'https://flextv.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR',
    'https://dramapops.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR',
    'https://dramabox.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR',
    'https://shortmax.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR',
    'https://reelshort.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR'
  ];

  for (const h of hosts) {
    const res = await get(h);
    console.log('=== HOST:', h, 'STATUS:', res.status, 'LEN:', res.data ? res.data.length : 0);
    if (res.data) {
      const title = res.data.match(/<title>([^<]+)<\/title>/i);
      const h1 = res.data.match(/<h[12][^>]*>([^<]+)<\/h[12]>/i);
      console.log('TITLE:', title ? title[1] : 'null');
      console.log('H1:', h1 ? h1[1] : 'null');
      const eps = (res.data.match(/page=watch/g) || []).length;
      console.log('EPS COUNT:', eps);
    }
  }
}

main();
