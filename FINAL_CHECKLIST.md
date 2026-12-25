# Final checklist

Mah Noor Fatima, FA23-BCS-043. A box is ticked only after the item was run and checked.

## Q1. Architecture and rendering

- [x] Next.js App Router, TypeScript, Tailwind CSS, Server Components by default
- [x] `/`, `/resources`, `/resources/[id]`, `/dashboard`, `/staff` and `/login` work
- [x] Search and pagination on `/resources`
- [x] Unknown slot id shows the custom page with HTTP 404
- [x] Shared navigation bar (changes with login and role) and footer
- [x] SSG, ISR (`revalidate = 60`), SSR and a Client Component, confirmed in the build output and cache headers
- [x] `DECISIONS.md`

## Q2. Data, mutations and authentication

- [x] Appointments load with TanStack Query, with loading and error states
- [x] Booking form with optimistic update and rollback (end-to-end test 2)
- [x] HTTP 409 message from the API shown beside the form
- [x] NextAuth Credentials provider calls `POST /api/v1/auth/login`; the session has the role
- [x] Middleware protects `/dashboard` and `/staff`
- [x] Staff role checked again on the server; a student gets 403 (end-to-end test 3)
- [x] Logout

## Q3. Testing

- [x] Component tests: booking form validation, resource card availability (5 tests)
- [x] Playwright: log in, book, appointment appears in the list (3 tests)
- [x] API contract tests (7 tests)
- [x] `evidence/tests.png`

## Q4. Logging, monitoring and deployment

- [x] `/api/health` returns status, uptime, timestamp and dependencies
- [x] 200 when the API is up, 503 when it is down
- [x] Pino logs with a correlation ID, returned in the response header
- [x] `evidence/logs.txt`
- [x] API base URL and secrets stored as Vercel environment variables, none committed
- [x] Website deployed to Vercel with the correct footer
- [x] API connected to its hosted database
- [x] Live health check returns 200
- [x] Live login, booking, 409 and staff restriction verified
- [ ] Latest commit deployed (the live site runs the build before a small booking form width change)

## Submission

- [x] Public GitHub repository opens without signing in
- [x] Page, footer and health screenshots captured from the live site (test and log evidence is from the local run)
- [x] Word document created and checked
