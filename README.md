# Structured Development Toolkit

Repository: [github.com/jcarlos-coder/xms-gobernanza-ai](https://github.com/jcarlos-coder/xms-gobernanza-ai)

What this repo is: a working set of tools and rules for AI-assisted
development that replaces improvisation with a system — and the 15 rules in
[`development-rules.md`](./templates/development-rules.md) that tie them
together.

This repo ships three different kinds of content, and they follow different
rules:

- **`templates/`** — immutable. Nothing in this folder ever changes after
  it's instantiated on a machine's own governance implementation
  (`~/.config/shared-agent-rules/` in this setup); content here is the thing
  you start from, pulled and overwritten on update, never hand-edited in
  place, and live content never flows back into the repo. This is the "one
  copy per machine, pulled not edited" model `INSTALL.md` describes.
- **`live/`** — seeds for files that mutate with normal operator/system use
  (e.g. `FEEDBACK-LEDGER.md`, an append-only log that grows as corrections
  happen). The repo's copy is always an empty starting point — real entries
  belong only in the machine implementation's own `live/` folder, never
  here. The distinction from `templates/`: a template is instantiated once
  and then left alone; a `live/` file is instantiated once and then keeps
  changing on its own as the system and operator use it.
- **`installer/`** — the one piece of actual tooling in this repo: real
  TypeScript/Node source, with its own dependencies and tests, that runs
  directly from a clone via `npx`. It is not a template, nothing
  "instantiates" it elsewhere, and it is versioned here because it's the
  mechanism that wires the templates above into each supported harness. See
  [`installer/README.md`](./installer/README.md).

## Vibe coding vs. structured development

**Vibe coding** means accepting what an AI assistant produces largely on
trust — intuition over verification, moving fast without a record of why a
decision was made, and no mechanism to catch a silent failure before it
compounds. It's a real, industry-wide pattern, not a flaw specific to any one
team: when AI can generate plausible-looking code in seconds, the natural
friction that used to force a second look disappears unless something is
built to replace it.

**Structured development**, as used here, doesn't mean slower or more
bureaucratic. It means four things are always true, automatically, without
anyone having to remember to ask for them:

- Every non-trivial decision is checked before it's acted on (does this need
  to exist, has it been done before, is this really the simplest option).
- Every shortcut taken on purpose is recorded, not just remembered.
- Every failure is diagnosed before it's patched again.
- Nothing silently degrades — a missing tool, a stale assumption, or a weak
  point gets flagged out loud, not quietly worked around.

That's what the tools below do, and what the rules file encodes as an
always-on contract, not a checklist someone has to remember to run.

## The tools

### Claude Code
AI coding agent that runs in the terminal, understands the repo it's working
in, and executes multi-step tasks (edits, git, tests) through natural
language.
**What it contributes:** the runtime this whole toolkit plugs into — the
always-on rules file below loads automatically into every session.
**Get it:** [github.com/anthropics/claude-code](https://github.com/anthropics/claude-code) · install: `curl -fsSL https://claude.ai/install.sh | bash`

### OpenCode
Open-source AI coding agent, also terminal-based, provider-agnostic (not
locked to one model vendor).
**What it contributes:** a second, independently-maintained runtime that can
load the exact same rules file — useful if the team doesn't want to depend
on a single vendor's tool.
**Get it:** [github.com/sst/opencode](https://github.com/sst/opencode) ·
[opencode.ai](https://opencode.ai)

### gentle-ai
Configuration layer for AI coding agents (works with Claude Code, Cursor,
OpenCode, Codex, and others). Bundles persistent memory, Organic/Spec-Driven
Development workflows, curated skills, MCP server setup, and an optional
bounded code-review process — open source, no vendor lock-in.
**What it contributes:** the orchestration underneath the SDD workflow and
the review/governance process mentioned below — it's not a separate thing to
adopt on top, it's the layer that wires the rest together.
**Get it:** [github.com/Gentleman-Programming/gentle-ai](https://github.com/Gentleman-Programming/gentle-ai)

### Engram
Persistent memory for AI agents — a single local binary (SQLite-backed, no
Docker/Node/Python required) that any MCP-compatible agent can read and write
to. The agent records decisions as it works and searches that history before
asking a human to repeat context.
**What it contributes:** cross-session traceability — the "why was this
built this way" survives past the conversation that decided it, which is
exactly the trazabilidad gap a team moving off vibe coding needs closed.
**Get it:** [github.com/Gentleman-Programming/engram](https://github.com/Gentleman-Programming/engram)

### CodeGraph
A pre-indexed, auto-syncing map of the codebase (symbols, call sites,
dependencies) that an agent queries instead of guessing from a plain text
search.
**What it contributes:** answers to "who calls this" or "what breaks if I
change this" without reading the whole repo first — fewer wrong guesses,
fewer wasted tokens re-deriving context that's already indexed.
**Get it:** [github.com/colbymchenry/codegraph](https://github.com/colbymchenry/codegraph)
(confirmed from `gentle-ai`'s own source — several unrelated projects share
the name, this is the one gentle-ai installs) · package: `@colbymchenry/codegraph@latest`

### Context7
Fetches current, version-accurate documentation and code examples for a
library or framework directly into the agent's context, instead of relying
on whatever got memorized during training (which can already be stale by
the time a model ships).
**What it contributes:** the actual mechanism behind rule 5 ("check current
sources before trusting your memory") — not just the policy that says to
verify, but the tool that does it, mid-task, without leaving the editor.
**Get it:** [github.com/upstash/context7](https://github.com/upstash/context7)
— MIT license, free (no API key needed for basic rate limits).

### SDD (Spec-Driven Development) / Organic-Driven Development
Not a separate download — a workflow gentle-ai already provides: explore →
propose → spec → design → tasks → apply → verify → archive, so a non-trivial
change has a written intent and a plan before code gets written, and a record
of what shipped afterward.
**What it contributes:** the opposite of "ask the AI to build X and see what
comes out" — a change exists on paper, reviewable, before it exists in code.

### Persona (optional)
A per-user voice layer: a `PERSONA.md` tone control panel that the agent
loads at session start and evolves from how the user corrects it — manual
edits always win. This repo publishes only the placeholder
(`persona/PERSONA.template.md`); the working skill and the live voice file
live in the machine's governance implementation, wired into each runtime
with one symlink. See [`INSTALL.md`](./INSTALL.md) § 5.

### Delivery tool (`installer/`)
The one piece of real software in this repo (TypeScript/Node, run via
`npx`, no global install or build step) — not a template like everything
under `templates/`.
**What it contributes:** wires the templates above into each supported
harness (Claude Code, OpenCode, Codex, Pi), checks real wired/drifted
status instead of trusting docs, and replaces the old hand-maintained
per-harness sync steps.
**Get it:** already in this repo — see [`installer/README.md`](./installer/README.md)
and [`INSTALL.md`](./INSTALL.md) § 2.

## Our own rules — `development-rules.md`

Everything above is infrastructure; this file is the behavior layer on top
of it. 15 rules, always loaded into every session automatically (not
something anyone has to remember to invoke), covering: thinking before
building, closing out over-engineering, when debt is allowed and how it gets
recorded, keeping docs honest, verifying sources instead of trusting
training-data memory, confronting research before coding instead of trusting
it blindly, diagnosing root cause instead of patching blind twice, a hard
boundary on what the AI can touch without a human's explicit, per-change
approval, and a canonical-language policy for artifacts.

The first 14 of these were tested before being accepted — read cold, in
isolation, by two different models (a smaller and a larger one), against
concrete test cases, specifically to catch rules that sound right but get
misread in practice. Rule 15 was promoted later from real use in a machine
implementation rather than cold-read first; it has not yet had that same
validation pass. See [`MANIFESTO.md`](./MANIFESTO.md) for the full
design rationale, and [`INSTALL.md`](./INSTALL.md) to wire this into a
project.
