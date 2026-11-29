import { describe, expect, it } from "vitest";
import authLogo from "../assets/evolution-os-logo-clean.png.asset.json";
import { AUTH_LOGO_URL } from "./auth-logo";

describe("auth logo url", () => {
  it("is the absolute working asset URL for the uploaded logo", () => {
    expect(AUTH_LOGO_URL).toBe(new URL(authLogo.url, "https://evolutions.enterprises").href);
  });
});
