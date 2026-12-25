import { eq } from "drizzle-orm";
import type { DbTx } from "../../config/database.js";
import { userAccount } from "../../db/index.js";

const RESEND_WINDOW_MS = 10 * 60_000;

/**
 * A form can be sent twice when the answer to the first send is lost on a weak connection. This makes one
 * account's sends run one at a time, and returns the time after which an identical record counts as that
 * first send, so the caller can hand it back instead of storing a copy.
 */
export async function lockForResend(tx: DbTx, userId: number): Promise<Date> {
  await tx.select({ id: userAccount.User_ID }).from(userAccount).where(eq(userAccount.User_ID, userId)).for("no key update");
  return new Date(Date.now() - RESEND_WINDOW_MS);
}
