import { url } from '../lib/url';
import {
  cart,
  fav,
  money,
  imgUrl,
  esc,
  ICON,
  stepper,
  MIN_ORDER,
  tierFor,
  nextTier,
  plural,
  normalizePhone,
  formatPhoneInput,
  submitForm,
  type CP,
} from './store';

const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(s),
];

/* ============================================================
   Counters & button states
   ============================================================ */
function syncCounters() {
  const n = cart.count();
  const total = cart.total();
  $$('[data-cart-count]').forEach((el) => {
    el.textContent = String(n);
    el.hidden = n === 0;
  });
  $$('[data-cart-total]').forEach((el) => (el.textContent = n ? money(total) : 'Кошик'));
  $$('[data-cart-count-text]').forEach((el) => (el.textContent = n ? `· ${n}` : ''));
  const f = fav.items.length;
  $$('[data-fav-count]').forEach((el) => {
    el.textContent = String(f);
    el.hidden = f === 0;
  });
}
function syncFavButtons() {
  $$('[data-fav]').forEach((b) => {
    const id = Number(JSON.parse(b.dataset.fav!).id);
    const on = fav.has(id);
    b.setAttribute('aria-pressed', String(on));
    const label = b.getAttribute('aria-label') ?? '';
    if (label) b.setAttribute('aria-label', on ? label.replace('Додати', 'Прибрати').replace(' в обране', ' з обраного') : label.replace('Прибрати', 'Додати').replace(' з обраного', ' в обране'));
    const txt = b.querySelector('[data-fav-text]');
    if (txt) txt.textContent = on ? 'В обраному' : 'В обране';
  });
}

/* ============================================================
   Add-to-cart buttons mirror the cart
   - product cards: the button turns into a − qty + stepper
   - labelled buttons (.btn): green "У кошику · N шт", click opens the cart
   - icon buttons: green with a quantity badge
   - the product page quantity field controls the cart line once added
   ============================================================ */
const pidOf = (el: HTMLElement) => Number((el.dataset.pid ??= String(JSON.parse(el.dataset.add!).id)));

function syncAddButtons() {
  $$('[data-add]').forEach((b) => {
    const id = pidOf(b);
    const q = cart.qty(id);
    b.classList.toggle('in-cart', q > 0);
    if (q) b.setAttribute('data-in-cart', String(q));
    else b.removeAttribute('data-in-cart');

    // labelled buttons
    if (b.classList.contains('btn')) {
      b.dataset.html ??= b.innerHTML;
      b.dataset.label ??= b.getAttribute('aria-label') ?? '';
      if (q) {
        const short = b.classList.contains('btn--sm') || !!b.closest('[data-buybar]');
        b.innerHTML = `${ICON.check}<span>У кошику · ${q}${short ? '' : ' шт'}</span>`;
        b.setAttribute('aria-label', `У кошику ${q} шт. Відкрити кошик`);
      } else {
        b.innerHTML = b.dataset.html;
        if (b.dataset.label) b.setAttribute('aria-label', b.dataset.label);
        else b.removeAttribute('aria-label');
      }
    }

    // product card: swap the button for a stepper
    if (b.classList.contains('pcard__add')) {
      let box = b.nextElementSibling as HTMLElement | null;
      if (!box?.classList.contains('pcard__qty')) {
        box = document.createElement('div');
        box.className = 'pcard__qty';
        b.after(box);
      }
      b.hidden = q > 0;
      box.hidden = q === 0;
      const cur = $<HTMLInputElement>('input', box);
      if (q && (!cur || Number(cur.value) !== q)) box.innerHTML = stepper(id, q);
      if (!q) box.innerHTML = '';
    }

    // product page: bind the quantity field to the cart line
    if (b.dataset.qtyFrom) {
      const input = $<HTMLInputElement>(b.dataset.qtyFrom);
      const wrap = input?.closest<HTMLElement>('[data-qty]');
      if (input && wrap) {
        const minus = $<HTMLButtonElement>('[data-step="-1"]', wrap)!;
        minus.dataset.html ??= minus.innerHTML;
        if (q) {
          wrap.setAttribute('data-id', String(id));
          if (document.activeElement !== input) input.value = String(q);
          minus.innerHTML = q <= 1 ? ICON.trash : minus.dataset.html;
          minus.setAttribute('aria-label', q <= 1 ? 'Видалити з кошика' : 'Зменшити кількість');
        } else if (wrap.hasAttribute('data-id')) {
          wrap.removeAttribute('data-id');
          input.value = '1';
          minus.innerHTML = minus.dataset.html;
          minus.setAttribute('aria-label', 'Зменшити кількість');
        }
      }
    }
  });
}

/* ============================================================
   Toasts
   ============================================================ */
const toasts = $('[data-toasts]');
function toast(html: string, ms = 3200) {
  if (!toasts) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = html;
  toasts.append(el);
  while (toasts.children.length > 3) toasts.firstElementChild?.remove();
  setTimeout(() => {
    el.classList.add('is-out');
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }, ms);
}

/* ============================================================
   Dialogs (cart, menu, callback, quick buy)
   ============================================================ */
const dialogs: Record<string, HTMLDialogElement | null> = {
  cart: $('#cart-drawer'),
  menu: $('#mobile-menu'),
  callback: $('#callback'),
  quickbuy: $('#quickbuy'),
};
export function openDialog(name: string) {
  const d = dialogs[name];
  if (!d) return;
  Object.values(dialogs).forEach((x) => x !== d && x?.open && x.close());
  if (name === 'cart') renderCart();
  if (d.dataset.modal) resetForm(d);
  if (!d.open) d.showModal();
  document.documentElement.style.overflow = 'hidden';
}
Object.values(dialogs).forEach((d) => {
  if (!d) return;
  d.addEventListener('close', () => {
    if (!Object.values(dialogs).some((x) => x?.open)) document.documentElement.style.overflow = '';
  });
  // click on backdrop
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
});
(window as any).__openDialog = openDialog;

function resetForm(d: HTMLDialogElement) {
  const form = $<HTMLFormElement>('form', d);
  const done = $('[data-done]', d);
  if (form) {
    form.hidden = false;
    $$('[data-error]', form).forEach((e) => (e.hidden = true));
    $$('[aria-invalid]', form).forEach((e) => e.removeAttribute('aria-invalid'));
  }
  if (done) done.hidden = true;
}

/* ============================================================
   Cart drawer rendering
   ============================================================ */
const upsellData: CP[] = JSON.parse($('#upsell-data')?.textContent || '[]');

function renderCart() {
  const list = $('[data-cart-items]');
  if (!list) return;
  const empty = $('[data-cart-empty]')!;
  const foot = $('[data-cart-foot]')!;
  const n = cart.count();
  const total = cart.total();

  list.innerHTML = cart.items
    .map(
      (i) => `
      <li>
        <a href="${i.u}"><img class="ci__img" src="${imgUrl(i.i)}" alt="" width="72" height="88" loading="lazy"></a>
        <div>
          <div class="ci__top">
            <div>
              <a class="ci__title" href="${i.u}">${esc(i.t)}</a>
              <div class="ci__meta">${money(i.p)}${i.w ? ` · ${esc(i.w)}` : ''}</div>
            </div>
          </div>
          <div class="ci__bottom">
            ${stepper(i.id, i.q)}
            <span class="ci__sum">${money(i.p * i.q)}</span>
          </div>
        </div>
      </li>`,
    )
    .join('');

  empty.hidden = n > 0;
  foot.hidden = n === 0;
  $('[data-cart-subtotal]')!.textContent = money(total);

  // min order progress
  const bar = $('[data-minbar]')!;
  bar.hidden = n === 0;
  const left = MIN_ORDER - total;
  bar.classList.toggle('is-ok', left <= 0);
  $('[data-minbar-text]')!.innerHTML =
    left > 0
      ? `До мінімального замовлення залишилось <strong>${money(left)}</strong>`
      : `${ICON.check} Мінімальну суму набрано — можна оформлювати`;
  $<HTMLElement>('[data-minbar-fill]')!.style.width = `${Math.min(100, (total / MIN_ORDER) * 100)}%`;
  const checkout = $<HTMLAnchorElement>('[data-checkout-link]')!;
  checkout.setAttribute('aria-disabled', String(left > 0));

  // wholesale hint
  const hint = $('[data-wholesale-hint]')!;
  const t = tierFor(total);
  const nt = nextTier(total);
  if (t) {
    hint.hidden = false;
    hint.innerHTML = `${ICON.info} Оптова знижка ${t.discount}% — оберіть «Оптовий покупець» при оформленні`;
  } else if (nt && total >= nt.from * 0.6) {
    hint.hidden = false;
    hint.innerHTML = `${ICON.info} Ще ${money(nt.from - total)} — і діятиме оптова знижка ${nt.discount}%`;
  } else hint.hidden = true;

  // upsell (exclude items already in cart)
  const ups = upsellData.filter((p) => !cart.has(p.id)).slice(0, 3);
  const upWrap = $('[data-upsell]')!;
  upWrap.hidden = ups.length === 0;
  $('[data-upsell-list]')!.innerHTML = ups
    .map(
      (p) => `
      <li>
        <img src="${imgUrl(p.i)}" alt="" width="48" height="56" loading="lazy">
        <div><a href="${p.u}">${esc(p.t)}</a><small>${money(p.p)}</small></div>
        <button type="button" data-add='${esc(JSON.stringify(p))}' aria-label="Додати ${esc(p.t)} у кошик">${ICON.plus}</button>
      </li>`,
    )
    .join('');
}

/* ============================================================
   Global click delegation
   ============================================================ */
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;

  const add = t.closest<HTMLElement>('[data-add]');
  if (add) {
    e.preventDefault();
    // an "У кошику" button opens the cart instead of adding again
    if (add.classList.contains('btn') && add.classList.contains('in-cart')) {
      openDialog('cart');
      return;
    }
    const p: CP = JSON.parse(add.dataset.add!);
    const qtyInput = add.dataset.qtyFrom ? $<HTMLInputElement>(add.dataset.qtyFrom) : null;
    const q = Math.max(1, Number(qtyInput?.value || 1));
    cart.add(p, q);
    add.classList.add('is-added');
    setTimeout(() => add.classList.remove('is-added'), 1400);
    $$('.hdr__cart').forEach((c) => {
      c.classList.remove('bump');
      void c.offsetWidth;
      c.classList.add('bump');
    });
    if (dialogs.cart?.open) renderCart();
    else
      toast(
        `<img src="${imgUrl(p.i)}" alt=""><span>Додано в кошик${q > 1 ? ` (${q} шт)` : ''}<br><small style="opacity:.7;font-weight:500">${esc(p.t)}</small></span><a href="#" data-open="cart">Кошик</a>`,
      );
    return;
  }

  const favBtn = t.closest<HTMLElement>('[data-fav]');
  if (favBtn) {
    e.preventDefault();
    const p: CP = JSON.parse(favBtn.dataset.fav!);
    const on = fav.toggle(p);
    if (on) toast(`${ICON.check}<span>Додано в обране</span><a href="${url('/favorites/')}">Переглянути</a>`, 2400);
    return;
  }

  const opener = t.closest<HTMLElement>('[data-open]');
  if (opener) {
    e.preventDefault();
    openDialog(opener.dataset.open!);
    return;
  }

  const closer = t.closest<HTMLElement>('[data-close]');
  if (closer) {
    closer.closest('dialog')?.close();
    return;
  }

  const qb = t.closest<HTMLElement>('[data-quickbuy]');
  if (qb) {
    const p: CP = JSON.parse(qb.dataset.quickbuy!);
    const d = dialogs.quickbuy!;
    $('[data-qb-product]', d)!.innerHTML = `<div><img src="${imgUrl(p.i)}" alt=""><div><strong>${esc(p.t)}</strong><span>${money(p.p)}</span></div></div>`;
    $<HTMLInputElement>('input[name="product"]', d)!.value = JSON.stringify({ id: p.id, title: p.t, price: p.p });
    openDialog('quickbuy');
    return;
  }

  const rm = t.closest<HTMLElement>('[data-remove]');
  if (rm) {
    cart.remove(Number(rm.dataset.remove));
    return;
  }

  const step = t.closest<HTMLElement>('[data-step]');
  if (step) {
    const wrap = step.closest<HTMLElement>('[data-qty]')!;
    const input = $<HTMLInputElement>('input', wrap)!;
    const next = Number(input.value || 1) + Number(step.dataset.step);
    if (wrap.dataset.id) cart.set(Number(wrap.dataset.id), next);
    else {
      input.value = String(Math.min(99, Math.max(1, next)));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }

  // close popovers on outside click
  if (!t.closest('[data-mega], [data-mega-toggle]')) toggleMega(false);
  if (!t.closest('.hdr__phone')) togglePhone(false);
  if (!t.closest('[data-search]')) closeSearchResults();
});

document.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  const wrap = input.closest<HTMLElement>('[data-qty]');
  if (wrap?.dataset.id) cart.set(Number(wrap.dataset.id), Math.max(1, Number(input.value || 1)));
});

/* ============================================================
   Forms (callback, quick buy) + phone mask
   ============================================================ */
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.matches('[data-phone]')) {
    const ie = e as InputEvent;
    if (ie.inputType?.startsWith('delete') && el.value.replace(/\D/g, '').length <= 3) {
      el.value = '';
      return;
    }
    formatPhoneInput(el);
    el.removeAttribute('aria-invalid');
    const err = el.parentElement?.querySelector<HTMLElement>('[data-error]');
    if (err) err.hidden = true;
  }
});
document.addEventListener(
  'focusin',
  (e) => {
    const el = e.target as HTMLInputElement;
    if (el.matches?.('[data-phone]') && !el.value) el.value = '+380 ';
  },
  true,
);
document.addEventListener(
  'focusout',
  (e) => {
    const el = e.target as HTMLInputElement;
    if (el.matches?.('[data-phone]') && el.value.replace(/\D/g, '').length <= 3) el.value = '';
  },
  true,
);

$$<HTMLFormElement>('form[data-form]').forEach((form) => {
  if (form.dataset.form === 'checkout' || form.dataset.form === 'review') return; // handled by page scripts
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const phoneInput = $<HTMLInputElement>('[data-phone]', form)!;
    const phone = normalizePhone(String(fd.get('phone') || ''));
    if (!phone) {
      phoneInput.setAttribute('aria-invalid', 'true');
      $('[data-error="phone"]', form)!.hidden = false;
      phoneInput.focus();
      return;
    }
    const btn = $<HTMLButtonElement>('button[type="submit"]', form)!;
    btn.disabled = true;
    const data: Record<string, unknown> = Object.fromEntries(fd.entries());
    data.phone = phone;
    const ok = await submitForm(form.dataset.form!, data);
    btn.disabled = false;
    if (ok) {
      form.reset();
      form.hidden = true;
      const done = form.parentElement?.querySelector<HTMLElement>('[data-done]');
      if (done) done.hidden = false;
    } else {
      toast(`${ICON.info}<span>Не вдалося надіслати. Зателефонуйте нам, будь ласка.</span>`, 4000);
    }
  });
});

/* ============================================================
   Header: sticky, compact, mega menu, phone popover
   ============================================================ */
const header = $('[data-header]');
let lastY = window.scrollY;
let ticking = false;
function onScroll() {
  const y = window.scrollY;
  if (header) {
    header.classList.toggle('is-stuck', y > 8);
    const megaOpen = !$('[data-mega]')?.hidden;
    if (!megaOpen) {
      if (y > 260 && y > lastY + 4) header.classList.add('is-compact');
      else if (y < lastY - 4 || y < 120) header.classList.remove('is-compact');
    }
  }
  lastY = y;
  ticking = false;
}
window.addEventListener(
  'scroll',
  () => {
    if (!ticking) {
      requestAnimationFrame(onScroll);
      ticking = true;
    }
  },
  { passive: true },
);

const megaBtn = $('[data-mega-toggle]');
const mega = $('[data-mega]');
function toggleMega(force?: boolean) {
  if (!mega || !megaBtn) return;
  const open = force ?? mega.hidden;
  mega.hidden = !open;
  megaBtn.setAttribute('aria-expanded', String(open));
  if (open) header?.classList.remove('is-compact');
}
megaBtn?.addEventListener('click', () => toggleMega());

const phoneBtn = $('[data-phone-toggle]');
const phonePop = $('#phone-pop');
function togglePhone(force?: boolean) {
  if (!phonePop || !phoneBtn) return;
  const open = force ?? phonePop.hidden;
  phonePop.hidden = !open;
  phoneBtn.setAttribute('aria-expanded', String(open));
}
phoneBtn?.addEventListener('click', () => togglePhone());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    toggleMega(false);
    togglePhone(false);
    closeSearchResults();
    $('.hdr__search')?.classList.remove('is-open');
  }
  const tag = (e.target as HTMLElement).tagName;
  if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
    e.preventDefault();
    openSearch();
  }
});

/* ============================================================
   Instant search
   ============================================================ */
interface Idx extends CP {
  k: string; // search haystack
  cn: string; // category name
}
let index: Idx[] | null = null;
let indexPromise: Promise<Idx[]> | null = null;
const loadIndex = () =>
  (indexPromise ??= fetch(url('/search-index.json'))
    .then((r) => r.json())
    .then((d: Idx[]) => (index = d)));

export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’'ʼ`"«»]/g, '')
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();

export function searchProducts(q: string, list: Idx[]) {
  const terms = norm(q).split(' ').filter(Boolean);
  if (!terms.length) return [];
  return list
    .map((p) => {
      let score = 0;
      const title = norm(p.t);
      for (const term of terms) {
        const stem = term.length > 4 ? term.slice(0, -1) : term; // crude stemming: «кальмари» → «кальмар»
        if (title.startsWith(stem)) score += 6;
        else if (new RegExp(`(^|\\s)${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(title)) score += 4;
        else if (title.includes(stem)) score += 2;
        else if (p.k.includes(stem)) score += 1;
        else return null;
      }
      if (p.a === 'in_stock') score += 1.5;
      return { p, score };
    })
    .filter(Boolean)
    .sort((a, b) => b!.score - a!.score)
    .map((r) => r!.p);
}

const searchForm = $<HTMLFormElement>('[data-search]');
const searchInput = $<HTMLInputElement>('#q');
const results = $('#search-results');
let active = -1;

function openSearch() {
  searchForm?.classList.add('is-open');
  searchInput?.focus();
  loadIndex();
}
$$('[data-search-open]').forEach((b) => b.addEventListener('click', openSearch));
$('[data-search-close]')?.addEventListener('click', () => {
  searchForm?.classList.remove('is-open');
  closeSearchResults();
});
function closeSearchResults() {
  if (!results) return;
  results.hidden = true;
  searchInput?.setAttribute('aria-expanded', 'false');
  active = -1;
}

async function renderSearch() {
  if (!searchInput || !results) return;
  const q = searchInput.value.trim();
  if (q.length < 2) {
    closeSearchResults();
    return;
  }
  const list = index ?? (await loadIndex());
  const found = searchProducts(q, list);
  const cats = [...new Map(found.map((p) => [p.c, p.cn])).entries()].slice(0, 4);
  const top = found.slice(0, 7);
  active = -1;
  results.innerHTML = found.length
    ? `
      ${cats.length > 1 ? `<div class="sr__cats">${cats.map(([slug, name]) => `<a class="chip" href="${url(`/${slug}/`)}">${esc(name)}</a>`).join('')}</div>` : ''}
      ${top
        .map(
          (p, i) => `
        <a class="sr__item" role="option" id="sr-${i}" href="${p.u}">
          <img src="${imgUrl(p.i)}" alt="" width="44" height="52" loading="lazy">
          <span class="sr__t">${highlight(p.t, q)}<small>${esc(p.cn)}${p.w ? ` · ${esc(p.w)}` : ''}${p.a !== 'in_stock' ? ' · <em>немає в наявності</em>' : ''}</small></span>
          <span class="sr__p">${money(p.p)}</span>
        </a>`,
        )
        .join('')}
      <a class="sr__all" href="${url('/catalog/')}?q=${encodeURIComponent(q)}">Усі результати · ${found.length} ${plural(found.length, 'товар', 'товари', 'товарів')} ${ICON.arrow}</a>`
    : `<div class="sr__empty">${ICON.search}<p>За запитом «${esc(q)}» нічого не знайшли.<br>Спробуйте «кальмар», «джерки» чи «сир».</p></div>`;
  results.hidden = false;
  searchInput.setAttribute('aria-expanded', 'true');
}
function highlight(title: string, q: string) {
  let out = esc(title);
  norm(q)
    .split(' ')
    .filter((t) => t.length > 1)
    .forEach((t) => {
      const stem = t.length > 4 ? t.slice(0, -1) : t;
      out = out.replace(new RegExp(`(${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'i'), '<mark>$1</mark>');
    });
  return out;
}
let debounce: number | undefined;
searchInput?.addEventListener('input', () => {
  clearTimeout(debounce);
  debounce = window.setTimeout(renderSearch, 120);
});
searchInput?.addEventListener('focus', () => {
  loadIndex();
  if (searchInput.value.trim().length >= 2) renderSearch();
});
searchInput?.addEventListener('keydown', (e) => {
  if (!results || results.hidden) return;
  const items = $$<HTMLAnchorElement>('.sr__item, .sr__all', results);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((el, i) => el.classList.toggle('is-active', i === active));
    items[active]?.scrollIntoView({ block: 'nearest' });
    searchInput.setAttribute('aria-activedescendant', items[active]?.id || '');
  } else if (e.key === 'Enter' && active >= 0) {
    e.preventDefault();
    items[active]?.click();
  }
});

/* ============================================================
   Rails (carousel arrows) & reveal-on-scroll
   ============================================================ */
$$('[data-rail-wrap]').forEach((wrap) => {
  const rail = $('.rail', wrap)!;
  const prev = $<HTMLButtonElement>('[data-rail-prev]', wrap);
  const next = $<HTMLButtonElement>('[data-rail-next]', wrap);
  const update = () => {
    if (prev) prev.disabled = rail.scrollLeft < 8;
    if (next) next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
  };
  prev?.addEventListener('click', () => rail.scrollBy({ left: -rail.clientWidth * 0.9, behavior: 'smooth' }));
  next?.addEventListener('click', () => rail.scrollBy({ left: rail.clientWidth * 0.9, behavior: 'smooth' }));
  rail.addEventListener('scroll', update, { passive: true });
  update();
});

if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  $$('.reveal').forEach((el) => io.observe(el));
} else $$('.reveal').forEach((el) => el.classList.add('is-in'));

/* ============================================================
   Boot
   ============================================================ */
function sync() {
  syncCounters();
  syncAddButtons();
  if (dialogs.cart?.open) renderCart();
}
window.addEventListener('cart:change', sync);
window.addEventListener('cart:sync', syncAddButtons);
window.addEventListener('fav:change', () => {
  syncCounters();
  syncFavButtons();
});
syncCounters();
syncFavButtons();
syncAddButtons();
if (location.hash === '#cart') openDialog('cart');
