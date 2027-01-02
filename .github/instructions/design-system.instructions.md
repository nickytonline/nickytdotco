---
applyTo: "src/**/*.{astro,tsx,ts,js,css}"
description: "Use when authoring UI, Tailwind classes, CSS, colors, dark mode states, or design-system tokens in nickytdotco."
---

# Design System Authoring

Use Tailwind utilities for layout, spacing, typography, responsive behavior, and state. Route color decisions through the project tokens in `src/styles/global.css`.

Compare the [light homepage](../../docs/design/home-light.jpg), [dark archive](../../docs/design/archive-dark.jpg) and [Windows 95 homepage](../../docs/design/windows95.jpg) when reviewing shared components.

Check mobile layouts across all three themes on [Projects](../../docs/design/projects-themes.jpg), [Newsletter](../../docs/design/newsletter-themes.jpg) and [Socials](../../docs/design/socials-themes.jpg).

## Decoration and motion

Start with typography, spacing and alignment. Before adding a visual accent or animation, ask what readers would lose without it.

- Desktop navigation underlines the current page. The mobile menu marks it with a soft fill and a leading stripe. Hover, press and keyboard focus invert the whole link.
- A pressed button confirms input. When readers prefer reduced motion, show the pressed state without animating the transition.
- The paired sparkles help readers scan for year headings in a long archive. Keep individual entries quiet so those markers stand out.

## Type and layout

The working examples are the homepage, About and a blog post. Check these together when changing the scale.

| Role               | Use                                                          | Purpose                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page frame         | `--page-width` and `--page-type` on the site header and main | The 41em frame becomes 44em at 64rem, including gutters. Using em keeps the frame stable while fonts load.                                                                      |
| Body               | `font-sans` (system UI), `text-copy`                         | The 1rem base grows to 1.125rem on desktop and scales up to 1.375rem with 1.6 line height. Keep browser text preferences intact.                                                |
| Reading width      | `max-w-reading` from `--reading-width`                       | Allow 35em for continuous prose. Let code, images and content lists use the page frame.                                                                                         |
| Display            | `font-heading` (Barlow Condensed 800)                        | Use for page titles, navigation, featured projects and major sections. Keep smaller entries in the system font with `text-card-title`. Reserve Russo One for the wordmark.      |
| Actions            | Button or `.cta inline-flex` with `text-action`              | Use `bg-brand-solid text-brand-foreground` for the primary action and `border border-border text-foreground` for a secondary action. Use underlined links for topic navigation. |
| Supporting details | `text-sm` or `text-base` with `text-muted-foreground`        | Keep credentials and metadata subordinate and legible.                                                                                                                          |

The shared stylesheet embeds the two Latin WOFF2 display faces. Keep the name and handle on the homepage at the same size and baseline. Use weight and the link colour to distinguish them.

Social cards use the same light-theme palette, Barlow Condensed headings and skewed Russo One wordmark in `src/lib/social-card.tsx`. The 1200×630 template reads its colours from `global.css` and bundles WOFF fonts for server-side rendering. Keep the title prominent, with a subordinate section label, “Learn. Build. Share.” strapline and author footer. Use the stacked gold/pink/teal masthead stripes and the retro-lab portrait with its matching offset frame for site identity. Measure and balance headline text so short and long titles fit the same frame.

Test narrow screens, 200% zoom, desktop and wide windows. Check line breaks and layout shifts on a cold load. Check controls by keyboard in all themes. Add ornament only when it reinforces identity or helps orientation.

## Responsive components

Use viewport breakpoints for page layout, navigation and the overall type scale. Use Tailwind container queries when the available width of a component determines what fits.

- Talk, guide and post cards set `@container` on the article. At `@xl` (36rem) there is room for a 10rem thumbnail, a 1.5rem gap and at least 24.5rem of text. At `@3xl` (48rem) the gap grows to 2rem.
- Use `.card-thumbnail` for talk, guide and post previews, including archive links and placeholders. The thin foreground border and nearly square corners echo the portrait. Reserve the three coloured layers for the portrait itself.
- Homepage project links pair a pixel illustration with the title, description and action. The illustration scales with the width of the article, from 4rem to 6.75rem.
- The mobile menu uses two columns when the navigation has at least 13em of space at the menu font size. Below that, use one column to keep long labels readable.
- Talk and guide metadata use the nearest container, the text column. At `@md` (28rem) the source and date share a row. Below that they stack without a separator.
- Check a narrow card in a desktop window as well as on mobile. Keep the default stacked layout usable without queries.

## Topic links

Use `Tag.astro` for topic links. Match the `rounded-xs` corners of the thumbnails and keep a small decorative hash. Use Barlow Condensed and `border-foreground` for featured topics. Dense lists use system UI, a quieter `border-border` outline and separated counts. Keep the surface clear until hover or focus, then use `border-brand` and `bg-brand-soft`. Windows 95 retains its native bevel.

## Color Tokens

Prefer these semantic utilities in UI code:

- Surfaces: `bg-background`, `bg-card`, `bg-popover`, `bg-secondary`, `bg-muted`
- Text: `text-foreground`, `text-card-foreground`, `text-popover-foreground`, `text-secondary-foreground`, `text-muted-foreground`
- Borders and focus: `border-border`, `border-brand`, `border-brand-border`, `ring-brand`, `outline-brand`, `ring-focus-ring`, `outline-focus-ring`
- Decorative accents use `text-spark` and `var(--spark)` for the wordmark dot and headline punctuation.
- The portrait shadows use `--stripe-gold`, `--stripe-pink` and `--stripe-teal` in the same order as the masthead's `--spectrum` gradient.
- The homepage project illustrations use a fixed SVG palette of `--pixel-ink`, `--pixel-shadow`, `--pixel-copper`, `--pixel-gold`, `--pixel-cream`, `--pixel-glass` and `--pixel-rose`. Keep text and controls on the theme tokens.
- Brand accents: `text-brand`, `bg-brand-solid`, `bg-brand-solid-hover`, `bg-brand-soft`, `text-brand-soft-foreground`, `text-brand-foreground`, `decoration-brand`
- Status: `text-destructive`, `bg-destructive/10`, `border-destructive/30`, `bg-warning-soft`, `text-warning-foreground`, `border-warning-border`
- Third-party brands: `text-youtube`, `text-twitch`, `text-github`, `text-x`, `text-linkedin`, `text-devto`, `text-bluesky`, `text-mastodon`
- Language accents: `bg-typescript`, `bg-javascript`, `bg-go`, `bg-blood`

## Rules

- Do not add raw palette color utilities like `text-pink-*`, `bg-rose-*`, `text-gray-*`, `bg-red-*`, or `border-amber-*` for UI styling.
- Do not add arbitrary color utilities like `text-[#...]`, `bg-[#...]`, or `border-[#...]` in source UI. Add a named token in `global.css` instead.
- Avoid one-off dark-mode color overrides when a token already adapts in `.dark` or `.windows95`.
- Themes are exclusive classes on `<html>`: light (no theme class), `.dark`, or `.windows95` (POC). Prefer semantic tokens so all three stay consistent; use `@custom-variant windows95` only when a token is not enough.
- In light and dark mode, use `.header-action` for RSS, Search and Theme. Each unframed 1.25rem icon has a 2.25rem square target, a brand highlight and a visible outline on keyboard focus. Keep the Windows 95 text commands.
- Theme UI is a compact menu in `ThemeToggle.astro`: one trigger showing the active theme, with Light / Dark / Windows 95 options in a `radiogroup` that always opens below the trigger. Light/dark options are individual full circles attached under the trigger; Windows 95 stays same-size square tiles. Use a generic four-pane window glyph for Windows 95 — not the Microsoft Windows logo. The Windows theme taskbar Start control uses an original 2×2 grid of colored squares (`--win-start-nw`, `--win-start-ne`, `--win-start-sw`, `--win-start-se`), not the Microsoft flag logo.
- In `.windows95`, teal `--background` (`--win-desktop`) is the desktop. Header, main, and footer share one silver window (`[data-site-window]`, `min(100% - 1rem, 80rem)`) so the client area matches the title bar instead of staying on the standard page frame. `.prose` stays at 75ch. Do not apply window chrome to in-page `<header>`/`<footer>` blocks (e.g. tag footers). Chrome colors and bevels are the 98.css tokens (`--win-surface`, `--win-highlight`, `--win-light`, `--win-shadow`, `--win-frame`, `--win-navy`, `--win-navy-light`, `--win-link`, `--win-border-raised`, `--win-border-sunken`, `--win-border-window`, `--win-border-field`). The solid navy title bar uses a pixel-font caption and 22×18px minimize, maximize, and close buttons inside 24px square hit areas. Use the 98.css caption glyphs and keep a 2px gap before Close and at the right edge (no Windows logo). RSS, Search, and Theme are menu commands, not caption buttons. The current page is a sunken menu item; hover and focus use the navy highlight. The footer is a status bar; `[data-win-taskbar]` is a Start button with that four-square glyph, the nickyt.co task button, and a clock. Interactive controls (`button`, `summary`, and CTA anchors with `bg-brand-solid` / `bg-secondary` / bordered `inline-flex`) use the raised bevel and a sunken active state — exclude `lite-youtube`'s `.lyt-playbtn` / `.lty-playbtn` so the silver fill does not hide the poster. Navy/black on silver meets AA; do not place `text-brand` or `text-muted-foreground` on teal.
- Windows 95 reserves `--win-taskbar-height` below the site window. In a maximized window the main content expands to put the status bar just above the taskbar on short pages. On long pages the status bar scrolls with the content.
- Use raw CSS color values only inside `global.css` token definitions or third-party integration overrides.
- For hover and focus states, verify contrast in light, dark, and windows95. Prefer inverse token pairs such as `bg-brand-solid text-brand-foreground` and `hover:bg-background hover:text-brand`.
- Keyboard focus uses a visible `--focus-ring` outline on main and header links, calls to action and form fields. Keep the current page underline on desktop and use an inset contrasting outline on mobile menu links. Avoid duplicating outlines on controls that already have a ring. Windows 95 retains its dotted focus treatment.
