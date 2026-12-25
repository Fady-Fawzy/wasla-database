import { describe, expect, it } from "vitest";
import { parseEnv } from "../../src/config/env.js";
import { changePasswordBody } from "../../src/modules/auth/auth.schemas.js";
import { isResetTokenValid, issueResetToken, parseResetToken, RESET_WINDOW_MS, resetEmail } from "../../src/modules/auth/password-reset.js";
import { createMailer } from "../../src/shared/email/mailer.js";

describe("password reset links", () => {
  const now = 1_800_000_000_000;
  const token = issueResetToken(7, "hash-1", "secret", now);
  const parsed = parseResetToken(token)!;

  it("works for at least 30 minutes, then expires", () => {
    const minutes = (n: number) => now + n * 60_000;
    expect(isResetTokenValid(parsed, "hash-1", "secret", minutes(30))).toBe(true);
    expect(isResetTokenValid(parsed, "hash-1", "secret", minutes(36))).toBe(false);
  });

  it("stops working when the password or the server secret changes", () => {
    expect(isResetTokenValid(parsed, "hash-2", "secret", now)).toBe(false);
    expect(isResetTokenValid(parsed, "hash-1", "other", now)).toBe(false);
  });

  it("is the same link inside one window, so asking twice sends one email", () => {
    const start = Math.floor(now / RESET_WINDOW_MS) * RESET_WINDOW_MS;
    expect(issueResetToken(7, "h", "s", start)).toBe(issueResetToken(7, "h", "s", start + RESET_WINDOW_MS - 1));
    expect(issueResetToken(7, "h", "s", start)).not.toBe(issueResetToken(7, "h", "s", start + RESET_WINDOW_MS));
  });

  it("escapes the account name in the email", () => {
    const message = resetEmail({ name: "<img src=x>", email: "a@b.test" }, token, "https://wasla.test");
    expect(message.html).not.toContain("<img");
    expect(message.idempotencyKey.length).toBeLessThanOrEqual(256);
  });

  it("sends through Resend with the key, sender and idempotency key", async () => {
    expect(createMailer(parseEnv({ RESEND_API_KEY: "" }))).toBeNull();
    const calls: { url: string; init: RequestInit }[] = [];
    const mailer = createMailer(parseEnv({ RESEND_API_KEY: "key-1" }), async (url, init) => {
      calls.push({ url: String(url), init: init! });
      return new Response("{}", { status: 200 });
    })!;
    await mailer.send({ to: "a@b.test", subject: "S", html: "<p>H</p>", text: "T", idempotencyKey: "k" });
    expect(calls[0]!.url).toBe("https://api.resend.com/emails");
    expect(calls[0]!.init.headers).toMatchObject({ Authorization: "Bearer key-1", "Idempotency-Key": "k" });
    expect(JSON.parse(String(calls[0]!.init.body))).toMatchObject({ from: "WASLA <no-reply@wasla.lol>", to: ["a@b.test"] });
  });
});

describe("changePasswordBody schema", () => {
  it("accepts valid current and new passwords", () => {
    expect(changePasswordBody.safeParse({ currentPassword: "OldPassword1", newPassword: "NewPassword2" }).success).toBe(true);
  });

  it("rejects empty current password, identical passwords, and weak new passwords", () => {
    expect(changePasswordBody.safeParse({ currentPassword: "", newPassword: "NewPassword2" }).success).toBe(false);
    expect(changePasswordBody.safeParse({ currentPassword: "SamePassword1", newPassword: "SamePassword1" }).success).toBe(false);
    expect(changePasswordBody.safeParse({ currentPassword: "OldPassword1", newPassword: "short" }).success).toBe(false);
    expect(changePasswordBody.safeParse({ currentPassword: "OldPassword1", newPassword: "alllettersonly" }).success).toBe(false);
  });
});
