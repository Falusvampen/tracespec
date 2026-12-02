# Architecture and stack

These engineering constraints apply to every change in tracespec.

## Static Next.js export

- Keep the application client-only and configure Next.js with `output: 'export'`. Next.js Route Handlers, Server Actions, and runtime backend dependencies are out of scope.
- Guard browser-only operations such as `localStorage` access, `Blob` creation, and file downloads with `typeof window !== 'undefined'` so build-time rendering succeeds.

## TypeScript and CSS

- Enable strict TypeScript with `strict: true`. Prefer narrowing and explicit types to `any` and unsafe type assertions.
- Use vanilla CSS through CSS Modules (`*.module.css`) and shared CSS custom properties defined in `tokens.css`. Third-party component libraries and utility CSS frameworks are out of scope.

## Load visualizations on demand

- Load heavy visualization libraries only when a visualization is needed. Use `import('mermaid')` on demand to keep Mermaid out of the initial page bundle.
