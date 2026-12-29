# API outline

All endpoints are versioned under `/api/v1`. Except for auth and health, routes require an authenticated user and scope every query to that user's plan.

```text
GET    /health

POST   /auth/register
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
GET    /auth/me

GET    /plans/:year
POST   /plans
PATCH  /plans/:planId

GET    /plans/:planId/quarters
PATCH  /quarters/:quarterId
POST   /quarters/:quarterId/goals
PATCH  /goals/:goalId
DELETE /goals/:goalId

GET    /plans/:planId/tasks?from=YYYY-MM-DD&to=YYYY-MM-DD&status=
POST   /plans/:planId/tasks
PATCH  /tasks/:taskId
DELETE /tasks/:taskId

GET    /plans/:planId/reviews?type=&from=&to=
PUT    /plans/:planId/reviews/:type/:periodStart

GET    /plans/:planId/dashboard
GET    /plans/:planId/reports?period=annual|Q1|Q2|Q3|Q4
GET    /plans/:planId/export.csv
GET    /plans/:planId/export.json
POST   /plans/:planId/import
```

Successful payloads use `{ "data": ... }`. Errors use:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request could not be validated.",
    "details": {}
  }
}
```
