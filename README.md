# Campus Resource Booking Service

CSC337 Advanced Web Technologies, Final Term Project
**Mah Noor Fatima | FA23-BCS-043**

Variant 3: the resource (A) is a **clinic slot**, the booking (B) is an **appointment**, and booking a slot that is already taken returns **HTTP 409**.

- Live website: https://csc337-clinic-booking.vercel.app
- Health check: https://csc337-clinic-booking.vercel.app/api/health

## What is in this repository

| Path | Contents |
|---|---|
| `src/` | Next.js App Router frontend (TypeScript, Tailwind CSS, NextAuth, TanStack Query, Pino) |
| `backend/` | Express API from the midterm, extended with the `/api/v1` contract |
| `tests/` | Component tests (Jest, React Testing Library) |
| `e2e/` | End-to-end tests (Playwright) |
| `evidence/` | Screenshots, test output and logs |
| `DECISIONS.md` | Rendering strategy for each page |
| `FINAL_CHECKLIST.md` | Exam requirements and how each was verified |

## Run it locally

Requires Node.js 20 or newer. The end-to-end tests also need Google Chrome.

```bash
npm install
npm --prefix backend install
cp .env.example .env.local          # set NEXTAUTH_SECRET
cp backend/.env.example backend/.env # set JWT_SECRET
```

Then, in two terminals:

```bash
npm run dev:api   # API on http://localhost:4000
npm run dev       # website on http://localhost:3000
```

The API creates and fills a local SQLite file on first start.

| Role | Username | Password |
|---|---|---|
| Student | student1 | pass1234 |
| Staff | staff1 | pass1234 |

## Tests

```bash
npm test          # component tests, then end-to-end tests
npm run test:api  # API contract tests
```

The end-to-end tests start their own servers on ports 3100 and 4100 with a temporary database.

## API

| Method | URI | Access |
|---|---|---|
| POST | `/api/v1/auth/login` | Public |
| GET | `/api/v1/resources?page=&limit=&q=` | Public |
| GET | `/api/v1/resources/:id` | Public |
| POST | `/api/v1/bookings` with `{ "resourceId": 1 }` | Student |
| GET | `/api/v1/bookings/mine` | Student |
| PATCH | `/api/v1/bookings/:id/status` with `{ "status": "confirmed" }` | Staff |
| GET | `/api/v1/bookings` | Staff (added for the staff dashboard) |

### Changes to the midterm backend

- Added the `/api/v1` routes and the `student1` and `staff1` accounts. The midterm `/api/...` routes still work.
- Replaced `sql.js` with libSQL. The schema is still SQLite, but the data can live in a hosted database, because Vercel functions have no permanent disk.
- The capacity check and the insert are now one SQL statement, so simultaneous requests cannot double-book a slot.
- Socket.IO events work when the API runs as a normal server. They are switched off in the Vercel deployment.

## Health check and logging

`GET /api/health` returns `status`, `uptime`, `timestamp` and `dependencies`. It answers 200 when the API is reachable and 503 when it is not.

Every request gets an `x-correlation-id`, taken from the request or generated. It is returned in the response, written on every Pino log line for that request and forwarded to the API.

```bash
curl -i -H "x-correlation-id: exam-FA23-BCS-043" http://localhost:3000/api/health
```

## Deployment

Two Vercel projects are deployed from this repository.

| Project | Root directory | Environment variables |
|---|---|---|
| API | `backend` | `JWT_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` |
| Website | repository root | `API_BASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET` |

All values are stored in the Vercel settings and none are committed.
