import { describe, expect, it, vi } from "vitest";
import {
  executeGetProfileTool,
  executeListProjectsTool,
  executeListTalksTool,
  SITE_TOOL_ERROR,
} from "./siteTools.ts";

function okFetch(body: string) {
  return vi.fn(async () => new Response(body, { status: 200 }));
}

describe("executeListTalksTool", () => {
  it("passes trimmed filters through as query parameters", async () => {
    const fetchFn = okFetch('{"total":0,"talks":[]}');
    const signal = new AbortController().signal;

    const result = await executeListTalksTool(
      { topic: " mcp ", year: 2026, limit: 5 },
      { signal },
      fetchFn
    );

    expect(fetchFn).toHaveBeenCalledWith(
      "/api/webmcp/talks?topic=mcp&year=2026&limit=5",
      { signal }
    );
    expect(result).toBe('{"total":0,"talks":[]}');
  });

  it("calls the bare endpoint when no filters are given or input is invalid", async () => {
    const fetchFn = okFetch("{}");
    const signal = new AbortController().signal;

    await executeListTalksTool({ topic: 3, year: "x" }, { signal }, fetchFn);
    await executeListTalksTool(null, { signal }, fetchFn);

    expect(fetchFn).toHaveBeenNthCalledWith(1, "/api/webmcp/talks", {
      signal,
    });
    expect(fetchFn).toHaveBeenNthCalledWith(2, "/api/webmcp/talks", {
      signal,
    });
  });

  it("returns a generic error for non-OK responses and network failures", async () => {
    const signal = new AbortController().signal;
    const failing = vi.fn(async () => new Response("no", { status: 500 }));

    const throwing = vi.fn(async () => {
      throw new Error("offline");
    });

    for (const fetchFn of [failing, throwing]) {
      expect(
        JSON.parse(await executeListTalksTool({}, { signal }, fetchFn))
      ).toEqual({ error: SITE_TOOL_ERROR });
    }
  });

  it("rethrows aborts", async () => {
    const controller = new AbortController();

    const fetchFn = vi.fn(async () => {
      controller.abort();
      throw new DOMException("aborted", "AbortError");
    });

    await expect(
      executeListTalksTool({}, { signal: controller.signal }, fetchFn)
    ).rejects.toThrow("aborted");
  });
});

describe("executeListProjectsTool and executeGetProfileTool", () => {
  it("call their endpoints", async () => {
    const signal = new AbortController().signal;
    const projects = okFetch('{"projects":[]}');
    const profile = okFetch('{"name":"x"}');

    await executeListProjectsTool({}, { signal }, projects);
    await executeGetProfileTool({}, { signal }, profile);

    expect(projects).toHaveBeenCalledWith("/api/webmcp/projects", { signal });
    expect(profile).toHaveBeenCalledWith("/api/webmcp/profile", { signal });
  });
});
