---
trigger: model_decision
description: Apply when building APIs, services, jobs, auth or data access.
---

# Backend Engineering

- Validate and parse every input at the trust boundary; return typed errors, never stack traces.
- AuthN and authZ on every endpoint by default; deny unless allowed.
- Database constraints enforce invariants; migrations are reversible or marked one-way.
- Idempotency keys for retries on writes; timeouts on every network call.
- Structured logs with request ids; no secrets or PII in logs.
