import { Buffer } from "node:buffer";
import type { APIRoute } from "astro";
import fallbackImage from "../assets/social-card-fallback.png?inline";
import type { renderSocialCard } from "./social-card";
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

export function createSocialCardHandler(
  renderer: typeof renderSocialCard = render
): APIRoute {
  return async ({ url }) => {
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
        "Netlify-Vary": "query=title|section|v",
        "X-Content-Type-Options": "nosniff",
      },
    });
  };
}
