export type CardThumbnailLayout = "stacked" | "stream" | "fixed" | "guest";

export type YouTubeThumbnailSize = "max" | "hq";

const responsiveWidths = [320, 480, 640, 800, 960, 1280];

// Stacked cards are full width until the @xl (36rem) thumbnail fits.
// The page frame has 1.5rem gutters, so that starts at a 39rem viewport.
const stackedSizes = "(min-width: 39rem) 10rem, calc(100vw - 3rem)";

// Live stream cards switch on the md viewport breakpoint, not @xl.
const streamSizes = "(min-width: 48rem) 10rem, calc(100vw - 3rem)";

export function cardThumbnailProps(layout: CardThumbnailLayout) {
  switch (layout) {
    case "fixed":
      return {
        widths: [160, 320, 480],
        sizes: "10rem",
        width: 480,
        height: 270,
      };
    case "guest":
      return {
        widths: [192, 384, 480],
        sizes: "(min-width: 64rem) 12rem, 10rem",
        width: 480,
        height: 270,
      };
    case "stream":
      return {
        widths: [...responsiveWidths],
        sizes: streamSizes,
        width: 1280,
        height: 720,
      };
    case "stacked":
      return {
        widths: [...responsiveWidths],
        sizes: stackedSizes,
        width: 1280,
        height: 720,
      };
  }
}

// mqdefault is 320px wide. Full-width cards need maxres (1280). Fixed
// 10rem thumbs use hq (480), which exists when maxres does not.
export function youtubeThumbnailUrl(
  videoId: string,
  size: YouTubeThumbnailSize = "max"
) {
  const file = size === "hq" ? "hqdefault.jpg" : "maxresdefault.jpg";

  return `https://img.youtube.com/vi/${videoId}/${file}`;
}
