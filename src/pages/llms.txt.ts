import { getCollection, getLiveCollection } from "astro:content";
import type { APIContext } from "astro";
import { site, speakingHighlights } from "../data/site";
import { isTalkUpcoming } from "../utils/cdn-cache";
import { getBlogListing } from "../emdash/blog";
import {
  cacheRenderedContent,
  combineCacheHints,
  MIXED_FEED_CACHE_MAX_AGE_SECONDS,
} from "../utils/route-cache";

export const prerender = false;

export async function GET(context: APIContext) {
  const { posts: blog, cacheHint } = await getBlogListing();

  const talks = await getCollection("talks");
  const streamsResult = await getLiveCollection("streamVideos");
  const streams = streamsResult.entries ?? [];

  const sortedPosts = blog
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
    .slice(0, 20);

  const now = Date.now();

  const sortedTalks = talks
    .filter((talk) => !isTalkUpcoming(talk.data, now))
    .sort((a, b) => {
      const dateA = new Date(a.data.date || 0).getTime();
      const dateB = new Date(b.data.date || 0).getTime();

      return dateB - dateA;
    })
    .slice(0, 10);

  const sortedStreams = streams
    .filter(({ data }) => data.slug && new Date(data.date).getTime() <= now)
    .sort(
      (a, b) =>
        new Date(b.data.date).getTime() - new Date(a.data.date).getTime()
    )
    .slice(0, 10);

  const header = `# Nick Taylor (@nickytonline) - Software Engineer & Developer Advocate

> ${site.shortDesc}

Nick Taylor (@nickytonline) works in developer relations at Pomerium. He is a GitHub Star, an Agentic AI Foundation ambassador, an AWS Community Builder and a Microsoft MVP.

## About
- [About Nick Taylor](${site.url}/about/): Background, open source work and contact details.
- [Speaking](${site.url}/speaking/): Topics, speaker bio and booking information. Nick has spoken at ${speakingHighlights}.
- [Social profiles](${site.url}/socials/): GitHub, YouTube, LinkedIn and other profiles.

## Projects and writing
- [Projects](${site.url}/projects/): Furniture Lab (a furniture assembly demo using HTML in canvas), Pomerium Quest (a game about access policies), TypeScript MCP templates and developer tools.
- [Blog](${site.url}/blog/): Articles on web development, AI agents, open source and developer tools.
- [Model Context Protocol](${site.url}/mcp/): Server tutorials, MCP Apps, demos and authorization.
- [Zero Trust security](${site.url}/zero-trust-security/): Nick's work on identity and access at Pomerium.
- [Newsletter](${site.url}/newsletter/): One Tip a Week and recent issues.

## Talks and streams
- [Conference talks](${site.url}/talks/): Presentations, slides and recordings.
- [Watch](${site.url}/watch/): Livestream schedule and channels.
- [Livestream archive](${site.url}/videos/): Past streams with guest details and recordings.

## License
All blog posts, articles, and written content are licensed under Creative Commons Attribution 4.0 International (CC BY 4.0).

You are free to share and adapt this content for any purpose, even commercially, with attribution:
- Credit: Nick Taylor (@nickytonline)
- Link to original content
- License: https://creativecommons.org/licenses/by/4.0/

## Contact
- Email: nick@nickyt.co
- GitHub: https://github.com/nickytonline`;

  const recentPosts = sortedPosts.length
    ? `\n\n## Recent Blog Posts\n${sortedPosts
        .map((post) => `- [${post.data.title}](${site.url}/blog/${post.id}/)`)
        .join("\n")}`
    : "";

  const recentTalks = sortedTalks.length
    ? `\n\n## Recent Talks\n${sortedTalks
        .map((talk) => `- [${talk.data.title}](${site.url}/talks/${talk.id}/)`)
        .join("\n")}`
    : "";

  const recentStreams = sortedStreams.length
    ? `\n\n## Recent Streams\n${sortedStreams
        .map(
          (stream) =>
            `- [${stream.data.title}](${site.url}/videos/${stream.data.slug}/)`
        )
        .join("\n")}`
    : "";

  const content = `${header}${recentPosts}${recentTalks}${recentStreams}\n`;

  const response = new Response(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });

  if (streamsResult.error) {
    // Serve the posts, but don't cache a feed that is missing its videos.
    console.error("Error loading stream videos:", streamsResult.error);

    return response;
  }

  cacheRenderedContent(
    response.headers,
    context.cache,
    combineCacheHints(cacheHint, streamsResult.cacheHint),
    MIXED_FEED_CACHE_MAX_AGE_SECONDS
  );

  return response;
}
