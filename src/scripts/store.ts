import { url } from '../lib/url';
/** Client-side cart & wishlist persisted in localStorage (synced across tabs). */
export interface CP {
  id: number;
  s: string; // slug
  u: string; // url
  t: string; // title
  p: number; // price
  i: string | null; // image base
  w: string | null; // weight label
  a: string; // availability
  c: string; // category
}
export interface CartItem extends CP {
  q: number;
}

const CART_KEY = 'st-cart-v1';
const FAV_KEY = 'st-fav-v1';

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function persist(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode / quota — keep in memory */
  }
}

export const cart = {
  items: load<CartItem[]>(CART_KEY, []),
  save() {
    persist(CART_KEY, this.items);
    window.dispatchEvent(new CustomEvent('cart:change'));
  },
  /** quantity of a product in the cart (0 when absent) */
  qty(id: number) {
    return this.items.find((i) => i.id === id)?.q ?? 0;
  },
  add(p: CP, q = 1) {
    const it = this.items.find((i) => i.id === p.id);
    if (it) it.q = Math.min(99, it.q + q);
    else this.items.unshift({ ...p, q: Math.min(99, q) });
    this.save();
  },
  set(id: number, q: number) {
    const it = this.items.find((i) => i.id === id);
    if (!it) return;
    if (q <= 0) return this.remove(id);
    it.q = Math.min(99, q);
    this.save();
  },
  remove(id: number) {
    this.items = this.items.filter((i) => i.id !== id);
    this.save();
  },
  clear() {
    this.items = [];
    this.save();
  },
  count() {
    return this.items.reduce((s, i) => s + i.q, 0);
  },
  total() {
    return this.items.reduce((s, i) => s + i.q * i.p, 0);
  },
  has(id: number) {
    return this.items.some((i) => i.id === id);
  },
};

export const fav = {
  items: load<CP[]>(FAV_KEY, []),
  save() {
    persist(FAV_KEY, this.items);
    window.dispatchEvent(new CustomEvent('fav:change'));
  },
  has(id: number) {
    return this.items.some((i) => i.id === id);
  },
  toggle(p: CP) {
    if (this.has(p.id)) this.items = this.items.filter((i) => i.id !== p.id);
    else this.items.unshift(p);
    this.save();
    return this.has(p.id);
  },
};

window.addEventListener('storage', (e) => {
  if (e.key === CART_KEY) {
    cart.items = load<CartItem[]>(CART_KEY, []);
    window.dispatchEvent(new CustomEvent('cart:change'));
  }
  if (e.key === FAV_KEY) {
    fav.items = load<CP[]>(FAV_KEY, []);
    window.dispatchEvent(new CustomEvent('fav:change'));
  }
});

/* ---------- shared helpers ---------- */
export const money = (n: number) => `${n.toLocaleString('uk-UA').replace(/ | /g, ' ')} грн`;
export const imgUrl = (base: string | null, w: 480 | 960 = 480) =>
  url(base ? `/images/products/${base}-${w}.webp` : '/brand/placeholder.webp');
export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const MIN_ORDER = 500;
export const TIERS = [
  { from: 60000, discount: 10 },
  { from: 30000, discount: 7 },
  { from: 10000, discount: 5 },
];
export const tierFor = (sum: number) => TIERS.find((t) => sum >= t.from) ?? null;
export const nextTier = (sum: number) => [...TIERS].reverse().find((t) => sum < t.from) ?? null;

export function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export const ICON = {
  plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
  trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  bag: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg>',
  check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>',
};

/** Stepper markup used in cart drawer & checkout. */
export const stepper = (id: number, q: number) => `
  <div class="qty" data-qty data-id="${id}">
    <button type="button" data-step="-1" aria-label="${q <= 1 ? 'Видалити з кошика' : 'Зменшити кількість'}">${q <= 1 ? ICON.trash : ICON.minus}</button>
    <input type="number" inputmode="numeric" min="1" max="99" value="${q}" aria-label="Кількість" />
    <button type="button" data-step="1" aria-label="Збільшити кількість">${ICON.plus}</button>
  </div>`;

/** Extract the 9-digit Ukrainian national number from any typed/pasted form. */
function nationalDigits(v: string): string {
  let d = v.replace(/\D/g, '');
  if (d.startsWith('380')) d = d.slice(3);
  else if (d.startsWith('80') && d.length >= 11) d = d.slice(2);
  // a pasted full number on top of the "+380 " prefix → strip the duplicate country code
  while (d.length > 9 && (d.startsWith('380') || d.startsWith('0'))) d = d.startsWith('0') ? d.slice(1) : d.slice(3);
  d = d.replace(/^0+/, '');
  return d.slice(0, 9);
}

/** Normalize UA phone → +380XXXXXXXXX, or null when invalid. */
export function normalizePhone(v: string): string | null {
  const d = nationalDigits(v);
  return d.length === 9 ? `+380${d}` : null;
}

/** Live-format phone input as +380 XX XXX XX XX */
export function formatPhoneInput(input: HTMLInputElement) {
  if (!input.value.replace(/\D/g, '')) {
    input.value = '';
    return;
  }
  const p = nationalDigits(input.value);
  let out = '+380';
  if (p.length) out += ' ' + p.slice(0, 2);
  if (p.length > 2) out += ' ' + p.slice(2, 5);
  if (p.length > 5) out += ' ' + p.slice(5, 7);
  if (p.length > 7) out += ' ' + p.slice(7, 9);
  input.value = out;
}

/** POST a form payload to the configured endpoint (demo mode when empty). */
export async function submitForm(type: string, data: Record<string, unknown>): Promise<boolean> {
  const endpoint = (window as any).__ST?.endpoint as string | undefined;
  const payload = { type, ...data, page: location.href, at: new Date().toISOString() };
  if (!endpoint) {
    console.info('[Snack Top] demo mode — form payload:', payload);
    await new Promise((r) => setTimeout(r, 450));
    return true;
  }
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}
