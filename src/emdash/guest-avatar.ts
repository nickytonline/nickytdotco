/**
 * Hosts that serve profile pictures for the socials guests link to. LinkedIn is
 * left out on purpose: its image URLs are signed and expire.
 */
export const GUEST_AVATAR_HOSTS = [
  "pbs.twimg.com",
  "cdn.bsky.app",
  "avatars.githubusercontent.com",
  "yt3.googleusercontent.com",
  "yt3.ggpht.com",
  "static-cdn.jtvnw.net",
];

const EMDASH_MEDIA_PATH = "/_emdash/api/media/file/";

/**
 * The avatar URL if the image component can load it, otherwise undefined so the
 * page shows the default avatar.
 */
export function getGuestAvatarUrl(
  value: string | null | undefined
): string | undefined {
  const candidate = value?.trim();

  if (!candidate) return undefined;

  if (candidate.startsWith(EMDASH_MEDIA_PATH)) return candidate;

  if (!URL.canParse(candidate)) return undefined;

  const { protocol, hostname, href } = new URL(candidate);

  return protocol === "https:" && GUEST_AVATAR_HOSTS.includes(hostname)
    ? href
    : undefined;
}
