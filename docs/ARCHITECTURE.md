# QuarterPath architecture

## Decision

Use one repository with npm workspaces and two independently deployable sibling applications:

```text
Browser
  └── frontend/ (React + Vite)
        └── HTTPS JSON /api/v1
              └── backend/ (Node.js + Express)
                    └── services and Sequelize models
                          └── MySQL 8
```

This keeps local development convenient without mixing server code into the client build. The root package contains orchestration only; there are no application dependencies at the root.

## Frontend boundaries

- `app/`: router and application-wide providers.
- `components/`: reusable layout and presentational components.
- `features/`: vertical product modules. Each feature should own its page, hooks, API adapter, and feature-specific components.
- `lib/`: shared infrastructure such as the configured HTTP client.
- `styles/`: design tokens and truly global styling.

Server data should be fetched through feature API modules. Authentication state should eventually live in an `AuthProvider`; access tokens should be short-lived and kept in memory while refresh credentials use a secure, HTTP-only cookie.

## Backend boundaries

- `routes/`: HTTP method and path declarations only.
- `controllers/`: translate HTTP requests into service calls and responses.
- `services/`: business rules and transaction boundaries.
- `models/`: Sequelize definitions and relationships.
- `validators/`: Zod request schemas.
- `middleware/`: authentication, authorization, validation, and error handling.
- `migrations/`: versioned schema history; production must never depend on `sequelize.sync()`.

Controllers must not directly compose complex Sequelize queries. Put orchestration in services so it can be tested without an HTTP transport.

## Initial data model

```text
User 1 ── * Plan 1 ── 4 Quarter 1 ── * Goal
                 │                        │
                 ├── * Task * ────────────┘ (goal is optional)
                 └── * Review
```

- A plan belongs to a user and a year. The unique `(user_id, year)` key prevents duplicate annual workspaces.
- A quarter belongs to a plan. `(plan_id, number)` is unique and `number` must be validated as 1–4 at the API boundary.
- A goal belongs to exactly one quarter.
- A task belongs to the annual plan and may link to a goal. The service must verify that linked goals belong to the same plan and scheduled quarter.
- Reviews use a type and canonical start date. The unique key prevents duplicate reviews for the same period.

## Security and operational baseline

- Validate all environment variables and request bodies.
- Hash passwords with bcrypt; never store raw passwords.
- Use short access tokens and rotating refresh tokens in HTTP-only, `Secure`, `SameSite` cookies.
- Enforce ownership in every planner query (`user_id` through the plan relationship).
- Restrict CORS to the configured frontend origin.
- Add rate limiting to auth endpoints before public deployment.
- Run migrations in the deployment release step and back up MySQL before destructive migrations.
- Add structured logs and request IDs before production.

## Recommended implementation slices

1. Authentication and account ownership.
2. Annual plan and four-quarter bootstrap transaction.
3. Quarter and goal CRUD.
4. Task CRUD, calendar queries, and status transitions.
5. Review CRUD.
6. Aggregated dashboard and report queries.
7. CSV/JSON export and import jobs.

Each slice should include API validation, service tests, route tests, and the matching React feature before starting the next slice.
