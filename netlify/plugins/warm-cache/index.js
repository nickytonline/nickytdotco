import console from "node:console";
import process from "node:process";
import { resolveEmDashSiteUrl } from "../../../packages/emdash-netlify/src/site-url.ts";
import {
  collectWarmPaths,
  warmPaths,
} from "../../../src/lib/cache/warmCache.ts";

const DEPLOY_WARM_BUDGET_MS = 45_000;

/**
 * A deploy empties Netlify's cache. Once the deploy is live, request the
 * main pages, featured and recent content so visitors don't wait on a cold function.
 */
export async function onSuccess() {
  const origin = resolveEmDashSiteUrl({
    url: process.env.URL,
    deployPrimeUrl: process.env.DEPLOY_PRIME_URL,
    context: process.env.CONTEXT,
  });

  try {
    const result = await warmPaths({
      origin,
      paths: await collectWarmPaths(origin),
      budgetMs: DEPLOY_WARM_BUDGET_MS,
    });

    console.log(`[warm-cache] ${origin}:`, JSON.stringify(result));
  } catch (error) {
    // The deploy is already live. A cold cache is no reason to fail it.
    console.error("[warm-cache] Failed:", error);
  }
}
