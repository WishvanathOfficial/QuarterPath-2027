# QuarterPath

QuarterPath is a 2027 planner organized around quarters, goals, daily tasks, reviews, and progress reports. The initial product behavior is documented in `QuarterPath-2027.html`.

![QuarterPath landing page with the 2027 overview](docs/landing-page.png)

The [public demo](https://wishvanathofficial.github.io/QuarterPath-2027/) runs on GitHub Pages. Select **Explore demo** to try the planner. Its sample plan and any changes you make stay in your own browser; the public site does not need the backend or a shared demo account.

## Repository layout

```text
quarterpath/
├── frontend/          React + TypeScript + Redux Toolkit + Sass client
├── backend/           TypeScript + Express + Sequelize API
├── docs/              Architecture and wireframe analysis
├── QuarterPath-2027.html
└── package.json       Workspace-level development commands
```

The frontend and backend are sibling applications. The root workspace coordinates them. GitHub Pages deploys only the frontend; the current backend exposes health and planner summary endpoints and will be expanded in stages.

Server accounts save the annual vision, quarter plans, milestones, goals, tasks and reviews in MySQL. Reports and backups use the signed-in account. Explore demo stays entirely in browser storage. To migrate a local profile, sign in to a server account with the same email and use **Settings & data → Recover an old browser plan** in the original browser. Keep the downloaded copy and check the preview before replacing anything. The TypeScript backend separates routes, controllers, services, models, migrations, and seeders. Backend source and tooling use TypeScript. Database scripts compile TypeScript (.cts) to CommonJS in dist for Sequelize CLI, preserving existing migration names. Run `npm run db:status -w backend` to check migration history. Never edit generated output.

## Prerequisites

- Node.js 20 or later
- npm 10 or later
- MySQL 8 (for backend database and migration work)

## Local setup

```bash
npm install
npm run dev
```

Explore demo does not require a database. To work on the backend database, copy `backend/.env.example` to `backend/.env`, configure MySQL, then run `npm run db:migrate`. The frontend environment file is needed only when pointing its API client at a different backend.

Frontend: `http://localhost:5173`  
Backend health check: `http://localhost:5001/api/v1/health`

Do not use `sequelize.sync()` for application schema changes. Add and run migrations so every environment receives the same database history.

## Checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

The pre-commit hook runs lint-staged and Prettier on staged source files. `npm run db:migrate` is safe to repeat; Sequelize skips migrations already recorded in the local database.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` builds the frontend with the repository base path and publishes it on pushes to `main`. In repository **Settings → Pages**, set the publishing source to **GitHub Actions**. The build includes a `404.html` entry so direct links to planner screens can load the client-side router. GitHub Pages hosts static files only; account and planner APIs need a separate backend host. Configure VITE_API_URL with the API base including /api/v1 for remote deployments.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Wireframe analysis](docs/WIREFRAME_ANALYSIS.md)
- [API outline](docs/API.md)
- [Backend roadmap](docs/BACKEND_ROADMAP.md)

## License

MIT © 2026 Wishvanath. See [LICENSE](LICENSE).

### Browser recovery checks

With Google Chrome installed, run `npm run build -w frontend` and then `npm run test:browser -w frontend` at the repository root. Playwright starts a private preview at `127.0.0.1:41937`, refuses to reuse an existing service and intercepts API traffic with synthetic records. There is no database setup for this suite. Rebuild after source changes. Use the separate isolated MySQL checks to verify persistence and transactions.
