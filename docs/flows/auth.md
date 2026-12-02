# Sign-in and roles

```tree
Legend: ① must read
① Sign-in and roles: sign-up is closed, an allow-listed email becomes the owner, and one table of permissions guards the API and the admin alike (packages/auth/src/permissions.ts)
├── 1. Signing in → the admin's sign-in page offers GitHub, a passkey, or once, the first owner's setup → apps/web/src/modules/admin/sign-in.tsx#SignIn
│   ├── GitHub → OAuth through Better Auth at `/api/auth`, when its two secrets are set; the first sign-in with an address in `ADMIN_EMAILS` creates the account
│   │   └── Sign-up is closed → a new user needs a verified email that is on the allow-list, and becomes an `owner`; anyone else gets a 403 → packages/auth/src/server.ts#auth
│   ├── ① First owner, once → with no OAuth app: an allow-listed email and the `SETUP_TOKEN` secret, in a POST body, create the owner and sign them in; they register a passkey at once (ADR-043) → packages/auth/src/setup-owner.ts#setupOwner
│   │   ├── The screen → a collapsed "First sign-in" under the buttons → apps/web/src/modules/admin/sign-in.tsx#SetupOwner
│   │   └── Refused alike → no token set, a wrong token, an email off the list, an existing user or owner, a spent token: the same 403 → apps/api/test/setup-owner.test.ts
│   ├── Passkey → registered later from the Account page, then enough to sign in ← see [[docs/flows/admin]] → apps/web/src/modules/admin/account/account-page.tsx
│   └── The browser client → same origin, so no base URL → packages/auth/src/client.ts#createOrkideAuthClient
├── 2. Configured once → sessions last 30 days and refresh daily, the cookie is signed and cached for 5 minutes, throttling is the edge's job → packages/auth/src/options.ts#createAuthOptions
│   └── The environment → the secret, the origin and the allow-list are validated when the module loads, so a missing one fails at boot; the GitHub keys and `SETUP_TOKEN` are optional, empty counts as absent → packages/auth/src/server.ts
├── 3. Roles → three, built from one table of resources and actions → packages/auth/src/permissions.ts#statements
│   ├── Owner → everything, users included
│   ├── Editor → posts, projects, the site's words and taxonomy; uploads and edits media; reads stats; no deletes, no inbox, no users
│   └── Viewer → reads, nothing else
├── 4. The page → every admin URL lands on one Astro page that asks the API who is signed in before rendering ← see [[docs/flows/admin]]
│   ├── Anonymous → redirected to the sign-in page (303); a signed-in user on sign-in goes to the dashboard → `apps/web/src/pages/admin/[...path].astro`
│   ├── Rate limited → a 429 page with `retry-after`, not a redirect to sign-in → apps/web/src/modules/admin/session.ts#resolveAdminSession
│   └── The check → over the Service Binding with the visitor's cookie; a 429 is retried twice with backoff → apps/web/src/modules/admin/session.server.ts#getAdminSession
├── 5. On every call → the API resolves the session, then a route's guard checks the role ← see [[docs/flows/api-request]]
│   ├── Session → apps/api/src/core/middleware/auth.ts#session
│   ├── Guard → a route lists the permissions it needs → apps/api/src/core/middleware/auth.ts#requirePermission
│   ├── In a handler → publishing is a separate permission from editing, asked after the body is read → apps/api/src/core/middleware/auth.ts#assertPermission
│   └── Unauthorized or forbidden → 401 without a user, 403 without the permission ← see [[docs/flows/errors]]
├── 6. In the browser → the same table decides what the UI offers
│   ├── `can` → hides links and buttons the API would refuse → apps/web/src/modules/admin/context.tsx#createCan
│   └── Route guards → a URL the role cannot use redirects to the dashboard before it loads ← see [[docs/flows/admin]] → apps/web/src/modules/admin/router.tsx#createAdminRouter
└── 7. The schema → Better Auth's tables are generated, not written
    ├── Generate → `pnpm auth:generate` runs the CLI against a mirror of the options, then strips the old relations block → packages/auth/scripts/generate-schema.ts
    ├── The mirror → the options with placeholder secrets → packages/auth/auth.cli.ts
    └── The result → packages/db/src/schema/auth.ts
```

Whole files, for a change outside the symbols the nodes name:

- `apps/web/src/modules/admin/sign-in.tsx`
- `packages/auth/src/server.ts`
- `packages/auth/src/setup-owner.ts`
- `packages/auth/src/client.ts`
- `packages/auth/src/options.ts`
- `packages/auth/src/permissions.ts`
- `apps/web/src/modules/admin/session.ts`
- `apps/web/src/modules/admin/session.server.ts`
- `apps/api/src/core/middleware/auth.ts`
- `apps/web/src/modules/admin/context.tsx`
- `apps/web/src/modules/admin/router.tsx`

## Roles

| Resource | owner | editor | viewer |
| --- | --- | --- | --- |
| post, project | read, create, update, publish, delete | read, create, update, publish | read |
| taxonomy | read, create, update, delete | read, create, update | read |
| media | read, upload, update, delete | read, upload, update | read |
| site | read, update | read, update | read |
| stats | read | read | read |
| message (inbox) | read, update, delete | none | none |
| user | everything | none | none |

`hasPermission(role, permissions)` is pure and needs every requested action, so the API and the browser run the same check (`packages/auth/src/permissions.test.ts` pins the table).

## Sign-up is closed

The allow-list is only as strong as the provider's proof that the email is owned, so a user is created only when the provider says the email is verified. The same hook runs for every new user, one an owner creates through the admin API included: an address outside `ADMIN_EMAILS` is refused, and an allowed one becomes `owner` whatever role was asked for (`packages/auth/src/server.ts#auth`). An editor or a viewer exists only through a later role change.

## First owner, once

A fresh deployment has no account, and sign-up is closed, so without an OAuth app nobody could get in. The owner sets a long random `SETUP_TOKEN` secret, opens **First sign-in** on the sign-in page, enters an `ADMIN_EMAILS` address and the token, and registers a passkey when the browser asks (if they cancel, they land on the Account page to add one). Then they delete the secret ([[docs/operations]]).

`POST /api/auth/setup/owner` accepts only when all of these hold, checked in this order, and answers every failure with the same 403 `Setup is not available.`:

| Check | How |
| --- | --- |
| A token is set | `SETUP_TOKEN` is present (32 characters at least, or the Worker fails at boot) |
| It matches | SHA-256 of both sides, compared in constant time |
| The email is allowed | in `ADMIN_EMAILS`, case-insensitive |
| It is new | no user has that email |
| Nobody got there first | one `INSERT … WHERE NOT EXISTS` records the token's hash in `verification` only while no owner exists and that hash was never recorded |

Then the user is created with the email marked verified, the sign-up hook makes them `owner`, and a session cookie is set. The route is under `/api/auth/*`, so the strict per-IP limit applies, and the response is `private, no-store`. The token is only in the request body; the access log records the path alone.

## The schema

The CLI still emits Relational Queries v1, which Drizzle v1 removed, so the wrapper keeps the tables and drops the relations block; relations for every table are declared once in `packages/db/src/relations.ts`.
