/**
 * Query parameters that change what a public page renders. EmDash reads both
 * to show drafts. Everything else (utm_*, ref, fbclid…) shares one cache
 * entry. Netlify's default is a separate entry per query string.
 */
const PAGE_QUERY_KEYS = ["_preview", "_edit"];

const OWN_CACHE_KEY_PREFIXES = ["/_emdash", "/api/", "/_image", "/_server"];

/** Give public pages one cache entry per path, whatever the tracking query. */
export function setPageCacheKey(pathname: string, headers: Headers): void {
  if (headers.has("Netlify-Vary")) return;

  if (OWN_CACHE_KEY_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return;
  }

  headers.set("Netlify-Vary", `query=${PAGE_QUERY_KEYS.join("|")}`);
}
