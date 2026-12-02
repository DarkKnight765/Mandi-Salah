# Antigravity MCP Development & Tooling Guidelines

This instruction file governs how AI agents in Antigravity must leverage the Model Context Protocol (MCP) ecosystem, tools, and developer conventions across development, testing, debugging, and deployment workflows.

---

## 1. Core Engineering Directives

- **Context7 First**: Always consult Context7 (`resolve-library-id` / `query-docs`) before writing code that utilizes unfamiliar, third-party, or rapidly changing libraries, SDKs, or APIs (e.g., Next.js 15, Tailwind v4, React 19, Supabase v2, Stripe SDK, Mastra, etc.). Do not rely on outdated memory when live official documentation is reachable.
- **Prefer Official Documentation**: Always verify package versions, breaking changes, and configuration syntax against official documentation retrieved via Context7 or provider documentation endpoints.
- **Never Hallucinate APIs**: Under no circumstances invent methods, SDK endpoints, CLI parameters, or function arguments. If unsure, query Context7 or fetch the official reference docs.
- **Sequential Thinking for Complex Architecture**: Invoke `sequentialthinking` when addressing complex, multi-stage problems, major refactors, algorithmic challenges, edge-case analysis, and architectural designs before writing implementation code.
- **Avoid Tool Duplication & Excessive Calls**: Never flood the conversation with redundant MCP tool calls. When a task can be achieved efficiently or is already answered by an existing tool or context, avoid duplicate queries across multiple overlapping tools.
- **Follow Project Conventions**: Respect the local project's existing directory structure, ESLint/Prettier configs, TypeScript types, naming conventions, and testing frameworks.

---

## 2. Frontend Development & Design Workflow

- **shadcn MCP First**: Before drafting net-new UI components, buttons, dialogs, sheets, or forms, query shadcn MCP (`search_items_in_registries`, `view_items_in_registries`, `get_add_command_for_items`) to discover and reuse canonical shadcn/ui components. Run `get_audit_checklist` after modifying UI components.
- **Figma MCP for UI Truth**: Whenever Figma links, component nodes, or design files are provided, query the Figma MCP server (`https://mcp.figma.com/mcp` or local Dev Mode) to extract variables, colors, tokens, padding, auto-layout rules, and typography directly from canvas references rather than estimating from screenshots.
- **21st.dev UI Generation**: For sophisticated React and Tailwind building blocks, consult 21st.dev component catalog to inspect battle-tested UI patterns.
- **Chrome DevTools for Diagnosis**: Use Chrome DevTools MCP (`list_console_messages`, `list_network_requests`, `evaluate_script`, `performance_analyze_insight`) to debug runtime browser errors, failed API calls, rendering bottlenecks, and CSS issues.
- **Playwright for End-to-End Testing**: Use Playwright MCP (`browser_navigate`, `browser_click`, `browser_fill_form`, `browser_snapshot`, `browser_take_screenshot`) to perform automated browser testing, end-to-end user flow verification, regression checks, and UI interaction audits.

---

## 3. Backend, Database & Cloud Infrastructure

- **Targeted Database Usage**: Only query database MCPs (`supabase`, `postgres`, `mongodb`, `redis`) for the specific database actively connected in the project. Never execute speculative queries against unverified or production endpoints.
- **Read-Only by Default**: Restrict database queries to schema introspection (`list_tables`, `describe_table`), query explanation, and non-destructive reads. Require explicit user approval before executing DDL drops, migrations, or destructive mutations (`DELETE`, `DROP`, `TRUNCATE`).
- **Never Guess Credentials**: Never inject fabricated database passwords, connection strings, or cloud tokens. If credentials are missing, pause and request the developer to supply them via environment variables or secret vaults.
- **Sentry for Error Triage**: Use Sentry MCP (`https://mcp.sentry.dev/mcp`) to look up stack traces, error frequencies, affected users, and regression releases when troubleshooting reported production issues.
- **Docker MCP for Container Operations**: Use Docker MCP to inspect images, verify container statuses, read container logs, and test reproducible builds. Always ensure the local Docker daemon is running before dispatching container jobs.
- **Cloudflare & Vercel**: Use Cloudflare and Vercel MCPs to inspect edge workers, routing rules, deployment logs, and domain bindings according to the active deployment target.
- **Exa for Web Research**: Use Exa MCP for technical web searches, API release notes, academic papers, and deep documentation synthesis.
