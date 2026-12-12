import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { selectTalks } from "../../../lib/webmcp/siteData";
import {
  setFixedCdnCacheHeaders,
  UNTIL_DEPLOY_CDN_CACHE_SECONDS,
} from "../../../utils/cdn-cache";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const params = url.searchParams;
  const year = Number(params.get("year"));
  const limit = Number(params.get("limit"));

  const result = selectTalks(
    await getCollection("talks"),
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

  setFixedCdnCacheHeaders(response.headers, UNTIL_DEPLOY_CDN_CACHE_SECONDS);

  return response;
};
