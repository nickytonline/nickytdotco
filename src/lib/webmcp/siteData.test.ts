import { describe, expect, it } from "vitest";
import {
  buildProfile,
  clampLimit,
  selectTalks,
  toProjectSummaries,
  type TalkLike,
} from "./siteData.ts";

const origin = "https://www.nickyt.co";

function talk(
  id: string,
  date: string,
  tags: string[],
  extra: Partial<TalkLike["data"]> = {}
): TalkLike {
  return {
    id,
    data: {
      title: id,
      date: new Date(date),
      tags,
      venue: { name: "Venue" },
      ...extra,
    },
  };
}

const talks = [
  talk("old-web", "2022-05-01T00:00:00.000Z", ["web development"]),
  talk("new-mcp", "2026-03-01T00:00:00.000Z", ["MCP", "security"], {
    video: { url: "https://youtu.be/abc" },
  }),
  talk("mid-mcp", "2025-02-01T00:00:00.000Z", ["mcp"]),
];

describe("selectTalks", () => {
  it("returns talks newest first with absolute URLs", () => {
    const result = selectTalks(talks, {}, origin);

    expect(result.total).toBe(3);
    expect(result.talks.map((item) => item.title)).toEqual([
      "new-mcp",
      "mid-mcp",
      "old-web",
    ]);
    expect(result.talks[0]?.url).toBe("https://www.nickyt.co/talks/new-mcp/");
    expect(result.talks[0]?.video).toBe("https://youtu.be/abc");
  });

  it("filters by topic ignoring case", () => {
    expect(selectTalks(talks, { topic: "mcp" }, origin).total).toBe(2);
  });

  it.each(["webdev", "webdevelopment", "Web Development", "  WEB   DEV "])(
    "matches both web development tags for topic %s",
    (topic) => {
      const entries = [
        ...talks,
        talk("short-web", "2024-01-01T00:00:00.000Z", ["WebDev"]),
      ];

      const result = selectTalks(entries, { topic }, origin);

      expect(result.talks.map((item) => item.tags)).toEqual([
        ["WebDev"],
        ["web development"],
      ]);
    }
  );

  it("filters by year and respects the limit while reporting the total", () => {
    expect(selectTalks(talks, { year: 2025 }, origin).talks).toHaveLength(1);

    const limited = selectTalks(talks, { limit: 1 }, origin);

    expect(limited.talks).toHaveLength(1);
    expect(limited.total).toBe(3);
  });

  it("marks only future flagged talks as upcoming", () => {
    const now = Date.parse("2026-01-01T00:00:00.000Z");

    const result = selectTalks(
      [
        talk("future", "2026-06-01T00:00:00.000Z", [], { upcoming: true }),
        talk("stale", "2025-06-01T00:00:00.000Z", [], { upcoming: true }),
      ],
      {},
      origin,
      now
    );

    expect(
      Object.fromEntries(result.talks.map((t) => [t.title, t.upcoming]))
    ).toEqual({ future: true, stale: false });
  });
});

describe("clampLimit", () => {
  it("clamps limits", () => {
    expect(clampLimit(undefined, 20, 50)).toBe(20);
    expect(clampLimit(0, 20, 50)).toBe(1);
    expect(clampLimit(500, 20, 50)).toBe(50);
    expect(clampLimit(Number.NaN, 20, 50)).toBe(20);
  });
});

describe("toProjectSummaries", () => {
  it("maps curated and enriched fields to a stable shape", () => {
    expect(
      toProjectSummaries([
        {
          owner: "o",
          name: "n",
          description: "d",
          url: "https://github.com/o/n",
          myRole: "Author",
          stargazerCount: 3,
          forkCount: 1,
          primaryLanguage: { name: "Go" },
        },
      ])
    ).toEqual([
      {
        name: "n",
        repository: "o/n",
        description: "d",
        url: "https://github.com/o/n",
        language: "Go",
        role: "Author",
        stars: 3,
        forks: 1,
        links: undefined,
      },
    ]);
  });
});

describe("buildProfile", () => {
  it("builds the profile from site config and social links only", () => {
    const profile = buildProfile(
      {
        name: "Name",
        shortDesc: "Desc",
        url: "https://www.nickyt.co",
        twitterHandle: "@h",
        mastodonHandle: "@h@m",
        authorName: "Author",
        maxPostsPerPage: 3,
        paymentPointer: "p",
        faviconPath: "/f.svg",
      },
      [{ name: "GitHub", url: "https://github.com/x" }]
    );

    expect(profile.name).toBe("Author");
    expect(profile.description).toBe("Desc");
    expect(profile.social).toEqual([
      { name: "GitHub", url: "https://github.com/x" },
    ]);
    expect(profile.pages.speaking).toBe("https://www.nickyt.co/speaking/");
  });
});
