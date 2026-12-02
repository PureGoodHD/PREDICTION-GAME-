import "./style.css";
import { HAND_CONFIG } from "./config.js";
import { classifyFeatures, extractFeatures, movementBetween } from "./features.js";
import { api, getPlayerId, registerPlayer, wakeBackend } from "./api.js";
import { pickFallback } from "./fallback.js";
import { readWithFallback } from "./reading.js";
import { createGameMachine } from "./state-machine.js";
import { startCamera } from "./vision.js";

const app = document.querySelector("#app");
app.innerHTML = `
  <header class="topbar">
    <a id="home-link" class="brand" href="#home" aria-label="The Hand of Doom home"><span class="brand-mark" aria-hidden="true">H</span><span>The Hand<br>of Doom</span></a>
    <div class="top-actions"><span id="mood-label" class="mood-label">Oracle mood: watchful</span><button id="sound-toggle" class="icon-button" type="button" aria-pressed="false">Sound off</button></div>
  </header>
  <main>
    <section id="consent" class="consent-card" aria-labelledby="consent-title" hidden>
      <p class="eyebrow">A small note before the prophecy</p><h1 id="consent-title" tabindex="-1">The camera stays with you.</h1>
      <p>Your webcam is used only on this device to find hand landmarks. No video or images are recorded or uploaded. The game sends a few rounded hand measurements to make a reading. You can also play without a camera.</p>
      <button id="accept-consent" class="button primary" type="button">I understand</button>
    </section>
    <section class="screen active" data-screen="home" aria-labelledby="home-title">
      <div class="hero-grid"><div class="hero-copy"><p class="eyebrow">A questionable science</p><h1 id="home-title">Your palm has been <em>waiting</em> to over-share.</h1><p class="lede">Show the oracle your hand. Receive a wildly confident prediction about everyday life.</p><div class="hero-actions"><button id="open-camera" class="button primary" type="button">Read my palm</button><button id="no-camera" class="button secondary" type="button">No camera, just fate</button></div><p class="small-note">Camera analysis runs on your device. Only rounded hand measurements are sent.</p></div><div class="hand-illustration" aria-hidden="true"><div class="sun-disc"></div><div class="palm-shape"><i></i><i></i><i></i><i></i><i></i><b></b></div><span class="orbit orbit-one"></span><span class="orbit orbit-two"></span><span class="spark spark-one">✳</span><span class="spark spark-two">✦</span></div></div>
      <div class="home-cards"><button class="feature-card" data-screen="daily" type="button"><span class="card-kicker">Once a day</span><strong>Daily omen</strong><span>A fresh, deeply unverified forecast.</span></button><button class="feature-card" data-screen="codex" type="button"><span class="card-kicker">Your collection</span><strong>Fortune codex</strong><span>Every prophecy you have collected.</span></button><button class="feature-card" data-screen="achievements" type="button"><span class="card-kicker">Mild bragging</span><strong>Achievements</strong><span>Milestones for arguing with a palm.</span></button></div>
    </section>
    <section class="screen" data-screen="scan" aria-labelledby="scan-title">
      <div class="section-heading"><p class="eyebrow">Step one: hand, please</p><h1 id="scan-title">Hold still for three seconds.</h1><p>Keep your palm in the frame. If it moves too much, the countdown starts over.</p></div>
      <div class="scanner"><video id="camera-video" playsinline muted aria-label="Your local camera preview"></video><canvas id="landmark-canvas" aria-hidden="true"></canvas><div class="scanner-empty" id="scanner-empty"><span class="camera-glyph" aria-hidden="true">◉</span><span>Camera preview stays on this device</span></div><div id="countdown" class="countdown" aria-live="polite">3</div></div>
      <p id="scan-status" class="scan-status" aria-live="polite">Place your open hand in view.</p><pre id="debug-overlay" class="debug-overlay" hidden></pre>
      <button id="cancel-scan" class="button text-button" type="button">Cancel scan</button>
    </section>
    <section class="screen" data-screen="reading" aria-labelledby="reading-title"><div class="reading-loader"><div class="loader-orbit"><span></span><span></span><span></span></div><div class="fake-lines" aria-hidden="true"><span></span><span></span><span></span></div><p class="eyebrow">Consulting the highly qualified hand</p><h1 id="reading-title">The oracle is connecting the dots.</h1><p>One moment. It is making this more dramatic than necessary.</p></div></section>
    <section class="screen" data-screen="reveal" aria-labelledby="reveal-title"><div class="reveal-top"><p class="eyebrow">The oracle has spoken</p><span id="mature-badge" class="badge mature-badge" hidden>18+</span></div><p id="reveal-mood" class="reveal-mood"></p><p id="reading-offline-note" class="offline-note" role="status" hidden>After Dark is offline. The all-ages fallback is ready.</p><article id="fortune-card" class="fortune-card"></article><div class="reveal-actions"><button id="accept-reading" class="button primary" type="button">Accept fate</button><button id="argue-reading" class="button secondary" type="button">Argue with fate</button><button id="reroll-reading" class="button text-button" type="button">Read again</button><button id="share-reading" class="button share-button" type="button">Make a share card</button></div></section>
    <section class="screen" data-screen="daily" aria-labelledby="daily-title"><div class="section-heading"><p class="eyebrow">A daily dose of certainty</p><h1 id="daily-title">Today's omen</h1><p>Your daily reading uses the all-ages pool unless After Dark is on.</p></div><button id="claim-daily" class="button primary" type="button">Reveal today's omen</button><p id="daily-offline-note" class="offline-note" role="status" hidden>After Dark is offline. The all-ages fallback is ready.</p><div id="daily-result" class="list-content" aria-live="polite"></div></section>
    <section class="screen" data-screen="codex" aria-labelledby="codex-title"><div class="section-heading"><p class="eyebrow">Collected wisdom, allegedly</p><h1 id="codex-title">Fortune codex</h1><p>Mature fortunes appear here only while After Dark is enabled.</p></div><div id="codex-list" class="collection-list"></div></section>
    <section class="screen" data-screen="achievements" aria-labelledby="achievements-title"><div class="section-heading"><p class="eyebrow">A chart of questionable honor</p><h1 id="achievements-title">Achievements</h1></div><div id="progress-summary" class="progress-summary"></div><div id="achievement-list" class="achievement-list"></div></section>
    <section class="screen" data-screen="settings" aria-labelledby="settings-title"><div class="section-heading"><p class="eyebrow">Personalize the prophecy</p><h1 id="settings-title">Settings</h1></div><div class="settings-card"><div><strong>After Dark (18+)</strong><p>Opt in to an adult-humor fortune pack. It is off by default.</p></div><label class="switch"><input id="mature-toggle" type="checkbox" aria-label="Enable After Dark 18 plus pack"><span class="switch-track" aria-hidden="true"></span></label></div><div id="mature-confirm" class="confirm-card" hidden><p class="eyebrow">After Dark</p><h2>This pack contains adult humor. Confirm you are 18 or older.</h2><div class="button-row"><button id="confirm-mature" class="button primary" type="button">Confirm</button><button id="cancel-mature" class="button secondary" type="button">Cancel</button></div></div><p id="offline-note" class="offline-note" role="status" hidden>After Dark is offline. The all-ages fallback is ready.</p><div class="settings-card"><div><strong>Privacy</strong><p>Read how the camera and your anonymous progress are handled.</p></div><button class="button secondary" data-screen="privacy" type="button">Privacy page</button></div></section>
    <section class="screen" data-screen="privacy" aria-labelledby="privacy-title"><div class="section-heading"><p class="eyebrow">Plain-language privacy</p><h1 id="privacy-title">Your hand stays yours.</h1></div><article class="privacy-copy"><h2>Camera</h2><p>Hand detection runs locally in your browser. The game does not record or upload video or images. Only rounded hand features are sent to the server for a reading.</p><h2>After Dark (18+)</h2><p>The mature pack is optional and off by default. It contains adult humor. The server stores only a yes/no age confirmation and whether the pack is enabled. No birthdate is collected. Your confirmation is deleted when you choose “Delete my data.”</p><h2>Anonymous progress</h2><p>Your game uses a random ID stored in this browser. Readings, ratings, achievements, and daily streak are linked to that ID.</p><button id="delete-data" class="button danger" type="button">Delete my data</button></article></section>
    <p id="global-status" class="global-status" role="status" aria-live="polite"></p>
  </main>
  <nav class="bottom-nav" aria-label="Main navigation"><button data-screen="home" class="nav-button active" type="button">Home</button><button data-screen="daily" class="nav-button" type="button">Daily</button><button data-screen="codex" class="nav-button" type="button">Codex</button><button data-screen="settings" class="nav-button" type="button">Settings</button></nav>
  <dialog id="share-confirm" class="share-confirm"><p class="eyebrow">Share this reading</p><h2>This fortune is marked 18+.</h2><p>Choose to make and share a card with the visible 18+ badge.</p><div class="button-row"><button id="confirm-share" class="button primary" type="button">Share this 18+ reading</button><button id="cancel-share" class="button secondary" type="button">Cancel</button></div></dialog>
`;

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const state = {
  screen: "home",
  current: null,
  lastFeatures: null,
  camera: null,
  animationFrame: 0,
  sound: false,
  mood: "watchful",
  argues: 0,
  accepts: 0,
  matureEnabled: false,
  maturePending: localStorage.getItem("hand-of-doom-mature-pending") === "true",
  matureConfirmed: false
};
const game = createGameMachine();

const consentKey = "hand-of-doom-consent";
const matureEnabledKey = "hand-of-doom-mature-enabled";
const savedMature = localStorage.getItem(matureEnabledKey);
if (savedMature !== null) state.matureEnabled = savedMature === "true";

function setStatus(message = "") {
  $("#global-status").textContent = message;
}

function setOfflineNote(show) {
  $("#offline-note").hidden = !show;
}

function setMood(mood) {
  state.mood = mood;
  $("#mood-label").textContent = `Oracle mood: ${mood}`;
  $("#reveal-mood").textContent = mood === "grumpy" ? "It is grumpy after all that arguing." : mood === "smug" ? "It is smug because you accepted the prophecy." : "It is watching you with unearned confidence.";
}

function showScreen(name) {
  if (state.screen === "scan" && name !== "scan") {
    stopCamera();
    if (["detecting", "holding"].includes(game.state)) game.send("CANCEL");
  }
  if (name === "home" && game.state !== "idle") game.reset();
  state.screen = name;
  $$(".screen").forEach(screen => screen.classList.toggle("active", screen.dataset.screen === name));
  $$(".nav-button").forEach(button => button.classList.toggle("active", button.dataset.screen === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function appendFortune(container, fortune, { compact = false } = {}) {
  container.replaceChildren();
  const article = createElement("article", compact ? "fortune-card compact" : "fortune-card");
  const header = createElement("div", "fortune-card-heading");
  header.append(createElement("span", "category-pill", fortune.category));
  if (fortune.mature) header.append(createElement("span", "badge mature-badge", "18+"));
  article.append(header);
  article.append(createElement("p", "fortune-opening", fortune.opening));
  const list = createElement("ul", "finger-lines");
  for (const [finger, line] of Object.entries(fortune.fingerLines ?? {})) {
    const item = document.createElement("li");
    item.append(createElement("span", "finger-name", finger), createElement("span", "finger-text", line));
    list.append(item);
  }
  article.append(list, createElement("p", "fortune-closing", fortune.closing));
  container.append(article);
}

function displayReading(reading) {
  state.current = reading;
  const fortune = reading.fortune;
  $("#mature-badge").hidden = !fortune.mature;
  $("#share-reading").textContent = fortune.mature ? "Make an 18+ share card" : "Make a share card";
  appendFortune($("#fortune-card"), fortune);
  $("#reading-offline-note").hidden = !(state.matureEnabled && !reading.online);
  setOfflineNote(state.matureEnabled && !reading.online);
  showScreen("reveal");
  playTone(520, 0.13);
}

function markMaturePending() {
  state.maturePending = true;
  localStorage.setItem("hand-of-doom-mature-pending", "true");
}

function clearMaturePending() {
  state.maturePending = false;
  localStorage.removeItem("hand-of-doom-mature-pending");
}

function hideMatureContent() {
  if (state.current?.fortune.mature) {
    state.current = null;
    $("#fortune-card").replaceChildren(createElement("p", "safe-message", "After Dark is off. Read an all-ages fortune when you are ready."));
    $("#mature-badge").hidden = true;
  }
  $$("#codex-list .collection-item").filter(item => item.querySelector(".mature-badge")).forEach(item => item.remove());
  if ($("#daily-result .mature-badge")) {
    $("#daily-result").replaceChildren(createElement("p", "safe-message", "After Dark is off. Reveal an all-ages daily omen instead."));
  }
  $("#reading-offline-note").hidden = true;
  $("#daily-offline-note").hidden = true;
  if ($("#share-confirm").open) $("#share-confirm").close();
}

async function syncMatureSetting() {
  if (state.maturePending) {
    const body = state.matureEnabled ? { confirmed: true } : { enabled: false };
    const result = await api("/players/me/mature", { method: "POST", body });
    state.matureConfirmed = result.matureConfirmed;
    state.matureEnabled = result.matureEnabled;
    localStorage.setItem(matureEnabledKey, String(state.matureEnabled));
    clearMaturePending();
    return state.matureEnabled;
  }
  const result = await api("/players/me/settings");
  state.matureConfirmed = result.matureConfirmed;
  if (localStorage.getItem(matureEnabledKey) === "false" && result.matureEnabled) {
    state.matureEnabled = false;
    markMaturePending();
    const disabled = await api("/players/me/mature", { method: "POST", body: { enabled: false } });
    state.matureConfirmed = disabled.matureConfirmed;
    state.matureEnabled = disabled.matureEnabled;
    clearMaturePending();
    hideMatureContent();
    return false;
  }
  if (!state.matureConfirmed || !result.matureEnabled) {
    state.matureEnabled = false;
    localStorage.setItem(matureEnabledKey, "false");
    hideMatureContent();
  } else {
    state.matureEnabled = true;
    localStorage.setItem(matureEnabledKey, "true");
  }
  $("#mature-toggle").checked = state.matureEnabled;
  return state.matureEnabled;
}

async function initialize() {
  $("#consent").hidden = localStorage.getItem(consentKey) === "accepted";
  $("#mature-toggle").checked = state.matureEnabled;
  wakeBackend().catch(() => {});
  try {
    await registerPlayer();
    await syncMatureSetting();
    $("#mature-toggle").checked = state.matureEnabled;
    setOfflineNote(false);
  } catch {
    if (state.matureEnabled) setOfflineNote(true);
  }
}

async function getReading(features) {
  state.lastFeatures = features;
  if (game.state === "idle") game.send("NO_CAMERA");
  else if (game.state === "rated") game.send("REROLL");
  showScreen("reading");
  setStatus("");
  const result = await readWithFallback(async handFeatures => {
    await syncMatureSetting();
    return api("/readings", { method: "POST", body: { features: handFeatures } });
  }, features, state.matureEnabled);
  if (result.showOfflineNote) setOfflineNote(true);
  game.send("READING_COMPLETE");
  displayReading({ ...result.reading, online: result.online });
}

function randomFeatures() {
  const categories = ["wide", "thumb", "fist", "small", "balanced"];
  const category = categories[Math.floor(Math.random() * categories.length)];
  const values = {
    wide: { size: 0.45, spread: 1.3, thumb: 0.4, curled: 0.2 },
    thumb: { size: 0.4, spread: 0.7, thumb: 0.85, curled: 0.3 },
    fist: { size: 0.4, spread: 0.5, thumb: 0.3, curled: 0.85 },
    small: { size: 0.12, spread: 0.5, thumb: 0.4, curled: 0.5 },
    balanced: { size: 0.35, spread: 0.7, thumb: 0.4, curled: 0.4 }
  }[category];
  return { ...values, fingers: { thumb: values.thumb, index: 0.5, middle: 0.5, ring: 0.5, pinky: 0.5 } };
}

async function startScan() {
  if (game.state === "rated") game.send("CONTINUE");
  if (game.state !== "idle") game.reset();
  game.send("START_SCAN");
  showScreen("scan");
  $("#scanner-empty").hidden = false;
  $("#scan-status").textContent = "Starting the camera on this device…";
  $("#countdown").textContent = "3";
  try {
    state.camera = await startCamera($("#camera-video"));
    $("#scanner-empty").hidden = true;
    beginTracking();
  } catch (error) {
    stopCamera();
    game.reset();
    $("#scan-status").textContent = error.message;
    setStatus("Camera unavailable. You can still get a no-camera reading.");
  }
}

function drawLandmarks(landmarks) {
  const canvas = $("#landmark-canvas");
  const video = $("#camera-video");
  const width = video.videoWidth || 640;
  const height = video.videoHeight || 480;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  if (!landmarks) return;
  context.fillStyle = "#ed795b";
  for (const point of landmarks) {
    context.beginPath();
    context.arc(point.x * width, point.y * height, 4, 0, Math.PI * 2);
    context.fill();
  }
}

function beginTracking() {
  let previous = null;
  let stableSince = null;
  let latestFeatures = null;
  let previousRemaining = null;
  const tick = () => {
    if (!state.camera) return;
    try {
      const landmarks = state.camera.detect();
      drawLandmarks(landmarks);
      if (!landmarks) {
        if (game.state === "holding") game.send("HAND_MOVED");
        stableSince = null;
        previous = null;
        latestFeatures = null;
        $("#scan-status").textContent = "Place one open hand in view.";
        $("#countdown").textContent = "3";
        state.animationFrame = requestAnimationFrame(tick);
        return;
      }
      latestFeatures = extractFeatures(landmarks);
      if (movementBetween(previous, landmarks) > HAND_CONFIG.movementLimit) {
        if (game.state === "holding") game.send("HAND_MOVED");
        stableSince = null;
        $("#scan-status").textContent = "Hold still; the countdown has reset.";
      }
      previous = landmarks.map(point => ({ x: point.x, y: point.y }));
      if (stableSince === null) {
        stableSince = performance.now();
        if (game.state === "detecting") game.send("HAND_STABLE");
      }
      const elapsed = performance.now() - stableSince;
      const remaining = Math.max(0, Math.ceil((HAND_CONFIG.holdMs - elapsed) / 1000));
      if (remaining > 0 && remaining !== previousRemaining) playTone(420, 0.045);
      previousRemaining = remaining;
      $("#countdown").textContent = String(remaining);
      $("#scan-status").textContent = remaining ? "Keep your hand steady." : "Reading your palm…";
      if (location.search.includes("debug=1")) {
        $("#debug-overlay").hidden = false;
        $("#debug-overlay").textContent = `category: ${classifyFeatures(latestFeatures)}\n${JSON.stringify(latestFeatures, null, 2)}`;
      }
      if (elapsed >= HAND_CONFIG.holdMs) {
        const features = latestFeatures;
        game.send("HOLD_COMPLETE");
        stopCamera();
        void getReading(features);
        return;
      }
    } catch {
      $("#scan-status").textContent = "Hand tracking stopped. Try the no-camera reading.";
      stopCamera();
      game.reset();
      state.animationFrame = 0;
      return;
    }
    state.animationFrame = requestAnimationFrame(tick);
  };
  state.animationFrame = requestAnimationFrame(tick);
}

function stopCamera() {
  if (state.animationFrame) cancelAnimationFrame(state.animationFrame);
  state.animationFrame = 0;
  if (state.camera) state.camera.stop();
  state.camera = null;
  const context = $("#landmark-canvas").getContext("2d");
  context.clearRect(0, 0, $("#landmark-canvas").width, $("#landmark-canvas").height);
}

async function setMatureEnabled(enabled) {
  state.matureEnabled = enabled;
  localStorage.setItem(matureEnabledKey, String(enabled));
  markMaturePending();
  if (!enabled) {
    $("#mature-confirm").hidden = true;
    hideMatureContent();
  }
  try {
    await syncMatureSetting();
    setOfflineNote(false);
    setStatus(enabled ? "After Dark is on." : "After Dark is off.");
  } catch {
    setOfflineNote(enabled);
    setStatus(enabled ? "After Dark is offline. The all-ages fallback is ready." : "After Dark will stay off in this browser while offline.");
  }
}

function formatFortuneText(fortune) {
  const lines = Object.values(fortune.fingerLines ?? {});
  return [fortune.mature ? "18+" : "", fortune.opening, ...lines, fortune.closing].filter(Boolean).join("\n\n");
}

async function makeShareCard(fortune) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const context = canvas.getContext("2d");
  context.fillStyle = "#f2e7d5";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ed795b";
  context.beginPath();
  context.arc(915, 135, 88, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fffaf0";
  context.font = "700 52px Arial";
  context.textAlign = "center";
  context.fillText("THE HAND OF DOOM", 540, 120);
  if (fortune.mature) {
    context.fillStyle = "#231c18";
    context.fillText("18+", 915, 153);
  }
  context.textAlign = "left";
  context.fillStyle = "#756357";
  context.font = "700 27px Arial";
  context.fillText(fortune.category.toUpperCase(), 110, 245);
  context.fillStyle = "#231c18";
  context.font = "42px Georgia";
  const text = formatFortuneText(fortune);
  const words = text.split(/\s+/);
  let line = "";
  let y = 330;
  for (const word of words) {
    const candidate = `${line}${word} `;
    if (context.measureText(candidate).width > 860 && line) {
      context.fillText(line.trim(), 110, y);
      y += 58;
      line = `${word} `;
    } else line = candidate;
    if (y > 910) break;
  }
  if (line && y <= 950) context.fillText(line.trim(), 110, y);
  context.fillStyle = "#756357";
  context.font = "24px Arial";
  context.fillText("A very confident prediction about ordinary life.", 110, 1000);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Share card could not be created.");
  const file = new File([blob], "hand-of-doom-reading.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) await navigator.share({ files: [file], title: "The Hand of Doom" });
  else {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hand-of-doom-reading.png";
    link.click();
    URL.revokeObjectURL(url);
    if (navigator.share) await navigator.share({ title: "The Hand of Doom", text: formatFortuneText(fortune) });
    else if (navigator.clipboard) await navigator.clipboard.writeText(formatFortuneText(fortune));
    setStatus("Share card downloaded. Its 18+ badge is included when the fortune is mature.");
  }
}

async function rateReading(action) {
  const reading = state.current;
  if (!reading) return;
  if (game.state === "revealed") game.send("RATE");
  if (action === "argue") {
    state.argues += 1;
    setMood(state.argues >= 2 ? "grumpy" : "watchful");
    setStatus("The oracle has added your objection to its imaginary paperwork.");
  } else if (action === "accept") {
    state.accepts += 1;
    setMood("smug");
    setStatus("The oracle is insufferably pleased.");
  }
  if (Number.isSafeInteger(reading.readingId)) {
    api(`/readings/${reading.readingId}/rate`, { method: "POST", body: { action } }).catch(() => {});
  }
  playTone(action === "argue" ? 190 : 660, 0.08);
  if (action === "reroll") {
    game.send("REROLL");
    await getReading(state.lastFeatures ?? randomFeatures());
  }
}

async function loadCodex() {
  $("#codex-list").replaceChildren(createElement("p", "empty-state", "Loading the codex…"));
  try {
    await syncMatureSetting();
    const result = await api("/codex");
    const list = $("#codex-list");
    list.replaceChildren();
    if (!result.fortunes.length) list.append(createElement("p", "empty-state", "No fortunes collected yet. The empty shelf is judging you quietly."));
    for (const fortune of result.fortunes) {
      const item = document.createElement("details");
      item.className = "collection-item";
      const summary = document.createElement("summary");
      summary.append(createElement("span", "category-pill", fortune.category), document.createTextNode(` ${fortune.opening}`));
      if (fortune.mature) summary.append(createElement("span", "badge mature-badge", "18+"));
      item.append(summary);
      const content = document.createElement("div");
      appendFortune(content, fortune, { compact: true });
      item.append(content);
      list.append(item);
    }
  } catch {
    $("#codex-list").replaceChildren(createElement("p", "empty-state", "The codex is offline. Your local fallback stays all-ages."));
  }
}

async function loadProgress() {
  try {
    const data = await api("/players/me/progress");
    $("#progress-summary").textContent = `${data.readings} readings · ${data.collected} collected`;
    const list = $("#achievement-list");
    list.replaceChildren();
    for (const achievement of data.achievements) {
      const item = createElement("article", `achievement ${achievement.earned_at ? "earned" : "locked"}`);
      item.append(createElement("strong", "", achievement.name), createElement("p", "", achievement.description), createElement("span", "achievement-state", achievement.earned_at ? "Earned" : "Not yet"));
      list.append(item);
    }
  } catch {
    $("#progress-summary").textContent = "Progress is unavailable while the oracle is offline.";
  }
}

async function claimDaily() {
  if (!ensureConsent()) return;
  $("#daily-result").replaceChildren(createElement("p", "empty-state", "Consulting the daily omen…"));
  $("#daily-offline-note").hidden = true;
  try {
    await syncMatureSetting();
    const reading = await api("/daily", { method: "POST", body: {} });
    const container = $("#daily-result");
    appendFortune(container, reading.fortune, { compact: true });
    container.append(createElement("p", "streak-note", `${reading.streak}-day streak. The calendar is taking this personally.`));
    setOfflineNote(false);
  } catch {
    const reading = pickFallback(randomFeatures());
    appendFortune($("#daily-result"), reading.fortune, { compact: true });
    if (state.matureEnabled) {
      setOfflineNote(true);
      $("#daily-offline-note").hidden = false;
    }
  }
}

function ensureConsent() {
  if (localStorage.getItem(consentKey) === "accepted") return true;
  $("#consent").hidden = false;
  $("#consent-title").focus();
  setStatus("Please review the camera and data note first.");
  return false;
}

function playTone(frequency, duration) {
  if (!state.sound) return;
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.04, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
    oscillator.onended = () => audio.close();
  } catch {}
}

function connectEvents() {
  $("#accept-consent").addEventListener("click", () => {
    localStorage.setItem(consentKey, "accepted");
    $("#consent").hidden = true;
  });
  $$("button[data-screen]").forEach(button => button.addEventListener("click", () => {
    showScreen(button.dataset.screen);
    if (button.dataset.screen === "codex") void loadCodex();
    if (button.dataset.screen === "achievements") void loadProgress();
  }));
  $("#home-link").addEventListener("click", event => {
    event.preventDefault();
    showScreen("home");
  });
  $("#open-camera").addEventListener("click", () => { if (ensureConsent()) void startScan(); });
  $("#no-camera").addEventListener("click", () => { if (ensureConsent()) void getReading(randomFeatures()); });
  $("#cancel-scan").addEventListener("click", () => showScreen("home"));
  $("#accept-reading").addEventListener("click", () => void rateReading("accept"));
  $("#argue-reading").addEventListener("click", () => void rateReading("argue"));
  $("#reroll-reading").addEventListener("click", () => void rateReading("reroll"));
  $("#claim-daily").addEventListener("click", () => void claimDaily());
  $("#sound-toggle").addEventListener("click", event => {
    state.sound = !state.sound;
    event.currentTarget.setAttribute("aria-pressed", String(state.sound));
    event.currentTarget.textContent = state.sound ? "Sound on" : "Sound off";
  });
  $("#mature-toggle").addEventListener("change", event => {
    if (event.currentTarget.checked) {
      event.currentTarget.checked = false;
      $("#mature-confirm").hidden = false;
    } else void setMatureEnabled(false);
  });
  $("#confirm-mature").addEventListener("click", async () => {
    $("#mature-confirm").hidden = true;
    $("#mature-toggle").checked = true;
    await setMatureEnabled(true);
  });
  $("#cancel-mature").addEventListener("click", () => {
    $("#mature-confirm").hidden = true;
    $("#mature-toggle").checked = state.matureEnabled;
  });
  $("#share-reading").addEventListener("click", async () => {
    if (!state.current) return;
    if (state.current.fortune.mature) {
      $("#share-confirm").showModal();
      return;
    }
    try { await makeShareCard(state.current.fortune); } catch { setStatus("The share card was not shared."); }
  });
  $("#confirm-share").addEventListener("click", async () => {
    $("#share-confirm").close();
    if (!state.current?.fortune.mature || !state.matureEnabled) return;
    try { await makeShareCard(state.current.fortune); } catch { setStatus("The share card was not shared."); }
  });
  $("#cancel-share").addEventListener("click", () => $("#share-confirm").close());
  $("#delete-data").addEventListener("click", async () => {
    if (!window.confirm("Delete this player's readings, ratings, achievements, daily history, feedback, and mature confirmation?")) return;
    try {
      await api("/players/me", { method: "DELETE" });
      localStorage.removeItem(consentKey);
      localStorage.removeItem(matureEnabledKey);
      localStorage.removeItem("hand-of-doom-mature-pending");
      localStorage.removeItem("hand-of-doom-player-id");
      location.reload();
    } catch {
      setStatus("The server could not be reached. Your stored data was not deleted yet.");
    }
  });
}

connectEvents();
setMood(state.mood);
initialize();
