import type { APIRoute } from "astro";
import { renderSocialCard } from "../lib/social-card";
import {
  normalizeSocialText,
  SOCIAL_IMAGE_SECTION_LIMIT,
  SOCIAL_IMAGE_TITLE_LIMIT,
} from "../utils/social-image";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const title =
    normalizeSocialText(
      url.searchParams.get("title") || "Nick Taylor",
      SOCIAL_IMAGE_TITLE_LIMIT
    ) || "Nick Taylor";

  const section =
    normalizeSocialText(
      url.searchParams.get("section") || "Nick Taylor",
      SOCIAL_IMAGE_SECTION_LIMIT
    ) || "Nick Taylor";

  const image = await renderSocialCard(title, section);

  return new Response(image, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=31536000",
      // The page middleware otherwise ignores title/section when caching.
      "Netlify-Vary": "query=title|section|v",
      "X-Content-Type-Options": "nosniff",
    },
  });
};
