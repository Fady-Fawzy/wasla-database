# Module: `users`

Accounts and their status, for administrators. Routes are in `accounts.routes.ts`.

- An account is `Pending`, `Active` or `Inactive`.
- The Super Admin creates staff accounts, which start `Active`. The Super Admin account is created with `npm run admin:create`.
- Administrators cannot change their own status.
- Deactivating a worker also clears the assigned task and marks the worker unavailable, in the same transaction.
