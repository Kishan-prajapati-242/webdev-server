# Kambaz Pazza API

Kishan Shaileshkumar Prajapati · CS 5610-02 · Fall 2026

This Express server backs the [Kambaz Pazza client](https://github.com/Kishan-prajapati-242/webdev-client/tree/pazza). The `pazza` branch extends Chapter 6's MongoDB-backed courses and accounts with course-specific folders, posts, answers, and follow-up discussions. Requests use the Kambaz session cookie; the Pazza routes require a signed-in member of that course. Folder changes require an instructor.

## Run locally

```bash
npm install
cp .env.example .env
# Set DATABASE_CONNECTION_STRING and SESSION_SECRET in the ignored .env file.
npm run seed
npm test
npm start
```

The seed inserts missing Kambaz documents without overwriting existing ones. For an instructor account, set `SEED_FACULTY_USERNAME` and `SEED_FACULTY_PASSWORD` before seeding a fresh database. Do not commit `.env` or instructor credentials. See [README-A6.md](README-A6.md) for the Chapter 6 data layout.

## API and checks

Pazza routes start at `/api/courses/:courseId/pazza`. The API supports folder management, listing and creating posts, post details, answers, threaded discussions, and class statistics. The route handlers sanitize rich-text HTML and check visibility and edit permissions. `npm test` runs the existing Lab 5, Lab 6, Kambaz, and Pazza tests against a temporary MongoDB; it does not need Atlas.

Deploy this branch as a separate Render service and set `DATABASE_CONNECTION_STRING`, `SESSION_SECRET`, `CLIENT_URL` (the exact project Vercel origin), `SERVER_URL`, `SERVER_ENV=production`, and `NODE_ENV=production`. The client sets `NEXT_PUBLIC_HTTP_SERVER` to this service's HTTPS origin. Sessions use an in-memory store, so a restart signs users out. The inherited Kambaz enrollment API permits enrollment by user ID; this is a course demonstration, not a production authorization design.
