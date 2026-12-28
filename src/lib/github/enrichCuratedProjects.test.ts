import { describe, expect, it, vi } from "vitest";
import { curatedProjects } from "../../data/curated-projects";
import { enrichCuratedProjects } from "./enrichCuratedProjects";

const marpKit = curatedProjects.find((project) => project.name === "marp-kit")!;

const pomeriumQuest = curatedProjects.find(
  (project) => project.name === "pomerium-quest"
)!;

describe("enrichCuratedProjects", () => {
  it("merges live GitHub stats with curated project copy", async () => {
    const fetch = vi.fn(async () =>
      Response.json({
        data: {
          repo0: {
            stargazerCount: 99,
            forkCount: 21,
            openGraphImageUrl:
              "https://repository-images.githubusercontent.com/example/og.png",
            primaryLanguage: { name: "TypeScript", color: "#3178c6" },
          },
        },
      })
    );

    const [project] = await enrichCuratedProjects([marpKit], {
      fetch,
      githubToken: "ghp_test",
    });

    expect(fetch).toHaveBeenCalledOnce();
    expect(project.stargazerCount).toBe(99);
    expect(project.forkCount).toBe(21);
    expect(project.imageUrl).toBe(
      "https://repository-images.githubusercontent.com/example/og.png"
    );
    expect(project.description).toContain("Starter kit for Marp decks");
    expect(project.primaryLanguage).toEqual({
      name: "TypeScript",
      color: "var(--typescript)",
    });
  });

  it("falls back to cached stats when GitHub is unavailable", async () => {
    const fetch = vi.fn(async () => {
      throw new Error("network down");
    });

    const [project] = await enrichCuratedProjects([pomeriumQuest], {
      fetch,
      githubToken: "ghp_test",
    });

    expect(project.stargazerCount).toBe(1);
    expect(project.forkCount).toBe(0);
    expect(project.imageUrl).toContain(
      "repository-images.githubusercontent.com"
    );
  });
});
