export const PUBLIC_APP_ORIGIN = "https://certichain-ai.lovable.app";

export function certificateVerificationUrl(code: string) {
  return `${PUBLIC_APP_ORIGIN}/verify/${encodeURIComponent(code)}`;
}

/** Accept certificate IDs or verification URLs only, never arbitrary navigation. */
export function certificateCodeFromQr(value: string): string | null {
  const trimmed = value.trim();
  const pattern = /^CC-\d{4}-[A-Z0-9]{6,8}$/i;
  if (pattern.test(trimmed)) return trimmed.toUpperCase();
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const match = url.pathname.match(/^\/verify\/(CC-\d{4}-[A-Z0-9]{6,8})\/?$/i);
    return match?.[1]?.toUpperCase() ?? null;
  } catch {
    return null;
  }
}
