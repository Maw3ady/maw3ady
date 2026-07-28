# TASK_TEMPLATE.md — Codex Task Contract

Copy this section into an issue, prompt, or work note for one bounded task.

````markdown
# Task: <specific outcome>

## Context

- Current capability:
- Relevant decision IDs:
- Relevant sources:
- Relevant issue/checklist IDs:

## Objective

One observable outcome.

## In scope

- 

## Out of scope

- 

## Security and data boundaries

- Actors allowed:
- Actors denied:
- RLS/policy effect:
- Secrets/private data involved:
- Audit requirement:

## Acceptance criteria

- [ ] 
- [ ] 
- [ ] 

## Required tests

- Unit:
- Integration/RLS:
- E2E:
- Manual/staging:

## Required commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run build
supabase db reset
```

Use only the commands applicable to the task, but explain any omitted gate.

## Documentation updates

- [ ] `IMPLEMENTED.md`
- [ ] `DONE.md`
- [ ] `REMAINING.md`
- [ ] `ISSUES.md`
- [ ] `IMPLEMENTATION_CHECKLIST.md`
- [ ] `STRUCTURE.md`
- [ ] `DECISIONS.md` when a durable decision changed

## Completion report

- Changed:
- Security/authorization:
- Tests and exact results:
- Remaining blockers:
- Suggested commit message:
````

## Good first Codex task

The first implementation task should be limited to **Sprint 0 repository scaffolding**. It should not attempt the full schema, authentication, or booking engine in the same change.
