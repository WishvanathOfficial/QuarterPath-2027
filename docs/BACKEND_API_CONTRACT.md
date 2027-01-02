# QuarterPath API and data contract — phase one

This contract defines the first backend implementation boundary. The current browser Plan remains the reference for user-visible behavior. API responses use `{ "data": ... }`; errors use the structure in [API.md](API.md). All planner routes require a server-authenticated user and scope records through that user's annual plan. Explore demo remains local.

## Annual snapshot

`GET /api/v1/plans/2027` returns a complete plan snapshot with `id`, `year`, `vision`, `version`, `quarters`, `goals`, `tasks`, and `reviews`. Empty collections are arrays; absent quarter rows are omitted. The API returns stable UUIDs. A new account receives an empty 2027 plan when first requested. Full replacement requires the last observed `version`; a stale version returns a conflict rather than overwriting another tab's work.

## Field mapping

| Browser value                                                                      | API/database representation                                                                             | Rule                                                                                                                                      |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Quarter map key `1`–`4`, theme, focus, three `months` strings                      | Quarter number, theme, focus and ordered month milestone records                                        | Month indices 1–3; keep empty strings and absent quarters distinct.                                                                       |
| Goal `id`, `q`, title, category, target                                            | UUID, quarter association, title, life area, target                                                     | Validate category against current planner categories. Map legacy IDs at import.                                                           |
| Task `id`, `date`, title, category, `goal`, priority, status, `completedOn`, notes | UUID, scheduled DATEONLY, category, nullable goal UUID, enum priority/status, completed DATEONLY, notes | Empty goal is null. Preserve scheduled and actual completion days independently. Reject a goal from another plan or quarter.              |
| Review `key`, type, `date`, wins, challenges, `next`, `updatedAt`                  | Canonical period key, type, selected DATEONLY, text fields, updated timestamp                           | Weekly key uses Monday, even if it is in 2026. Monthly, quarter and annual keys match current browser logic. One review per plan and key. |

The DTO mapper converts API enum values `planned`, `in_progress`, `completed` and `low`, `medium`, `high` to the browser display values. Dates are `YYYY-MM-DD` strings; do not parse them through UTC timestamps for calendar display. Deleting a goal unlinks its tasks, matching current behavior.

## Write operations

Use dedicated writes for vision, quarter and milestones, goals, tasks, and reviews. Return the annual snapshot including the updated record and current plan version. Validate body, params and query at the route boundary. Mutations that touch multiple records run in a transaction. List reads have explicit date filters, stable ordering and bounded pagination. Dashboard and report totals use the existing completed-task definition.

## Authentication and existing browser data

Register, login, refresh and current-user responses return a public user without password data. Logout returns null. Access credentials live in memory; refresh credentials use rotating, revocable HTTP-only cookies. A browser `quarterpath.session` value is not server authentication. Existing local users create or verify a server account before an explicit import. Import previews validation and conflicts, maps local IDs to server UUIDs, is idempotent, and keeps the browser copy until verified.

## Contract checks before schema changes

- Round-trip a plan with all four quarters, three milestones each, linked and unlinked tasks, and every review type.
- Preserve a task scheduled on one day and completed on another.
- Preserve a weekly review selected in January whose Monday is in December 2026.
- Reject duplicate IDs, invalid dates, cross-user links, stale plan versions and invalid enum values.
- Verify demo load/save without any API request.

See [implemented routes](API.md) and [verification status](BACKEND_ROADMAP.md). The [schema gap review](BACKEND_SCHEMA_GAP_REVIEW.md) lists the required additions.
