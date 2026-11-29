import { describe, expect, it } from "vitest";
import authLogo from "../assets/evolution-os-logo-clean.png.asset.json";
import { resolveAuthLogoUrl } from "./auth-logo";

describe("auth logo origin", () => {
  it("uses the working asset origin on evolution.us.com", () => {
    expect(resolveAuthLogoUrl(authLogo.url, "evolution.us.com")).toBe(
      "https://evolutions.enterprises/__l5e/assets-v1/492d3906-69f5-4eaa-8438-0aeb7c365210/evolution-os-logo-clean.png",
    );
  });

  it.each(["evolutions.enterprises", "localhost", "id-preview--95a31cbb-f2ab-45b8-9001-8c3d7d5893e9.lovable.app", "www.evolution.us.com", "evolution.us.com.example.org", ""])(
    "keeps the local asset URL on %s",
    (hostname) => {
      expect(resolveAuthLogoUrl(authLogo.url, hostname)).toBe(authLogo.url);
    },
  );
});