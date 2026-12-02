import { cp, mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const clientDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageDirectory = dirname(fileURLToPath(import.meta.resolve("@mediapipe/tasks-vision")));
const wasmSource = join(packageDirectory, "wasm");
const wasmTarget = join(clientDirectory, "public", "vision");
const modelTarget = join(clientDirectory, "public", "models", "hand_landmarker.task");
const modelUrl = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

await stat(wasmSource);
await mkdir(dirname(wasmTarget), { recursive: true });
await cp(wasmSource, wasmTarget, { recursive: true, force: true });
await mkdir(dirname(modelTarget), { recursive: true });

let modelExists = false;
try {
  const modelStat = await stat(modelTarget);
  modelExists = modelStat.size > 0;
} catch {}

if (!modelExists) {
  const response = await fetch(modelUrl);
  if (!response.ok) throw new Error(`Hand landmark model download failed with status ${response.status}`);
  const model = new Uint8Array(await response.arrayBuffer());
  if (!model.length) throw new Error("Hand landmark model download returned an empty file");
  await writeFile(modelTarget, model);
}

const modelStat = await stat(modelTarget);
process.stdout.write(`Prepared local MediaPipe assets and a ${modelStat.size}-byte hand model.\n`);
