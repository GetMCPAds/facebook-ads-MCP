/**
 * The README documents every tool and resource by name. A tool renamed in the
 * code and not in the README is a documentation bug, and this test fails on it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

async function introspect() {
  const transport = new StdioClientTransport({
    command: "node",
    args: ["dist/cli.js"],
    env: { ...process.env, META_ACCESS_TOKEN: "token-for-listing", META_ENABLE_WRITES: "1" },
  });
  const client = new Client({ name: "readme-check", version: "1" }, { capabilities: {} });
  await client.connect(transport);
  const tools = (await client.listTools()).tools.map((t) => t.name);
  const resources = (await client.listResources()).resources.map((r) => r.uri);
  await client.close();
  return { tools, resources };
}

const README = readFileSync(new URL("../README.md", import.meta.url), "utf8");

test("README documents every tool the server exposes", async () => {
  const { tools } = await introspect();
  const cited = new Set([...README.matchAll(/`(meta_[a-z_]+)`/g)].map((m) => m[1]));
  // Grouped rows such as `meta_rename_campaign` / `_adset` / `_ad`
  const suffixes = [...README.matchAll(/`(_[a-z_]+)`/g)].map((m) => m[1]);

  const undocumented = tools.filter(
    (t) => !cited.has(t) && !suffixes.some((s) => t.endsWith(s)),
  );
  assert.deepEqual(undocumented, [], `Tools missing from README: ${undocumented.join(", ")}`);

  const invented = [...cited].filter((c) => !tools.includes(c));
  assert.deepEqual(invented, [], `README cites tools that do not exist: ${invented.join(", ")}`);
});

test("README documents every resource the server exposes", async () => {
  const { resources } = await introspect();
  const cited = new Set([...README.matchAll(/`(meta:\/\/[a-z0-9-]+)`/g)].map((m) => m[1]));

  const undocumented = resources.filter((r) => !cited.has(r));
  assert.deepEqual(undocumented, [], `Resources missing from README: ${undocumented.join(", ")}`);

  const invented = [...cited].filter((c) => !resources.includes(c));
  assert.deepEqual(invented, [], `README cites resources that do not exist: ${invented.join(", ")}`);
});

test("README tool counts match reality", async () => {
  const { tools, resources } = await introspect();
  const writes = tools.filter((t) => /^meta_(create|update|rename)_/.test(t));
  const reads = tools.filter((t) => !writes.includes(t));

  assert.equal(reads.length, 34, "read tool count changed — update the README");
  assert.equal(writes.length, 10, "write tool count changed — update the README");
  assert.equal(resources.length, 7, "resource count changed — update the README");

  assert.match(README, new RegExp(`\\*\\*${reads.length} read tools\\*\\*`));
  assert.match(README, new RegExp(`\\*\\*${writes.length} write tools\\*\\*`));
});
