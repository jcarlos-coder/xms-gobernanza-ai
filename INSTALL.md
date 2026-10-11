# Install

This kit is a single, shared source of truth for how an AI coding assistant
should approach any task — correctness discipline, debt handling, research
verification, documentation hygiene, and what it's never allowed to touch on
its own. It's **always-on**: once wired in, it applies to every task in every
project, automatically — no need to invoke it, no risk of it silently not
firing on a task with no obvious trigger keyword.

## 1. Clone it once, somewhere stable

```
git clone <this-repo-url> ~/dev-governance-kit
```

One copy per machine is enough — every project on that machine points to the
same files. Don't copy it into individual project repos; that's how fourteen
slightly-different versions of the same rule happen.

## 2. Run the installer

**Prerequisite: Node.** The installer is TypeScript/Node, run via `npx` —
no global install, no build step. This is a smaller ask than it may sound:
of the harnesses this kit currently targets, **OpenCode and Pi are
themselves Node packages**, and **Codex's standard npm install path ships a
Node shim around its native binary** — if you have any of those three, you
already have Node. The one exception is **Claude Code on its own**
(installed via its own standalone `curl | bash` script, no Node involved) —
if that is the *only* harness you use, installing Node is a genuinely new
step, but a mainstream one (far lighter than, say, a Go toolchain).

```
npx ~/dev-governance-kit/installer
```

This opens an interactive status + selection screen: it detects which
harnesses are present on your machine, shows what's already wired, already
drifted, or not wired at all, and lets you pick what to apply. Nothing is
written until you confirm.

For scripting (no prompts):

```
npx ~/dev-governance-kit/installer --status            # report only
npx ~/dev-governance-kit/installer --apply --yes        # apply everything actionable
```

By default it reads `~/.config/shared-agent-rules/delivery.yaml` — copy
`installer/delivery.yaml` there to start (it's a template with portable
`~` paths, same convention as the rest of this kit), or pass
`--config=<path>` to point elsewhere.

### What it replaces

Previously-documented per-harness manual steps (editing `opencode.json`'s
`instructions` field by hand, pasting content inline, etc.) are superseded
by this tool. One of those old instructions was actually wrong in practice
— OpenCode's `instructions` field is parsed but not yet wired to anything
in the current major version, confirmed against OpenCode's own
version-pinned docs and an empirical test, not assumed — which is exactly
the kind of drift a single installer existing to check real status (not
just docs) is meant to catch going forward. See
`odd/tasks/multi-harness-delivery.md` for the full investigation.

### Supported harnesses (v1)

| Harness | How the kit reaches it |
|---|---|
| Claude Code | one `@import` line added to `CLAUDE.md` — Claude Code reads the source file live, nothing to keep in sync |
| OpenCode | content written into a managed block in `AGENTS.md` |
| Codex | content written into a managed block in `AGENTS.md` (your own `AGENTS.override.md`, if you have one, always wins and is never touched by this tool) |
| Pi | content written into a managed block in `AGENTS.md` |

More harnesses can be added later as config entries, not code changes —
see the task file for what's already been scoped for a future pass
(Windsurf, Cursor, GitHub Copilot, and others) and why they're not in v1.

## 3. What happens automatically after that

- On a repo missing basic docs, the agent bootstraps `AGENTS.md`, `README.md`,
  `.gitignore`, and a `docs/` set from the templates in this kit (rule 8) —
  nothing to run by hand.
- `templates/e2e-evidence.md` and `MANIFESTO.md` are reference material the
  agent reads on demand (when it actually runs E2E tests, or if it needs the
  full rationale behind a rule) — you don't need to read them to start, but
  they're there if a rule's "why" isn't obvious.
- **`live/` holds files that mutate with normal use, not templates.** Unlike
  `templates/`, a `live/` file is seeded once and then keeps changing on its
  own — `FEEDBACK-LEDGER.md` is the current example: a plain-text,
  append-only record of corrections the agent is given, written to over
  time, never a static starting point. Seed it once into your
  implementation folder (`cp live/FEEDBACK-LEDGER.md
  ~/.config/shared-agent-rules/live/FEEDBACK-LEDGER.md` in this setup,
  creating the directory first) — after that, never overwrite it, only let
  the agent append. (A future version of the installer may do this seeding
  automatically on first run, since it's the same "only if missing, never
  clobber" shape as the rest of what it manages — see
  `odd/tasks/multi-harness-delivery.md` for that as a flagged follow-up,
  not yet built.)

## 4. Updating

Pull the latest version into `~/dev-governance-kit`.

- **Claude Code** picks it up automatically on its next session — nothing
  else to do, since it reads the source file live.
- **OpenCode, Codex, Pi** have the content copied into a managed block in
  their `AGENTS.md`, so after pulling, re-run the installer
  (`npx ~/dev-governance-kit/installer --apply --yes`) to refresh it —
  `--status` first if you want to see what would change before applying.

## 5. Persona (optional)

Persona is the voice layer: a `PERSONA.md` tone control panel that the
agent loads at session start and evolves from evidence of how the user
corrects it — with the user's manual edits always winning over learned
adjustments.

This repo publishes **only the placeholder template**
(`persona/PERSONA.template.md`). The working layer — the skill and your
live voice file — lives in the machine's governance implementation, not in
this repo, and is wired into each runtime from there.

### Install (this setup)

1. Place the working layer in your governance implementation folder
   (in this setup: `~/.config/shared-agent-rules/persona/`) with the skill
   (`SKILL.md`, `references/`) and a copy of `PERSONA.template.md` as the
   bootstrap fallback.

2. Create your live voice file from the template. It's personal and
   gitignored in the implementation repo, so pulls never overwrite it:

   ```
   cp ~/.config/shared-agent-rules/persona/PERSONA.template.md \
      ~/.config/shared-agent-rules/persona/PERSONA.md
   ```

3. Point each tool at the implementation's persona folder with one
   symlink — no copies, same one-copy-per-machine principle as the rules
   file:

   - **OpenCode**:
     ```
     ln -s ~/.config/shared-agent-rules/persona \
        ~/.config/opencode/skills/persona
     ```
   - **Claude Code**:
     ```
     ln -s ~/.config/shared-agent-rules/persona \
        ~/.claude/skills/persona
     ```

4. Next session, the agent reads `PERSONA.md` and applies the voice.

### Updating

- Your live `PERSONA.md` is yours: gitignored, never touched by pulls, and
  the agent only appends dated entries to its **Evolución** section.
- Skill and template updates flow through the implementation repo
  (`git pull` there), not through this one.

Other teams: use `PERSONA.template.md` as the starting point for your own
voice layer; the working skill itself is internal to this setup.
