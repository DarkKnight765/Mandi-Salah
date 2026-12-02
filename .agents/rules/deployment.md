---
trigger: model_decision
description: Apply when deploying, releasing, changing infrastructure or CI/CD pipelines.
---

# Deployment

- Deploy only after explicit user approval in the current conversation.
- Infrastructure changes go through code (Terraform, Wrangler, Vercel config) with a plan/dry-run shown first.
- Every release has a rollback path and a post-deploy check (`gstack-canary`).
- Environment config via the platform secret store; staging before production.
- Use `gstack-ship` / `gstack-land-and-deploy` for the release flow instead of ad hoc commands.
