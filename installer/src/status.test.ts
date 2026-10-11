import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkPair } from "./status.ts";
import { applyPair } from "./engine.ts";
import type { DeliveryConfig } from "./config.ts";

async function buildFixture() {
  const root = await mkdtemp(join(tmpdir(), "status-test-"));
  const sourceDir = join(root, "kits");
  await mkdir(sourceDir, { recursive: true });
  const sourcePath = join(sourceDir, "development-rules.md");
  await writeFile(sourcePath, "## Development Rules\n\n1. rule text", "utf8");

  const harnessDir = join(root, "harness-installed");
  await mkdir(harnessDir, { recursive: true });

  const config: DeliveryConfig = {
    kits: { "development-rules": { source: sourcePath } },
    targets: {
      present: {
        strategy: "generated-block",
        file: join(harnessDir, "AGENTS.md"),
        kits: ["development-rules"],
      },
      absent: {
        strategy: "generated-block",
        file: join(root, "harness-not-installed", "AGENTS.md"),
        kits: ["development-rules"],
      },
    },
  };
  return { config };
}

test("checkPair reports harness-not-installed when the parent dir does not exist", async () => {
  const { config } = await buildFixture();
  const result = await checkPair(config, "absent", "development-rules");
  assert.equal(result.status, "harness-not-installed");
});

test("checkPair reports not-wired, then wired after applyPair, then drifted on source change", async () => {
  const { config } = await buildFixture();

  const before = await checkPair(config, "present", "development-rules");
  assert.equal(before.status, "not-wired");

  await applyPair(config, "present", "development-rules");
  const after = await checkPair(config, "present", "development-rules");
  assert.equal(after.status, "wired");

  await writeFile(config.kits["development-rules"]!.source, "## Development Rules\n\n1. a DIFFERENT rule text", "utf8");
  const drifted = await checkPair(config, "present", "development-rules");
  assert.equal(drifted.status, "drifted");
});
