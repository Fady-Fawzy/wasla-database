# WASLA backend

The WASLA API: Node.js 24, Express 5, TypeScript, PostgreSQL and Drizzle ORM.

## Setup

On Windows with PostgreSQL installed, the script creates the `wasla_app` role and the `wasla_dev` and `wasla_test` databases, then writes `.env`:

```powershell
npm ci
powershell -ExecutionPolicy Bypass -File scripts/setup-local-db.ps1
```

With Docker, copy `.env.example` to `.env`, set the passwords in it, then start PostgreSQL:

```sh
npm ci
cp .env.example .env
docker compose up -d postgres
```

Then, in both cases:

```sh
npm run db:migrate      # create the tables
npm run db:procedures   # stored procedures and report functions
npm run db:materials    # materials catalogue
npm run admin:create -- --name "Super Admin" --email admin@example.com
npm run dev             # http://localhost:5080
```

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the API and restart it on changes |
| `npm run build` / `npm start` | Compile to `dist/` / run the compiled API |
| `npm run typecheck` | Check the types |
| `npm test` | Unit tests, no database needed |
| `npm run test:integration` | Tests against `TEST_DATABASE_URL`, which they empty first |
| `npm run db:migrate` | Apply the migrations in `drizzle/` |
| `npm run db:procedures` | Create or update the stored procedures and report functions |
| `npm run db:materials` | Load the materials catalogue |
| `npm run db:seed` | Add sample data to a local database |
| `npm run db:counts` | Show the number of rows in each table |
| `npm run admin:create` | Create the Super Admin |

## Folders

```text
drizzle/         SQL migrations
scripts/         Setup, sample data and maintenance scripts
src/config/      Environment, logging and the database connection
src/db/          Tables and relations
src/middleware/  Sign-in, roles, validation and errors
src/modules/     One folder per area, listed below
src/routes/      Connects the modules under /api/v1
src/shared/      Code the modules share
tests/           Unit and integration tests
```

## Modules

| Folder | Covers |
| --- | --- |
| `auth` | Sign-in, sign-up, sessions, profile and password ([notes](src/modules/auth/README.md)) |
| `users` | Accounts and their status ([notes](src/modules/users/README.md)) |
| `work-requests`, `quotations`, `projects` | From a client's request to a project |
| `tasks`, `workers`, `inspections` | Work on site |
| `inventory` | Warehouses, materials and project stock |
| `material-requests`, `material-transfers` | Materials for projects and moving stock |
| `material-movement` | Suggested transfers ([notes](src/modules/material-movement/README.md)) |
| `supplier-offers`, `suppliers` | Company material requests, offers, orders and the supplier's price list |
| `payments` | Client and supplier payments |
| `messages`, `complaints` | Communication |
| `reports` | Statistics and management reports |
| `workspace` | Everything a portal needs when it opens, in one request |

## Supplier price list

A supplier's saved prices and delivery days are kept in files by default (`WASLA_CATALOG_DIR`, or `~/.wasla/supplier-catalog`). With `WASLA_CATALOG_STORE=postgres`, as on the live site, they are kept in `portal.supplier_catalog`, which `scripts/preview-catalog.sql` creates.
