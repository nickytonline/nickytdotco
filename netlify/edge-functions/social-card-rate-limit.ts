export default async function socialCardRateLimit(
  _request: Request,
  context: { next: () => Promise<Response> }
) {
  return context.next();
}

// Bound repeated cache misses without requiring social crawlers to authenticate.
// Netlify enforces this at the edge, before invoking the image renderer.
export const config = {
  path: "/og.png",
  rateLimit: {
    windowLimit: 120,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
