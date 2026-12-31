# QuarterPath

QuarterPath is a full-stack annual planner organized around quarters, goals, daily tasks, reviews, and progress reports. The initial product behavior is documented in `QuarterPath-2027.html`.

## Repository layout

```text
quarterpath/
├── frontend/          React + TypeScript + Redux Toolkit + Sass client
├── backend/           TypeScript + Express + Sequelize API
├── docs/              Architecture and wireframe analysis
├── QuarterPath-2027.html
└── package.json       Workspace-level development commands
```

The frontend and backend are sibling applications. Each owns its dependencies, environment variables, tests, and deployment lifecycle; the root workspace only coordinates them.

Planner accounts and plans remain in browser localStorage. The backend keeps its existing HTTP behavior while its TypeScript layout separates routes, controllers, services, models, migrations, and seeders. Database migrations and seeders remain CommonJS files for Sequelize CLI compatibility.

## Prerequisites

- Node.js 20 or later
- npm 10 or later
- MySQL 8

## Local setup

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm run db:migrate
npm run dev
```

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

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Wireframe analysis](docs/WIREFRAME_ANALYSIS.md)
- [API outline](docs/API.md)
