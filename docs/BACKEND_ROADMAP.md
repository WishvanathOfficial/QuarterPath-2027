# Backend roadmap

## Starting point and invariant

## Coverage review against the React planner

The starting checkout has the contract, initial tables, milestone and task/review extensions, a development seeder, auth routes and a static summary. The previously reviewed annual patch is absent. The static summary cannot supply account data. The ordered worklist below tracks delivery across stages.

| Area                       | Gap and acceptance criteria                                                                                                                                                                                                                                                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–2 Contract and schema    | Add a reversible plan version for existing rows. Define ordered three-slot milestones including blanks. Test simultaneous initialization, migration undo/reapply and stale writes across editors. Before import, reconcile nullable legacy review keys, completed timestamps and duplicate periods.                                            |
| 3 Account lifecycle        | Replace browser password checks for server accounts. Restore via rotating cookie, keep bearer tokens in memory, serialize refresh and reject identity changes. Clear stale Redux responses on logout. Before release test concurrent registration, refresh replay, expiry, rate limits, production secrets, cookie origin and configured TTLs. |
| 4 Planning                 | Dashboard, shell, quarter and month pages bypass Redux via storage listeners. Route real reads and saves through typed thunks, protect drafts on failure, show loading/retry and preserve untouched months and focus. Never silently fall back to browser writes.                                                                              |
| 5 Goals and tasks          | Cover goal edits and unlinking, global quick add, dashboard toggles, quarterly and monthly editors, daily filters, calendar moves and completion toggles. Recheck goal links on date changes. Test date-only actual vs scheduled completion, invalid dates and year edges.                                                                     |
| 6 Reviews and reporting    | Cover review history, selected date, canonical period upsert, sidebar yearly progress, goal/category breakdowns, daily and monthly totals, zero denominators and dashboard parity. Replace the public placeholder before using server aggregates.                                                                                              |
| 7 Data management          | Settings needs owner-scoped backup, preview, restore, explicit reset confirmation, transactional version checks and retry safety. Preserve old profiles and plan keys until verified migration. Keep sidebar preferences local.                                                                                                                |
| 8–9 Release and regression | Test Pages without an API, same-origin proxy and credentialed CORS, failure recovery, tab conflicts, sign-out during loads and switching between demo and two accounts. Automate migrations, restore drills and browser navigation in CI.                                                                                                      |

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

**Suggested order:** complete and review one stage at a time. Track dependencies using the numbered worklist.

## API integration worklist

The [schema gap review](BACKEND_SCHEMA_GAP_REVIEW.md) is complete. The cutover is incremental. Follow RoutineMate's feature API → typed mapper → Redux thunk → slice/selector → screen pattern, and its backend route → validator → controller → service → model pattern. Apply strict typing, request validation, ownership checks, small migrations, and meaningful tests.

1. **Contract:** Specify request and response types for plans, quarters, monthly milestones, goals, tasks, reviews, dashboard, reports, and backup. Map browser statuses, priorities, IDs, and date-only completion values explicitly. Define review period keys, selected dates, and safe full-plan replacement.
2. **Database:** Add reversible migrations for monthly milestones, task category, review date identity, and refresh sessions. Align models and associations. Check migrations on empty and existing disposable databases, including undo and reapply. Add development/test seeders separately; leave the public demo seed in the browser.
3. **Authentication:** Implement register, login, refresh, logout, and current-user routes. Hash passwords on the server, rotate and revoke refresh sessions, keep access credentials in frontend memory, and require ownership on every planner query. A saved browser session is not server authentication.
4. **Plan and quarters:** Implement annual plan read/create/update, quarter theme/focus, and three monthly milestones. Wire the dashboard, quarter, and monthly screens through typed API methods and Redux thunks for server users. Test navigation, save, reload, and account separation.
5. **Goals and tasks:** Implement goal and task CRUD, calendar queries, and completion-date changes. Validate that a linked goal belongs to the same user's plan and quarter. Match current goal deletion behavior by unlinking its tasks. Wire the daily and monthly interactions; test edits, deletes, dates, and failed saves.
6. **Reviews and reports:** Implement canonical weekly/monthly/quarterly/annual review upsert and history, then dashboard/report calculations matching current UI definitions. Test weeks crossing a year boundary and empty plans. Wire review and report screens.
7. **Backup and account migration:** Add validated JSON export/import with preview, conflict handling, transaction, and idempotent retry. Existing local users must establish a server password; browser SHA-256 digests cannot serve as server password hashes. Keep browser backups until users verify imported data.
8. **Public deployment:** Host API and database separately from GitHub Pages. Verify the chosen domain and refresh-cookie arrangement in real browsers; cross-site cookies may require a same-site domain/proxy or special cookie settings and browser compatibility checks. Configure HTTPS, CORS, CSRF protection where applicable, production secrets, rate limits, migrations, backups, logging, and CI checks.
9. **Final regression:** Exercise sign-up, sign-in, every planner feature, import/export, refresh/logout, account isolation, and Explore demo with the API both available and unavailable. Preserve demo storage and behavior throughout all earlier tasks.

## Delivery status

| Worklist | Status and evidence                                                                                                                                                                                                                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–4      | Implemented locally. Schema changes include the annual version and nullable last import receipt. Authentication, session renewal, dashboard, vision and quarter/month edits use server data.                                                                                                                                                       |
| 5        | Goals and tasks are wired across quick add, overview, quarter, monthly and daily screens. The calendar can filter by scheduled or actual completion date. Browser checks covered a linked goal, a task scheduled and completed on different days, editing and reload. Local unit tests simulate foreign IDs, unlinking, stale writes and deletion. |
| 6        | Canonical review upsert, history, dashboard, reports and CSV are implemented. Browser checks covered a weekly reflection spanning 2026/2027 and Q4 reporting. Server totals and the UI distinguish scheduled work from actual completion dates.                                                                                                    |
| 7        | Settings offers JSON download, preview, explicit replacement, blank-plan reset and local profile recovery. Existing browser storage stays intact. Preview was checked with a real account. Replacement and idempotent retry passed on isolated MySQL. Keep these checks off personal databases.                                                    |
| 8        | Prepared locally. Production startup guards, request limits, same-site cookies, auth origin checks, a single-process login throttle, atomic refresh rotation and a separate checks workflow are in place. Hosted checks passed for the earlier main commit. Backend deployment is pending.                                                         |
| 9        | Local browser and unit regression checks cover normal and delayed loading, errors, retry, duplicate submit protection, reduced motion, account changes and offline demo. Local rollback and recovery drills passed. Hosted checks remain pending.                                                                                                  |

### Local recovery rehearsal

The isolated MySQL 9.3 regression passed both integration suites, repeated migrations, four reversals and reapplication. This covers competing writes, account isolation, session rotation and replacement retries. The hosted MySQL 8.4 run below covers the earlier main commit.

Run `npm run test:recovery -w backend` from the repository root as a regular user with MySQL Server, mysql and mysqldump on PATH. On macOS with the MySQL installer use `PATH="/usr/local/mysql/bin:$PATH" npm run test:recovery -w backend`.

The drill creates two private, socket-only MySQL instances, migrates and seeds synthetic records and encrypts a logical dump with a one-use in-memory AES-GCM key. It rejects a damaged copy before restoring the intact backup into the second instance. The local run matched all nine table counts and the account, plan, quarter, goal and task relationship. The script removes temporary data on normal completion or handled failure. It never reads live planner records. This rehearsal does not verify production key retrieval, scheduled backups or recovery time.

### API integration audit and follow-up order

[Hosted Planner checks](https://github.com/WishvanathOfficial/QuarterPath-2027/actions/runs/53267170629) passed on commit `6823752`, including the paginated queries, MySQL 8.4 migration checks and integration tests. [GitHub Pages](https://github.com/WishvanathOfficial/QuarterPath-2027/actions/runs/53267151635) published that frontend. The browser suite and session recovery changes below are newer than those runs.

The backend now uses TypeScript throughout, including the ESLint configuration, recovery drill, CLI configuration, seed and migrations. Database source files use the TypeScript CommonJS extension so compiled filenames match all five existing migration records. The original database showed all five applied without running migrations against it.

1. **Account changes and downloads — implemented locally.** Register, login, refresh and logout use the auth feature API. Refresh returns the current user, so a separate GET /auth/me is unnecessary on every load. The shared client checks session identity after successful responses and before retries. A controlled test signs out while CSV is pending and verifies rejection.
2. **CSV — implemented locally.** Signed-in exports use the authenticated CSV endpoint with a period and displayed plan version. JSON backup, preview and restore already use authenticated requests. Chrome checks with controlled responses covered stale export, retry and a demo download without network requests. Verify the deployed attachment headers and contents on staging.
3. **Reports and dashboard — implemented locally.** Signed-in reports request server metrics for the period and as-of date. The screen keeps the loaded plan available during errors, with retry and reload actions. Responses are checked against owner, request, version and period. Dashboard totals are included in annual reads and writes, avoiding a duplicate GET /dashboard. Demo reporting remains local.
4. **Calendar, goals and history — implemented locally.** The daily and monthly screens read scheduled tasks by month. Quarter goals and review history use the paged endpoints. Queries count and filter by owner in SQL. The client follows offsets in batches of 100, discards mixed-version results and retains the complete annual snapshot for editing, cross-month completion dates and fallback. Isolated MySQL tests covered ordering, filters, boundaries and account separation. Chrome checks with controlled responses covered all four screens and zero demo API requests. Measure larger plans before reducing the annual response.
5. **Conflict and session recovery.** Ten local Playwright tests exercise a production build in Chrome with intercepted API responses. Annual vision, quarter, goal, milestone, task and review drafts survived a version conflict and in-place reload. The suite also checks a failed reload, Escape in a stacked dialog, oversized files, identical import retry after a lost response, session retry, expired refresh, failed logout and all seven demo screens without API calls. The database suite separately verifies idempotent replacement. Run the new browser step on the hosted runner after the next push and repeat against a real staging API before release.
6. **Hosting.** GitHub Pages published the frontend only. Verify the hosted API base URL, HTTPS, cookies, CORS and authenticated reload on staging. Keep local-only checks distinct from deployment approval.

### Remaining release checks in order

1. Re-run `.github/workflows/planner-checks.yml` after integration changes on an isolated runner. Verify rollback/reapply, competing refreshes, ownership and destructive replacement before release. Keep test jobs away from personal databases.
2. Choose same-site frontend/API origins, configure HTTPS, credentialed CORS, independent signing secrets and database credentials, and set a shared rate limit at the edge. Do not trust forwarded IPs without an explicit proxy policy. Verify refresh and logout in real deployment browsers. Cross-site cookies need a separate CSRF and compatibility review.
3. Take an encrypted database backup, restore it to an isolated instance and compare counts and representative linked records. Run migrations before API rollout. On failure stop writes, roll back the application and restore the verified snapshot if necessary. Do not undo production migrations blindly. Configure log retention, availability checks and backup alerts.
4. Repeat all screens on staging, including export, preview, replacement, retries, conflicting tabs and offline demo. Deploy only after approval. The static Pages workflow does not host the API.

## Implementation and verification

Following the local RoutineMate architecture, React editors dispatch Redux Toolkit thunks through feature adapters and a shared Axios client. The client keeps access tokens in memory and uses an owner hint in session storage to refresh on reload. The cookie must authenticate the same owner. A single in-flight refresh serves concurrent 401s. Redux checks request and owner identity before accepting a response. Demo uses the existing seeded browser plan and storage events without calling auth or planner endpoints.

Express authenticates requests and validates path, query and body with Zod. The service locks the owner before first creation, locks the annual row, checks the shared version and commits changes and the increment together. Each annual response projects selected columns in deterministic order. The frontend converts quarter rows into the existing keyed plan, preserves milestone positions and maps task labels and dates. See [implemented routes](API.md).

For regression checks use a separate disposable MySQL server. The CLI appends _test in test mode, so migrate with NODE_ENV=test and DB_NAME=quarterpath before running npm run test:db -w backend on the same isolated host and port. Test the latest undo and reapply first. Verify a registered account can edit vision, a quarter and a single month, then reload and check the other slots. Sign out and check an empty second account. Block API calls and exercise all seven demo screens, edit, reload and sign out with zero API requests.
