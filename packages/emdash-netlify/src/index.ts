import { fileURLToPath } from "node:url";

/**
 * Serializable storage descriptor. Matches the shape `emdash()` expects
 * (`entrypoint` + `config`) without importing EmDash at config-evaluation
 * time.
 */
export interface StorageDescriptor {
  entrypoint: string;
  config: NetlifyBlobsStorageConfig;
}

export interface NetlifyBlobsStorageConfig {
  /** Netlify Blobs store name. Defaults to `emdash-media`. */
  store?: string;
  /**
   * Store to read files from when `store` does not have them. It is never
   * written to or deleted from, so a preview can show production media
   * without being able to change it.
   */
  fallbackStore?: string;
  /** Public URL prefix. EmDash serves bytes from this path. */
  baseUrl?: string;
  /**
   * Filesystem directory used when the process is not running on Netlify
   * (`astro dev`). Production functions use Blobs instead.
   */
  localDirectory?: string;
}

const storageEntrypoint = fileURLToPath(
  new URL("./storage/blobs.ts", import.meta.url)
);

/**
 * Netlify Blobs storage adapter for EmDash media.
 *
 * On Netlify the runtime reads and writes a site-wide Blobs store, which
 * persists across function invocations and deploys. Production builds always
 * select Blobs (Varlock omits `NETLIFY` from the SSR schema). `astro dev`
 * falls back to EmDash's local filesystem adapter so uploads work on disk.
 *
 * Signed direct-to-storage uploads are not supported. The admin falls back
 * to uploading through the EmDash API.
 */
export function blobs(
  config: NetlifyBlobsStorageConfig = {}
): StorageDescriptor {
  return {
    entrypoint: storageEntrypoint,
    config: {
      store: config.store ?? "emdash-media",
      fallbackStore: config.fallbackStore,
      baseUrl: config.baseUrl ?? "/_emdash/api/media/file",
      localDirectory: config.localDirectory ?? ".emdash/uploads",
    },
  };
}
