// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fields } from "./guest-avatar-plugin-admin";

const AvatarUrlField = fields["avatar-url"];
const GITHUB_URL = "https://avatars.githubusercontent.com/u/12433465?v=4";

function renderField(value: string | null, onChange = vi.fn()) {
  return render(
    <AvatarUrlField
      id="avatar"
      label="Avatar URL"
      value={value}
      onChange={onChange}
    />
  );
}

afterEach(cleanup);

describe("AvatarUrlField", () => {
  it("previews the avatar beside its URL", () => {
    renderField(GITHUB_URL);

    expect(screen.getByRole("textbox")).toHaveProperty("value", GITHUB_URL);
    expect(screen.getByAltText("Avatar preview").getAttribute("src")).toBe(
      GITHUB_URL
    );
  });

  it("reports edits as text", () => {
    const onChange = vi.fn();

    renderField("", onChange);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: GITHUB_URL },
    });

    expect(onChange).toHaveBeenCalledWith(GITHUB_URL);
  });

  it("shows only the input when the field is empty", () => {
    renderField(null);

    expect(screen.queryByAltText("Avatar preview")).toBeNull();
    expect(screen.queryByText(/default avatar/)).toBeNull();
  });

  it("explains a host the site does not load", () => {
    renderField("https://media.licdn.com/a.jpg");

    expect(screen.queryByAltText("Avatar preview")).toBeNull();
    expect(screen.getByText(/can't use images/)).toBeTruthy();
  });

  it("explains an image that fails to load", () => {
    renderField(GITHUB_URL);
    fireEvent.error(screen.getByAltText("Avatar preview"));

    expect(screen.queryByAltText("Avatar preview")).toBeNull();
    expect(screen.getByText(/didn't load/)).toBeTruthy();
  });
});
