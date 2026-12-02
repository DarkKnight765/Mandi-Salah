---
trigger: model_decision
description: Apply when building or changing user interfaces, styling, layout, motion or design tokens.
---

# Frontend Design

- Impeccable owns visual quality: run `impeccable` before building a new surface and `/impeccable critique` or `audit` after.
- PRODUCT.md and DESIGN.md are the source of truth; update them through Impeccable (`init`, `document`), never silently.
- Use existing components and tokens first (shadcn MCP for new primitives). No ad hoc colors or spacing values.
- WCAG 2.2 AA: contrast, focus visible, keyboard reachable, labels on inputs, reduced-motion respected.
- Check the rendered result at 375px and 1440px widths before reporting done.
