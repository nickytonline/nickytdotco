#!/usr/bin/env node
import { loadSearchBlogPosts } from "../src/lib/search/blogPosts.ts";
import { loadSearchTalks } from "../src/lib/search/talks.ts";
import { site } from "../src/data/site.ts";
import {
  SEARCH_EMBED_BATCH_DELAY_MS,
  SEARCH_EMBED_BATCH_SIZE,
  SEARCH_MAX_EMBED_CHARS,
} from "../src/lib/search/constants.ts";
import {
  excerptFromText,
  hashSearchContent,
  portableTextToSearchText,
  truncateForEmbedding,
} from "../src/lib/search/content.ts";
import { embedDocuments } from "../src/lib/search/embeddings.ts";
import {
  deleteMissingSearchDocuments,
  ensureSearchTable,
  loadContentHashes,
  updateSearchTexts,
  upsertSearchDocuments,
} from "../src/lib/search/turso.ts";
import type {
  SearchDocumentInput,
  SearchDocumentType,
} from "../src/lib/search/types.ts";
import { createClient } from "@libsql/client/http";
import { isString } from "../src/utils/type-guards.ts";

const VIDEO_SQL = `SELECT
    livestreams.id,
    livestreams.slug,
    livestreams.title,
    livestreams.description,
    group_concat(guests.title, ', ') AS guest_names
  FROM ec_livestreams AS livestreams
  LEFT JOIN _emdash_content_references AS refs
    ON refs.parent_group = livestreams.translation_group
  LEFT JOIN ec_guests AS guests
    ON guests.translation_group = refs.child_group
    AND guests.status = 'published'
    AND guests.deleted_at IS NULL
  WHERE livestreams.status = 'published'
    AND livestreams.deleted_at IS NULL
    AND livestreams.slug IS NOT NULL
    AND livestreams.youtube_stream_link IS NOT NULL
    AND livestreams.youtube_stream_link != ''
    AND (
      livestreams.youtube_stream_link LIKE '%v=___________%'
      OR livestreams.youtube_stream_link LIKE '%youtu.be/___________%'
      OR livestreams.youtube_stream_link LIKE '%/live/___________%'
    )
  GROUP BY livestreams.id
  ORDER BY livestreams.date DESC`;

function siteUrl(pathname: string): string {
  return new URL(pathname, `${site.url}/`).toString();
}

function asString<Value>(value: Value): string | undefined {
  return isString(value) && value.trim() ? value : undefined;
}

function buildDocument(input: {
  id: string;
  url: string;
  title: string;
  excerpt: string;
  type: SearchDocumentType;
  body: string;
}): SearchDocumentInput {
  const textToEmbed = truncateForEmbedding(
    [input.title, input.excerpt, input.body].filter(Boolean).join("\n\n"),
    SEARCH_MAX_EMBED_CHARS
  );

  return {
    id: input.id,
    url: input.url,
    title: input.title,
    excerpt: input.excerpt || excerptFromText(input.body),
    type: input.type,
    textToEmbed,
  };
}

async function collectBlogDocuments(): Promise<SearchDocumentInput[]> {
  const url = process.env.EMDASH_TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url || !authToken) {
    throw new Error(
      "Blog indexing requires EMDASH_TURSO_DATABASE_URL and TURSO_AUTH_TOKEN."
    );
  }

  const db = createClient({ url, authToken });
  let posts;

  try {
    posts = await loadSearchBlogPosts(db);
  } finally {
    db.close();
  }

  const documents: SearchDocumentInput[] = [];

  for (const post of posts) {
    const slug = post.slug;
    const title = asString(post.data?.title);

    if (!slug || !title) {
      continue;
    }

    const body = portableTextToSearchText(post.data?.content);

    const excerpt =
      asString(post.data?.excerpt) ??
      asString(post.data?.description) ??
      excerptFromText(body);

    documents.push(
      buildDocument({
        id: `blog:${slug}`,
        url: siteUrl(`/blog/${slug}/`),
        title,
        excerpt,
        type: "Post",
        body,
      })
    );
  }

  return documents;
}

async function collectTalkDocuments(): Promise<SearchDocumentInput[]> {
  const url = process.env.EMDASH_TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url || !authToken) {
    throw new Error(
      "Talk indexing requires EMDASH_TURSO_DATABASE_URL and TURSO_AUTH_TOKEN."
    );
  }

  const db = createClient({ url, authToken });
  let talks;

  try {
    talks = await loadSearchTalks(db);
  } finally {
    db.close();
  }

  return talks.map((talk) => {
    const body = portableTextToSearchText(talk.content);

    return buildDocument({
      id: `talk:${talk.slug}`,
      url: siteUrl(`/talks/${talk.slug}/`),
      title: talk.title,
      excerpt: excerptFromText([talk.venue, body].filter(Boolean).join(". ")),
      type: "Talk",
      body,
    });
  });
}

async function collectVideoDocuments(): Promise<{
  documents: SearchDocumentInput[];
  available: boolean;
}> {
  const url = process.env.EMDASH_TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url || !authToken) {
    console.warn(
      "Skipping stream documents; EMDASH_TURSO_DATABASE_URL / TURSO_AUTH_TOKEN are not set."
    );

    return { documents: [], available: false };
  }

  const db = createClient({
    url,
    authToken,
  });

  const result = await db.execute(VIDEO_SQL);

  return {
    available: true,
    documents: result.rows.flatMap((row) => {
      const title = asString(row.title);
      const slug = asString(row.slug);
      const guestNames = asString(row.guest_names);
      const description = asString(row.description);

      if (!title || !slug || !description) {
        return [];
      }

      return [
        buildDocument({
          id: `video:${String(row.id)}`,
          url: siteUrl(`/videos/${slug}/`),
          title,
          excerpt: excerptFromText(description),
          type: "Stream",
          body: [guestNames, description].filter(Boolean).join("\n\n"),
        }),
      ];
    }),
  };
}

async function indexSearchDocuments() {
  const videos = await collectVideoDocuments();

  const documents = [
    ...(await collectBlogDocuments()),
    ...(await collectTalkDocuments()),
    ...videos.documents,
  ];

  console.log(`Collected ${documents.length} search documents.`);
  await ensureSearchTable();
  const existingHashes = await loadContentHashes();

  const staleOrNew = documents.filter((document) => {
    const hash = hashSearchContent(document.textToEmbed);

    return existingHashes.get(document.id) !== hash;
  });

  console.log(
    `${staleOrNew.length} document(s) need embeddings (${documents.length - staleOrNew.length} unchanged).`
  );

  if (staleOrNew.length > 0) {
    for (let i = 0; i < staleOrNew.length; i += SEARCH_EMBED_BATCH_SIZE) {
      const chunk = staleOrNew.slice(i, i + SEARCH_EMBED_BATCH_SIZE);
      console.log(
        `Embedding batch ${Math.floor(i / SEARCH_EMBED_BATCH_SIZE) + 1}/${Math.ceil(staleOrNew.length / SEARCH_EMBED_BATCH_SIZE)} (${chunk.length} docs)`
      );

      const vectors = await embedDocuments(
        chunk.map((document) => document.textToEmbed)
      );

      await upsertSearchDocuments(
        chunk.map((document, index) => ({
          ...document,
          contentHash: hashSearchContent(document.textToEmbed),
          embedding: vectors[index],
        }))
      );

      if (i + SEARCH_EMBED_BATCH_SIZE < staleOrNew.length) {
        await new Promise((resolve) =>
          setTimeout(resolve, SEARCH_EMBED_BATCH_DELAY_MS)
        );
      }
    }
  }

  const keepIds = documents.map((document) => document.id);

  if (!videos.available) {
    for (const id of existingHashes.keys()) {
      if (id.startsWith("video:")) {
        keepIds.push(id);
      }
    }

    console.warn(
      "Preserving existing stream documents; guest Turso was unavailable."
    );
  }

  await deleteMissingSearchDocuments(keepIds);
  await updateSearchTexts(
    documents.map((document) => ({
      id: document.id,
      searchText: document.textToEmbed,
    }))
  );
  console.log("Search index updated.");
}

indexSearchDocuments().catch((error) => {
  console.error(error);
  process.exit(1);
});
