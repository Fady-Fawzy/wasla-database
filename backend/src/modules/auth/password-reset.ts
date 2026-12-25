import { createHmac, timingSafeEqual } from "node:crypto";
import type { EmailMessage } from "../../shared/email/mailer.js";

/*
 * Reset links need no table. A token is `userId.expires.signature`, signed with the server's secret and the
 * account's current password hash. Setting a new password changes the hash, so a used link stops working,
 * and so does every other link sent before it.
 */

/** One email per account in each window: asking again inside it produces the same link and the same email. */
export const RESET_WINDOW_MS = 5 * 60 * 1000;
/** A link works for 30 to 35 minutes, depending on when in the window it was asked for. */
const LIFETIME_WINDOWS = 7;

export interface ResetToken {
  userId: number;
  expiresAt: number;
  signature: string;
}

function sign(userId: number, expiresAt: number, passwordHash: string, secret: string): string {
  return createHmac("sha256", secret).update(`wasla:password-reset:${userId}:${expiresAt}:${passwordHash}`, "utf8").digest("base64url");
}

export function issueResetToken(userId: number, passwordHash: string, secret: string, now = Date.now()): string {
  const expiresAt = (Math.floor(now / RESET_WINDOW_MS) + LIFETIME_WINDOWS) * RESET_WINDOW_MS;
  return `${userId}.${expiresAt.toString(36)}.${sign(userId, expiresAt, passwordHash, secret)}`;
}

/** Reads the parts of a token without trusting them; null when it isn't shaped like ours. */
export function parseResetToken(token: string): ResetToken | null {
  const match = /^([1-9]\d{0,9})\.([0-9a-z]{6,12})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return null;
  return { userId: Number(match[1]), expiresAt: parseInt(match[2]!, 36), signature: match[3]! };
}

export function isResetTokenValid(token: ResetToken, passwordHash: string, secret: string, now = Date.now()): boolean {
  const expected = Buffer.from(sign(token.userId, token.expiresAt, passwordHash, secret));
  const actual = Buffer.from(token.signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected) && token.expiresAt > now;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function resetEmail(account: { name: string; email: string }, token: string, siteOrigin: string): EmailMessage {
  const link = `${siteOrigin}/auth/reset-password?token=${encodeURIComponent(token)}`;
  const name = escapeHtml(account.name);
  return {
    to: account.email,
    subject: "Reset your WASLA password",
    // Same window, same link, same key: one email. The site is part of it because it changes the link.
    idempotencyKey: `password-reset/${new URL(siteOrigin).host}/${token}`,
    text: `Hello ${account.name},

Someone asked to reset the password of your WASLA account. To choose a new password, open this link within 30 minutes:

${link}

The link works once. If you didn't ask for this, ignore this email: your password stays the same.

WASLA`,
    html: `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px 12px;background:#f5f2eb;font-family:'Segoe UI',Arial,sans-serif;color:#253137">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fffdf8;border:1px solid #d8d1c5;border-top:4px solid #ce8968;border-radius:12px"><tr><td style="padding:28px">
<p style="margin:0 0 20px;font-size:18px;font-weight:700;letter-spacing:.04em">WASLA</p>
<h1 style="margin:0 0 12px;font-size:22px">Reset your password</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6">Hello ${name}, someone asked to reset the password of your WASLA account. Use this button within 30 minutes to choose a new one.</p>
<p style="margin:0 0 20px"><a href="${link}" style="display:inline-block;padding:13px 22px;border-radius:9px;background:#9a4128;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none">Choose a new password</a></p>
<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#5d5a52">The link works once. If you didn't ask for this, ignore this email: your password stays the same.</p>
<p style="margin:0;font-size:12px;line-height:1.6;color:#5d5a52;word-break:break-all">If the button doesn't work, open: ${link}</p>
</td></tr></table></td></tr></table></body></html>`,
  };
}
