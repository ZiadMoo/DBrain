# MyAnalyticsAI

MyAnalyticsAI is a standalone Angular frontend for a multi-tenant analytics platform. It opens with a sample company-admin conversation so the chart, result table, and query metadata are available immediately.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm start
```

Open `http://localhost:4200`. For a production bundle and tests:

```sh
npm run typecheck
npm run build
npm test -- --watch=false
```

On Windows PowerShell, use `npm.cmd` if local execution policy blocks the npm PowerShell shim. The production bundle is in `dist/myanalytics-ai/browser`. A deployed static host should fall back to `index.html` for Angular routes.

## Demo accounts

Sign out to open the sign-in page and choose a demo account. The role and tenant switcher is available from the workspace button in development builds.

| Experience | Demo email |
| --- | --- |
| Platform admin | `taylor@platform.demo` |
| Company admin | `alex@meridian.demo` |
| Company user | `jordan@meridian.demo` |

The interactive sign-in form accepts any dummy password of at least eight characters for these accounts. Atlas Logistics and Haven Health use the same company account patterns with the `atlas.demo` and `haven.demo` domains. The default company user can ask questions, review answers and history, and view execution details and insights. Grant reporting, SQL, lineage, or export access through a custom company role to demonstrate those capabilities.

## Walk through the demo

- In the AI Workspace, switch among the visualization, data table, query details, SQL, and lineage views. Ask a follow-up question in English or Arabic, submit feedback, or save a result as a report.
- Include `repair`, `empty`, `payroll`, `unavailable`, or `retry fail` in a demo question to exercise repair, empty, denied, offline, and retry-exhaustion states.
- In the company-admin workspace, invite employees, grant role permissions, test a dummy connection, inspect its schema, and configure business context. Use `offline` in a dummy connection host to simulate a failed test.
- Register with a dummy organizational email. A free-mail or example domain exercises automatic rejection. Browse to the registration and onboarding pages for the approval and setup flow.
- Reports and alerts offer manual simulation controls. Schedule data and results are stored in the browser. There is no background execution or email delivery.

## Architecture

- `src/app/core` holds typed contracts, the API injection token, authorization state, navigation definitions, localization, and theme preferences.
- `src/app/layouts` contains the application shell, command palette, account controls, and notification center.
- `src/app/features` contains lazy standalone routes. Analytics, role dashboards, records management, history, schema exploration, auth, onboarding, and settings each have a feature entry point.
- `src/app/shared` contains reusable chart, table, SQL, graph, dialog, icon, and permission components.
- `src/app/mocks` contains deterministic demo fixtures for retail, logistics, and healthcare. `MockAnalyticsApi` simulates asynchronous operations with RxJS. Angular Signals track the current session, permissions, tenant data, and UI state.
- `src/styles` contains semantic theme tokens and responsive layouts. ECharts uses the active palette and locale. Cytoscape renders lineage and table relationships.

## Permissions and localization

Functional route guards, the shell, and the permission directive consume the same permission state. Company roles specify action permissions and column grants for distinct database connections. Conversations belong to the signed-in demo user. Company records, saved analyses, and workspace preferences are stored locally under `ma.*` keys. Clear those keys to reset the demo. The frontend permission model is a UI demonstration. The backend must authenticate users and enforce tenant isolation and every data-access decision independently.

Transloco serves the bundled Arabic catalog. English labels are the fallback. Runtime switching updates the document language and direction, application formatting uses `Intl`, and SQL and identifiers stay left-to-right. User questions and answers preserve their language. Theme preference supports system, light, and dark modes and persists locally.

## Integrate a backend

Provide a REST implementation for the `ANALYTICS_API` injection token and replace the fixture initialization and local record persistence in `State` with API-backed reads and mutations. The frontend expects typed query stage, preview, and result events. The backend owns session and invitation verification, registration assessment, schema discovery, permission filtering, rules retrieval, SQL generation and validation, safe query execution and retries, knowledge refinement, and report/alert scheduling. The Angular HTTP interceptor provides an entry point for API request configuration.

## Browser verification

With the development server running, run `npm run smoke`. The harness uses Microsoft Edge by default. Set `ANALYTICS_BROWSER_PATH` to a Chromium executable or `ANALYTICS_BASE_URL` to a different local server when necessary.

## GitHub checks

GitHub Actions installs dependencies from the lockfile and runs TypeScript checks, unit tests, and a production build on pushes and pull requests. The browser smoke suite is available separately and requires a running development server. The demo requires no secrets or external service configuration.
