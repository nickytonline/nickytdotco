import { defineMiddleware } from "astro:middleware";
import {
  changesPublishedContent,
  warmAfterPublish,
} from "./lib/cache/warmAfterPublish.ts";
import { setPageCacheKey } from "./utils/cache-key.ts";
import { trailingSlashRedirectPath } from "./utils/trailing-slash.ts";

export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) return next();

  const { method } = context.request;
  const { origin, pathname, search } = context.url;

  if (method !== "GET" && method !== "HEAD") {
    const response = await next();

    // The route has already awaited EmDash's purge by the time it responds.
    if (response.ok && changesPublishedContent(method, pathname)) {
      const netlify = context.locals.netlify?.context;
      warmAfterPublish(origin, netlify?.waitUntil?.bind(netlify));
    }

    return response;
  }

  const target = trailingSlashRedirectPath(pathname, search);

  if (target) return context.redirect(target, 301);

  const response = await next();

  // Redirects can carry the query string along, so keep their default key.
  if (response.status < 300 || response.status >= 400) {
    setPageCacheKey(pathname, response.headers);
  }

  return response;
});
