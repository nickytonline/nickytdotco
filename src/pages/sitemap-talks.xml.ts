import type { APIContext } from "astro";
import { getTalkListing } from "../emdash/talks";
import { renderTalkSitemap } from "../emdash/sitemap";
import {
  cacheRenderedContent,
  CONTENT_CACHE_MAX_AGE_SECONDS,
} from "../utils/route-cache";

export const prerender = false;

export async function GET(context: APIContext) {
  const site = context.site ?? new URL("https://www.nickyt.co");
  const { talks, cacheHint } = await getTalkListing();
  const body = renderTalkSitemap(talks, site);

  const response = new Response(body, {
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
