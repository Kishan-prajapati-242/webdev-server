# Chapter 6 – milestone 1 (December 3, 2026)

This is the first incremental commit, not the final A6. It builds on the existing A5 server. The Lab 6 todo DAO is backed only by Mongoose. Existing Kambaz courses, modules, users, enrollments and assignments still use A5's data source until the next milestone.

## Run

- `npm install` updates the lockfile to add Mongoose 8.
- `npm test` runs the 7 existing A5 and 4 Lab 6 isolated handler tests.
- Copy `.env.example` to `.env` and set `DATABASE_CONNECTION_STRING` to a local running MongoDB or private Atlas URI, using the `kambaz` database. Never commit `.env` or real secrets.
- `npm start` starts the app. When configured, startup awaits the database connection. `/lab6/status` reports actual connection readiness, not a fabricated success. If no URI is set, todo requests return 503.
- With the new server running, `npm run test:lab6:live` tests actual HTTP CRUD. To test the new Render deployment use `LAB6_TEST_URL=https://YOUR-NEW-SERVER.onrender.com npm run test:lab6:live`. Set `LAB6_TEST_ORIGIN` to the exact ch6 Vercel origin to verify CORS response headers as well. The test creates and cleans up a uniquely named test todo.

## Deployment

Create a **new** Render Web Service, branch `ch6`, `npm install` build, `npm start` start, Free instance. Leave the A5 service alone. Set `NODE_ENV=production`, `SERVER_ENV=production`, `CLIENT_URL` (actual ch6 frontend origin), `SERVER_URL` (new Render hostname), `SESSION_SECRET` (new random secret), and `DATABASE_CONNECTION_STRING` (private Atlas URI). Check `/lab6/status` reports `mongo: true`, then run the live test.

The `ch6` Vercel preview must have a branch-specific `NEXT_PUBLIC_HTTP_SERVER` config set to the new Render origin with no trailing slash. Redeploy after changing it. Do not change the a5 branch environment.

## Remaining work

Migrate users and queries/account routes, courses, modules, enrollments, assignments, and seed data. Then test real DB persistence including server restart, browser CRUD and signed-out/session flows, screenshots, and the official grader. Do not submit milestone 1 as a final assignment.
