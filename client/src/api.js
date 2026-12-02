const baseUrl = (import.meta.env.VITE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const playerStorageKey = "hand-of-doom-player-id";

export function getPlayerId() {
  let id = localStorage.getItem(playerStorageKey);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(playerStorageKey, id);
  }
  return id;
}

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body, timeout = 6000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "x-player-id": getPlayerId()
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(data.error ?? "The oracle is having trouble answering.", response.status);
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error.name === "AbortError" ? "The oracle took too long." : "The oracle is offline.");
  } finally {
    clearTimeout(timer);
  }
}

export async function registerPlayer() {
  return api("/players", { method: "POST", body: { id: getPlayerId() } });
}

export async function wakeBackend() {
  return api("/health", { timeout: 4500 });
}
