import { Router, type CookieOptions } from "express";
import type { z } from "zod";
import type { AppEnv } from "../../config/env.js";
import type { Database } from "../../config/database.js";
import { assertCanUseWorkspace, readCookie, requireAuth } from "../../middleware/authenticate.js";
import { validateRequest } from "../../middleware/validate.js";
import type { AccountStatus } from "../../shared/constants/domain.js";
import { createMailer, type Mailer } from "../../shared/email/mailer.js";
import { AppError, ConflictError, NotFoundError, UnauthorizedError, ValidationError } from "../../shared/errors/app-error.js";
import { createAccount, findAccountByEmail, findAccountById, toAccountDto, updateOwnPassword, updateOwnProfile, type NewSubtype } from "../users/account-repository.js";
import { changePasswordBody, forgotPasswordBody, registerClientBody, registerEngineerBody, registerSupplierBody, registerWorkerBody, resetPasswordBody, signInBody, updateProfileBody } from "./auth.schemas.js";
import { isResetTokenValid, issueResetToken, parseResetToken, resetEmail } from "./password-reset.js";
import { credentialFingerprint, hashPassword, verifyAgainstDummy, verifyPassword } from "./password.js";
import { SignInLimiter } from "./rate-limit.js";
import { createSession, deleteSession, deleteUserSessions, digestToken, isWellFormedToken, rotateSessionCredential, SESSION_COOKIE } from "./session-store.js";

export interface AuthRouterDeps {
  env: AppEnv;
  getDb: () => Database;
  limiter?: SignInLimiter;
  /** Sends password reset emails; null when email is not set up. Defaults to Resend. */
  mailer?: Mailer | null;
}

type RegisterBody = Pick<z.output<typeof registerClientBody>, "name" | "email" | "password" | "phone">;

function cookieOptions(env: AppEnv): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
  };
}

/** Limiter scope for confirming the current password; separate from sign-in, so it never locks anyone out of signing in. */
const CHANGE_PASSWORD_SCOPE = "change-password";

/** Limiter scope for asking for reset emails, by IP: protects the daily email allowance from one visitor. */
const FORGOT_PASSWORD_SCOPE = "forgot-password";

const invalidResetToken = () =>
  new AppError({
    status: 410,
    title: "Reset Link Expired",
    detail: "This password reset link has expired or was already used. Ask for a new one.",
    code: "INVALID_RESET_TOKEN",
  });

const invalidCredentials = () => new UnauthorizedError("Email or password is incorrect.", "INVALID_CREDENTIALS");

/**
 * AUTH-001…005: sign-in, public registration (Clients, Suppliers, and job applicants as Workers or
 * Engineers), session restore, sign-out. Also `PATCH /me/profile`: the signed-in user's own name,
 * phone and (Clients and Suppliers) address, plus a Supplier's tax registration number.
 */
export function createAuthRouter({ env, getDb, limiter = new SignInLimiter(), mailer = createMailer(env) }: AuthRouterDeps): Router {
  const router = Router();

  // AUTH-001
  router.post("/sign-in", validateRequest({ body: signInBody }), async (req, res, next) => {
    try {
      const { email, password, rememberMe } = req.body as z.output<typeof signInBody>;
      const ip = req.ip ?? "unknown";
      limiter.assertAllowed(ip, email);

      const db = getDb();
      const row = await findAccountByEmail(db, email);
      // Unknown email still pays for a hash check so response time doesn't reveal which emails exist.
      if (!row) await verifyAgainstDummy(password);
      if (!row || !(await verifyPassword(password, row.Upassword))) {
        limiter.recordFailure(ip, email);
        throw invalidCredentials();
      }
      limiter.reset(ip, email);

      // Status/role are only revealed after the password is proven, so they don't leak account existence.
      assertCanUseWorkspace(row);

      // Rotate: a sign-in on this browser replaces any session it already had.
      const previous = readCookie(req, SESSION_COOKIE);
      if (isWellFormedToken(previous)) await deleteSession(db, digestToken(previous));

      const lifetime = rememberMe ? env.REMEMBER_ME_SECONDS : env.SESSION_ABSOLUTE_SECONDS;
      const issued = await createSession(db, row.User_ID, credentialFingerprint(row.Upassword), lifetime);
      res.cookie(SESSION_COOKIE, issued.token, {
        ...cookieOptions(env),
        // Without "Remember me" the cookie ends with the browser session (server expiry still applies).
        ...(rememberMe ? { expires: issued.expiresAt } : {}),
      });
      res.status(200).json({ user: toAccountDto(row), expiresAt: issued.expiresAt.toISOString() });
    } catch (error) {
      next(error);
    }
  });

  /** Clients can sign in as soon as they register. Every other public registration is Pending until an administrator activates it. */
  async function register(body: RegisterBody, subtype: NewSubtype): Promise<{ userId: number; accStatus: AccountStatus; role: NewSubtype["role"] }> {
    const accStatus: AccountStatus = subtype.role === "Client" ? "Active" : "Pending";
    const userId = await createAccount(
      getDb(),
      { name: body.name, email: body.email, phone: body.phone, passwordHash: await hashPassword(body.password), status: accStatus },
      subtype,
    );
    return { userId, accStatus, role: subtype.role };
  }

  // AUTH-002
  router.post("/register/client", validateRequest({ body: registerClientBody }), async (req, res, next) => {
    try {
      const body = req.body as z.output<typeof registerClientBody>;
      res.status(201).json(await register(body, { role: "Client", address: body.address }));
    } catch (error) {
      next(error);
    }
  });

  // AUTH-003
  router.post("/register/supplier", validateRequest({ body: registerSupplierBody }), async (req, res, next) => {
    try {
      const body = req.body as z.output<typeof registerSupplierBody>;
      res.status(201).json(await register(body, { role: "Supplier", taxRegNo: body.taxRegNo, address: body.address }));
    } catch (error) {
      next(error);
    }
  });

  // Job applicants. The salary is set when an administrator activates the account; until then it is 0.
  router.post("/register/worker", validateRequest({ body: registerWorkerBody }), async (req, res) => {
    const body = req.body as z.output<typeof registerWorkerBody>;
    res.status(201).json(await register(body, { role: "Worker", salary: 0, skills: body.skills, availability: true }));
  });

  router.post("/register/engineer", validateRequest({ body: registerEngineerBody }), async (req, res) => {
    const body = req.body as z.output<typeof registerEngineerBody>;
    res.status(201).json(await register(body, { role: "Engineer", specialization: body.specialization, yearsOfExp: body.yearsOfExp, salary: 0 }));
  });

  // AUTH-004
  router.get("/me", requireAuth(getDb), (_req, res) => {
    res.status(200).json(res.locals.auth!.account);
  });

  // Own profile: the account is the session's. Email and password are not changed here.
  router.patch("/me/profile", requireAuth(getDb), validateRequest({ body: updateProfileBody }), async (req, res, next) => {
    try {
      const auth = res.locals.auth!;
      res.status(200).json(await updateOwnProfile(getDb(), auth.userId, auth.role, req.body as z.output<typeof updateProfileBody>));
    } catch (error) {
      next(error);
    }
  });

  // Own password: verifies the current password, stores the new hash, keeps this session alive, and revokes other sessions.
  router.patch("/me/password", requireAuth(getDb), validateRequest({ body: changePasswordBody }), async (req, res, next) => {
    try {
      const auth = res.locals.auth!;
      const { currentPassword, newPassword } = req.body as z.output<typeof changePasswordBody>;
      const { email } = auth.account;
      // Without a limit, a stolen or unattended session could be used to guess the password.
      limiter.assertAllowed(CHANGE_PASSWORD_SCOPE, email);

      const db = getDb();
      const row = await findAccountById(db, auth.userId);
      if (!row) throw new NotFoundError("No account exists with that ID.", "ACCOUNT_NOT_FOUND");
      const matches = await verifyPassword(currentPassword, row.Upassword);
      if (!matches) {
        limiter.recordFailure(CHANGE_PASSWORD_SCOPE, email);
        throw new ValidationError(
          { currentPassword: ["Current password is incorrect."] },
          "Current password is incorrect.",
          "INVALID_CURRENT_PASSWORD",
        );
      }
      limiter.reset(CHANGE_PASSWORD_SCOPE, email);
      const nextHash = await hashPassword(newPassword);
      await updateOwnPassword(db, auth.userId, row.Upassword, nextHash, (tx) =>
        rotateSessionCredential(tx, auth.userId, auth.sessionId, credentialFingerprint(nextHash)),
      );
      res.status(200).json({ updated: true });
    } catch (error) {
      next(error);
    }
  });

  // Forgot password: emails a signed link. The answer is the same whether or not the email has an account.
  router.post("/forgot-password", validateRequest({ body: forgotPasswordBody }), async (req, res) => {
    if (!mailer || !env.RESEND_API_KEY) {
      throw new AppError({
        status: 503,
        title: "Email Not Set Up",
        detail: "Password recovery by email is not available right now. Contact WASLA Administration for help.",
        code: "EMAIL_NOT_CONFIGURED",
      });
    }
    const { email } = req.body as z.output<typeof forgotPasswordBody>;
    // Behind Vercel every request comes from its proxy, which puts the visitor's address in this header.
    const ip = req.get("x-real-ip") ?? req.ip ?? "unknown";
    limiter.assertAllowed(FORGOT_PASSWORD_SCOPE, ip, "password reset requests");
    limiter.recordFailure(FORGOT_PASSWORD_SCOPE, ip);

    const row = await findAccountByEmail(getDb(), email);
    // Pending and Inactive accounts can't sign in, so a new password would not help them.
    if (row?.Uacc_status === "Active") {
      // The link must point at our own site: the origin is one of the allowed ones, never the Host header.
      const origin = req.get("origin");
      const site = origin && env.ALLOWED_ORIGINS.includes(origin) ? origin : env.ALLOWED_ORIGINS[0]!;
      const token = issueResetToken(row.User_ID, row.Upassword, env.RESEND_API_KEY);
      await mailer.send(resetEmail({ name: row.Uname, email: row.Uemail }, token, site));
    }
    res.status(200).json({ accepted: true });
  });

  // Reset password: the link proves who is asking. Signs the account out everywhere.
  router.post("/reset-password", validateRequest({ body: resetPasswordBody }), async (req, res) => {
    const body = req.body as z.output<typeof resetPasswordBody>;
    const token = parseResetToken(body.token);
    if (!token || !env.RESEND_API_KEY) throw invalidResetToken();
    const db = getDb();
    const row = await findAccountById(db, token.userId);
    if (row?.Uacc_status !== "Active" || !isResetTokenValid(token, row.Upassword, env.RESEND_API_KEY)) throw invalidResetToken();
    try {
      await updateOwnPassword(db, row.User_ID, row.Upassword, await hashPassword(body.password), (tx) => deleteUserSessions(tx, row.User_ID));
    } catch (error) {
      // The same link used twice at once: the first one changed the password.
      if (error instanceof ConflictError) throw invalidResetToken();
      throw error;
    }
    res.status(200).json({ updated: true });
  });

  // AUTH-005 — idempotent: always clears the cookie and answers 204, even with no/expired session,
  // so the frontend never shows a "session expired" notice for a deliberate sign-out.
  router.post("/sign-out", async (req, res, next) => {
    try {
      const token = readCookie(req, SESSION_COOKIE);
      if (isWellFormedToken(token)) await deleteSession(getDb(), digestToken(token));
      res.clearCookie(SESSION_COOKIE, cookieOptions(env));
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
