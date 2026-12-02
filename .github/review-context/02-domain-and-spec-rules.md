# Domain and specification rules

## Portable domain logic

Keep validation and Markdown compilation in `src/domain/` as pure TypeScript. Domain modules must have zero dependencies on React, the DOM, or Node filesystem and path APIs (`fs` and `path`).

## Source of truth and compilation

Treat versioned JSON state as the sole source of truth. Compile it one way into 11 structured Markdown specification files, a Mermaid dependency graph, and a consolidated summary report. Bidirectional Markdown-to-form parsing is out of scope.

## ODI and traceability invariants

- Require a one-to-one mapping between italicized terms in the goal statement and clarified terms. Each italicized term needs exactly one clarification, and every clarification must correspond to an italicized term.
- Use `<verb>-<object>` activity slugs in `kebab-case`.
- Use only explicit priority tiers `P1`, `P2`, and `P3`.
- Keep problem and goal outputs solution-agnostic. Describe the problem and desired outcomes without prescribing implementations or features.
- Reject dangling references across activities, costs, risks, and evaluation criteria.
