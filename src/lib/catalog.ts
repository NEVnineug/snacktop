import { url } from './url';
import productsRaw from '../data/products.json';
import categoriesRaw from '../data/categories.json';
import storeReviewsRaw from '../data/reviews.json';
import homeRaw from '../data/home.json';
import imageSizes from '../data/image-sizes.json';

export type Availability = 'in_stock' | 'expected' | 'out_of_stock';
export type Badge = 'hit' | 'new' | 'gift';

export interface DescBlock {
  type: 'p' | 'outro' | 'list';
  text?: string;
  title?: string;
  items?: { name: string; qty: string }[];
}

export interface Review {
  name: string;
  date: string;
  rating: number | null;
  text: string;
}

export interface Product {
  id: number;
  slug: string;
  legacyUrl: string;
  title: string;
  sku: string;
  price: number;
  oldPrice: number | null;
  availability: Availability;
  category: string;
  subcategory: string | null;
  categories: string[];
  badges: Badge[];
  weight: { grams: number | null; label: string | null; approx: boolean; fromContents?: boolean };
  pricePerKg: number | null;
  images: string[];
  positions: number;
  description: { lead: string | null; blocks: DescBlock[]; tip: string | null; mass: string | null };
  rating: number | null;
  reviewCount: number;
  reviews: Review[];
  popularity: number;
}

export interface Category {
  slug: string;
  name: string;
  tagline: string;
  icon: string;
  count: number;
  minPrice: number;
  cover: string;
  subcategories: { slug: string; name: string; count: number }[];
}

export const products = productsRaw as unknown as Product[];
export const categories = categoriesRaw as Category[];
export const storeReviews = storeReviewsRaw as Review[];

const bySlug = new Map(products.map((p) => [p.slug, p]));
const byLegacy = new Map(products.map((p) => [p.legacyUrl.replace(/^\/|\/$/g, ''), p]));

export const getProduct = (slug: string) => bySlug.get(slug) ?? byLegacy.get(slug);
export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);

/** URL path for a product — identical to the legacy shop URL to keep SEO. */
export const productPath = (p: Product) => p.legacyUrl;
export const productUrl = (p: Product) => url(p.legacyUrl);
export const categoryUrl = (slug: string) => url(`/${slug}/`);

export const inCategory = (slug: string) =>
  products.filter((p) => p.categories.includes(slug) || p.subcategory === slug);

export const sortForShelf = (list: Product[]) =>
  [...list].sort((a, b) => availRank(a) - availRank(b) || a.popularity - b.popularity);

const availRank = (p: Product) => (p.availability === 'in_stock' ? 0 : p.availability === 'expected' ? 1 : 2);

export const homeHits = (homeRaw.hits as string[]).map((s) => getProduct(s)!).filter(Boolean);
export const homeNew = (homeRaw.new as string[]).map((s) => getProduct(s)!).filter(Boolean);

/* ---------- images ---------- */
const sizes = imageSizes as unknown as Record<string, [number, number]>;
export function img(base: string, w: 480 | 960 = 480) {
  return url(`/images/products/${base}-${w}.webp`);
}
export function imgSize(base: string, w: 480 | 960 = 480): [number, number] {
  const s = sizes[base] ?? [960, 1166];
  return w === 960 ? s : [Math.round(s[0] / 2), Math.round(s[1] / 2)];
}
export const srcset = (base: string) => `${img(base, 480)} 480w, ${img(base, 960)} 960w`;

/* ---------- formatting ---------- */
export const formatPrice = (n: number) => n.toLocaleString('uk-UA').replace(/ | /g, ' ');
export const uah = (n: number) => `${formatPrice(n)} грн`;

export function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
export const productsWord = (n: number) => `${n} ${plural(n, 'товар', 'товари', 'товарів')}`;
export const reviewsWord = (n: number) => `${n} ${plural(n, 'відгук', 'відгуки', 'відгуків')}`;

export const availabilityLabel: Record<Availability, string> = {
  in_stock: 'В наявності',
  expected: 'Очікується',
  out_of_stock: 'Немає в наявності',
};
export const badgeLabel: Record<Badge, string> = { hit: 'Хіт', new: 'Новинка', gift: '+ Подарунок' };

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

/* ---------- aggregate stats (used for social proof) ---------- */
export const allProductReviews = products
  .flatMap((p) => p.reviews.map((r) => ({ ...r, product: p })))
  .sort((a, b) => +new Date(b.date) - +new Date(a.date));

const rated = allProductReviews.filter((r) => r.rating);
export const stats = {
  products: products.length,
  inStock: products.filter((p) => p.availability === 'in_stock').length,
  reviews: allProductReviews.length,
  avgRating: Math.round((rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length) * 10) / 10,
  minPrice: Math.min(...products.map((p) => p.price)),
};

/** Compact client payload for cart / wishlist / search. */
export const toClient = (p: Product) => ({
  id: p.id,
  s: p.slug,
  u: productUrl(p),
  t: p.title,
  p: p.price,
  i: p.images[0] ?? null,
  w: p.weight.label,
  a: p.availability,
  c: p.category,
});
export type ClientProduct = ReturnType<typeof toClient>;
