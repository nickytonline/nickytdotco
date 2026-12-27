import type { DeploySucceededEvent } from "@netlify/functions";
import { resolveEmDashSiteUrl } from "../../packages/emdash-netlify/src/site-url.ts";
import { collectSitePaths, warmPaths } from "../../src/lib/cache/warmCache.ts";

const DEPLOY_WARM_BUDGET_MS = 45_000;

/**
 * A deploy empties Netlify's cache. Request the site's pages right away so
 * visitors don't wait on a cold function.
 */
export default {
  async deploySucceeded(event: DeploySucceededEvent): Promise<void> {
    const origin = resolveEmDashSiteUrl({
      url: event.site.url,
      deployPrimeUrl: event.deploy.sslUrl,
      context: event.deploy.context,
    });

    const result = await warmPaths({
      origin,
      paths: await collectSitePaths(origin),
      budgetMs: DEPLOY_WARM_BUDGET_MS,
    });

    console.log(
      `[warm-cache] After deploy to ${origin}:`,
      JSON.stringify(result)
    );
  },
};
