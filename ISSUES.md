# ISSUES.md — Active Risks, Blockers, and Technical Debt

Use stable IDs. Close an issue only when its resolution criteria are met and evidence is added.

## Open issues

### ISS-001 — Whish merchant access and API maturity

- **Type:** External blocker/risk
- **Priority:** P0 for billing; does not block Sprint 0–3
- **Source:** Vision open risks; integrations and billing documents
- **Problem:** Merchant onboarding timeline, sandbox access, final webhook contract, and production capabilities are not yet proven.
- **Required action:** Submit merchant application early; obtain sandbox documentation/credentials; record exact signature and idempotency contract.
- **Resolution criteria:** Sandbox payment-link creation and signed webhook simulation pass; production onboarding path is documented.

### ISS-002 — Supabase projects and credentials are not provisioned

- **Type:** Environment blocker
- **Priority:** P0
- **Problem:** Local, staging, and production project references/configuration have not yet been verified in this repository.
- **Required action:** Start local Supabase; create `maw3ady-staging` and `maw3ady-production` in Frankfurt when appropriate; store secrets outside Git.
- **Resolution criteria:** Local reset passes; staging is linked and deployable; production setup is documented without exposing secrets.

### ISS-003 — Vercel/GitHub delivery controls are not configured

- **Type:** Environment/governance blocker
- **Priority:** P0
- **Problem:** The GitHub remote is configured, but preview deployment, branch
  controls, CI, and release promotion are not yet evidenced.
- **Required action:** Configure GitHub repository and Vercel project; add CI; protect production promotion.
- **Resolution criteria:** Pull request checks pass, preview deployment works, staging deploy is reproducible, and production requires explicit approval.

### ISS-004 — Legacy source documents contain conflicting implementation examples

- **Type:** Documentation hazard
- **Priority:** P0 ongoing
- **Examples:** `Mawaedi` naming; phone/Apple auth in Phase 1; `[region]` routes; public schedule reads; migration idempotency wording; server-local date examples.
- **Required action:** Always apply readiness addendum and `DECISIONS.md`; update implementation-facing docs as code lands.
- **Resolution criteria:** No active code/config uses superseded behavior; all relevant tests enforce the canonical decisions.

### ISS-005 — Booking concurrency protection needs a finalized SQL design

- **Type:** High-risk technical design
- **Priority:** P0 before booking implementation
- **Problem:** The sources require transactional rechecks but do not provide a complete production-ready RPC with concurrency proof.
- **Required action:** Design a transactional booking function, locking strategy, staff/resource allocation, retry/error contract, and concurrency tests. Evaluate `tstzrange` exclusion constraints.
- **Resolution criteria:** Concurrent integration test demonstrates that overlapping requests cannot both succeed.

### ISS-006 — DST edge-case behavior requires executable specifications

- **Type:** Correctness risk
- **Priority:** P0 before availability completion
- **Problem:** Lebanon DST creates missing and duplicated local times. The vision states intended behavior but no verified implementation exists.
- **Required action:** Define and test spring-forward rejection and fall-back disambiguation using `Asia/Beirut`.
- **Resolution criteria:** Unit and integration tests cover both transitions and UTC round trips.

### ISS-007 — RLS policy design must be reconciled with scheduling privacy

- **Type:** Security risk
- **Priority:** P0 before public availability
- **Problem:** Older RLS examples may expose raw schedules needed by a client-side algorithm.
- **Required action:** Keep raw schedule/appointment/resource tables private; expose a minimal computed availability boundary.
- **Resolution criteria:** Anonymous positive tests receive slots only; negative tests cannot read raw scheduling rows.

### ISS-008 — Brand assets contain historical naming

- **Type:** Product/design debt
- **Priority:** P1 before public UI
- **Problem:** Some source assets and prompts use `Mawaedi` while implementation must use `Maw3ady`.
- **Required action:** Produce approved Maw3ady wordmark/export set without altering the canonical palette and positioning.
- **Resolution criteria:** Public assets, metadata, email, and UI contain only Maw3ady naming.

### ISS-009 — Legal documents require qualified review

- **Type:** Launch blocker
- **Priority:** P1 before production
- **Problem:** The legal source is a planning framework, not final legal advice.
- **Required action:** Engage counsel familiar with Lebanese law and relevant GDPR/data-transfer considerations.
- **Resolution criteria:** Approved Privacy Policy, customer Terms, Shop Owner Agreement, Acceptable Use Policy, Cookie Policy, refund rules, and DPA are versioned and published.

### ISS-010 — Independent backup destination and restore process are undecided

- **Type:** Operational risk
- **Priority:** P1 before production
- **Problem:** The sources allow S3, Backblaze B2, or similar; no provider or proven restore exists.
- **Required action:** Select provider, encrypt backups, set retention, alert on failures, and test restore to an isolated environment.
- **Resolution criteria:** Database and private Storage backup plus restore drill succeed and are documented.

### ISS-011 — Google Maps cost and key restrictions need confirmation

- **Type:** External cost/security risk
- **Priority:** P1 before map launch
- **Required action:** Create separate browser/server keys, restrict referrers/APIs, set quotas/budgets, and define fallback behavior.
- **Resolution criteria:** Staging maps/geocoding work with restricted keys and cost alerts.

### ISS-012 — Email provider is not finally selected

- **Type:** Integration decision
- **Priority:** P1
- **Problem:** Sources allow Resend or Postmark; deployment examples use Resend.
- **Required action:** Select provider based on Lebanon deliverability, cost, webhook support, and operations.
- **Resolution criteria:** Decision is added to `DECISIONS.md`; domain authentication and staging delivery tests pass.

### ISS-013 — Analytics scope may be too broad for the first vertical slice

- **Type:** Scope risk
- **Priority:** P1
- **Problem:** The vision lists advanced Phase 1 analytics, while the readiness addendum prioritizes the marketplace loop and basic analytics.
- **Required action:** Implement only metrics supported by reliable operational data after the core loop; avoid delaying launch-critical work.
- **Resolution criteria:** A bounded Phase 1 analytics list is approved and scheduled after core booking/deposit/billing work.

## Closed issues

### ISS-014 — Git repository metadata is unavailable

- **Status:** Resolved 2026-07-28
- **Resolution:** The workspace is now a Git worktree on `main`, rooted at
  `C:/Users/USER/Desktop/Maw3ady`, with `origin` configured as
  `https://github.com/Maw3ady/maw3ady.git`.
- **Evidence:** `git rev-parse --is-inside-work-tree`,
  `git rev-parse --show-toplevel`, `git branch --show-current`,
  `git remote -v`, `git status --short`, and `git diff --check` all execute
  successfully.
- **Remaining state:** Project files are untracked. Staging and the initial
  commit require a separate explicit user request.

## Issue template

```markdown
### ISS-XXX — Title

- **Type:** Blocker / risk / defect / debt
- **Priority:** P0 / P1 / P2
- **Problem:**
- **Impact:**
- **Required action:**
- **Resolution criteria:**
- **Evidence when closed:**
```
