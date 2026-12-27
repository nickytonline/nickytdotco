import { describe, expect, it } from "vitest";
import { signedOutEditLocation } from "./edit-redirect";

const EDIT_URL = new URL("https://www.nickyt.co/blog/one/?_edit=1");

describe("signedOutEditLocation", () => {
  it.each(["/blog/one/", "/blog/one/?_edit=1"])(
    "gives a redirect to %s its own query so Netlify does not restore _edit",
    (location) => {
      expect(signedOutEditLocation(EDIT_URL, location)).toBe(
        "/blog/one/?edit=signed-out"
      );
    }
  );

  it("keeps other parameters", () => {
    expect(signedOutEditLocation(EDIT_URL, "/blog/one/?a=2")).toBe(
      "/blog/one/?a=2"
    );
  });

  it("leaves other responses alone", () => {
    const plainUrl = new URL("https://www.nickyt.co/blog/one/");

    expect(signedOutEditLocation(EDIT_URL, null)).toBeUndefined();
    expect(signedOutEditLocation(EDIT_URL, "/elsewhere/")).toBeUndefined();
    expect(signedOutEditLocation(plainUrl, "/blog/one/")).toBeUndefined();
  });
});
