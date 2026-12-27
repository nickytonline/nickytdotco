import process from "node:process";
import { defineConfig, sessionDrivers } from "astro/config";
import netlify from "@astrojs/netlify";
import { cacheNetlify } from "@astrojs/netlify/cache";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import varlockintegration from "@varlock/astro-integration";
import { ENV } from "varlock/env";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import expressiveCode from "astro-expressive-code";
import sitemap from "@astrojs/sitemap";
import { unified } from "@astrojs/markdown-remark";

import react from "@astrojs/react";
import { atproto } from "@emdash-cms/auth-atproto";
import emdash from "emdash/astro";
import { libsql } from "emdash/db";
import { blobs } from "./packages/emdash-netlify/src/index.ts";
import { resolveEmDashSiteUrl } from "./packages/emdash-netlify/src/site-url.ts";
import { embedPlugin } from "./src/emdash/embed-plugin.ts";
import { GUEST_AVATAR_HOSTS } from "./src/emdash/guest-avatar.ts";
import { guestAvatarPlugin } from "./src/emdash/guest-avatar-plugin.ts";

const onNetlify = process.env.NETLIFY === "true";

const isDeployPreview = process.env.CONTEXT === "deploy-preview";

const emdashConfig = {
  // Astro runs EmDash middleware during prerendering. Only the migration CLI
  // should change the schema, never a build or a request to a preview.
  migrations: { runtime: "check", dev: "check" },
  // Blobs stores are shared by every deploy of the site. Previews show
  // production media but keep their uploads and deletes to themselves.
  storage: isDeployPreview
    ? blobs({ store: "emdash-media-preview", fallbackStore: "emdash-media" })
    : blobs(),
  plugins: [embedPlugin(), guestAvatarPlugin()],
  // Cached pages are the same for everyone, so load the edit button in the
  // browser instead of rendering it into the page for signed-in editors.
  toolbar: "client",
  siteUrl: resolveEmDashSiteUrl({
    url: ENV.URL,
    deployPrimeUrl: ENV.DEPLOY_PRIME_URL,
    context: process.env.CONTEXT,
  }),
};

// Passkeys are tied to one domain and every deploy preview has its own, so
// previews also accept AT Protocol sign-in. Production never includes it.
if (isDeployPreview) {
  emdashConfig.authProviders = [
    atproto({
      // nickyt.online. The DID stays the same if the handle changes.
      allowedDIDs: ["did:plc:vug3vkycxfjbkiwsyyrak4gh"],
      // Admin
      defaultRole: 50,
    }),
  ];
}

if (ENV.EMDASH_TURSO_DATABASE_URL) {
  emdashConfig.database = libsql({
    url: ENV.EMDASH_TURSO_DATABASE_URL,
    authToken: ENV.TURSO_AUTH_TOKEN,
    migrationAuthTokenEnv: "TURSO_AUTH_TOKEN",
  });
}

/**
 * EmDash only writes trailing slashes in its sitemaps when the Astro config
 * says "always". Setting that for the whole site makes API routes without a
 * slash return 404, including the ones EmDash's admin calls, so only EmDash
 * sees it. Pages get their slash from netlify/edge-functions/trailing-slash.ts.
 */
function withTrailingSlashUrls(integration) {
  const setup = integration.hooks["astro:config:setup"];

  integration.hooks["astro:config:setup"] = (options) =>
    setup({
      ...options,
      config: { ...options.config, trailingSlash: "always" },
    });

  return integration;
}

// https://astro.build/config
const astroConfig = {
  output: "static",
  // EmDash publish routes call Astro.cache.invalidate. This provider turns
  // those tags into Netlify durable cache purges.
  cache: { provider: cacheNetlify() },
  // EmDash admin auth uses Astro sessions. @astrojs/netlify defaults sessions
  // to Netlify Blobs (`sessionDrivers.netlifyBlobs`). In local `astro dev`
  // that driver still calls `getStore()` and throws MissingBlobsEnvironmentError
  // unless `siteID` + `token` (or NETLIFY_BLOBS_CONTEXT) are present — the Vite
  // Blobs emulation does not always inject that context into the session path.
  // Use a filesystem driver locally; leave unset on Netlify so the adapter keeps
  // Blobs sessions in production.
  // Only for local `astro dev`: Edge Functions emulation boots Deno via
  // @netlify/edge-functions-dev, which crashes on Deno 2.9.6+
  // (`unexpected argument '--allow-scripts'`). Never pass this on Netlify
  // builds/deploys — production edge functions (e.g. /api/search rate
  // limit) must keep their default enabled behavior. Remove once
  // netlify/primitives#790 ships.
  adapter: netlify(
    onNetlify
      ? {}
      : {
          devFeatures: {
            edgeFunctions: false,
          },
        }
  ),
  site: "https://www.nickyt.co",
  compressHTML: true,
  image: {
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "cdn.thenewstack.io" },
      { protocol: "https", hostname: "labs.iximiuz.com" },
      {
        protocol: "https",
        hostname: "repository-images.githubusercontent.com",
      },
      { protocol: "https", hostname: "opengraph.githubassets.com" },
      ...GUEST_AVATAR_HOSTS.map((hostname) => ({
        protocol: "https",
        hostname,
      })),
    ],
  },
  integrations: [
    varlockintegration(),
    expressiveCode(),
    mdx(),
    react(),
    sitemap({
      filter(page) {
        const path = String(page).split("?")[0].replace(/\/$/, "");

        return (
          !path.endsWith("/tags-sitemap.xml") &&
          !path.endsWith("/sitemap.xml") &&
          // /cms/ is a legacy redirect to /blog/
          !path.endsWith("/cms")
        );
      },
      customSitemaps: [
        // EmDash serves these for collections with SEO turned on.
        "https://www.nickyt.co/sitemap-posts.xml",
        "https://www.nickyt.co/sitemap-talks.xml",
        "https://www.nickyt.co/sitemap-guests.xml",
        "https://www.nickyt.co/sitemap-livestreams.xml",
        "https://www.nickyt.co/tags-sitemap.xml",
      ],
    }),
    withTrailingSlashUrls(emdash(emdashConfig)),
  ],
  markdown: {
    processor: unified({
      rehypePlugins: [
        rehypeSlug,
        [
          rehypeAutolinkHeadings,
          {
            behavior: "append",
            properties: {
              className: ["heading-anchor"],
              ariaLabel: "Link to this section",
            },
            content: {
              type: "text",
              value: "#",
            },
          },
        ],
      ],
    }),
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        "@": "/src",
      },
    },
    build: {
      rollupOptions: {
        external: ["/pagefind/pagefind.js"],
      },
    },
    ssr: {
      // emdash/ui loads sanitize-html, a CommonJS package that require()s the
      // ESM-only htmlparser2. AWS Lambda (Netlify Functions) runs Node with
      // --no-experimental-require-module, so that throws ERR_REQUIRE_ESM and
      // every blog post returns a 500. `astro dev` does not reproduce it.
      // Bundle sanitize-html with all its transitive dependencies: Netlify's
      // file tracing misses any that stay external, so they would not ship.
      noExternal: [
        "sanitize-html",
        "htmlparser2",
        "escape-string-regexp",
        "is-plain-object",
        "parse-srcset",
        "postcss",
        "nanoid",
        "picocolors",
        "source-map-js",
        "launder",
        "dayjs",
      ],
    },
  },
  server: {
    port: ENV.PORT,
  },
};

if (!onNetlify) {
  astroConfig.session = {
    driver: sessionDrivers.fsLite({
      base: ".astro/sessions",
    }),
  };
}

export default defineConfig(astroConfig);
