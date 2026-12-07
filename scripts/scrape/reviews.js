const { chromium } = require('playwright');
const fs = require('fs');
const DIR = process.argv[2];
const BASE = 'https://snacktop.com.ua';
const P = JSON.parse(fs.readFileSync(`${DIR}/products.json`));
const urls = Object.keys(P).filter(u => P[u].comments && /відгук/.test(P[u].comments) && !/Написати/.test(P[u].comments));
urls.push('/store-reviews/');
const extract = () => [...document.querySelectorAll('.p-review__body')].filter(r => !r.parentElement.closest('.p-review__body')).map(r => ({
  name: r.querySelector('.p-review-author__name')?.textContent.trim(),
  date: r.querySelector('time')?.getAttribute('datetime'),
  rating: (()=>{const m=r.querySelector('.p-review-meta__rating'); return m? m.querySelectorAll('.reviews-rating__star--active').length : null})(),
  text: r.querySelector('[itemprop="reviewBody"], .p-review__text, .p-review__content, .p-review__comment')?.innerText.trim(),
  raw: r.innerText.trim().slice(0,1500),
  answer: r.querySelector('.p-review__answers .p-review__text, .p-review__answer')?.innerText.trim() || null,
}));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  const out = {};
  for (const u of urls) {
    await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForSelector('h1', { timeout: 20000 });
    await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(()=>{});
    for (let k = 0; k < 5; k++) {
      const more = await p.$('.reviews-load-link');
      if (!more || !(await more.isVisible())) break;
      await more.click().catch(()=>{}); await p.waitForTimeout(1500);
    }
    out[u] = await p.evaluate(extract);
    console.log(u, out[u].length);
  }
  fs.writeFileSync(`${DIR}/reviews.json`, JSON.stringify(out, null, 1));
  await b.close();
})();
