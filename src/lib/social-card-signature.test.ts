import { describe, expect, it } from "vitest";
import { signSocialImage, verifySocialImage } from "./social-card-signature";

const secret = "0b".repeat(64);

function signedParameters(): URLSearchParams {
  const parameters = new URLSearchParams({
    v: "2",
    title: "Hello",
    section: "Blog",
  });

  parameters.set("sig", signSocialImage(parameters, secret));

  return parameters;
}

describe("social card signatures", () => {
  it("matches an independently generated OpenSSL HMAC-SHA-512 vector", () => {
    // openssl dgst -sha512 -mac HMAC -macopt hexkey:<64 bytes of 0b>
    // Payload: ["nickyt.co/og.png:hmac-sha512:v1","2","Hello","Blog"]
    expect(signedParameters().get("sig")).toBe(
      "5f889bca0a63fb185c84f90fce145a8313ca586bc918de6af57cdfb2d7c057f7dbee293acdb210a0d8d6e7684f4858a5484a80f4a8a58f8d4195ce88ae2be6f1"
    );
  });

  it("accepts equivalent parameter orderings and URL encodings", () => {
    const parameters = signedParameters();
    const reordered = new URLSearchParams([...parameters.entries()].reverse());

    expect(verifySocialImage(reordered, secret)).toBe(true);
    expect(
      verifySocialImage(
        new URLSearchParams(parameters.toString().replace("Hello", "%48ello")),
        secret
      )
    ).toBe(true);
  });

  it.each(["title", "section", "v"])(
    "rejects changes to the signed %s",
    (key) => {
      const parameters = signedParameters();
      parameters.set(key, "changed");

      expect(verifySocialImage(parameters, secret)).toBe(false);
    }
  );

  it.each(["title", "section", "v", "sig"])(
    "rejects missing or duplicate %s",
    (key) => {
      const missing = signedParameters();
      missing.delete(key);
      const duplicate = signedParameters();
      duplicate.append(key, duplicate.get(key)!);

      expect(verifySocialImage(missing, secret)).toBe(false);
      expect(verifySocialImage(duplicate, secret)).toBe(false);
    }
  );

  it.each(["", "ab", "z".repeat(128), "ab".repeat(63), "ab".repeat(65)])(
    "rejects malformed and truncated signatures",
    (signature) => {
      const parameters = signedParameters();
      parameters.set("sig", signature);

      expect(verifySocialImage(parameters, secret)).toBe(false);
    }
  );

  it("rejects a signature made with another key", () => {
    expect(verifySocialImage(signedParameters(), "cd".repeat(64))).toBe(false);
  });

  it.each(["", "not-a-secret", "ab".repeat(32), "z".repeat(128)])(
    "refuses invalid signing key material",
    (key) => {
      expect(() => signSocialImage(new URLSearchParams(), key)).toThrow(
        "64 random bytes"
      );
    }
  );
});
