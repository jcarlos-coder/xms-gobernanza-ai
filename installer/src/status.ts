import { readFile, stat } from "node:fs/promises";
import { dirname } from "node:path";
import type { DeliveryConfig } from "./config.ts";
import { resolveAbsolute } from "./paths.ts";
import { hasNativeImport } from "./strategies/native-import.ts";
import { inspectBlock } from "./strategies/generated-block.ts";

export type PairStatus = "wired" | "not-wired" | "drifted" | "harness-not-installed";

export interface PairResult {
  kitId: string;
  targetId: string;
  status: PairStatus;
  detail?: string;
}

async function harnessInstalled(targetFile: string): Promise<boolean> {
  const absoluteTarget = resolveAbsolute(targetFile);
  try {
    await stat(dirname(absoluteTarget));
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw err;
  }
}

export async function checkPair(config: DeliveryConfig, targetId: string, kitId: string): Promise<PairResult> {
  const target = config.targets[targetId];
  const kit = config.kits[kitId];
  if (!target || !kit) {
    throw new Error(`checkPair: unknown target '${targetId}' or kit '${kitId}'`);
  }

  if (!(await harnessInstalled(target.file))) {
    return { kitId, targetId, status: "harness-not-installed" };
  }

  if (target.strategy === "native-import") {
    const wired = await hasNativeImport(target.file, kit.source);
    return { kitId, targetId, status: wired ? "wired" : "not-wired" };
  }

  const kitContent = await readFile(resolveAbsolute(kit.source), "utf8");
  const block = await inspectBlock(target.file, kitId, kitContent);
  if (!block.present) {
    return { kitId, targetId, status: "not-wired" };
  }
  if (block.isLegacy) {
    return { kitId, targetId, status: "drifted", detail: "legacy marker scheme, needs migration" };
  }
  if (!block.matchesContent) {
    return { kitId, targetId, status: "drifted", detail: "content hash mismatch against kit source" };
  }
  return { kitId, targetId, status: "wired" };
}

export async function checkAll(config: DeliveryConfig): Promise<PairResult[]> {
  const results: PairResult[] = [];
  for (const [targetId, target] of Object.entries(config.targets)) {
    for (const kitId of target.kits) {
      results.push(await checkPair(config, targetId, kitId));
    }
  }
  return results;
}
