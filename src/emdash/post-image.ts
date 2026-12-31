import type { PortableTextImageBlock } from "emdash";

const widths = [160, 240, 320, 480, 640, 800, 960, 1280, 1600];

// Only send known local raster images through Netlify's image service.
// Imported posts also contain external images, animations and unsized files.
export function postImageProps(node: PortableTextImageBlock, columns = 1) {
  const { width, height } = node;
  const src = node.asset?.url;

  if (
    !src ||
    !/^\/(?:_emdash\/api\/media\/file|assets\/images\/posts)\/[\w.-]+\.(?:jpe?g|png|webp|avif)$/i.test(
      src
    ) ||
    !width ||
    !height ||
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < 1 ||
    height < 1
  )
    return;

  // Widths from a CMS URL, unlike imported Astro assets, aren't capped for us.
  const candidates = widths.filter((candidate) => candidate < width);

  if (width <= 1600) candidates.push(width);

  return {
    src,
    width,
    height,
    widths: candidates,
    // Lazy images can use their actual slot, including mixed portrait/landscape
    // rows. Older browsers get a conservative estimate of the column width.
    sizes:
      columns > 1
        ? "auto, (min-width: 48rem) 24rem, 50vw"
        : "auto, (min-width: 48rem) 45rem, calc(100vw - 3rem)",
  };
}
