# Module: `auth`

Sign-in, sign-up, sessions, profile and password. Routes are in `auth.routes.ts`.

- **Sign-up:** clients start as `Active` and can sign in at once; suppliers, engineers and workers start as `Pending` until an administrator activates them. Only `Active` accounts can sign in; others get `403 ACCOUNT_PENDING` or `403 ACCOUNT_INACTIVE`.
- **Sessions:** a random 256-bit token in the `wasla_session` cookie (HttpOnly, SameSite=Lax, Secure in production). Only its SHA-256 digest is stored, in `auth."Session"`. Sessions are deleted on sign-out and when the account stops being Active.
- **Passwords:** hashed with scrypt. An unknown email takes as long as a wrong password. Failed sign-ins are limited to 10 per IP and email every 15 minutes.
- **Change password:** `PATCH /me/password`, for every user. The current session stays signed in and the others are revoked.
- **Roles:** `requireAuth` reads the account again on every request, `requireRole` limits a route to some roles, and `requireTrustedOrigin` rejects requests from other sites.
- **Not available:** recovering a forgotten password, which needs an email service.
