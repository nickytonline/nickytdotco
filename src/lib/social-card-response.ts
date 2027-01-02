import { Buffer } from "node:buffer";
import type { APIRoute } from "astro";
import fallbackImage from "../assets/social-card-fallback.png?inline";
import type { renderSocialCard } from "./social-card";
import { verifySocialImage } from "./social-card-signature";
import {
  normalizeSocialText,
  SOCIAL_IMAGE_SECTION_LIMIT,
  SOCIAL_IMAGE_TITLE_LIMIT,
} from "../utils/social-image";

// Pre-rendered and bundled: the error path needs no fonts, renderer or fetch.
const fallback = new Uint8Array(
  Buffer.from(fallbackImage.slice(fallbackImage.indexOf(",") + 1), "base64")
);

async function render(title: string, section: string) {
  // Import inside the request so initialization failures also get a fallback.
  const { renderSocialCard } = await import("./social-card");

  return renderSocialCard(title, section);
}

function validRequest(url: URL): boolean {
  // Bound work before normalization, font shaping or rendering. The allowance
  // covers percent-encoded Unicode in the maximum title and section lengths.
  if (url.search.length > 4096) return false;

  for (const [key, limit] of [
    ["title", SOCIAL_IMAGE_TITLE_LIMIT],
    ["section", SOCIAL_IMAGE_SECTION_LIMIT],
    ["v", 16],
    ["sig", 128],
  ] as const) {
    const values = url.searchParams.getAll(key);

    // Avoid disagreement between CDN cache keys and first-value query parsing.
    if (values.length > 1 || Array.from(values[0] ?? "").length > limit) {
      return false;
    }
  }

  return true;
}

export function createSocialCardHandler(
  secret: string,
  renderer: typeof renderSocialCard = render
): APIRoute {
  return async ({ url }) => {
    if (!validRequest(url)) {
      return new Response("Invalid social card parameters", {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
          "Netlify-CDN-Cache-Control": "no-store",
          "Content-Type": "text/plain; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (!verifySocialImage(url.searchParams, secret)) {
      return new Response("Invalid social card signature", {
        status: 403,
        headers: {
          "Cache-Control": "no-store",
          "Netlify-CDN-Cache-Control": "no-store",
          "Content-Type": "text/plain; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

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

    let image = fallback;
    let isFallback = false;

    try {
      image = await renderer(title, section);
    } catch (error) {
      isFallback = true;
      console.error(
        "[social-card] Rendering failed; serving branded fallback.",
        error
      );
    }

    return new Response(image, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": isFallback
          ? "public, max-age=60"
          : "public, max-age=86400",
        "Netlify-CDN-Cache-Control": isFallback
          ? "public, s-maxage=60"
          : "public, durable, s-maxage=31536000",
        // The page middleware otherwise ignores title/section when caching.
        "Netlify-Vary": "query=title|section|v|sig",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
