# Agent Guidelines

## Source of Truth

Read [01-architecture-and-stack.md](.github/review-context/01-architecture-and-stack.md) and [02-domain-and-spec-rules.md](.github/review-context/02-domain-and-spec-rules.md) before modifying architecture, domain logic, or UI components. Those documents define the authoritative stack boundaries, static export constraints, and specification invariants for this repository.

## Working Rules

- Keep changes tightly scoped to the requested task; avoid unrelated refactors.
- Add or update automated unit tests for every behavioral change.
- Never hardcode API keys, tokens, or sensitive user data.
- Keep `src/domain/` free of React, DOM, and Node `fs`/`path` dependencies once application code is added.

## Verification

Run the active checks from the repository root before finishing a task:

```sh
npm run typecheck && npm test && npm run build
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
