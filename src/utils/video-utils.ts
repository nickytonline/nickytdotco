import type { Talk } from "../emdash/talks";
import { youtubeThumbnailUrl } from "./card-thumbnail";

const PLACEHOLDER_IMAGE = "/assets/talks/no-video-thumb.svg";

export function extractYouTubeVideoId(url: string): string | undefined {
  return (
    url.match(/(?:v=|youtu\.be\/|\/live\/)([A-Za-z0-9_-]{11})/)?.[1] ??
    undefined
  );
}

/**
 * Get the thumbnail URL for a talk
 * @param talk - The talk to get the thumbnail URL for
 * @returns The thumbnail URL
 */
export function getThumbnailUrl(talk: Talk) {
  if (talk.data.video?.image) {
    return talk.data.video.image.url;
  }

  if (talk.data.video?.type === "youtube") {
    const videoId = talk.data.video.url.match(
      new RegExp(
        String.raw`(?:youtube\.com/(?:[^/]+/.+/|(?:v|e(?:mbed)?)/|.*[?&]v=)|youtu\.be/)([^"&?/\s]{11})`
      )
    )?.[1];

    if (videoId) {
      return youtubeThumbnailUrl(videoId);
    }
  }

  if (talk.data.video?.type === "vimeo") {
    const videoId = talk.data.video.url.match(/(?:vimeo\.com\/)(\d+)/)?.[1];

    if (videoId) {
      return `https://vumbnail.com/${videoId}.jpg`;
    }
  }

  return PLACEHOLDER_IMAGE;
}
