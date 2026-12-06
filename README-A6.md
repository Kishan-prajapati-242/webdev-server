# Chapter 6 / A6 – MongoDB

Branch `ch6`. Kambaz users, courses, modules, enrollments and assignments are stored only in MongoDB (database `kambaz`), using Mongoose. There is no in-memory fallback: without a database connection every `/api` route returns 503, and `/lab6/status` reports why.

## Layout

Each `Kambaz/<Entity>/` folder follows the Lab 6 todo pattern:

- `schema.js` defines the fields, with string `_id`s so the seed IDs (`RS101`, `M101`, `123`, …) keep working.
- `model.js` defines the Mongoose model (`UserModel`, `CourseModel`, `ModuleModel`, `AssignmentModel`, `EnrollmentModel`).
- `dao.js` holds the only code that queries the database.
- `routes.js` defines the Express routes. Paths and responses are the same as in A5.

Modules and assignments keep their own collections and point to their course by id. Deleting a course also deletes its modules, assignments and enrollments.

## Accounts and security

- Passwords are hashed with scrypt and a random salt (`Kambaz/Users/password.js`). They are never returned by the API.
- Signup and `POST /api/users` always create a `STUDENT`. Users can edit their name, username, email, birth date and password, but not their role.
- A signed-in user can update or delete only their own account.
- The instructor (FACULTY) account is not in the repository. It is created by the seed from `SEED_FACULTY_USERNAME` and `SEED_FACULTY_PASSWORD`.
- The seed student accounts in `Kambaz/Database/users.json` share the public demo password `123`.
- In production the server refuses to start without `SESSION_SECRET`.

## Users API

| Request | Result |
|---|---|
| `GET /api/users` | all users |
| `GET /api/users?role=FACULTY` | users with that role |
| `GET /api/users?name=love` | first or last name contains the text (case-insensitive) |
| `GET /api/users/:userId` | one user, or 404 |
| `POST /api/users/signup`, `/signin`, `/signout`, `GET /api/users/profile` | session account flow |
| `POST /api/users` | create a student without signing in |
| `PUT` / `DELETE /api/users/:userId` | Chapter 6 user CRUD by ID; role changes are blocked, and password changes require the user's session |
| `GET /api/courses/:courseId/users` (and A5's `/people`) | users enrolled in a course |

## Run locally

```bash
npm install
cp .env.example .env    # set DATABASE_CONNECTION_STRING; never commit .env
npm run seed            # optional SEED_FACULTY_USERNAME / SEED_FACULTY_PASSWORD (8+ characters)
npm start
```

`npm run seed` inserts only documents whose `_id` is missing. It never updates, replaces or deletes anything, so it is safe to run again. It prints how many documents were inserted, already present, or skipped (for example, when a seed username is already taken by another user).

## Tests

- `npm test` runs the Lab 5 and Lab 6 handler tests. It also runs `tests/kambaz.test.js`, which drives the real Express app over HTTP against a temporary MongoDB from `mongodb-memory-server` (a dev dependency). It never connects to Atlas.
- `npm run test:lab6:live` tests a running server. Set `LAB6_TEST_URL` to point it at the deployed one.

## Deployment (new Render service, branch `ch6`)

1. Build with `npm install`, start with `npm start`.
2. Set these environment variables: `NODE_ENV=production`, `SERVER_ENV=production`, `DATABASE_CONNECTION_STRING`, `SESSION_SECRET`, `SERVER_URL`, and `CLIENT_URL` (the exact ch6 Vercel preview origin).
3. Atlas Network Access must allow Render; its free tier has no fixed IP.
4. Seed Atlas once from your machine with `npm run seed`, with `.env` pointing at the Atlas URI.
5. On Vercel, set `NEXT_PUBLIC_HTTP_SERVER` for the ch6 preview to the Render origin, with no trailing slash. Redeploy.
6. Check that `/lab6/status` shows `"mongo": true`, then run the official A6 checks.
