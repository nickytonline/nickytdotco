/**
 * One-off: bring the EmDash `talks` collection in line with
 * src/content/talks/*.md. Safe to re-run. Delete it with the markdown.
 *
 *   npx emdash login --url <site>                    (also refreshes the token)
 *   node bin/migrateTalks.ts --url <site>            (dry run)
 *   node bin/migrateTalks.ts --url <site> --apply
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import {
  EmDashClient,
  markdownToPortableText,
  portableTextToMarkdown,
} from "emdash/client";
import { load } from "js-yaml";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkSmartypants from "remark-smartypants";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { mapTalkFields, type TalkFields } from "../src/emdash/talk-data.ts";

interface TalkFrontmatter {
  title: string;
  date: Date;
  endDate?: Date;
  upcoming?: boolean;
  video?: {
    url: string;
    type: "youtube" | "vimeo" | "custom";
    image?: { url: string; width: number; height: number };
  };
  videoComingSoon?: boolean;
  venue: { name: string; url?: string; location?: string };
  tags: string[];
  cover_image?: string;
  cover_image_large?: string;
  slideDeck?: string;
  sourceCode?: string;
  additionalLinks?: Array<{ title: string; url: string }>;
  sessionUrl?: string;
  registrationUrl?: string;
  featured?: boolean;
  promo?: string;
  photos?: Array<{ src: string; alt: string }>;
}

const FIELDS = [
  "title",
  "date",
  "end_date",
  "upcoming",
  "venue_name",
  "venue_url",
  "venue_location",
  "tags",
  "cover_image",
  "cover_image_large",
  "video_type",
  "video_url",
  "video_image_url",
  "video_image_width",
  "video_image_height",
  "video_coming_soon",
  "slide_deck",
  "source_code",
  "additional_links",
  "session_url",
  "registration_url",
  "featured",
  "promo",
  "photos",
  "content",
] as const satisfies Array<keyof TalkFields>;

const TALKS_DIR = path.join(import.meta.dirname, "../src/content/talks");
const BACKUP_DIR = path.join(homedir(), ".emdash-talks-backups");
const CONCURRENCY = 4;

/** These were bundled assets. They now live under public/. */
const PHOTO_SIZES = new Map([
  ["/assets/talks/aaif-toronto-2026/photo-1.jpg", [1280, 720]],
  ["/assets/talks/aaif-toronto-2026/photo-2.jpg", [960, 1280]],
  ["/assets/talks/aaif-toronto-2026/photo-3.jpg", [1280, 960]],
  ["/assets/talks/aaif-toronto-2026/photo-4.jpg", [1280, 720]],
  ["/assets/talks/aaif-toronto-2026/photo-5.jpg", [1280, 720]],
]);

function photo({ src, alt }: { src: string; alt: string }) {
  const publicSrc = src.replace(/^(\.\.\/)+assets\//, "/assets/");
  const size = PHOTO_SIZES.get(publicSrc);

  if (!size) throw new Error(`Unknown photo size: ${src}`);

  return { src: publicSrc, alt, width: size[0], height: size[1] };
}

/** Astro rendered curly quotes and dashes, so store them that way. */
async function bodyToPortableText(body: string) {
  const markdown = body
    .replace(/<a href="([^"]+)">([^<]*)<\/a>/g, "[$2]($1)")
    .replace(/<\/?p>/g, "")
    // Nested emphasis would be written back as bold.
    .replace(/_\*([^*]+)\*_/g, "_$1_");

  const typeset = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkSmartypants)
    .use(remarkStringify, { bullet: "-" })
    .process(markdown);

  return markdownToPortableText(String(typeset).trim()).map((block, index) => ({
    ...block,
    _key: block._key ?? `b${index}`,
  }));
}

async function readTalk(file: string) {
  const raw = await readFile(path.join(TALKS_DIR, file), "utf8");
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);

  if (!match) throw new Error(`${file} has no frontmatter.`);

  // SAFETY: these files passed the Astro collection schema on every build.
  const talk = load(match[1]) as TalkFrontmatter;
  const slug = file.slice(0, -".md".length);

  const fields: TalkFields = {
    title: talk.title,
    date: new Date(talk.date).toISOString(),
    end_date: talk.endDate && new Date(talk.endDate).toISOString(),
    upcoming: talk.upcoming ?? false,
    venue_name: talk.venue.name,
    venue_url: talk.venue.url,
    venue_location: talk.venue.location,
    tags: talk.tags.join(", "),
    cover_image: talk.cover_image,
    cover_image_large: talk.cover_image_large,
    video_type: talk.video?.type,
    video_url: talk.video?.url,
    video_image_url: talk.video?.image?.url,
    video_image_width: talk.video?.image?.width,
    video_image_height: talk.video?.image?.height,
    video_coming_soon: talk.videoComingSoon ?? false,
    slide_deck: talk.slideDeck,
    source_code: talk.sourceCode,
    additional_links: talk.additionalLinks,
    session_url: talk.sessionUrl,
    registration_url: talk.registrationUrl,
    featured: talk.featured ?? false,
    promo: talk.promo,
    photos: talk.photos?.map(photo),
    content: await bodyToPortableText(match[2]),
  };

  const mapped = mapTalkFields(fields, slug);

  if (Boolean(talk.video) !== Boolean(mapped.video)) {
    throw new Error(`${slug}: the site would drop this video.`);
  }

  if (!isDeepStrictEqual(mapped.tags, talk.tags)) {
    throw new Error(`${slug}: tags do not survive the round trip.`);
  }

  return { slug, fields };
}

/** Portable Text keys are random, so compare the text they produce. */
function comparable<Value>(field: (typeof FIELDS)[number], value: Value) {
  if (field === "content") {
    return Array.isArray(value) ? portableTextToMarkdown(value) : "";
  }

  if (field === "date" || field === "end_date") {
    return value ? new Date(String(value)).getTime() : null;
  }

  if (["upcoming", "featured", "video_coming_soon"].includes(field)) {
    return Boolean(value);
  }

  return value ?? null;
}

async function inBatches<Item>(
  items: Item[],
  run: (item: Item) => Promise<void>
): Promise<void> {
  for (let index = 0; index < items.length; index += CONCURRENCY) {
    await Promise.all(items.slice(index, index + CONCURRENCY).map(run));
  }
}

async function createClient(url: URL): Promise<EmDashClient> {
  const baseUrl = url.origin;

  if (url.hostname === "localhost") {
    return new EmDashClient({ baseUrl, devBypass: true });
  }

  let token = process.env.EMDASH_TOKEN;

  if (!token) {
    const file = path.join(homedir(), ".config/emdash/auth.json");
    token = JSON.parse(await readFile(file, "utf8"))[baseUrl]?.accessToken;
  }

  if (!token) {
    throw new Error(`Not signed in. Run: npx emdash login --url ${baseUrl}`);
  }

  return new EmDashClient({ baseUrl, token });
}

const { values: args } = parseArgs({
  options: { url: { type: "string" }, apply: { type: "boolean" } },
});

if (!args.url) throw new Error("Pass --url with the site to migrate.");

const url = new URL(args.url);
const client = await createClient(url);

const talks = await Promise.all(
  (await readdir(TALKS_DIR)).filter((f) => f.endsWith(".md")).map(readTalk)
);

async function readExisting() {
  const ids: string[] = [];

  for await (const item of client.listAll("talks", { limit: 100 })) {
    ids.push(item.id);
  }

  const items: Array<Awaited<ReturnType<EmDashClient["get"]>>> = [];
  await inBatches(ids, async (id) => {
    items.push(await client.get("talks", id, { raw: true }));
  });

  return new Map(items.map((item) => [item.slug, item]));
}

type Existing = Awaited<ReturnType<typeof readExisting>>;

function planChanges(existing: Existing) {
  return talks.flatMap(({ slug, fields }) => {
    const item = existing.get(slug);

    const changed = FIELDS.filter(
      (field) =>
        !item ||
        !isDeepStrictEqual(
          comparable(field, item.data[field]),
          comparable(field, fields[field])
        )
    );

    return changed.length > 0 || item?.status !== "published"
      ? [{ slug, fields, item, changed }]
      : [];
  });
}

const existing = await readExisting();
const plan = planChanges(existing);
const collection = await client.collection("talks");
const needsPhotos = !collection.fields.some(({ slug }) => slug === "photos");
const known = new Set(talks.map(({ slug }) => slug));
const extra = [...existing.keys()].filter((slug) => !known.has(slug ?? ""));

console.log(`${url.origin}: ${existing.size} talks, ${talks.length} files`);

if (needsPhotos) console.log("  add field: photos (json)");

for (const { slug, item, changed } of plan) {
  console.log(item ? `  update ${slug}: ${changed.join(", ")}` : `  + ${slug}`);
}

if (extra.length > 0) console.log("  only in EmDash, left alone:", extra);

if (!args.apply) {
  console.log(`Dry run. ${plan.length} talks to write. Add --apply to write.`);
} else {
  await mkdir(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replaceAll(":", "-");
  const backup = path.join(BACKUP_DIR, `${url.hostname}-${stamp}.json`);
  await writeFile(backup, JSON.stringify([...existing.values()], null, 2));
  console.log(`Backup: ${backup}`);

  if (needsPhotos) {
    await client.createField("talks", {
      slug: "photos",
      type: "json",
      label: "Photos",
    });
  }

  await inBatches(plan, async ({ slug, fields, item, changed }) => {
    if (item) {
      const data = Object.fromEntries(
        changed.map((field) => [field, fields[field] ?? null])
      );

      await client.update("talks", item.id, { data, _rev: item._rev });
      await client.publish("talks", item.id);
    } else {
      const data = Object.fromEntries(
        FIELDS.flatMap((field) =>
          fields[field] === undefined ? [] : [[field, fields[field]]]
        )
      );

      const created = await client.create("talks", { slug, data });
      await client.publish("talks", created.id);
    }
  });

  const left = planChanges(await readExisting());

  if (left.length > 0) {
    console.error(
      "Still different:",
      left.map(({ slug }) => slug)
    );
    process.exitCode = 1;
  } else {
    console.log(`Done. All ${talks.length} talks match the markdown.`);
  }
}
