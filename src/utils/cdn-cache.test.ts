import { describe, expect, it } from "vitest";
import {
  setFixedCdnCacheHeaders,
  CDN_CACHE_MAX_SECONDS,
  UNTIL_DEPLOY_CDN_CACHE_SECONDS,
  cdnMaxAgeSeconds,
  eventExpiryTimestamp,
  isEventUpcoming,
  isStreamScheduled,
  isTalkUpcoming,
  isUtcMidnight,
  soonestExpiryTimestamp,
  soonestTimestamp,
  streamExpiryTimestamp,
} from "./cdn-cache.ts";

describe("eventExpiryTimestamp", () => {
  it("keeps timed events at that instant, including non-UTC offsets", () => {
    const date = new Date("2026-09-25T15:45:00-03:00");
    expect(isUtcMidnight(date)).toBe(false);
    expect(eventExpiryTimestamp(date)).toBe(date.getTime());
  });

  it("treats UTC midnight as date-only and expires at the next UTC midnight", () => {
    const date = new Date("2026-09-15T00:00:00.000Z");
    expect(isUtcMidnight(date)).toBe(true);
    expect(eventExpiryTimestamp(date)).toBe(
      Date.parse("2026-09-16T00:00:00.000Z")
    );
  });
});

describe("isEventUpcoming", () => {
  it("keeps a date-only event upcoming through that UTC day", () => {
    const date = new Date("2026-09-15T00:00:00.000Z");
    expect(isEventUpcoming(date, Date.parse("2026-09-15T18:00:00.000Z"))).toBe(
      true
    );
    expect(isEventUpcoming(date, Date.parse("2026-09-16T00:00:00.000Z"))).toBe(
      false
    );
  });
});

describe("isTalkUpcoming", () => {
  it("requires the upcoming flag and a future end date", () => {
    const talk = {
      upcoming: true as const,
      date: new Date("2026-09-03T12:00:00.000Z"),
      endDate: new Date("2026-09-04T12:00:00.000Z"),
    };

    expect(isTalkUpcoming(talk, Date.parse("2026-09-04T11:59:00.000Z"))).toBe(
      true
    );
    expect(isTalkUpcoming(talk, Date.parse("2026-09-04T12:00:00.000Z"))).toBe(
      false
    );
  });

  it("ignores a stale upcoming flag after the talk ends", () => {
    expect(
      isTalkUpcoming(
        {
          upcoming: true,
          date: new Date("2026-09-03T12:00:00.000Z"),
          endDate: new Date("2026-09-04T12:00:00.000Z"),
        },
        Date.parse("2026-09-05T18:00:00.000Z")
      )
    ).toBe(false);
  });

  it("is false when the upcoming flag is missing", () => {
    expect(
      isTalkUpcoming(
        { date: new Date("2026-10-01T12:00:00.000Z") },
        Date.parse("2026-09-05T18:00:00.000Z")
      )
    ).toBe(false);
  });
});

describe("cdnMaxAgeSeconds", () => {
  it("caps at one day when the next event is further out", () => {
    const now = Date.parse("2026-01-01T00:00:00.000Z");
    const next = Date.parse("2026-01-10T00:00:00.000Z");
    expect(cdnMaxAgeSeconds(next, now)).toBe(CDN_CACHE_MAX_SECONDS);
  });

  it("uses time until the event when sooner than one day", () => {
    const now = Date.parse("2026-01-01T00:00:00.000Z");
    const next = Date.parse("2026-01-01T02:00:00.000Z");
    expect(cdnMaxAgeSeconds(next, now)).toBe(7200);
  });

  it("is one day when there is no upcoming event", () => {
    expect(cdnMaxAgeSeconds(undefined, 0)).toBe(CDN_CACHE_MAX_SECONDS);
  });
});

describe("soonestExpiryTimestamp", () => {
  it("returns the earliest still-upcoming expiry", () => {
    const now = Date.parse("2026-01-01T00:00:00.000Z");
    expect(
      soonestExpiryTimestamp(
        [
          new Date("2026-01-01T03:00:00.000Z"),
          new Date("2026-01-01T01:00:00.000Z"),
        ],
        now
      )
    ).toBe(Date.parse("2026-01-01T01:00:00.000Z"));
  });
});

describe("isStreamScheduled", () => {
  const start = new Date("2026-12-22T14:30:00-05:00");

  const minutesAfterStart = (minutes: number) =>
    start.getTime() + minutes * 60_000;

  it("keeps a stream listed while it is live, then drops it", () => {
    expect(isStreamScheduled(start, minutesAfterStart(-1))).toBe(true);
    expect(isStreamScheduled(start, minutesAfterStart(60))).toBe(true);
    expect(isStreamScheduled(start, minutesAfterStart(120))).toBe(false);
  });

  it("expires a page when its next stream has aired", () => {
    const now = minutesAfterStart(-60);

    const next = soonestTimestamp(
      [
        streamExpiryTimestamp(new Date("2026-12-30T14:30:00-05:00")),
        streamExpiryTimestamp(start),
      ],
      now
    );

    expect(cdnMaxAgeSeconds(next, now)).toBe(3 * 60 * 60);
  });
});

describe("UNTIL_DEPLOY_CDN_CACHE_SECONDS", () => {
  it("is a one-year TTL purged on the next deploy", () => {
    expect(UNTIL_DEPLOY_CDN_CACHE_SECONDS).toBe(31_536_000);
  });
});

describe("setFixedCdnCacheHeaders", () => {
  it("shares one stored copy and serves it stale while refreshing", () => {
    const headers = new Headers();
    setFixedCdnCacheHeaders(headers, 600);

    expect(headers.get("Netlify-CDN-Cache-Control")).toBe(
      "public, durable, max-age=600, stale-while-revalidate=300"
    );
  });
});
