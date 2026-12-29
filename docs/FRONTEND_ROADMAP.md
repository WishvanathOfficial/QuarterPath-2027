# QuarterPath React frontend roadmap

## Product flow

QuarterPath is one React application, not separate landing and dashboard products:

`Landing page → Sign up or sign in → Authenticated dashboard → Plan → Execute → Review → Report`

Public routes introduce the product and establish identity. Private routes share a protected workspace shell and operate on one normalized planning data model. Until backend integration is approved, private features should use a replaceable client-side service layer rather than embedding mock data directly in page components.

## Wireframe findings

- The differentiating idea is quarter-first planning, not generic task management.
- The central hierarchy is annual vision → quarter → goal → dated task.
- Calendar, daily board, dashboard, and reports are different views over the same task records.
- Reviews form a second loop: execution produces evidence, reflection adjusts the next plan.
- The wireframe already defines desktop, tablet, and mobile behavior; responsiveness should be built with each feature rather than added later.
- Shared primitives are visible throughout: cards, progress tracks, status tags, modal forms, empty states, date controls, filters, and confirmation dialogs.
- Frontend state naturally divides into server state, authenticated-user state, navigation/filter state, and temporary form state.
- Accessibility requirements include semantic landmarks, keyboard navigation, visible focus, modal focus management, labelled controls, live status feedback, and reduced-motion support.

## Ten implementation tasks

### 1. Public landing page and visual foundation

Build the responsive public entry page, design tokens, typography, product preview, feature explanation, quarter narrative, calls to action, and semantic page structure. All sign-up and sign-in calls to action route into the same React application.

### 2. Authentication experience and protected routing

Build sign-up, sign-in, session restoration, validation, password visibility controls, loading/error feedback, sign-out, and route guards. Successful authentication redirects to `/dashboard`; unauthenticated access to private routes returns to sign-in while preserving the intended destination.

### 3. Application shell and reusable UI system

Build the responsive sidebar, top bar, mobile navigation, account menu, breadcrumbs, buttons, cards, badges, progress components, empty/error/loading states, modal/dialog primitives, toasts, and form controls.

### 4. Dashboard and annual vision

Implement the overview using live frontend state: greeting, annual vision, current-quarter status, completion statistics, four-quarter roadmap, daily focus, activity summary, and first-use empty states.

### 5. Quarter planner and goals

Implement quarter selection, quarter theme/focus editing, three monthly focus areas, goal create/edit/delete, measurable targets, category labels, progress calculation, and goal-linked navigation.

### 6. Calendar and daily execution board

Implement month navigation, date selection, task indicators, daily summary, planned/in-progress/completed lanes, task creation/editing, goal linking, priority and life-area fields, and status transitions.

### 7. Review and reflection workflows

Implement weekly, monthly, quarterly, and annual review selection, shared reflection prompts, autosave or explicit save feedback, review history, and links back to relevant plans and reports.

### 8. Reports and analytics

Implement period filters, scheduled-versus-completed charts, completion breakdowns, life-area analysis, task tables, accessible chart summaries, print layout, and CSV export initiation.

### 9. Settings, profile, and data tools

Implement profile/preferences, timezone and week-start settings, JSON export/import UI, validation feedback, demo-data restore, destructive-action confirmations, and account/workspace controls.

### 10. Integration, quality, and release readiness

Connect the frontend service layer to the Express API, centralize API errors and session expiry, add route/component tests, verify keyboard and screen-reader behavior, test responsive layouts, optimize bundles and rendering, and complete end-to-end acceptance coverage for the main planning loop.

## Recommended React architecture

```text
src/
├── app/                 routing, providers, route guards
├── components/          shared UI and layout primitives
├── features/
│   ├── landing/
│   ├── auth/
│   ├── dashboard/
│   ├── quarters/
│   ├── planner/
│   ├── reviews/
│   ├── reports/
│   └── settings/
├── hooks/               reusable stateful behavior
├── lib/                 API client, dates, validation, export
├── services/            feature-facing data access
├── styles/              global tokens and reset
└── test/                test setup and shared fixtures
```

Each task should be approved and completed independently. A task is complete only after responsive rendering, empty/loading/error states, lint, build, and relevant tests are verified.
