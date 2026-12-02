import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const roots = ["client/src", "client/scripts", "server/src", "server/test", "scripts"];
const files = [];

async function collect(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const child = join(path, entry.name);
    if (entry.isDirectory()) await collect(child);
    else if (child.endsWith(".js") || child.endsWith(".mjs")) files.push(child);
  }
}

for (const root of roots) await collect(root);

for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

process.stdout.write(`Syntax checked ${files.length} JavaScript files.\n`);
