---
trigger: model_decision
description: Apply when committing, branching, opening pull requests or resolving merge conflicts.
---

# Git Workflow

- Branch from the default branch per change: `feat/…`, `fix/…`, `chore/…`. Never commit straight to main.
- Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`); one logical change per commit.
- No force-push to shared branches; no `--no-verify`.
- PRs explain why, how it was tested, and risks; run `gstack-review` before requesting human review.
- Use the `gh` CLI for GitHub operations.
