import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { applyNativeImport, hasNativeImport, buildImportLine } from "./native-import.ts";

async function tempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), "nik-test-"));
}

test("buildImportLine uses ~ form on POSIX for a path under the home directory", async (t) => {
  if (process.platform === "win32") {
    t.skip("POSIX-only assertion");
    return;
  }
  const underHome = join(homedir(), ".config/shared-agent-rules/development-rules.md");
  const line = buildImportLine(underHome);
  assert.equal(line, "@~/.config/shared-agent-rules/development-rules.md");
});

test("applyNativeImport creates the file with the import line when missing", async () => {
  const dir = await tempDir();
  const file = join(dir, "CLAUDE.md");
  const changed = await applyNativeImport(file, join(homedir(), ".config/shared-agent-rules/development-rules.md"));
  assert.equal(changed, true);
  const content = await readFile(file, "utf8");
  assert.ok(content.includes("@~/.config/shared-agent-rules/development-rules.md") || /@.*development-rules\.md/.test(content));
});

test("applyNativeImport is idempotent: the import line is never duplicated", async () => {
  const dir = await tempDir();
  const file = join(dir, "CLAUDE.md");
  const source = join(homedir(), ".config/shared-agent-rules/development-rules.md");

  const first = await applyNativeImport(file, source);
  const afterFirst = await readFile(file, "utf8");
  const second = await applyNativeImport(file, source);
  const afterSecond = await readFile(file, "utf8");

  assert.equal(first, true);
  assert.equal(second, false, "second run must not rewrite anything");
  assert.equal(afterFirst, afterSecond);

  const occurrences = afterSecond.split("development-rules.md").length - 1;
  assert.equal(occurrences, 1, "the import line must appear exactly once");
});

test("applyNativeImport preserves existing unrelated content in CLAUDE.md", async () => {
  const dir = await tempDir();
  const file = join(dir, "CLAUDE.md");
  await writeFile(file, "## Rules\n\n- existing rule, untouched\n", "utf8");

  await applyNativeImport(file, join(homedir(), ".config/shared-agent-rules/development-rules.md"));
  const content = await readFile(file, "utf8");
  assert.ok(content.includes("existing rule, untouched"));
});

test("hasNativeImport reflects reality before and after applying", async () => {
  const dir = await tempDir();
  const file = join(dir, "CLAUDE.md");
  const source = join(homedir(), ".config/shared-agent-rules/development-rules.md");

  assert.equal(await hasNativeImport(file, source), false);
  await applyNativeImport(file, source);
  assert.equal(await hasNativeImport(file, source), true);
});
