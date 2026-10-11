#!/usr/bin/env node
// Thin launcher so `npx <path-to-this-folder>` works without a build step.
// Verified empirically (2026-10-11, npm 11.19.1): `npx <dir>` runs the
// package's `bin` entry directly from a local or absolute path, no npm
// publish required. tsImport's own public API (tsx 4.23.15,
// dist/esm/api/index.d.mts) is used instead of a hand-rolled loader hook.
import { tsImport } from "tsx/esm/api";

const { main } = await tsImport("./src/cli.ts", import.meta.url);
main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
