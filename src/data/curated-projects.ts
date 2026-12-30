export interface ProjectLink {
  label: string;
  url: string;
}

export interface CuratedProjectBase {
  owner: string;
  name: string;
  description: string;
  url: string;
  myRole?: string;
  links?: ProjectLink[];
  primaryLanguage?: { name: string; color: string };
  /** Used when GitHub stats are unavailable. */
  fallbackStats?: { stargazerCount: number; forkCount: number };
  /** Used when GitHub openGraphImageUrl is unavailable. */
  fallbackImage?: string;
}

export const mcpTutorialSlug =
  "build-your-first-or-next-mcp-server-with-the-typescript-mcp-template";

export const furnitureLabDemoUrl = "https://notikea.netlify.app";

export const pomeriumQuestUrl =
  "https://github.com/nickytonline/pomerium-quest";

export interface ProjectCardData extends CuratedProjectBase {
  title: string;
  illustration:
    | "camcorder"
    | "disk"
    | "pomeranian"
    | "slides"
    | "terminals"
    | "table";
  action: { label: string; url?: string };
}

export const curatedProjects: ProjectCardData[] = [
  {
    owner: "nickytonline",
    name: "clawcut",
    title: "Clawcut",
    illustration: "camcorder",
    description: "A local-first desktop video editor with OpenClaw built in.",
    action: {
      label: "How I built it",
      url: "/blog/i-built-an-agentic-video-editor-without-reading-the-code/",
    },
    url: "https://github.com/nickytonline/clawcut",
    primaryLanguage: { name: "JavaScript", color: "var(--javascript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 5, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "mcp-blood-template",
    title: "MCP Blood Template",
    illustration: "disk",
    description:
      "Build an MCP server in Blood with support for HTTP and stdio.",
    action: { label: "Get the template" },
    url: "https://github.com/nickytonline/mcp-blood-template",
    primaryLanguage: { name: "Blood", color: "var(--blood)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "pomerium-quest",
    title: "Pomerium Quest",
    illustration: "pomeranian",
    description:
      "Play as a Pomeranian in an RPG where every gate checks a real access policy.",
    action: { label: "Explore the game code" },
    url: pomeriumQuestUrl,
    primaryLanguage: { name: "TypeScript", color: "var(--typescript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
    fallbackImage:
      "https://repository-images.githubusercontent.com/1432883457/ba866c8c-7793-4788-9c4c-fcf1d59a7399",
  },
  {
    owner: "nickytonline",
    name: "marp-kit",
    title: "Marp Kit",
    illustration: "slides",
    description:
      "Write slides in Markdown, preview them locally and export to HTML, PDF or PowerPoint.",
    action: { label: "Get the starter kit" },
    url: "https://github.com/nickytonline/marp-kit",
    primaryLanguage: { name: "TypeScript", color: "var(--typescript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 3, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "ptun",
    title: "ptun",
    illustration: "terminals",
    description:
      "Open a temporary SSH reverse tunnel through Pomerium from the command line.",
    action: { label: "View on GitHub" },
    url: "https://github.com/nickytonline/ptun",
    primaryLanguage: { name: "Go", color: "var(--go)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "furniture-lab",
    title: "Furniture Lab",
    illustration: "table",
    description:
      "Assemble flat-pack furniture in your browser using HTML controls inside a canvas.",
    action: { label: "Assemble the table", url: furnitureLabDemoUrl },
    url: "https://github.com/nickytonline/furniture-lab",
    primaryLanguage: { name: "JavaScript", color: "var(--javascript)" },
    myRole: "Author & maintainer",
    links: [{ label: "Live demo", url: furnitureLabDemoUrl }],
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
  },
];
