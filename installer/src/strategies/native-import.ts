import { readFile, writeFile } from "node:fs/promises";
import { formatImportPath, resolveAbsolute } from "../paths.ts";

export function buildImportLine(sourcePath: string): string {
  return `@${formatImportPath(sourcePath)}`;
}

/**
 * Idempotently ensures the kit's `@path` import line exists exactly once
 * in the target file. Never touches any other line. Returns whether a
 * write happened.
 */
export async function applyNativeImport(targetFile: string, sourcePath: string): Promise<boolean> {
  const absoluteTarget = resolveAbsolute(targetFile);
  const importLine = buildImportLine(sourcePath);

  let existing = "";
  try {
    existing = await readFile(absoluteTarget, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }

  const lines = existing.length > 0 ? existing.split("\n") : [];
  const alreadyPresent = lines.some((line) => line.trim() === importLine);
  if (alreadyPresent) {
    return false;
  }

  const needsLeadingNewline = existing.length > 0 && !existing.endsWith("\n");
  const separator = existing.length === 0 ? "" : needsLeadingNewline ? "\n\n" : existing.endsWith("\n\n") ? "" : "\n";
  const updated = existing + separator + importLine + "\n";
  await writeFile(absoluteTarget, updated, "utf8");
  return true;
}

export async function hasNativeImport(targetFile: string, sourcePath: string): Promise<boolean> {
  const absoluteTarget = resolveAbsolute(targetFile);
  const importLine = buildImportLine(sourcePath);
  let existing = "";
  try {
    existing = await readFile(absoluteTarget, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return false;
  }
  return existing.split("\n").some((line) => line.trim() === importLine);
}
