import { test } from "node:test";
import assert from "node:assert/strict";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "./cli.ts";

test("parseArgs expands the default ~-based config path to an absolute path", () => {
  const args = parseArgs([]);
  assert.ok(
    args.config.startsWith(homedir()),
    `expected an absolute path under ${homedir()}, got ${args.config}`,
  );
  assert.ok(!args.config.startsWith("~"), "config path must not still contain a literal ~");
});

test("parseArgs expands an explicit --config= value that uses ~ too", () => {
  const args = parseArgs(["--config=~/somewhere/delivery.yaml"]);
  assert.equal(args.config, join(homedir(), "somewhere/delivery.yaml"));
});

test("parseArgs leaves an already-absolute --config= value untouched in meaning (still absolute, still correct)", () => {
  const explicit = `${homedir()}/custom/delivery.yaml`;
  const args = parseArgs([`--config=${explicit}`]);
  assert.equal(args.config, explicit);
});
