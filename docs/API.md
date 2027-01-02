# API outline

All endpoints are versioned under `/api/v1`. Personal data requires a bearer token. The public legacy planner summary is static and contains no account records.

```text
GET    /health

POST   /auth/register
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
GET    /auth/me

GET    /plans/2027
PATCH  /plans/2027/vision
PUT    /plans/2027/quarters/:quarter
PUT    /plans/2027/quarters/:quarter/milestones/:month
```

The annual read creates an empty plan on first use. Each write returns the complete [annual snapshot](BACKEND_API_CONTRACT.md) with an incremented integer version, initially 1. Send the last observed version on each write. A stale version returns 409 VERSION_CONFLICT. Invalid periods, unknown fields and query parameters return 400.

| Write                      | JSON fields                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| Vision                     | version, vision (up to 2000 characters)                                                        |
| Quarter 1–4                | version, theme (120), focus (1500), months (exactly three strings, 500 each)                   |
| Month 1–3 within a quarter | version, text (500). A first edit creates the quarter with blank theme, focus and other slots. |

## Personal planner routes

These paths follow `/api/v1/plans/2027`. PATCH takes the full editable fields below. Send the observed numeric `version` on every mutation, including DELETE. No request accepts an owner ID.

| Route                          | Methods       | Fields or filters                                                                                                                                                                                                                |
| ------------------------------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/quarters/:quarter/goals`     | GET, POST     | Create in an existing quarter with title, lifeArea and target.                                                                                                                                                                   |
| `/quarters/:quarter/goals/:id` | PATCH, DELETE | Edit the same fields. Deletion removes task links within the plan.                                                                                                                                                               |
| `/tasks`                       | GET, POST     | GET requires inclusive from and to in 2027. Optional by is scheduledDate or completedOn. Optional status uses the API enum.                                                                                                      |
| `/tasks/:id`                   | PATCH, DELETE | Create or edit with title, category, scheduledDate, goalId (nullable), priority, status, completedOn (nullable) and notes. Completed tasks require an actual date. The server rechecks goal ownership and quarter on every edit. |
| `/reviews/:type`               | PUT           | Send selectedDate, wins, challenges and nextSteps. The type is weekly, monthly, quarterly or annual. The service derives the canonical period.                                                                                   |
| `/reviews`                     | GET           | Filter history by type and optional from/to on selectedDate, newest first.                                                                                                                                                       |
| `/dashboard`                   | GET           | Annual and quarterly totals and completion rates.                                                                                                                                                                                |
| `/reports`                     | GET           | Optional period is annual or Q1 through Q4. Optional asOf adds due and overdue. Scheduled totals use the scheduled day. Actual completion counts use completedOn.                                                                |
| `/export.csv`                  | GET           | UTF-8 task attachment, optional report period and positive integer version. Stale versions return 409.                                                                                                                           |
| `/export.json`                 | GET           | Validated browser-shaped plan, without account, password or session fields.                                                                                                                                                      |
| `/import/preview`              | POST          | Send version and backup. Returns current and incoming counts, version and a receipt bound to this plan and payload.                                                                                                              |
| `/import`                      | POST          | Send the identical backup and version with the preview receipt. Replacement and ID remapping are atomic. An immediate repeat returns the existing snapshot. A later intervening write returns 409.                               |

List endpoints accept limit (1–100, default 50) and offset (default 0). The response data contains version, total, limit, offset and items. The annual snapshot supplies all records for the calendar and chart screens. Calendar tasks, quarter goals and review history use owner-scoped SQL counts and page queries within one transaction. Tasks sort by the selected date field then ID, goals by ID and reviews by descending selected date, type, period start and ID. The client checks each page against the annual version and discards incomplete or mixed-version results. The annual snapshot remains available to editors and for fallback when a list request fails.

JSON uploads in Settings are limited to 5 MiB, with a 6 MiB API request envelope. Imports accept up to 1,000 goals, 10,000 tasks and 100 reviews. Backups must contain the five browser plan fields and valid links. Legacy profile verification is local to the original browser. Registration with the same email is separate. Demo saves and restore stay local.

Successful JSON payloads use `{ "data": ... }`. Errors use:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be validated."
  }
}
```
