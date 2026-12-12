import type { CuratedProjectBase } from "../../data/curated-projects";
import type { SocialLink } from "../../data/socials";
import type { SiteConfig } from "../../data/site";
import { isTalkUpcoming } from "../../utils/cdn-cache";

export const TALKS_DEFAULT_LIMIT = 20;
export const TALKS_MAX_LIMIT = 50;

export interface TalkLike {
  id: string;
  data: {
    title: string;
    date: Date;
    endDate?: Date;
    upcoming?: boolean;
    tags: string[];
    venue: { name: string; location?: string };
    video?: { url?: string };
    slideDeck?: string;
  };
}

export interface TalkFilters {
  topic?: string;
  year?: number;
  limit?: number;
}

/** Same normalization the tag pages use: lowercase, no whitespace. */
export function normalizeTopic(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}

export function clampLimit(
  value: number | undefined,
  fallback: number,
  max: number
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;

  return Math.min(Math.max(Math.trunc(value), 1), max);
}

export function selectTalks(
  talks: readonly TalkLike[],
  filters: TalkFilters,
  origin: string,
  nowMs: number = Date.now()
) {
  const topic = filters.topic ? normalizeTopic(filters.topic) : undefined;
  const limit = clampLimit(filters.limit, TALKS_DEFAULT_LIMIT, TALKS_MAX_LIMIT);

  const matches = talks
    .filter((talk) => {
      if (
        topic &&
        !talk.data.tags.some((tag) => normalizeTopic(tag) === topic)
      ) {
        return false;
      }

      if (
        filters.year !== undefined &&
        talk.data.date.getUTCFullYear() !== filters.year
      ) {
        return false;
      }

      return true;
    })
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  return {
    total: matches.length,
    talks: matches.slice(0, limit).map((talk) => ({
      title: talk.data.title,
      url: new URL(`/talks/${talk.id}/`, origin).toString(),
      date: talk.data.date.toISOString().slice(0, 10),
      event: talk.data.venue.name,
      location: talk.data.venue.location,
      tags: talk.data.tags,
      upcoming: isTalkUpcoming(talk.data, nowMs),
      video: talk.data.video?.url,
      slides: talk.data.slideDeck,
    })),
  };
}

export interface ProjectLike extends Pick<
  CuratedProjectBase,
  "owner" | "name" | "description" | "url" | "myRole" | "links"
> {
  stargazerCount: number;
  forkCount: number;
  primaryLanguage?: { name: string } | null;
}

export function toProjectSummaries(projects: readonly ProjectLike[]) {
  return projects.map((project) => ({
    name: project.name,
    repository: `${project.owner}/${project.name}`,
    description: project.description,
    url: project.url,
    language: project.primaryLanguage?.name,
    role: project.myRole,
    stars: project.stargazerCount,
    forks: project.forkCount,
    links: project.links,
  }));
}

export function buildProfile(
  site: SiteConfig,
  socials: readonly Pick<SocialLink, "name" | "url">[]
) {
  return {
    name: site.authorName,
    website: site.url,
    description: site.shortDesc,
    handles: {
      twitter: site.twitterHandle,
      mastodon: site.mastodonHandle,
    },
    social: socials.map(({ name, url }) => ({ name, url })),
    pages: {
      about: new URL("/about/", site.url).toString(),
      speaking: new URL("/speaking/", site.url).toString(),
      talks: new URL("/talks/", site.url).toString(),
      projects: new URL("/projects/", site.url).toString(),
      blog: new URL("/blog/", site.url).toString(),
    },
  };
}
