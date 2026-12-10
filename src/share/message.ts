import { formatDate } from "../domain/validation";
import type { SharePayloadV1 } from "./shareLink";

export const LONG_LINK_CHARS = 2000;

/** Full result as plain text ("Copy message"). Link omitted when null (local-only). */
export function buildMessage(p: SharePayloadV1, link: string | null): string {
  const lines = [
    `🎅 Secret Santa: ${p.e}`,
    "",
    `Hi ${p.g}! You're the Secret Santa for… ${p.r}!`,
    p.b ? `Budget: ${p.b}` : null,
    p.d ? `Gift exchange: ${formatDate(p.d)}` : null,
    p.w ? `${p.r}'s wishlist: ${p.w}` : null,
    "",
    link ? `Open your reveal: ${link}` : null,
    "Keep it secret! 🤫",
  ];
  return lines
    .filter((l): l is string => l !== null)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

/** Email with only a greeting and the secret link, never the result (FR-026b). */
export function buildMailto(email: string, p: SharePayloadV1, link: string): string {
  const subject = `Your Secret Santa for ${p.e}`;
  const body = `Hi ${p.g}! Open your Secret Santa reveal: ${link}`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function isLongLink(link: string): boolean {
  return link.length > LONG_LINK_CHARS;
}
