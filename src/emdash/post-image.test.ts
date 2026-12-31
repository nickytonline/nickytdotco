import type { PortableTextImageBlock } from "emdash";
import { describe, expect, it } from "vitest";
import { postImageProps } from "./post-image";

const photo: PortableTextImageBlock = {
  _type: "image",
  _key: "photo",
  asset: { _ref: "booth", url: "/_emdash/api/media/file/booth.v2.jpg" },
  width: 899,
  height: 1600,
};

describe("responsive post images", () => {
  it("keeps original dimensions and stops at the source width", () => {
    const props = postImageProps(photo, 2);

    expect(props).toMatchObject({
      src: photo.asset.url,
      width: 899,
      height: 1600,
      widths: [160, 240, 320, 480, 640, 800, 899],
    });
    expect(props?.sizes).toContain("50vw");
    expect(postImageProps(photo)?.sizes).toContain("100vw");
  });

  it("limits wide previews and doesn't upscale small public assets", () => {
    const asset = { _ref: "", url: "/assets/images/posts/demo.png" };

    expect(postImageProps({ ...photo, width: 4096 })?.widths.at(-1)).toBe(1600);
    expect(postImageProps({ ...photo, asset, width: 100 })?.widths).toEqual([
      100,
    ]);
  });

  it.each([undefined, 0, -10, NaN, 1.5])(
    "skips invalid dimension %s",
    (size) => {
      expect(postImageProps({ ...photo, width: size })).toBeUndefined();
      expect(postImageProps({ ...photo, height: size })).toBeUndefined();
    }
  );

  it.each([
    "https://example.com/image.jpg",
    "//example.com/image.jpg",
    "/assets/images/posts/animated.gif",
    "/assets/images/posts/diagram.svg",
    "/_emdash/api/media/file/../other.jpg",
    "/_emdash/api/media/file/missing",
  ])("keeps %s out of the optimizer", (url) => {
    expect(
      postImageProps({ ...photo, asset: { _ref: "", url } })
    ).toBeUndefined();
  });
});
