/**
 * Base-path helpers. The site can be served from the domain root (snacktop.com.ua)
 * or from a sub-path such as GitHub Pages' /snacktop/. Set BASE_PATH at build time.
 */
const raw = import.meta.env.BASE_URL || '/';
/** '' at the root, '/snacktop' on a sub-path */
export const BASE = raw.endsWith('/') ? raw.slice(0, -1) : raw;

/** Prefix a root-relative path with the base path (idempotent; other URLs untouched). */
export function url(path: string): string {
  if (!BASE || !path.startsWith('/') || path.startsWith('//')) return path;
  if (path === BASE || path.startsWith(BASE + '/')) return path;
  return BASE + path;
}

/** Remove the base path from a pathname (for active-link checks and canonical URLs). */
export function stripBase(pathname: string): string {
  if (BASE && (pathname === BASE || pathname.startsWith(BASE + '/'))) return pathname.slice(BASE.length) || '/';
  return pathname;
}
