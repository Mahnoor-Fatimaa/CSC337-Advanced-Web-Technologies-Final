# Rendering decisions

Mah Noor Fatima, FA23-BCS-043. CSC337 Final, Variant 3 (clinic slot / appointment).

| Page | Strategy | Reason |
|---|---|---|
| `/` | SSG (`force-static`) | The text is the same for everyone and changes only when the code does, so it is built once and served from the CDN. |
| `/resources` | SSR (`force-dynamic`, `cache: 'no-store'`) | The result depends on `q` and `page` in the URL, and availability must be current when a student is choosing a slot. |
| `/resources/[id]` | ISR (`revalidate = 60`) | A slot's details rarely change, so a cached page is fast. It refreshes at most once a minute, and immediately after a booking or status change through `revalidatePath`. The API still makes the final availability check. |
| `/dashboard` | Client Component with TanStack Query, inside a static shell | The list is private and interactive: it needs loading and error states, an optimistic update and a rollback, which all run in the browser. |
| `/staff` | SSR (`force-dynamic`) | It shows private data for all students, so it must never be cached. Rendering on the server also lets the page check the staff role again before it fetches anything. |
| `/login` | SSG shell with a Client Component form | The page is identical for everyone; only the form needs state and browser events. |

## Related choices

- **Server Components are the default.** Only the navigation bar, providers, login form, dashboard and staff status button use `'use client'`.
- **The navigation bar reads the session in the browser.** Reading it in the root layout would make every page dynamic, and `/` could no longer be SSG.
- **The API access token never reaches browser code.** It stays in NextAuth's encrypted, HTTP-only cookie. The browser calls this app's Route Handlers, which check the role and add the token.
- **`middleware.ts` is kept under that name** because the exam asks for middleware. Next.js 16 also accepts `proxy.ts` and prints a deprecation notice for the older name.
