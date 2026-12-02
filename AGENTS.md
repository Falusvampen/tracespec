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
node --check scripts/repo-foundation.test.mjs && node --test scripts/repo-foundation.test.mjs
```
