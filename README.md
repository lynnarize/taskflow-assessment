# TaskFlow — Task Management Platform

A full-stack task management web application built with **Next.js**, **NestJS**, **PostgreSQL**, and **MongoDB**. It supports JWT authentication, role-based access control (`ADMIN` and `MEMBER`), task workflows with comments, and website event tracking.

---

## Tech Stack

- **Frontend**: Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend**: NestJS, TypeScript, TypeORM, Mongoose, Swagger (`@nestjs/swagger`)
- **SQL Database**: PostgreSQL 16 (users, tasks, comments)
- **NoSQL Database**: MongoDB 7 (website event tracking logs)
- **Testing**: Jest (backend), Vitest + React Testing Library (frontend)

---

## Project Structure

```text
.
├── docker-compose.yml       # Local PostgreSQL + MongoDB containers
├── database/
│   ├── schema.sql           # PostgreSQL tables, foreign keys, and indexes
│   └── seed.sql             # Sample SQL seed data
├── backend/                 # NestJS REST API (port 4000)
│   └── src/
│       ├── auth/            # Register, login, JWT guard, role guard
│       ├── users/           # User entity & user list endpoint
│       ├── tasks/           # Task CRUD, pagination, filter, search, sort
│       ├── comments/        # Task comments CRUD
│       ├── events/          # MongoDB event collection & reporting
│       └── seed.ts          # Seeds both PostgreSQL and MongoDB
├── frontend/                # Next.js web app (port 3000)
│   └── src/
│       ├── app/             # Login, Register, Tasks, Task Detail, Events pages
│       ├── components/      # Navbar, ProtectedRoute, TaskModal
│       └── lib/             # API client, Auth context, Event tracker
├── API.md                   # REST API reference
└── README.md
```

---

## Quick Start

### 1. Start Databases (PostgreSQL & MongoDB)

Using Docker Compose:

```bash
docker compose up -d
```

> `docker-compose.yml` automatically applies `database/schema.sql` when PostgreSQL starts for the first time.
>
> If you run PostgreSQL locally without Docker, create a `taskflow` database and run:
> ```bash
> psql -U postgres -d taskflow -f database/schema.sql
> ```

### 2. Configure & Start Backend (NestJS)

```bash
cd backend
cp .env.example .env
npm install
npm run seed          # Seeds demo users, tasks, comments (Postgres) & events (MongoDB)
npm run start:dev     # Runs on http://localhost:4000/api
```

Swagger API documentation is available at: `http://localhost:4000/api/docs`

### 3. Configure & Start Frontend (Next.js)

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev           # Runs on http://localhost:3000
```

### Demo Accounts (created by `npm run seed`)

| Role   | Email                | Password      | Permissions                                                                 |
| ------ | -------------------- | ------------- | --------------------------------------------------------------------------- |
| ADMIN  | `admin@example.com`  | `password123` | Full access: edit/delete any task or comment, view all users' event logs    |
| MEMBER | `member@example.com` | `password123` | Create tasks/comments, edit own/assigned tasks, delete own items/own events |

---

## Running Tests

### Backend Tests (Jest)

```bash
cd backend
npm test
```

Covers authentication (`AuthService`), task querying and role-based permissions (`TasksService`), and event logging/scoping (`EventsService`).

### Frontend Tests (Vitest + Testing Library)

```bash
cd frontend
npm test
```

Covers the event tracking client (`trackEvent`) and login UI behavior.

---

## Architecture & Key Design Decisions

### 1. Why PostgreSQL (SQL) + MongoDB (NoSQL)?

- **PostgreSQL** stores `users`, `tasks`, and `comments`. These entities have clear relationships (`tasks.created_by_id -> users.id`, `tasks.assignee_id -> users.id`, `comments.task_id -> tasks.id ON DELETE CASCADE`) and benefit from foreign-key integrity, strict schemas, and indexed filtering/sorting queries.
- **MongoDB** stores website analytics events (`events` collection). Tracking events are append-heavy and carry flexible `metadata` objects whose shape varies per event (e.g. `task_created` stores `{ taskId, priority }`, while `task_searched` stores `{ search, status, priority }`). A document store handles varying payloads without schema migrations.

### 2. Authentication & Role-Based Access Control (RBAC)

- Passwords are hashed using `bcryptjs` (10 salt rounds). `password_hash` is excluded from default entity queries (`select: false`).
- Stateless JWT tokens (`Authorization: Bearer <token>`) protect API routes via `JwtAuthGuard`.
- Public registration always assigns the `MEMBER` role to prevent privilege escalation.
- Ownership + role rules are enforced server-side in `TasksService`, `CommentsService`, and `EventsService`:
  - **Update task**: `ADMIN`, creator, or assignee.
  - **Delete task**: `ADMIN` or creator.
  - **Delete comment**: `ADMIN` or comment author.
  - **Review events (`GET /api/events`)**: `ADMIN` sees all users' events; `MEMBER` sees only their own events.

### 3. Security & Input Validation

- Global NestJS `ValidationPipe` with `whitelist: true` and `transform: true` strips unknown fields and validates every DTO.
- Sorting on `GET /api/tasks` maps `sortBy` through an explicit allowlist to prevent SQL injection.
- CORS is restricted to `FRONTEND_URL`.

### 4. Trade-offs (Time Constraints)

- **JWT Storage**: Tokens are stored in `localStorage` for simplicity during local development. In production, migrating to `HttpOnly`, `Secure`, `SameSite=Lax` cookies with refresh token rotation would harden against XSS.
- **Schema Management**: `database/schema.sql` provides an explicit SQL schema for reproducible setups, while TypeORM `synchronize` is enabled by default in local dev (`DB_SYNCHRONIZE=false` disables it in production). Using versioned TypeORM migrations would be the next step for team deployments.
- **Event Ingestion**: Events are sent directly to `POST /api/events` as fire-and-forget requests so tracking never blocks UI interactions. At higher scale, batching events on the client or buffering writes through a queue (e.g. Redis/BullMQ) would reduce write load.

---

## How to Verify Website Event Tracking

1. Sign in as **Admin** (`admin@example.com` / `password123`) on `http://localhost:3000/login`.
2. Perform a few actions in the app:
   - Create or edit a task on `/tasks` (`task_created`, `task_updated`, `task_status_changed`)
   - Search or filter tasks (`task_searched`)
   - Open a task and post a comment (`page_view`, `comment_added`)
3. Open **Event Tracker** (`/events`) from the top navigation bar:
   - View the summary cards showing total captured events and top event types.
   - Filter events by event name and inspect the timestamp, user email, page path, and JSON `metadata`.
   - Click **Send Test Event** to emit a `verification_ping` event and watch it appear immediately at the top of the table.
4. You can also verify directly via API or MongoDB:
   - Open browser DevTools → Network tab and check `POST /api/events` returning `201 Created`.
   - Call `GET /api/events` with a Bearer token (or test it in Swagger at `http://localhost:4000/api/docs`).
   - Query MongoDB directly: `db.events.find().sort({ createdAt: -1 }).limit(10)` inside the `taskflow_events` database.

---

## API Documentation

- Interactive Swagger UI: `http://localhost:4000/api/docs`
- Markdown reference: [API.md](./API.md)
