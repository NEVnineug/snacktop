import type { APIRoute } from 'astro';
import { url } from '../lib/url';

export const GET: APIRoute = () =>
  new Response(
    JSON.stringify(
      {
        name: 'Snack Top — закуски до пива',
        short_name: 'Snack Top',
        start_url: url('/'),
        scope: url('/'),
        display: 'standalone',
        background_color: '#f7f3ec',
        theme_color: '#133a51',
        icons: [
          { src: url('/apple-touch-icon.png'), sizes: '180x180', type: 'image/png' },
          { src: url('/brand/icon-512.png'), sizes: '512x512', type: 'image/png' },
        ],
      },
      null,
      2,
    ),
    { headers: { 'Content-Type': 'application/manifest+json' } },
  );
