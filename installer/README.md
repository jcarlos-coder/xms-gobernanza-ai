# dev-governance-kit-installer

Multi-harness delivery tool for this kit's rule files (Claude Code, OpenCode,
Codex, Pi). Unlike everything under `../templates/`, this is real, live
code — it runs directly from a clone via `npx`, nothing "instantiates" it
elsewhere, and it is not a template to copy anywhere.

Usage, prerequisites (Node/npx), and the supported-harness table live in the
repo's [`INSTALL.md`](../INSTALL.md) — this file isn't duplicated here.

Design rationale (why these 4 harnesses, why this marker scheme, why
TypeScript/Node over Go or Python) is in
[`../odd/tasks/multi-harness-delivery.md`](../odd/tasks/multi-harness-delivery.md).

## Development

```
npm install
npm test          # node:test, zero extra test-framework dependency
npx tsc --noEmit  # typecheck
```
