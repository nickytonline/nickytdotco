import { describe, expect, it } from "vitest";
import { GUEST_AVATAR_HOSTS, getGuestAvatarUrl } from "./guest-avatar";

describe("getGuestAvatarUrl", () => {
  it.each(GUEST_AVATAR_HOSTS)("accepts images from %s", (host) => {
    const url = `https://${host}/avatar.jpg`;

    expect(getGuestAvatarUrl(url)).toBe(url);
  });

  it("accepts an image uploaded to EmDash", () => {
    const path = "/_emdash/api/media/file/01ABC.jpg";

    expect(getGuestAvatarUrl(path)).toBe(path);
  });

  it("trims pasted whitespace", () => {
    expect(getGuestAvatarUrl(" https://pbs.twimg.com/a.jpg\n")).toBe(
      "https://pbs.twimg.com/a.jpg"
    );
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["an empty string", "  "],
    ["text that is not a URL", "chris.jpg"],
    ["another site path", "/assets/images/favicon.svg"],
    ["plain http", "http://pbs.twimg.com/a.jpg"],
    ["a LinkedIn image", "https://media.licdn.com/a.jpg"],
    ["a lookalike host", "https://pbs.twimg.com.example.com/a.jpg"],
  ])("rejects %s", (_label, value) => {
    expect(getGuestAvatarUrl(value)).toBeUndefined();
  });
});
