# CS5610 A5 — webdev-server

Express companion server for the existing `webdev-client` Next.js app. Branch `a5` is used for A5 RESTful Web APIs.

## Start

```bash
npm install
cp .env.example .env
npm test
npm run dev
```

It serves `http://localhost:4000`. Open `/lab5/welcome`, `/lab5/add/12/30`, `/api/courses`, and `/api/courses/RS101/modules` to smoke-test it.

## Endpoints

- Lab 5: `/lab5/welcome`, `/lab5/{add,subtract,multiply,divide}/:a/:b`, `/lab5/calculator?operation=...&a=...&b=...`, `/lab5/assignment`, `/lab5/assignment/title`, `/lab5/module`, `/lab5/module/name`, `/lab5/todos` and `/lab5/todos/:id`.
- Lab 5 edits: assignment title, score and completed; module name and description; todo completed/description; POST/PUT/DELETE todos.
- Courses: GET/POST `/api/courses`, GET/PUT/DELETE `/api/courses/:courseId`.
- Modules: GET/POST `/api/courses/:courseId/modules`, GET/PUT/DELETE `/api/modules/:moduleId`.
- Assignments: GET/POST `/api/courses/:courseId/assignments`, GET/PUT/DELETE `/api/assignments/:assignmentId`.
- Accounts: `/api/users/signup`, `/signin`, `/signout`, `/profile`, `/api/users/:userId`.
- Enrollments: `/api/users/:userId/courses`, POST/DELETE `/api/users/:userId/courses/:courseId`, `/api/courses/:courseId/people`.

The seeded data was reconstructed from the existing A3/A4 courses, modules, assignments, users, and enrollments. It stays **in memory only**, as required for Chapter 5, and resets on process restart. For persistent storage, Chapter 6 adds MongoDB.

## Production

Deploy `a5` to Render with build `npm install`, start `npm start`, `SERVER_ENV=production`, `NODE_ENV=production`, `CLIENT_URL` equal to your actual Vercel preview origin, and a unique `SESSION_SECRET`. Set `NEXT_PUBLIC_HTTP_SERVER` in the Vercel client to the Render origin, then redeploy Vercel. See the companion client `README-A5.md` for full step-by-step instructions.
