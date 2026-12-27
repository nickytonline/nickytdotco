import { definePlugin } from "emdash";
import { fileURLToPath } from "node:url";

const id = "nickyt-guest-avatar";
const version = "0.1.0";

const adminEntry = fileURLToPath(
  new URL("./guest-avatar-plugin-admin.tsx", import.meta.url)
);

/**
 * Native EmDash plugin. Shows the avatar beside the URL input in the admin.
 * The `avatar_url` field on `guests` selects it in the EmDash database with
 * `widget: "nickyt-guest-avatar:avatar-url"`.
 */
export function guestAvatarPlugin() {
  return {
    id,
    version,
    format: "native" as const,
    entrypoint: fileURLToPath(
      new URL("./guest-avatar-plugin-entry.ts", import.meta.url)
    ),
    adminEntry,
  };
}

export function createPlugin() {
  return definePlugin({
    id,
    version,
    admin: { entry: adminEntry },
  });
}
