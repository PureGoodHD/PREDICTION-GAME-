let context = null;
let master = null;
let enabled = false;
let ambient = null;

function ensureContext() {
  if (context) return context;
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContextClass) return null;
  context = new AudioContextClass();
  master = context.createGain();
  master.gain.value = 0.6;
  master.connect(context.destination);
  return context;
}

function resumeContext() {
  if (context?.state === "suspended") context.resume().catch(() => {});
}

function tone(frequency, { duration = 0.08, type = "sine", volume = 0.035, when = 0, slideTo = null, attack = 0.006 } = {}) {
  if (!enabled || !ensureContext()) return;
  resumeContext();
  const start = context.currentTime + when;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(Math.max(20, frequency), start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function noise({ duration = 0.18, volume = 0.025, from = 400, to = 2200, when = 0 } = {}) {
  if (!enabled || !ensureContext()) return;
  resumeContext();
  const start = context.currentTime + when;
  const frameCount = Math.max(1, Math.ceil(context.sampleRate * duration));
  const buffer = context.createBuffer(1, frameCount, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < frameCount; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / frameCount);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + duration);
  const gain = context.createGain();
  gain.gain.setValueAtTime(Math.max(0.0002, volume), start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(gain).connect(master);
  source.start(start);
}

function arpeggio(frequencies, { step = 0.075, duration = 0.14, volume = 0.03, type = "triangle" } = {}) {
  frequencies.forEach((frequency, index) => {
    tone(frequency, { duration, volume, type, when: index * step });
  });
}

function startAmbient() {
  if (!enabled || ambient || !ensureContext()) return;
  resumeContext();
  const gain = context.createGain();
  gain.gain.value = 0.0001;
  gain.gain.exponentialRampToValueAtTime(0.012, context.currentTime + 1.5);
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 260;
  const low = context.createOscillator();
  low.type = "sine";
  low.frequency.value = 55;
  const fifth = context.createOscillator();
  fifth.type = "triangle";
  fifth.frequency.value = 82.5;
  const lfo = context.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = context.createGain();
  lfoGain.gain.value = 0.004;
  lfo.connect(lfoGain).connect(gain.gain);
  low.connect(filter);
  fifth.connect(filter);
  filter.connect(gain).connect(master);
  low.start();
  fifth.start();
  lfo.start();
  ambient = { nodes: [low, fifth, lfo], gain };
}

function stopAmbient() {
  if (!ambient) return;
  const { nodes, gain } = ambient;
  ambient = null;
  try {
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.3);
    for (const node of nodes) node.stop(context.currentTime + 0.35);
  } catch {}
}

const sounds = {
  click: () => tone(520, { duration: 0.045, type: "triangle", volume: 0.016 }),
  tick: () => tone(760, { duration: 0.035, type: "square", volume: 0.014 }),
  lock: () => {
    tone(620, { duration: 0.09, type: "triangle", volume: 0.03 });
    tone(930, { duration: 0.16, type: "sine", volume: 0.03, when: 0.09 });
  },
  flip: () => {
    noise({ duration: 0.16, volume: 0.02, from: 600, to: 2600 });
    tone(420, { duration: 0.08, type: "triangle", volume: 0.018, when: 0.03 });
  },
  whoosh: () => noise({ duration: 0.26, volume: 0.028, from: 280, to: 3000 }),
  reveal: ({ stars = 1 } = {}) => {
    const scale = [392, 494, 587, 740, 880, 1175];
    const count = Math.max(3, Math.min(scale.length, Number(stars) + 2));
    arpeggio(scale.slice(0, count), { step: 0.065, volume: 0.026 });
  },
  accept: () => arpeggio([523, 659, 784], { step: 0.07, volume: 0.026 }),
  argue: () => {
    tone(190, { duration: 0.16, type: "sawtooth", volume: 0.022, slideTo: 95 });
    tone(150, { duration: 0.12, type: "square", volume: 0.012, when: 0.06 });
  },
  reroll: () => {
    noise({ duration: 0.2, volume: 0.02, from: 1800, to: 400 });
    tone(560, { duration: 0.12, type: "triangle", volume: 0.02, slideTo: 320 });
  },
  golden: () => arpeggio([784, 988, 1175, 1568, 1976], { step: 0.055, volume: 0.024, type: "sine" }),
  levelUp: () => arpeggio([523, 659, 784, 1046, 1318], { step: 0.09, duration: 0.2, volume: 0.032 }),
  achievement: () => arpeggio([880, 1175, 1568], { step: 0.08, duration: 0.22, volume: 0.028 }),
  daily: () => arpeggio([440, 554, 659, 880], { step: 0.08, duration: 0.2, volume: 0.03 }),
  coin: () => {
    tone(1180, { duration: 0.06, type: "square", volume: 0.018 });
    tone(1560, { duration: 0.09, type: "square", volume: 0.014, when: 0.05 });
  },
  error: () => tone(130, { duration: 0.2, type: "sawtooth", volume: 0.02, slideTo: 90 }),
  quest: () => arpeggio([659, 880, 1046], { step: 0.06, volume: 0.025 })
};

export function setSoundEnabled(value) {
  enabled = Boolean(value);
  if (enabled) {
    ensureContext();
    resumeContext();
    startAmbient();
  } else {
    stopAmbient();
  }
}

export function isSoundEnabled() {
  return enabled;
}

export function unlockAudio() {
  if (!enabled) return;
  ensureContext();
  resumeContext();
  startAmbient();
}

export function play(name, options = {}) {
  if (!enabled) return;
  try {
    sounds[name]?.(options);
  } catch {}
}
