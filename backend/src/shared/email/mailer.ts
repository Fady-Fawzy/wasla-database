import type { AppEnv } from "../../config/env.js";
import { AppError } from "../errors/app-error.js";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** The same key within 24 hours sends one email only, whichever server instance asks. */
  idempotencyKey: string;
}

export interface Mailer {
  send(message: EmailMessage): Promise<void>;
}

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 8_000;

const sendFailed = () =>
  new AppError({
    status: 503,
    title: "Email Not Sent",
    detail: "The email could not be sent right now. Please try again in a few minutes.",
    code: "EMAIL_NOT_SENT",
  });

/** Sends through Resend's HTTP API. Returns null while RESEND_API_KEY is not set, so callers can say so. */
export function createMailer(env: AppEnv, fetchImpl: typeof fetch = fetch): Mailer | null {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) return null;
  return {
    async send({ to, subject, html, text, idempotencyKey }) {
      let response: Response;
      try {
        response = await fetchImpl(RESEND_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "User-Agent": "wasla-backend",
            "Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html, text }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (error) {
        console.error("email: Resend could not be reached:", error instanceof Error ? error.name : "unknown error");
        throw sendFailed();
      }
      if (!response.ok) {
        // Resend's error name (such as "validation_error") says what to fix and holds no personal data.
        const problem = (await response.json().catch(() => null)) as { name?: unknown } | null;
        console.error(`email: Resend answered ${response.status} ${typeof problem?.name === "string" ? problem.name : ""}`.trim());
        throw sendFailed();
      }
    },
  };
}
