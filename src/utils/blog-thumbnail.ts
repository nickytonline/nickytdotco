// The local Netlify image service decodes escaped slashes in imported
// filenames. Preserve the literal %2F on disk without changing production URLs.
export function blogThumbnail(src: string) {
  return import.meta.env.DEV &&
    src.startsWith("/assets/images/posts/_dynamic_image_")
    ? src.replaceAll("%", "%25")
    : src;
}
