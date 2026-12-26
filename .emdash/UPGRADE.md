# EmDash upgrade work order

This file is the handoff for upgrading the project at `.` to the npm `latest` release. The updater resolved the direct packages, changed and installed them where needed, refreshed the project EmDash skills, and compared the installed core migration manifests. It did not edit application code, apply a database migration, or deploy the site.

## Package changes

- `@emdash-cms/auth-atproto`: `0.2.50` → `0.2.55` (`^0.2.50` → `^0.2.55`)
- `emdash`: `1.4.0` → `1.8.0` (`^1.4.0` → `^1.8.0`)

## Release entries to assess

These are the complete authored major, minor, and patch entries crossed by the direct EmDash packages in this project. Changesets dependency-bump entries and attribution wrappers have been removed. Check whether each entry affects code or configuration in this project. Do not adopt an unrelated feature merely because it appears here.

### Change 1

Applies to: `@emdash-cms/auth-atproto@0.2.55` (patch), `emdash@1.8.0` (patch)

Source: [#5388](https://github.com/emdash-cms/emdash/pull/5388)

Updates outbound HTTP requests made by the server so they follow one set of address, redirect and size rules. This covers:

- plugin HTTP access
- WordPress and seed imports
- the plugin registry and marketplace
- update checks
- Turnstile verification
- custom-domain checks
- remote images
- AT Protocol sign-in
- the Cloudflare Images, Stream, D1, Access and preview integrations
- the forms and AI Search plugins
- the Bluesky embed

#### Addresses

URLs that come from content, plugins, publishers or other sites must reach a public address. Loopback, private, link-local and other non-public addresses are refused, as imports and plugin HTTP access already did.

Names ending in `.localhost`, `.local` or `.internal` are now refused for these URLs even when they resolve to a public address. So are `localhost.localdomain`, `ip6-localhost` and `ip6-loopback`.

URLs you configure yourself keep working on private and loopback addresses. These include a marketplace, a registry aggregator, an S3 or image endpoint, and a Cloudflare Access team domain.

Under `astro dev`, AT Protocol sign-in and the Cloudflare preview source may also reach loopback addresses, so a local PDS keeps working.

When the forms plugin cannot load a form definition in-process, it requests it from the site's configured origin (`siteUrl`, `EMDASH_SITE_URL` or `SITE_URL`). With no configured origin it uses the page's request URL, which must then reach a public address. Plugins can read the same origin with the new `getConfiguredSiteOrigin(locals)` from `emdash/plugin-utils`.

#### Plugin host allowlists

An `allowedHosts` entry now allows a host only when it is a hostname, an IP address, `*.` followed by a hostname, or `*`. A malformed entry matches no host instead of being reduced to a pattern; previously `*.` was read as `*` and allowed every host. This includes entries with a scheme, path, port or whitespace, and an empty entry. Manifests with such entries still load, and their valid entries keep working. To keep a host reachable, list it as a bare hostname, such as `api.example.com`. The same rule decides which image hosts a sandboxed plugin's Block Kit pages and widgets may load.

#### Redirects

- **Checks on every hop.** Every redirect target gets the same checks as the first URL.
- **Fixed service hosts.** Requests to a fixed service host must stay on that host's origin when redirected. These are the npm registry, Turnstile, the Cloudflare API, the DNS-over-HTTPS resolver, the PLC directory and Bluesky's oEmbed endpoint.
- **Credentials.** `Authorization`, `Cookie` and `Proxy-Authorization` are dropped when a redirect changes origin.
- **Method changes.** A 303 response, or a 301 or 302 after a POST, continues as a GET without the body.

#### Connections on Node.js

On Node.js, a request to a public host connects only to the addresses that passed the checks. Another address is tried only when the connection could not be opened, never after the request was sent. Each address gets 10 seconds to connect.

When Node.js sends `fetch` through a forward proxy, requests keep going through the proxy, with the address check before each request. This covers `NODE_USE_ENV_PROXY=1` or `--use-env-proxy` with `HTTPS_PROXY` or `HTTP_PROXY` set, and a proxy dispatcher installed with undici's `setGlobalDispatcher`.

Hosts that `NO_PROXY` sends around the proxy are still checked, but the connection is not limited to the checked addresses. A global dispatcher that is a plain undici `Agent`, for example one with its own CA certificates, is not detected, and requests to public hosts open their own connections without its settings.

Requests that did not check addresses before now use the operating system's DNS resolver for the check. These are AT Protocol sign-in, Stream uploads and the preview source. The others keep using DNS over HTTPS. Through a proxy, the operating system's answer is still checked, and a name that does not resolve locally is left for the proxy to resolve. On Cloudflare Workers, every address check is a DNS-over-HTTPS lookup: two subrequests per request and per redirect.

#### Limits

Requests that already had limits keep them. Requests that had none now get these defaults:

| Limit                 | Default    |
| --------------------- | ---------- |
| Redirects followed    | 20         |
| Response body size    | 1 GiB      |
| Total time, with body | 15 minutes |

These requests have their own limits:

- **Imports:** at most 5 redirects, as before.
- **Cloudflare Stream uploads:** no time limit, as before.
- **Marketplace catalogue and download requests:** no time limit, as before. Marketplace install reports get the 15-minute default.

On Node.js, a response whose `Content-Encoding` lists more than five codings is refused, as `fetch` refuses it.

Plain `http://` URLs keep working wherever they worked before. No new configuration is needed.

#### Package requirements

`@emdash-cms/auth-atproto`, `@emdash-cms/plugin-forms`, `@emdash-cms/plugin-ai-search` and `@emdash-cms/plugin-embeds` now require `emdash` 1.8.0 or later. Upgrade `emdash` together with them.

### Change 2

Applies to: `@emdash-cms/auth-atproto@0.2.53` (patch), `emdash@1.7.0` (patch)

Source: [#5116](https://github.com/emdash-cms/emdash/pull/5116)

Fixes Atmosphere sign-in leaving records in the database that were never removed. An OAuth state now stops working 10 minutes after the sign-in starts, as intended, and scheduled cleanup deletes the states of sign-ins that were started and never finished. Before, every abandoned attempt left a row in `_plugin_storage` that stayed there.

Atmosphere sign-in also no longer stores the access and refresh tokens it receives from an account's provider. They were written for every completed callback, including accounts the site then refused, and never used again. Scheduled cleanup deletes the token sets stored by earlier versions.

The cleanup of existing rows needs `emdash` upgraded, and the 10-minute state expiry and the end of token storage need `@emdash-cms/auth-atproto` upgraded.

Also fixes `/.well-known/atproto-client-metadata.json` using the host of the incoming request for `client_id` and `redirect_uris`. It now uses `siteUrl` (or `EMDASH_SITE_URL`), the same origin the login route sends to the account's provider, so sign-in no longer fails behind reverse proxies that forward a different `Host`.

### Change 3

Applies to: `@emdash-cms/auth-atproto@0.2.53` (patch), `emdash@1.7.0` (patch)

Source: [#5104](https://github.com/emdash-cms/emdash/pull/5104)

Fixes setup getting stuck when the first admin is created through GitHub, Google, Microsoft, or AT Protocol sign-in but linking the sign-in account fails partway through. Signing in again with the same account now finishes setup; any other account is still refused.

`canSelfSignup`'s `createUser` function in `@emdash-cms/auth` now also receives the account being linked, as `createUser(user, account)`, and may return an existing user for `findOrCreateOAuthUser()` to link that account to.

### Change 4

Applies to: `@emdash-cms/auth-atproto@0.2.53` (patch), `emdash@1.7.0` (patch)

Source: [#5093](https://github.com/emdash-cms/emdash/pull/5093)

Fixes sign-in keeping the session ID the browser already had. Signing in with a passkey, magic link, OAuth, Atmosphere, an invite, signup, first-admin setup or external authentication now starts the session under a new ID and removes the previous one from the session store.

### Change 5

Applies to: `@emdash-cms/auth-atproto@0.2.53` (patch), `emdash@1.7.0` (patch)

Source: [#5104](https://github.com/emdash-cms/emdash/pull/5104)

Fixes first-admin creation so only one person becomes admin when several first sign-ins happen at the same moment.

- **GitHub, Google, Microsoft, and AT Protocol sign-in during setup:** the first sign-in becomes admin. A sign-in that finishes at the same time is now refused with `signup_not_allowed` instead of creating a second admin. With AT Protocol, only the account that becomes admin receives the email entered in the setup wizard, so another account can no longer be linked to the admin by that email.
- **Cloudflare Access:** when several people sign in to a new site at once, one becomes admin and the others get the role from their Access groups.

While setup is still open, a sign-in from a new identity is refused once any user exists, matching the passkey setup step.

`@emdash-cms/auth` adds an optional `createUser(user)` function to `canSelfSignup` results. When present, `findOrCreateOAuthUser()` calls it instead of `adapter.createUser()`. If it returns `null`, the sign-in is refused with `signup_not_allowed`.

`@emdash-cms/auth-atproto` now requires `emdash` 1.7.0 or later.

### Change 6

Applies to: `@emdash-cms/auth-atproto@0.2.52` (patch), `emdash@1.6.0` (patch)

Source: [#4805](https://github.com/emdash-cms/emdash/pull/4805)

Fixes the Users page showing “Last Login: Never” after magic-link, OAuth (including AT Protocol), or external-provider sign-in. Successful sign-ins now record a login time independently of passkeys, while existing passkey login history remains visible. Previously unrecorded logins appear after the next sign-in; refreshing an existing session does not record a new login.

EmDash migrates the database automatically. Existing standalone Kysely auth-adapter databases continue to report passkey history without requiring a schema change.

### Change 7

Applies to: `@emdash-cms/auth-atproto@0.2.51` (patch)

Source: [#4713](https://github.com/emdash-cms/emdash/pull/4713)

Fixes Atmosphere sign-in and setup forms ignoring the admin language by making their labels, buttons, setup description, and fallback error available for translation.

### Change 8

Applies to: `emdash@1.8.0` (minor)

Source: [#5364](https://github.com/emdash-cms/emdash/pull/5364)

Adds a declared contract for every plugin hook. Native and sandboxed plugins receive the same event: the fields documented for the hook, filtered by the capabilities the plugin declares. EmDash reads each handler's return value against the shape the hook accepts.

- A content entry's `byline` and `bylines` in content hook events need the `bylines:read` capability. Entry IDs, revision IDs, other entry metadata, and `actor` are delivered as before.
- In `media:afterUpload` events, `media.url` for a plugin without the `media:bytes:read` capability is the authenticated asset URL that `ctx.media.get()` returns, `/_emdash/api/media/asset/{id}/{filename}`. Plugins with `media:bytes:read` receive the file URL the host stores, which can name the file's storage key.
- `page:metadata` and `page:fragments` events gain `page.preview`, which is `true` when the page renders a draft through a preview link. `page.url` keeps its query string. The `_preview` parameter keeps its name and loses its value.
- Each plugin receives its own copy of the page context, so a handler that changes it does not affect other plugins or the rendered page.
- `content:beforeSave` applies a returned string `slug` along with the field values. Other keys that are not collection fields, such as `status` or `authorId`, are ignored and no longer fail the save.
- Properties a hook does not accept are dropped from a handler's return value. In development, EmDash logs one warning per plugin and hook that names them. Invalid `page:metadata` and `page:fragments` contributions are dropped one by one.
- `content:beforeDelete`, `email:beforeSend`, and `comment:beforeCreate` ignore a return value of the wrong type. Other hooks with a return value fail on one, and the hook's `errorPolicy` decides what happens next.
- The `PageMetadataEvent` and `PageFragmentEvent` types gain the required `page.preview` field. Code that builds these events, such as tests, must set it.

#### What should I do?

If your plugin reads `byline` or `bylines` from an entry in a content hook, add `bylines:read` to its `capabilities`.

If a `content:beforeSave` handler returns `status` to publish an entry, call `ctx.content.publish()` instead. It needs the `content:publish` capability.

### Change 9

Applies to: `emdash@1.8.0` (minor)

Source: [#5240](https://github.com/emdash-cms/emdash/pull/5240)

Adds a generator meta tag to every page that renders `<EmDashHead>`, so the page's HTML names the CMS that made it. The tag shows EmDash's major version only:

```html
<meta name="generator" content="EmDash 1" />
```

After upgrading, sites using `<EmDashHead>` include the tag with no configuration. To leave it out, set `generator: false`:

```js title="astro.config.mjs"
emdash({
  generator: false,
});
```

### Change 10

Applies to: `emdash@1.8.0` (minor)

Source: [#5473](https://github.com/emdash-cms/emdash/pull/5473)

Adds manual cache invalidation across the REST API (`POST /_emdash/api/settings/cache/invalidate`), `EmDashClient.invalidateCache()`, and the `emdash cache invalidate` CLI command so administrators and scripts can refresh cached pages and object cache entries after changes made outside EmDash.

Run the CLI with your site URL (`--url` or `EMDASH_URL`) and an API token holding `settings:manage` (plus `content:read` when targeting `--entry`) to invalidate entries, exact paths, custom tags, or all EmDash content and chrome caches:

```sh
npx emdash cache invalidate --url https://example.com --entry posts/hello-world
npx emdash cache invalidate --url https://example.com --path /blog
npx emdash cache invalidate --url https://example.com --tag all
npx emdash cache invalidate --url https://example.com --all
```

Prefer `--entry` in scripts because `--all` costs several purge requests. Requests are capped at 100 targets and, when route caching is enabled, 10 purge requests per call. When no route cache provider is configured (including `astro dev`), `routeCache` reports `not_configured` while object cache invalidation still applies when an object cache is active. EmDash attempts to record a `cache_invalidate` audit entry for each successful request; audit write failures are logged without failing the completed invalidation. The CLI exits with status `1` on validation, authentication, or provider errors.

### Change 11

Applies to: `emdash@1.8.0` (minor)

Source: [#5159](https://github.com/emdash-cms/emdash/pull/5159)

Lets a menu item update change what the item links to. `PUT /_emdash/api/menus/{name}/items/{id}` now accepts `type`, `referenceCollection` and `referenceId`, and accepts `null` for `referenceCollection`, `referenceId` and `customUrl`. Sending `type` replaces the item's whole link: any of `referenceCollection`, `referenceId` and `customUrl` that the update leaves out is cleared. For example, `{ "type": "page", "referenceCollection": "pages", "referenceId": "…" }` turns a custom link into a link to a page. Send `type` whenever you send `referenceCollection` or `referenceId`, and a `type` other than `custom` needs the reference it links through: `referenceId` for `page`, `post` and `taxonomy`, or `referenceCollection` for `collection`. Updates that leave these fields out behave as before.

### Change 12

Applies to: `emdash@1.8.0` (minor)

Source: [#5472](https://github.com/emdash-cms/emdash/pull/5472)

Adds a dark mode variant for images in Portable Text fields. Set `options: { darkVariant: true }` on a `portableText` field, or switch on **Dark mode variant** when you edit the field, and the image settings panel offers **Add dark mode variant** for each image in the text. The option also works on `portableText` fields in block types, and rich text inside a block now has the image settings panel. The variant is stored on the image node as `darkVariant: { asset, width?, height?, blurhash?, dominantColor? }`, in the same shape as the node's own asset, and shares the image's alt text, caption, link, alignment, and display size.

`PortableText` renders both images with the `emdash-image--light` and `emdash-image--dark` classes that `Image` uses, so templates need no change. Seed files can give the variant's `asset` a `$media` reference, and media usage records the variant at `<path>.darkVariant`. Image nodes without a variant are stored and rendered as before.

### Change 13

Applies to: `emdash@1.8.0` (minor)

Source: [#5266](https://github.com/emdash-cms/emdash/pull/5266)

Adds a `notFoundLog` option that stops EmDash from recording requests that end in a 404 response. Sites that track 404s elsewhere, or must not store visitors' referrer and user-agent strings, can turn the log off:

```js
emdash({
  notFoundLog: false,
});
```

With `notFoundLog: false`, a 404 response no longer writes a row to the 404 log, so it no longer causes a database write. Redirect and gone rules still match, and redirect hit counts still update. Paths logged earlier stay in the **404 Errors** tab on the **Redirects** page. Sites that leave the option out keep logging as before.

### Change 14

Applies to: `emdash@1.8.0` (minor)

Source: [#5470](https://github.com/emdash-cms/emdash/pull/5470)

Adds an opt-in dark mode variant to `image` sub-fields in repeaters, so editors can pick a second image for dark color schemes in each row, such as a logo strip. Set `darkVariant: true` on the sub-field, next to its `type`, or switch on **Dark mode variant** for the sub-field in the field editor:

```json
{ "slug": "logo", "label": "Logo", "type": "image", "darkVariant": true }
```

It works in collection repeaters and in repeaters inside block types. The variant is stored under the row's image value as `darkVariant`, the same shape as top-level image fields, so `<Image image={row.logo} />` renders both images with no template change. The schema API, block type validation, and seed validation reject `darkVariant` on a sub-field that is not an `image`, or with a non-boolean value. In a block type, a list whose image sub-field sets `darkVariant` opens its items to edit them instead of showing a table.

### Change 15

Applies to: `emdash@1.8.0` (patch)

Source: [#5399](https://github.com/emdash-cms/emdash/pull/5399)

Adds `@emdash-cms/internal-utils`, a new internal dependency of `emdash` and `@emdash-cms/admin` that holds the slug, HTML block, table, video block, editorial anchor and co-editing helpers both packages share. It installs automatically, and existing imports from `@emdash-cms/admin/slugify`, `@emdash-cms/admin/html-block`, `@emdash-cms/admin/portable-text-table` and `@emdash-cms/admin/internal/*` keep working. `@emdash-cms/internal-utils` is not a public API: do not import it directly, because its exports may change without notice.

### Change 16

Applies to: `emdash@1.8.0` (patch)

Source: [#5480](https://github.com/emdash-cms/emdash/pull/5480)

Updates `GET /_image` for compatibility with Astro 7.5's split `{ build, runtime }` `AstroConfig["image"]["service"]` type and optional `service.config`. The endpoint now resolves the runtime image service and defaults omitted `service.config` to `{}` before invoking `parseURL` and `transform`, preserving stock Sharp detection, safe crop-position fallback, canonical URL redirects, media cache tagging, and custom runtime services across both flattened and split service configs.

### Change 17

Applies to: `emdash@1.8.0` (patch)

Source: [#5413](https://github.com/emdash-cms/emdash/pull/5413)

Fixes `emdash media repair-usage` stalling on a large collection on D1. After a run stops with `CONTENT_USAGE_QUERY_LIMIT`, running it again now gets further each time instead of stopping at the same entry, so collections that could not finish before can finish. Repair still starts from the first entry on every run and has no cursor, so a collection too large to re-check within one request still needs [incremental maintenance recovery](https://docs.emdashcms.com/guides/media-library/#recover-an-interrupted-usage-repair).

### Change 18

Applies to: `emdash@1.8.0` (patch)

Source: [#4985](https://github.com/emdash-cms/emdash/pull/4985)

Fixes the blurhash placeholder never showing on `<Image>`, Portable Text images and galleries while the image loads. The inline style used invalid `background` shorthand, so browsers dropped it and the image box stayed blank until the file arrived. The placeholder is now removed once the image loads or fails, so it never shows through the transparent areas of PNGs. To do this, pages that render these components now load a small client-side script, even with `placeholder={false}`. Without JavaScript, the placeholder stays behind the image. If your site has a strict Content Security Policy, check that it allows this script.

### Change 19

Applies to: `emdash@1.8.0` (patch)

Source: [#5387](https://github.com/emdash-cms/emdash/pull/5387)

Fixes API request size limits being bypassed by chunked or understated-`Content-Length` bodies: EmDash now counts the bytes a request actually sends and answers `413` once a route's limit is passed, instead of reading the body into memory in full.

API routes that take a JSON, text or form body accept up to 10 MiB, the limit JSON routes already applied when a request declared its length. Routes with their own limits keep them, now counted on actual bytes:

- Media uploads and replacements: the configured `maxUploadSize`, plus 64 KiB for multipart framing and form fields. Uploads to a media provider now follow the same body limit; before, only the file inside the body was checked, after the whole body had been read.
- Direct media uploads to a pending item and site import package files still stream to storage and are limited by their declared size, as before.
- Site import manifests: 8 MiB, as before.
- Plugin routes that declare a request body: their declared `maxBytes` (1 MiB by default, at most 8 MiB), as before.

These routes had no limit before and now have one:

- Plugin routes without a request declaration: 100 MiB. This leaves room for form submissions from `@emdash-cms/plugin-forms`, which send each attached file of up to 10 MiB base64-encoded in the JSON body; a submission with seven files at that size still fits.
- The MCP endpoint: room for a base64-encoded file of `maxUploadSize`, plus 10 MiB (about 77 MiB with the default 50 MB upload limit).
- WordPress import analysis and execution: 256 MiB.
- OAuth token, client registration and consent, theme preview, and the AI Search snippet endpoint in `@emdash-cms/cloudflare`: 10 MiB.

These limits are fixed and cannot be changed in configuration; only the MCP and media limits follow `maxUploadSize`. A WordPress site whose export is larger than 256 MiB can be imported with the EmDash Exporter plugin instead of a WXR upload.

An oversized body returns `PAYLOAD_TOO_LARGE`, the code JSON routes already used, with status `413`. Endpoints with their own error format keep it: plugin routes return `INVALID_PLUGIN_REQUEST`, media provider uploads `FILE_TOO_LARGE`, site import manifests `TRANSFER_LIMIT_EXCEEDED`, the OAuth token and client registration endpoints an OAuth error (`invalid_request` and `invalid_client_metadata`), the OAuth consent form an error page, the MCP endpoint a JSON-RPC error, and the AI Search snippet endpoint `{ "success": false, "error": "Request body too large" }`.

### Change 20

Applies to: `emdash@1.8.0` (patch)

Source: [#5461](https://github.com/emdash-cms/emdash/pull/5461)

Fixes missing user attribution in `@emdash-cms/plugin-audit-log`: `delete` (trash and permanent) and `media:upload` entries now record the `userId` of the user who made the change, like create and update entries already do. Upload attribution also covers replacing an existing media file.

Plugin hooks `content:beforeDelete`, `content:afterDelete`, `content:afterPublish`, `content:afterUnpublish`, `content:afterRestore`, `content:afterSchedule`, `content:afterUnschedule`, and `media:afterUpload` now receive an optional `event.actor` (`{ id, role, source? }`) when an authenticated user triggers the action through the REST API or MCP. Scheduled, imported, and other internal actions omit it.

### Change 21

Applies to: `emdash@1.8.0` (patch)

Source: [#5458](https://github.com/emdash-cms/emdash/pull/5458)

Reduces database reads on public pages by loading taxonomy term lists only when a page requests them, rather than prefetching every taxonomy on HTML navigations. Assigning or removing terms from entries now preserves cached count-free term lists; term edits still refresh those lists, and assignment-dependent counts and entry terms still refresh on assignment changes. `getTaxonomyTerms()` continues to return complete lists. No migration or configuration change is required.

For rolling deployments, complete the upgrade before editing taxonomy terms: older instances cannot invalidate the new list cache on upgraded instances, so those edits may take up to the configured object-cache TTL to appear. See the [rolling-deployment freshness guidance](https://docs.emdashcms.com/deployment/object-cache/#rolling-deployments).

### Change 22

Applies to: `emdash@1.8.0` (patch)

Source: [#5356](https://github.com/emdash-cms/emdash/pull/5356)

Fixes broken images on image-heavy Node pages when the image transform queue fills up. For media served through `/_emdash/api/media/file/…`, the `/_image` endpoint streams the stored original instead of returning 503 for overflow requests, without caching it as the requested rendition. Transform concurrency limits and overload responses for remote images, `publicUrl` media, and bundled assets are unchanged.

### Change 23

Applies to: `emdash@1.8.0` (patch)

Source: [#5498](https://github.com/emdash-cms/emdash/pull/5498)

Fixes `emdash doctor`, `emdash export-seed`, and the Vite dev watcher for Cloudflare sites using `cloudflare.config.ts` and `.cloudflare/` local state (such as projects on `@astrojs/cloudflare` 15):

- `emdash doctor` inspects `cloudflare.config.ts` (requires `@cloudflare/config` in the project, defaulting to `production` mode with an optional `--cloudflare-mode <name>` override) and prints `cloudflare.config.ts`-formatted fixes for missing Worker entrypoints and Cron Triggers.
- `emdash export-seed` discovers local D1 SQLite files in `.cloudflare/state/v3/d1/miniflare-D1DatabaseObject` alongside `.wrangler/state/v3/d1/miniflare-D1DatabaseObject`. If local D1 SQLite files exist in both directories, `emdash export-seed` stops and lists both paths so you can select one explicitly with `--database <path>`.
- The Astro integration ignores `**/.cloudflare/**` in Vite's dev file watcher alongside `**/.wrangler/**`.

### Change 24

Applies to: `emdash@1.8.0` (patch)

Source: [#5498](https://github.com/emdash-cms/emdash/pull/5498)

Fixes D1 deployment migration target resolution for sites configured with `cloudflare.config.ts` (such as projects on `@astrojs/cloudflare` 15). `emdash migrate` now accepts `--cloudflare-config <path>` and `--cloudflare-mode <name>` (defaulting to `production`) alongside existing Wrangler config support, and `@emdash-cms/cloudflare` reads D1 bindings and `accountId` from the Cloudflare config file. Config-only targeting requires a database UUID (`id`) on the D1 binding in `cloudflare.config.ts`; otherwise pass `--d1 <database-uuid>` explicitly.

### Change 25

Applies to: `emdash@1.8.0` (patch)

Source: [#5367](https://github.com/emdash-cms/emdash/pull/5367)

Updates the EmDash integration to inject only the routes that apply to the site's configuration. A request to a route that is not injected gets the same response as any other unknown path: usually 404, or the sign-in requirement first where the path is under an authenticated prefix.

- Builds no longer contain the development endpoints `/_emdash/api/typegen`, `/_emdash/api/setup/dev-bypass`, `/_emdash/api/auth/dev-bypass`, `/_emdash/api/setup/dev-reset` and `/_emdash/api/dev/emails`. They now exist only under `astro dev`. In a build, a signed-in request to one now gets 404 instead of 403.
- Sites that set `auth` (for example Cloudflare Access) no longer have `/_emdash/api/setup/admin` and `/_emdash/api/setup/admin/verify` in their builds. Those sites create the first admin when the provider signs someone in, and both routes already answered `NOT_SUPPORTED`.
- Sites that do not set `marketplace` no longer have the deprecated marketplace browse, detail, icon, install and theme endpoints under `/_emdash/api/admin/plugins/marketplace` and `/_emdash/api/admin/themes/marketplace`. A signed-in request to one now gets 404 instead of `MARKETPLACE_NOT_CONFIGURED`. Updating and uninstalling installed plugins is unchanged.
- Once a server process has seen that setup is complete, which happens on the first admin page load or setup status check, `POST /_emdash/api/setup`, `/_emdash/api/setup/admin` and `/_emdash/api/setup/admin/verify` answer 404 instead of an "already complete" error. `/_emdash/api/setup/status` still answers. If setup is marked complete but the site has no users, the admin step stays available so the wizard can create one, and the routes reopen if a later check finds setup incomplete.

Two development checks now also require `astro dev`, not only `import.meta.env.DEV`: the setup wizard's use of the loopback request origin as the site URL, and the registry artifact proxy's acceptance of `http://localhost` artifact URLs. On Node.js, a build made with `NODE_ENV` other than `production` now needs `siteUrl` in the integration config, or the `EMDASH_SITE_URL` or `SITE_URL` environment variable, to run setup. On Cloudflare Workers, setup still uses the request's HTTPS origin when none of these is set.

If a script or test calls one of the development endpoints, run it against `astro dev`. If you still have plugins installed from the legacy marketplace, keep `marketplace` set until you replace or uninstall them.

### Change 26

Applies to: `emdash@1.8.0` (patch)

Source: [#5313](https://github.com/emdash-cms/emdash/pull/5313)

Improves cold-start latency on Cloudflare D1 sites with read replication: new Worker isolates now read startup state from the nearest D1 read replica under `session: "auto"` instead of always routing to the primary. Under `session: "auto"`, an isolate can load plugin status, hook selections, and setup flags from a slightly lagging replica for its lifetime; use `session: "primary-first"` if startup state must come from the primary. Post-migration retries and post-seed refreshes still read from the primary.

### Change 27

Applies to: `emdash@1.8.0` (patch)

Source: [#5391](https://github.com/emdash-cms/emdash/pull/5391)

Reduces server chunk hash churn across unchanged Astro rebuilds, keeps admin locale UI and server translation modules off the Cloudflare Worker startup path, and loads visual editing toolbar translations on demand in request middleware only when inserting a new server toolbar.

### Change 28

Applies to: `emdash@1.8.0` (patch)

Source: [#5496](https://github.com/emdash-cms/emdash/pull/5496)

Reduces Astro server bundle size for sites using `emdash/ui` components or EmDash's built-in `.astro` routes by deduplicating shared runtime modules during `astro build`.

### Change 29

Applies to: `emdash@1.8.0` (patch)

Source: [#5357](https://github.com/emdash-cms/emdash/pull/5357)

Fixes `<PortableText components>` mark and inline component overrides being dropped inside multi-paragraph blockquotes and tables, and preserves component overrides in Columns and Cover content. Table cells also apply the site's block-style overrides. `<WidgetArea>` accepts a `components` prop to apply the same overrides to content widgets.

### Change 30

Applies to: `emdash@1.8.0` (patch)

Source: [#5371](https://github.com/emdash-cms/emdash/pull/5371)

Fixes framing and caching headers on responses EmDash serves, so its own pages and API cannot be framed, and a response that depends on who is signed in is not stored by a shared cache.

#### Framing under `/_emdash/`

Responses under `/_emdash/` (the admin, the API, the OAuth consent page, and plugin routes) now send `frame-ancestors 'none'` in their Content-Security-Policy and `X-Frame-Options: DENY`. This now also covers public API routes, plugin routes, and the admin under `astro dev`, which could previously be framed by the same origin or, with a route's own policy, by any origin. A `frame-ancestors` directive a route sets is replaced with `'none'`.

Media files served from `/_emdash/api/media/file/` keep the framing headers they had. Your site's own pages are unchanged: they get `X-Frame-Options: SAMEORIGIN` when they send no Content-Security-Policy, as before.

#### Content-Security-Policy on admin responses

Admin and API responses that sandbox themselves, such as plugin registry artifacts, marketplace images, and media asset downloads, now keep their own `sandbox` policy instead of having it replaced by the admin policy.

A response that sends `X-Content-Type-Options` with a value other than `nosniff` now gets `nosniff`.

#### Caching

A response is now sent with `Cache-Control: private, no-store`, without `CDN-Cache-Control` or similar shared-cache headers, when it could otherwise be stored by a shared cache and either:

- the request is signed in, through a session, an API or OAuth token, or an external auth provider; or
- EmDash sets or clears its session, sign-in, setup, preview, or playground cookie on it.

This applies to every path, including the image endpoint and media files when a response there sets one of these cookies, and to the playground and preview responses from `@emdash-cms/cloudflare`. A response that already sends an unqualified `private`, or `no-store`, keeps its own `Cache-Control`; a field-qualified `private="…"` does not count. For signed-in requests that set no EmDash cookie, the image endpoint, `/_emdash/api/media/file/`, and the OAuth consent page's versioned script keep their caching, because those bytes are the same for every visitor. Pages rendered with draft access, in edit mode or with a preview link, are sent `private, no-store` as before.

Signed-in editors and API clients are affected: their responses are no longer stored by browsers or CDNs that follow `Cache-Control`. Anonymous visitors see no change, including on pages where your site sets its own cookies.

### Change 31

Applies to: `emdash@1.8.0` (patch)

Source: [#4725](https://github.com/emdash-cms/emdash/pull/4725)

Fixes sandboxed plugins on Cloudflare to use the site's configured D1, Hyperdrive, or Durable Objects SQL database instead of always using the `DB` D1 binding. Sandboxed plugins now work on Hyperdrive deployments, reading and writing the same database as the rest of the site without reusing connections across events.

Updates `@emdash-cms/plugin-test` so the workerd test host supplies the database adapter required by sandbox bridge calls.

### Change 32

Applies to: `emdash@1.8.0` (patch)

Source: [#5394](https://github.com/emdash-cms/emdash/pull/5394)

Fixes broken sharing and sitemap images when a completed upload's media ID is saved as `seo.image` through REST, MCP, or plugins. Saves now resolve ready media IDs to storage-key URLs. Existing published entries are not repaired automatically; resave their media ID to convert it to a URL. Pending or failed upload IDs, unknown IDs, and legacy storage keys remain unchanged. Complete an upload before saving its SEO image, or resave the ID after confirmation, so SEO never captures a temporary upload key.

### Change 33

Applies to: `emdash@1.8.0` (patch)

Source: [#5406](https://github.com/emdash-cms/emdash/pull/5406)

Reduces the server-side bundle for the EmDash admin page by excluding client-only UI and locale provider modules that translation loading does not need.

### Change 34

Applies to: `emdash@1.8.0` (patch)

Source: [#5373](https://github.com/emdash-cms/emdash/pull/5373)

Fixes slug-only updates through the content API and MCP bypassing draft revisions and save hooks. In collections with revisions, slug changes now leave the live URL and redirects unchanged until publication. API clients and MCP agents must publish after saving to move the URL; the PUT response's `item.slug` remains the live slug, and conflicting slugs are rejected at publish time.

Slug-only REST and MCP saves now run `content:beforeSave` in every collection with an empty `content` object; the submitted slug itself is not part of that hook's field patch. Collections without revisions still update the slug immediately after save hooks run.

In revision-enabled collections, explicit `slug: null` updates also stay in the draft until publication. Publishing clears the slug for non-routable collections and rejects a cleared slug for routable collections, rather than silently ignoring it.

This also applies to drafts that already contain a staged null slug before upgrading. To retain the current slug, save it explicitly before publishing. Scheduled publication refuses a cleared slug in a routable collection and clears its schedule; save a valid slug and schedule the entry again.

### Change 35

Applies to: `emdash@1.8.0` (patch)

Source: [#5463](https://github.com/emdash-cms/emdash/pull/5463)

Fixes search result snippets to highlight matches in the most relevant searchable field instead of always repeating the first field, usually the title.

### Change 36

Applies to: `emdash@1.8.0` (patch)

Source: [#5371](https://github.com/emdash-cms/emdash/pull/5371)

Renames sign-in, setup, preview, and playground cookies with the `__Host-` prefix, which browsers accept only with `Secure`, `Path=/`, and no `Domain`, so a sibling subdomain or a plain-HTTP response cannot set or replace a cookie under the new name:

| Cookie                                | Old name                                  | New name                                                | Renamed when                                                                                                 |
| ------------------------------------- | ----------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Session                               | `astro-session`                           | `__Host-astro-session`                                  | In a production build. Astro already marks this cookie `Secure` there. Under `astro dev` it keeps its name.  |
| OAuth sign-in state                   | `emdash_oauth_state_*`                    | `__Host-emdash_oauth_state_*`                           | `siteUrl`, `EMDASH_SITE_URL`, or `SITE_URL` is `https://`, or none is set and the request URL is `https://`. |
| Setup nonce                           | `emdash_setup_nonce`                      | `__Host-emdash_setup_nonce`                             | As for OAuth sign-in state.                                                                                  |
| Preview (`@emdash-cms/cloudflare`)    | `emdash_preview`, `emdash_preview_params` | `__Host-emdash_preview`, `__Host-emdash_preview_params` | The request URL is `https://`.                                                                               |
| Playground (`@emdash-cms/cloudflare`) | `emdash_playground`                       | `__Host-emdash_playground`                              | The request URL is `https://`.                                                                               |

Otherwise each cookie keeps its old name. Behind a proxy that terminates TLS, set `siteUrl` so the OAuth and setup cookies get the `__Host-` name. The WordPress import cookies (`emdash_wp_auth`, `emdash_wp_auth_state`) are unchanged.

The session cookie keeps its name if your Astro config sets `session.cookie` to a name, a `domain`, a `path` other than `/`, or `secure: false`. A custom preview `cookieName` gets the prefix too. The OAuth and setup cookies now use `Path=/` instead of a path under `/_emdash/` when renamed. The preview params cookie is now `HttpOnly`.

Nobody is signed out by upgrading. On the first request after the upgrade, a browser holding only `astro-session` gets the same session under `__Host-astro-session`, and its `astro-session` cookie is left in place. Signing out clears both. A sign-in or setup started before the upgrade finishes after it.

In this release EmDash still reads the old names when the browser has no `__Host-` cookie, and copies an old `astro-session` to the new name, so a sibling subdomain that can set cookies for your domain can still set the old names. The next minor release stops reading the old names; from then on, only a cookie under the `__Host-` name is accepted.

#### Rolling back

If you roll back to the previous version, sessions that existed before the upgrade keep working, because the browser still holds `astro-session`. Users who first signed in after the upgrade hold only `__Host-astro-session`, which the previous version does not read, so they must sign in again.

#### What should I do?

Update anything that matches these cookies by name, such as a CDN cache bypass rule, a WAF rule, a reverse proxy, or a test, so it also matches `__Host-astro-session`, `__Host-emdash_oauth_state_*`, `__Host-emdash_setup_nonce`, `__Host-emdash_preview`, `__Host-emdash_preview_params`, and `__Host-emdash_playground`.

### Change 37

Applies to: `emdash@1.8.0` (patch)

Source: [#5418](https://github.com/emdash-cms/emdash/pull/5418)

Removes the `emdash` server dependency on `@emdash-cms/admin/api-path` by moving the shared URL path encoding helpers into `@emdash-cms/internal-utils/api-path`, reducing cross-package coupling during server and Cloudflare Workers bundling. Existing imports from `@emdash-cms/admin/api-path` and `emdash/internal/api-path` continue to work unchanged.

### Change 38

Applies to: `emdash@1.8.0` (patch)

Source: [#5398](https://github.com/emdash-cms/emdash/pull/5398)

Fixes `emdash export-seed` failing to find the local database in Cloudflare starter projects. When `--database` is omitted and `data.db` is absent, the command uses the single SQLite database in Wrangler's default local D1 storage directory. If multiple databases exist, it lists their paths and asks you to select one with `--database`.

### Change 39

Applies to: `emdash@1.8.0` (patch)

Source: [#5083](https://github.com/emdash-cms/emdash/pull/5083)

Fixes the admin boot loader and initial page title to render in the active admin locale instead of hardcoded English before the React app hydrates.

### Change 40

Applies to: `emdash@1.8.0` (patch)

Source: [#5471](https://github.com/emdash-cms/emdash/pull/5471)

Adds an opt-in `dark_action_id` option to the Block Kit `media_picker` element (`mediaPicker("logo", "Logo", { darkActionId: "logo_dark" })`), so editors can add a dark mode image to a picked image in a plugin's Portable Text block. Setting `dark_action_id` enables the dark mode variant slot and stores the variant's URL beside the primary value under that key, so existing values stay plain URL strings and existing plugins can keep their own key names. Render both with `<Image image={node.logo} darkVariant={node.logo_dark} />`.

### Change 41

Applies to: `emdash@1.8.0` (patch)

Source: [#5110](https://github.com/emdash-cms/emdash/pull/5110)

Fixes saving or publishing an entry on PostgreSQL sometimes failing with "Failed to update content" or "Failed to publish content" because of a database deadlock, when media usage tracking was processing that entry at the same time.

### Change 42

Applies to: `emdash@1.8.0` (patch)

Source: [#5462](https://github.com/emdash-cms/emdash/pull/5462)

Improves `getEmDashCollection` performance when `where` combines taxonomy and content-field filters, avoiding a full collection scan for selective terms. When several taxonomy filters have the same estimated size, the order of keys in `where` no longer changes which taxonomy is looked up first.

### Change 43

Applies to: `emdash@1.8.0` (patch)

Source: [#5315](https://github.com/emdash-cms/emdash/pull/5315)

Fixes `/_image` requests on Node for EmDash media and fetched remote images failing with a 500 error when `position` is a value sharp does not recognise, such as `top left` (sharp spells it `left top`). The image is now cropped from the centre instead.

### Change 44

Applies to: `emdash@1.8.0` (patch)

Source: [#5370](https://github.com/emdash-cms/emdash/pull/5370)

Fixes requests from `EmDashClient` and the visual editor for items whose identifiers contain `$ & + , : ; = @`, such as a term slug `c++`. These requests now reach their route unchanged. In the admin, `EmDashClient`, the visual editor and server-side requests, each identifier now fills exactly one path segment and cannot change which route a request addresses. URLs sent to the plugin marketplace and the Cloudflare APIs keep the encoding they already had, and configured delivery domains are used as written.

Some values cannot fill one path segment: an empty value, `.` or `..`, or a value that contains a backslash or a control character. These values are now refused before any request is sent:

- A client call made with such a value throws a `TypeError`.
- The marketplace icon and thumbnail routes respond with 404.
- Where the value comes from stored data, no URL is built. Media items returned to plugins have an empty `url`, and the admin shows no media preview, backup or export download, marketplace thumbnail or licence link.

To restore these URLs, upload the affected media files again under plain filenames.

`@emdash-cms/admin` adds these exports for building API paths:

- `apiPath`
- `pathSegments`
- `withQuery`
- the `ApiPath` type

The `apiFetch` it exports, and the `optionsEndpoint` and `verifyEndpoint` props of `PasskeyLogin` and `PasskeyRegistration`, accept an `ApiPath` as well as a string.

A route still receives an encoded `/`, `?` or `#` in an identifier as `%2F`, `%3F` or `%23`. Items whose identifiers contain those characters, such as scoped plugin IDs like `@scope/name`, are still not found.

### Change 45

Applies to: `emdash@1.8.0` (patch)

Source: [#5320](https://github.com/emdash-cms/emdash/pull/5320)

Fixes passkey registration, including the first admin's passkey during setup, failing when the browser reports a transport EmDash doesn't know, such as `smart-card` from Chrome on Linux with a YubiKey. Unknown transports are now ignored, as WebAuthn requires.

### Change 46

Applies to: `emdash@1.8.0` (patch)

Source: [#5385](https://github.com/emdash-cms/emdash/pull/5385)

Updates sandboxed plugins so every plugin operation has one implementation, and plugins behave the same on the Cloudflare and workerd runtimes. Plugin content writes now go through the same save path as the admin and REST API on both runtimes.

#### What changes for plugin authors

- `ctx.content.create()` accepts only the collection's fields and `seo` in `data`. `ctx.content.update()` accepts only the collection's fields and `slug`, so it rejects `seo` unless the collection has a field named `seo`. Both methods ignore `author_id` and `primary_byline_id`, which the host sets. Other keys, including `status` and `slug` on create, `authorId` and timestamps, are rejected with a `VALIDATION_ERROR`. Previously `update()` ignored system columns such as `created_at`. To publish, unpublish or schedule an entry, prefer `ctx.content.publish()`, `unpublish()` or `schedule()`, which need the `content:publish` capability.
- `ctx.content.update()` and `ctx.content.delete()` take an entry's ID. `update()` reports `NOT_FOUND` and `delete()` returns `false` when no entry has that ID.
- `ctx.content.delete()` runs the `content:beforeDelete` hooks. A handler that returns `false` stops the delete, and `delete()` fails with `DELETE_BLOCKED`. It doesn't run `content:afterDelete`, so a plugin with `content:write` can't trigger other plugins' delete actions, such as removing a syndicated copy or sending a webhook. A delete made from inside a `content:beforeDelete` or `content:afterDelete` handler runs no delete hooks.
- `ctx.content.create()` skips the content save hooks only when it is called from inside a `content:beforeSave` or `content:afterSave` handler that the host invoked. The host decides this from its own record of the running invocation, and ignores any origin a plugin sends with the call.
- `ctx.content.update()` replies with the entry's actual `authorId`, `translationGroup`, `liveRevisionId`, `draftRevisionId` and `version`.
- `ctx.content.update()` and `ctx.content.delete()` report `NOT_FOUND`, `CONFLICT` and `VALIDATION_ERROR` failures with their codes on Cloudflare, as `create()` already did.
- `ctx.content.list()` filters by `status`, `locale` and `fieldFilters` in `where` on both runtimes. On Cloudflare, other `where` keys are now ignored.
- `ctx.comments.list()` and `ctx.bylines.list()` reject a `limit` outside 1–100 on Cloudflare, as they already did on workerd.
- Removes `ctx.content.createMany()`, `updateMany()` and `deleteMany()`, which existed only on Node.js and were never part of the typed or documented API. Call `ctx.content.create()`, `update()` and `delete()` for each entry instead.
- `ctx.http.fetch()` on Cloudflare applies the same host allowlist, redirect and private-address checks as the other runtimes, and reports refusals with the same messages. It resolves each hostname through DNS over HTTPS before connecting, which adds two subrequests per request and per redirect, and refuses a host with no public DNS record.
- `ctx.http.fetch()` refuses `*.localhost` hostnames, such as `app.localhost`, on every runtime.
- `ctx.storage` writes on Cloudflare record `created_at` and `updated_at` as ISO 8601 timestamps, as on workerd.
- Invalid arguments, such as a malformed `orderBy` in `ctx.content.list()`, are rejected with the same message on both runtimes. When a call has several invalid arguments, the error names the same one as before, with these exceptions:
  - `ctx.content.create()` with an invalid locale and a non-string `translationOf` reports `translationOf`.
  - A non-string `invocationId` is rejected even when the runtime supplies the invocation, where it was ignored.
  - `ctx.media.delete()` rejects a non-string `invocationId` before deleting anything. Previously it deleted the media, then rejected the argument only for cached images.
- `ctx.comments.list()` and `ctx.comments.count()` on Cloudflare treat options that are not an object, such as `null`, as no options. Previously `null` threw a `TypeError`.
- Every plugin operation declares its arguments. Arguments and option keys an operation does not declare are still ignored, and they no longer reach the host's handlers. In development, the host logs a warning naming the plugin, the operation and the ignored argument, once for each. Production logs no warning.
- `ctx.email.send()` passes on only `to`, `cc`, `replyTo`, `subject`, `text` and `html`. Other keys in the message no longer reach `email:beforeSend` hooks or the email provider.

#### What should I do?

If a plugin sets `status` through `data` in `ctx.content.create()` or `update()`, save the entry without `status`, then call `ctx.content.publish()`, `unpublish()` or `schedule()` for the state you want. Remove `authorId` and timestamps from `data`. Set an entry's slug with `ctx.content.update()` after creating it, and address entries by ID in `update()` and `delete()`.

### Change 47

Applies to: `emdash@1.8.0` (patch)

Source: [#5342](https://github.com/emdash-cms/emdash/pull/5342)

Fixes editing, deleting, and translating taxonomy terms whose slugs contain `/`, `?`, `#`, or literal percent escapes, including terms already saved with these slugs.

### Change 48

Applies to: `emdash@1.8.0` (patch)

Source: [#4922](https://github.com/emdash-cms/emdash/pull/4922)

Fixes the visual-editing toolbar appearing unstyled and unresponsive on sites using Astro's hash-based Content Security Policy. EmDash now registers stable toolbar script and stylesheet hashes when Astro CSP is enabled, and toolbar markup no longer needs inline style attributes. Sites managing their own CSP can allow the toolbar script with a hash that stays stable across sessions and languages for a given EmDash version. Update those hashes when upgrading EmDash.

### Change 49

Applies to: `emdash@1.8.0` (patch)

Source: [#5055](https://github.com/emdash-cms/emdash/pull/5055)

Fixes unpublished drafts appearing on the last page of the admin content list on SQLite and D1 when a collection uses `dateField: "publishedAt"`. When the admin list or the content API sorts by published date, entries without a publication date now come first in descending order and last in ascending order on every database, matching PostgreSQL. Other sort fields and frontend `getEmDashCollection` ordering are unchanged.

On SQLite and D1, API clients paging with a published-date cursor should discard in-progress cursors and restart from the first page after upgrading, because the position of entries without a publication date has changed.

### Change 50

Applies to: `emdash@1.8.0` (patch)

Source: [#5434](https://github.com/emdash-cms/emdash/pull/5434)

Fixes LiveSearch and MCP search failing with a SQL parser error on hosted Turso libSQL databases.

### Change 51

Applies to: `emdash@1.8.0` (patch)

Source: [#5454](https://github.com/emdash-cms/emdash/pull/5454)

Speeds up `<EmDashHead>` on multilingual sites when plugins provide alternate links for every configured locale (including any Astro locale `codes`) and `x-default`, avoiding redundant database lookups. Partial plugin overrides still receive core-generated links for missing locales.

### Change 52

Applies to: `emdash@1.8.0` (patch)

Source: [#5324](https://github.com/emdash-cms/emdash/pull/5324)

Fixes the `<CommentForm>` Name field not offering browser or password-manager autofill until the visitor had filled the Email field. The Name and Email fields now identify themselves as the commenter's name and email address.

### Change 53

Applies to: `emdash@1.8.0` (patch)

Source: [#5326](https://github.com/emdash-cms/emdash/pull/5326)

Fixes the Vite warning about an unresolved `emdash > sanitize-html > parse5` dependency when starting `astro dev` with the Cloudflare adapter.

### Change 54

Applies to: `emdash@1.8.0` (patch)

Source: [#5457](https://github.com/emdash-cms/emdash/pull/5457)

Reduces database work on cold starts and idle scheduler ticks, especially on Cloudflare Workers with a per-minute Cron Trigger. Migration readiness uses a single indexed lookup instead of counting the full migration history, and plugin storage index checks share one registry read per synchronization pass. Scheduler heartbeats are written at most once every two minutes while retaining the five-minute stale threshold.

### Change 55

Applies to: `emdash@1.8.0` (patch)

Source: [#5506](https://github.com/emdash-cms/emdash/pull/5506)

Fixes long-running `emdash site export` attempts failing with `TRANSFER_EXPORT_CONCURRENT_WRITES` when a signed-in editor leaves the visual editing toolbar open, even though no content changes.

### Change 56

Applies to: `emdash@1.8.0` (patch)

Source: [#5481](https://github.com/emdash-cms/emdash/pull/5481)

Fixes content saves accepting media of any type in a repeater `image` sub-field that sets `validation.allowedMimeTypes`, including repeaters inside block types. A save that submits such a sub-field now checks its image, and the image's dark mode variant, against that list. It fails with `INVALID_MIME_FOR_FIELD` when either one is a disallowed type, a deleted media item, or an external URL without a known type. Replace or clear the image or its dark mode variant to save it. If a save fails on a dark mode variant the editor no longer shows, switch the sub-field's `darkVariant` option back on to replace or remove it.

### Change 57

Applies to: `emdash@1.8.0` (patch)

Source: [#5268](https://github.com/emdash-cms/emdash/pull/5268)

Fixes `emdash export-seed` dropping translation links between taxonomy terms in different locales, so seeding an export preserves their shared translation groups.

### Change 58

Applies to: `emdash@1.8.0` (patch)

Source: [#5210](https://github.com/emdash-cms/emdash/pull/5210)

Fixes `emdash seed` storing content that violates collection field rules, and makes `emdash seed --validate` reject violations against collections declared in the seed. Errors now identify entry and field paths for invalid types, required values, ranges, select options, and unknown fields.

- Programmatic `validateSeed()` now checks content field values by default. Call `validateSeed(seed, { validateContent: false })` for the previous structural-only checks. Application already performs its own database-aware validation, so a separate `validateSeed()` pre-check is unnecessary for schema-only application or partial updates. Standalone validation still needs collection definitions in the seed to check content-only entries.
- When content is included, `applySeed()` checks it against the effective database and seed field definitions before writing seed data. The setup wizard and development setup bypass reject invalid included sample content with HTTP 400 `INVALID_SEED` and field paths rather than inserting it. Schema-only seeding and environment type generation ignore excluded sample content, and updates to existing entries may still omit required fields that are not being changed.
- Development setup bypass now reports structurally invalid seeds instead of silently skipping them and creating a session.

Correct invalid values in existing seeds before reapplying them. New seed translations must include required non-translatable values too: unlike runtime translation creation, seeding does not inherit these values from the source entry.

### Change 59

Applies to: `emdash@1.8.0` (patch)

Source: [#5359](https://github.com/emdash-cms/emdash/pull/5359)

Fixes `emdash export-seed` and seed apply dropping an image's dark mode variant. Exported seeds now carry the variant as a `darkVariant` `$media` reference next to the image's `$media`, and applying a seed restores it with the primary image. This covers image fields, repeater image sub-fields, and image fields in blocks.

### Change 60

Applies to: `emdash@1.8.0` (patch)

Source: [#5489](https://github.com/emdash-cms/emdash/pull/5489)

Reduces the server bundle size of EmDash sites by stopping SSR builds from bundling all full admin UI locale catalogs (net reduction of about 9.2 MiB raw / 3.0 MiB gzipped in the Cloudflare demo) and adds `loadServerMessages()` to `@emdash-cms/admin/locales/server` to load compact per-locale catalogs containing only server-rendered strings (admin loading shell, visual editing toolbar, and system emails).

- `loadVisualEditingToolbarLabels()` and the `@emdash-cms/admin/locales/emails` helpers now load the compact server catalogs instead of the full admin UI catalog, and `admin.locales` filters those server catalogs as well.
- The admin UI now loads its active full translation catalog in the browser on open instead of receiving a serialized catalog in the admin page HTML. If both the requested and English fallback catalogs fail to load, or plugin admin modules fail to load, the admin shows a localized message with a reload button instead of hanging on the boot loader.

### Change 61

Applies to: `emdash@1.8.0` (patch)

Source: [#5363](https://github.com/emdash-cms/emdash/pull/5363)

Updates the Cloudflare and workerd sandbox bridges to check plugin capabilities in one place. No change for plugins: the same calls are allowed or refused, with the same error messages.

### Change 62

Applies to: `emdash@1.8.0` (patch)

Source: [#5475](https://github.com/emdash-cms/emdash/pull/5475)

Fixes Astro server island requests being intercepted by catch-all EmDash redirect rules or logged as 404s. Redirect matching and 404 logging now skip Astro's internal server islands route (`/_server-islands/[name]` by default, or the custom route resolved from `serverIslands.routePrefix`).

### Change 63

Applies to: `emdash@1.8.0` (patch)

Source: [#5065](https://github.com/emdash-cms/emdash/pull/5065)

Fixes new automatic slug-change redirects on sites with an Astro `base`, so the old URL returns a 301 to the new URL under the same base path. Existing rules and manually entered redirect paths are unchanged; edit any previously generated base-free rules to include the base in both paths.

### Change 64

Applies to: `emdash@1.8.0` (patch)

Source: [#5340](https://github.com/emdash-cms/emdash/pull/5340)

Fixes `PUT /_emdash/api/admin/bylines/:id` clearing the bio, avatar, website, and linked user when those fields are omitted. Partial updates now preserve existing values; send an explicit `null` to clear a field.

### Change 65

Applies to: `emdash@1.8.0` (patch)

Source: [#5371](https://github.com/emdash-cms/emdash/pull/5371)

Fixes page metadata from `<EmDashHead>` (SEO panel URLs, the default social image, JSON-LD site identifiers) using the address the request was sent to on a site with `siteUrl`, `EMDASH_SITE_URL`, or `SITE_URL` set. The order is otherwise unchanged: a `siteUrl` passed to `createPublicPageContext()` and the **Site URL** in **Settings > General** still come first, and a site with no configured origin still falls back to the request's address.

No other URL changes. Auth, OAuth and MCP discovery, passkeys, and the cross-origin checks on form and API requests still use `siteUrl` or its environment variables, otherwise the request's address; the **Site URL** does not change them. Emails, `ctx.site.url`, sitemaps, and `robots.txt` keep their existing order.

### Change 66

Applies to: `emdash@1.8.0` (patch)

Source: [#4860](https://github.com/emdash-cms/emdash/pull/4860)

Fixes `Image` from `emdash/ui` and the Portable Text image and gallery blocks so SVG media without `formats` renders as a plain `<img>` with the original media URL. On Astro 6.4 and later, each SVG previously got a `srcset` of `/_image` URLs, one per width, that all returned the same unchanged SVG file, so browsers and caches fetched it under several URLs. SVGs rendered with `formats` are still sent to the image service.

### Change 67

Applies to: `emdash@1.8.0` (patch)

Source: [#5369](https://github.com/emdash-cms/emdash/pull/5369)

Fixes revision listing by content slug in MCP `revision_list` and `GET /_emdash/api/content/{collection}/{id}/revisions`. Both accept an optional `locale` to select a translated entry. An unknown entry ID or slug, or an ID from another collection, now returns `NOT_FOUND` (HTTP 404 for REST) instead of an empty history; an existing entry with no revisions still returns an empty list.

### Change 68

Applies to: `emdash@1.8.0` (patch)

Source: [#5137](https://github.com/emdash-cms/emdash/pull/5137)

Fixes redirect rules dropping request query strings, preserving campaign parameters such as `utm_source` and `gclid` on short and legacy URLs. Request parameters are passed through before any destination fragment unless the destination specifies its own query string (including an empty `?`), which takes precedence without merging. To discard incoming parameters for a rule, end its destination path with `?` before any fragment. With Astro's `memoryCache()`, redirect responses opt out of route caching because its default keys omit tracking parameters. Other providers, including Cloudflare, retain redirect response caching; their cache keys (including Cloudflare zone cache-key settings) must distinguish full query strings to avoid sharing visitors' parameters. Terminal 410 and 451 responses remain unchanged.

### Change 69

Applies to: `emdash@1.8.0` (patch)

Source: [#5455](https://github.com/emdash-cms/emdash/pull/5455)

Adds `emdash/ui/hooks` for importing `EmDashHead`, `EmDashBodyStart`, and `EmDashBodyEnd` in layouts without pulling in the Portable Text stylesheet. Change hook-only imports from `emdash/ui` to `emdash/ui/hooks`; existing imports remain supported. Continue importing content renderers such as `PortableText` from `emdash/ui` where needed.

### Change 70

Applies to: `emdash@1.8.0` (patch)

Source: [#5024](https://github.com/emdash-cms/emdash/pull/5024)

Fixes media usage indexing on large D1 sites reading far more rows than it needs, which could overload the database and fail other requests. Picking up, finishing, retrying and publishing indexing work now reads rows in proportion to the batch instead of the whole queue or many times the batch. Failure logs now include the underlying cause and PostgreSQL's error code and detail, and keep the original error when scheduling its retry also fails. On PostgreSQL, a failed media usage update now reports its own error instead of a follow-up cleanup error.

### Change 71

Applies to: `emdash@1.8.0` (patch)

Source: [#5411](https://github.com/emdash-cms/emdash/pull/5411)

Fixes `page:metadata` and `page:fragments` hooks running three times instead of once when rendering a page with SEO panel data, avoiding repeated plugin work and database reads.

### Change 72

Applies to: `emdash@1.8.0` (patch)

Source: [#5456](https://github.com/emdash-cms/emdash/pull/5456)

Reduces database rows read by `getEmDashCollection()` and `getEmDashEntry()` when hydrating taxonomy terms for default-locale entries, without changing translated-term fallback behavior.

### Change 73

Applies to: `emdash@1.8.0` (patch)

Source: [#5501](https://github.com/emdash-cms/emdash/pull/5501)

Fixes excessive database reads when listing public comments on SQLite and D1. Fetching one entry's comments could scan every approved comment on the site, making D1 rows read grow with the site's total comment count even for entries with no comments. The returned comments are unchanged. The fix takes effect after the new database migration runs, automatically in the default `auto` migration mode or through `emdash migrate`.

### Change 74

Applies to: `emdash@1.8.0` (patch)

Source: [#5355](https://github.com/emdash-cms/emdash/pull/5355)

Fixes excessive memory use for streamed media uploads on Node with local storage by writing incoming bytes to disk without buffering the whole file. Failed uploads leave existing files unchanged. Multipart upload and image replacement routes still buffer file data before passing it to storage.

### Change 75

Applies to: `emdash@1.8.0` (patch)

Source: [#5148](https://github.com/emdash-cms/emdash/pull/5148)

Fixes users staying unverified after they prove they own their email address. Signing in with an emailed magic link or recovery link now marks the address verified. So does signing in through, or linking, a GitHub, Google, or Microsoft account whose provider has verified the same address. Links from `createMagicLinkUrl()`, such as sign-in handover links, are not emailed, so using one does not verify the address.

The owner created through passkey setup now starts with a verified address, so comment notifications reach them.

Includes database migration `101_verify_setup_owner_email`, which runs with your site's other migrations. It changes no schema. It marks the owner of an existing site verified: the first user created on the site, if they are still an admin, have a passkey, and have no linked provider account. It changes at most one row and is safe to rerun. Rolling it back does not unverify the owner.

Other existing users, including owners who don't match those conditions, stay unverified after upgrading until they next sign in with a magic link, a recovery link, or a provider account. Signing in with a passkey does not verify an address.

Custom `AuthAdapter` implementations can add the optional `markEmailVerified(id, email)` method, which marks the address verified only if it still matches. Without it, EmDash falls back to `updateUser()`.

### Change 76

Applies to: `emdash@1.8.0` (patch)

Source: [#5221](https://github.com/emdash-cms/emdash/pull/5221)

Limits site import, analysis, verification, and export steps by elapsed time as well as queries and bytes on all platforms, including Node.js and Cloudflare Workers. After five seconds, a step finishes its current unit and saves progress rather than starting more work. This can increase the number of requests on slow databases or storage, while reducing the risk of Workers CPU-limit failures during long transfers. A single unit can still exceed the platform limit; use Workers Paid and configure the deployed Worker's CPU limit for transfer workloads. This does not shorten the five-minute lease left by a platform-terminated request.

### Change 77

Applies to: `emdash@1.7.1` (patch)

Source: [#5259](https://github.com/emdash-cms/emdash/pull/5259)

Fixes admin text resizing when Noto Sans finishes loading. The system-font fallback the admin shows first is now sized from the upright Latin face of Noto Sans rather than an italic Cyrillic one, so it closely matches the web font and text barely reflows when the font arrives.

### Change 78

Applies to: `emdash@1.7.1` (patch)

Source: [#2449](https://github.com/emdash-cms/emdash/pull/2449)

Fixes Cloudflare image renditions ignoring Astro's `fit` and single-keyword `position` options. Images requested with `fit="cover"` now crop to fill their box, and `cover`, `contain`, and `inside` never enlarge small sources. `fill` uses Cloudflare's `squeeze` mode, which can enlarge small sources.

Cached renditions that revalidate by ETag refresh after upgrading, and renditions with different crop positions no longer share an ETag. Image requests with a `fit` value that is not valid in an HTTP header no longer fail with a 500 error, and on Cloudflare the same holds for `position`.

### Change 79

Applies to: `emdash@1.7.1` (patch)

Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes the EmDash CLI sharing one stored login between every local dev server in the same project. Credentials saved by `emdash login` for a `localhost`, `127.0.0.1`, or `[::1]` URL now apply only to that exact scheme, host, and port, so dev servers on different ports keep separate logins.

Existing local logins keep working: the first command you run against a local URL after upgrading moves the stored login to that URL. To use another local URL from the same project, run `emdash login --url <url>` for it.

### Change 80

Applies to: `emdash@1.7.1` (patch)

Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Updates the EmDash CLI and `EmDashClient` from `emdash/client` to follow HTTP redirects only when they stay on the same origin. A redirect to a different scheme, host, or port, or a 307 or 308 redirect for a request with a body, is no longer followed with your stored token, refresh token, or `--header` values; the command reports the redirect status instead, and `emdash login` names the origin the site redirects to.

If your site URL redirects elsewhere, for example from `http://` to `https://` or from `example.com` to `www.example.com`, pass the final URL with `--url` or `EMDASH_URL`, then run `emdash login` again for that URL.

### Change 81

Applies to: `emdash@1.7.1` (patch)

Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes EmDash CLI commands printing raw control characters from site responses in interactive terminal output. Line breaks, escape sequences, and other control characters in keys, values, and cursors now appear as visible escapes such as `\n` and `\x1b`, as do the site name, user details, and verification URL and code shown by `emdash login` and `emdash whoami`. Output with `--json`, or when stdout is not a terminal, is unchanged.

### Change 82

Applies to: `emdash@1.7.1` (patch)

Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Updates client IP resolution on Cloudflare so EmDash no longer reads `X-Forwarded-For` implicitly when `CF-Connecting-IP` is absent. The IP used by auth rate limits, comment rate limits, comment reactions and plugin request metadata now comes from `CF-Connecting-IP` or from a header you list in `trustedProxyHeaders`.

Requests from Cloudflare's edge always carry `CF-Connecting-IP`, so most sites see no change. If your Worker receives requests without it, for example through another proxy you control, add that proxy's header to `trustedProxyHeaders`, such as `trustedProxyHeaders: ["x-forwarded-for"]`.

### Change 83

Applies to: `emdash@1.7.1` (patch)

Source: [#5220](https://github.com/emdash-cms/emdash/pull/5220)

Fixes long-running CLI commands failing when a stored login token expires. The CLI refreshes the token during the command and reuses it for later requests. If an import execution step still fails, the error includes the `emdash site import resume` command to continue it.

### Change 84

Applies to: `emdash@1.7.1` (patch)

Source: [#5292](https://github.com/emdash-cms/emdash/pull/5292)

Decodes HTML entities (such as `&amp;` and `&#039;`) in WordPress site titles and taglines during WordPress plugin imports instead of storing them literally.

### Change 85

Applies to: `emdash@1.7.1` (patch)

Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Fixes content saves by users who can edit only their own drafts, such as Contributors, so a save sent with an empty `_rev` fails with `409 CONFLICT` when the entry is published before the write, instead of changing the published entry's slug.

### Change 86

Applies to: `emdash@1.7.1` (patch)

Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Fixes `POST /_emdash/api/content/{collection}/{id}/terms/{taxonomy}` for users who can edit only their own drafts, such as Contributors, so the request fails with `409 CONFLICT` when the entry is published while the request is in progress, instead of changing the published entry's terms.

### Change 87

Applies to: `emdash@1.7.1` (patch)

Source: [#5285](https://github.com/emdash-cms/emdash/pull/5285)

Reduces server bundle size for sites that do not use the inline Portable Text editor or co-editing by keeping TipTap and ProseMirror out of the server build (for example, the Cloudflare blog template shrinks by about 240 KiB gzipped).

### Change 88

Applies to: `emdash@1.7.1` (patch)

Source: [#5294](https://github.com/emdash-cms/emdash/pull/5294)

Fixes redundant layout-data reads on Cloudflare sites using both the object cache and Astro's route cache. Layout prefetch now reads fresh data in the page render's cache scope instead of reading the object cache and forcing the render to load the same data again.

### Change 89

Applies to: `emdash@1.7.1` (patch)

Source: [#5242](https://github.com/emdash-cms/emdash/pull/5242)

Fixes dashboard Recent Activity showing an entry's slug instead of its title when the collection's `titleField` is set to a field other than `title`.

### Change 90

Applies to: `emdash@1.7.1` (patch)

Source: [#5291](https://github.com/emdash-cms/emdash/pull/5291)

Fixes `getComments()` silently stopping at 100 approved comments on posts with larger threads by walking cursor pages up to the 500-comment cap.

### Change 91

Applies to: `emdash@1.7.1` (patch)

Source: [#5018](https://github.com/emdash-cms/emdash/pull/5018)

Reduces SQLite and D1 rows read when listing plugin settings and other options by prefix, avoiding full-table scans while preserving existing prefix matching.

Adds an index through a database migration. Sites using `check` migration mode must apply pending migrations before the upgraded application can initialize. Sites using `manual` mode can continue without the migration, but must apply it to benefit from the index.

### Change 92

Applies to: `emdash@1.7.1` (patch)

Source: [#5299](https://github.com/emdash-cms/emdash/pull/5299)

Fixes site settings and redirect rules on requests that use a per-session database, such as playground sessions and Durable Object preview sessions created with `createPreviewMiddleware()`. Each session now reads its own `getSiteSettings()` values and redirect rules. Previously, sessions that shared a Worker isolate could receive the title, tagline and other settings, or the redirects, of a different session.

### Change 93

Applies to: `emdash@1.7.1` (patch)

Source: [#5287](https://github.com/emdash-cms/emdash/pull/5287)

Defers loading `sanitize-html` in `Embed` and `HtmlBlock` until raw HTML sanitization is needed. Pages rendering Portable Text without inline HTML or provider embed HTML no longer load the HTML sanitizer on cold start.

### Change 94

Applies to: `emdash@1.7.1` (patch)

Source: [#5275](https://github.com/emdash-cms/emdash/pull/5275)

Reduces database work when loading dashboard content counts on large sites. On SQLite and D1, counts can use existing indexes without reading every full content row. Counts remain current on each load.

### Change 95

Applies to: `emdash@1.7.1` (patch)

Source: [#5257](https://github.com/emdash-cms/emdash/pull/5257)

Adds each collection's `description` to the admin manifest, so the admin can size the Content Types list's loading rows before the full schema arrives. The field is present only when a collection has a description.

### Change 96

Applies to: `emdash@1.7.1` (patch)

Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Limits marketplace plugin bundle downloads to 512 KB. Installing or updating a plugin from the marketplace now stops downloading a larger bundle and fails with `INVALID_BUNDLE`, instead of reading the whole response into memory before checking it. Bundles that unpack to more than 256 KB were already refused, so valid plugins are not affected.

### Change 97

Applies to: `emdash@1.7.1` (patch)

Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Applies `maxUploadSize` to the whole request body of media uploads (`POST /_emdash/api/media`) and media replacements (`PUT /_emdash/api/media/{id}/replace`), including requests sent without a `Content-Length` header. The server now stops reading a multipart body once it exceeds `maxUploadSize` plus a 64 KB allowance for form fields and multipart framing, and responds with `413 PAYLOAD_TOO_LARGE`. Previously such a body was read in full before the file size was checked, and extra form fields were not counted. Clients that send larger bodies need a higher `maxUploadSize` in the EmDash integration options.

### Change 98

Applies to: `emdash@1.7.1` (patch)

Source: [#5312](https://github.com/emdash-cms/emdash/pull/5312)

Returns mutable `no-store` `302` responses from `/_emdash/oauth/authorize` instead of `Response.redirect()`, so custom Astro middleware can add response headers without throwing `Can't modify immutable headers`.

### Change 99

Applies to: `emdash@1.7.1` (patch)

Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes rich text read through the CLI, MCP content tools, `EmDashClient`, or `portableTextToMarkdown` from `emdash/client` ending a preserved block's `<!--ec:block ... -->` comment early when the block's data contains `-->`. Markdown output now writes `<` and `>` in preserved block data as the JSON escapes `\u003c` and `\u003e`, which read back to the same block. Markdown written by earlier versions still reads back unchanged.

### Change 100

Applies to: `emdash@1.7.1` (patch)

Source: [#5302](https://github.com/emdash-cms/emdash/pull/5302)

Fixes reference field limits on PostgreSQL so that two entries saved at the same moment can no longer both take the last slot on a relation limited by `maxParentsPerChild` or `maxChildrenPerParent`. The save that comes second is refused in the same way as a save made after the slot was taken. SQLite, libSQL and D1 already held the limit and are unaffected.

### Change 101

Applies to: `emdash@1.7.1` (patch)

Source: [#5286](https://github.com/emdash-cms/emdash/pull/5286)

Omits client-only `react-day-picker/locale/*` calendar locales from SSR server bundles, and prunes excluded `react-day-picker/locale/*` chunks from client builds when `admin.locales` is configured.

### Change 102

Applies to: `emdash@1.7.1` (patch)

Source: [#4917](https://github.com/emdash-cms/emdash/pull/4917)

Speeds up content saves, including admin autosave, on collections with revisions. Also fixes a save with a stale `_rev` that could store its draft over a schedule or unschedule landing at the same moment; it now returns `CONFLICT`.

### Change 103

Applies to: `emdash@1.7.1` (patch)

Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Limits the size of remote images the Node.js image endpoint fetches for transformation to the site's `maxUploadSize` (50 MB by default). The endpoint now stops downloading a source image once it exceeds the limit and responds with `404`, instead of reading the whole response into memory. Sites that transform larger remote images can raise `maxUploadSize` in the EmDash integration options.

### Change 104

Applies to: `emdash@1.7.1` (patch)

Source: [#5298](https://github.com/emdash-cms/emdash/pull/5298)

Updates co-editing presence so a user with no display name appears to others in the room as "Unnamed user", in each viewer's admin language, instead of by their email address. Give users a display name to have them shown by name.

### Change 105

Applies to: `emdash@1.7.1` (patch)

Source: [#5302](https://github.com/emdash-cms/emdash/pull/5302)

Fixes co-editing on Node.js so a room socket that stops reading is disconnected once 8 MB of output is waiting to be sent to it, instead of the server holding an ever-growing queue in memory. The editor reconnects and resyncs as it does after any dropped connection.

### Change 106

Applies to: `emdash@1.7.1` (patch)

Source: [#5264](https://github.com/emdash-cms/emdash/pull/5264)

Fixes content updates publishing draft edits when a collection schema read fails. The save now returns an error without changing content or revisions, rather than bypassing draft staging and field normalization.

### Change 107

Applies to: `emdash@1.7.1` (patch)

Source: [#5271](https://github.com/emdash-cms/emdash/pull/5271)

Fixes local `$media.file` imports in the setup wizard and dev-bypass on Cloudflare Workers, including `astro dev`. Astro embeds referenced files from the seed directory so setup does not need runtime filesystem access. Embedded media increases the server bundle size and can exceed Cloudflare Workers script-size limits; use public URLs for large media collections.

### Change 108

Applies to: `emdash@1.7.1` (patch)

Source: [#5302](https://github.com/emdash-cms/emdash/pull/5302)

Fixes the Node.js cron scheduler so that scheduling or cancelling several plugin cron tasks at once, or while a scheduled run is in progress, leaves a single wake-up. Previously, overlapping changes could leave extra timers that kept running cron and maintenance work more often than intended until the server restarted.

### Change 109

Applies to: `emdash@1.7.1` (patch)

Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes `emdash site export` accepting an export whose file index lists the same record chunk content under more than one path. Such an index never comes from a valid export. The command now stops with `TRANSFER_MANIFEST_INVALID` before downloading any files. A media file whose bytes match a record chunk is still downloaded once and written under both paths.

### Change 110

Applies to: `emdash@1.7.1` (patch)

Source: [#5217](https://github.com/emdash-cms/emdash/pull/5217)

Fixes duplicate entries in revision history when publishing an unmodified draft. **Publish now** in the admin no longer saves first when there are no unsaved edits, and a content update (`PUT /_emdash/api/content/:collection/:id`) whose fields, slug, and reference selections match the current draft no longer creates a revision or stages a draft on a published entry. A manual save that matches an existing autosave now keeps that autosave revision instead of adding a copy.

### Change 111

Applies to: `emdash@1.7.1` (patch)

Source: [#5216](https://github.com/emdash-cms/emdash/pull/5216)

Fixes media-usage maintenance getting stuck after an interrupted bulk repair, such as one that exceeded Cloudflare D1's per-invocation request limit. Maintenance can resume incremental reindexing 15 minutes after the last bulk repair attempt, allowing collection readiness and media usage counts to recover. Starting another bulk repair restarts that wait and can restart the maintenance scan from the first entry. A manual repair still running after 15 minutes can also be superseded by maintenance, including unbounded repairs on Node.js.

### Change 112

Applies to: `emdash@1.7.1` (patch)

Source: [#5279](https://github.com/emdash-cms/emdash/pull/5279)

Fixes `emdash export-seed` leaving images in rich text, galleries, and content blocks pointing at the source database. Nested media now exports as `$media` references so seeding the export imports those images into the destination site.

### Change 113

Applies to: `emdash@1.7.1` (patch)

Source: [#5204](https://github.com/emdash-cms/emdash/pull/5204)

Fixes JPEG image requests using Astro's `f=jpg` parameter falling back to the full-size original on Cloudflare. Both `jpg` and `jpeg` now select JPEG output for image transformations.

### Change 114

Applies to: `emdash@1.7.1` (patch)

Source: [#5300](https://github.com/emdash-cms/emdash/pull/5300)

Fixes how `emdash import wordpress --execute` applies custom field mappings. A custom field mapped to `status`, or to a nested field under `status`, no longer replaces the `draft` status of a post that is password-protected in WordPress. Custom field names that contain a `__proto__`, `constructor`, or `prototype` segment, such as `section.__proto__.title`, are now skipped.

### Change 115

Applies to: `emdash@1.7.1` (patch)

Source: [#5297](https://github.com/emdash-cms/emdash/pull/5297)

Limits the size of each attachment the WordPress importer downloads to the site's `maxUploadSize` (50 MB by default). An attachment over the limit is now reported as failed with "File exceeds the upload size limit", and the importer stops downloading it, instead of reading the whole file into memory. To import larger attachments, raise `maxUploadSize` in the EmDash integration options before running the import.

### Change 116

Applies to: `emdash@1.7.1` (patch)

Source: [#5289](https://github.com/emdash-cms/emdash/pull/5289)

Removes a redundant redirect and settings freshness check on cacheable page requests to cold Workers, reducing database round trips before the response is returned.

### Change 117

Applies to: `emdash@1.7.0` (minor)

Source: [#4686](https://github.com/emdash-cms/emdash/pull/4686)

Adds editorial comments: threads that staff leave on an entry while reviewing it, separate from the public comments visitors post.

A thread points at the whole entry, a field, a Portable Text block, or a range of text in a block, and holds a conversation that can be resolved and reopened. Threads are private to staff and never appear on the site.

In the entry editor, select text in any Portable Text field and choose **Comment** in the formatting toolbar, or press ⌘⌥M (Ctrl+Alt+M), to start a thread beside it. To comment on an image, embed, divider or other non-text block, choose **Comment** in its block menu (or, without edit access, select the block and choose **Comment** in the toolbar above it), and to comment on a whole field, use the comment button at the end of the field's label row. The comment button in the editor bar, just before the settings panel toggle, shows or hides the margin and shows how many threads are open. Commenting needs no edit access: Contributors who can't edit an entry, and anyone viewing an entry while someone else holds its edit lock, can still select text and comment. Commented text stays highlighted as you edit, and a thread whose text was deleted is listed as detached with the text it referred to. Links of the form `?thread=<id>` open the editor with that thread selected and its text in view, and **Go to text** on an open thread selects the text it refers to.

The API lives under each entry, at `/_emdash/api/content/{collection}/{id}/threads`, with routes to list and start threads, reply, edit and delete comments, resolve and reopen threads, and store anchors after the entry's content changes. Each thread and comment in a response carries `can` flags that say what the caller may do with it.

#### Mentions and email

Type `@` in a comment to mention someone who can take part in threads. A comment body stores each mention as `<@USER_ID>`, and every thread in a response lists the users it mentions under `mentions`, with their current names, so a renamed user shows the new name. `GET …/threads/mentionable?q=` returns up to 10 people to mention, matched by display name, without email addresses. A new comment, or an edit that adds a mention, fails with `VALIDATION_ERROR` when it mentions a user who doesn't exist or can't take part. Mentions already in a comment don't stop it being edited.

When the site has an email provider, a new comment emails the people it mentions, the thread's creator and the authors of its earlier comments that weren't deleted, except its own author, anyone who can no longer take part, and users whose email address isn't verified. Editing a comment to mention someone new emails only that person. The email has the entry's title, an excerpt of the comment and a link to the thread. Without an email provider, nothing is sent, and the comment is still saved. See [Comment on an entry](https://docs.emdashcms.com/guides/working-with-content/#comment-on-an-entry) for mentions and comment emails.

#### MCP tools

AI agents can review entries through five MCP tools: `editorial_thread_list`, `editorial_mentionable_list`, `editorial_thread_create`, `editorial_comment_create` and `editorial_thread_resolve`. A token needs the `content:read` scope for `editorial_thread_list` and `editorial_mentionable_list`, and the `content:write` scope for the other three. `editorial_mentionable_list` finds the user IDs that comment bodies mention as `<@USER_ID>`. The user behind the token needs the `editorial:comment` and `content:read_drafts` permissions for every tool.

`editorial_thread_create` starts a thread on the whole entry, or on one field when you pass `field`. To comment on specific text, pass `field` and the exact `quote`, with optional `prefix` and `suffix` to tell repeated text apart. The tool finds the quote in the entry's current draft. Passing `prefix` or `suffix` without `quote` fails with `VALIDATION_ERROR`.

#### Visual editing

Editors can review threads on the site itself. In edit mode, each element bound with `{...entry.edit}` or `{...entry.edit.field}` shows a badge with the number of its open threads; threads on text and blocks in a field count toward that field's badge, and threads on a field the page doesn't show count toward the entry's badge. Hover over or tab to a bound element to show its comment button, which opens a popover where you can reply, resolve a thread you're allowed to resolve, follow **Open in admin**, and start a new thread on the entry or field.

A Portable Text field rendered with `<PortableText>` in edit mode gets a badge of its own even when no element around it is bound with `{...entry.edit.field}`. Its text and block threads are highlighted in the page editor, and clicking a highlight opens a popover next to it with just the threads on that text while the cursor stays in the text, and the field's badge still lists all of them; press ⌘⌥M (Ctrl+Alt+M) in a highlight to move to its reply box instead. To start a thread on text, select it and choose **Comment** in the formatting toolbar, or press ⌘⌥M (Ctrl+Alt+M). When you edit text that a thread points at, the thread moves with it on the next save. The page editor now keeps each block's `_key` when it saves, instead of giving every block a new one, so links to a block from comments and other content survive edits made on the page.

The toolbar loads threads with one request per entry on the page, at most four at a time, and only for signed-in users in edit mode who can take part in threads. The popover's code loads the first time someone opens it, from the editor-only `/_emdash/visual-editing/comments` page, which the site's Astro build bundles with `@astrojs/react`, as it does the inline editor. Pages for logged-out visitors don't change.

#### Permissions

Two permissions are new in `@emdash-cms/auth`. Every editorial route also needs `content:read_drafts`.

- `editorial:comment` (Contributor and above): read threads, start them, and reply.
- `editorial:manage` (Editor and above): resolve, reopen and delete any thread, and delete anyone's comment.

A thread's creator may also resolve and reopen it, and so may the entry's author when they hold `content:edit_own`. A creator may delete their own thread until someone else replies, and only a comment's author may edit it. Storing recomputed anchors needs edit access to the entry and its current `_rev`.

New playground sessions open with example threads on the "Building for the Long Term" post, from a demo reviewer, so visitors can reply, resolve and add their own.

#### Upgrading

A migration adds two tables, `_emdash_editorial_threads` and `_emdash_editorial_comments`. Threads stay while an entry is in the trash, where their comments and threads can still be deleted but not added, edited, resolved or moved, and are deleted with the entry or its collection. Site transfer leaves them out.

### Change 118

Applies to: `emdash@1.7.0` (patch)

Source: [#5104](https://github.com/emdash-cms/emdash/pull/5104)

Fixes Cloudflare Access sign-in for people whose Access email contains capital letters. New accounts are now stored with a lowercase email, so these sign-ins no longer fail with "Failed to provision user", and simultaneous first sign-ins no longer create a second account for the same person.

### Change 119

Applies to: `emdash@1.7.0` (patch)

Source: [#5106](https://github.com/emdash-cms/emdash/pull/5106)

Fixes work deferred with `after()` possibly being dropped on Vercel and Netlify once the response is sent. `after()` now hands the task to the host's `waitUntil`: Netlify's request context, Vercel's request context, or `locals.waitUntil` when the site's own middleware sets one. Cloudflare keeps using its own `waitUntil`, and `@astrojs/node` still runs deferred work in the long-lived process.

### Change 120

Applies to: `emdash@1.7.0` (patch)

Source: [#5106](https://github.com/emdash-cms/emdash/pull/5106)

Updates production responses from `/_emdash/api` routes to omit the `Server-Timing` header, so query counts and durations no longer vary between API requests that otherwise get the same answer. Pages and the admin still send the header, and `astro dev` still sends it on API responses.

### Change 121

Applies to: `emdash@1.7.0` (patch)

Source: [#5106](https://github.com/emdash-cms/emdash/pull/5106)

Updates `POST /_emdash/api/auth/magic-link/send` and `POST /_emdash/api/auth/signup/request` to respond before looking up the account and sending the email, so the response time is the same for every address and no longer depends on the email provider's speed. This applies on Cloudflare, `@astrojs/node`, Vercel and Netlify, and on sites whose own middleware sets `locals.waitUntil`. On other hosts the email is still sent before responding, as before. Delivery errors are still logged on the server.

### Change 122

Applies to: `emdash@1.7.0` (patch)

Source: [`822ac68`](https://github.com/emdash-cms/emdash/commit/822ac68065a54a72252192919d8782846678a131)

On sites with an Astro `base`, admin and API requests under the base path, such as `/blog/_emdash/api/...`, now get the same authentication and request checks as the unprefixed paths. This includes the external auth provider, the `X-EmDash-Request` header, the admin Content-Security-Policy, the setup redirect and the write checks that run during a site transfer. Redirect rules, 404 logging and the visual editing toolbar no longer apply to these paths. This also covers a base with spaces or non-ASCII characters, such as `/my blog` or `/über`, whose requests arrive percent-encoded.

API tokens sent to paths under the base were previously ignored. They are now accepted and scope-checked as on the unprefixed paths.

In `@emdash-cms/cloudflare`, preview mode and playground mode now apply their route restrictions to paths under the base, and Hyperdrive no longer serves `_emdash` reads under the base from the cached binding.

### Change 123

Applies to: `emdash@1.7.0` (patch)

Source: [#5106](https://github.com/emdash-cms/emdash/pull/5106)

Fixes the D1 and Durable Object read-replica bookmark cookies (`__em_d1_bookmark`, `__em_do_bookmark`) being set on requests that carry an `Authorization: Bearer` header the site never verified. The cookie is now set only for a signed-in session or a token the site has accepted, so a valid token sent to a public page no longer receives one. Requests with a Bearer header are still routed to the primary database.

### Change 124

Applies to: `emdash@1.7.0` (patch)

Source: [#5145](https://github.com/emdash-cms/emdash/pull/5145)

Fixes admin content list and list API searches failing on Cloudflare D1 with long or multibyte search terms, whether collection search is enabled or disabled.

### Change 125

Applies to: `emdash@1.7.0` (patch)

Source: [#5077](https://github.com/emdash-cms/emdash/pull/5077)

Fixes plugin routes on Cloudflare staying broken with the error "This promise was created by a request that has since ended, so it can never settle" after cancellation during storage index checks or creation. Later requests can recover, and requests that wait too long for synchronization receive a `503 STORAGE_INDEXES_NOT_READY` response instead of hanging.

If cancellation interrupts an index removal whose outcome remains unknown, state-changing plugin routes stay blocked with 503. If its response never settles, this block lasts for the runtime's lifetime and a restart is required to clear it. Automatic recovery from an abandoned destructive schema operation is not included.

### Change 126

Applies to: `emdash@1.7.0` (patch)

Source: [`69a77ad`](https://github.com/emdash-cms/emdash/commit/69a77ad6c74154ecd97781002c1b1176a4a47ad5)

Updates how EmDash decides that it is running in development. The development-only endpoints (`auth/dev-bypass`, `setup/dev-bypass`, `setup/dev-reset`, `dev/emails`, `dev/scheduled-tasks`, and `typegen`), the passkey sign-in fallback for external auth, the console email provider, the relaxed admin `Content-Security-Policy`, `Server-Timing` on `/_emdash/api` responses, and OAuth credentials read from build-time environment variables now apply only under the `astro dev` command. Before, a site built with `astro build` and `NODE_ENV` set to anything other than `production` also got them.

### Change 127

Applies to: `emdash@1.7.0` (patch)

Source: [#5015](https://github.com/emdash-cms/emdash/pull/5015)

Fixes `emdash content get --published` returning draft values when an entry has a pending draft. It now returns the published values. `EmDashClient.get()` also accepts a `published: true` option.

### Change 128

Applies to: `emdash@1.7.0` (patch)

Source: [#5088](https://github.com/emdash-cms/emdash/pull/5088)

`emdash login` and `emdash-plugin login` now open the sign-in page in your browser only when its address is an `http:` or `https:` URL. Any other address is still printed, so you can open it yourself. On Windows, `emdash-plugin login` now passes the full authorization URL to the browser, including the part after the first `&`.

### Change 129

Applies to: `emdash@1.7.0` (patch)

Source: [#5172](https://github.com/emdash-cms/emdash/pull/5172)

Fixes `emdash login` giving up with "Token exchange failed: [object Object]" while it waits for approval. When the token endpoint's rate limit answers with 429, for example because a second login is polling from the same IP address, the command now waits for `Retry-After` and keeps polling. Other API errors are reported with their message.

### Change 130

Applies to: `emdash@1.7.0` (patch)

Source: [#5042](https://github.com/emdash-cms/emdash/pull/5042)

Fixes Cloudflare dev servers reloading the worker several times on the first page an editor visits, which could make that request take ten seconds or more. The inline editor's dependencies are now optimized when the dev server starts, whether or not co-editing is enabled.

### Change 131

Applies to: `emdash@1.7.0` (patch)

Source: [#5152](https://github.com/emdash-cms/emdash/pull/5152)

Fixes scheduled Workers Cache purges by adding the named `EmDashWorker` entrypoint for sites that re-export it as their default Worker export.

To enable the fix on an existing site, replace the object-style default export in `src/worker.ts` with this re-export:

```ts
export {
  EmDashWorker as default,
  EmDashRoom,
  EmDashRoomSite,
  PluginBridge,
} from "@emdash-cms/cloudflare/worker";
```

Sites with custom fetch or scheduled handling should extend `EmDashWorker`; see the [Cloudflare deployment documentation](https://docs.emdashcms.com/deployment/cloudflare/#a-custom-fetch-handler) for the `handleRoomUpgrade` and `createScheduledHandler()` delegation points. Custom scheduled handlers must pass `invalidateViaDefaultEntrypoint: true` to opt into RPC invalidation. The legacy object default export and direct `createScheduledHandler()` usage remain compatible, but scheduled Workers Cache purges require `EmDashWorker` as the site's default. `emdash doctor` recognizes the subclass form and adds a migration hint for legacy object-style entrypoints while continuing to accept their scheduler wiring. Cache invalidation from co-editing rooms and the plugin bridge is unchanged.

### Change 132

Applies to: `emdash@1.7.0` (patch)

Source: [#5119](https://github.com/emdash-cms/emdash/pull/5119)

Updates `comment:beforeCreate` so that only the `authorName`, `authorEmail`, `body`, and `metadata` a handler returns are used. Changes a handler makes to `collection`, `contentId`, `parentId`, `authorUserId`, `ipHash`, or `userAgent` are now ignored, and the comment keeps the values from the submission. A plugin that rewrote those fields from this hook no longer can.

### Change 133

Applies to: `emdash@1.7.0` (patch)

Source: [#5096](https://github.com/emdash-cms/emdash/pull/5096)

Limits the length of two values stored from public requests:

- The public comment endpoint now rejects an author email address longer than 254 characters with a `400` validation error, as it already does for over-long names and comment bodies. The `<CommentForm>` email input has a matching `maxlength`. Comments stored before upgrading are not changed.
- The 404 log no longer records requests whose path is longer than 2,048 characters. Visitors still get the same 404 response.

### Change 134

Applies to: `emdash@1.7.0` (patch)

Source: [#5090](https://github.com/emdash-cms/emdash/pull/5090)

Fixes the public comment endpoints returning comments for entries that are drafts, unpublished, or in the trash. `GET /_emdash/api/comments/:collection/:contentId` now answers `404 Content not found` for such an entry, as submitting a comment to it already did. The reactions endpoint on the same path returns no counts for such an entry and no longer accepts reactions on its comments.

### Change 135

Applies to: `emdash@1.7.0` (patch)

Source: [`00367c1`](https://github.com/emdash-cms/emdash/commit/00367c12f4494f34b09ec97de7f42cbbabce5ff5)

Changes `GET /_emdash/api/content/{collection}/authors` so it includes each author's `email` only for callers who hold `users:read` (admins), and for API tokens only when they also carry the `admin` scope. Contributors, authors, editors and narrower tokens receive `id`, `name` and `avatarUrl`. The content list's author filter labels an author with no name "Unnamed user".

If you call the exported `handleContentAuthors` directly, it now omits `email` unless you pass `{ includeEmail: true }`.

### Change 136

Applies to: `emdash@1.7.0` (patch)

Source: [#5115](https://github.com/emdash-cms/emdash/pull/5115)

Applies link scheme checks to more of the places content stores a URL.

- The `src`, `url`, and `previewUrl` of `image` and `file` values, including a `darkVariant` and image sub-fields of repeaters, now accept only `http:` and `https:` URLs and paths without a scheme. The content API, MCP tools, seeds, and plugin content writes reject other schemes, such as `javascript:`, `data:`, and `blob:`, with a validation error. Seeds and plugin content writes check these values outside `blocks` fields, and also reject a URL that is not text.
- Seeds, plugin content updates, and site imports reject a `url` field value that is not text, or text that starts with `[` or `{`. Queries return stored text that looks like JSON as an array or object, so such a value did not read back as the text that was checked.
- Site import analysis reports a `dangling_reference` blocker for a block in an entry or revision whose block type or version is not in the package. Previously the URL fields of such a block were not checked.
- `getEmDashEntry()` and `getEmDashCollection()` drop a `__proto__` key in stored content instead of turning it into the prototype of the returned object, so a repeater row no longer exposes values that were stored under that key as its own fields. Search indexing ignores the key as well.

Existing entries are not changed. A stored value that the new checks reject is still returned by queries, but saving or duplicating that entry fails until the field is corrected. To render older values safely, pass the URL through `sanitizeHref()` before putting it in an `href`.

### Change 137

Applies to: `emdash@1.7.0` (patch)

Source: [#5098](https://github.com/emdash-cms/emdash/pull/5098)

Fixes the single-entry content API answering differently for missing and existing entries when the caller's role can never perform the action. Updating, deleting, locking, publishing, unpublishing, scheduling, restoring or discarding the draft of an entry, restoring a revision, saving a recovery revision, joining an entry's co-editing room, and calling a plugin's editor panel or action now answer `403` to such a caller whether or not the entry exists. Previously a missing entry answered `404` and an existing one `403`. Roles that can perform the action still get `404` for a missing entry.

### Change 138

Applies to: `emdash@1.7.0` (patch)

Source: [#5013](https://github.com/emdash-cms/emdash/pull/5013)

Fixes `decodeSlug()` so a slug containing a NUL byte (for example `/posts/%00`) returns `undefined`. On PostgreSQL, routes that decode their slug with it now show their 404 for such URLs instead of failing the content query with a 500.

### Change 139

Applies to: `emdash@1.7.0` (patch)

Source: [#5091](https://github.com/emdash-cms/emdash/pull/5091)

Fixes feeds, JSON endpoints and other responses that are not full HTML pages keeping their route's `Cache-Control` header when rendered for an editor with the toolbar's edit mode on. These responses include unpublished revisions, so a CDN or caching reverse proxy in front of the site could store one and serve it to visitors. Every edit-mode response is now sent with `Cache-Control: private, no-store`, as pages showing the toolbar already were. This also applies to pages on sites that set `toolbar: false`. Stored media served through the image endpoint stays cacheable.

### Change 140

Applies to: `emdash@1.7.0` (patch)

Source: [#5212](https://github.com/emdash-cms/emdash/pull/5212)

Updates the editorial comments UI so the page editor and the admin match. Each comment shows the person's photo or generated avatar with their name and time on one line, long threads collapse their middle replies, and the reply box keeps its send button in place. Opened from highlighted text, the page editor's comments popover no longer repeats the field name or the quoted text, and it fits short screens and long names.

### Change 141

Applies to: `emdash@1.7.0` (patch)

Source: [#4828](https://github.com/emdash-cms/emdash/pull/4828)

Fixes `emdash types` typing blocks fields as `unknown[]`. The generated `.emdash/types.ts` now types each blocks field as the union of its block types, with every retained version, matching the `emdash-env.d.ts` the dev server writes. The site that `emdash types` connects to generates the types, so a site you reach with `--url` needs this release before the output changes.

### Change 142

Applies to: `emdash@1.7.0` (patch)

Source: [#4306](https://github.com/emdash-cms/emdash/pull/4306)

Fixes the WordPress plugin import review screen so it lists the source site's navigation menus, letting you see which menus will be imported before running the import. Reports skipped menus when a same-named menu already exists, so the import result shows how many were created vs. skipped instead of silently dropping them.

### Change 143

Applies to: `emdash@1.7.0` (patch)

Source: [#5143](https://github.com/emdash-cms/emdash/pull/5143)

Fixes the visual editing toolbar and Cloudflare preview toolbar overflowing on narrow screens. Both toolbars now wrap to fit the viewport, keeping the visual editing toolbar's **Publish** button, close buttons, and long status or error messages visible on mobile and in languages with longer labels.

### Change 144

Applies to: `emdash@1.7.0` (patch)

Source: [#5118](https://github.com/emdash-cms/emdash/pull/5118)

Fixes isolated HTML blocks seeing the full address of the page they are on, including its query string and fragment, when the block's JavaScript removes the frame's `<base>` element. `document.baseURI` in an isolated block is now always the site's root address, in the admin preview as well as on the site.

The block's document now sits in a second sandboxed frame inside the block's frame. Blocks render, resize and open links as before. A few details change:

- **Block JavaScript:** `parent` is now the outer frame, so it is no longer the same as `top`, and `document.referrer` is empty. Send messages to the page with `parent.postMessage()`, not `top.postMessage()`: the outer frame passes them on, and the site only accepts messages from it. Messages from the page arrive with the outer frame as `event.source` and an `origin` of `"null"`.
- **Sites with a content security policy:** if the policy blocks the block's styles, the block's content stays 150 pixels tall even if your site's styles make the frame taller. If the policy sets `base-uri 'none'`, isolated blocks don't load; allow `'self'` in `base-uri` to show them.
- **Browser tests:** a test that looks inside an isolated block needs one more frame step, such as `page.frameLocator("iframe[data-emdash-html-block]").frameLocator("iframe")`.
- **`buildHtmlBlockFrame()`** from `@emdash-cms/admin/html-block` accepts an optional `title` for the inner frame.

### Change 145

Applies to: `emdash@1.7.0` (patch)

Source: [#5053](https://github.com/emdash-cms/emdash/pull/5053)

Fixes WordPress imports dropping the alt text and caption of every media item. Media imported from a WXR file or through the EmDash Exporter now keeps the alt text and caption set in the WordPress media library. Media imported before this release keeps its empty alt text and caption, even if you rerun the media step, because the import reuses files it has already stored; add them in the media library. `parseWxr()` and `parseWxrString()` return each attachment's caption as `caption`, and `parseWxrString()` now fills each attachment's `meta`, as `parseWxr()` already did.

### Change 146

Applies to: `emdash@1.7.0` (patch)

Source: [#5056](https://github.com/emdash-cms/emdash/pull/5056)

Fixes WordPress imports placing every category and hierarchical term at the top level. Categories and terms imported from a WXR file or through the EmDash Exporter now keep their WordPress parent when the EmDash taxonomy is hierarchical. Terms that already exist in EmDash keep their current parent, so importing again does not rearrange the categories of an earlier import. To nest those, edit each term in the admin and choose its parent.

### Change 147

Applies to: `emdash@1.7.0` (patch)

Source: [#5153](https://github.com/emdash-cms/emdash/pull/5153)

The visual editor now reads and saves rich text with the admin editor's schema and converter, so a Portable Text field saves the same way from either editor. When you edit on the page, spans and link definitions keep their `_key`s (as blocks already did). Tables, galleries, embeds, videos and plugin blocks still show as placeholders to edit in the admin, and they save the way the admin editor saves them. If a field contains a table the admin editor can't open, the visual editor says so instead of loading the field.

Both editors now keep the `_key`, dimensions, display size, alignment, link and blur placeholder (`blurhash` and `dominantColor`) of an image block stored with only a `url` and no `asset`, such as imported content. Before, the admin editor dropped them on save.

### Change 148

Applies to: `emdash@1.7.0` (patch)

Source: [#5114](https://github.com/emdash-cms/emdash/pull/5114)

Fixes the Image, Gallery, Cover and Columns Portable Text blocks and the `Image` component so they render stored color and size values only when each is a single valid CSS value.

`dominantColor` and `overlayColor` must be a color, a keyword or a `var()` reference. `minHeight` and a column's `width` must be a length, a percentage, a keyword such as `auto`, a `calc()`, `min()`, `max()` or `clamp()` of numbers and units, or a `var()` reference. A `var()` fallback must itself be one of these values. `overlayOpacity` can be a number, a numeric string or a percentage, and a gallery's `columns` must be a positive integer. Any other value is ignored and the block uses its default: a 300px minimum height, a black overlay at the block's opacity, an automatic column width, or three gallery columns. When an image block's own `dominantColor` is ignored, the color stored with the media is used.

### Change 149

Applies to: `emdash@1.7.0` (patch)

Source: [#5090](https://github.com/emdash-cms/emdash/pull/5090)

Fixes comment reactions and per-client rate limits treating each address in an IPv6 /64 network as a separate visitor. IPv6 clients are now counted by their /64 network for comment reactions and for the comment, sign-in, signup, and OAuth rate limits; IPv4 clients are still counted by address. Reactions already stored by IPv6 visitors keep counting, but each of those visitors can react to the same comment once more. For IPv6 commenters, the comment `ipHash` passed to comment hooks and returned by the admin comments API now identifies the /64 network, and differs from hashes stored before the upgrade, so plugins that match comments on `ipHash` should expect older and newer hashes of the same visitor not to match.

### Change 150

Applies to: `emdash@1.7.0` (patch)

Source: [#5094](https://github.com/emdash-cms/emdash/pull/5094)

Fixes several behaviours of the legacy `marketplace` option. Sites that do not set `marketplace` are unaffected.

- Plugin and theme search and detail lookups, update checks, installs, and updates follow redirects only while they stay on the marketplace origin. A redirect to another host is refused: installs and updates fail with `MARKETPLACE_REDIRECT_UNTRUSTED`, search and detail lookups fail with their usual error, and update checks skip the affected plugin. The install statistics request follows no redirects.
- The plugin icon and theme thumbnail proxies relay only PNG, JPEG, and WebP images, served as downloads. Other responses, including the marketplace's generated SVG fallback avatars, return `502 PROXY_ERROR`; an upstream 404 returns `404 NOT_FOUND`. Rejected upstream response bodies are no longer passed through.
- Installing a marketplace plugin fails with `PLUGIN_ID_CONFLICT` when the ID is already used by a `sandboxed: []` plugin or by a plugin installed from another source.
- Plugin bundles whose file names repeat, including `package/backend.js` next to `backend.js`, are refused with `INVALID_BUNDLE`.

### Change 151

Applies to: `emdash@1.7.0` (patch)

Source: [#5099](https://github.com/emdash-cms/emdash/pull/5099)

Fixes `PUT /_emdash/api/media/{id}/replace` storing a file for a media item that was deleted while the replacement was still uploading. The route now checks the item again once the upload has arrived and responds with `404` if it is gone. If the item is deleted while the new file is being written, the route removes that file.

### Change 152

Applies to: `emdash@1.7.0` (patch)

Source: [#5099](https://github.com/emdash-cms/emdash/pull/5099)

Fixes S3 signed media uploads so a confirmed file can no longer change afterwards. The upload URL from `POST /_emdash/api/media/upload-url` stays valid for an hour, and confirming the upload kept the file at the key that URL writes, so a later upload to the same URL replaced the confirmed file. Confirming a signed upload, through `POST /_emdash/api/media/{id}/confirm` or the MCP `media_create` tool, now copies the file to a new storage key and makes the item ready under that key.

The confirmed item's `storageKey` and `url` therefore differ from the `storageKey` in the upload URL response, as they already did for uploads sent through EmDash. Clients should use the values from the confirm response. Storage adapters can implement the new optional `copy()` method to copy files inside the storage service, as the S3 adapter does; adapters without it download and re-upload the file.

### Change 153

Applies to: `emdash@1.7.0` (patch)

Source: [`0f67ed9`](https://github.com/emdash-cms/emdash/commit/0f67ed9e852a0a238cf6476987e0be47e6c893dd)

On sites that use an external auth provider such as Cloudflare Access, the OAuth consent page (`/_emdash/oauth/authorize`) now checks the provider on every request, as the admin and API routes do, including on sites with a non-root Astro `base`. With `syncRoles: true`, role changes from the provider apply before the page grants scopes. A request without a valid provider identity now gets a `401` instead of being identified by the EmDash session alone.

### Change 154

Applies to: `emdash@1.7.0` (patch)

Source: [#5100](https://github.com/emdash-cms/emdash/pull/5100)

Fixes GitHub, Google, and Microsoft sign-in so the callback only signs in the browser that started the sign-in. Opening a callback link that was started in another browser now returns to the login page with `invalid_state` and leaves the current session unchanged.

Starting a sign-in now sets a short-lived `HttpOnly` cookie named `emdash_oauth_state_` followed by part of the sign-in's state, which the callback checks. Sign-ins started in several tabs of one browser can each finish. A sign-in that is in progress during the upgrade has to be started again. If you set a site URL, start sign-in from that host name: a sign-in started on another host name, such as `www.` instead of the bare domain, fails with `invalid_state`.

### Change 155

Applies to: `emdash@1.7.0` (patch)

Source: [#4701](https://github.com/emdash-cms/emdash/pull/4701)

Fixes media served through EmDash's media route (R2 or local storage without a public bucket URL) being served as full-size originals in production when `siteUrl` isn't set in `astro.config.mjs` and neither `EMDASH_SITE_URL` nor `SITE_URL` is set at build time, as in the Cloudflare templates. On pages rendered on demand, the `Image` and `Gallery` components from `emdash/ui` now get resized WebP renditions and a responsive `srcset` without extra configuration, through the Cloudflare Images binding with the Cloudflare adapter's default image service, or through sharp on Node. Prerendered pages still need `siteUrl`, `EMDASH_SITE_URL` or `SITE_URL` when `astro build` runs. These images are served as the original file instead of failing when the Cloudflare Images binding returns an error, for example after the plan's monthly transformations run out, or on Node without `sharp` installed.

### Change 156

Applies to: `emdash@1.7.0` (patch)

Source: [`ef0e581`](https://github.com/emdash-cms/emdash/commit/ef0e5816fcf60e50bf20b43c07c841479262de89)

Updates the OAuth consent page at `/_emdash/oauth/authorize` and the device authorization page in the admin. The Approve and Authorize buttons now respond only after the page has been visible and in focus for one second; a bar fills the button while it waits, and Deny works at once. On the consent page, the delay comes from a script served by the site at `/_emdash/oauth/authorize-guard`, and the page's `Content-Security-Policy` allows only same-origin scripts. If that script cannot run, Approve stays disabled and the page says the script is needed. A consent form opened before a different user signs in on the same browser is rejected; reload the page to get a fresh one. The consent page can no longer be displayed inside a frame, and its form is accepted only when the browser submits it from the consent page on the same site. A script that posts the consent form directly must send the site's `Origin` header. A site behind a proxy that terminates HTTPS must set `siteUrl` (or `EMDASH_SITE_URL`) to its public address, or the form is rejected as cross-origin.

### Change 157

Applies to: `emdash@1.7.0` (patch)

Source: [#5101](https://github.com/emdash-cms/emdash/pull/5101)

Fixes `ctx.content.restore()` in plugins so restoring an entry that is not in the trash fails with `NOT_FOUND`, the same error a missing entry gets, instead of `CONFLICT`. Restoring trashed entries is unchanged.

### Change 158

Applies to: `emdash@1.7.0` (patch)

Source: [#5102](https://github.com/emdash-cms/emdash/pull/5102)

Fixes updating a disabled marketplace or registry plugin so it stays disabled. The update installs the new version, and the plugin's hooks and routes stay off until an admin enables it again.

### Change 159

Applies to: `emdash@1.7.0` (patch)

Source: [#4648](https://github.com/emdash-cms/emdash/pull/4648)

Fixes WordPress imports from sites translated with Polylang. Posts in a WordPress export of **All content** are linked to their translations, and translated categories, tags, and other terms arrive in their own language, under their own names, linked to their translations. Previously each post arrived unlinked, and every term was created in the default locale and copied into the others under its slug, so posts outside the default locale showed slugs such as `past` instead of category names, and each locale listed the terms of every other. An export of **Posts** leaves out the translations of categories and tags, so its posts still arrive unlinked. Polylang's internal taxonomies are no longer reported as missing.

Imported terms join their translations that already exist on the site. When a term's existing translations sit in different translation groups, the import stops with a conflict that names them, because existing terms can't be linked. This happens when you import a Polylang site again after importing it with an earlier version: delete the entries, terms, and menus the earlier import created, empty those entries from the trash, then import again.

### Change 160

Applies to: `emdash@1.7.0` (patch)

Source: [#5092](https://github.com/emdash-cms/emdash/pull/5092)

Fixes several gaps in preview links and the published-only snapshot:

- `POST /_emdash/api/content/{collection}/{id}/preview-url` now requires an API or OAuth token to hold `content:read` as well as `content:write`. A token without `content:read` gets `403 INSUFFICIENT_SCOPE`. Signed-in admin sessions are unaffected.
- The same endpoint now accepts an `expiresIn` of at most seven days and responds with `400 VALIDATION_ERROR` for a longer, zero, negative, or unrecognized value instead of signing it. The admin uses the one-hour default and is unaffected; API clients that request longer links must ask for `"7d"` or less.
- Links from that endpoint are now always signed for the entry's database ID, so a link requested by slug no longer opens a different entry that later takes the same slug.
- The published-only snapshot (`GET /_emdash/api/snapshot` with a preview signature, or without `?drafts=true`) no longer includes SEO metadata or the social image of an unpublished entry whose translation is published, and exports `draft_revision_id` and `scheduled_at` as `NULL` on content rows. Snapshots with `?drafts=true` and backups are unchanged.

Preview links issued before upgrading stay valid until they expire. To end them sooner, rotate the preview secret, then restart or redeploy every serving instance so none keeps using the old secret. When `EMDASH_PREVIEW_SECRET` is set, change it; deleting the `emdash:preview_secret` option has an effect only when no environment override is set. See [Preview secret](https://docs.emdashcms.com/deployment/secrets/#preview-secret) for the rotation steps.

### Change 161

Applies to: `emdash@1.7.0` (patch)

Source: [#5069](https://github.com/emdash-cms/emdash/pull/5069)

Fixes image fields losing alt text and other media metadata when saving legacy values that contain a URL in `src` without an ID or provider, including images inside repeaters.

### Change 162

Applies to: `emdash@1.7.0` (patch)

Source: [#5158](https://github.com/emdash-cms/emdash/pull/5158)

Fixes links into the public site on sites that set Astro's `base` (for example `/blog`). These links now include the base instead of 404ing:

- Preview links from the admin and the preview URL API, when they come from the collection's URL pattern or the default `/{collection}/{id}` path. A `pathPattern` in the request or `EMDASH_PREVIEW_PATH_PATTERN` is still used exactly as given.
- Menu items that point to content, taxonomy terms, and collection archives. Custom menu URLs are unchanged.
- The admin's View Site, Live View, View published, and calendar View live links.
- Links you insert with the editor's link picker from now on. Links already saved in your content keep their old paths.
- URLs returned by the plugin content API's `getPublicUrl()`, for trusted and sandboxed plugins.

If you worked around this, remove the workaround after upgrading, or the base will appear twice:

- A base written into a collection's URL pattern.
- A template that puts the base in front of `item.url` from `getMenu()`.
- A plugin that adds the base to what `getPublicUrl()` returns.

### Change 163

Applies to: `emdash@1.7.0` (patch)

Source: [#5122](https://github.com/emdash-cms/emdash/pull/5122)

Fixes redirects from public raw plugin routes on sites behind a TLS-terminating proxy. The host now checks a plugin's `Location` against the site's public origin from `siteUrl` or `EMDASH_SITE_URL`, not the internal request URL, and treats a value with a scheme, such as `http:other.example/path`, as an absolute URL. As a result, an absolute redirect to the site's public `https://` address is accepted, and one to another host or to the same host over `http://` is refused. When `siteUrl` or `EMDASH_SITE_URL` is set, absolute redirects must use that origin, so use a relative path such as `/thanks` to stay on whichever host served the request. Relative redirects are unaffected.

### Change 164

Applies to: `emdash@1.7.0` (patch)

Source: [#5120](https://github.com/emdash-cms/emdash/pull/5120)

Fixes `PUT /_emdash/api/content/{collection}/{id}` with `status: "draft"` so it unpublishes a published or scheduled entry the same way `POST .../unpublish` and the `content_update` MCP tool do. The request now needs `content:publish_own` or `content:publish_any`, a `content:beforeUnpublish` hook can reject it, `content:afterUnpublish` hooks run, and the live revision and any pending schedule are cleared. Other fields in the same request are saved first. If the unpublish then fails, the error says the fields were saved, and its `details._rev` is the `_rev` of that save. A draft that still has a live revision or pending schedule from an earlier version is unpublished the same way. On any other draft, `status` is ignored.

### Change 165

Applies to: `emdash@1.7.0` (patch)

Source: [`46f8a08`](https://github.com/emdash-cms/emdash/commit/46f8a08f611499936ab5b253d85a993bb8c8b1ec)

Updates how `/_image` handles requests on Node.js:

- Images that are not EmDash media go to the image endpoint your adapter configured, so `@astrojs/node` reads bundled images from the build output.
- Images from other sites are fetched by EmDash itself, without the visitor's request headers, and only from hosts allowed by `image.domains` or `image.remotePatterns`. Every redirect must lead to an allowed host too, and never to an EmDash media route. A fetch that takes longer than 10 seconds answers `504`.
- With an adapter that does not read images from disk, a bundled image is fetched from your configured `siteUrl` (or `EMDASH_SITE_URL`). Without one, `/_image` answers `404` for it, so set `siteUrl` if you use such an adapter.
- An SVG opened directly at its `/_image` URL downloads instead of displaying; SVGs in `<img>` tags still render. A cached SVG is only confirmed as current by its `ETag`, not by date.
- The endpoint processes a limited number of images at once, with separate limits for images fetched from other sites and images read locally. Other requests wait, and when too many are waiting it answers `503` with `Retry-After`.
- A width or height above 4000 pixels returns the original image for media read from storage, and is scaled down to fit 4000 pixels for other images. For images that are not EmDash media, a width or height that is not a positive number answers `400`.
- AVIF renditions are served as `image/avif`.
- With `images: false` or a custom image endpoint, a configured site URL no longer adds the media route to `image.remotePatterns`, so EmDash media renders as a plain `<img>` there.

### Change 166

Applies to: `emdash@1.7.0` (patch)

Source: [#5060](https://github.com/emdash-cms/emdash/pull/5060)

Fixes extending a saved link over adjacent text producing separate links on the rendered page. Saving now joins adjacent link spans with equivalent options while preserving stored link keys where possible. Existing split links are repaired the next time the content is edited and saved; links separated by unlinked text or with different options remain distinct.

### Change 167

Applies to: `emdash@1.7.0` (patch)

Source: [`c5877be`](https://github.com/emdash-cms/emdash/commit/c5877be40fb3351bff47e5ce5be41c439ab4f559)

Changes which redirects plugin routes declared with `response: "raw"` can return. A redirect can no longer make the browser repeat a request other than `GET` or `HEAD`: EmDash now answers `500` when a raw route returns `307` or `308` with a `Location` header for such a request, or `301` or `302` for a request other than `POST`.

If a raw route redirects after a form submission or other write, return `303 See Other` instead. The browser follows it with `GET`. Redirects in response to `GET` and `HEAD` requests are unchanged.

The Portable Text block editor no longer follows redirects when it loads select options from a plugin's `optionsRoute`. The route must answer with the options directly. The editor also requests options only when `optionsRoute` is a valid plugin route name, such as `forms/list`, that stays inside the plugin's own routes, and when the plugin ID contains only lowercase letters, digits, `_` and `-`. Otherwise it sends no request and shows the field's static `options`.

### Change 168

Applies to: `emdash@1.7.0` (patch)

Source: [#5123](https://github.com/emdash-cms/emdash/pull/5123)

Fixes redirect loop detection never finishing when a pattern redirect's destination is matched again by a pattern redirect, such as `/[...path]` → `/moved/[...path]` or `/[...path]` → `/[...path]/[...path]`. Listing redirects, saving a redirect, or analyzing a site package with such a rule ran until the server ran out of memory. Such a chain now counts as a loop: the Redirects page flags the rule, a site import writes it disabled, and a new redirect that leads into the chain is refused. A chain through more than 20 pattern redirects, or one that grows a path past 8,192 characters, is treated the same way.

Saving a redirect whose source has percent-encoded brackets, such as `/posts/%5Bslug%5D`, is no longer refused as a loop when its destination leads through other redirects to a path that the source would match as a pattern.

### Change 169

Applies to: `emdash@1.7.0` (patch)

Source: [#5117](https://github.com/emdash-cms/emdash/pull/5117)

Fixes two problems with how registry plugin requests handle unusual responses:

- Registry plugin verification, install, update, update checks, and the registry image proxy no longer follow HTTP redirects from the aggregator. A redirect is now reported as an aggregator error. If your `registry` option points at a URL that redirects, change it to the final URL.
- On Node.js, a registry plugin's icon, banner, screenshot, or bundle host that answers with an HTTP status outside 200–599 no longer stops the server process. The download now fails like any other unavailable artifact.

### Change 170

Applies to: `emdash@1.7.0` (patch)

Source: [`52d7880`](https://github.com/emdash-cms/emdash/commit/52d78807957158096d8853828096a551f51e1110)

Fixes images on sites that use Astro route caching with a route rule covering `/_image` or the media file route. A `304 Not Modified` answer to one browser's revalidation could be stored by the route cache and served to every visitor until the rule's `maxAge` expired, which broke the image for them. The route cache no longer stores `304` responses on any route, or any response other than `200` from the image endpoint route (`/_image` or your `image.endpoint.route`), such as a `404` for a missing file or an error. This applies whichever image endpoint serves the route, including a custom one.

### Change 171

Applies to: `emdash@1.7.0` (patch)

Source: [#5164](https://github.com/emdash-cms/emdash/pull/5164)

Makes `emdash media repair-usage` stop safely before exhausting D1's per-request query allowance on Workers Paid, leaving queries available to release write leases and save status. Repair returns `CONTENT_USAGE_QUERY_LIMIT` and preserves its indexed-source count instead of returning a generic failure. This does not enable large collections to finish: resumable batches are not yet supported, and repeated runs restart at the first entry. Use `--json` and check the returned status rather than treating exit code `0` as complete coverage. The lower query allowance on Workers Free is not covered by this safeguard.

### Change 172

Applies to: `emdash@1.7.0` (patch)

Source: [#5107](https://github.com/emdash-cms/emdash/pull/5107)

Fixes slug lookups that name no locale picking an arbitrary or lowest-code entry when entries in several locales share the slug.

- `getEmDashEntry` without a locale returns the default locale's published entry. An entry whose ID matches comes before one whose slug equals that ID, and a draft no longer hides a published entry with the same slug.
- Reads by slug through the REST API, CLI, `EmDashClient` and MCP return the default locale's entry, falling back to the lowest locale code only when the default locale has none.
- Changes addressed by a slug that exists in more than one locale now fail with `AMBIGUOUS_LOCALE` (400) unless the request names a locale. This covers update, delete, permanent delete, restore, publish, unpublish, schedule, unschedule, discard-draft, duplicate, edit locks, term assignment and plugin editor actions, through REST, the CLI, `EmDashClient` and MCP. Scripts that act on shared slugs without a locale must pass one or use the entry's ID. Changes addressed by ID are unaffected.
- Restore and permanent delete by slug prefer a trashed entry over a live entry with the same slug.

To name a locale, `emdash content delete`, `publish`, `unpublish`, `schedule` and `restore` now accept `--locale`. The matching `EmDashClient` methods accept a `locale` option, the restore and permanent-delete endpoints accept `?locale=`, and the MCP tools `content_delete`, `content_restore`, `content_permanent_delete`, `content_publish`, `content_unpublish`, `content_schedule`, `content_unschedule` and `content_discard_draft` accept a `locale` argument.

### Change 173

Applies to: `emdash@1.7.0` (patch)

Source: [`a14daef`](https://github.com/emdash-cms/emdash/commit/a14daef8b034633132ba2d3c7c848ca3a9e9f6ac)

Updates the setup and sign-in APIs on sites that sign in through an external auth provider such as Cloudflare Access. Outside `astro dev`, `POST /_emdash/api/setup/admin`, `/_emdash/api/setup/admin/verify`, and the OAuth and auth-provider sign-in routes under `/_emdash/api/auth/` now answer 400 `NOT_SUPPORTED` on those sites, because users are created by signing in through the external provider. The setup wizard never showed the passkey step in this mode, so only scripts that called these routes directly are affected. If the provider is configured with `autoProvision: false`, turn it on for the first sign-in so that the first admin can be created.

### Change 174

Applies to: `emdash@1.7.0` (patch)

Source: [#5089](https://github.com/emdash-cms/emdash/pull/5089)

Fixes read-only API responses showing users without `content:read_drafts`, such as subscribers, details of unpublished content:

- `GET /_emdash/api/menus/:name`, `GET /_emdash/api/menus`, and the `menu_get` and `menu_list` MCP tools now leave out menu items that link to draft, scheduled or trashed entries, along with the items nested under them, and count only the remaining items in `itemCount`. Subscribers now get the same items the site renders for visitors.
- `GET /_emdash/api/content/:collection/:id/terms/:taxonomy` now returns an empty `unresolved` list to these users, because those assignments can come from an unpublished translation. `terms` is unchanged.
- The content list and single-entry reads, over REST and through the `content_list` and `content_get` MCP tools, no longer return `draftRevisionId`, `version` or `_rev` to these users. Saving or discarding a draft changes these values while the published entry stays the same. These users cannot edit content, so they have no use for `_rev`.

Contributors and above still get the full responses.

### Change 175

Applies to: `emdash@1.7.0` (patch)

Source: [#5001](https://github.com/emdash-cms/emdash/pull/5001)

Fixes the visual editor placing the caret at the start of an image-first body instead of where you first click in the text.

### Change 176

Applies to: `emdash@1.7.0` (patch)

Source: [#5161](https://github.com/emdash-cms/emdash/pull/5161)

Fixes LiveSearch result links ignoring the collection's `urlPattern`, which sent root-level pages to URLs such as `/pages/my-page` instead of `/my-page`. Search and autocomplete results now include a resolved `url` with date tokens and locale prefixes. Explicit `routeMap` entries still override the default links. `WebMcpSearch` also uses the resolved URLs, and default search result URLs honor Astro's `trailingSlash` setting.

### Change 177

Applies to: `emdash@1.7.0` (patch)

Source: [#4889](https://github.com/emdash-cms/emdash/pull/4889)

Fixes stale route caches on Node after scheduled publishing or plugin content actions from hooks and cron tasks. Background purges become available once a non-prerendered request with route caching enabled accesses the EmDash runtime in that process. With `memoryCache()`, publishing invalidates the collection and entry tags so cached listings and articles refresh on the next request rather than waiting for expiry; other server processes retain their own caches until they expire.

With a compatible media cache provider, Node hook/cron media deletes and hourly cleanup also purge removed images once a route-cache-enabled request has accessed the EmDash runtime in that process. This does not enable automatic media caching with `memoryCache()`.

### Change 178

Applies to: `emdash@1.7.0` (patch)

Source: [#4850](https://github.com/emdash-cms/emdash/pull/4850)

Fixes creating a translation when the collection has a non-translatable reference field. The create failed, and on PostgreSQL the API reported the collection as missing.

### Change 179

Applies to: `emdash@1.7.0` (patch)

Source: [#5103](https://github.com/emdash-cms/emdash/pull/5103)

Fixes creating a translation and restoring a revision so the permission check uses the same entry the action changes. Both now look up the entry by ID only:

- Creating a translation with `translationOf` (REST and the MCP `content_create` tool) checks edit permission on the entry with that ID. Previously, when that ID was also another entry's slug, the permission was checked against the other entry.
- Restoring a revision (`POST /_emdash/api/revisions/{id}/restore` and the MCP `revision_restore` tool) checks ownership of the revision's own entry, with the same correction.

### Change 180

Applies to: `emdash@1.7.0` (patch)

Source: [#4888](https://github.com/emdash-cms/emdash/pull/4888)

Fixes `emdash seed --validate` accepting unsupported repeater sub-field types. Invalid or missing types and non-object sub-field entries now produce an error identifying the sub-field instead of reporting the seed as valid. These errors also prevent the seed from being applied.

### Change 181

Applies to: `emdash@1.7.0` (patch)

Source: [#4828](https://github.com/emdash-cms/emdash/pull/4828)

Fixes `emdash-env.d.ts` declaring the same type name twice when a name generated for a blocks field or one of its block types matched a collection's interface name, another generated block name, or a type imported from `emdash`. For example, a `content` blocks field on `pages` next to a `page_content_blocks` collection declared `PageContentBlock` twice, and one of the two silently took the other's type. The clashing declaration now gets a number suffix, such as `PageContentBlock2`, and `.emdash/types.ts` uses the same names. Collection interface names, and generated block names that don't clash, stay the same.

### Change 182

Applies to: `emdash@1.7.0` (patch)

Source: [#5097](https://github.com/emdash-cms/emdash/pull/5097)

Fixes the WordPress import wizard accepting a "Connect with WordPress" approval that it did not start. The wizard now sends a one-time value through WordPress, and `GET /_emdash/api/import/wordpress-plugin/callback` sends the admin back to the wizard without connecting unless that value returns within ten minutes. The callback also requires the `import:execute` permission, like the other import routes. When WordPress does not approve the connection, or the approval expires, the wizard now shows a message and its starting screen so the admin can reconnect.

### Change 183

Applies to: `emdash@1.7.0` (patch)

Source: [#5097](https://github.com/emdash-cms/emdash/pull/5097)

Fixes the exported `wxrSource` import source treating password-protected WordPress posts as published. Such posts now have the status `private`, so they import as drafts, as they do in the admin and CLI WordPress importers, and they are left out when `includeDrafts` is false.

### Change 184

Applies to: `emdash@1.7.0` (patch)

Source: [#4927](https://github.com/emdash-cms/emdash/pull/4927)

Fixes MCP schema tools to accept URL and repeater fields, widget configuration and field sort order on creation, and collection admin settings, visibility and sidebar order on update. Adds `schema_reorder_fields` to reorder a collection's fields in one call.

`schema_create_field` now creates reference fields the same way as the REST API: set `validation.targetCollection` to create a relation, or `validation.relation` to bind an existing one. The older `options.collection` target remains accepted and now also creates a relation. A reference field with neither a target collection nor an existing relation is now rejected with `VALIDATION_ERROR` instead of being created without a relation.

### Change 185

Applies to: `emdash@1.6.0` (minor)

Source: [#4626](https://github.com/emdash-cms/emdash/pull/4626)

Adds draft access for trusted content editor panels. A native plugin's panel receives `editorDraft` beside `entry`. `editorDraft.get()` reads the values open in the editor, including unsaved changes: the field values, the slug, and the SEO title and meta description, with their definitions and a revision. `editorDraft.patch(operations, { expectedRevision })` sets or clears them in the form without saving the entry. The editor refuses the patch when any of those values changed after the revision was read. A translation or excerpt panel can therefore read the current draft and put its results back for the user to review, without overwriting edits made while it worked. The SEO panel saves patched SEO values the way it saves typed ones, so they take effect at once. `editorDraft` is `undefined` on older versions. The React admin extensions guide covers the rules and has an example.

Draft patches from sandboxed editor panels and actions (`admin.editor-draft:patch`) change too:

- A patched rich text field shows the patched document. Before, it kept showing the old document, and the next keystroke there wrote the old document back over the patch.
- In collections with revisions, the first save that includes a patch keeps the draft revision it replaces, autosaves included, so the values from before the patch can be restored. With collaborative editing on, the room's saves don't keep it.
- A sandboxed patch with rich text that the editor can't load is refused with the "Plugin changes were not applied" message, and the form is left unchanged.
- The "Plugin changes were not applied" message shows as a toast. Before, it was a banner that stayed above the fields after the user moved on.

Field descriptors in the admin manifest include the field's schema `type`, which tells apart types that share an editor `kind`, such as `slug` and `string`.

### Change 186

Applies to: `emdash@1.6.0` (minor)

Source: [#4911](https://github.com/emdash-cms/emdash/pull/4911)

Caches EmDash image files for one year on sites with a compatible route-cache provider, such as `cacheCloudflare()`. Original files from `/_emdash/api/media/file/` and eligible resized variants from `/_image` share the tag `emdash:media:<storageKey>`. Replacing an image, or deleting one whose stored file is removed, purges that tag. Deletes from the admin media library and media picker, the MCP `media_delete` tool and `ctx.media.delete()` in plugin routes are covered, subject to the [purge limitations](https://docs.emdashcms.com/deployment/route-caching/#media-files).

Astro's `memoryCache()` does not receive automatic media cache entries at any response size; page caching is unaffected. Other providers must preserve distinct source URLs and transform options in their cache keys and support conditional requests. Audio, video, partial responses and original-file URLs with query strings are not stored. Variants are eligible only when their `href` is a plain EmDash media path or that path prefixed with the request's origin, without a nested query or fragment.

Automatic variant caching and query normalization apply only to Astro's stock sharp service on Node and `@astrojs/cloudflare/image-service-workerd` on Cloudflare. With these services, `/_image` URLs for EmDash media redirect with a `301` when their outer query contains unknown or repeated parameters, uses a different parameter order or encodes values differently. This also applies without a cache provider. Stock-service URLs built by `<Image>` and `getImage()` are unaffected. Custom image services retain their existing handling and parameters without these redirects or automatic variant caching.

### Change 187

Applies to: `emdash@1.6.0` (minor)

Source: [#4787](https://github.com/emdash-cms/emdash/pull/4787)

Fixes scheduled entries going live up to a minute after their scheduled time.

On Cloudflare, each Cron Trigger run waits up to 70 seconds for upcoming entries and publishes each one at its scheduled time, so an entry scheduled about a minute or more ahead no longer depends on when the next trigger starts. Waiting uses no CPU time, but while entries are scheduled within that window a scheduled invocation stays open for up to about a minute, so consecutive invocations can overlap in Workers logs and metrics. Sites that use `createScheduledHandler()` from `@emdash-cms/cloudflare/worker` get this automatically.

On Node.js, the scheduler runs the publishing sweep at the start of every minute, so an entry scheduled for a whole minute, as the admin sets it, goes live at that minute. A schedule with seconds, which only the API and MCP can set, can still go live up to a minute late.

A scheduled publish that another scheduler run or an editor has already completed no longer runs `content:beforePublish` hooks, so a hook cannot record a rejection for an entry that is already live.

A custom Worker entry point that calls `runScheduledTasks()` from `emdash/middleware` publishes only entries that are already due. To wait for upcoming entries, pass the new `publishUpcomingWithinMs` option:

```ts title="src/worker.ts"
await runScheduledTasks({ publishUpcomingWithinMs: 70 * 1000 });
```

### Change 188

Applies to: `emdash@1.6.0` (patch)

Source: [#4970](https://github.com/emdash-cms/emdash/pull/4970)

Fixes object-cache page-render failures on Cloudflare Workers after a request is cancelled. Deferred work now uses Workers' lifetime extender even with injected or vendored Astro adapters, such as Alchemy, and shared cache operations that reject after their owning request ends use their existing non-fatal fallbacks instead of failing the render. Node deployments keep the existing fire-and-forget behavior.

### Change 189

Applies to: `emdash@1.6.0` (patch)

Source: [#4760](https://github.com/emdash-cms/emdash/pull/4760)

Reduces D1 rows read by search and autocomplete on cold Workers isolates by skipping full row-count verification of existing search indexes. Missing indexes and indexes left empty by an interrupted rebuild are still repaired automatically. Partially populated indexes are no longer detected automatically; to repair one, send a `POST /_emdash/api/search/rebuild` request as an Admin (`search:manage` permission), with `X-EmDash-Request: 1` and a JSON body such as `{"collection":"articles"}`. Bearer tokens also require the `admin` scope. See [search index recovery](https://docs.emdashcms.com/reference/rest-api/#search-index-recovery) for the complete request and verification steps.

### Change 190

Applies to: `emdash@1.6.0` (patch)

Source: [#4999](https://github.com/emdash-cms/emdash/pull/4999)

Stops the first request to a fresh isolate or process from writing to the database to release stale plugin cron locks. Scheduled maintenance (the Cloudflare Cron Trigger or the Node scheduler) still releases them on every run, so cold anonymous page views on D1 no longer go to the primary for this write.

### Change 191

Applies to: `emdash@1.6.0` (patch)

Source: [#4994](https://github.com/emdash-cms/emdash/pull/4994)

Fixes cached detail-page 404s staying stale after the missing entry is published. `getEmDashEntry` now returns the collection tag in `cacheHint` when no entry is found, so publishing the entry purges the cached 404. An entry found in the requested locale keeps only its own id and reference tags. An entry served from a fallback locale, or stored under a legacy locale code such as `en-US`, also carries the collection tag. On a site whose page passes no other cache hint, this can make a 404 cacheable for up to 60 seconds even without a route rule. To keep misses uncached, see [Error responses](https://docs.emdashcms.com/deployment/route-caching/#error-responses).

#### Upgrading

Pass the `getEmDashEntry` hint to `Astro.cache.set()` before rewriting to `/404`, as the templates now do, so the cached 404 is purged when the entry is published.

### Change 192

Applies to: `emdash@1.6.0` (patch)

Source: [#4935](https://github.com/emdash-cms/emdash/pull/4935)

Fixes external authentication, such as Cloudflare Access, saving a role level that EmDash doesn't define (anything other than 10, 20, 30, 40 or 50) to the user record. Such a record made every later sign-in by that user fail. EmDash now refuses a sign-in with an undefined role level and leaves the user record unchanged.

A user record that already holds an undefined role level is not repaired automatically: that user still can't sign in after upgrading. Correct the provider's role mapping, then set the user's `role` column in the `users` table to one of the defined levels.

### Change 193

Applies to: `emdash@1.6.0` (patch)

Source: [#4864](https://github.com/emdash-cms/emdash/pull/4864)

Fixes allowed-domain self-signup failing with "Setup already complete" when creating a passkey on a site that has finished setup.

### Change 194

Applies to: `emdash@1.6.0` (patch)

Source: [#4967](https://github.com/emdash-cms/emdash/pull/4967)

Fixes published Portable Text code blocks so keyboard users can focus and scroll them horizontally, with a visible focus indicator and an accessible name based on the filename or language.

### Change 195

Applies to: `emdash@1.6.0` (patch)

Source: [#4935](https://github.com/emdash-cms/emdash/pull/4935)

Fixes the Node image endpoint returning a 500 for EmDash media that Astro's image service can't optimize. The endpoint now passes Astro's logger to the image service, so the service logs its warning and serves the original image.

### Change 196

Applies to: `emdash@1.6.0` (patch)

Source: [#4947](https://github.com/emdash-cms/emdash/pull/4947)

Fixes searches in the admin Media Library and media picker failing on Cloudflare D1 for long search terms, including multibyte text, and fixes the same limit in folder search. Media search also matches storage keys and media IDs, and accepts pasted media file URLs. Short terms may return more results because they can match keys and IDs as well as filenames.

### Change 197

Applies to: `emdash@1.6.0` (patch)

Source: [#4968](https://github.com/emdash-cms/emdash/pull/4968)

Fixes media usage tracking missing files linked by their `/_emdash/api/media/file/` URL. **Used in** now includes Portable Text paragraph link marks, HTML block `href` and `src` attributes, and whole string or URL field values, including fields inside blocks and repeaters.

Counts both root-relative URLs and full same-site URLs copied from the Media Library. Full URLs must match the site origin resolved from configuration or environment, the Site URL setting, or the setup URL when neither is set. The Site URL setting is used only for HTTPS or loopback HTTP addresses; for other HTTP sites, configure `siteUrl` instead (or `EMDASH_SITE_URL` on Node.js). External URLs and URLs embedded in plain text are not counted. Deleting media still requires reviewing its references first; usage tracking does not prevent deletion.

Playground sessions now record their setup origin automatically, so full URLs from **Copy URL** are counted without setting Site URL manually.

#### Upgrade action

Existing entries are not re-indexed automatically. After upgrading, run `npx emdash media repair-usage --all` against the upgraded instance (use `--url` to select the site), or save the affected entries again. Alternatives are the `media_usage_repair` MCP tool or `POST /_emdash/api/admin/media-usage/repair`, both with `{ "scope": "all" }`. Until repair completes or the entries are saved again, coverage can still show as complete and a linked file can show **No tracked references found**. See the [upgrade instructions](https://docs.emdashcms.com/deployment/updating/#fixed-media-url-link-usage) for connection options and verification.

### Change 198

Applies to: `emdash@1.6.0` (patch)

Source: [#4935](https://github.com/emdash-cms/emdash/pull/4935)

Corrects the types of the `Astro.locals.emdash` handlers to match what they return and accept.

- A handler result now narrows on `success`, so `result.data` is typed after an `if (result.success)` check. `result.data?.…` and `result.error?.…` still work without narrowing.
- `handleContentGet` and `handleRevisionGet` type the standard properties of `item`, such as `status`, `data`, and `createdAt`. Other properties still read as `unknown`. Code that deletes a required property, such as `delete item.draftRevisionId`, or assigns an `unknown` value to `item.data` no longer type-checks. Use destructuring to drop a property (`const { draftRevisionId, ...rest } = item`), or cast `item` to `Record<string, unknown>` first.
- `handleMediaList`, `handleMediaGet`, `handleMediaCreate`, `handleMediaUpdate`, and `handleCommentModerate` describe their result data.
- `handleMediaUpload` requires `base64` and `contentType` and no longer lists a `url` option, which it never supported.

### Change 199

Applies to: `emdash@1.6.0` (patch)

Source: [#4194](https://github.com/emdash-cms/emdash/pull/4194)

Fixes `search()` ranking so full-title phrase matches and titles matching every query term appear before body-only matches, even in small collections or on short result pages. Within title-term matches, shorter titles rank before higher scores.

`search()` scores are now normalized to 0–1 within each collection instead of returning raw BM25 magnitudes, including searches restricted to one collection. Title-match tiers take precedence over scores. Preserve the returned result order and review any custom score thresholds when upgrading. `searchCollection()` keeps its raw scores and score-based ordering.

### Change 200

Applies to: `emdash@1.6.0` (patch)

Source: [#4238](https://github.com/emdash-cms/emdash/pull/4238)

Fixes literal heading and list markers, such as `# Title` and `1. item`, turning into Markdown blocks when rich text is read and written back through the CLI, MCP content tools, `EmDashClient` or `portableTextToMarkdown` from `emdash/client`. Markdown output now escapes these markers at the start of paragraph lines, including lines after a hard break, and escapes setext underlines such as `---` and `===` and table delimiter rows such as `| --- | --- |`.

### Change 201

Applies to: `emdash@1.6.0` (patch)

Source: [#5010](https://github.com/emdash-cms/emdash/pull/5010)

Improves search and autocomplete latency across multiple collections on D1 when query coalescing is enabled. Reduces first-search index health checks to a small number of database round trips while preserving automatic repair of missing or empty indexes.

### Change 202

Applies to: `emdash@1.6.0` (patch)

Source: [#4840](https://github.com/emdash-cms/emdash/pull/4840)

Fixes duplicate layout queries when anonymous public pages call `Astro.rewrite()`, such as rewriting an unknown slug to `/404`. The rewritten page reuses the original request's cached reads and prefetched layout data. Previews, edit mode, and requests carrying session cookies or authorization headers continue to use fresh request contexts.

### Change 203

Applies to: `emdash@1.6.0` (patch)

Source: [#4910](https://github.com/emdash-cms/emdash/pull/4910)

Fixes `<Comments>` dates to use the site's Timezone setting instead of the server's timezone, including dates on threaded replies. Missing or invalid timezone settings use UTC, including on Node.js servers configured with a different local timezone. Set the site's Timezone to keep dates in your preferred timezone.

### Change 204

Applies to: `emdash@1.6.0` (patch)

Source: [#4871](https://github.com/emdash-cms/emdash/pull/4871)

Fixes visual editing creating an unwanted draft when clicking into an unchanged Portable Text field that ends in a list, image, heading, blockquote, HTML block, or plugin block, then leaving the field or page.

### Change 205

Applies to: `emdash@1.6.0` (patch)

Source: [#4960](https://github.com/emdash-cms/emdash/pull/4960)

Fixes concurrent content saves failing with hung-request errors on Cloudflare Workers when updating media usage. Later saves can also recover if an earlier request was cancelled while holding a media-usage lock, rather than leaving writes to the collection stuck until the isolate restarts. A save may wait up to a minute before reclaiming an abandoned lock.

### Change 206

Applies to: `emdash@1.6.0` (patch)

Source: [#4857](https://github.com/emdash-cms/emdash/pull/4857)

Fixes layout prefetching on anonymous multilingual Astro pages to load menus and taxonomy terms in the page's locale, avoiding duplicate reads when layouts request that locale explicitly. Sites with a single configured locale, or no i18n configuration, keep their existing prefetch behavior.

On non-default-locale pages, implicit `getMenu()` and `getTaxonomyTerms()` calls still return default-locale data, but now load it separately from the page-locale prefetch. This increases reads for implicit-locale layouts and EmDash's built-in menu widgets on translated pages, including pages whose other navigation already passes an explicit locale. Menu widgets retain their default-locale output; this patch does not change which content they render. Layouts intended to render translated navigation should pass `{ locale: Astro.currentLocale }` to these helpers to reuse the prefetched data.

### Change 207

Applies to: `emdash@1.6.0` (patch)

Source: [#4890](https://github.com/emdash-cms/emdash/pull/4890)

Fixes built-in search endpoints on PostgreSQL, including Hyperdrive, so they report `503 SEARCH_UNAVAILABLE` instead of returning generic errors or misleading empty results. PostgreSQL search is still unavailable; use a SQLite-family database with FTS5 for built-in full-text search. The editor's link picker explains that content search is unavailable and suggests pasting a URL, without retrying the unsupported search or blaming the network connection.

### Change 208

Applies to: `emdash@1.6.0` (patch)

Source: [#4837](https://github.com/emdash-cms/emdash/pull/4837)

Fixes two Astro warnings on static sites: the `Astro.request.headers` warning on prerendered pages and the `cache.set()` warning on 404s when no route cache provider is configured.

### Change 209

Applies to: `emdash@1.6.0` (patch)

Source: [#4812](https://github.com/emdash-cms/emdash/pull/4812)

Prevents SQLite from creating a blank database when the main file is missing but its `-wal` or `-shm` file remains, protecting committed content still in the write-ahead log. EmDash refuses the open and logs an error without changing these files. Stop the server and restore the original main file before restarting. This cannot recover data already overwritten by an earlier startup.

To intentionally discard all local SQLite data and start fresh, stop all processes using the database and delete `data.db`, `data.db-wal`, and `data.db-shm` (substitute your configured database path). Reset scripts that delete only `data.db` must also remove its sidecars.

### Change 210

Applies to: `emdash@1.6.0` (patch)

Source: [#4992](https://github.com/emdash-cms/emdash/pull/4992)

Allows content-miss 404s on public page routes with active cache options to be served from the cache for up to 60 seconds, instead of rendering on every request. With a route-cache provider configured, a tags-only hint from the 404 page or its layout can activate this behavior even without a route rule. Shorter lifetimes and explicit cache opt-outs are preserved, and stale-while-revalidate is disabled for these responses.

Keep the collection or taxonomy tag on the route rule so publishing the missing entry or saving the missing term purges its cached 404. Previously these responses were never cached. Sites whose rules lack the matching tag can now serve a stale 404 until its short lifetime expires; a failed purge has the same effect. Shipped template layouts supply settings and menu hints, not the missing content's collection or taxonomy tag, so their misses can remain cached after publication until this lifetime expires. To restore uncached misses, call `Astro.cache.set(false)` in the 404 page's frontmatter (or the miss branch for a directly returned 404), and skip any later layout calls that re-enable caching.

Cached 404 hits no longer reach the origin, so the admin's 404 hit counts exclude those requests. URLs that match no Astro route, internal paths, and paths ending in a file extension are unchanged.

### Change 211

Applies to: `emdash@1.6.0` (patch)

Source: [#4926](https://github.com/emdash-cms/emdash/pull/4926)

Fixes repeated `getEmDashEntry()` calls with the same arguments issuing duplicate database reads within a request, so layouts and blocks can share a singleton entry read. As with `getEmDashCollection()`, identical calls in one request now share the same result object, so copy entry data before modifying it.

### Change 212

Applies to: `emdash@1.6.0` (patch)

Source: [#4868](https://github.com/emdash-cms/emdash/pull/4868)

Fixes media replacements in the admin not triggering `media:afterUpload`, so upload plugins can process replaced files and send audit-log and webhook notifications.

### Change 213

Applies to: `emdash@1.6.0` (patch)

Source: [#4965](https://github.com/emdash-cms/emdash/pull/4965)

Fixes `EmDashClient` errors losing plain-text response bodies from runtimes and proxies. Non-JSON error messages now include the first 500 characters of the trimmed body, falling back to the HTTP status text or status code when the body is empty or unreadable.

### Change 214

Applies to: `emdash@1.6.0` (patch)

Source: [#4964](https://github.com/emdash-cms/emdash/pull/4964)

Fixes exact redirect rules for paths with file extensions, such as `/old/report.pdf`, being saved but never applied. A file request also matches an exact rule saved with a trailing slash. Only exact rules apply to file requests; named and catch-all patterns do not redirect them. File requests are not recorded in the 404 log.

### Change 215

Applies to: `emdash@1.6.0` (patch)

Source: [#4972](https://github.com/emdash-cms/emdash/pull/4972)

Fixes PostgreSQL detection during `astro dev` with Cloudflare Hyperdrive, so plugin storage queries and index creation no longer fail with `function json_extract(text, unknown) does not exist` when Vite loads separate copies of Kysely.

### Change 216

Applies to: `emdash@1.6.0` (patch)

Source: [#4929](https://github.com/emdash-cms/emdash/pull/4929)

Fixes image sub-fields in repeaters ignoring `validation.allowedMimeTypes` in the media picker and during upload, including repeaters inside block types. Configure the image sub-field through a seed, the schema API, or code to opt into formats such as SVG without changing the global upload allowlist. Editing a repeater in Content Types preserves its configured sub-field allowlists.

### Change 217

Applies to: `emdash@1.6.0` (patch)

Source: [#4976](https://github.com/emdash-cms/emdash/pull/4976)

Fixes sitemap `lastmod` dates staying unchanged after live SEO metadata edits, including SEO title changes. Sitemap entries and the sitemap index now use the later content or SEO modification date. Saving unchanged SEO settings does not advance the date.

### Change 218

Applies to: `emdash@1.6.0` (patch)

Source: [#4866](https://github.com/emdash-cms/emdash/pull/4866)

Fixes registry and marketplace plugin routes intermittently returning `404 Plugin route not found` on warm Cloudflare isolates after an install, update, or uninstall. Requests to `/_emdash/api/plugins/*` check for plugin-state changes before checking route permissions, without requiring a redeploy. Only newer generation-tagged snapshots are applied, so replica lag can delay a change but cannot restore older plugin code or permissions.

Plugin route requests return `503 PLUGIN_SYNC_ERROR` if state cannot be read or the requested plugin fails to load. Bundle and sandbox-load failures retry after a five-second backoff, or immediately when the plugin's stored state changes.

On Durable Object SQL deployments, upgrade core and the Cloudflare adapter together so plugin state and its generation are committed atomically.

Durable Object SQL also executes existing atomic batches for content saves, menus, seeding and block-type updates as single primary transactions instead of separate statements.

### Change 219

Applies to: `emdash@1.5.0` (minor)

Source: [#4628](https://github.com/emdash-cms/emdash/pull/4628)

Adds **Settings > Sidebars**, where each admin user hides and reorders entries in the admin navigation and sections in the content editor's settings sidebar. Every role can open it from the user menu. The layout is saved to the user's account, so it follows them to every browser, and it changes nobody else's sidebars.

- Navigation entries move within their group or folder. Dashboard always stays first and visible. `admin.hiddenNavItems` still hides entries for everyone, and those entries don't appear on the page.
- The editor sidebar order applies to every collection and to new entries. Publish can move but can't be hidden.
- Reset restores a list's default and offers Undo.

The editor settings sidebar no longer shows a drag handle on each section. A **Customize sidebar** link after the last section opens the new page, and a pencil at the bottom of the navigation does too. Section orders that the drag handles saved in a browser are not carried over, so every user starts from the default order.

`GET /_emdash/api/auth/me` returns the stored layout as `adminLayout`, or `null`. `POST /_emdash/api/auth/me` accepts `{ "action": "setAdminLayout", "adminLayout": { ... } }` to replace it, or `"adminLayout": null` to remove it. A layout is limited to 200 IDs per list and 16 KB.

Browser tests that used the editor sections' "Drag to reorder …" buttons need to change, because those buttons no longer exist. Byline reorder handles are unchanged.

### Change 220

Applies to: `emdash@1.5.0` (minor)

Source: [#4695](https://github.com/emdash-cms/emdash/pull/4695)

Adds real-time co-editing to the admin editor, off by default for now. With `coEditing: true`, in collections with revisions, several people can edit an entry at the same time: each person sees the others' avatars, the field each one is in and their cursors in rich text, concurrent rich-text edits merge, and undo reverts only your own edits. A room for each entry saves everyone's edits together, with the same permissions, validation, hooks and revisions as other saves, and changes from the REST API, MCP, the CLI, the visual editor and plugins appear in open editors.

Without co-editing, opening an entry takes an edit lock, and everyone else can only **Open read-only** or **Take over**. With it on, edit locks apply only in single-editor mode, which the editor uses, for example, in collections without revisions, on hosts that can't run rooms, and in browsers that can't open WebSocket connections. Admin tabs opened before co-editing is turned on keep single-editor mode until they reload. [Edit with other people](https://docs.emdashcms.com/guides/working-with-content/#edit-with-other-people) describes what editors see.

- **Saved** appears once a save holds all of your own edits. After 5 seconds without a connection, the button shows **Offline**: typing continues and merges on reconnect, and **Preview**, publishing and the other operations are disabled until then.
- Publishing, scheduling, unpublishing, discarding changes, restoring a version and moving to Trash first save everyone's edits, then run.
- Fields other than rich text keep one of two simultaneous changes, except bylines, reference fields and taxonomy terms, which keep what each person adds and removes. **Turn into**, dragging, deleting, wrapping, joining or indenting a block loses text someone else types inside it at the same moment.
- Edits that can't merge are saved as a recovery revision.

Public pages run no new queries, with co-editing on or off. Where rooms run, opening an entry adds a join request and a WebSocket connection. A room saves 2 seconds after the latest change, and at least every 10 seconds while people keep typing, however many people edit. Measured on Node.js with an in-memory SQLite database, saving a 2,000-word entry took 2.27 ms of CPU time at the median (3.83 ms at the 95th percentile), about two thirds of it the site's own draft save. Merging a write from outside the editor took 0.80 to 1.19 ms, and a notification with nothing to merge 0.67 ms ([CPU time](https://docs.emdashcms.com/deployment/nodejs/#cpu-time)).

#### What should I do?

Nothing, unless you want co-editing. To turn it on, set the option and rebuild and deploy the site:

```js
emdash({
  coEditing: true,
});
```

On Node.js with `@astrojs/node`, in standalone or middleware mode, co-editing runs in the site's own process and the site starts as before. Check these cases first, which [Co-editing on Node.js](https://docs.emdashcms.com/deployment/nodejs/#co-editing) covers in detail:

- A reverse proxy must forward WebSocket upgrades on `/_emdash/api/content/{collection}/{id}/room`. Otherwise each browser session falls back to single-editor mode after three failed connections, and the server logs a `[co-editing]` warning.
- Several processes on one database: route each room path to one process, for example by hashing the path, or leave co-editing off.
- `node:cluster` workers, including PM2's cluster mode, keep single-editor mode.
- Another WebSocket handler on the same server must leave room paths alone. Replace a `ws` server created with `{ server }`, `express-ws` or `@fastify/websocket` with a `ws` server created with `noServer: true` that handles only your paths, or leave co-editing off.
- On Node.js 22.16 to 22.20, 23, and 24.0 to 24.8, a server whose only `upgrade` listener is EmDash's answers upgrade requests on other paths, such as `Upgrade: h2c`, with `404`. Node.js 22.21 and later, and 24.9 and later, serve them as before.
- While rooms are open, EmDash handles `SIGTERM` and `SIGINT` and stops the process up to 5 seconds later. Give process managers a kill timeout over 5 seconds, such as PM2's `kill_timeout`, which defaults to 1.6 seconds.

On Cloudflare, sites created from this release's templates already have the binding and the room exports, so they need only `coEditing: true`. For an existing site, also add the binding and the `exports` entry to `wrangler.jsonc`, as [Co-editing on Cloudflare](https://docs.emdashcms.com/deployment/cloudflare/#co-editing) shows:

```jsonc
"durable_objects": { "bindings": [{ "name": "EMDASH_ROOMS", "class_name": "EmDashRoom" }] },
"exports": { "EmDashRoom": { "type": "durable-object", "storage": "sqlite" } }
```

A Worker that uses the `migrations` array, which can't be combined with `exports`, adds `{ "tag": "emdash-rooms", "new_sqlite_classes": ["EmDashRoom"] }` to it instead. Then re-export the room classes from the Worker entry point:

```ts
import handler, {
  createScheduledHandler,
  EmDashRoom,
  EmDashRoomSite,
  PluginBridge,
} from "@emdash-cms/cloudflare/worker";

export { EmDashRoom, EmDashRoomSite, PluginBridge };

export default {
  ...handler,
  scheduled: createScheduledHandler(),
} satisfies ExportedHandler;
```

A Worker with its own `fetch` calls `handleRoomUpgrade(request, env)` first and returns its response when it isn't `null`. A site without the binding keeps single-editor mode.

#### Changes for API clients and plugins

These apply only on sites with co-editing on.

- While people co-edit an entry, it has no edit lock: writes that got `409 ENTRY_LOCKED` land and merge into the editor. Writers that send `_rev` can get `409 CONFLICT` more often, because the room saves every few seconds, and MCP publish, unpublish, schedule and discard conflict while the room holds unsaved edits.
- The lock route's `POST` deletes user locks while a room holds the entry, instead of granting one.
- A room saves as one user, the actor, but a save can hold several people's edits. A hook that checks the actor's role before accepting content should check everyone in `editedBy`. In a room, `content:beforeSave` hooks get only the fields a save changed, as they do for visual-editor saves.
- While a room is open, editor-draft requests skip the `baseRevision` check, and the editor refuses a plugin's patch only when a field it changes was edited after the capture.

These apply on every site, with co-editing on or off:

- `PUT /_emdash/api/content/{collection}/{id}` takes an optional `expected` object with the `bylines` and reference selections (`references`, every page of a field) that a change was based on, as a read returned them. `POST /_emdash/api/content/{collection}/{id}/terms/{taxonomy}` takes an optional `expected` list of term ids. When a stored list differs, nothing is written and the request fails with `409 LIST_CONFLICT`: read the entry again, apply the change to the list it holds now, and retry. Requests without `expected` work as before.
- `POST /_emdash/api/content/{collection}/{id}/room` joins an entry's room. It needs a signed-in session rather than an API token, and answers `{ "mode": "single-editor" }` unless the site runs co-editing.
- A migration adds the `_emdash_rooms` and `_emdash_room_updates` tables, which hold co-editing rooms. Site transfer never copies them.
- `GET` and `POST /_emdash/api/content/{collection}/{id}/lock` responses include a `room` field, which is `true` only while a co-editing room holds the entry.

### Change 221

Applies to: `emdash@1.5.0` (minor)

Source: [#4641](https://github.com/emdash-cms/emdash/pull/4641)

Adds type checking for `emdash()` options in `astro.config.mjs`. A value of the wrong type, such as `mcp: "yes"`, `maxUploadSize: "10MB"` or `toolbar: "always"`, now stops `astro dev`, `astro build` and `astro sync` with one error that lists each invalid option by its path, for example `→ at mcp`. Before, these values loaded without an error and failed later or were silently ignored. Adapter, plugin and provider descriptors are checked only for their outer shape, and `registry`, `migrations`, `middleware`, `admin.locales` and `admin.hiddenNavItems` keep their existing errors.

An unrecognized top-level option still loads, but EmDash now logs a warning. When the name is close to a known option, the warning suggests it, so `sitUrl` points to `siteUrl`.

#### What should I do?

If the config fails to load after upgrading, fix each option named in the error, for example change `mcp: "true"` to `mcp: true`. The check can't be turned off. Configurations that match the documented option types are not affected.

### Change 222

Applies to: `emdash@1.5.0` (minor)

Source: [#4730](https://github.com/emdash-cms/emdash/pull/4730)

Adds support for `publishedAt`, `createdAt`, and `updatedAt` as a collection's `dateField`, so editors can see and sort by publication dates without duplicating system timestamps in a custom field. Choose **Date column source** in the existing content type's settings, or set `dateField` through the collection update API or a seed file.

Collections without a configured `dateField` still show and sort by last-updated. Entries with a missing or invalid configured date display their last-updated date, while sorting uses the configured source.

### Change 223

Applies to: `emdash@1.5.0` (minor)

Source: [#3307](https://github.com/emdash-cms/emdash/pull/3307)

Adds a `formats` prop to the `Image` component from `emdash/ui`, so sites can serve modern image formats with a fallback.

List the formats in order of preference. With more than one entry, the component renders a `<picture>` element: the earlier entries become `<source>` elements and the last entry becomes the fallback `<img>`. Without `fallbackFormat`, a single entry renders one `<img>` in that format.

```astro
<Image image={post.data.featured_image} width={1200} height={675} formats={["avif", "webp"]} />
```

The optional `fallbackFormat` prop sets the format of the `<img>` and keeps every `formats` entry as a `<source>`. The `quality` prop applies to every format the component renders. `formats` only applies to images optimized by the site's image service; images from external media providers keep the provider's own URLs. Without `formats`, the output is unchanged.

### Change 224

Applies to: `emdash@1.5.0` (minor)

Source: [#4213](https://github.com/emdash-cms/emdash/pull/4213)

Reduces CPU usage during image upload confirmation by generating placeholders from small browser thumbnails instead of decoding full-resolution originals. For browser-decodable images, the admin now sends thumbnails fitting a 64-pixel box with both signed and direct uploads, and the visual-editing toolbar sends one with every direct upload. This also enables blurhash and dominant-color placeholders for browser-decodable formats such as WebP and AVIF, which previously had none. New uploads and imports no longer generate placeholders for transparent images, including PNGs, so placeholder backgrounds do not show through transparent areas. Existing media keeps its stored placeholders. Image dimensions, upload validation, content hashing, and responsive image variants remain unchanged.

Adds the `imagePlaceholders` configuration option, defaulting to `true` on every runtime, including Cloudflare Workers. This is one site-wide switch for every upload and import: setting it to `false` skips all blurhash and dominant-color generation, including from client thumbnails. WordPress imports, MCP uploads, plugin uploads, and custom clients without thumbnails still decode originals when placeholders are enabled, so sites with constrained CPU budgets may choose to turn this switch off.

Custom clients can send an optional `{ thumbnail: { contentType, data } }` in `POST /_emdash/api/media/{id}/confirm`. Confirm thumbnails accept JPEG or PNG, at most 32,768 base64 characters and 4,096 decoded pixels. Unusable thumbnails omit the placeholder rather than falling back to decoding the original. Thumbnails also work when originals exceed the 8 MiB download cap; supply the original `width` and `height` to record dimensions in that case.

### Change 225

Applies to: `emdash@1.5.0` (minor)

Source: [#4728](https://github.com/emdash-cms/emdash/pull/4728)

Adds `$media.file` to seed files so local images can be imported without serving them over HTTP or disabling URL SSRF protection. Use `{ "$media": { "file": "assets/photo.jpg" } }` with an image next to the seed at `assets/photo.jpg`.

The CLI and Astro setup resolve files relative to the selected seed file's directory. Programmatic callers must supply `mediaBasePath` and a storage adapter. Supply exactly one non-null `url` or `file`; null values are treated as absent, and references that supply both sources are skipped. File paths must stay within that directory, including symlink targets. Local files require a Node.js filesystem at seed-apply time and are not bundled for deployment; Astro setup requires the seed directory at its build-time path. `skipMediaDownload` skips local files rather than creating external URLs for them.

### Change 226

Applies to: `emdash@1.5.0` (minor)

Source: [#4729](https://github.com/emdash-cms/emdash/pull/4729)

Adds the `no-scheduling` collection support flag to disable creating or changing schedules in the content editor, calendar, and scheduling API. Scheduling remains enabled by default, and existing schedules continue to run and can be removed.

To disable scheduling, add `no-scheduling` to the collection's `supports` in a seed file, or update an existing collection through `PUT /_emdash/api/schema/collections/{slug}` or the `schema_update_collection` MCP tool. For example, a collection with drafts and revisions can use:

```json
{ "supports": ["drafts", "revisions", "no-scheduling"] }
```

Preserve the collection's other support values when updating its list. There is no Content Type editor checkbox for this flag, but saving in that editor preserves it.

If you previously omitted `scheduling` expecting scheduling to be disabled, add `no-scheduling` instead. The legacy `scheduling` value is deprecated and has no effect; it remains accepted for compatibility and can be removed from seed files. If both values are present, `no-scheduling` takes precedence. Sites that want to keep scheduling enabled do not need to change anything.

WordPress imports into a collection with `no-scheduling` keep future-dated posts as drafts and report a scheduling error for each such post.

### Change 227

Applies to: `emdash@1.5.0` (minor)

Source: [#4668](https://github.com/emdash-cms/emdash/pull/4668)

Adds recovery revisions, which keep a copy of an editor's unsaved fields in an entry's revision history without changing the entry. Save one with `POST /_emdash/api/content/{collection}/{id}/revisions` and a body of `{ "data": { ... }, "slug": "..." }`, where `slug` may be `null`.

- The route needs a signed-in session, not an API token, and edit access to the entry. It works for entries in Trash, accepts up to 1.9 MB of fields, and responds with the new revision's `id`.
- The revision is stored as sent, without field validation or `content:beforeSave`, and changes neither the draft nor the published version. Restoring it saves its fields and slug as an edit by the restoring user, so validation and `content:beforeSave` run then.
- Site export leaves recovery revisions out.

### Change 228

Applies to: `emdash@1.5.0` (minor)

Source: [#4637](https://github.com/emdash-cms/emdash/pull/4637)

Fixes autosave deleting versions saved with **Save**, and names everyone who edited each version in revision history.

- An autosave replaces the previous version only when that version is also an autosave. A version saved with **Save**, or one EmDash creates itself, such as the draft copy an unpublish leaves, stays in **Revisions**.
- Each version names everyone who edited it since the version before it, such as "Ana, Ben, and 1 other person", and marks its changes in a neutral color when several people edited it. The publish confirmation names everyone who edited the entry since the published version.
- `GET /_emdash/api/content/{collection}/{id}/revisions` and the MCP `revision_list` tool return `editedBy` on each version: the people who edited it, latest first, as `{ id, name }`, with `null` for an account that no longer exists. `null` means the version names only its `author`.
- `GET /_emdash/api/content/{collection}/{id}/revisions/editors?since={revisionId}` returns everyone who edited the entry in the versions newer than `since`, newest first and once each, in the same shape. Without `since`, it returns everyone who edited the entry. It requires `content:read_drafts`.
- `content:beforeSave` and `content:afterSave` events include `editedBy`, the IDs of the users whose edits the save holds, latest first. A save with an `actor` lists only that user. A hook that checks the actor's role before accepting content should check everyone in `editedBy`.

A migration adds two nullable columns, `kind` and `edited_by`, to the `revisions` table. Existing versions are not backfilled: they name only their author, and autosave never replaces them. Site transfer leaves both columns out, so transferred versions also name only their author. Once a site has run the migration, earlier EmDash versions can't export it or import into it with site transfer.

### Change 229

Applies to: `emdash@1.5.0` (minor)

Source: [#3716](https://github.com/emdash-cms/emdash/pull/3716)

Adds a staging mode that keeps a site out of search engines until it goes live. Sites created through setup, whether in the setup wizard or by a script that calls the setup API, start in staging:

- Pages that render `<EmDashHead>` get a `noindex, nofollow` robots tag, which overrides SEO panel and plugin robots values. Templates without `<EmDashHead>` don't get the tag.
- `/robots.txt` keeps its usual content so crawlers can read the tag, and isn't cached while the site is in staging.
- The admin header shows a **Staging** badge.

To go live, an administrator selects **Go live** in **Settings > General > Site Status**, sends `{ "staging": false }` to the settings API, or uses the MCP `settings_update` tool. **Switch back to staging** hides the site again. Staging is visibility only: visitors can still open every page.

Existing sites are not affected: a site without the setting is live. Site transfer and `emdash export-seed` don't copy the staging status.

### Change 230

Applies to: `emdash@1.5.0` (minor)

Source: [#2156](https://github.com/emdash-cms/emdash/pull/2156)

Adds a built-in SMTP email provider. It delivers through any standard SMTP server, such as Brevo, Office 365, Fastmail, Amazon SES or a self-hosted Postfix, on Node and on Cloudflare Workers with the `nodejs_compat` flag.

#### Configure

Choose **SMTP** under Settings → Email, or set environment variables:

- Required: `EMAIL_SMTP_HOST`, `EMAIL_SMTP_USER` and `EMAIL_SMTP_PASS`.
- Optional: `EMAIL_SMTP_PORT` (587 when empty), `EMAIL_SMTP_SECURE`, `EMAIL_SMTP_FROM`, `EMAIL_SMTP_FROM_NAME`, `EMAIL_SMTP_FROM_EMAIL` and `EMAIL_SMTP_REPLY_TO`.

Without a sender address, the username is used as the sender, so the admin requires a sender email when the username is not an email address (for example an Amazon SES or SendGrid key). Settings saved in the admin take precedence over environment variables and apply without a restart. Saving them requires `EMDASH_ENCRYPTION_KEY`, which encrypts the password in the database. Changing the host or username requires entering the password again.

Port 465 uses implicit TLS and port 587 uses STARTTLS. The provider verifies the server certificate, never signs in before TLS is established, and signs in with `AUTH PLAIN` or `AUTH LOGIN`, whichever the server offers. Port 25 is refused. Invalid environment variables are ignored with a warning in the server log.

#### Provider selection

Settings → Email now has a provider dropdown that lists SMTP and any installed email plugins. When its environment variables are set, SMTP delivers email unless an email plugin is active or another provider is selected. Without them, SMTP is used only after you select it. A site with a single email plugin still selects that plugin automatically. In `astro dev`, the console provider is used only when no other email provider is active, and that choice is no longer saved to the database.

**Send test email** now shows the SMTP server's error, for example a rejected login, instead of a generic failure.

#### API

`GET /_emdash/api/settings/email` also reports the SMTP settings, without the password. The new `PUT /_emdash/api/settings/email` saves SMTP settings together with the selected provider, or selects a plugin provider. `PUT` with `{ "provider": "smtp" }` and no settings selects SMTP from its saved settings or environment variables. Sending a test email with `POST /_emdash/api/settings/email` returns SMTP delivery errors with status 502.

### Change 231

Applies to: `emdash@1.5.0` (patch)

Source: [#3066](https://github.com/emdash-cms/emdash/pull/3066)

Accepts BMP images in the Media Library. Uploads through the admin, the media API, and the MCP `media_upload` tool no longer fail with `File type not allowed`. BMP files show as thumbnails in the upload dialog, are included in the "Images" preset of the allowed file types editor, and are displayed in the browser instead of downloaded. Fields with their own `allowedMimeTypes` can list them as `.bmp`.

### Change 232

Applies to: `emdash@1.5.0` (patch)

Source: [#3707](https://github.com/emdash-cms/emdash/pull/3707)

Fixes the admin manifest so the logo selected in Site Settings appears in the admin branding when no logo is configured directly in `admin.logo`.

### Change 233

Applies to: `emdash@1.5.0` (patch)

Source: [#4631](https://github.com/emdash-cms/emdash/pull/4631)

Reduces database queries on pages that render the same byline more than once in a single request, such as several `getEmDashCollection()` lists or a `getEmDashEntry()` page with a related-posts list, when byline custom fields are defined. Each byline's custom field values are now loaded once per request instead of once per list, including when several lists render at the same time.

### Change 234

Applies to: `emdash@1.5.0` (patch)

Source: [#4237](https://github.com/emdash-cms/emdash/pull/4237)

Fixes the command `emdash login` suggests after "Device Flow is not available for this instance.", such as on a site that uses Cloudflare Access for sign-in. The suggested `emdash --token` command failed with "Unknown command"; the hint now shows `emdash schema list --url <url> --token <token>`, and when login got past Cloudflare Access with `--header` flags, `EMDASH_HEADERS` or cloudflared, it also says how to pass that access with each command.

### Change 235

Applies to: `emdash@1.5.0` (patch)

Source: [#4340](https://github.com/emdash-cms/emdash/pull/4340)

Fixes `EmDashClient` so migration scripts can keep an entry's original dates: `create()` accepts `publishedAt` and `createdAt`, and `update()` and `publish()` accept `publishedAt`. The content API already accepted these fields for users with `content:publish_any`, but the client's types rejected them and `update()` and `publish()` did not send them.

### Change 236

Applies to: `emdash@1.5.0` (patch)

Source: [#4339](https://github.com/emdash-cms/emdash/pull/4339)

Fixes the `MediaItem` type returned by `EmDashClient` so it describes the media items the API sends. `storageKey`, `status`, `contentHash`, `blurhash`, `dominantColor` and `authorId` are now typed, and `mediaList()` and `mediaUpload()` return items with their file `url`.

Code that reads these items may need small type changes; runtime values are unchanged:

- `key` and `updatedAt` are removed. The API never returned them, so they were always `undefined`. Read `item.storageKey`, or use `item.url` to link to the file.
- `size`, `width`, `height`, `alt` and `caption` are typed `T | null` instead of optional `T`, because the API sends `null` when they are unset. Use `item.alt ?? undefined` where a `string | undefined` is expected.

### Change 237

Applies to: `emdash@1.5.0` (patch)

Source: [#4582](https://github.com/emdash-cms/emdash/pull/4582)

Fixes `@emdash-cms/cloudflare` installing its own copy of `emdash` when the site has a different `emdash` version. The adapter now declares `emdash` as a peer dependency with its exact matching version, so a site always has a single `emdash`.

Keep both packages on the same version and update them together:

```sh
npm install emdash@latest @emdash-cms/cloudflare@latest
```

A project with mismatched versions now fails `npm install` with an `ERESOLVE` error instead of installing a second copy. pnpm and Yarn print a peer dependency warning, and `astro build` and `astro dev` warn as before.

### Change 238

Applies to: `emdash@1.5.0` (patch)

Source: [#4603](https://github.com/emdash-cms/emdash/pull/4603)

Fixes the Columns and Cover blocks dropping everything inside them except text. Images, buttons, galleries, embeds, tables and other blocks inside a column or a cover now render on the site, with the same components EmDash's `PortableText` uses elsewhere.

### Change 239

Applies to: `emdash@1.5.0` (patch)

Source: [#4575](https://github.com/emdash-cms/emdash/pull/4575)

Fixes dark mode styling across `Comments` and `CommentForm` components under `.dark`:

- Updates `Comments` to use a dark border color (`[#374151](https://github.com/emdash-cms/emdash/issues/374151)`, overridable via `--ec-comment-border-color-dark`) for separators and reaction buttons.
- Inverts `.ec-comment-form-submit` in dark mode (`#f3f4f6` background, `[#111827](https://github.com/emdash-cms/emdash/issues/111827)` text, overridable via `--ec-form-submit-bg-dark` and `--ec-form-submit-color-dark`) for high contrast against dark backgrounds.
- Fixes `.ec-comment-user-info` retaining a light border color in dark mode by applying `border-color: var(--ec-form-user-border-dark, #4b5563)`.

### Change 240

Applies to: `emdash@1.5.0` (patch)

Source: [#4716](https://github.com/emdash-cms/emdash/pull/4716)

Fixes the preview path for Cloudflare Stream videos stuck at `0:00` in the Media Library detail panel. The panel uses Stream's hosted player instead of the browser's native HLS/DASH support. Stream preview URLs ending in `/watch` are converted to the embeddable `/iframe` URL. Media providers can supply an optional `playerUrl` for admin video previews; providers without one keep native video playback.

If you use Astro's content security policy, allow the Stream player host in `frame-src` so the preview can load. EmDash's default admin policy already allows HTTPS frames.

### Change 241

Applies to: `emdash@1.5.0` (patch)

Source: [#4098](https://github.com/emdash-cms/emdash/pull/4098)

Fixes generating a taxonomy term slug on Cloudflare D1 when the slug derived from the term's name is already taken and 49 characters or longer. The lookup failed with `LIKE or GLOB pattern too complex` instead of adding a numeric suffix.

### Change 242

Applies to: `emdash@1.5.0` (patch)

Source: [#4651](https://github.com/emdash-cms/emdash/pull/4651)

Fixes sites using an `objectCache` backend serving the previous version of an entry after a content update under concurrent read load, where the stale entry could keep being served until the next write to the same collection or until the cache TTL expired.

### Change 243

Applies to: `emdash@1.5.0` (patch)

Source: [#4445](https://github.com/emdash-cms/emdash/pull/4445)

Fixes slug changes on draft entries so they no longer create a redirect from the draft's old URL or remove the redirect that already answers at its new URL.

### Change 244

Applies to: `emdash@1.5.0` (patch)

Source: [#4483](https://github.com/emdash-cms/emdash/pull/4483)

Updates the Zod dependency from 4.5.4 to 4.6.7 to address the reported high-severity `npm audit` warning for the older version. Upgrade EmDash and any separately installed plugin tooling to receive the updated dependency; refreshing a lockfile alone cannot replace the previous exact pin.

Oversized repeater arrays now report the array-length error without validating their rows. Arrays within the configured limit still report individual row errors.

### Change 245

Applies to: `emdash@1.5.0` (patch)

Source: [#4696](https://github.com/emdash-cms/emdash/pull/4696)

Fixes embed blocks whose HTML contains an iframe from a host other than YouTube or Vimeo, such as Google My Maps embeds imported from WordPress, or whose HTML is empty after sanitizing. They rendered as an empty frame or box; they now link to the embed URL, and any other HTML in the embed still renders.

### Change 246

Applies to: `emdash@1.5.0` (patch)

Source: [#3600](https://github.com/emdash-cms/emdash/pull/3600)

Exports the email hook types (`EmailMessage`, `EmailDeliverEvent`, `EmailBeforeSendEvent`, `EmailAfterSendEvent` and their handler types) from `emdash`, so a plugin that provides `email:deliver` or hooks `email:beforeSend` / `email:afterSend` can type its handlers without copying the definitions.

### Change 247

Applies to: `emdash@1.5.0` (patch)

Source: [#4619](https://github.com/emdash-cms/emdash/pull/4619)

Returns a generic `503 Service Unavailable` (with `Retry-After: 60` and `Cache-Control: private, no-store`) instead of `401 Authentication failed` when external authentication such as Cloudflare Access succeeds but the local user lookup, provisioning, or sync fails, for example because database migrations have not been applied. Rejected identities still return 401.

### Change 248

Applies to: `emdash@1.5.0` (patch)

Source: [#4727](https://github.com/emdash-cms/emdash/pull/4727)

Removes a separate schema-version query when `getEmDashEntry()` and `getEmDashCollection()` render bylines, saving a round trip to D1 and other remote databases. Changes to custom byline fields remain visible across server instances on the next request.

### Change 249

Applies to: `emdash@1.5.0` (patch)

Source: [#4508](https://github.com/emdash-cms/emdash/pull/4508)

Fixes invite creation returning “Admin privileges required” for signed-in admins when the API URL has a trailing slash. Invite acceptance remains available without signing in.

### Change 250

Applies to: `emdash@1.5.0` (patch)

Source: [#4172](https://github.com/emdash-cms/emdash/pull/4172)

When using auto migration mode, cold starts on an already-migrated database no longer spend a separate database round trip on the migration check: on backends with a coalescing dialect (D1, Durable Object SQL), the applied-migration count is read in the same batch as the other startup reads.

### Change 251

Applies to: `emdash@1.5.0` (patch)

Source: [#4733](https://github.com/emdash-cms/emdash/pull/4733)

Fixes admin browser tabs to show the current page and Site Title, falling back to configured admin branding and then EmDash when Site Title is empty. Content editor tabs include the collection type and entry title and update during client-side navigation.

### Change 252

Applies to: `emdash@1.5.0` (patch)

Source: [#4460](https://github.com/emdash-cms/emdash/pull/4460)

Fixes stale comments on route-cached pages after approved submissions, moderation, or deletion, including bulk actions. Comment actions that leave approved comments unchanged do not purge cached pages.

### Change 253

Applies to: `emdash@1.5.0` (patch)

Source: [#4734](https://github.com/emdash-cms/emdash/pull/4734)

Fixes content lists showing the original title and field values after saving changes to unpublished drafts in collections with revisions. Entries with a live revision continue to show their published values until the draft is published.

### Change 254

Applies to: `emdash@1.5.0` (patch)

Source: [#4644](https://github.com/emdash-cms/emdash/pull/4644)

Fixes auth emails, test emails, domain-change notices, and passkey prompts ignoring the title saved in Settings > General. They now prefer that title, falling back to the title recorded during setup when no Settings title is set. Plugins also receive this title when the runtime initializes; an already-running runtime needs to reload before plugins see a changed title.

### Change 255

Applies to: `emdash@1.5.0` (patch)

Source: [#4531](https://github.com/emdash-cms/emdash/pull/4531)

Fixes widget API mutations purging cached routes and returning before the object-cache epoch write has settled. Widget edits now wait for the epoch-write attempt before purging routes. This orders the epoch write only: isolates that revalidate through the site-wide change marker can still reuse an old widget epoch until the background marker update becomes visible. Workers KV propagation delays and isolate-local epoch reuse also remain; this does not guarantee immediate cross-isolate freshness.

Code that writes widget tables directly can await `invalidateWidgetObjectCache({ waitForPersist: true })` before purging routes. The same option is available on `invalidateObjectCache(namespace, { waitForPersist: true })`. Existing calls without options remain non-blocking. Epoch writes for all namespaces now use the configured cache timeout, logging failures without failing the mutation; a timed-out backend write may still complete later. Change-marker updates and retries remain background work.

### Change 256

Applies to: `emdash@1.5.0` (patch)

Source: [#4705](https://github.com/emdash-cms/emdash/pull/4705)

Fixes CLI authentication against local dev servers configured with an external auth provider, such as Cloudflare Access, so commands can use dev bypass without a stored token.

### Change 257

Applies to: `emdash@1.5.0` (patch)

Source: [#4607](https://github.com/emdash-cms/emdash/pull/4607)

Fixes Markdown imports through the client API, CLI, and MCP to preserve nested inline formatting, links, and list depth. GFM pipe tables now import as native table blocks and export as Markdown tables, including cell formatting and alignment. Tables with merged cells or other layouts that GFM cannot represent remain preserved in opaque block comments. Headings containing hard line breaks are also exported as opaque blocks to preserve their text and formatting.

Markdown imports now treat a single newline as a soft wrap within one paragraph; separate paragraphs with a blank line. Reads escape literal inline punctuation (for example, `snake_case` becomes `snake\_case`), use `*text*` for italics instead of `_text_`, and write hard line breaks as a trailing backslash (`\`).

Unlinked images in ordinary paragraphs become native image blocks, splitting surrounding text into separate paragraphs. Images inside list items, blockquotes, or links remain inline Markdown text so their containing list, quote, or link is preserved.

### Change 258

Applies to: `emdash@1.5.0` (patch)

Source: [#4484](https://github.com/emdash-cms/emdash/pull/4484)

Fixes the visual editor toolbar to detect and publish unpublished changes for every annotated entry on the page, rather than only the first entry on load or the last entry saved. If an entry fails to publish, other pending entries are still published and the page stays open so failed entries can be retried without republishing entries that already succeeded.

### Change 259

Applies to: `emdash@1.5.0` (patch)

Source: [#4417](https://github.com/emdash-cms/emdash/pull/4417)

Fixes seed imports assigning taxonomy terms from another locale when slugs are shared across translations. Taxonomy references now resolve in the content entry's locale. When no term with that slug exists in the entry's locale, the import logs a warning and skips that assignment instead of attaching a term from another locale; add the term in that locale to keep the assignment.

Reapplying a seed in update mode also preserves taxonomy assignments contributed by each content translation instead of letting later translations erase earlier ones.

Existing assignments are not repaired automatically. To repair seeded entries already attached to a wrong-locale term, reapply the seed with `--on-conflict update`. This also overwrites other seeded records with the seed's values, so review the seed before reapplying it.

### Change 260

Applies to: `emdash@1.5.0` (patch)

Source: [#4703](https://github.com/emdash-cms/emdash/pull/4703)

Fixes concurrent CLI sign-ins, token refreshes, and sign-outs overwriting credentials for other EmDash sites.

### Change 261

Applies to: `emdash@1.5.0` (patch)

Source: [#4095](https://github.com/emdash-cms/emdash/pull/4095)

Fixes plugin storage-index synchronization so a fresh runtime cannot serve state-changing plugin routes before the declared indexes are materialized. These routes return `503 STORAGE_INDEXES_NOT_READY` if synchronization is incomplete. After correcting the underlying conflict, a subsequent write request or scheduled maintenance pass retries synchronization without a process restart. GET and HEAD plugin routes do not trigger index synchronization.

When stored indexes match the plugin's declarations, a cold runtime checks them once without reissuing index statements. Updating or reinstalling a runtime-installed plugin rechecks its declarations before its next state-changing route runs. While a conflict remains, each subsequent write request retries the plugin's full index synchronization and returns 503. Correct the conflicting data before retrying to avoid repeated index work.

### Change 262

Applies to: `emdash@1.5.0` (patch)

Source: [#4476](https://github.com/emdash-cms/emdash/pull/4476)

Fixes stale runtimes and background cron jobs surviving Node.js `astro dev` restarts, such as after editing `astro.config.mjs`, which could cause `Vite module runner has been closed` errors. The next request now initializes a fresh runtime.

### Change 263

Applies to: `emdash@1.5.0` (patch)

Source: [#4542](https://github.com/emdash-cms/emdash/pull/4542)

Fixes content creation on Cloudflare D1 when a long generated slug is already taken, allowing repeated titles to receive numeric slug suffixes instead of failing with `CONTENT_CREATE_ERROR`.

### Change 264

Applies to: `emdash@1.5.0` (patch)

Source: [#4353](https://github.com/emdash-cms/emdash/pull/4353)

Fixes intermittent Cloudflare Workers startup failures with `Cannot access 'VALID_HOOK_NAMES_SET' before initialization` when standard-format plugins are configured in the Astro integration.

### Change 265

Applies to: `emdash@1.5.0` (patch)

Source: [#4598](https://github.com/emdash-cms/emdash/pull/4598)

Fixes the Portable Text link mark dropping a `title` stored on the link, so `<PortableText>` now renders it as the link's `title` attribute (shown by browsers on hover). Links without a title render as before.

### Change 266

Applies to: `emdash@1.5.0` (patch)

Source: [#4563](https://github.com/emdash-cms/emdash/pull/4563)

Fixes `<LiveSearch>` keyboard navigation after a result has focus: Down and Up keep moving through the results (wrapping at either end), and Escape closes the results and returns focus to the search input. Previously both keys stopped working once the first result was focused.

### Change 267

Applies to: `emdash@1.5.0` (patch)

Source: [#4694](https://github.com/emdash-cms/emdash/pull/4694)

Fixes the MCP `settings_update` tool reporting success for `seo.robotsTxt` and `seo.disallowAiTraining` on sites with their own `src/pages/robots.txt`. That file replaces EmDash's `/robots.txt`, so these settings never took effect. The tool now rejects changes to them with `ROBOTS_TXT_OVERRIDDEN` and stores nothing. Sending the stored values back unchanged, or clearing them with `""` or `false`, still works.

### Change 268

Applies to: `emdash@1.5.0` (patch)

Source: [#4668](https://github.com/emdash-cms/emdash/pull/4668)

Fixes MCP `content_update` reporting a plain conflict after it had already saved field changes. When it saves the fields and the publish or unpublish requested with `status` then conflicts, the `CONFLICT` error now says the fields were saved and returns their new `_rev` in `details._rev`, so an agent can retry the status change without sending the fields again.

### Change 269

Applies to: `emdash@1.5.0` (patch)

Source: [#4326](https://github.com/emdash-cms/emdash/pull/4326)

Fixes **Used in** missing rich text images and videos that refer to a library file by its `/_emdash/api/media/file/` URL instead of its media ID. Markdown images written through MCP or the CLI are stored this way, so files placed by agents and scripts looked unused, even right after media usage tracking was turned on. These references are now indexed. On sites that already track media usage, collections with rich text or blocks fields are marked for reindexing after the upgrade, and **Used in** reports their index as stale. To reindex them, an administrator opens **Settings** > **Media usage tracking** and keeps the page open until the status reads **Ready**.

Saving rich text through the REST API, MCP, or the CLI now also stores the media ID (`asset._ref`) for these blocks when the URL matches a file in the media library, as images placed in the editor already have.

### Change 270

Applies to: `emdash@1.5.0` (patch)

Source: [#4454](https://github.com/emdash-cms/emdash/pull/4454)

Fixes deleting a menu item on SQLite, libSQL, and Cloudflare D1 so the items nested under it are deleted too, as they already were on PostgreSQL. Before, the nested items stayed behind: the site showed them as top-level menu items, but the menu editor no longer listed them, so they could not be edited or removed.

When a menu item has nested items, the menu editor's delete confirmation now says they will be deleted too.

Upgrading moves every menu item whose parent is missing from its menu to the top level, where the site already shows it, so the menu editor lists it again.

#### What should I do?

After upgrading, review your menus in the admin. Items left behind by an earlier delete now appear at the top level, where your site was already showing them. Delete any you no longer want.

### Change 271

Applies to: `emdash@1.5.0` (patch)

Source: [#4491](https://github.com/emdash-cms/emdash/pull/4491)

Fixes uploads into image and file fields inside blocks ignoring the nested field's `allowedMimeTypes`. Allowed Word documents and other types outside the default upload list can now be uploaded directly from a block's media picker.

API clients uploading into a block field can send `blockType` (the block type slug) and `blockVersion` (the block's version number) with the composite `fieldId` (`<outerFieldId>:<blockKey>:<fieldSlug>`) to `POST /_emdash/api/media` or `POST /_emdash/api/media/upload-url`. Use the database ID of the collection's blocks field for `outerFieldId`, and send `blockVersion` as a string in multipart requests or a number in upload-URL JSON requests. Without the block context, the default upload allowlist still applies.

### Change 272

Applies to: `emdash@1.5.0` (patch)

Source: [#4289](https://github.com/emdash-cms/emdash/pull/4289)

Fixes OAuth sign-in on Node adapters ignoring provider credentials (`EMDASH_OAUTH_*` and provider `*_CLIENT_ID`, `*_CLIENT_SECRET` and `*_TENANT_ID` values) set at runtime, for example with container environment variables. Sign-in failed with `provider_not_configured` unless the credentials were also present when the site was built, and credentials present at build time were written into the server bundle.

On Node, OAuth credentials must now be in the server's process environment at runtime; values baked in from `.env` at build time are no longer used. If you only set them in a `.env` file, load it when starting the server (for example `node --env-file=.env ./dist/server/entry.mjs`) or set them in your host's environment; otherwise sign-in fails with `provider_not_configured`. `astro dev` still falls back to `.env`. If your server build output was shared or stored, rotate any client secret that was present at build time.

### Change 273

Applies to: `emdash@1.5.0` (patch)

Source: [#4079](https://github.com/emdash-cms/emdash/pull/4079)

Fixes the object cache reading one epoch key per namespace on every render once `revalidate` has passed. On Workers KV with `kvCache()`, a page that reads several collections, menus, bylines, and taxonomies now usually reads one change-marker key to revalidate all of them, instead of one KV read per namespace. Isolates still pick up a change within KV propagation plus `revalidate`. After deploying, the saving starts with the first content, menu, or settings change, because older releases do not write the marker. Comment changes don't rewrite the marker, and the comments epoch is always read directly. With `revalidate: 0`, every query still reads its epochs directly.

### Change 274

Applies to: `emdash@1.5.0` (patch)

Source: [#3019](https://github.com/emdash-cms/emdash/pull/3019)

Fixes the JSON-LD that core emits on public pages, which published nodes nothing could reference. `BlogPosting`, its `publisher`, and `WebSite` had no `@id`, so an Organization graph describing the site — from a plugin or written into a template — stood beside the article's publisher as a second, competing organisation instead of merging with it. Article pages carried two organisations, and the fuller one was not the article's publisher.

Each of the three nodes now carries an `@id`: `<canonical>#article`, `<origin>/#organization`, and `<origin>/#website`. The publisher keeps its `@type` and `name`, so a site publishing no Organization graph of its own is unaffected.

Sites already emitting an Organization graph should confirm its `@id` is `<origin>/#organization` — with the slash before the fragment. `https://example.com#organization` is a different IRI, and a mismatch produces two organisations rather than one.

### Change 275

Applies to: `emdash@1.5.0` (patch)

Source: [#3266](https://github.com/emdash-cms/emdash/pull/3266)

Speeds up `getEmDashCollection()` listings on SQLite and D1 that filter by two or more taxonomies and no content fields. The listing now starts from the taxonomy with the fewest entries instead of the one written first in `where`, so a broad taxonomy listed first no longer slows it down.

### Change 276

Applies to: `emdash@1.5.0` (patch)

Source: [#4511](https://github.com/emdash-cms/emdash/pull/4511)

Fixes preview links in Playground sessions: the admin's Preview button now shows the saved draft instead of the published page.

### Change 277

Applies to: `emdash@1.5.0` (patch)

Source: [#2817](https://github.com/emdash-cms/emdash/pull/2817)

Fixes config-registered plugins showing their identifier instead of their display name and omitting their description in the admin Plugins list.

### Change 278

Applies to: `emdash@1.5.0` (patch)

Source: [#4593](https://github.com/emdash-cms/emdash/pull/4593)

Fixes `astro dev` reloading the admin on the first visit after a cold start. Plugin admin pages that import `emdash/plugin-utils` no longer load against stale pre-bundled modules from before the reload.

### Change 279

Applies to: `emdash@1.5.0` (patch)

Source: [#4284](https://github.com/emdash-cms/emdash/pull/4284)

Fixes `getSiteSettings()` and `getSiteSetting()` ignoring the storage `publicUrl`. On sites that serve media from an R2 custom domain or S3 CDN, the site logo, favicon, and default social image now use that URL instead of `/_emdash/api/media/file/`. Admin and REST API responses keep the internal route.

Also fixes `<Media>` throwing "Local media provider requires database connection" when rendering media from the media library. It now renders local media with the storage `publicUrl` when one is configured.

### Change 280

Applies to: `emdash@1.5.0` (patch)

Source: [#4591](https://github.com/emdash-cms/emdash/pull/4591)

Fixes Archives and Recent Posts widget links and `hreflang` alternate URLs on sites configured with an Astro `base`. They now include the base path instead of pointing to the site root.

### Change 281

Applies to: `emdash@1.5.0` (patch)

Source: [#4708](https://github.com/emdash-cms/emdash/pull/4708)

Fixes site transfer imports failing with `TRANSFER_TARGET_NOT_EMPTY` after an interruption while removing starter collections created during setup. Resuming the import now continues that cleanup instead of treating the collection as existing content.

**Settings → Transfer** now identifies collections whose deletion failed and explains how to retry them before importing. Deletions that are still in progress do not block a new import; the importer advances their cleanup.

#### What should I do?

If your import was interrupted, reopen **Settings → Transfer** to continue it, or run `emdash site import resume <operation-id>`. If the import or a collection deletion failed, follow the guide's [retry and recovery steps](https://docs.emdashcms.com/guides/site-transfer/#resolve-failed-collection-cleanup) before starting another import.

### Change 282

Applies to: `emdash@1.5.0` (patch)

Source: [#4742](https://github.com/emdash-cms/emdash/pull/4742)

Fixes WXR imports publishing password-protected WordPress posts for anyone to read on the imported site. The admin import and `emdash import wordpress` now bring in a post with a WordPress password as a draft, whatever its WordPress status, and list each one on the **Import Complete** screen and in the CLI output.

Imports through the EmDash Exporter plugin are unchanged: the exporter does not send post passwords, so a published, password-protected post still arrives published.

#### What should I do?

If you imported a WXR file before this release, or import through the EmDash Exporter, find the entries that WordPress marks as "Password protected" on its **Posts**, **Pages** and custom post type screens, and unpublish them in EmDash if they should stay private.

### Change 283

Applies to: `emdash@1.5.0` (patch)

Source: [#3016](https://github.com/emdash-cms/emdash/pull/3016)

Fixes `emdash schema delete --force` so it can delete a collection that still has content. The flag only skipped the confirmation prompt and was never sent to the API, which then refused with "Use force: true to delete". `EmDashClient.deleteCollection` accepts `{ force: true }` for the same purpose.

### Change 284

Applies to: `emdash@1.5.0` (patch)

Source: [#3916](https://github.com/emdash-cms/emdash/pull/3916)

Fixes `getEmDashCollection()` with `where: { id: [...] }` on SQLite walking the whole collection once `ANALYZE` has run on a database with trashed entries. The requested ids are now looked up by primary key; other list queries are unchanged.

### Change 285

Applies to: `emdash@1.5.0` (patch)

Source: [#4403](https://github.com/emdash-cms/emdash/pull/4403)

Fixes re-enabling a plugin reporting success when its `plugin:activate` hook fails. Failed activation now returns an enable error and leaves the plugin inactive, with its routes, hooks, sandbox host access, and cron tasks disabled.

### Change 286

Applies to: `emdash@1.5.0` (patch)

Source: [#4557](https://github.com/emdash-cms/emdash/pull/4557)

Fixes Registry plugin installs and updates failing with `AGGREGATOR_RECORD_MISMATCH` when a newer package profile is awaiting listing review. Releases still have to match the publisher's signed records, and verification and consent continue to use the publisher's current signed release policy. While a newer profile is awaiting review, installed and updated plugins take their name and description from the approved registry listing.

### Change 287

Applies to: `emdash@1.5.0` (patch)

Source: [#4539](https://github.com/emdash-cms/emdash/pull/4539)

Fixes a rare case where a redirect that took too long to create could still be added after a newer redirect change had started, once the redirect write lock had been recreated. Such a redirect is now rejected.

### Change 288

Applies to: `emdash@1.5.0` (patch)

Source: [#4366](https://github.com/emdash-cms/emdash/pull/4366)

Fixes redirect creation and editing failing with "Another redirect change is in progress" when the redirect write lock row is missing. Redirect writes now recreate the missing row automatically while preserving active locks.

### Change 289

Applies to: `emdash@1.5.0` (patch)

Source: [#4615](https://github.com/emdash-cms/emdash/pull/4615)

Fixes redirects whose source path contains non-ASCII characters, such as `/stitek/domácí-zvířata`. These rules never matched before and visitors got a 404. Exact and pattern redirects now match whether the source was entered as raw Unicode or percent-encoded in either letter case, with no changes needed to existing rules. Non-ASCII characters in a redirect destination are percent-encoded in the `Location` header instead of failing the request. Loop detection, both when saving a redirect and on the Redirects page, treats raw and percent-encoded spellings of a path as the same path.

### Change 290

Applies to: `emdash@1.5.0` (patch)

Source: [#4061](https://github.com/emdash-cms/emdash/pull/4061)

Fixes API tokens being unable to manage redirects without the `admin` scope. Reading redirects now takes `content:read` and creating, updating or deleting one takes `settings:manage`. Reading the 404 log, which holds visitor IP addresses, takes `settings:read`, and clearing or pruning it takes `settings:manage`. The token owner's role is still checked.

### Change 291

Applies to: `emdash@1.5.0` (patch)

Source: [#4668](https://github.com/emdash-cms/emdash/pull/4668)

Fixes `ctx.content.delete()` in sandboxed plugins, on Cloudflare and with `@emdash-cms/sandbox-workerd`, so it moves entries to Trash as the admin does. Sites with an `objectCache` no longer keep serving the trashed entry from the cache, and the entry's `updated_at` and `_rev` no longer change.

### Change 292

Applies to: `emdash@1.5.0` (patch)

Source: [#4782](https://github.com/emdash-cms/emdash/pull/4782)

Fixes a scheduled entry that publishing refuses staying overdue forever. When the scheduler's publish fails with a validation error or a slug conflict, the entry is now unscheduled and the dashboard lists it with the error message, as it already does when a plugin rejects a scheduled publish. Before, the error went only to the server log, the scheduler retried it on every run, and the calendar said scheduled publishing might not be running.

`ScheduledPolicyRejection.pluginId` is now optional, and the record gains an optional `code`: a record written for a refused publish has no `pluginId` and carries the publish error's `code` instead. Code that reads `emdash:scheduled-policy-rejection:*` records, or narrows with `isScheduledPolicyRejection`, should handle a missing `pluginId`.

### Change 293

Applies to: `emdash@1.5.0` (patch)

Source: [#4560](https://github.com/emdash-cms/emdash/pull/4560)

Shortens each cron tick on sites with several collections, most noticeably on Cloudflare D1, where every query is a network round trip: the scheduled-publishing sweep now skips collections with nothing due instead of querying each of them twice.

### Change 294

Applies to: `emdash@1.5.0` (patch)

Source: [#4715](https://github.com/emdash-cms/emdash/pull/4715)

Fixes plugin storage `uniqueIndexes` rejecting duplicate field values in unrelated plugins and collections. Uniqueness now applies only to the collection that declares it, while indexed lookups remain available. A database migration repairs existing tracked unique indexes, including those left by plugins removed from configuration; no manual index cleanup is needed. Unique index names also keep case-distinct collections and fields separate on SQLite/D1 and avoid PostgreSQL truncation collisions. Existing regular lookup indexes retain their short names; tracked names longer than 63 characters may be rebuilt on the next storage-index sync, triggered by a write or scheduled task.

Sites with plugin storage unique indexes need a maintenance window for migration `095_plugin_storage_unique_scope`. Do not apply it in a pre-deploy migration job while older builds still serve traffic or scheduled work: they can recreate the non-partial constraints. Stop and drain old Node.js processes before migrating. On Workers, route traffic to maintenance and drain old invocations, deploy the upgraded build in `check` mode, then migrate and reopen traffic. Follow the platform-specific steps in the [upgrade guide](https://docs.emdashcms.com/deployment/updating/#fixed-plugin-storage-uniqueness).

If a previous index-name collision or manual index removal allowed duplicates in a declared unique field, the migration stops without deleting data or dropping legacy constraints. Resolve the duplicate values in the collection named by the error, then retry the migration.

### Change 295

Applies to: `emdash@1.5.0` (patch)

Source: [#4534](https://github.com/emdash-cms/emdash/pull/4534)

Fixes the default SEO title ignoring a collection's `titleField`. When an entry's SEO title is empty, `getSeoMeta()` now takes the page title from the collection's title field for entries from `getEmDashEntry()` and `resolveEmDashPath()`, and falls back to the `title` field when the collection sets no `titleField` or the entry leaves that field empty. The **SEO Title** placeholder in the editor shows the same value. Before, both read only the `title` field, so a collection that keeps its titles in a `headline` field got an empty page title.

#### What should I do?

If a collection's `titleField` names a field other than `title` and the collection also has a `title` field, its pages now take their title from the `titleField` value. To keep using the `title` field, pass it as the default title:

```ts
const seo = getSeoMeta(post, { defaultTitle: post.data.title });
```

### Change 296

Applies to: `emdash@1.5.0` (patch)

Source: [#4553](https://github.com/emdash-cms/emdash/pull/4553)

Fixes the `Embed` component rendering unrelated links as YouTube or Vimeo players when they contain a video URL in their path or query string, or use a lookalike hostname. Video detection now recognizes only `youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtu.be`, `vimeo.com`, and `www.vimeo.com`; other hosts remain links unless the block supplies HTML or an explicit audio/video provider.

### Change 297

Applies to: `emdash@1.5.0` (patch)

Source: [#4697](https://github.com/emdash-cms/emdash/pull/4697)

Fixes slug-change redirects for collections whose URL pattern ends in `/`, such as `/whats-on/{slug}/`. The automatic redirect now points to the URL with its trailing slash. When an entry's slug changes, existing redirects to or from its old and new URLs are matched with or without the trailing slash, so old URLs no longer take an extra hop and a redirect at the new URL no longer sends visitors away. Disabled redirects and 410 or 451 rules at the old URL are left unchanged, and the old URL keeps that rule instead of getting a new redirect. When an entry is published at a URL that an automatic slug-change redirect still points away from, that redirect is now removed in either form.

### Change 298

Applies to: `emdash@1.5.0` (patch)

Source: [#4596](https://github.com/emdash-cms/emdash/pull/4596)

Reduces the code a site evaluates on the first request of each new server instance. Importing anything from `emdash`, such as `getEmDashCollection`, no longer forces the API schemas, the WordPress importer, the seed applier and other admin-only code to load before a page renders. They load when an admin, API or import request first uses them. Sites need no changes.

### Change 299

Applies to: `emdash@1.5.0` (patch)

Source: [#4610](https://github.com/emdash-cms/emdash/pull/4610)

Fixes backup downloads and preview snapshots failing on Cloudflare D1 for sites with a lot of content or revision history. From November 4, 2026, D1 rejects query results larger than 50 MB. Backups and snapshots now stay under that limit and contain the same data as before.

### Change 300

Applies to: `emdash@1.5.0` (patch)

Source: [#4478](https://github.com/emdash-cms/emdash/pull/4478)

Fixes the public Image component and Portable Text image and gallery blocks emitting duplicate `srcset` URLs when Astro’s image service returns the source URL unchanged. This includes the public Image component’s `formats`/`<picture>` output for light and dark variants. These images now render without generated `srcset` or `sizes`; resizing still requires a working image service.

### Change 301

Applies to: `emdash@1.5.0` (patch)

Source: [#4510](https://github.com/emdash-cms/emdash/pull/4510)

Replaces the Change domain error "does not serve this site yet" with "Could not verify that … serves this site" when the server cannot verify a domain, including Cloudflare Workers Custom Domains. The dialog now explains that a Worker may be unable to reach its own domain and asks you to confirm the new address shows your site in a browser before using it without the check.

### Change 302

Applies to: `emdash@1.5.0` (patch)

Source: [#4389](https://github.com/emdash-cms/emdash/pull/4389)

Fixes Revisions missing the content an entry started with, so editors can compare against it or restore it after editing. In collections with revisions, the first save of an entry that has no revision yet now keeps its starting content as its oldest revision, whether that save comes from the admin, the API, MCP or a plugin. This covers new and duplicated entries, translations, imported posts, and existing entries that haven't been saved since they were created.

### Change 303

Applies to: `emdash@1.5.0` (patch)

Source: [#4589](https://github.com/emdash-cms/emdash/pull/4589)

Fixes category, tag, and search widget URLs on sites configured with an Astro `base`. Built-in sitemap routes now initialize correctly under the base instead of returning 500, and sitemap URLs and robots.txt sitemap references include the base path.

### Change 304

Applies to: `emdash@1.5.0` (patch)

Source: [#4401](https://github.com/emdash-cms/emdash/pull/4401)

Fixes responsive table widths in the admin editor with Tiptap 3.32.0. Gives both editors' textboxes accessible names for screen readers.

Pins the editor's Tiptap dependencies to exactly 3.32.0 so installations use the version covered by the editor tests. Code-block highlighting keeps its existing lowlight extension version. Sites or plugins that share Tiptap dependencies with EmDash should align them to 3.32.0 to avoid installing multiple copies.

Links applied at an empty caret now end when you type a space, following Tiptap's updated behavior. In the visual editor, typing a space at the end of an existing link also ends the link. Text typed after that space is not part of the link.

### Change 305

Applies to: `emdash@1.5.0` (patch)

Source: [#4726](https://github.com/emdash-cms/emdash/pull/4726)

Fixes unnecessary session-store reads on public pages for visitors without a session cookie, reducing anonymous render latency on sites using remote session storage such as Cloudflare KV. Respects custom Astro session cookie names when identifying authenticated requests in the main middleware and on public routes.

### Change 306

Applies to: `emdash@1.5.0` (patch)

Source: [#4088](https://github.com/emdash-cms/emdash/pull/4088)

Avoids an extra query when a listed entry has no terms in a taxonomy. `getTermsForEntries()` and `getEntryTerms()` now answer from the terms already loaded with the content query, so a blog list with an untagged post no longer queries its tags again.

### Change 307

Applies to: `emdash@1.5.0` (patch)

Source: [#4581](https://github.com/emdash-cms/emdash/pull/4581)

Fixes taxonomy `where` filters with long term-slug lists failing with D1's bound-parameter limit and returning an empty collection result with an error, including queries that combine taxonomy and field filters.

### Change 308

Applies to: `emdash@1.5.0` (patch)

Source: [#4711](https://github.com/emdash-cms/emdash/pull/4711)

Fixes CLI dev authentication creating `dev@emdash.local` before first-run setup and blocking the setup wizard with “Admin user already exists”. Dev authentication now requires completed setup; finish the wizard first or explicitly skip it under `astro dev` with `/_emdash/api/setup/dev-bypass?content=0`.

If an earlier version has already left your development site blocked by this error, opening `/_emdash/api/setup/dev-bypass?content=0` under `astro dev` completes setup using the existing dev account without adding sample content, bylines, or taxonomy terms. It still applies the seed's schema and structure. This skips the wizard rather than replacing the dev account with a personal account.

### Change 309

Applies to: `emdash@1.5.0` (patch)

Source: [#4699](https://github.com/emdash-cms/emdash/pull/4699)

Fixes WordPress import URL rewriting skipping Portable Text images and links on PostgreSQL. Also handles image and file fields returned as parsed JSON, while preserving existing behavior for text-backed media fields.

### Change 310

Applies to: `emdash@1.5.0` (patch)

Source: [#4526](https://github.com/emdash-cms/emdash/pull/4526)

Fixes passkey login returning “Not authenticated” before the browser can request a passkey when middleware adds trailing slashes to API URLs. Public API routes, including login options and health checks, now accept either spelling while keeping private routes protected and preserving CSRF checks.

### Change 311

Applies to: `emdash@1.5.0` (patch)

Source: [#4482](https://github.com/emdash-cms/emdash/pull/4482)

Fixes stylesheets imported by a plugin's `adminEntry` appearing on public pages in production builds. Plugin admin styles now load with the admin app without adding render-blocking stylesheet requests for public visitors.

### Change 312

Applies to: `emdash@1.5.0` (patch)

Source: [#4358](https://github.com/emdash-cms/emdash/pull/4358)

Fixes config-declared sandboxed plugins, including those running with `sandbox: false`, skipping `plugin:install` and `plugin:activate` on first boot. These hooks now run for plugins without a recorded state, including on the first start after upgrading, so activation hooks can set up recurring tasks without an admin disable/re-enable cycle.

If a sandbox stops before setup finishes, `plugin:install` can run again on the next boot. Make install hooks safe to repeat when settings or plugin data already exist.

`createPluginRuntimeTestHost()` also runs install → activate when creating a host, before test fixtures are added. A failure in the plugin's own lifecycle hook disables it in the test host, so later actions will not invoke its hooks. Tests that explicitly call `actions.plugin.activate()` should account for the initial activation.

#### What should I do?

Make install hooks set only missing values. If a plugin hook failed, fix the hook and re-enable the plugin from the Plugins page to run `plugin:activate` again.

### Change 313

Applies to: `emdash@1.5.0` (patch)

Source: [#4398](https://github.com/emdash-cms/emdash/pull/4398)

Fixes `/_emdash/api/search` silently returning no results on Node.js builds whose SQLite lacks FTS5. Search and suggestion requests return `503 SEARCH_UNAVAILABLE` with an explanation; enabling or rebuilding search reports the same cause. MCP search errors also use the `SEARCH_UNAVAILABLE` code. Programmatic search functions throw the exported `SearchUnavailableError`. Server-rendered search pages that do not catch it return an error until FTS5 is available. Catch this error to display an unavailable message. After switching to a build with FTS5 support, enable search for any collections whose setup failed.

### Change 314

Applies to: `emdash@1.5.0` (patch)

Source: [#4415](https://github.com/emdash-cms/emdash/pull/4415)

Fixes content previews after a saved slug change to open and render the draft at its new slug, without changing the published URL until publication.

### Change 315

Applies to: `emdash@1.5.0` (patch)

Source: [#4662](https://github.com/emdash-cms/emdash/pull/4662)

Fixes Portable Text type exports from `emdash/ui` so TypeScript consumers can resolve the types and reject invalid values such as a number assigned to `PortableTextBlock`.

The `<PortableText>` component's props are now type-checked too, so invalid `value`, `components`, or `listNestingMode` arguments may report errors after upgrading. Undefined content remains supported and renders as empty content.

### Change 316

Applies to: `emdash@1.5.0` (patch)

Source: [#4702](https://github.com/emdash-cms/emdash/pull/4702)

Fixes plugin route handlers receiving `null` client IP and geo metadata on Cloudflare when invoked through MCP tools, content editor panels, or editor actions.

### Change 317

Applies to: `emdash@1.5.0` (patch)

Source: [#4660](https://github.com/emdash-cms/emdash/pull/4660)

Fixes `emdash/ui`, `emdash/ui/search`, `emdash/ui/comments`, and `emdash/ui/webmcp-search` imports so TypeScript uses package declarations instead of checking EmDash source under your project's compiler settings, including when using Astro's TypeScript content mapper. Astro continues to compile the components from source when building your site.

Plain `tsc` now checks component props, including required props and `Blocks` renderer types. Calls that previously relied on loosely typed `.astro` imports may report invalid props after upgrading.

### Change 318

Applies to: `emdash@1.5.0` (patch)

Source: [#4632](https://github.com/emdash-cms/emdash/pull/4632)

Updates `portableTextToProsemirror` so a video block's unset `provider`, `width` and `height` attributes are `null`, as in the admin editor, instead of `undefined`.

### Change 319

Applies to: `emdash@1.5.0` (patch)

Source: [#4277](https://github.com/emdash-cms/emdash/pull/4277)

Fixes `ctx.kv` values disappearing when a plugin with the same ID moves between `plugins: []` and `sandboxed: []`. **This storage migration requires a coordinated upgrade; it cannot be deployed as a rolling upgrade.**

Both sandbox runners share the in-process KV store. A database migration copies existing non-`settings:` sandbox values and revisions without overwriting in-process values, warns about conflicting plugin IDs and keys, and retains the original sandbox rows for recovery. Uninstalling a marketplace or registry plugin with data deletion removes its shared KV values and settings; failed-install rollback preserves existing data, including partial writes made by an installation hook before it fails. Plugin-test KV fixtures and inspection use the shared store; use the settings inspection API for `settings:` keys.

#### What should I do?

1. Back up the database.
2. Stop all application instances and plugin jobs that write to it.
3. Upgrade `emdash` and your sandbox runner together, then build the site without starting it.
4. Run `pnpm emdash migrate` against the reviewed database target.
5. Resolve conflicting KV copies before plugins can write again.
6. Start or deploy the upgraded site.

Do not rely on default `auto` migrations for this upgrade: they start plugins immediately after migrating, leaving no conflict-review window. Mixed package versions are not automatically rejected. See the [plugin upgrade guide](https://docs.emdashcms.com/plugins/upgrading-sites/#plugin-kv-storage-when-changing-execution-mode) for target selection, recovery queries, and rollback instructions. Downgrading packages alone hides post-upgrade KV writes; restoring the pre-upgrade database backup discards all site changes made since it was taken.

### Change 320

Applies to: `emdash@1.5.0` (patch)

Source: [#4709](https://github.com/emdash-cms/emdash/pull/4709)

Fixes WordPress WXR and plugin imports discarding dates on posts imported as drafts. Publishing those posts now keeps the imported date and date-based permalink. This also applies to genuine WordPress drafts with a source date, including the local-date fallback, rather than dating them at first publication in EmDash. Posts scheduled for a future date still get their publication date from the final schedule. WordPress missed schedules remain drafts and keep their past source date when published.

### Change 321

Applies to: `emdash@1.5.0` (patch)

Source: [#4604](https://github.com/emdash-cms/emdash/pull/4604)

Fixes the Categories, Tags, Recent Posts and Archives widgets showing visitors the default language on translated pages. They now list the terms, posts and months of the page's own locale, as signed-in editors already saw, and link under that locale, such as `/en/category/news`, `/en/archives/2025/01` and `/en/posts/museum-news`. A Recent Posts `urlTemplate` gets the locale prefix too, after Astro's `base` when the template starts with it, unless the template already has the prefix.

Recent Posts links to translated posts change from `/posts/en/museum-news` to `/en/posts/museum-news`, the shape Astro's locale routing and the EmDash templates use.

### Change 322

Applies to: `emdash@1.5.0` (patch)

Source: [#3765](https://github.com/emdash-cms/emdash/pull/3765)

Adds the `emdash import wordpress` command that the WordPress migration guide refers to. It converts a WordPress WXR export into JSON files on disk. This release also fixes `emdash --version` and `emdash --help` reporting `v0.0.0` instead of the installed version.

Analyze the export first, review the generated `migration-config.json`, then convert the content:

```sh
npx emdash import wordpress export.xml
npx emdash import wordpress export.xml --execute
```

Converted entries, a redirect map, downloaded attachments, and a progress file are written to `./wordpress-import` unless you pass `--output-dir`. After an interruption, run the command again with `--resume` to skip entries and attachments that were already converted. The analysis step does not overwrite an existing `migration-config.json` unless you pass `--force`. Attachments keep their path below `wp-content/uploads` inside the media directory, and scheduled WordPress posts are converted with the status `scheduled` and a `scheduledAt` date. `--skip-media` leaves attachments out, and `--dry-run` reports the files a step would write. The command does not write to an EmDash database; the admin importer remains the way to import WordPress content into a site.

### Change 323

Applies to: `emdash@1.5.0` (patch)

Source: [#4601](https://github.com/emdash-cms/emdash/pull/4601)

Fixes WordPress WXR file imports creating a new guest byline for the same author every 30 posts. An author who is not mapped to a user now gets one byline for the whole file import, so their posts are no longer split between `author`, `author-2`, `author-3` and so on. Imports through the WordPress plugin connector (EmDash Exporter) are not yet covered by this fix.

### Change 324

Applies to: `emdash@1.5.0` (patch)

Source: [#4592](https://github.com/emdash-cms/emdash/pull/4592)

Fixes WordPress menu links to custom post type entries disappearing from the site after an import through the EmDash Exporter plugin. Imported menu items now link to the collection the content was imported into.

#### What should I do?

Menus imported before this release are not repaired. Links to post types with a hyphen in their name, such as `team-member`, and to post types the import renames, such as `event`, `faq` and `testimonial`, can be missing from the site, together with their submenu items. If you imported through the exporter API (`/_emdash/api/import/wordpress-plugin/execute`) with your own `postTypeMappings`, links to any post type you mapped to a different collection can be missing too, `post` and `page` included.

In the menu editor, an affected link's badge names a collection your content isn't in, such as `team-member` instead of `team_member`. Add each affected link again with **Add Content**. Deleting a link also deletes its submenu items, so first make the new link the **Parent** of the old link's submenu items. Then delete the old link.

### Change 325

Applies to: `emdash@1.5.0` (patch)

Source: [#4666](https://github.com/emdash-cms/emdash/pull/4666)

Fixes WordPress export file (WXR) imports leaving out menus. The admin said the WXR path imports menus, but the import created none, and the review screen didn't list them. The review screen now lists a file's menus by their names in WordPress, with the switch that exporter imports already have, and the import creates them with their nesting and with links to the imported pages and posts. An item without its own label shows the linked entry's title, as in WordPress. On a site translated with Polylang or WPML, each menu takes the language of the pages it links to. An item that links to a post type archive links to the archive of the collection that the post type was imported into. Items that link to a category or tag archive, to content the import left out, or to one of several pages that share a slug in the same collection and language are skipped and counted in the import result. So is a Polylang language switcher, which only Polylang can turn into language links. A menu that already exists under the same name and language is left as it is.

## Agent skills

The updater ran:

```sh
npx --yes skills@1.7.0 add emdash-cms/skills -y
```

Use the refreshed `upgrading-emdash` skill for this work order. If the skills command reported a conflict or failure, resolve that before continuing.

## Core database migrations

Installed EmDash changed from `1.4.0` to `1.8.0`.

The target package adds these core migrations:

- `092_plugin_kv_options`
- `093_menu_item_orphans`
- `094_media_usage_file_url_reindex`
- `095_plugin_storage_unique_scope`
- `096_revision_kind_and_editors`
- `097_room_storage`
- `098_user_last_login`
- `099_editorial_comments`
- `100_options_prefix_index`
- `101_verify_setup_owner_email`
- `102_comments_content_order_index`

Do not apply migrations until the application changes compile and the target build has generated `.emdash/migrations.json`. Before starting or deploying the upgraded build, follow [Backups and recovery](https://docs.emdashcms.com/guides/backups/) to create a restorable database backup, back up media storage separately, and retain the `EMDASH_ENCRYPTION_KEY` rotation list. A JSON backup is not a recovery point. Apply migrations from the same build artifact that will be deployed.

Build the upgraded project and inspect the exact database target:

```sh
npm run build
npm exec -- emdash migrate --status
```

After a human has reviewed the target and backup, apply pending migrations:

```sh
npm exec -- emdash migrate
```

The command shows the target and asks for confirmation. In a non-interactive shell, add `--expected-target-fingerprint` with the target fingerprint that the status command printed for the reviewed database.

Deploy the same build artifact with the project's deployment workflow, without rebuilding it. On Cloudflare Workers, run `npm exec -- cf deploy --prebuilt` (or `npm exec -- wrangler deploy` on `@astrojs/cloudflare` 14).

Verify the deployed database against that artifact:

```sh
npm exec -- emdash migrate --check
```

Do not run migration `down()` functions or delete migration records to roll back. Restore the matching pre-migration database, media, keys, and application artifact together if recovery is required.

## Verification

1. Assess every release entry above and make the project changes it requires.
2. Run the project's format, tests, typecheck, and build commands.
3. Inspect the migration target and pending names before applying them.
4. Verify the public site, admin sign-in, content editing, media reads, and encrypted plugin settings after deployment.
