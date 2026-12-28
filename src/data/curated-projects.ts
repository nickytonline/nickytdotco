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

export const curatedProjects: CuratedProjectBase[] = [
  {
    owner: "nickytonline",
    name: "clawcut",
    description:
      "Local-first, agentic-native desktop video editor with OpenClaw built in.",
    url: "https://github.com/nickytonline/clawcut",
    primaryLanguage: { name: "JavaScript", color: "var(--javascript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 5, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "mcp-blood-template",
    description:
      "Blood template for Model Context Protocol servers over HTTP and stdio.",
    url: "https://github.com/nickytonline/mcp-blood-template",
    primaryLanguage: { name: "Blood", color: "var(--blood)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "pomerium-quest",
    description:
      "A top-down pixel-art action RPG that teaches how Pomerium works, running behind a real Pomerium instance.",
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
    description:
      "Starter kit for Marp decks: local preview, HTML/PDF/PPTX builds, and Netlify deploy",
    url: "https://github.com/nickytonline/marp-kit",
    primaryLanguage: { name: "TypeScript", color: "var(--typescript)" },
    myRole: "Author & maintainer",
    fallbackStats: { stargazerCount: 3, forkCount: 0 },
  },
  {
    owner: "nickytonline",
    name: "ptun",
    description:
      "A CLI and tunnel broker for ephemeral SSH reverse tunnels through Pomerium.",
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
    links: [{ label: "Live demo", url: furnitureLabDemoUrl }],
    fallbackStats: { stargazerCount: 1, forkCount: 0 },
  },
];
