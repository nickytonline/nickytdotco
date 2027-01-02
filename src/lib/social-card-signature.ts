import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

/** Canonical, domain-separated payload; never sign raw query-string ordering. */
function payload(parameters: URLSearchParams): string {
  return JSON.stringify([
    "nickyt.co/og.png:hmac-sha512:v1",
    parameters.get("v") ?? "",
    parameters.get("title") ?? "",
    parameters.get("section") ?? "",
  ]);
}

export function signSocialImage(
  parameters: URLSearchParams,
  secret: string
): string {
  if (!/^[a-f\d]{128}$/i.test(secret)) {
    throw new Error(
      "OG_IMAGE_SIGNING_SECRET must be 64 random bytes encoded as 128 hex characters"
    );
  }

  // Decode the 512-bit key material; retain the complete 512-bit MAC.
  return createHmac("sha512", Buffer.from(secret, "hex"))
    .update(payload(parameters))
    .digest("hex");
}

export function verifySocialImage(
  parameters: URLSearchParams,
  secret: string
): boolean {
  for (const key of ["v", "title", "section", "sig"]) {
    if (parameters.getAll(key).length !== 1 || !parameters.get(key)) {
      return false;
    }
  }

  const signature = parameters.get("sig") ?? "";

  // Reject malformed/short tags before a constant-time comparison of equal-sized buffers.
  if (!/^[a-f\d]{128}$/.test(signature)) return false;

  const expected = signSocialImage(parameters, secret);

  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(expected, "hex")
  );
}
