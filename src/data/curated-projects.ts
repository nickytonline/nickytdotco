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
  /** Shown on the homepage featured card instead of `description`. */
  featuredDescription?: string;
  /** Shown on the homepage featured card instead of `links`. */
  featuredLinks?: ProjectLink[];
  /** Used when GitHub stats are unavailable. */
  fallbackStats?: { stargazerCount: number; forkCount: number };
  /** Used when GitHub openGraphImageUrl is unavailable. */
  fallbackImage?: string;
}

export const curatedProjects: CuratedProjectBase[] = [
  {
    owner: "nickytonline",
    name: "mcp-typescript-template",
    description:
      "Production-ready starter for building MCP servers in TypeScript. No build step needed during development, Vite for production, Vitest for testing, Pino logging, and Docker support out of the box.",
    url: "https://github.com/nickytonline/mcp-typescript-template",
    primaryLanguage: { name: "TypeScript", color: "var(--typescript)" },
    myRole: "Author & maintainer",
    links: [
      {
        label: "Blog post",
        url: "/blog/build-your-first-or-next-mcp-server-with-the-typescript-mcp-template/",
      },
    ],
    fallbackStats: { stargazerCount: 55, forkCount: 12 },
  },
  {
    owner: "nickytonline",
    name: "pomerium-quest",
    description:
      "A top-down pixel-art action RPG that teaches how Pomerium works, running behind a real Pomerium instance.",
    url: "https://github.com/nickytonline/pomerium-quest",
    primaryLanguage: { name: "TypeScript", color: "var(--typescript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
    fallbackImage:
      "https://repository-images.githubusercontent.com/1432883457/ba866c8c-7793-4788-9c4c-fcf1d59a7399",
  },
  {
    owner: "pomerium",
    name: "mcp-app-typescript-template",
    description:
      "A well-architected starter for building MCP Apps with TypeScript, React widgets, the OpenAI Apps SDK, and Pomerium. Includes a Node.js server, Storybook, Vitest, and production-ready patterns.",
    url: "https://github.com/pomerium/mcp-app-typescript-template",
    primaryLanguage: { name: "TypeScript", color: "var(--typescript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 19, forkCount: 7 },
  },
  {
    owner: "nickytonline",
    name: "marp-kit",
    description:
      "Starter kit for Marp decks: local preview, HTML, PDF, and PPTX builds, and Netlify deploy.",
    url: "https://github.com/nickytonline/marp-kit",
    primaryLanguage: { name: "TypeScript", color: "var(--typescript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 3, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "ptun",
    description: "Ephemeral Pomerium tunnels: a CLI and a tunnel broker.",
    url: "https://github.com/nickytonline/ptun",
    primaryLanguage: { name: "Go", color: "var(--go)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "furniture-lab",
    description:
      "Interactive furniture assembly experiments built with HTML in canvas, featuring native form controls, cam-lock joints, and Chrome translation.",
    url: "https://github.com/nickytonline/furniture-lab",
    primaryLanguage: { name: "JavaScript", color: "var(--javascript)" },
    myRole: "Author & maintainer",
    links: [{ label: "Live demo", url: "https://notikea.netlify.app" }],
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
  },
];

export const featuredProjectRef = {
  owner: "nickytonline",
  name: "pomerium-quest",
} as const;
