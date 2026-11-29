/** Only the affected custom host needs the alternate asset origin. */
export function resolveAuthLogoUrl(assetUrl: string, hostname: string): string {
  return hostname === "evolution.us.com"
    ? new URL(assetUrl, "https://evolutions.enterprises").href
    : assetUrl;
}