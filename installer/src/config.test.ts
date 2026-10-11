import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDeliveryConfig } from "./config.ts";

const VALID_YAML = `
kits:
  development-rules:
    source: ~/.config/shared-agent-rules/development-rules.md
targets:
  claude-code:
    strategy: native-import
    file: ~/.claude/CLAUDE.md
    kits: [development-rules]
  codex:
    strategy: generated-block
    file: ~/.codex/AGENTS.md
    never_touch: ~/.codex/AGENTS.override.md
    kits: [development-rules]
`;

test("parseDeliveryConfig accepts a well-formed config", () => {
  const config = parseDeliveryConfig(VALID_YAML);
  assert.equal(config.kits["development-rules"]?.source, "~/.config/shared-agent-rules/development-rules.md");
  assert.equal(config.targets["codex"]?.never_touch, "~/.codex/AGENTS.override.md");
});

test("parseDeliveryConfig rejects an unknown strategy", () => {
  const bad = VALID_YAML.replace("native-import", "telepathy");
  assert.throws(() => parseDeliveryConfig(bad), /invalid strategy/);
});

test("parseDeliveryConfig rejects a target referencing an unknown kit", () => {
  const bad = VALID_YAML.replace("kits: [development-rules]\n  codex", "kits: [no-such-kit]\n  codex");
  assert.throws(() => parseDeliveryConfig(bad), /unknown kit/);
});

test("parseDeliveryConfig rejects a kit without a source", () => {
  const bad = `
kits:
  development-rules: {}
targets: {}
`;
  assert.throws(() => parseDeliveryConfig(bad), /missing a string 'source'/);
});
