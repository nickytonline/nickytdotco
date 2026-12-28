import { describe, expect, it } from "vitest";
import { cardThumbnailProps, youtubeThumbnailUrl } from "./card-thumbnail.ts";

describe("cardThumbnailProps", () => {
  it("covers desktop 2x and full-width retina slots for stacked cards", () => {
    const props = cardThumbnailProps("stacked");

    expect(props.widths).toEqual([320, 480, 640, 800, 960, 1280]);
    expect(props.sizes).toBe("(min-width: 39rem) 10rem, calc(100vw - 3rem)");
    expect(props.width).toBe(1280);
    expect(props.height).toBe(720);
  });

  it("keeps stream cards full width until the md breakpoint", () => {
    expect(cardThumbnailProps("stream").sizes).toBe(
      "(min-width: 48rem) 10rem, calc(100vw - 3rem)"
    );
  });

  it("serves 1x, 2x, and 3x widths for fixed archive thumbnails", () => {
    const props = cardThumbnailProps("fixed");

    expect(props.widths).toEqual([160, 320, 480]);
    expect(props.sizes).toBe("10rem");
  });

  it("grows guest thumbnails from 10rem to 12rem at lg", () => {
    const props = cardThumbnailProps("guest");

    expect(props.widths).toEqual([192, 384, 480]);
    expect(props.sizes).toBe("(min-width: 64rem) 12rem, 10rem");
  });
});

describe("youtubeThumbnailUrl", () => {
  it("uses the 1280px poster for full-width cards", () => {
    expect(youtubeThumbnailUrl("FjU67oAbpUA")).toBe(
      "https://img.youtube.com/vi/FjU67oAbpUA/maxresdefault.jpg"
    );
  });

  it("uses the 480px poster for fixed thumbnails", () => {
    expect(youtubeThumbnailUrl("M_UntxJu-s4", "hq")).toBe(
      "https://img.youtube.com/vi/M_UntxJu-s4/hqdefault.jpg"
    );
  });
});
