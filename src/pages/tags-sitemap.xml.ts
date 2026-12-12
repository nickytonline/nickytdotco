import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { getBlogListing } from "../emdash/blog";
import { normalizeTagSlug, renderTagSitemap } from "../emdash/sitemap";
import {
  cacheRenderedContent,
  CONTENT_CACHE_MAX_AGE_SECONDS,
} from "../utils/route-cache";
import { curatedTagSlugs } from "../utils/tag-taxonomy";

export const prerender = false;

export async function GET(context: APIContext) {
  const site = context.site ?? new URL("https://www.nickyt.co");
  const talks = await getCollection("talks");
  const { posts, cacheHint } = await getBlogListing();

  // Only curated tags that have at least one talk or post get a sitemap entry.
  const tagsWithContent = [
    ...talks.flatMap((talk) => talk.data.tags ?? []),
    ...posts.flatMap((post) => post.data.tags ?? []),
  ].filter((tag) => curatedTagSlugs.has(normalizeTagSlug(tag)));

  const response = new Response(renderTagSitemap(tagsWithContent, site), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });

  cacheRenderedContent(
    response.headers,
    context.cache,
    cacheHint,
    CONTENT_CACHE_MAX_AGE_SECONDS
  );

  return response;
}
