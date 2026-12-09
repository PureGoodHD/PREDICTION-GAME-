const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim();
const baseUrl = (configuredBaseUrl || (import.meta.env.DEV ? "http://localhost:5241" : "")).replace(/\/$/, "");
const playerStorageKey = "hand-of-doom-player-id";
const tokenStorageKey = "hand-of-doom-session-token";
const sessionStorageKey = "hand-of-doom-session-id";
let volatilePlayerId;
let volatileSessionId;

export function getStoredItem(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setStoredItem(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function removeStoredItem(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function getPlayerId() {
  let id = getStoredItem(playerStorageKey);
  if (!id) {
    id = volatilePlayerId ??= crypto.randomUUID();
    setStoredItem(playerStorageKey, id);
  }
  return id;
}

export function setPlayerId(id) {
  if (!id) return;
  volatilePlayerId = String(id);
  setStoredItem(playerStorageKey, volatilePlayerId);
}

export function getSessionToken() {
  return getStoredItem(tokenStorageKey);
}

export function setSessionToken(token) {
  if (token) setStoredItem(tokenStorageKey, String(token));
  else removeStoredItem(tokenStorageKey);
}

export function clearSessionToken() {
  removeStoredItem(tokenStorageKey);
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
  const headers = {
    "content-type": "application/json",
    "x-player-id": getPlayerId()
  };
  const token = getSessionToken();
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    const response = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers,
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

export async function wakeBackend() {
  return api("/health", { timeout: 4500 });
}

export async function authGuest(playerId = getPlayerId()) {
  const result = await api("/auth/guest", { method: "POST", body: { playerId } });
  setSessionToken(result.token);
  setPlayerId(result.player?.id);
  return result;
}

export async function getMe() {
  return api("/auth/me");
}

export async function registerAccount({ email, password, displayName }) {
  const result = await api("/auth/register", {
    method: "POST",
    body: { email, password, displayName, playerId: getPlayerId() }
  });
  setSessionToken(result.token);
  setPlayerId(result.player?.id);
  return result;
}

export async function loginAccount(email, password) {
  const result = await api("/auth/login", { method: "POST", body: { email, password } });
  setSessionToken(result.token);
  setPlayerId(result.player?.id);
  return result;
}

export async function logoutAccount() {
  try {
    await api("/auth/logout", { method: "POST" });
  } finally {
    clearSessionToken();
  }
}

export async function loadLeaderboard(board = "xp", limit = 25) {
  return api(`/leaderboards?board=${encodeURIComponent(board)}&limit=${limit}`);
}

export async function loadCurrentSeason() {
  return api("/seasons/current");
}

export async function loadOracleQuestions({ category, limit } = {}) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (limit) params.set("limit", String(limit));
  const query = params.toString();
  return api(`/oracle/questions${query ? `?${query}` : ""}`);
}

export async function submitOracleAnswer({ questionId, answer }) {
  return api("/oracle/answers", { method: "POST", body: { questionId, answer } });
}

export function eventsUrl() {
  return `${baseUrl}/api/events/stream`;
}

const analyticsQueue = [];
let analyticsTimer = 0;

function sessionKey() {
  let value = getStoredItem(sessionStorageKey);
  if (!value) {
    value = volatileSessionId ??= crypto.randomUUID();
    setStoredItem(sessionStorageKey, value);
  }
  return value;
}

export function trackEvent(name, properties = {}) {
  if (!name) return;
  analyticsQueue.push({
    name: String(name).slice(0, 80),
    properties,
    occurredAt: new Date().toISOString(),
    sessionId: sessionKey()
  });
  if (analyticsQueue.length >= 12) {
    void flushAnalytics();
  } else if (!analyticsTimer) {
    analyticsTimer = setTimeout(() => void flushAnalytics(), 5000);
  }
}

export async function flushAnalytics() {
  if (analyticsTimer) {
    clearTimeout(analyticsTimer);
    analyticsTimer = 0;
  }
  if (!analyticsQueue.length) return;
  const events = analyticsQueue.splice(0, 50);
  try {
    await api("/analytics/events", { method: "POST", body: { events }, timeout: 4000 });
  } catch {
  }
}
