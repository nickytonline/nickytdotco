const EDIT_PARAM = "_edit";

/**
 * EmDash sends signed-out visitors from `?_edit` to the plain page. Netlify
 * adds the original query string to a redirect that has none, which sends
 * them back to `?_edit` forever. A query of its own stops that.
 *
 * Returns the replacement Location, or undefined to leave the response alone.
 */
export function signedOutEditLocation(
  requestUrl: URL,
  location: string | null
): string | undefined {
  if (!location || !requestUrl.searchParams.has(EDIT_PARAM)) return undefined;

  const target = new URL(location, requestUrl);

  if (target.pathname !== requestUrl.pathname) return undefined;

  target.searchParams.delete(EDIT_PARAM);

  if (target.search === "") target.searchParams.set("edit", "signed-out");

  return `${target.pathname}${target.search}`;
}
