/** Client-side filtering / sorting / pagination for catalog & category pages. */
import { plural } from './store';

type Multi = Set<string>;
interface State {
  q: string;
  cat: Multi;
  avail: boolean;
  badge: Multi;
  price: Multi;
  weight: Multi;
  pmin: number | null;
  pmax: number | null;
  sort: string;
  shown: number;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’'ʼ`"«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const inBand = (v: number, band: string) => {
  const [a, b] = band.split('-');
  const lo = Number(a || 0);
  const hi = b ? Number(b) : Infinity;
  return lo === 0 ? v <= hi : v > lo && v <= hi;
};
export function initCatalog() {
  const root = document.querySelector<HTMLElement>('[data-catalog]');
  if (!root) return;
  const PAGE = Number(root.dataset.page || 24);
  const grid = root.querySelector<HTMLElement>('[data-grid]')!;
  const cells = [...grid.querySelectorAll<HTMLElement>('[data-cell]')];
  const original = new Map(cells.map((c, i) => [c, i]));
  const data = cells.map((cell) => {
    const card = cell.querySelector<HTMLElement>('[data-product-card]')!;
    return {
      cell,
      price: Number(card.dataset.price),
      ppk: Number(card.dataset.ppk) || Infinity,
      avail: card.dataset.avail!,
      badges: (card.dataset.badges || '').split(' ').filter(Boolean),
      cats: (card.dataset.cats || '').split(' '),
      grams: Number(card.dataset.grams) || 0,
      title: norm(card.dataset.title || ''),
      k: norm(cell.dataset.k || ''),
      pop: Number(card.dataset.pop),
    };
  });

  const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
  const filtersEl = $('[data-filters]')!;
  const scrim = $('[data-scrim]');
  const status = $('[data-status]')!;
  const empty = $('[data-empty]')!;
  const moreWrap = $('[data-more-wrap]')!;
  const moreBtn = $<HTMLButtonElement>('[data-more]')!;
  const sortSel = $<HTMLSelectElement>('[data-sort]')!;
  const pmin = $<HTMLInputElement>('[data-price-min]');
  const pmax = $<HTMLInputElement>('[data-price-max]');
  const searchInput = $<HTMLInputElement>('[data-catalog-search] input');
  const headCount = $('[data-head-count]');

  // ---------- state from URL ----------
  const url = new URL(location.href);
  const set = (k: string) => new Set((url.searchParams.get(k) || '').split(',').filter(Boolean));
  const st: State = {
    q: url.searchParams.get('q') || '',
    cat: set('cat'),
    avail: url.searchParams.get('avail') === '1',
    badge: set('badge'),
    price: set('price'),
    weight: set('w'),
    pmin: url.searchParams.get('pmin') ? Number(url.searchParams.get('pmin')) : null,
    pmax: url.searchParams.get('pmax') ? Number(url.searchParams.get('pmax')) : null,
    sort: url.searchParams.get('sort') || 'pop',
    shown: PAGE,
  };
  if (searchInput) searchInput.value = st.q;
  const headerQ = document.querySelector<HTMLInputElement>('#q');
  if (headerQ && st.q) headerQ.value = st.q;
  sortSel.value = st.sort;
  if (pmin && st.pmin != null) pmin.value = String(st.pmin);
  if (pmax && st.pmax != null) pmax.value = String(st.pmax);

  function writeUrl() {
    const u = new URL(location.href);
    const put = (k: string, v: string | null) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    put('q', st.q.trim() || null);
    put('cat', [...st.cat].join(',') || null);
    put('avail', st.avail ? '1' : null);
    put('badge', [...st.badge].join(',') || null);
    put('price', [...st.price].join(',') || null);
    put('w', [...st.weight].join(',') || null);
    put('pmin', st.pmin != null ? String(st.pmin) : null);
    put('pmax', st.pmax != null ? String(st.pmax) : null);
    put('sort', st.sort !== 'pop' ? st.sort : null);
    history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
  }

  const activeCount = () =>
    st.cat.size +
    (st.avail ? 1 : 0) +
    st.badge.size +
    st.price.size +
    st.weight.size +
    (st.pmin != null || st.pmax != null ? 1 : 0);

  // ---------- core ----------
  function apply(resetPage = true) {
    if (resetPage) st.shown = PAGE;
    const terms = norm(st.q)
      .split(' ')
      .filter(Boolean)
      .map((t) => (t.length > 4 ? t.slice(0, -1) : t));

    const scored = data
      .map((d) => {
        if (st.cat.size && !d.cats.some((c) => st.cat.has(c))) return null;
        if (st.avail && d.avail !== 'in_stock') return null;
        if (st.badge.size && ![...st.badge].some((b) => d.badges.includes(b))) return null;
        if (st.price.size && ![...st.price].some((b) => inBand(d.price, b))) return null;
        if (st.weight.size && (!d.grams || ![...st.weight].some((b) => inBand(d.grams, b)))) return null;
        if (st.pmin != null && d.price < st.pmin) return null;
        if (st.pmax != null && d.price > st.pmax) return null;
        let score = 0;
        for (const t of terms) {
          if (d.title.startsWith(t)) score += 6;
          else if (d.title.includes(' ' + t)) score += 4;
          else if (d.title.includes(t)) score += 2;
          else if (d.k.includes(t)) score += 1;
          else return null;
        }
        return { d, score };
      })
      .filter(Boolean) as { d: (typeof data)[number]; score: number }[];

    const availRank = (a: string) => (a === 'in_stock' ? 0 : a === 'expected' ? 1 : 2);
    const cmp: Record<string, (a: (typeof scored)[number], b: (typeof scored)[number]) => number> = {
      pop: (a, b) => b.score - a.score || availRank(a.d.avail) - availRank(b.d.avail) || original.get(a.d.cell)! - original.get(b.d.cell)!,
      cheap: (a, b) => availRank(a.d.avail) - availRank(b.d.avail) || a.d.price - b.d.price,
      exp: (a, b) => availRank(a.d.avail) - availRank(b.d.avail) || b.d.price - a.d.price,
      ppk: (a, b) => availRank(a.d.avail) - availRank(b.d.avail) || a.d.ppk - b.d.ppk,
      new: (a, b) =>
        Number(b.d.badges.includes('new')) - Number(a.d.badges.includes('new')) ||
        availRank(a.d.avail) - availRank(b.d.avail) ||
        a.d.pop - b.d.pop,
      name: (a, b) => a.d.title.localeCompare(b.d.title, 'uk'),
    };
    scored.sort(cmp[st.sort] ?? cmp.pop);

    const visible = new Set(scored.map((s) => s.d.cell));
    const frag = document.createDocumentFragment();
    scored.forEach((s, i) => {
      s.d.cell.hidden = i >= st.shown;
      frag.append(s.d.cell);
    });
    data.forEach((d) => {
      if (!visible.has(d.cell)) {
        d.cell.hidden = true;
        frag.append(d.cell);
      }
    });
    grid.append(frag);

    const n = scored.length;
    const shown = Math.min(n, st.shown);
    empty.hidden = n > 0;
    moreWrap.hidden = n <= st.shown;
    $('[data-more-txt]')!.textContent = `Показано ${shown} з ${n}`;
    $<HTMLElement>('[data-more-bar]')!.style.width = `${(shown / Math.max(1, n)) * 100}%`;
    moreBtn.textContent = `Показати ще ${Math.min(PAGE, n - shown)}`;

    const word = `${n} ${plural(n, 'товар', 'товари', 'товарів')}`;
    const filtered = activeCount() > 0 || st.q;
    status.textContent = filtered ? (st.q ? `За запитом «${st.q}» знайдено ${word}` : `Знайдено ${word}`) : '';
    if (headCount) headCount.textContent = word;
    const applyBtn = $('[data-apply]');
    if (applyBtn) applyBtn.textContent = n ? `Показати ${word}` : 'Нічого не знайдено';

    syncControls();
    writeUrl();
  }

  function syncControls() {
    $$<HTMLButtonElement>('[data-filter]').forEach((b) => {
      const k = b.dataset.filter!;
      const v = b.dataset.value!;
      const on =
        k === 'avail' ? st.avail : k === 'cat' ? st.cat.has(v) : k === 'badge' ? st.badge.has(v) : k === 'price' ? st.price.has(v) : st.weight.has(v);
      b.setAttribute('aria-pressed', String(on));
    });
    const priceLabel =
      st.pmin != null || st.pmax != null
        ? `${st.pmin ?? 0}–${st.pmax ?? '∞'}`
        : st.price.size
          ? `· ${st.price.size}`
          : '';
    const pv = $('[data-drop-val="price"]');
    if (pv) {
      pv.textContent = priceLabel;
      pv.closest('summary')?.classList.toggle('is-active', !!priceLabel);
    }
    const wv = $('[data-drop-val="weight"]');
    if (wv) {
      wv.textContent = st.weight.size ? `· ${st.weight.size}` : '';
      wv.closest('summary')?.classList.toggle('is-active', st.weight.size > 0);
    }
    const n = activeCount();
    const badge = $('[data-filters-n]');
    if (badge) {
      badge.hidden = n === 0;
      badge.textContent = String(n);
    }
    const reset = $('[data-reset]');
    if (reset) reset.hidden = n === 0;
  }

  function reset() {
    st.cat.clear();
    st.badge.clear();
    st.price.clear();
    st.weight.clear();
    st.avail = false;
    st.pmin = st.pmax = null;
    if (pmin) pmin.value = '';
    if (pmax) pmax.value = '';
    apply();
  }

  // ---------- events ----------
  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-filter]');
    if (!b) return;
    const k = b.dataset.filter!;
    const v = b.dataset.value!;
    const toggle = (s: Multi) => (s.has(v) ? s.delete(v) : s.add(v));
    if (k === 'avail') st.avail = !st.avail;
    else if (k === 'cat') toggle(st.cat);
    else if (k === 'badge') toggle(st.badge);
    else if (k === 'price') {
      toggle(st.price);
      st.pmin = st.pmax = null;
      if (pmin) pmin.value = '';
      if (pmax) pmax.value = '';
    } else if (k === 'weight') toggle(st.weight);
    apply();
  });

  let t: number | undefined;
  const onRange = () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      st.pmin = pmin?.value ? Number(pmin.value) : null;
      st.pmax = pmax?.value ? Number(pmax.value) : null;
      if (st.pmin != null || st.pmax != null) st.price.clear();
      apply();
    }, 350);
  };
  pmin?.addEventListener('input', onRange);
  pmax?.addEventListener('input', onRange);

  sortSel.addEventListener('change', () => {
    st.sort = sortSel.value;
    apply();
  });

  searchInput?.addEventListener('input', () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      st.q = searchInput.value;
      apply();
    }, 200);
  });
  searchInput?.closest('form')?.addEventListener('submit', (e) => e.preventDefault());

  moreBtn.addEventListener('click', () => {
    st.shown += PAGE;
    apply(false);
  });

  $$('[data-reset], [data-reset-mobile], [data-reset-empty]').forEach((b) => b.addEventListener('click', reset));

  // dropdowns: close others / on outside click
  const drops = $$<HTMLDetailsElement>('[data-drop]');
  drops.forEach((d) =>
    d.addEventListener('toggle', () => {
      if (d.open) drops.forEach((o) => o !== d && (o.open = false));
    }),
  );
  document.addEventListener('click', (e) => {
    if (!(e.target as HTMLElement).closest('[data-drop]') && !mq.matches) drops.forEach((d) => (d.open = false));
  });

  // mobile sheet
  const mq = matchMedia('(max-width: 899px)');
  const openSheet = () => {
    drops.forEach((d) => (d.open = true));
    filtersEl.classList.add('is-open');
    if (scrim) scrim.hidden = false;
    document.documentElement.style.overflow = 'hidden';
  };
  const closeSheet = () => {
    filtersEl.classList.remove('is-open');
    if (scrim) scrim.hidden = true;
    document.documentElement.style.overflow = '';
    if (!mq.matches) drops.forEach((d) => (d.open = false));
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('[data-filters-open]')?.addEventListener('click', openSheet);
  $$('[data-filters-close]').forEach((b) => b.addEventListener('click', closeSheet));
  scrim?.addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (filtersEl.classList.contains('is-open')) closeSheet();
      drops.forEach((d) => (d.open = false));
    }
  });

  apply(false);
}
