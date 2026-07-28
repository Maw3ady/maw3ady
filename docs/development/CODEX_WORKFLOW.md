# Codex Workflow

1. Open a bounded task using `TASK_TEMPLATE.md`.
2. Read `AGENTS.md`, current trackers, relevant decisions, and source documents.
3. Inspect code and `git status --short`.
4. Implement one coherent change and its tests.
5. Run relevant gates and inspect the diff.
6. Update all affected trackers.
7. Report evidence and a suggested commit message.
8. Commit/push only when the user explicitly asks.

A task should normally leave the repository in a testable state and should not mix unrelated feature, refactor, and documentation work.
