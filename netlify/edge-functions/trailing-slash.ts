import { signedOutEditLocation } from "../../src/utils/edit-redirect.ts";
import { trailingSlashRedirectPath } from "../../src/utils/trailing-slash.ts";

export default async function trailingSlash(
  request: Request,
  context: { next: () => Promise<Response> }
): Promise<Response> {
  const method = request.method;

  if (method !== "GET" && method !== "HEAD") return context.next();

  const url = new URL(request.url);
  const target = trailingSlashRedirectPath(url.pathname, url.search);

  if (!target) {
    if (!url.searchParams.has("_edit")) return context.next();

    const response = await context.next();

    const location = signedOutEditLocation(
      url,
      response.headers.get("location")
    );

    if (!location) return response;

    const headers = new Headers(response.headers);
    headers.set("location", location);

    return new Response(null, { status: response.status, headers });
  }

  return Response.redirect(new URL(target, url.origin), 301);
}
