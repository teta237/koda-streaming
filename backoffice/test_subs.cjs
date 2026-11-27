const https = require('https');

const subs = ['shortwave', 'dramabox', 'shortshot', 'mobodrama', 'tvseries', 'moboreels', 'dramapops', 'flextv'];

for (const s of subs) {
  const url = `https://${s}.dramafren.org/index.php?page=detail&id=Jg9n4cb9kU&lang=fr-FR`;
  const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Cookie': 'app_lang=fr' }, timeout: 5000 }, res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => {
      console.log(`${s}: HTTP ${res.statusCode}, len: ${d.length}, isCloudflare: ${d.includes('Just a moment')}`);
      if (d.includes('Trois mille') || d.includes('Edward')) {
        console.log(`FOUND ON ${s}!`);
      }
    });
  });
  req.on('error', e => console.log(`${s}: error ${e.message}`));
}
