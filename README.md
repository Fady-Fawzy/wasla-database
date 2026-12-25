<div align="center">

<img src="docs/images/logo.webp" alt="WASLA logo" width="180">

# WASLA

**One system for a construction company, from the client's first request to the finished project.**

[![Live site](https://img.shields.io/badge/live%20site-wasla.lol-9a4227)](https://wasla.lol)
[![CI](https://github.com/Fady-Fawzy/wasla-database/actions/workflows/ci.yml/badge.svg)](https://github.com/Fady-Fawzy/wasla-database/actions/workflows/ci.yml)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Node.js 24](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![Express 5](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

[Screenshots](#screenshots) · [Features](#features) · [Database](#database) · [Architecture](#architecture) · [Run it locally](#run-it-locally) · [Tests](#tests)

</div>

![The administrator's overview: decisions waiting, site schedule and project progress](docs/images/admin-overview.webp)

WASLA connects the people on a construction project: the office, the engineers on site, the workers, the clients and the suppliers. Each one signs in to their own portal, and all of them work on the same PostgreSQL database.

It was built by Team 5 for *Introduction to Database Systems* at the Faculty of Engineering, Cairo University.

## Screenshots

| Suggested material movements | Engineer portal |
| --- | --- |
| ![Suggested movements between warehouses and projects, each with Approve and Reject](docs/images/admin-transfers.webp) | ![Engineer portal with assigned projects and priority actions](docs/images/engineer.webp) |
| **Client portal** | **Supplier portal** |
| ![Client portal with active projects and quotations to decide](docs/images/client.webp) | ![Supplier portal with open material requests](docs/images/supplier.webp) |

<p align="center">
  <img src="docs/images/engineer-phone.webp" alt="Engineer's task list on a phone" width="260">
  &nbsp;&nbsp;
  <img src="docs/images/worker-phone.webp" alt="Worker's overview on a phone" width="260">
</p>

<p align="center"><sub>The screenshots show sample data.</sub></p>

## Features

### How a job moves through the system

```mermaid
flowchart LR
    A[Client sends a<br>work request] --> B[Site inspection]
    B --> C[Quotation]
    C -->|accepted| D[Project]
    D --> E[Tasks and crew]
    D --> F[Material requests]
    F --> G[Warehouses and<br>other projects]
    F -->|shortage| H[Supplier offers]
    H --> G
    G --> D
    D --> I[Payments and<br>completion]
```

### Who does what

| User | What they can do |
| --- | --- |
| **Super Admin** | Everything, including creating other administrators and handling complaints |
| **General Admin** | Work requests, quotations, projects, people and payments |
| **Material Admin** | Stock, material requests, transfers, supplier offers and their payments |
| **Engineer** | Leads projects, supervises tasks, does site inspections, requests materials |
| **Client** | Submits work requests, accepts or rejects quotations, follows projects, pays |
| **Supplier** | Offers prices on material requests and delivers the accepted orders |
| **Worker** | Sees the assigned task and messages the supervisor |

Clients, suppliers, engineers and workers can sign up. A client can start right away; for the others, an administrator approves the account before its first sign-in. A forgotten password is reset through a link sent by email.

### Highlights

- **Automatic material movement.** The system compares open requests with warehouse stock and with materials left on closed projects, then suggests what to move. An administrator approves or rejects. [How it works](docs/Material-Movement/DESIGN.md)
- **Management reports.** Count, minimum, average, maximum and total for budgets, durations, salaries, payments and prices, with reports on projects, engineers, suppliers and materials. They run as database functions and can be downloaded.
- **Purchasing from start to finish.** Company material request, competing supplier offers, purchase order, delivery and payment.
- **Works on a phone.** Tables turn into cards and the menu moves to the bottom of the screen. Computers also have a dark mode.

## Database

| 29 tables | 46 foreign keys | 24 CHECK constraints | 7 stored procedures | 5 report functions |
| :---: | :---: | :---: | :---: | :---: |

The rules live in the database as well as in the code: keys, foreign keys and CHECK constraints protect the data whatever writes to it.

| File | Contents |
| --- | --- |
| [Entities diagram](docs/diagrams/Entities.drawio.svg) | ER diagram: entities and attributes |
| [Relationships diagram](docs/diagrams/ER.drawio.svg) | ER diagram: relationships |
| [Schema diagram](docs/diagrams/Schema.drawio.svg) | Relational schema: primary and foreign keys |
| [Database reference](docs/Database/DATABASE.md) | Every table, column and constraint |
| [schema.txt](schema.txt) | The original design as SQL Server DDL |
| [Migrations](backend/drizzle) | The SQL that creates the PostgreSQL database |
| [Stored procedures](database/stored-procedures.sql) | 7 stored procedures and 5 report functions |
| [Materials catalogue](database/materials-catalogue.sql) | The fixed list of materials |

## Architecture

```mermaid
flowchart LR
    U[Browser] --> W[React app<br>one portal per role]
    W -->|/api/v1| A[Express API<br>roles and validation]
    A --> D[(PostgreSQL)]
```

| Part | Technology |
| --- | --- |
| Frontend | React 19, React Router, Vite, Motion |
| Backend | Node.js 24, Express 5, TypeScript, Zod |
| Database | PostgreSQL, Drizzle ORM |
| Tests | Vitest and Supertest (backend), Node test runner (frontend) |
| Hosting | Vercel (site and API), Neon (database), both in Frankfurt |

**Security.** Passwords are stored as scrypt hashes and sessions are kept in the database. The server checks the role on each protected request, validates what it receives, and accepts changes only from the site's own address.

```text
frontend/    React application, one portal per user type
backend/     Express API, database schema, migrations and tests
database/    Stored procedures, report functions and the materials catalogue
docs/        Database reference, diagrams, design notes and screenshots
api/         Entry point of the API on Vercel
```

## Run it locally

### Look around without a database

You only need Node.js 24. In development the site starts with sample data, and every portal opens without signing in.

```sh
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173/admin>, or `/engineer`, `/client`, `/supplier` or `/worker`.

### Run the whole system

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

The setup script creates the databases and writes `backend/.env`. For Docker and other systems, see [backend/README.md](backend/README.md). The API runs on <http://localhost:5080>.

**2. Website** (in a second terminal)

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
```

In `frontend/.env`, remove the `#` before `VITE_FORCE_API_MODE=true` so the site uses the API instead of sample data. Then:

```powershell
npm run dev
```

Open <http://localhost:5173> and sign in with the administrator you created.

## Tests

| Command | From | What it runs |
| --- | --- | --- |
| `npm test` | `backend/` | Unit tests, no database needed |
| `npm run test:integration` | `backend/` | The API against a real PostgreSQL database |
| `node --test "src/**/*.test.js"` | `frontend/` | Frontend rules and data handling |

> [!WARNING]
> The integration tests empty the database in `TEST_DATABASE_URL` before they run. Never point it at data you need.

GitHub Actions builds both parts and runs the unit and frontend tests on every push to `main`.

## Deployment

The repository is connected to Vercel: every push to `main` builds the site and publishes it to <https://wasla.lol>. Database changes are applied separately, as described in [database/README.md](database/README.md).
