import { normalizeTagSlug } from "../utils/tag-taxonomy.ts";

/** EmDash has no tag pages to list, so the site renders this one itself. */
export function renderTagSitemap(tags: Iterable<string>, site: URL): string {
  const slugs = new Set<string>();

  for (const tag of tags) {
    const slug = normalizeTagSlug(tag);

    if (slug.length > 0) slugs.add(slug);
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[...slugs]
      .sort()
      .map(
        (slug) =>
          `  <url><loc>${new URL(`/tags/${encodeURIComponent(slug)}/`, site).href}</loc></url>`
      ),
    "</urlset>",
    "",
  ].join("\n");
}
