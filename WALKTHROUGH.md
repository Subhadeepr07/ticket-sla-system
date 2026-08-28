# Project Walkthrough — Ticket SLA System

## Overview

I built a full-stack Support Ticket & SLA Tracker with a GraphQL API backend and a React frontend. The system supports three user roles — Employee, Agent, and Admin — each with scoped access to tickets. The core challenge was implementing a business-hours-aware SLA engine that correctly skips weekends and public holidays.

---

## Tech Stack

- **Backend:** Node.js + TypeScript, Express 5, GraphQL Yoga, Prisma ORM, PostgreSQL, JWT + bcryptjs, Luxon
- **Frontend:** React 19, Vite, TypeScript, React Router v7, Axios

---

## Database Design

Four models: `User`, `Ticket`, `Comment`, and `Holiday`. The two key fields on `Ticket` are `firstResponseAt` and `resolvedAt` — both start as `NULL` and get stamped with a timestamp at specific lifecycle events. These timestamps are used to freeze the respective SLA clocks.

---

## Authentication

JWT-based auth with bcrypt password hashing. On login/register, the server returns a signed token (7-day expiry). Every GraphQL request reads the `Authorization: Bearer` header, verifies the token in the context factory, and injects the decoded user into the resolver context. Role guards (`requireAuth`, `requireAgentOrAdmin`) are called at the top of each resolver.

---

## SLA Calculation

SLA targets are defined in business minutes per priority:

| Priority | First Response | Resolution |
|---|---|---|
| URGENT | 60 min | 240 min |
| HIGH | 240 min | 1440 min |
| MEDIUM | 480 min | 2880 min |
| LOW | 1440 min | 4320 min |

Business hours are Mon–Fri, 09:00–18:00 in a configurable IANA timezone (default: Asia/Kolkata). The `addBusinessMinutes` function advances time day-by-day through business windows, skipping weekends and any dates in the `Holiday` table. `getBusinessMinutesBetween` counts elapsed business minutes between two timestamps.

SLA state is then computed as:
- `elapsed >= target` → **BREACHED**
- `elapsed / target > 0.75` → **AT_RISK**
- Otherwise → **ON_TRACK**

The first-response clock freezes the moment an Agent or Admin posts their first comment (handled atomically in a DB transaction). The resolution clock freezes when the ticket moves to `RESOLVED`.

---

## Status Transitions

Tickets follow a strict linear state machine — no skipping, no reversing:

```
OPEN → IN_PROGRESS → RESOLVED → CLOSED
```

Any invalid transition throws `INVALID_STATUS_TRANSITION`. Only Agents and Admins can change status or assign tickets.

---

## GraphQL API

A single `/graphql` endpoint exposes:
- **Queries:** `tickets` (with filters + cursor pagination), `ticket`, `dashboard`, `users`, `holidays`
- **Mutations:** `register`, `login`, `createTicket`, `assignTicket`, `changeTicketStatus`, `addComment`, `resolveTicket`

Every `Ticket` type includes a nested `sla` field with due dates, remaining minutes, and state — computed fresh on each query.

---

## Frontend

Six pages built in React: Login, Register, Dashboard (SLA stats), All Tickets (with filters), Create Ticket, and Ticket Details (comments, status management, SLA timers). All GraphQL calls go through an Axios instance that auto-attaches the JWT from localStorage.

---

## Key Decisions & Tradeoffs

- **Single Express server** for both REST and GraphQL — keeps deployment simple
- **graphql-yoga** over Apollo — lighter, zero-config, built-in GraphiQL playground
- **In-memory SLA filtering** on the ticket list — simple at this scale, but would need to move to a DB-computed column for production
- **Minute-by-minute SLA counting** — correct and easy to reason about; a mathematical approach would be faster for very large time gaps
- **No refresh tokens** — kept simple with 7-day JWT expiry; httpOnly cookies + refresh rotation would be the production approach

---

## What I'd Improve With More Time

- Unit tests for `slaService.ts` covering holiday/weekend edge cases
- DB-native SLA state via computed columns or materialized views
- Docker Compose for one-command local setup
- Admin UI for managing holidays
- Real-time SLA updates via WebSocket or polling

---

## Links

- **Repository:** https://github.com/Subhadeepr07/ticket-sla-system
- **Pull Request:** https://github.com/Subhadeepr07/ticket-sla-system/pull/1
