# IMPLEMENTED.md — Current Capability Snapshot

**Snapshot date:** 2026-07-28
**Truth rule:** A capability is implemented only when working code/configuration exists and its required validation has passed.

## Implemented now

### Repository governance and reference material

- Codex operating contract
- Canonical decision register
- Product/source map
- Planned repository structure
- Prioritized implementation checklist
- Done, remaining, issue, and capability trackers
- Preserved reference documentation and brand board

### Safe local application foundation

- Node.js `20.x` and npm `10.x` are declared in `.nvmrc`, `.node-version`,
  `package.json`, and the npm lockfile.
- Next.js `15.5.22` App Router runs with React `19.1.9` and strict TypeScript.
- Tailwind CSS has the canonical Maw3ady primary, secondary, accent, and warm
  color tokens.
- The root layout, minimal home page, error boundary, loading state, not-found
  page, and `/api/health` route are implemented.
- Public copy is externalized in the English strings module and the layout uses
  logical-direction styling suitable for future RTL work.
- ESLint, Prettier, Vitest, PostCSS, and Tailwind configuration is present.
- `.env.example` separates public placeholders from server-only placeholders;
  `.gitignore` excludes local secrets, build/test output, Supabase local state,
  dumps, receipts, and verification documents.
- A clean install and every application gate pass under Node `v20.20.2` and npm
  `10.9.2`: formatting, lint, strict typecheck, one health contract test, and
  the production build.
- A live production-server probe returned only `{"status":"ok"}` with HTTP 200
  and `Cache-Control: no-store`.

### Git repository validation

- The workspace is a Git worktree rooted at
  `C:/Users/USER/Desktop/Maw3ady`.
- The current branch is `main`.
- `origin` is configured as `https://github.com/Maw3ady/maw3ady.git` for fetch
  and push.
- `git status --short` and `git diff --check` both execute successfully.
- The application-gate evidence above remains accurate; no application files
  were changed during Git validation.
- The scaffold is currently untracked. Nothing has been staged, committed, or
  pushed.

## Not implemented yet

| Area | Current state | Evidence required before changing status |
|---|---|---|
| GitHub repository controls | Local Git worktree, `main` branch, and `origin` remote are verified; delivery controls are not evidenced | Branch protection/PR workflow documented or enabled and remote CI passes |
| Design system | Canonical Tailwind color-token baseline only; component library not implemented | Accessible in-tree components exist and are tested/reviewed |
| Local Supabase | Not implemented | `supabase start` and `supabase db reset` pass |
| Database schema | Not implemented | Ordered migrations exist, reset passes, types generated |
| RLS and helper functions | Not implemented | Policies/functions exist with positive and negative integration tests |
| Storage buckets/policies | Not implemented | Local/remote bucket config and access tests pass |
| Customer authentication | Not implemented | Email/password and Google flows work with verified-email rules |
| Shop authentication/onboarding | Not implemented | Verified owner can create and submit shop; owner membership/trial are created safely |
| Admin authentication/approval | Not implemented | TOTP-protected admin can approve/reject shops with audit logs |
| Shop setup | Not implemented | Categories, services, staff, hours, photos, and public profile work |
| Availability | Not implemented | Timezone/overlap/staff/resource logic passes unit/integration tests |
| Transactional booking | Not implemented | Concurrent conflict tests prove no double booking |
| Appointment dashboard | Not implemented | Authorized shop member sees and manages only own-shop appointments |
| Deposits/receipts | Not implemented | Private upload, review, deadline cancellation, and access tests pass |
| Whish subscription billing | Not implemented | Sandbox payment link and verified idempotent webhook update billing state |
| Transactional email | Not implemented | Templates and queue/dispatch paths work in staging |
| Background jobs | Not implemented | Authenticated/idempotent lifecycle jobs run and are monitored |
| Monitoring/analytics | Not implemented | Sentry/PostHog/Vercel/uptime checks receive validated events without PII |
| Backup/recovery | Not implemented | Encrypted off-site backup and test restore succeed |
| Legal launch pages | Not implemented | Reviewed final policies are published |
| Staging deployment | Not implemented | Vercel/Supabase staging deploy and smoke tests pass |
| Production release | Not implemented | All launch gates pass and rollback/restore plans are verified |

## Update rule

When a capability becomes implemented, record:

- User-visible or operational behavior
- Authorization/RLS boundary
- Database migrations or configuration involved
- Test counts and commands
- Environment where verified
- Commit hash or pull request, when available

Design documents, mocked screenshots, TODO comments, and unexecuted SQL are not implementation evidence.
