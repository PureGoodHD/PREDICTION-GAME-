const DEFAULT_COLORS = ["#ffd166", "#ff7a59", "#b48cff", "#5ce1e6", "#f4e7d3"];

let canvas = null;
let context = null;
let particles = [];
let frame = 0;
let reducedMotion = false;
let lastFrameTime = 0;
let motionQuery = null;
let listenersBound = false;
const activeElements = new Set();

function resize() {
  if (!canvas || !context) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function drawParticle(particle) {
  const life = particle.life / particle.maxLife;
  context.save();
  context.globalAlpha = Math.max(0, life);
  context.translate(particle.x, particle.y);
  context.rotate(particle.rotation);
  context.fillStyle = particle.color;
  if (particle.shape === "star") {
    context.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const radius = point % 2 === 0 ? particle.size : particle.size * 0.42;
      const angle = (point / 8) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
  } else if (particle.shape === "square") {
    context.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
  } else {
    context.beginPath();
    context.arc(0, 0, particle.size, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function tick(timestamp) {
  frame = 0;
  if (!context) return;
  const elapsed = lastFrameTime ? Math.min(50, timestamp - lastFrameTime) : 1000 / 60;
  const frameScale = elapsed / (1000 / 60);
  lastFrameTime = timestamp;
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  const remaining = [];
  for (const particle of particles) {
    particle.life -= elapsed;
    if (particle.life <= 0) continue;
    particle.vy += particle.gravity * frameScale;
    particle.vx *= particle.drag ** frameScale;
    particle.vy *= particle.drag ** frameScale;
    particle.x += particle.vx * frameScale;
    particle.y += particle.vy * frameScale;
    particle.rotation += particle.spin * frameScale;
    if (particle.y < window.innerHeight + 40 && particle.x > -80 && particle.x < window.innerWidth + 80) {
      remaining.push(particle);
      drawParticle(particle);
    }
  }
  particles = remaining;
  if (particles.length) frame = requestAnimationFrame(tick);
  else lastFrameTime = 0;
}

function startLoop() {
  if (!frame && context && !reducedMotion && !document.hidden) frame = requestAnimationFrame(tick);
}

function syncMotionPreference(event) {
  reducedMotion = event.matches;
  if (reducedMotion) clearFx();
}

function syncVisibility() {
  if (document.hidden) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastFrameTime = 0;
    return;
  }
  startLoop();
}

export function initFx(element) {
  canvas = element;
  context = canvas?.getContext("2d") ?? null;
  motionQuery?.removeEventListener?.("change", syncMotionPreference);
  motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
  reducedMotion = motionQuery?.matches ?? false;
  if (!canvas || !context) return;
  resize();
  motionQuery?.addEventListener?.("change", syncMotionPreference);
  if (!listenersBound) {
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", syncVisibility);
    listenersBound = true;
  }
}

export function clearFx() {
  particles = [];
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  lastFrameTime = 0;
  if (context) context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (const element of activeElements) element.remove();
  activeElements.clear();
}

export function burst({
  x = window.innerWidth / 2,
  y = window.innerHeight / 2,
  count = 30,
  colors = DEFAULT_COLORS,
  spread = 7,
  gravity = 0.07
} = {}) {
  if (!context || reducedMotion) return;
  const safeCount = Math.max(0, Math.min(140, count, 320 - particles.length));
  for (let index = 0; index < safeCount; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * spread;
    const maxLife = 650 + Math.random() * 700;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - Math.random() * 1.8,
      gravity,
      drag: 0.975,
      size: 2 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: Math.random() < 0.3 ? "star" : Math.random() < 0.55 ? "circle" : "square",
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.24,
      life: maxLife,
      maxLife
    });
  }
  startLoop();
}

export function confetti({ count = 90 } = {}) {
  if (!context || reducedMotion) return;
  const safeCount = Math.max(0, Math.min(220, count, 320 - particles.length));
  for (let index = 0; index < safeCount; index += 1) {
    const maxLife = 1600 + Math.random() * 1100;
    particles.push({
      x: Math.random() * window.innerWidth,
      y: -20 - Math.random() * 80,
      vx: (Math.random() - 0.5) * 2.6,
      vy: 1.8 + Math.random() * 3.4,
      gravity: 0.045,
      drag: 0.995,
      size: 3 + Math.random() * 5,
      color: DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)],
      shape: Math.random() < 0.4 ? "square" : "star",
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.2,
      life: maxLife,
      maxLife
    });
  }
  startLoop();
}

export function floatText(text, { x = window.innerWidth / 2, y = window.innerHeight / 2, color = "#ffd166" } = {}) {
  if (reducedMotion) return;
  const element = document.createElement("span");
  element.className = "fx-float";
  element.textContent = text;
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  element.style.color = color;
  document.body.append(element);
  activeElements.add(element);
  setTimeout(() => {
    element.remove();
    activeElements.delete(element);
  }, 1200);
}

export function screenFlash(color = "rgba(255, 209, 102, 0.22)") {
  if (reducedMotion) return;
  const element = document.createElement("div");
  element.className = "fx-flash";
  element.style.background = color;
  document.body.append(element);
  activeElements.add(element);
  setTimeout(() => {
    element.remove();
    activeElements.delete(element);
  }, 460);
}
