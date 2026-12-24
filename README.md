# WASLA

WASLA is a management system for a construction company. It follows a job from the client's first request to the finished project: quotations, projects, tasks, site inspections, warehouses, materials, suppliers and payments.

Introduction to Database Systems project, Team 5, Cairo University, Faculty of Engineering.

**Live site:** <https://wasla.lol>

## Who uses it

| User | What they do |
| --- | --- |
| Super Admin | Everything, including creating other administrators and handling complaints |
| General Admin | Work requests, quotations, projects, people and payments |
| Material Admin | Stock, material requests, transfers, supplier offers and their payments |
| Engineer | Leads projects, supervises tasks, does site inspections, requests materials |
| Client | Submits work requests, accepts or rejects quotations, follows projects, pays |
| Supplier | Offers prices on material requests and delivers the accepted orders |
| Worker | Sees the assigned task |

Clients, suppliers, engineers and workers can sign up. An administrator approves the account before its first sign-in.

## The database

PostgreSQL, 29 tables, 46 foreign keys.

| File | Contents |
| --- | --- |
| [Entities.drawio.svg](Entities.drawio.svg) | ER diagram: entities and attributes |
| [ER.drawio.svg](ER.drawio.svg) | ER diagram: relationships |
| [Schema.drawio.svg](Schema.drawio.svg) | Relational schema: primary and foreign keys |
| [schema.txt](schema.txt) | The design as SQL Server DDL |
| [backend/drizzle/](backend/drizzle) | The migrations that create the PostgreSQL database |
| [database/stored-procedures.sql](database/stored-procedures.sql) | 7 stored procedures and 5 report functions |
| [database/materials-catalogue.sql](database/materials-catalogue.sql) | The fixed list of materials |
| [docs/Database/DATABASE.md](docs/Database/DATABASE.md) | Every table, column and constraint |

The **Reports** page in the administrator portal shows statistics (count, minimum, average, maximum, total) and reports on projects, engineers, suppliers and materials. They come from the report functions and can be downloaded.

## Built with

| Part | Technology |
| --- | --- |
| Frontend | React 19, React Router, Vite |
| Backend | Node.js 24, Express 5, TypeScript, Zod |
| Database | PostgreSQL, Drizzle ORM |
| Tests | Vitest and Supertest (backend), Node test runner (frontend) |
| Hosting | Vercel (site) and Neon (database) |

## Folders

```text
frontend/    React application, one portal per user type
backend/     Express API, database schema, migrations and tests
database/    Stored procedures, report functions and the materials catalogue
docs/        Database reference
api/         Entry point of the API on Vercel
```

## Run it locally

You need Node.js 24 and PostgreSQL 17 or newer.

**1. Database and API** (on Windows, in PowerShell)

```powershell
cd backend
npm ci
powershell -ExecutionPolicy Bypass -File scripts/setup-local-db.ps1
npm run db:migrate
npm run db:procedures
npm run db:materials
npm run admin:create -- --name "Super Admin" --email admin@example.com
npm run dev
```

The setup script creates the databases and writes `backend/.env`. On other systems, see [backend/README.md](backend/README.md). The API runs on `http://localhost:5080`.

**2. Website** (in a second terminal)

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173` and sign in with the administrator you created.

## Tests

```powershell
cd backend
npm test
npm run test:integration

cd ../frontend
node --test "src/**/*.test.js"
```

The integration tests empty the database in `TEST_DATABASE_URL` before they run, so never point it at data you need.
