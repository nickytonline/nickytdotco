import type { APIContext } from "astro";

export async function GET(context: APIContext) {
  const siteUrl = context.site?.toString() || "https://www.nickyt.co";

  // Keep crawlers off EmDash auth/admin URLs (they 401 unauthenticated), while
  // leaving /_emdash/api/media/ crawlable for uploaded images.
  const robotsTxt = `User-agent: *
Allow: /
Disallow: /_emdash/api/auth/
Disallow: /_emdash/admin/
Disallow: /admin

Sitemap: ${new URL("sitemap-index.xml", siteUrl)}`;

  return new Response(robotsTxt, {
    headers: {
      "Content-Type": "text/plain",
    },
  });
}
