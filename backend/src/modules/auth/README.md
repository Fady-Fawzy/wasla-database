# Module: `auth`

Sign-in, sign-up, sessions, profile and password. Routes are in `auth.routes.ts`.

- **Sign-up:** clients start as `Active` and can sign in at once; suppliers, engineers and workers start as `Pending` until an administrator activates them. Only `Active` accounts can sign in; others get `403 ACCOUNT_PENDING` or `403 ACCOUNT_INACTIVE`.
- **Sessions:** a random 256-bit token in the `wasla_session` cookie (HttpOnly, SameSite=Lax, Secure in production). Only its SHA-256 digest is stored, in `auth."Session"`. Sessions are deleted on sign-out and when the account stops being Active.
- **Passwords:** hashed with scrypt. An unknown email takes as long as a wrong password. Failed sign-ins are limited to 10 per IP and email every 15 minutes.
- **Change password:** `PATCH /me/password`, for every user. The current session stays signed in and the others are revoked.
- **Roles:** `requireAuth` reads the account again on every request, `requireRole` limits a route to some roles, and `requireTrustedOrigin` rejects requests from other sites.
- **Forgot password:** `POST /forgot-password` emails a link through Resend to an `Active` account, and answers the same for an unknown email. `POST /reset-password` sets the new password and signs the account out everywhere. The link is signed with the current password hash, so it works once, for about 30 minutes, and needs no table. Without `RESEND_API_KEY` it answers `503 EMAIL_NOT_CONFIGURED`.
