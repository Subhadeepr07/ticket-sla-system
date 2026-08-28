# 🎫 Ticket SLA System

A full-stack ticket management system with real-time **Service Level Agreement (SLA)** tracking, role-based access control, and a GraphQL API. Built as a support-desk platform where employees raise tickets, agents resolve them within defined SLA windows, and admins oversee everything.

---

## 📋 Table of Contents

- [Project Overview](#-project-overview)
- [Tech Stack](#-tech-stack)
- [Architecture Overview](#-architecture-overview)
- [Database Schema Overview](#-database-schema-overview)
- [SLA Calculation Approach](#-sla-calculation-approach)
- [Status Transition Rules](#-status-transition-rules)
- [Authentication Approach](#-authentication-approach)
- [Environment Variables](#-environment-variables)
- [Setup Instructions](#-setup-instructions)
- [Database Migration Instructions](#-database-migration-instructions)
- [Seed Instructions](#-seed-instructions)
- [How to Run the Backend](#-how-to-run-the-backend)
- [How to Run the Frontend](#-how-to-run-the-frontend)
- [How to Run Tests](#-how-to-run-tests)
- [Example GraphQL Queries / Mutations](#-example-graphql-queries--mutations)

---

## 📌 Project Overview

The **Ticket SLA System** is a help-desk application that allows:

| Role | Capabilities |
|---|---|
| **Employee** | Register, log in, raise support tickets, add comments to own tickets, view own ticket SLA status |
| **Agent** | View and manage assigned tickets, change ticket status, add comments (marks first-response), resolve tickets |
| **Admin** | Full access — see all tickets, assign agents, manage holidays, view dashboard analytics |

**Key features:**
- Ticket lifecycle management (OPEN → IN_PROGRESS → RESOLVED → CLOSED)
- Business-hours-aware SLA calculation (excludes weekends & public holidays)
- Real-time SLA state: `ON_TRACK`, `AT_RISK` (>75% time used), `BREACHED`
- First-response SLA tracking — automatically recorded when an agent/admin first comments
- Role-scoped ticket visibility
- Cursor-based pagination on ticket listings
- Dashboard with SLA breach/at-risk counts
- JWT-based authentication

---

## 🛠 Tech Stack

### Backend
| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Language | TypeScript |
| Framework | Express 5 |
| API | GraphQL via **graphql-yoga** |
| ORM | **Prisma** |
| Database | **PostgreSQL** |
| Auth | **JSON Web Tokens (JWT)** + **bcryptjs** |
| Date/Time | **Luxon** |
| Dev tooling | tsx (TypeScript execution) |

### Frontend
| Layer | Technology |
|---|---|
| Framework | **React 19** |
| Language | TypeScript |
| Bundler | **Vite** |
| Routing | React Router DOM v7 |
| HTTP Client | Axios |
| Linter | OXLint |

---

## 🏗 Architecture Overview

```
ticket-sla-system/
├── backend/                  # Express + GraphQL API
│   ├── prisma/
│   │   ├── schema.prisma     # Database schema definitions
│   │   └── migrations/       # SQL migration history
│   └── src/
│       ├── index.ts          # Server entry point — Express + Yoga setup
│       ├── db.ts             # Prisma client singleton
│       ├── graphql/
│       │   ├── schema.graphql  # GraphQL type definitions
│       │   ├── resolvers.ts    # Query & Mutation resolvers
│       │   └── context.ts      # Request context (auth user injection)
│       ├── services/
│       │   ├── slaService.ts   # Business-hours SLA engine
│       │   └── ticketService.ts # Ticket CRUD & status transitions
│       ├── controllers/
│       │   ├── authController.ts
│       │   └── ticketController.ts
│       ├── middleware/
│       │   └── authMiddleware.ts # JWT verification & role guards
│       └── routes/
│           ├── auth.ts
│           └── ticket.ts
└── frontend/                 # React SPA
    └── src/
        ├── api/
        │   └── axios.ts      # Axios instance with auth header injection
        ├── pages/
        │   ├── Login.tsx
        │   ├── Register.tsx
        │   ├── Dashboard.tsx
        │   ├── AllTickets.tsx
        │   ├── CreateTicket.tsx
        │   └── TicketDetails.tsx
        └── App.tsx            # Router setup
```

### Request Flow

```
Browser → React (Vite) → Axios → Express → graphql-yoga → Resolvers → Services → Prisma → PostgreSQL
                                         ↑
                               JWT verified in GraphQL context
```

Both REST (auth routes) and GraphQL coexist on the same Express server. GraphQL is served at `/graphql`, authenticated via the `Authorization: Bearer <token>` header which is decoded in the Yoga context factory.

---

## 🗄 Database Schema Overview

```
┌──────────────┐       ┌──────────────────────┐       ┌──────────────┐
│     User     │       │        Ticket        │       │   Comment    │
├──────────────┤       ├──────────────────────┤       ├──────────────┤
│ id (PK)      │──┐    │ id (PK)              │──┐    │ id (PK)      │
│ name         │  │    │ title                │  │    │ content      │
│ email        │  │    │ description          │  │    │ createdAt    │
│ password     │  │    │ priority             │  └──► │ ticketId (FK)│
│ role         │  │    │ status               │       │ authorId (FK)│──► User
│ createdAt    │  └──► │ reporterId (FK)      │       └──────────────┘
└──────────────┘       │ assigneeId (FK, NULL)│
                       │ createdAt            │       ┌──────────────┐
                       │ firstResponseAt      │       │   Holiday    │
                       │ resolvedAt           │       ├──────────────┤
                       └──────────────────────┘       │ id (PK)      │
                                                       │ name         │
                                                       │ holidayDate  │
                                                       │ createdAt    │
                                                       └──────────────┘
```

### Enums

| Enum | Values |
|---|---|
| `UserRole` | `EMPLOYEE`, `AGENT`, `ADMIN` |
| `TicketPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `TicketStatus` | `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` |

### Key design decisions
- `firstResponseAt` is `NULL` until an agent/admin posts the first comment — used to freeze the first-response SLA clock.
- `resolvedAt` is `NULL` until the ticket transitions to `RESOLVED` — used to freeze the resolution SLA clock.
- `Holiday` table is seeded with public holidays; the SLA engine queries it to skip non-business days.

---

## ⏱ SLA Calculation Approach

SLA targets are defined per priority in **business minutes** (Mon–Fri, 09:00–18:00 IST, excluding public holidays):

| Priority | First Response | Resolution |
|---|---|---|
| `URGENT` | 60 min (1 hr) | 240 min (4 hrs) |
| `HIGH` | 240 min (4 hrs) | 1440 min (1 day) |
| `MEDIUM` | 480 min (8 hrs) | 2880 min (2 days) |
| `LOW` | 1440 min (1 day) | 4320 min (3 days) |

### Algorithm — `addBusinessMinutes(startDate, minutes)`

1. If `startDate` is outside business hours (weekend, holiday, or before 09:00 / after 18:00), fast-forward to the next business day's 09:00.
2. Compute available minutes remaining in the current business day.
3. If `minutes <= available`, add them directly and return.
4. Otherwise subtract the available minutes, roll over to the next business day's 09:00, and repeat.

### SLA State computation

```
elapsed = businessMinutesBetween(ticket.createdAt, now)
percentUsed = elapsed / target

if elapsed >= target   → BREACHED
if percentUsed > 0.75  → AT_RISK
else                   → ON_TRACK
```

- **First-response clock** freezes when `firstResponseAt` is set (first agent/admin comment).
- **Resolution clock** freezes when `resolvedAt` is set (status → RESOLVED).
- Once a clock is frozen, the SLA state reflects the actual elapsed time at the moment of completion (can be `ON_TRACK`, `AT_RISK`, or `BREACHED`).

### Business timezone

Configurable via `BUSINESS_TIMEZONE` env var (default: `Asia/Kolkata`). All SLA windows are evaluated in this timezone.

---

## 🔄 Status Transition Rules

Tickets follow a **strict linear state machine** — no skipping or reversing:

```
OPEN ──► IN_PROGRESS ──► RESOLVED ──► CLOSED
```

| From | Allowed Transitions |
|---|---|
| `OPEN` | `IN_PROGRESS` |
| `IN_PROGRESS` | `RESOLVED` |
| `RESOLVED` | `CLOSED` |
| `CLOSED` | *(terminal — no further transitions)* |

Any attempt to transition outside these rules throws `INVALID_STATUS_TRANSITION`.

**Side effects:**
- `OPEN → IN_PROGRESS`: no automatic timestamp set.
- `IN_PROGRESS → RESOLVED`: `resolvedAt` is stamped with the current UTC timestamp. Resolution SLA clock freezes.
- First agent/admin comment on a ticket: `firstResponseAt` is stamped inside a DB transaction. First-response SLA clock freezes.

**Authorization:** Only `AGENT` and `ADMIN` roles can change ticket status or assign tickets.

---

## 🔐 Authentication Approach

The system uses **JWT (JSON Web Tokens)** with **bcrypt** password hashing.

### Registration / Login flow

```
POST /graphql  { mutation: register(...) }
         │
         ▼
  bcryptjs.hash(password, 10)   ← password never stored in plaintext
         │
         ▼
  prisma.user.create(...)
         │
         ▼
  jwt.sign({ id, email, role }, JWT_SECRET, { expiresIn: '7d' })
         │
         ▼
  { token, user }   ← returned to client
```

### Authenticated requests

```
Client sends:  Authorization: Bearer <token>
                     │
                     ▼
        graphql-yoga context factory
                     │
                     ▼
        jwt.verify(token, JWT_SECRET)
                     │
                  decoded user
                     │
            injected into context.user
                     │
           resolvers call requireAuth()
```

- Token expiry: **7 days**.
- Tokens are stored in `localStorage` on the client.
- Role guards: `requireAuth()` (any role), `requireAgentOrAdmin()` (AGENT | ADMIN).

---

## 🌍 Environment Variables

Create a `.env` file in `backend/`:

```env
# PostgreSQL connection
DB_USER=postgres
DB_HOST=localhost
DB_NAME=ticket_sla_db
DB_PASSWORD=your_password_here
DB_PORT=5432

# Prisma connection string
DATABASE_URL="postgresql://postgres:your_password_here@localhost:5432/ticket_sla_db?schema=public"

# JWT signing secret — use a long random string in production
JWT_SECRET=your_super_secret_key_here

# SLA business timezone (IANA timezone identifier)
BUSINESS_TIMEZONE=Asia/Kolkata
```

> ⚠️ Never commit your real `.env` file. The `.gitignore` excludes it automatically.

---

## 🚀 Setup Instructions

### Prerequisites

- **Node.js** v18 or later
- **PostgreSQL** v14 or later (running locally or via Docker)
- **npm** v9 or later

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/ticket-sla-system.git
cd ticket-sla-system
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Install frontend dependencies

```bash
cd ../frontend
npm install
```

### 4. Configure environment

```bash
cd ../backend
cp .env.example .env
# Edit .env with your PostgreSQL credentials and JWT secret
```

### 5. Create the PostgreSQL database

```sql
CREATE DATABASE ticket_sla_db;
```

Or via CLI:

```bash
psql -U postgres -c "CREATE DATABASE ticket_sla_db;"
```

---

## 🗃 Database Migration Instructions

All migrations live in `backend/prisma/migrations/`.

```bash
cd backend

# Apply all pending migrations to the database
npx prisma migrate deploy

# (Development) Create a new migration after schema changes
npx prisma migrate dev --name <migration_name>

# Inspect the current schema in Prisma Studio
npx prisma studio
```

After migrations, regenerate the Prisma client if needed:

```bash
npx prisma generate
```

---

## 🌱 Seed Instructions

To populate the database with sample holidays and test users:

```bash
cd backend

# Run the seed script (if present)
npx prisma db seed
```

Or insert holidays manually via Prisma Studio (`npx prisma studio`) or SQL:

```sql
-- Example holidays (India)
INSERT INTO "Holiday" (name, "holidayDate") VALUES
  ('Independence Day', '2025-08-15'),
  ('Gandhi Jayanti',   '2025-10-02'),
  ('Diwali',           '2025-10-20'),
  ('Christmas',        '2025-12-25');
```

To create test users, use the `register` GraphQL mutation (see [Example GraphQL Queries](#-example-graphql-queries--mutations)).

---

## ▶️ How to Run the Backend

```bash
cd backend

# Development mode (auto-reloads on file changes)
npm run dev

# The server starts on http://localhost:5000
# GraphQL playground: http://localhost:5000/graphql
```

For production:

```bash
npm run build        # Compile TypeScript → dist/
npm run start        # Run compiled output
```

---

## 🖥 How to Run the Frontend

```bash
cd frontend

# Development mode with hot reload
npm run dev

# Runs at http://localhost:5173
```

For production build:

```bash
npm run build        # Outputs to dist/
npm run preview      # Preview the production build locally
```

> **Note:** The frontend proxies API calls to `http://localhost:5000`. Make sure the backend is running before starting the frontend.

---

## 🧪 How to Run Tests

### Frontend linting

```bash
cd frontend
npm run lint         # OXLint static analysis
```

### Manual API testing

Use the built-in **GraphiQL playground** at `http://localhost:5000/graphql` to execute queries and mutations interactively.

You can also use **Postman** or **Insomnia**:
- Set `Content-Type: application/json`
- Set `Authorization: Bearer <your_jwt_token>`
- POST to `http://localhost:5000/graphql`

---

## 📡 Example GraphQL Queries / Mutations

All requests go to: `POST http://localhost:5000/graphql`

Add header for authenticated requests:
```
Authorization: Bearer <jwt_token>
```

---

### 🔑 Authentication

#### Register a new user

```graphql
mutation Register {
  register(
    name: "Alice Smith"
    email: "alice@example.com"
    password: "secret123"
    role: EMPLOYEE
  ) {
    token
    user {
      id
      name
      email
      role
    }
  }
}
```

#### Login

```graphql
mutation Login {
  login(
    email: "alice@example.com"
    password: "secret123"
  ) {
    token
    user {
      id
      name
      role
    }
  }
}
```

---

### 🎫 Tickets

#### Create a ticket

```graphql
mutation CreateTicket {
  createTicket(
    title: "Login page is broken"
    description: "Cannot log in with valid credentials — getting 500 error."
    priority: HIGH
  ) {
    id
    title
    priority
    status
    sla {
      firstResponseDueAt
      resolutionDueAt
      firstResponseState
      resolutionState
      firstResponseRemainingMinutes
      resolutionRemainingMinutes
    }
  }
}
```

#### List tickets with filters and pagination

```graphql
query ListTickets {
  tickets(
    status: OPEN
    priority: HIGH
    slaState: AT_RISK
    take: 10
  ) {
    edges {
      cursor
      node {
        id
        title
        priority
        status
        reporter { name email }
        assignee { name email }
        sla {
          firstResponseState
          resolutionState
          firstResponseRemainingMinutes
        }
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

#### Fetch a single ticket with SLA details

```graphql
query GetTicket {
  ticket(id: "1") {
    id
    title
    description
    priority
    status
    createdAt
    firstResponseAt
    resolvedAt
    reporter { name email role }
    assignee { name email role }
    comments {
      id
      content
      createdAt
      author { name role }
    }
    sla {
      firstResponseDueAt
      resolutionDueAt
      firstResponseState
      resolutionState
      firstResponseRemainingMinutes
      resolutionRemainingMinutes
    }
  }
}
```

---

### 👥 Agent / Admin Actions

#### Assign a ticket to an agent (AGENT or ADMIN only)

```graphql
mutation AssignTicket {
  assignTicket(ticketId: "1", assigneeId: "3") {
    id
    assignee { name email }
    status
  }
}
```

#### Change ticket status (AGENT or ADMIN only)

```graphql
mutation ChangeStatus {
  changeTicketStatus(ticketId: "1", status: IN_PROGRESS) {
    id
    status
    sla {
      resolutionState
      resolutionRemainingMinutes
    }
  }
}
```

#### Resolve a ticket (AGENT or ADMIN only)

```graphql
mutation ResolveTicket {
  resolveTicket(ticketId: "1") {
    id
    status
    resolvedAt
    sla {
      resolutionState
    }
  }
}
```

---

### 💬 Comments

#### Add a comment (any authenticated user)

```graphql
mutation AddComment {
  addComment(
    ticketId: "1"
    content: "We are investigating the issue. A fix will be deployed soon."
  ) {
    id
    content
    createdAt
    author {
      name
      role
    }
  }
}
```

> **Note:** The first comment by an AGENT or ADMIN automatically sets `firstResponseAt`, freezing the first-response SLA clock.

---

### 📊 Dashboard

#### Get SLA dashboard stats (scoped by role)

```graphql
query Dashboard {
  dashboard {
    totalTickets
    openTickets
    inProgressTickets
    resolvedTickets
    closedTickets
    breachedTickets
    atRiskTickets
  }
}
```

---

### 🎉 Holidays

#### List all holidays

```graphql
query Holidays {
  holidays {
    id
    name
    holidayDate
  }
}
```

---

## 📁 Project Structure at a Glance

```
ticket-sla-system/
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   └── src/
│       ├── index.ts
│       ├── db.ts
│       ├── graphql/
│       │   ├── schema.graphql
│       │   ├── resolvers.ts
│       │   └── context.ts
│       ├── services/
│       │   ├── slaService.ts
│       │   └── ticketService.ts
│       ├── controllers/
│       │   ├── authController.ts
│       │   └── ticketController.ts
│       ├── middleware/
│       │   └── authMiddleware.ts
│       └── routes/
│           ├── auth.ts
│           └── ticket.ts
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── App.tsx
        ├── api/
        │   └── axios.ts
        └── pages/
            ├── Login.tsx
            ├── Register.tsx
            ├── Dashboard.tsx
            ├── AllTickets.tsx
            ├── CreateTicket.tsx
            └── TicketDetails.tsx
```

---

## 📝 License

MIT
