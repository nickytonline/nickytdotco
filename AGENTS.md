# Repository Guidelines (TOC Style)

## Quick Start

- Install Vite+ CLI: `curl -fsSL https://vite.plus | bash` (one-time setup, see [guide](https://viteplus.dev/guide/)).
- Install deps: `vp install` (Node.js 22+).
- Dev server: `vp run dev` (runs Astro dev on port 4321; do **not** use `vp dev`, which starts Vite's raw server on port 5173).
- Build pipeline: `vp run build`.
- Preview build: `vp run preview`.
- Format/lint: `vp fmt .`, `vp fmt --check .`, `vp lint .`, `vp lint --fix .`.
- Type check: `vp dlx astro check`.

## Architecture

- Stack: Astro 5.x SSG, React for interactivity, MDX content, Tailwind v4.
- Search: Turso vector search via `GET /api/search` (Gemini embeddings); Cmd-K dialog in `src/components/Search.tsx` searches after 500ms debounce once 2 characters are typed (Enter still searches immediately / opens a result). Query strings are capped at 200 chars; query embeddings are cached in Turso. `/api/search` is rate-limited at the Netlify edge (20 req/IP/min).
- Deploy: Netlify (`netlify.toml`).

## Where Things Live

- Routes: `src/pages/`.
- UI: `src/components/`, `src/layouts/`.
- Content: `src/content/` (schemas in `src/content/config.ts`).
- Live loaders: `src/content/loaders/`, config in `src/live.config.ts`.
- Styles: `src/styles/` (globals in `src/styles/global.css`).
- Static: `public/`.
- E2E tests: `e2e/`, config in `playwright.config.ts`.

## Content & Routing

- Blog: EmDash `posts` collection. Public reads and search indexing use the EmDash database; there is no seed fallback. Pages load posts through `src/emdash/blog.ts`. Public URLs stay `/blog/{slug}`. Cover images are the `cover_image` string (a path under `public/assets/images/posts/`) displayed in the article. Inline images are Portable Text `image` blocks with `asset.url` set to that public path or a remote URL. The import skips media download, so those files stay in `public/` and were not copied into EmDash storage.
- Social cards: `MainLayout.astro` generates every page's Open Graph and Twitter image URL through `src/utils/social-image.ts`. These generated cards always override EmDash SEO images, covers and video thumbnails. `/og.png` renders a 1200×630 PNG on demand using Satori and Resvg, the site's bundled display fonts, and light-theme tokens from `global.css`. The template in `src/lib/social-card.tsx` measures and scales titles to fit beside `src/assets/social-portrait.jpg` (a resized copy of the homepage portrait). Use `socialTitle` for a shorter card headline. Cards are CDN-cached by title, section and design version; bump `v` in the URL helper when changing the template. Blog JSON-LD uses the same generated image. No CMS fields, media uploads or blob storage are needed.
- Social card failures: `src/lib/social-card-response.ts` catches renderer initialization and rendering errors and serves the pre-generated `src/assets/social-card-fallback.png` with HTTP 200 and a 60-second browser/CDN TTL (no durable caching). Regenerate that PNG with `renderSocialCard("Learn. Build. Share.", "Nick Taylor")` when the template changes. It is bundled as bytes, so the fallback needs no renderer or network request.
- Social card fonts and request limits: bundle Latin, Latin Extended and Vietnamese Barlow subsets. Unsupported scripts/emoji deliberately use the generic fallback rather than dropping glyphs or fetching external fonts. `/og.png` rejects oversized or duplicate rendering parameters before rendering, and `netlify/edge-functions/social-card-rate-limit.ts` limits requests to 120 per IP/domain per minute.
- Social card signing: `OG_IMAGE_SIGNING_SECRET` is a required server-only secret in Varlock/1Password and Netlify Builds **and** Functions. Generate 64 random bytes with `openssl rand -hex 64`; the code decodes the 128 hex characters into the HMAC key. `src/lib/social-card-signature.ts` signs a domain-separated, canonical title/section/version payload with HMAC-SHA-512 and keeps the complete MAC. Missing, modified or invalid signatures receive an uncached 403 **before** importing the renderer. The CDN cache key includes `sig`. URLs do not expire; rotating the secret invalidates old URLs, so rebuild pages and account for third-party preview caches when rotating. Only site page rendering signs URLs; never expose a public signing endpoint. HMAC avoids the quantum-vulnerable public-key algorithms, but this does not claim the entire delivery stack is post-quantum secure.
- Talks: EmDash `talks` collection, with no fallback. Pages load talks through `src/emdash/talks.ts`, which maps the flat EmDash fields (`venue_name`, `video_url`) to the shape in `src/emdash/talk-data.ts`. Public URLs stay `/talks/{slug}`. `tags` is one comma-separated text field. `photos` is a JSON list of `{ src, alt, width, height }`, where `src` is an uploaded EmDash media URL (`/_emdash/api/media/file/…`). Cover images are paths under `public/assets/talks/`.
- Guests: EmDash `guests` collection. `avatar_url` is a pasted image URL from a guest's social profile, or an EmDash media path. Only hosts in `src/emdash/guest-avatar.ts` load; anything else shows the default avatar. LinkedIn image URLs expire, so upload those photos to EmDash instead. The admin shows a preview beside the URL through `src/emdash/guest-avatar-plugin.ts`, which the field selects with `widget: "nickyt-guest-avatar:avatar-url"` in the EmDash database.
- Sitemaps: EmDash serves `/sitemap-{posts,talks,guests,livestreams}.xml`. A collection is only listed while SEO is turned on for it in the EmDash admin, and new entries can take up to an hour to appear. `withTrailingSlashUrls` in `astro.config.mjs` gives those URLs their trailing slash; don't set `trailingSlash: "always"` for the whole site, because API routes would return 404. Tags are ours (`src/pages/tags-sitemap.xml.ts`), and `@astrojs/sitemap` lists the main pages and builds `/sitemap-index.xml`.
- Drafts: excluded from production builds.
- RSS: `src/pages/feed.xml.ts`, `src/pages/stream-schedule-feed.xml.ts`.

## Env & Integrations

- Env schema: `.env.schema`, types: `env.d.ts` (Varlock).
- Required vars for the site: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `TURSO_SEARCH_DATABASE_URL`, `TURSO_SEARCH_AUTH_TOKEN`, `GITHUB_TOKEN`, `DEV_API_KEY`, `GEMINI_API_KEY`, `URL`.
- Search indexing uses `env/search/.env.schema` (`GEMINI_API_KEY`, `TURSO_SEARCH_*`, required `EMDASH_TURSO_DATABASE_URL` and shared `TURSO_AUTH_TOKEN` for posts and talks, optional `TURSO_DATABASE_URL` for stream guests), invoked as `varlock run --path env/search -- ...` from `package.json`. Live streams and schedule come from Turso via Astro live loaders (`streamVideos`, `streamSchedule`). Embeddings run in `.github/workflows/index-search.yml` on **push to `main`**, **workflow_dispatch**, and when production SSR pages (`/`, `/watch`, `/newsletter`) regenerate after CDN cache expiry. Those Netlify functions detect production from `Astro.locals.netlify.context.deploy.context` (not `process.env.CONTEXT`, which is outside the Varlock schema and unset in the SSR bundle), dispatch the workflow with `GITHUB_TOKEN` (`actions:write`) at most once per hour, and log `[search-reindex] Kicked off…` or a skip reason when they run. Not during the Netlify build and not on PRs. Batches of 5 with a 5s pause so Gemini rate limits are tolerated; content hashes skip unchanged docs.

## Testing

### Unit / component (Vitest)

- Colocated under `src/` as `*.test.ts` / `*.test.tsx` (configured in `vite.config.ts` `test.include`).
- Run with `vp test` / `vp test run` (or `vp run test`).
- Prefer Vitest + Testing Library for interactive React behavior (focus, clicks, keyboard). Skip for static Astro markup.
- CI: `.github/workflows/vitest.yml` runs `vp test run` on pull requests (no app secrets).

### E2E (Playwright)

- Playwright specs live in `e2e/`; run with `vp run test:e2e` (`test:e2e:ui` for UI mode, `test:e2e:report` to reopen the last HTML report).
- Locally, tests run against a real production build, not the dev server: `playwright.config.ts`'s `webServer` builds and serves via `npx varlock run -- netlify serve` unless `PLAYWRIGHT_BASE_URL` is set. This is required, not optional — `astro preview` throws ("adapter does not support the preview command") because `@astrojs/netlify` has no preview entrypoint, and search hits the production `/api/search` function against the Turso index.
- `netlify-cli` is expected as a **global** install (`npm install -g netlify-cli`), not a project dependency — it's Netlify's own recommended install method and avoids ~400 extra packages in `node_modules` for something CI never touches. `webServer.command` checks `command -v netlify` first and fails with an install hint if it's missing.
- `varlock run --` matters: it resolves real secrets before `netlify serve`'s own `.env.development` injection runs, so the real values win instead of the raw unresolved `op://...` reference strings.
- CI (`.github/workflows/e2e.yml`) does not build at all — it polls the `deploy/netlify` commit status until Netlify's own build finishes, then sets `PLAYWRIGHT_BASE_URL` to that deploy preview's URL. This tests the real deployed environment (real edge/geo behavior, real search API) and needs no app secrets in the workflow at all, since Netlify's own build environment already has them. PR-only: Netlify only posts that commit status for deploy previews, not for direct pushes to `main` — a push to `main` has already passed this check on its PR beforehand.

## Code Standards

- Formatting: Oxfmt (`vp fmt`); linting: Oxlint (`vp lint`).
- **Before every commit**, run `vp fmt .` then `vp fmt --check .` (or `npm run format`). Netlify `npm run build` starts with `format:check` and fails the whole deploy if Oxfmt is unhappy. Use `vp fmt` (reads `vite.config.ts` `fmt`, including `printWidth: 80`). Do **not** run bare `oxfmt` from `node_modules` — that uses defaults and will not match CI.
- Pre-commit hook: this repo already has one. `prepare` runs `vp config`, which installs `.vite-hooks/pre-commit` (`vp staged` on matching staged files). Locally that is the Husky-style hook. Cursor Cloud sets `core.hooksPath` to its own agent hooks, so **the Vite+ hook does not run on agent commits** — format in the same turn as the commit.
- TypeScript: explicit types when helpful; unused vars use `_` prefix.
- Naming: content slugs are kebab-case.

## Design System & Styling

- Before changing the UI, read the [design guide](.github/instructions/design-system.instructions.md). Establish hierarchy with typography, spacing and alignment first.
- Add decoration or animation only when it serves a clear purpose. Ask what readers would lose if you removed it. If you cannot name a benefit, leave it out.
- Respect `prefers-reduced-motion` and make sure feedback remains clear without motion.
- Tailwind v4 theme tokens live in `src/styles/global.css` under `:root`, `.dark`, and `@theme inline`.
- Prefer semantic color utilities: `bg-background`, `text-foreground`, `text-muted-foreground`, `bg-card`, `text-card-foreground`, `bg-secondary`, `text-secondary-foreground`, `bg-popover`, `text-popover-foreground`, `border-border`, `text-brand`, `bg-brand-solid`, `bg-brand-solid-hover`, `bg-brand-soft`, `border-brand`, `border-brand-border`, `text-destructive`, `text-warning-foreground`, and `bg-warning-soft`.
- Full token-to-utility mapping (surfaces, text, borders/focus, brand, status, third-party) is kept in sync in `.github/instructions/design-system.instructions.md` — update both files together when tokens change.
- Do not introduce raw palette classes such as `text-pink-*`, `bg-rose-*`, `text-gray-*`, `text-red-*`, or arbitrary color utilities like `text-[#...]` in UI code. Add or reuse a named token in `global.css` instead.
- Third-party brand colors are allowed only through named tokens such as `text-youtube` and `text-twitch`.
- Keep Tailwind utility classes for layout, spacing, typography, and state, but route color decisions through the design tokens.

## Change Hygiene

- Do not edit `dist/` or `node_modules/` directly.
- Keep dependency changes intentional; update `package.json` and `package-lock.json` together.
- Prefer `rg` for search.
- Do not commit until `vp fmt --check .` passes on the files you touched.

## Review & Delivery

- Commits: use Conventional Commits (`feat:`, `fix:`, `refactor:`, `style:`).
- PRs: include description, linked issue (if any), screenshots for UI changes.
- Conduct: follow `contributing.md`.

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
