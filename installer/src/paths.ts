import { homedir, platform } from "node:os";
import { isAbsolute, resolve } from "node:path";

/**
 * Expands a leading `~` (or `~/...`) against the real home directory and
 * always returns an absolute path. This is the ONLY path-resolution rule
 * the engine needs for its own file I/O, on every OS — see
 * odd/tasks/multi-harness-delivery.md, "Path handling".
 */
export function resolveAbsolute(path: string): string {
  if (path === "~") return homedir();
  if (path.startsWith("~/") || path.startsWith("~\\")) {
    return resolve(homedir(), path.slice(2));
  }
  return isAbsolute(path) ? path : resolve(path);
}

export function isWindows(): boolean {
  return platform() === "win32";
}

/**
 * Formats a path for use as a STRING written into a target config file
 * (currently only Claude Code's `@path` import line). POSIX keeps the
 * already-proven `~`-relative form; Windows has no reliable filesystem-level
 * `~` expansion, so it gets the fully resolved absolute path instead.
 * Every other code path in this tool only ever uses resolveAbsolute()
 * internally and never writes a path string into a managed file.
 */
export function formatImportPath(sourcePath: string): string {
  const absolute = resolveAbsolute(sourcePath);
  if (isWindows()) {
    return absolute;
  }
  const home = homedir();
  if (absolute === home) return "~";
  if (absolute.startsWith(home + "/")) {
    return "~" + absolute.slice(home.length);
  }
  return absolute;
}
