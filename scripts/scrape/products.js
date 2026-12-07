const { chromium } = require('playwright');
const fs = require('fs');
const DIR = process.argv[2];
const BASE = 'https://snacktop.com.ua';
const crawl = JSON.parse(fs.readFileSync(`${DIR}/crawl.json`));
const urls = [...new Set(Object.values(crawl.categories).flatMap(c => c.items.map(i => i.url)))];
const outFile = `${DIR}/products.json`;
const done = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile)) : {};
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const todo = urls.filter(u => !done[u]);
  let i = 0;
  const worker = async () => {
    const p = await ctx.newPage();
    while (i < todo.length) {
      const u = todo[i++];
      try {
        await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await p.waitForSelector('.product-title, h1', { timeout: 20000 });
        const d = await p.evaluate(() => {
          const q = s => document.querySelector(s);
          const t = s => q(s)?.innerText.trim() || null;
          const html = document.documentElement.innerHTML;
          const slug = location.pathname.replace(/\//g,'');
          const imgs = [...new Set((html.match(/\/content\/images\/\d+\/1175x1427[a-z0-9]+\/[^"\s)]+/g) || []))];
          return {
            title: t('.product-title') || t('h1'),
            crumbs: [...document.querySelectorAll('.breadcrumbs a, .breadcrumbs span, [itemtype*="BreadcrumbList"] [itemprop="name"]')].map(e => e.textContent.trim()).filter(Boolean),
            avail: t('.product-header__availability'),
            sku: t('.product-header__code'),
            price: t('.product-price__item'),
            priceBox: t('.product-price__box'),
            stickers: [...document.querySelectorAll('.productSticker-content')].map(e => e.textContent.trim()),
            ratingWidth: q('.product-rating__current-stars')?.getAttribute('style') || null,
            comments: t('.product-rating__comments'),
            short: t('.product-short-description'),
            desc: t('.product-description'),
            descHtml: q('.product-description')?.innerHTML || null,
            features: [...document.querySelectorAll('.product-features__row, .characteristics tr, .product-features tr')].map(r => r.innerText.trim()),
            reviews: [...document.querySelectorAll('.product-reviews .comment, .product-comments .comment, .comments-list > li')].slice(0,8).map(r => r.innerText.trim()),
            imgs,
          };
        });
        done[u] = d;
        if (Object.keys(done).length % 10 === 0) { fs.writeFileSync(outFile, JSON.stringify(done)); console.log(Object.keys(done).length); }
      } catch (e) { console.log('ERR', u, e.message.slice(0, 100)); }
    }
    await p.close();
  };
  await Promise.all([worker(), worker(), worker()]);
  fs.writeFileSync(outFile, JSON.stringify(done));
  console.log('DONE', Object.keys(done).length, 'of', urls.length);
  await b.close();
})();
