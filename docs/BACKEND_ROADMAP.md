# Backend roadmap

## Starting point and invariant

The backend already uses TypeScript with Express routes, controllers, services, Sequelize models, and a migration for users, plans, quarters, goals, tasks, and reviews. Only health and planner summary endpoints exist today. The frontend's accounts and plans remain in browser storage.

**Keep Explore demo independent of the API.** Each visitor gets the existing seeded demo plan in their own browser. Demo sign-in, editing, refresh, and navigation must continue to work when the API is unavailable. Never create a shared server-side demo account or send demo changes to the API. Add a regression test for this boundary at every integration stage.

RoutineMate supplies the organizational pattern: thin routes, request validation, controllers for HTTP concerns, services for business rules, models and migrations for persistence, and focused tests. Implement only the planner's domain; do not copy RoutineMate's unrelated modules.

## Stage 1 — Schema and migration foundation

- Compare the existing browser plan shape and all UI operations with the six current tables. Record gaps before changing the schema: quarterly themes and focus, monthly milestones, task links and completion data, review period fields, and import/export metadata.
- Add incremental, reversible Sequelize migrations for required fields, constraints, foreign keys, indexes, and an auth refresh-session table. Never rewrite a migration already applied in an environment or use `sequelize.sync()` to change schema.
- Match model definitions and associations to migrations. Define stable IDs and ownership relationships so every planner row belongs to one user.
- Add migration tests against a fresh database and an already migrated database; test rollback for each new migration and reapply it. Run `db:migrate:status` and `db:migrate` in CI using a disposable database.
- Keep seeders separate from migrations. Add deterministic, idempotent **development/test-only** seeders for planner examples, with `down` functions. Do not seed a public production account. The published browser demo keeps its own existing local seed.

## Stage 2 — Authentication and authorization

- Add validated register, login, refresh, logout, and current-user endpoints following RoutineMate's route → validator → controller → service arrangement. Use a server-side password hash, unique normalized email, short-lived access tokens, and rotating revocable refresh tokens in secure HTTP-only cookies.
- Add authentication middleware and enforce ownership in service queries for every plan, quarter, goal, task, review, and backup endpoint. A logged-in user may access only their own records; admin roles are unnecessary for the initial planner.
- Configure CORS, cookie settings, secrets, rate limits, request size limits, and error responses for the eventual API origin. Never expose secrets in the static Pages build.
- Test invalid input, duplicate accounts, refresh rotation/revocation, expired sessions, cross-user access, and sign-out. Keep the demo path entirely local.

## Stage 3 — Planner API

- Add plan and quarterly-goal endpoints, then task and calendar endpoints, then reviews and reports. Keep controllers thin; place date rules, progress calculations, and ownership checks in services. Validate request body, path, and query data with Zod.
- Use transactions for multi-record changes, predictable pagination and ordering for list endpoints, and consistent API response/error envelopes. Add integration tests for each feature and account isolation.
- Preserve the 2027 planning rules and current browser data shape through explicit API adapters rather than coupling database rows directly to UI components.

## Stage 4 — Frontend integration and existing-data migration

- Put API calls behind the existing typed `auth.api` and `planner.api` boundaries and Redux thunks/selectors. Normal accounts use the backend; `user.demo` continues using browser storage and the built-in demo seed.
- Provide an explicit, reviewable import path for existing browser accounts and plans. Export a backup first, validate and map legacy records, avoid duplicate imports, and never silently remove the local copy. Browser password digests are not transferable as authenticated server passwords; users must set a server password through a verified migration flow.
- Verify navigation, create/edit/delete, save errors, reload persistence, account separation, backup/restore, and offline demo behavior in the browser before switching normal accounts to the API.

## Stage 5 — Deployment and operations

- Deploy the API and database separately from GitHub Pages. Configure environment-specific API URL, HTTPS, CORS, migrations on release, logging, health checks, backups, and restore drills.
- Run build, typecheck, lint, tests, migration checks, and API security checks in CI. Use a staging environment to test schema changes and data import before production.
- Document setup, migration and seeder commands, environment variables, deployment and rollback, and the public demo boundary.

**Suggested order:** complete and review one stage at a time. The first backend implementation task is the schema gap review and migration plan in Stage 1.
