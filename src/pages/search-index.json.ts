import type { APIRoute } from 'astro';
import { products, categories, toClient } from '../lib/catalog';

const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
const subName: Record<string, string> = Object.fromEntries(
  categories.flatMap((c) => c.subcategories.map((s) => [s.slug, s.name])),
);

const norm = (s: string) => s.toLowerCase().replace(/[’'ʼ`"«»]/g, '');

export const GET: APIRoute = () => {
  const data = products.map((p) => ({
    ...toClient(p),
    cn: catName[p.category],
    k: norm(
      [p.title, p.sku, ...p.categories.map((c) => catName[c]), p.subcategory ? subName[p.subcategory] : '', p.description.lead ?? '']
        .filter(Boolean)
        .join(' '),
    ),
  }));
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
