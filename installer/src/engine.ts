import { readFile } from "node:fs/promises";
import type { DeliveryConfig } from "./config.ts";
import { resolveAbsolute } from "./paths.ts";
import { applyNativeImport } from "./strategies/native-import.ts";
import { applyGeneratedBlock } from "./strategies/generated-block.ts";

/** Applies one (kit, target) pair using the target's configured strategy. Returns whether a write happened. */
export async function applyPair(config: DeliveryConfig, targetId: string, kitId: string): Promise<boolean> {
  const target = config.targets[targetId];
  const kit = config.kits[kitId];
  if (!target || !kit) {
    throw new Error(`applyPair: unknown target '${targetId}' or kit '${kitId}'`);
  }

  const absoluteTarget = resolveAbsolute(target.file);
  if (target.never_touch && resolveAbsolute(target.never_touch) === absoluteTarget) {
    throw new Error(
      `applyPair: target '${targetId}' file resolves to its own never_touch path (${target.never_touch}) — refusing to write`,
    );
  }

  if (target.strategy === "native-import") {
    return applyNativeImport(target.file, kit.source);
  }

  const content = await readFile(resolveAbsolute(kit.source), "utf8");
  return applyGeneratedBlock(target.file, kitId, content);
}
