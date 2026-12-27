import type { APIRoute } from "astro";
import { getTalkListing } from "../../../emdash/talks";
import { selectTalks } from "../../../lib/webmcp/siteData";
import {
  cacheRenderedContent,
  CONTENT_CACHE_MAX_AGE_SECONDS,
  EXPIRING_CACHE_SWR_SECONDS,
} from "../../../utils/route-cache";

export const prerender = false;

export const GET: APIRoute = async ({ url, cache }) => {
  const params = url.searchParams;
  const year = Number(params.get("year"));
  const limit = Number(params.get("limit"));

  const { talks, cacheHint } = await getTalkListing();

  const result = selectTalks(
    talks,
    {
      topic: params.get("topic") ?? undefined,
      year: params.has("year") && Number.isInteger(year) ? year : undefined,
      limit: params.has("limit") && Number.isFinite(limit) ? limit : undefined,
    },
    url.origin
  );

  const response = new Response(JSON.stringify(result), {
    headers: { "Content-Type": "application/json" },
  });

  cacheRenderedContent(
    response.headers,
    cache,
    cacheHint,
    CONTENT_CACHE_MAX_AGE_SECONDS,
    EXPIRING_CACHE_SWR_SECONDS
  );

  return response;
};
