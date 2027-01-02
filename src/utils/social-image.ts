import site from "../data/site";
import { signSocialImage } from "../lib/social-card-signature";

export const SOCIAL_IMAGE_WIDTH = 1200;
export const SOCIAL_IMAGE_HEIGHT = 630;
export const SOCIAL_IMAGE_TITLE_LIMIT = 240;
export const SOCIAL_IMAGE_SECTION_LIMIT = 40;

const sections = new Map([
  ["blog", "Blog"],
  ["talks", "Talks"],
  ["speaking", "Speaking"],
  ["watch", "Watch"],
  ["videos", "Watch"],
  ["guests", "Guests"],
  ["tags", "Topics"],
  ["projects", "Projects"],
  ["newsletter", "Newsletter"],
  ["about", "About"],
  ["socials", "Socials"],
  ["uses", "Uses"],
  ["mcp", "MCP"],
  ["zero-trust-security", "Zero Trust Security"],
]);

export function normalizeSocialText(text: string, limit: number): string {
  const characters = Array.from(text.replace(/\s+/g, " ").trim());

  if (characters.length <= limit) return characters.join("");

  return `${characters
    .slice(0, limit - 1)
    .join("")
    .trimEnd()}…`;
}

/** Titles in the URL keep cards current when CMS content is renamed. */
export function socialImageUrl(
  title: string,
  pathname: string,
  secret: string
): string {
  const url = new URL("/og.png", site.url);
  const section = sections.get(pathname.split("/")[1]) ?? "Nick Taylor";
  const displayTitle = title.replace(/\s+\|\s+Nick Taylor(?:'s .*)?$/, "");

  // Bump this when changing the design to refresh social crawler caches.
  url.searchParams.set("v", "2");
  url.searchParams.set(
    "title",
    normalizeSocialText(displayTitle, SOCIAL_IMAGE_TITLE_LIMIT) || site.name
  );
  url.searchParams.set("section", section);
  url.searchParams.set("sig", signSocialImage(url.searchParams, secret));

  return url.href;
}
