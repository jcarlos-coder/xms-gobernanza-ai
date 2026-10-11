import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyGeneratedBlock, inspectBlock, renderBlock } from "./generated-block.ts";

async function tempFile(initialContent?: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "gbk-test-"));
  const file = join(dir, "AGENTS.md");
  if (initialContent !== undefined) await writeFile(file, initialContent, "utf8");
  return file;
}

test("applyGeneratedBlock creates the file and block when neither exists", async () => {
  const dir = await mkdtemp(join(tmpdir(), "gbk-test-"));
  const file = join(dir, "nested", "AGENTS.md");
  const changed = await applyGeneratedBlock(file, "development-rules", "# Rule 1\nDo the thing.");
  assert.equal(changed, true);
  const written = await readFile(file, "utf8");
  assert.ok(written.includes("<!-- governance-kit:development-rules:begin -->"));
  assert.ok(written.includes("# Rule 1"));
  assert.ok(written.includes("<!-- governance-kit:development-rules:end -->"));
});

test("applyGeneratedBlock is idempotent: second run produces no diff", async () => {
  const file = await tempFile("# My harness notes\n\nkeep this.\n");
  const first = await applyGeneratedBlock(file, "development-rules", "# Rule 1\nContent.");
  const afterFirst = await readFile(file, "utf8");

  const second = await applyGeneratedBlock(file, "development-rules", "# Rule 1\nContent.");
  const afterSecond = await readFile(file, "utf8");

  assert.equal(first, true, "first run should write");
  assert.equal(second, false, "second run should be a no-op");
  assert.equal(afterFirst, afterSecond, "content must be byte-identical across runs");
  assert.ok(afterSecond.includes("keep this."), "unrelated content must survive untouched");
});

test("applyGeneratedBlock replaces only its own span on content change", async () => {
  const file = await tempFile("before\n\n" + renderBlock("development-rules", "old content") + "\n\nafter\n");
  await applyGeneratedBlock(file, "development-rules", "new content");
  const result = await readFile(file, "utf8");
  assert.ok(result.includes("before"));
  assert.ok(result.includes("after"));
  assert.ok(result.includes("new content"));
  assert.ok(!result.includes("old content"));
});

test("applyGeneratedBlock migrates the legacy OpenCode marker scheme in one pass", async () => {
  const legacyFixture = [
    "# AGENTS.md",
    "",
    "<!-- gentle-ai:engram-protocol -->",
    "some unrelated gentle-ai managed content",
    "<!-- /gentle-ai:engram-protocol -->",
    "",
    "<!-- user:development-rules -->",
    "<!-- AUTO-SYNCED BLOCK - do not edit here. Source of truth: ~/.config/shared-agent-rules/development-rules.md -->",
    "<!-- shared-rules:begin -->",
    "## Development Rules",
    "",
    "1. old legacy rule text",
    "<!-- shared-rules:end -->",
    "<!-- /user:development-rules -->",
    "",
    "<!-- gentle-ai:persona -->",
    "## Rules",
    "more unrelated content",
    "<!-- /gentle-ai:persona -->",
    "",
  ].join("\n");

  const file = await tempFile(legacyFixture);
  const changed = await applyGeneratedBlock(file, "development-rules", "## Development Rules\n\n1. new canonical rule text");
  assert.equal(changed, true);

  const result = await readFile(file, "utf8");
  assert.ok(!result.includes("<!-- user:development-rules -->"), "legacy outer marker must be gone");
  assert.ok(!result.includes("<!-- shared-rules:begin -->"), "legacy inner marker must be gone");
  assert.ok(!result.includes("old legacy rule text"));
  assert.ok(result.includes("<!-- governance-kit:development-rules:begin -->"));
  assert.ok(result.includes("new canonical rule text"));
  assert.ok(result.includes("gentle-ai:engram-protocol"), "unrelated gentle-ai blocks before must survive");
  assert.ok(result.includes("gentle-ai:persona"), "unrelated gentle-ai blocks after must survive");

  const second = await applyGeneratedBlock(file, "development-rules", "## Development Rules\n\n1. new canonical rule text");
  assert.equal(second, false, "post-migration runs must also be idempotent");
});

test("inspectBlock reports drifted when content hash differs from source", async () => {
  const file = await tempFile(renderBlock("development-rules", "old content") + "\n");
  const status = await inspectBlock(file, "development-rules", "new content");
  assert.equal(status.present, true);
  assert.equal(status.matchesContent, false);
  assert.equal(status.isLegacy, false);
});

test("inspectBlock reports not present when the file does not exist", async () => {
  const dir = await mkdtemp(join(tmpdir(), "gbk-test-"));
  const file = join(dir, "missing", "AGENTS.md");
  const status = await inspectBlock(file, "development-rules", "content");
  assert.equal(status.present, false);
});

test("inspectBlock flags the legacy scheme as present-but-legacy, not matching", async () => {
  const legacy = [
    "<!-- user:development-rules -->",
    "<!-- shared-rules:begin -->",
    "legacy text",
    "<!-- shared-rules:end -->",
    "<!-- /user:development-rules -->",
  ].join("\n");
  const file = await tempFile(legacy);
  const status = await inspectBlock(file, "development-rules", "legacy text");
  assert.equal(status.present, true);
  assert.equal(status.isLegacy, true);
  assert.equal(status.matchesContent, false);
});
