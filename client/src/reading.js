import { pickFallback } from "./fallback.js";

export async function readWithFallback(readOnline, features, matureEnabled) {
  try {
    return { reading: await readOnline(features), online: true, showOfflineNote: false };
  } catch {
    return { reading: pickFallback(features), online: false, showOfflineNote: Boolean(matureEnabled) };
  }
}
