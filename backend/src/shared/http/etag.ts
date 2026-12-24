import { createHash } from "node:crypto";
import type { Request, Response } from "express";

function matchesIfNoneMatch(header: string | undefined, etag: string): boolean {
  if (!header) return false;
  const trimmed = header.trim();
  if (trimmed === "*") return true;
  const normalizedTarget = etag.replace(/^W\//, "");
  return trimmed.split(",").some((candidate) => candidate.trim().replace(/^W\//, "") === normalizedTarget);
}

/**
 * Serializes `payload` once, attaches a strong SHA-256 ETag and `Vary: Cookie`, and answers
 * `304 Not Modified` (0-byte body) when the client's `If-None-Match` matches.
 */
export function sendJsonWithEtag(
  req: Request,
  res: Response,
  payload: unknown,
  cacheControl?: string,
): void {
  const json = JSON.stringify(payload);
  const hash = createHash("sha256").update(json, "utf8").digest("base64url").slice(0, 24);
  const etag = `"${hash}"`;

  res.setHeader("ETag", etag);
  res.vary("Cookie");
  if (cacheControl) {
    res.setHeader("Cache-Control", cacheControl);
  }
  if (matchesIfNoneMatch(req.get("if-none-match"), etag)) {
    res.status(304).end();
    return;
  }
  res.status(200).type("application/json; charset=utf-8").send(json);
}
