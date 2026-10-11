import { readFile } from "node:fs/promises";
import { parse } from "yaml";

export type Strategy = "native-import" | "generated-block";

export interface KitConfig {
  /** Path to the kit's source markdown, `~`-relative or absolute. */
  source: string;
}

export interface TargetConfig {
  strategy: Strategy;
  /** Path to the target config file this harness reads, `~`-relative or absolute. */
  file: string;
  /** Kit ids this target should receive. */
  kits: string[];
  /** A file this engine must never write to (e.g. Codex's AGENTS.override.md). */
  never_touch?: string;
}

export interface DeliveryConfig {
  kits: Record<string, KitConfig>;
  targets: Record<string, TargetConfig>;
}

const VALID_STRATEGIES: Strategy[] = ["native-import", "generated-block"];

export function parseDeliveryConfig(raw: string): DeliveryConfig {
  const data = parse(raw) as unknown;
  if (!data || typeof data !== "object") {
    throw new Error("delivery config is empty or not a mapping");
  }
  const { kits, targets } = data as Record<string, unknown>;

  if (!kits || typeof kits !== "object") {
    throw new Error("delivery config: missing or invalid 'kits' section");
  }
  for (const [kitId, kit] of Object.entries(kits as Record<string, unknown>)) {
    if (!kit || typeof kit !== "object" || typeof (kit as KitConfig).source !== "string") {
      throw new Error(`delivery config: kit '${kitId}' is missing a string 'source'`);
    }
  }

  if (!targets || typeof targets !== "object") {
    throw new Error("delivery config: missing or invalid 'targets' section");
  }
  for (const [targetId, target] of Object.entries(targets as Record<string, unknown>)) {
    const t = target as TargetConfig;
    if (!VALID_STRATEGIES.includes(t?.strategy)) {
      throw new Error(
        `delivery config: target '${targetId}' has invalid strategy '${t?.strategy}' (expected one of ${VALID_STRATEGIES.join(", ")})`,
      );
    }
    if (typeof t.file !== "string") {
      throw new Error(`delivery config: target '${targetId}' is missing a string 'file'`);
    }
    if (!Array.isArray(t.kits) || t.kits.some((k) => typeof k !== "string")) {
      throw new Error(`delivery config: target '${targetId}' must have a 'kits' array of strings`);
    }
    for (const kitId of t.kits) {
      if (!(kitId in (kits as Record<string, unknown>))) {
        throw new Error(`delivery config: target '${targetId}' references unknown kit '${kitId}'`);
      }
    }
  }

  return data as DeliveryConfig;
}

export async function loadDeliveryConfig(path: string): Promise<DeliveryConfig> {
  const raw = await readFile(path, "utf8");
  return parseDeliveryConfig(raw);
}
