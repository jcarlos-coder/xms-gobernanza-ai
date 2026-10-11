import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { resolveAbsolute } from "../paths.ts";

const MARKER_PREFIX = "governance-kit";

// Legacy scheme this engine must migrate away from (OpenCode's AGENTS.md,
// written by the old ~/.local/bin/sync-shared-rules script). Scoped to the
// "development-rules" kit id only — it is the only kit that ever existed
// under the old scheme.
const LEGACY_KIT_ID = "development-rules";
const LEGACY_OUTER_BEGIN = "<!-- user:development-rules -->";
const LEGACY_OUTER_END = "<!-- /user:development-rules -->";

function beginMarker(kitId: string): string {
  return `<!-- ${MARKER_PREFIX}:${kitId}:begin -->`;
}

function endMarker(kitId: string): string {
  return `<!-- ${MARKER_PREFIX}:${kitId}:end -->`;
}

export function renderBlock(kitId: string, content: string): string {
  return `${beginMarker(kitId)}\n${content.trim()}\n${endMarker(kitId)}`;
}

interface Span {
  start: number;
  end: number;
}

function findSpan(text: string, begin: string, end: string): Span | null {
  const start = text.indexOf(begin);
  if (start === -1) return null;
  const endIdx = text.indexOf(end, start);
  if (endIdx === -1) return null;
  return { start, end: endIdx + end.length };
}

function replaceSpan(text: string, span: Span, replacement: string): string {
  return text.slice(0, span.start) + replacement + text.slice(span.end);
}

/**
 * Renders a kit's content into the target file's managed block, replacing:
 *   1. an existing block already using the current marker scheme, or
 *   2. (development-rules only) the legacy nested marker scheme from the
 *      old sync-shared-rules script — one-time migration, never leaves the
 *      two schemes coexisting,
 * or appends a new block if neither is present. Everything outside the
 * replaced span is preserved byte-for-byte. Idempotent: returns false
 * (no write performed) if the resulting file content would be unchanged.
 */
export async function applyGeneratedBlock(
  targetFile: string,
  kitId: string,
  content: string,
): Promise<boolean> {
  const absoluteTarget = resolveAbsolute(targetFile);
  const block = renderBlock(kitId, content);

  let existing = "";
  let fileExists = true;
  try {
    existing = await readFile(absoluteTarget, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    fileExists = false;
  }

  let updated: string;

  const currentSpan = findSpan(existing, beginMarker(kitId), endMarker(kitId));
  if (currentSpan) {
    updated = replaceSpan(existing, currentSpan, block);
  } else if (kitId === LEGACY_KIT_ID) {
    const legacySpan = findSpan(existing, LEGACY_OUTER_BEGIN, LEGACY_OUTER_END);
    if (legacySpan) {
      updated = replaceSpan(existing, legacySpan, block);
    } else {
      updated = appendBlock(existing, block);
    }
  } else {
    updated = appendBlock(existing, block);
  }

  if (fileExists && updated === existing) {
    return false;
  }

  await mkdir(dirname(absoluteTarget), { recursive: true });
  await writeFile(absoluteTarget, updated, "utf8");
  return true;
}

function appendBlock(existing: string, block: string): string {
  if (existing.length === 0) return block + "\n";
  const separator = existing.endsWith("\n\n") ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
  return existing + separator + block + "\n";
}

export interface BlockStatus {
  present: boolean;
  matchesContent: boolean;
  isLegacy: boolean;
}

/** Read-only check used by the status/doctor command. */
export async function inspectBlock(targetFile: string, kitId: string, content: string): Promise<BlockStatus> {
  const absoluteTarget = resolveAbsolute(targetFile);
  let existing: string;
  try {
    existing = await readFile(absoluteTarget, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return { present: false, matchesContent: false, isLegacy: false };
  }

  const span = findSpan(existing, beginMarker(kitId), endMarker(kitId));
  if (span) {
    const rendered = renderBlock(kitId, content);
    return { present: true, matchesContent: existing.slice(span.start, span.end) === rendered, isLegacy: false };
  }

  if (kitId === LEGACY_KIT_ID) {
    const legacySpan = findSpan(existing, LEGACY_OUTER_BEGIN, LEGACY_OUTER_END);
    if (legacySpan) {
      return { present: true, matchesContent: false, isLegacy: true };
    }
  }

  return { present: false, matchesContent: false, isLegacy: false };
}
