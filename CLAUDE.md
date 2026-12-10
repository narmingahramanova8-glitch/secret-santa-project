# Secret Santa Generator: agent guide

- Governance: `.specify/memory/constitution.md` (surprise is sacred, exact draw, client-only,
  tested core logic). Feature docs: `specs/001-secret-santa-generator/`.
- Stack: React 19 + TypeScript + Vite + Tailwind v4 (`@utility` for custom classes, no config
  file) + Vitest.
- Commands: `npm run dev`, `npm test`, `npm run build` (must stay warning-free).
- Pure, unit-tested logic lives in `src/domain`, `src/storage`, `src/share` and
  `src/state/reducer.ts`. Change it test-first; UI in `src/ui` depends on it, never the reverse.
- All user-facing strings go in `src/copy.ts`.
- Never show more than one participant's assignment on screen, in the title, or in any shared
  item. Don't use `crypto.randomUUID` or other secure-context-only APIs without a fallback.
