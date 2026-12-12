import type { APIRoute } from "astro";
import { curatedProjects } from "../../../data/curated-projects";
import { enrichCuratedProjects } from "../../../lib/github/enrichCuratedProjects";
import { toProjectSummaries } from "../../../lib/webmcp/siteData";
import {
  PROJECTS_CACHE_MAX_SECONDS,
  setFixedCdnCacheHeaders,
} from "../../../utils/cdn-cache";

export const prerender = false;

export const GET: APIRoute = async () => {
  const projects = await enrichCuratedProjects(curatedProjects);

  const response = new Response(
    JSON.stringify({ projects: toProjectSummaries(projects) }),
    { headers: { "Content-Type": "application/json" } }
  );

  setFixedCdnCacheHeaders(response.headers, PROJECTS_CACHE_MAX_SECONDS);

  return response;
};
