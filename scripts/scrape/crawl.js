const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const BASE = 'https://snacktop.com.ua';
const cats = ['sety','sneky','m-yaso','syr','horikhy','v-yalena-ryba-ta-preservy','kukurudza','dzherky','kovbasky','nasinnia','ikra','chypsy','sukharyky-ta-hrinky','konservy'];
const pages = ['pro-nas','oplata-i-dostavka','obmin-ta-povernennya','kontaktna-informatsiya','optovym-pokuptsiam','store-reviews','privacypolicy'];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const go = async (u) => {
    await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForLoadState('networkidle', { timeout: 20000 }).catch(()=>{});
    if (!(await p.$('footer, .footer'))) { await p.waitForTimeout(3000); }
  };
  const result = { categories: {}, pages: {} };
  for (const c of cats) {
    await go(`${BASE}/${c}/filter/page=all/`);
    let items = await p.$$eval('.catalogCard', cards => cards.map(cd => ({
      id: cd.querySelector('.j-product-container')?.dataset.id,
      url: cd.querySelector('.catalogCard-title a')?.getAttribute('href'),
      title: cd.querySelector('.catalogCard-title a')?.textContent.trim(),
      sku: cd.querySelector('.catalogCard-code')?.textContent.replace('Артикул:','').trim(),
      price: cd.querySelector('.catalogCard-price')?.textContent.replace(/\s+/g,' ').trim(),
      oldPrice: cd.querySelector('.catalogCard-oldPrice')?.textContent.replace(/\s+/g,' ').trim() || null,
      avail: cd.querySelector('.catalogCard-availability')?.textContent.trim(),
      img: cd.querySelector('img.catalogCard-img')?.getAttribute('src'),
      stickers: [...cd.querySelectorAll('[class*="sticker"], [class*="label"]')].map(x=>x.textContent.trim()).filter(Boolean),
    })));
    const h1 = await p.$eval('h1', e=>e.textContent.trim()).catch(()=>null);
    const seo = await p.$eval('.seoText, .text, .catalog-description', e=>e.innerText.trim()).catch(()=>null);
    result.categories[c] = { h1, seo, items };
    console.log(c, items.length);
  }
  for (const pg of pages) {
    await go(`${BASE}/${pg}/`);
    const h1 = await p.$eval('h1', e=>e.textContent.trim()).catch(()=>null);
    const txt = await p.$eval('main, .main, .layout', e=>e.innerText).catch(async()=>await p.evaluate(()=>document.body.innerText));
    const html = await p.content();
    fs.writeFileSync(`${OUT}/page_${pg}.html`, html);
    result.pages[pg] = { h1, txt };
    console.log(pg, txt.length);
  }
  fs.writeFileSync(`${OUT}/crawl.json`, JSON.stringify(result, null, 1));
  await b.close();
})();
