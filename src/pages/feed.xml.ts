import rss from "@astrojs/rss";
import { getLiveCollection } from "astro:content";
import { site } from "../data/site";
import type { APIContext } from "astro";
import { getBlogListing } from "../emdash/blog";
import {
  cacheRenderedContent,
  combineCacheHints,
  MIXED_FEED_CACHE_MAX_AGE_SECONDS,
} from "../utils/route-cache";

export const prerender = false;

export async function GET(context: APIContext) {
  const { posts: blog, cacheHint } = await getBlogListing();

  const videosResult = await getLiveCollection("streamVideos");
  const now = new Date();

  const videos = (videosResult.entries ?? []).filter(
    (e) => new Date(e.data.date) < now
  );

  const blogItems = blog.map((post) => ({
    title: post.data.title,
    pubDate: post.data.date,
    description: post.data.excerpt || post.data.description || "",
    link: `/blog/${post.id}/`,
    categories: post.data.tags,
  }));

  const videoItems = videos.map((video) => ({
    title: video.data.title,
    pubDate: new Date(video.data.date),
    description: video.data.description || "",
    link: `/videos/${video.data.slug}/`,
    categories: ["video"],
  }));

  const items = [...blogItems, ...videoItems].sort(
    (a, b) => b.pubDate.getTime() - a.pubDate.getTime()
  );

  const response = await rss({
    title: site.name,
    description: site.shortDesc,
    site: context.site?.toString() || site.url,
    items,
    customData: `<language>en-us</language>`,
  });

  if (videosResult.error) {
    // Serve the posts, but don't cache a feed that is missing its videos.
    console.error("Error loading stream videos:", videosResult.error);

    return response;
  }

  cacheRenderedContent(
    response.headers,
    context.cache,
    combineCacheHints(cacheHint, videosResult.cacheHint),
    MIXED_FEED_CACHE_MAX_AGE_SECONDS
  );

  return response;
}
