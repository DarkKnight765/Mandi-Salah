---
trigger: model_decision
description: Apply when writing, refactoring or simplifying code in this workspace.
---

# Code Quality

- Read the code you are changing and its callers before editing; reuse existing helpers and patterns.
- Smallest change that solves the root cause. No speculative abstractions, flags or config.
- Names say what things are; functions do one thing; no dead code or commented-out blocks.
- Typed boundaries: TypeScript `strict`, Python type hints on public functions.
- Lint, format and type-check must pass before you call the work done.
