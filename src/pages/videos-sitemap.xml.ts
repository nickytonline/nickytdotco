import { getLiveCollection } from "astro:content";
import type { APIContext } from "astro";
import { renderVideoSitemap } from "../emdash/sitemap";
import {
  cacheRenderedContent,
  CONTENT_CACHE_MAX_AGE_SECONDS,
} from "../utils/route-cache";

export const prerender = false;

export async function GET(context: APIContext) {
  const site = context.site ?? new URL("https://www.nickyt.co");
  const result = await getLiveCollection("streamVideos");

  if (result.error) {
    console.error("Error loading stream videos for sitemap:", result.error);

    return new Response("Stream videos are unavailable.", { status: 503 });
  }

  const response = new Response(
    renderVideoSitemap(result.entries ?? [], site),
    {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
      },
    }
  );

  cacheRenderedContent(
    response.headers,
    context.cache,
    result.cacheHint,
    CONTENT_CACHE_MAX_AGE_SECONDS
  );

  return response;
}
