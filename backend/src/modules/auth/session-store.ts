import { createHash, randomBytes } from "node:crypto";
import { and, eq, lt, ne } from "drizzle-orm";
import type { Database, DbTx } from "../../config/database.js";
import { administrator, client, engineer, session, supplier, userAccount, worker } from "../../db/index.js";
import type { AccountRow } from "../users/account-repository.js";

export const SESSION_COOKIE = "wasla_session";

export interface IssuedSession {
  /** Opaque token for the cookie. Never stored or logged server-side. */
  token: string;
  expiresAt: Date;
}

export interface StoredSession {
  sessionId: string;
  userId: number;
  expiresAt: Date;
  credentialFp: string;
}

/** SHA-256 digest of a session token; this is the only form persisted. */
export function digestToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Accepts only tokens shaped like ours (43-char base64url), so junk cookies never reach the database. */
export function isWellFormedToken(token: string | undefined): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export async function createSession(
  db: Database,
  userId: number,
  credentialFp: string,
  lifetimeSeconds: number,
): Promise<IssuedSession> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + lifetimeSeconds * 1000);
  await db.insert(session).values({
    Session_ID: digestToken(token),
    User_ID: userId,
    Expires_at: expiresAt,
    Credential_fp: credentialFp,
  });
  // Opportunistic cleanup of this user's expired rows; keeps the table small without a cron job.
  await db.delete(session).where(and(eq(session.User_ID, userId), lt(session.Expires_at, new Date())));
  return { token, expiresAt };
}

export async function findSession(db: Database, token: string): Promise<StoredSession | null> {
  const rows = await db
    .select({
      sessionId: session.Session_ID,
      userId: session.User_ID,
      expiresAt: session.Expires_at,
      credentialFp: session.Credential_fp,
    })
    .from(session)
    .where(eq(session.Session_ID, digestToken(token)))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Loads the session and its account + all five subtype rows in one indexed JOIN query,
 * cutting per-request auth DB round-trips in half compared to separate session + account lookups.
 */
export async function findSessionWithAccount(
  db: Database,
  token: string,
): Promise<{ session: StoredSession; account: AccountRow | null } | null> {
  const rows = await db
    .select({
      sessionId: session.Session_ID,
      userId: session.User_ID,
      expiresAt: session.Expires_at,
      credentialFp: session.Credential_fp,
      user: userAccount,
      administrator,
      engineer,
      client,
      supplier,
      worker,
    })
    .from(session)
    .leftJoin(userAccount, eq(userAccount.User_ID, session.User_ID))
    .leftJoin(administrator, eq(administrator.User_ID, userAccount.User_ID))
    .leftJoin(engineer, eq(engineer.User_ID, userAccount.User_ID))
    .leftJoin(client, eq(client.User_ID, userAccount.User_ID))
    .leftJoin(supplier, eq(supplier.User_ID, userAccount.User_ID))
    .leftJoin(worker, eq(worker.User_ID, userAccount.User_ID))
    .where(eq(session.Session_ID, digestToken(token)))
    .limit(1);

  const hit = rows[0];
  if (!hit) return null;
  return {
    session: {
      sessionId: hit.sessionId,
      userId: hit.userId,
      expiresAt: hit.expiresAt,
      credentialFp: hit.credentialFp,
    },
    account: hit.user
      ? {
          ...hit.user,
          administrator: hit.administrator,
          engineer: hit.engineer,
          client: hit.client,
          supplier: hit.supplier,
          worker: hit.worker,
        }
      : null,
  };
}

export async function deleteSession(db: Database | DbTx, sessionId: string): Promise<void> {
  await db.delete(session).where(eq(session.Session_ID, sessionId));
}

/** Revokes every session of a user (deactivation, password change). */
export async function deleteUserSessions(db: Database | DbTx, userId: number): Promise<void> {
  await db.delete(session).where(eq(session.User_ID, userId));
}

/** Keeps the current browser signed in with the new credential fingerprint and revokes all other sessions. */
export async function rotateSessionCredential(
  db: Database | DbTx,
  userId: number,
  currentSessionId: string,
  credentialFp: string,
): Promise<void> {
  await db.update(session).set({ Credential_fp: credentialFp }).where(eq(session.Session_ID, currentSessionId));
  await db.delete(session).where(and(eq(session.User_ID, userId), ne(session.Session_ID, currentSessionId)));
}
