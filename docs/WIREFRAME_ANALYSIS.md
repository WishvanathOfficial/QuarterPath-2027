# QuarterPath wireframe analysis

## What the prototype proves

`QuarterPath-2027.html` is an interactive product prototype, not just a wireframe. It demonstrates the visual language, information architecture, client-side state shape, validation rules, responsive behavior, and happy-path workflows.

The main product loop is coherent:

1. Set an annual vision.
2. Break the year into four themed quarters.
3. Add measurable goals to a quarter.
4. Schedule goal-linked or standalone tasks on specific dates.
5. Move tasks through planned, in-progress, and completed states.
6. Reflect weekly, monthly, quarterly, and annually.
7. Inspect completion reports and export data.

## Screen inventory

| Area | User intent | Required server capability |
|---|---|---|
| Public landing and auth | Understand the product and access a private workspace | Register, login, refresh, logout, current user |
| Dashboard | See annual direction and current progress | Aggregated plan summary and upcoming tasks |
| Quarter plans | Define themes, monthly focus, and goals | Quarter and goal CRUD |
| Daily planner | Schedule and progress work | Date-range task queries and task CRUD |
| Reviews | Record reflection for a period | Review upsert and history |
| Reports | Compare planned and completed work | Aggregated counts grouped by quarter, month, status, and life area |
| Settings/data | Backup, restore, and reset | Export job, validated import, account/workspace deletion |

## Strong decisions to preserve

- Quarter-first planning gives the application a clear differentiator from a generic task manager.
- One task model supports calendar, daily board, dashboard, and reports; these should remain views over one source of truth.
- Goals are optional for tasks, which allows ordinary administrative work without weakening quarterly planning.
- Review types share the same prompt structure, so one review model can serve all periods.
- Life-area and priority labels make reporting useful without requiring a complex tagging system in the first release.
- The responsive sidebar, strong focus states, modal focus trap, escaped rendering, and CSV formula protection show useful accessibility/security intent.

## Gaps to resolve before production

- The local-only authentication is explicitly a prototype. It must be replaced with server-side identity, password hashing, session/token revocation, and ownership checks.
- Local storage is not a concurrency model. The API needs optimistic concurrency or at minimum `updated_at` conflict awareness for edits from multiple tabs/devices.
- Completion is currently derived from task state. Decide whether reopening a completed task preserves completion history; an audit/event table may be added later if trend accuracy matters.
- Quarter/month text is embedded as arrays. For MVP, quarter focus can stay on the quarter record, but structured monthly focus may deserve a `month_plans` table when editable monthly plans expand.
- Import replaces the entire workspace in-browser. Server import should validate in a transaction, report conflicts, and require explicit confirmation before committing.
- Reports should use server-side aggregation rather than loading every task into the browser.
- The prototype is fixed to 2027. The data model supports multiple years even if the first UI release intentionally focuses on 2027.

## Suggested MVP boundary

Ship auth, one 2027 plan per user, four quarter records, goals, dated tasks, reviews, dashboard totals, and CSV export. Defer collaboration, reminders, recurring tasks, calendar integration, attachments, and social features until the core planning loop is used reliably.

## Acceptance risks

- Enforce that a goal-linked task falls within the linked goal's quarter.
- Define week boundaries and timezone behavior consistently; store user timezone and use date-only values for scheduled planner dates.
- Keep report definitions explicit: completion rate should be `completed / scheduled`, with the chosen date window documented.
- Make deletion behavior visible. Deleting a goal should retain its tasks and clear `goal_id`; deleting a plan should cascade only after a high-friction confirmation.
- Treat demo data as a separate seeded account, never as a shared mutable production workspace.
