const puppeteer = require('puppeteer-core');

async function test() {
  try {
    const browser = await puppeteer.launch({
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      headless: false, // Run visible or new headless to check
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--window-size=1280,800'
      ]
    });
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    console.log('Navigating to DramaWave...');
    await page.goto('https://dramawave.dramafren.org/index.php?lang=fr-FR&q=Trois', { waitUntil: 'domcontentloaded', timeout: 20000 });
    
    // Wait up to 6 seconds for challenge to resolve
    for (let i = 0; i < 6; i++) {
      const t = await page.title();
      console.log(`Sec ${i}: Title = "${t}"`);
      if (!t.toLowerCase().includes('just a moment')) {
        break;
      }
      await new Promise(r => setTimeout(r, 1000));
    }

    const title = await page.title();
    console.log('FINAL PAGE TITLE:', title);

    const dramas = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a[href*="page=detail"]'));
      return links.map(a => {
        const titleEl = a.querySelector('h1, h2, h3, h4, h5, .title, p') || a;
        const img = a.querySelector('img');
        const href = a.getAttribute('href') || '';
        const idMatch = href.match(/id=([a-zA-Z0-9_-]+)/);
        return {
          id: idMatch ? idMatch[1] : null,
          title: titleEl.textContent ? titleEl.textContent.trim() : '',
          img: img ? (img.getAttribute('src') || img.getAttribute('data-src')) : '',
          href
        };
      }).filter(x => x.id);
    });

    console.log('FOUND DRAMAS COUNT:', dramas.length);
    console.log('DRAMAS:', JSON.stringify(dramas.slice(0, 5), null, 2));
    await browser.close();
  } catch (err) {
    console.error('Puppeteer error:', err.message);
  }
}

test();
