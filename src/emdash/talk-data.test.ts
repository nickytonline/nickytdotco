import { afterEach, describe, expect, it, vi } from "vitest";
import { mapTalkFields, type TalkFields } from "./talk-data.ts";

const base: TalkFields = {
  title: "MCP Apps",
  date: "2026-03-01T17:30:00.000Z",
  venue_name: "Some Conf",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("mapTalkFields", () => {
  it("maps the flat EmDash fields to a talk", () => {
    const talk = mapTalkFields(
      {
        ...base,
        end_date: "2026-03-01T18:00:00.000Z",
        upcoming: true,
        venue_url: "https://conf.example",
        tags: "mcp, agentic ai,, security ",
        additional_links: [{ title: "Repo", url: "/repo" }, { title: "Bad" }],
        photos: [
          { src: "/a.jpg", alt: "A", width: 1280, height: 720 },
          { src: "/no-size.jpg", alt: "B" },
        ],
      },
      "mcp-apps"
    );

    expect(talk.date).toEqual(new Date("2026-03-01T17:30:00.000Z"));
    expect(talk.endDate).toEqual(new Date("2026-03-01T18:00:00.000Z"));
    expect(talk.upcoming).toBe(true);
    expect(talk.venue).toEqual({
      name: "Some Conf",
      url: "https://conf.example",
      location: undefined,
    });
    expect(talk.tags).toEqual(["mcp", "agentic ai", "security"]);
    expect(talk.additionalLinks).toEqual([{ title: "Repo", url: "/repo" }]);
    expect(talk.photos).toEqual([
      { src: "/a.jpg", alt: "A", width: 1280, height: 720 },
    ]);
  });

  it("defaults the optional fields", () => {
    const talk = mapTalkFields(base, "mcp-apps");

    expect(talk.tags).toEqual([]);
    expect(talk.content).toEqual([]);
    expect(talk.video).toBeUndefined();
    expect(talk.photos).toBeUndefined();
    expect(talk.featured).toBe(false);
  });

  it.each([
    ["youtube", "https://www.youtube.com/watch?v=MMabY-Cm_V4&t=3010s"],
    ["youtube", "https://youtu.be/MMabY-Cm_V4"],
    ["vimeo", "https://vimeo.com/123456"],
  ] as const)("accepts a %s video at %s", (video_type, video_url) => {
    expect(
      mapTalkFields({ ...base, video_type, video_url }, "mcp-apps").video
    ).toEqual({ type: video_type, url: video_url });
  });

  it.each([
    ["youtube", "https://www.youtube.com/watch?v=short"],
    ["vimeo", "https://vimeo.com/channels"],
    ["custom", "https://example.com/video"],
  ] as const)("leaves out an unusable %s video", (video_type, video_url) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(
      mapTalkFields({ ...base, video_type, video_url }, "mcp-apps").video
    ).toBeUndefined();
    expect(error).toHaveBeenCalledOnce();
  });

  it("keeps the preview image of a custom video", () => {
    const talk = mapTalkFields(
      {
        ...base,
        video_type: "custom",
        video_url: "https://example.com/video",
        video_image_url: "/preview.jpg",
        video_image_width: 1280,
        video_image_height: 720,
      },
      "mcp-apps"
    );

    expect(talk.video?.image).toEqual({
      url: "/preview.jpg",
      width: 1280,
      height: 720,
    });
  });

  it("rejects a talk without a valid date", () => {
    expect(() =>
      mapTalkFields({ ...base, date: "someday" }, "mcp-apps")
    ).toThrow("mcp-apps has no valid date");
  });
});
