import { Buffer } from "node:buffer";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import headingFont from "@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff?inline";
import extendedHeadingFont from "@fontsource/barlow-condensed/files/barlow-condensed-latin-ext-800-normal.woff?inline";
import vietnameseHeadingFont from "@fontsource/barlow-condensed/files/barlow-condensed-vietnamese-800-normal.woff?inline";
import wordmarkFont from "@fontsource/russo-one/files/russo-one-latin-400-normal.woff?inline";
import stylesheet from "../styles/global.css?raw";
import portrait from "../assets/social-portrait.jpg?inline";
import { SOCIAL_IMAGE_HEIGHT, SOCIAL_IMAGE_WIDTH } from "../utils/social-image";

// Read the light-theme tokens directly so the cards follow the site's palette.
function color(token: string): string {
  const value = stylesheet.match(
    new RegExp(`--${token}:\\s*(#[\\da-f]+);`, "i")
  )?.[1];

  if (!value) throw new Error(`Missing social card color token: ${token}`);

  return value;
}

const palette = {
  background: color("background"),
  foreground: color("foreground"),
  brand: color("brand"),
  spark: color("spark"),
  gold: color("stripe-gold"),
  pink: color("stripe-pink"),
  teal: color("stripe-teal"),
};

function fontBuffer(dataUrl: string): Buffer {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
}

const fonts = [
  {
    name: "Barlow Condensed",
    data: fontBuffer(headingFont),
    weight: 800 as const,
  },
  { name: "Russo One", data: fontBuffer(wordmarkFont), weight: 400 as const },
  {
    name: "Barlow Condensed Extended",
    data: fontBuffer(extendedHeadingFont),
    weight: 800 as const,
  },
  {
    name: "Barlow Condensed Vietnamese",
    data: fontBuffer(vietnameseHeadingFont),
    weight: 800 as const,
  },
];

export async function layoutSocialCard(title: string, section: string) {
  // Measure real glyphs, not character counts: WWW and iii need different space.
  // Shrink until the complete headline fits, rather than clipping long titles.
  for (let fontSize = 112; fontSize >= 24; fontSize -= 8) {
    let titleHeight = 0;
    let titleWidth = 0;

    const svg = await satori(
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          boxSizing: "border-box",
          width: "100%",
          height: "100%",
          background: palette.background,
          color: palette.foreground,
          fontFamily:
            "Barlow Condensed, Barlow Condensed Extended, Barlow Condensed Vietnamese",
          fontWeight: 800,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 56,
            top: 36,
            right: 56,
            display: "flex",
            alignItems: "center",
            gap: 36,
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "Russo One",
              fontWeight: 400,
              fontSize: 60,
              letterSpacing: -2,
              transform: "skewX(-10deg)",
              flexShrink: 0,
            }}
          >
            nickyt<span style={{ color: palette.spark }}>.</span>co
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              height: 30,
              transform: "skewX(-18deg)",
            }}
          >
            {[palette.gold, palette.pink, palette.teal].map((stripe) => (
              <div
                key={stripe}
                style={{ height: 10, width: "100%", background: stripe }}
              />
            ))}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            top: 133,
            left: 56,
            right: 56,
            height: 46,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: `2px solid ${palette.foreground}`,
            borderBottom: `2px solid ${palette.foreground}`,
            color: palette.brand,
            fontSize: 25,
            letterSpacing: 2,
            textTransform: "uppercase",
          }}
        >
          <span>{section}</span>
          <span style={{ color: palette.foreground, letterSpacing: 1 }}>
            Learn. Build. Share.
          </span>
        </div>
        <div
          style={{
            display: "flex",
            position: "absolute",
            top: 203,
            left: 56,
            width: 700,
            height: 314,
            alignItems: "center",
          }}
        >
          <div
            id="card-title"
            style={{
              width: "100%",
              flexShrink: 0,
              fontSize,
              lineHeight: 0.98,
              letterSpacing: -1.5,
              wordBreak: "break-word",
              textWrap: "balance",
              textTransform: "uppercase",
            }}
          >
            {title}
          </div>
        </div>
        {[palette.teal, palette.pink, palette.gold].map((stripe, index) => (
          <div
            key={stripe}
            style={{
              position: "absolute",
              left: 800 + (3 - index) * 9,
              top: 208 + (3 - index) * 9,
              width: 304,
              height: 304,
              background: stripe,
            }}
          />
        ))}
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: 800,
            top: 208,
            padding: 5,
            border: `2px solid ${palette.foreground}`,
            background: palette.background,
          }}
        >
          <img src={portrait} width={290} height={290} alt="" />
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            width: "100%",
            height: 70,
            background: palette.foreground,
            color: palette.background,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 56px",
            boxSizing: "border-box",
            fontSize: 28,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ width: 10, height: 10, background: palette.pink }} />
            <span style={{ textTransform: "uppercase", letterSpacing: 1.5 }}>
              Nick Taylor
            </span>
          </div>
          <span style={{ color: palette.gold }}>@nickytonline</span>
        </div>
      </div>,
      {
        width: SOCIAL_IMAGE_WIDTH,
        height: SOCIAL_IMAGE_HEIGHT,
        fonts,
        loadAdditionalAsset() {
          // Unsupported scripts/emoji use the branded fallback instead of a
          // card with missing glyphs. Never fetch fonts from request input.
          throw new Error("Social card contains unsupported characters");
        },
        onNodeDetected(node) {
          if (node.props.id === "card-title") {
            titleHeight = node.height;
            titleWidth = node.width;
          }
        },
        onStyleError(error) {
          throw error;
        },
      }
    );

    if (titleHeight > 0 && titleHeight <= 314 && titleWidth <= 700) {
      return { svg, fontSize, titleHeight, titleWidth };
    }
  }

  throw new Error("Social card title did not fit");
}

export async function renderSocialCard(
  title: string,
  section: string
): Promise<Uint8Array<ArrayBuffer>> {
  const { svg } = await layoutSocialCard(title, section);

  // Font outlines are embedded by Satori; no system fonts or network requests.
  return new Uint8Array(
    new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
  );
}
