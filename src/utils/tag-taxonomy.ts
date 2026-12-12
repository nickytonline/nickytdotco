export const curatedTagLabels = {
  accessibility: "Accessibility",
  agenticai: "Agentic AI",
  ai: "AI",
  astro: "Astro",
  css: "CSS",
  deno: "Deno",
  developertools: "Developer tooling",
  devops: "DevOps",
  devrel: "DevRel",
  docker: "Docker",
  git: "Git",
  github: "GitHub",
  javascript: "JavaScript",
  kubernetes: "Kubernetes",
  mcp: "MCP",
  opensource: "Open source",
  productivity: "Productivity",
  react: "React",
  security: "Security",
  testing: "Testing",
  typescript: "TypeScript",
  webdevelopment: "Web development",
  zerotrust: "Zero Trust",
} satisfies Record<string, string>;

const curatedTagLabelMap = new Map(Object.entries(curatedTagLabels));

// DEV posts use "webdev" and talks use "web development".
export function normalizeTagSlug(tag: string): string {
  const slug = tag.toLowerCase().replace(/\s+/g, "");

  return slug === "webdev" ? "webdevelopment" : slug;
}

export function getCuratedTagLabel(tag: string, fallback = tag): string {
  return curatedTagLabelMap.get(tag) ?? fallback;
}

export const curatedTagSlugs = new Set(Object.keys(curatedTagLabels));
