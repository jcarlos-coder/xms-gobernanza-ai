import { intro, outro, multiselect, confirm, spinner, note, log, isCancel, cancel } from "@clack/prompts";
import { loadDeliveryConfig } from "./config.ts";
import { checkAll, type PairResult } from "./status.ts";
import { applyPair } from "./engine.ts";
import { resolveAbsolute } from "./paths.ts";

const DEFAULT_CONFIG_PATH = "~/.config/shared-agent-rules/delivery.yaml";

export function parseArgs(argv: string[]) {
  const args = { config: DEFAULT_CONFIG_PATH, status: false, apply: false, all: false, yes: false };
  for (const arg of argv) {
    if (arg === "--status") args.status = true;
    else if (arg === "--apply") args.apply = true;
    else if (arg === "--all") args.all = true;
    else if (arg === "--yes" || arg === "-y") args.yes = true;
    else if (arg.startsWith("--config=")) args.config = arg.slice("--config=".length);
  }
  // fs.readFile never expands `~` itself (only a shell does that) — resolve
  // here once so every caller of args.config gets a real, absolute path,
  // whether it came from DEFAULT_CONFIG_PATH or an explicit --config= flag.
  args.config = resolveAbsolute(args.config);
  return args;
}

function statusGlyph(status: PairResult["status"]): string {
  switch (status) {
    case "wired":
      return "✓";
    case "drifted":
      return "⚠";
    case "not-wired":
      return "○";
    case "harness-not-installed":
      return "·";
  }
}

function formatResult(r: PairResult): string {
  const label = `${r.targetId} / ${r.kitId}`;
  const suffix = r.detail ? ` (${r.detail})` : "";
  return `${statusGlyph(r.status)} ${label} — ${r.status}${suffix}`;
}

async function runHeadless(argv: ReturnType<typeof parseArgs>) {
  const config = await loadDeliveryConfig(argv.config);
  const results = await checkAll(config);

  if (argv.status || !argv.apply) {
    for (const r of results) console.log(formatResult(r));
    if (!argv.apply) return;
  }

  const actionable = results.filter((r) => r.status === "not-wired" || r.status === "drifted");
  if (actionable.length === 0) {
    console.log("Nothing to apply — everything already wired and up to date.");
    return;
  }
  for (const r of actionable) {
    const changed = await applyPair(config, r.targetId, r.kitId);
    console.log(`${changed ? "applied" : "skipped (already current)"}: ${r.targetId} / ${r.kitId}`);
  }
}

async function runInteractive(argv: ReturnType<typeof parseArgs>) {
  intro("dev-governance-kit — multi-harness delivery");

  const config = await loadDeliveryConfig(argv.config);

  const s = spinner();
  s.start("Checking current status across harnesses");
  const results = await checkAll(config);
  s.stop("Status check complete");

  const byHarness = new Map<string, PairResult[]>();
  for (const r of results) {
    const list = byHarness.get(r.targetId) ?? [];
    list.push(r);
    byHarness.set(r.targetId, list);
  }
  const lines: string[] = [];
  for (const [targetId, pairs] of byHarness) {
    for (const r of pairs) lines.push(formatResult(r));
    void targetId;
  }
  note(lines.join("\n"), "Current status");

  const actionable = results.filter((r) => r.status === "not-wired" || r.status === "drifted");
  if (actionable.length === 0) {
    outro("Everything already wired and up to date. Nothing to do.");
    return;
  }

  const selection = await multiselect({
    message: "Select which kit/harness pairs to wire or repair",
    options: actionable.map((r) => ({
      value: r,
      label: `${r.targetId} / ${r.kitId}`,
      hint: r.status,
    })),
    required: false,
  });

  if (isCancel(selection)) {
    cancel("Cancelled — nothing changed.");
    return;
  }
  if (selection.length === 0) {
    outro("No pairs selected — nothing changed.");
    return;
  }

  const proceed = await confirm({
    message: `Apply ${selection.length} change(s)?`,
  });
  if (isCancel(proceed) || !proceed) {
    cancel("Cancelled — nothing changed.");
    return;
  }

  const applySpinner = spinner();
  applySpinner.start("Applying changes");
  const applied: string[] = [];
  const skipped: string[] = [];
  for (const r of selection) {
    const changed = await applyPair(config, r.targetId, r.kitId);
    (changed ? applied : skipped).push(`${r.targetId} / ${r.kitId}`);
  }
  applySpinner.stop("Done");

  if (applied.length > 0) log.success(`Applied: ${applied.join(", ")}`);
  if (skipped.length > 0) log.info(`Already current, skipped: ${skipped.join(", ")}`);

  outro("Done. Run again anytime to check status or repair drift.");
}

// Exported, not auto-invoked: importing this module (e.g. from a test, to
// exercise parseArgs) must never trigger a live run. Only bin.js — the
// actual executable entry point — calls main().
export async function main() {
  const argv = parseArgs(process.argv.slice(2));
  if (argv.status || argv.apply) {
    await runHeadless(argv);
  } else {
    await runInteractive(argv);
  }
}
