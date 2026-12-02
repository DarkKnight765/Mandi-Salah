---
trigger: model_decision
description: Apply when designing systems, modules, APIs or making structural decisions.
---

# Architecture

- Run `gstack-plan-eng-review` on any plan that adds a service, datastore or public API.
- Record significant decisions as ADRs in `docs/adr/NNNN-title.md` (context, decision, consequences).
- Prefer a modular monolith until a measured need justifies splitting services.
- Define module interfaces before implementations; keep domain logic free of framework code.
- Every external dependency gets a timeout, retry policy and failure mode.
