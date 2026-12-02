---
trigger: model_decision
description: Apply when handling auth, secrets, user data, dependencies, CI workflows or reviewing for vulnerabilities.
---

# Security

- Secrets only via environment or a secret manager. Never commit `.env`, keys or tokens.
- Follow OWASP ASVS for web apps; threat-model new features with `stride-analysis-patterns`.
- New dependency: check maintenance, licence and known CVEs (`supply-chain-risk-auditor`) before adding.
- GitHub Actions: pin actions by SHA, least-privilege `permissions:`, never run untrusted PR code with secrets.
- Security testing only against systems the user owns or is authorized to test.
