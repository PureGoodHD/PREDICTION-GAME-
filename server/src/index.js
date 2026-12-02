import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { createApp } from "./app.js";
import { pool } from "./db.js";
import { runMigrations } from "./migration-runner.js";

export { createApp } from "./app.js";

async function start() {
  await runMigrations(pool);
  const port = Number(process.env.PORT ?? 3000);
  createServer(createApp()).listen(port, () => process.stdout.write(`The Hand of Doom API listening on ${port}\n`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
