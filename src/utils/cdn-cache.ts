export const CDN_CACHE_MAX_SECONDS = 86_400;

/** The stream schedule stores start times only, so assume a length. */
const STREAM_LENGTH_MS = 2 * 60 * 60 * 1000;

export const PROJECTS_CACHE_MAX_SECONDS = 259_200;

/** Long CDN TTL for responses that only change on deploy. */
export const UNTIL_DEPLOY_CDN_CACHE_SECONDS = 31_536_000;

export function isUtcMidnight(date: Date): boolean {
  return (
    date.getUTCHours() === 0 &&
    date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  );
}

/**
 * Instant when an event should drop off "upcoming".
 * Timed events expire at that timestamp. Date-only values (UTC midnight)
 * expire at the following UTC midnight so they stay up for that calendar day.
 */
export function eventExpiryTimestamp(date: Date): number {
  if (isUtcMidnight(date)) {
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 1
    );
  }

  return date.getTime();
}

export function isEventUpcoming(
  date: Date,
  nowMs: number = Date.now()
): boolean {
  return eventExpiryTimestamp(date) > nowMs;
}

/** When a stream leaves the schedule: after it has aired, not as it starts. */
export function streamExpiryTimestamp(date: Date): number {
  return isUtcMidnight(date)
    ? eventExpiryTimestamp(date)
    : date.getTime() + STREAM_LENGTH_MS;
}

export function isStreamScheduled(
  date: Date,
  nowMs: number = Date.now()
): boolean {
  return streamExpiryTimestamp(date) > nowMs;
}

/**
 * Talks marked `upcoming: true` stay upcoming only until endDate (or date)
 * expires. Past talks drop the pill even if the frontmatter flag is stale.
 */
export function isTalkUpcoming(
  talk: { upcoming?: boolean; date: Date; endDate?: Date },
  nowMs: number = Date.now()
): boolean {
  return (
    talk.upcoming === true && isEventUpcoming(talk.endDate ?? talk.date, nowMs)
  );
}

export function soonestTimestamp(
  timestamps: number[],
  nowMs: number = Date.now()
): number | undefined {
  const upcoming = timestamps.filter((timestamp) => timestamp > nowMs);

  if (upcoming.length === 0) {
    return undefined;
  }

  return Math.min(...upcoming);
}

export function soonestExpiryTimestamp(
  dates: Date[],
  nowMs: number = Date.now()
): number | undefined {
  return soonestTimestamp(dates.map(eventExpiryTimestamp), nowMs);
}

export function cdnMaxAgeSeconds(
  nextExpiryTimestamp: number | undefined,
  nowMs: number = Date.now()
): number {
  if (nextExpiryTimestamp == null) {
    return CDN_CACHE_MAX_SECONDS;
  }

  return Math.min(
    CDN_CACHE_MAX_SECONDS,
    Math.max(0, Math.floor((nextExpiryTimestamp - nowMs) / 1000))
  );
}

/**
 * How long an expired page can still be served while a new one renders.
 * Short, so an "upcoming" badge does not outlive its event for long.
 */
const STALE_WHILE_REVALIDATE_SECONDS = 300;

/**
 * `durable` shares one copy across every edge node. Without it, each region
 * waits for its own render.
 */
function cdnCacheControl(maxAgeSeconds: number): string {
  return `public, durable, max-age=${maxAgeSeconds}, stale-while-revalidate=${STALE_WHILE_REVALIDATE_SECONDS}`;
}

export function setCdnCacheHeaders(
  headers: Headers,
  nextExpiryTimestamp: number | undefined,
  nowMs: number = Date.now()
): void {
  const maxAge = cdnMaxAgeSeconds(nextExpiryTimestamp, nowMs);
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  headers.set("Netlify-CDN-Cache-Control", cdnCacheControl(maxAge));
}

export function setFixedCdnCacheHeaders(
  headers: Headers,
  maxAgeSeconds: number
): void {
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  headers.set("Netlify-CDN-Cache-Control", cdnCacheControl(maxAgeSeconds));
}
