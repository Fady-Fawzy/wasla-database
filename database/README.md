# Database

| File | Contents |
| --- | --- |
| [stored-procedures.sql](stored-procedures.sql) | 7 stored procedures (4 simple, 3 over many tables) and the 5 report functions behind the Reports page |
| [materials-catalogue.sql](materials-catalogue.sql) | The fixed list of materials. The site never adds, edits or deletes one |

The tables are created by the migrations in [backend/drizzle/](../backend/drizzle). Every table is described in [DATABASE.md](../docs/Database/DATABASE.md).

## Apply to a local database

Run from `backend/`. All three are safe to run again.

```sh
npm run db:migrate
npm run db:procedures
npm run db:materials
```

## Apply to the live database (Neon)

Put the direct connection string in `backend/.env.neon`, which Git ignores.

| Command | Purpose |
| --- | --- |
| `npm run neon:check` | Show the number of rows in each table |
| `npm run neon:materials` | Load the materials catalogue |
| `npm run neon:prepare` | Update the procedures **and add sample data**, before deploying new code |
| `npm run neon:finish` | Apply the migrations, after the new code is live |
