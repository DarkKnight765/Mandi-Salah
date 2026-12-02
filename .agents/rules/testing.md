---
trigger: model_decision
description: Apply when writing tests, fixing bugs or verifying a change.
---

# Testing

- Bug fix: write a failing test that reproduces it first (`test-driven-development`).
- Unit tests for logic, integration tests at service boundaries, a few E2E tests (Playwright) for critical flows.
- Never delete or weaken an assertion to make a test pass; fix the code or explain why the test was wrong.
- Debug with `systematic-debugging`: reproduce, isolate, hypothesize, verify. No shotgun changes.
- Quote the actual test command and its output when reporting results.
