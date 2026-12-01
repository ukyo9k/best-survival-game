// Emberfall Vale — sound effects, synthesized live with WebAudio.
// One clear job: tiny bleeps and thuds for chops, pickups, crafts,
// bites and wolf growls. No audio files, nothing fetched, mute with M.

let ctx = null;
let muted = false;

function audio() {
  if (ctx) return ctx;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  return ctx;
}

export function unlockAudio() {
  const a = audio();
  if (a && a.state === 'suspended') a.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, duration, type, volume, slideTo) {
  if (muted) return;
  const a = audio();
  if (!a) return;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, a.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, a.currentTime + duration);
  gain.gain.setValueAtTime(volume, a.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + duration);
  osc.connect(gain);
  gain.connect(a.destination);
  osc.start();
  osc.stop(a.currentTime + duration);
}

function noise(duration, volume, lowpass) {
  if (muted) return;
  const a = audio();
  if (!a) return;
  const length = Math.floor(a.sampleRate * duration);
  const buffer = a.createBuffer(1, length, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = a.createBufferSource();
  source.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = a.createGain();
  gain.gain.setValueAtTime(volume, a.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(a.destination);
  source.start();
}

export const sfx = {
  chop() { noise(0.08, 0.25, 900); tone(180, 0.07, 'triangle', 0.12, 90); },
  pickup() { tone(660, 0.09, 'sine', 0.14, 990); },
  craft() { tone(392, 0.1, 'square', 0.07); setTimeout(() => tone(523, 0.12, 'square', 0.07), 90); },
  eat() { tone(300, 0.08, 'sine', 0.14, 420); setTimeout(() => tone(340, 0.08, 'sine', 0.12, 460), 110); },
  bite() { noise(0.18, 0.3, 500); tone(110, 0.2, 'sawtooth', 0.14, 60); },
  swing() { noise(0.12, 0.14, 2400); },
  hit() { tone(220, 0.1, 'square', 0.14, 140); },
  growl() { tone(70, 0.7, 'sawtooth', 0.1, 48); },
  dawn() { tone(523, 0.25, 'sine', 0.1); setTimeout(() => tone(659, 0.3, 'sine', 0.1), 200); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.12), i * 160)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.11), i * 190)); },
};
