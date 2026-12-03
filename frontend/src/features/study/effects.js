// Feedback effects: toasts, floating XP, confetti, sounds, haptics.
// All of them are optional polish and are skipped for users who prefer reduced motion.

const reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// ---------- toasts ----------
export function toast(message, { icon = "✨", tone = "info", ms = 3400 } = {}) {
  let host = document.querySelector(".toast-host");
  if (!host) {
    host = document.createElement("div");
    host.className = "toast-host";
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    document.body.append(host);
  }
  const el = document.createElement("div");
  el.className = `toast toast--${tone}`;
  const iconEl = document.createElement("span"), textEl = document.createElement("span");
  iconEl.className = "toast-icon"; iconEl.textContent = icon; textEl.textContent = message;
  el.append(iconEl, textEl);
  host.append(el);
  setTimeout(() => { el.classList.add("toast--out"); setTimeout(() => el.remove(), 300); }, ms);
}

// ---------- floating "+10 XP" ----------
export function floatText(anchor, text, tone = "xp") {
  if (reducedMotion() || !anchor?.isConnected) return;
  const el = document.createElement("span");
  el.className = `float-text float-text--${tone}`;
  el.textContent = text;
  anchor.append(el);
  el.addEventListener("animationend", () => el.remove(), { once: true });
  setTimeout(() => el.remove(), 1500);
}

// ---------- confetti ----------
export function confetti({ count = 140, ms = 2200 } = {}) {
  if (reducedMotion()) return;
  const canvas = document.createElement("canvas");
  canvas.className = "confetti";
  canvas.width = innerWidth; canvas.height = innerHeight;
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const colors = ["#632b6b", "#b01c3f", "#f5a800", "#1db954", "#3b7de0", "#ff5722"];
  const bits = Array.from({ length: count }, () => ({
    x: canvas.width / 2 + (Math.random() - 0.5) * 200, y: canvas.height * 0.55,
    vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 5,
    size: 6 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  (function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const b of bits) {
      b.vy += 0.35; b.x += b.vx; b.y += b.vy; b.rot += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      ctx.globalAlpha = Math.max(0, 1 - t / ms);
      ctx.fillStyle = b.color; ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      ctx.restore();
    }
    if (t < ms) requestAnimationFrame(frame); else canvas.remove();
  })(start);
}

// ---------- sounds (tiny WebAudio synth, no audio files needed) ----------
let audio = null;
const NOTES = {
  again: [[196, 0.12]],
  hard: [[330, 0.12]],
  easy: [[523, 0.09], [784, 0.14]],
  combo: [[659, 0.08], [880, 0.08], [1175, 0.16]],
  level: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]],
  achievement: [[784, 0.1], [988, 0.1], [1319, 0.25]],
  complete: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.12], [784, 0.12], [1047, 0.35]],
};
export function playSound(name, enabled = true) {
  if (!enabled || reducedMotion()) return;
  try {
    audio ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    let at = audio.currentTime;
    for (const [freq, length] of NOTES[name] ?? []) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = name === "again" || name === "hard" ? "triangle" : "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(at); osc.stop(at + length + 0.02);
      at += length * 0.9;
    }
  } catch { /* audio is a nice-to-have */ }
}

export const haptic = (pattern = 12) => { try { navigator.vibrate?.(pattern); } catch { /* unsupported */ } };