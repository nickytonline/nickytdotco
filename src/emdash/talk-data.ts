import type { InferCollectionData } from "emdash";
import { isNumber, isObject, isString } from "../utils/type-guards.ts";
import {
  asBlocks,
  asDate,
  asString,
  type PortableTextBlock,
} from "./fields.ts";

type EmDashTalk = InferCollectionData<"talks">;

/** The editable fields. EmDash adds the rest, such as ids and timestamps. */
export type TalkFields = Pick<
  EmDashTalk,
  | "title"
  | "date"
  | "end_date"
  | "upcoming"
  | "venue_name"
  | "venue_url"
  | "venue_location"
  | "tags"
  | "cover_image"
  | "cover_image_large"
  | "video_type"
  | "video_url"
  | "video_image_url"
  | "video_image_width"
  | "video_image_height"
  | "video_coming_soon"
  | "slide_deck"
  | "source_code"
  | "additional_links"
  | "session_url"
  | "registration_url"
  | "featured"
  | "promo"
  | "photos"
  | "content"
>;

export interface TalkVideo {
  url: string;
  type: "youtube" | "vimeo" | "custom";
  image?: { url: string; width: number; height: number };
}

export interface TalkLink {
  title: string;
  url: string;
}

export interface TalkPhoto {
  /** EmDash media URL, such as `/_emdash/api/media/file/{key}`. */
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface TalkData {
  title: string;
  date: Date;
  endDate?: Date;
  upcoming?: boolean;
  video?: TalkVideo;
  /** Past talk whose recording is not published yet. */
  videoComingSoon?: boolean;
  venue: { name: string; url?: string; location?: string };
  tags: string[];
  cover_image?: string;
  cover_image_large?: string;
  slideDeck?: string;
  sourceCode?: string;
  additionalLinks?: TalkLink[];
  sessionUrl?: string;
  registrationUrl?: string;
  featured?: boolean;
  promo?: string;
  photos?: TalkPhoto[];
  content: PortableTextBlock[];
}

export interface Talk {
  /** The slug in `/talks/{slug}/`. */
  id: string;
  data: TalkData;
}

function hasYouTubeVideoId(value: string): boolean {
  if (!URL.canParse(value)) return false;

  const url = new URL(value);
  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");

  const videoId =
    hostname === "youtu.be"
      ? url.pathname.split("/").find(Boolean)
      : hostname === "youtube.com" || hostname === "m.youtube.com"
        ? (url.searchParams.get("v") ??
          url.pathname.split("/").filter(Boolean).pop())
        : undefined;

  return Boolean(videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId));
}

function hasVimeoVideoId(value: string): boolean {
  if (!URL.canParse(value)) return false;

  const url = new URL(value);
  const hostname = url.hostname.toLowerCase();

  return (
    (hostname === "vimeo.com" || hostname.endsWith(".vimeo.com")) &&
    /\/\d+(?:\/|$)/.test(url.pathname)
  );
}

function videoProblem(video: TalkVideo): string | undefined {
  if (video.type === "youtube" && !hasYouTubeVideoId(video.url)) {
    return "YouTube videos must include a valid 11-character video ID";
  }

  if (video.type === "vimeo" && !hasVimeoVideoId(video.url)) {
    return "Vimeo videos must include a numeric video ID";
  }

  if (video.type === "custom" && !URL.canParse(video.url)) {
    return "Custom videos must have a full URL";
  }

  if (video.type === "custom" && !video.image) {
    return "Custom videos must include a preview image";
  }

  return undefined;
}

/** An unusable video is left out, so a typo in the admin can't break a page. */
function toVideo(fields: TalkFields, slug: string): TalkVideo | undefined {
  const url = asString(fields.video_url);
  const type = fields.video_type;

  if (!url || !type) return undefined;

  const video: TalkVideo = { url, type };
  const imageUrl = asString(fields.video_image_url);
  const width = fields.video_image_width;
  const height = fields.video_image_height;

  if (imageUrl && isNumber(width) && isNumber(height)) {
    video.image = { url: imageUrl, width, height };
  }

  const problem = videoProblem(video);

  if (problem) {
    console.error(`[talks] Ignoring the video on ${slug}: ${problem}.`);

    return undefined;
  }

  return video;
}

function fieldsOf<Value>(value: Value): Map<string, unknown> {
  return new Map(isObject(value) ? Object.entries(value) : []);
}

function toLinks<Value>(value: Value): TalkLink[] | undefined {
  if (!Array.isArray(value)) return undefined;

  const links = value.flatMap((item) => {
    const link = fieldsOf(item);
    const title = asString(link.get("title"));
    const url = asString(link.get("url"));

    return title && url ? [{ title, url }] : [];
  });

  return links.length > 0 ? links : undefined;
}

function toPhotos<Value>(value: Value): TalkPhoto[] | undefined {
  if (!Array.isArray(value)) return undefined;

  const photos = value.flatMap((item) => {
    const photo = fieldsOf(item);
    const src = asString(photo.get("src"));
    const alt = asString(photo.get("alt"));
    const width = photo.get("width");
    const height = photo.get("height");

    return src && alt && isNumber(width) && isNumber(height)
      ? [{ src, alt, width, height }]
      : [];
  });

  return photos.length > 0 ? photos : undefined;
}

/** Tags are one comma-separated text field in EmDash. */
function toTags<Value>(value: Value): string[] {
  if (!isString(value)) return [];

  return value.split(",").flatMap((tag) => tag.trim() || []);
}

export function mapTalkFields(fields: TalkFields, slug: string): TalkData {
  const date = asDate(fields.date);

  if (!date) throw new Error(`Talk ${slug} has no valid date.`);

  return {
    title: asString(fields.title) ?? slug,
    date,
    endDate: asDate(fields.end_date),
    upcoming: fields.upcoming === true,
    video: toVideo(fields, slug),
    videoComingSoon: fields.video_coming_soon === true,
    venue: {
      name: fields.venue_name,
      url: asString(fields.venue_url),
      location: asString(fields.venue_location),
    },
    tags: toTags(fields.tags),
    cover_image: asString(fields.cover_image),
    cover_image_large: asString(fields.cover_image_large),
    slideDeck: asString(fields.slide_deck),
    sourceCode: asString(fields.source_code),
    additionalLinks: toLinks(fields.additional_links),
    sessionUrl: asString(fields.session_url),
    registrationUrl: asString(fields.registration_url),
    featured: fields.featured === true,
    promo: asString(fields.promo),
    photos: toPhotos(fields.photos),
    content: asBlocks(fields.content),
  };
}
