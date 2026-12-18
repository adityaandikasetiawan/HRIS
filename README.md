# Enterprise HRIS

Full-stack **Human Resource Information System (HRIS)** application built with **React + TypeScript + Vite** on the frontend and **NestJS + PostgreSQL** on the backend.

## Project Structure

```text
hris-apps/
├── backend/                # NestJS REST API & PostgreSQL SQL migrations
│   ├── migrations/         # Ordered SQL migrations (001 .. 005)
│   ├── src/
│   │   ├── audit/          # Immutable audit log recording & CSV export
│   │   ├── auth/           # HTTP-only cookie sessions, CSRF, RBAC guards
│   │   ├── common/         # AES-256-GCM email crypto, scrypt password hashing, exception filter
│   │   ├── database/       # pg.Pool service & transactional migration runner
│   │   ├── health/         # /health & /api/v1/health endpoints
│   │   ├── organization/   # Branches, Departments, Divisions, Job Levels, Positions CRUD
│   │   ├── roles/          # Role & Permission management controllers
│   │   └── users/          # User management CRUD & status control
│   └── test/               # Jest + Supertest e2e tests
├── frontend/               # React + TypeScript + Tailwind CSS + TanStack Query + Zod
├── scripts/
│   └── dev.mjs             # Root dev runner (runs migrations, then starts backend & frontend)
├── design.md               # Frontend design system & UI specification
└── package.json            # Root workspace scripts
```

## Tech Stack

- **Frontend:** React, TypeScript (strict), Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod, Vitest
- **Backend:** NestJS, TypeScript (strict), PostgreSQL (`pg`), `class-validator`, Jest + Supertest
- **Security:**
  - HTTP-only session cookies (`hris_session`) + CSRF protection (`hris_csrf` / `X-CSRF-Token`)
  - Per-user salted `scrypt` password hashing
  - AES-256-GCM encrypted `users.email` column with HMAC-SHA256 blind index (`email_hash`)
  - RBAC permission & data-scope enforcement (`ALL`, `DEPARTMENT`, `TEAM`, `ASSIGNED`, `OWN`)
  - Immutable audit logging for Auth, Users, Roles/Permissions, and Organization changes

## Prerequisites

- **Node.js** 20+ (tested on Node v22.14.0)
- **PostgreSQL** 14+ running locally with a database created (default: `hris`)

## Setup & Running Locally

1. **Install dependencies** (if not already installed):
   ```powershell
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Configure environment variables:**
   - Copy `backend/.env.example` to `backend/.env` and update `DATABASE_URL` and `EMAIL_ENCRYPTION_KEY`:
     ```env
     PORT=8080
     CORS_ORIGIN=http://localhost:5173
     SESSION_TTL_HOURS=24
     COOKIE_SECURE=false
     DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hris
     AUTO_RUN_MIGRATIONS=true
     EMAIL_ENCRYPTION_KEY=change-this-32-byte-secret-key
     ```
   - Copy `frontend/.env.example` to `frontend/.env.local`:
     ```env
     VITE_API_BASE_URL=/api/v1
     VITE_USE_MOCK_API=false
     ```

3. **Run migrations & start both servers:**
   ```powershell
   npm run dev
   ```
   Running `npm run dev` from the root folder automatically:
   1. Executes pending PostgreSQL migrations (`npm --prefix backend run migrate`)
   2. Starts the NestJS backend on `http://localhost:8080`
   3. Starts the Vite frontend on `http://localhost:5173` (proxying `/api` and `/health` to `:8080`)

## Seeded Demo Accounts

All seeded accounts from [002_seed_accounts.sql](backend/migrations/002_seed_accounts.sql) use the password **`ChangeMe!12345`**:

| Role | Email | Scope |
| --- | --- | --- |
| Super Admin | `admin@company.local` | `ALL` |
| HR Manager | `hr.manager@company.local` | `ALL` |
| Department Manager | `dept.manager@company.local` | `DEPARTMENT` |
| Employee | `employee@company.local` | `OWN` |

## Backend API Integration Status

- **Connected to NestJS + PostgreSQL:**
  - Health checks (`GET /health`, `GET /api/v1/health`)
  - Authentication & Sessions (`/api/v1/auth/login`, `/logout`, `/me`, `/change-password`, `/sessions`)
  - User Management (`/api/v1/users`)
  - Role & Permission Management (`/api/v1/roles`, `/api/v1/permissions`)
  - Organization Management (`/api/v1/branches`, `/departments`, `/divisions`, `/positions`, `/job-levels`)
  - Audit Logs & CSV Export (`/api/v1/audit-logs`, `/api/v1/audit-logs/export`)
- **Frontend Mock Fallback:**
  - Remaining HR modules (Dashboard analytics, Employees, Attendance, Leave, Overtime, Payroll, Reimbursement, Inventory, Tasks) automatically fall back to the frontend mock adapter on `404`, synchronized with the authenticated NestJS user session.

## Available Scripts

From the root directory (`c:\Project\hris-apps`):

- `npm run dev` — Run PostgreSQL migrations, then start backend and frontend together
- `npm run dev:backend` — Start only the NestJS backend (`start:dev`)
- `npm run dev:frontend` — Start only the Vite frontend (`dev`)
- `npm run lint` — Type-check both backend and frontend (`tsc --noEmit` / `tsc -b --noEmit`)
- `npm test` — Run backend e2e tests (`jest`) and frontend unit/integration tests (`vitest`)
- `npm --prefix backend run migrate` — Run pending PostgreSQL migrations manually
