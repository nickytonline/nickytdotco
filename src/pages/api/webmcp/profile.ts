import type { APIRoute } from "astro";
import { site } from "../../../data/site";
import { socialLinks } from "../../../data/socials";
import { buildProfile } from "../../../lib/webmcp/siteData";
import {
  setFixedCdnCacheHeaders,
  UNTIL_DEPLOY_CDN_CACHE_SECONDS,
} from "../../../utils/cdn-cache";

export const prerender = false;

export const GET: APIRoute = () => {
  const response = new Response(
    JSON.stringify(buildProfile(site, socialLinks)),
    { headers: { "Content-Type": "application/json" } }
  );

  setFixedCdnCacheHeaders(response.headers, UNTIL_DEPLOY_CDN_CACHE_SECONDS);

  return response;
};
