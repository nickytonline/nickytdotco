import { Input } from "@cloudflare/kumo/components/input";
import { useState } from "react";
import { getGuestAvatarUrl } from "./guest-avatar.ts";

interface AvatarUrlFieldProps {
  id: string;
  label: string;
  value?: string | null;
  onChange: (value: string) => void;
  required?: boolean;
}

function AvatarUrlField({
  id,
  label,
  value,
  onChange,
  required,
}: AvatarUrlFieldProps) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const text = value ?? "";
  // The same check the site uses, so the preview matches the guest page.
  const avatarUrl = getGuestAvatarUrl(text);
  const failed = avatarUrl !== undefined && avatarUrl === failedUrl;

  let error: string | undefined;

  if (failed) {
    error = "This image didn't load. The site will show the default avatar.";
  } else if (text.trim() && !avatarUrl) {
    error =
      "The site can't use images from this address, so it will show the default avatar.";
  }

  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <Input
          id={id}
          label={label}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          required={required}
          placeholder="https://avatars.githubusercontent.com/u/…"
          error={error}
        />
      </div>
      {avatarUrl && !failed && (
        <img
          src={avatarUrl}
          alt="Avatar preview"
          width={64}
          height={64}
          onError={() => setFailedUrl(avatarUrl)}
          style={{ borderRadius: 8, height: 64, objectFit: "cover", width: 64 }}
        />
      )}
    </div>
  );
}

export const fields = { "avatar-url": AvatarUrlField };
