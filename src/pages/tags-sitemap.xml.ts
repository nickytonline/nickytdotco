import type { APIContext } from "astro";
import { getBlogListing } from "../emdash/blog";
import { getTalkListing } from "../emdash/talks";
import { renderTagSitemap } from "../emdash/sitemap";
import {
  cacheRenderedContent,
  combineCacheHints,
  CONTENT_CACHE_MAX_AGE_SECONDS,
} from "../utils/route-cache";
import { curatedTagSlugs, normalizeTagSlug } from "../utils/tag-taxonomy";

export const prerender = false;

export async function GET(context: APIContext) {
  const site = context.site ?? new URL("https://www.nickyt.co");

  const [talkListing, blogListing] = await Promise.all([
    getTalkListing(),
    getBlogListing(),
  ]);

  // Only curated tags that have at least one talk or post get a sitemap entry.
  const tagsWithContent = [
    ...talkListing.talks.flatMap((talk) => talk.data.tags),
    ...blogListing.posts.flatMap((post) => post.data.tags ?? []),
  ].filter((tag) => curatedTagSlugs.has(normalizeTagSlug(tag)));

  const response = new Response(renderTagSitemap(tagsWithContent, site), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });

  cacheRenderedContent(
    response.headers,
    context.cache,
    combineCacheHints(talkListing.cacheHint, blogListing.cacheHint),
    CONTENT_CACHE_MAX_AGE_SECONDS
  );

  return response;
}
