/* sound.js — 돌, 바람, 시각에 따라 달라지는 가락. 모두 WebAudio 합성 */
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24];
export function build(ctx, out) { const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0); let s = 7, y = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; y = y * 0.86 + (s / 1073741823 - 1) * 0.14; d[i] = y * 2.2; } return { ctx, out, n }; }
const env = (S, t, a, dur, atk = 0.005) => { const g = S.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(S.out); return g; };
const osc = (S, t, f, a, dur, type = "sine", f2 = f, atk) => { const o = S.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.connect(env(S, t, a, dur, atk)); o.start(t); o.stop(t + dur + 0.05); };
const air = (S, t, a, dur, f, q = 1, atk = 0.004, f2 = f) => { const b = S.ctx.createBufferSource(), l = S.ctx.createBiquadFilter(); b.buffer = S.n; b.loop = true; l.type = "bandpass"; l.frequency.setValueAtTime(f, t); l.frequency.linearRampToValueAtTime(f2, t + dur); l.Q.value = q; b.connect(l); l.connect(env(S, t, a, dur, atk)); b.start(t, (t * 0.37) % 1.5); b.stop(t + dur + 0.05); };
/** 나무 울림판을 두드린 듯한 음. 해가 높을수록 밝다 */
const bar = (S, t, step, a = 0.16, len = 1.5) => { const f = 196 * 2 ** (SCALE[Math.max(0, Math.min(10, step))] / 12); osc(S, t, f, a, len, "sine"); osc(S, t, f * 3.93, a * 0.22, len * 0.28, "sine"); osc(S, t, f * 2, a * 0.12, len * 0.6, "triangle"); };
export const FX = {
  put: (S, t, k = 0) => { osc(S, t, 150 - k * 8, 0.42, 0.16, "sine", 62); air(S, t, 0.5, 0.09, 900, 0.8); air(S, t + 0.03, 0.16, 0.16, 2600, 0.6); },
  off: (S, t) => { air(S, t, 0.34, 0.2, 700, 0.8, 0.03, 1700); osc(S, t + 0.05, 105, 0.2, 0.12, "sine", 170); },
  no: (S, t) => { osc(S, t, 130, 0.24, 0.14, "triangle", 100); osc(S, t + 0.11, 110, 0.2, 0.16, "triangle", 86); },
  hour: (S, t, a = 5) => bar(S, t, a, 0.15, 1.1), keep: (S, t, a = 4) => { bar(S, t, a, 0.2); bar(S, t + 0.12, a + 2, 0.2); },
  done: (S, t) => [0, 2, 4, 5, 7, 10].forEach((n, i) => bar(S, t + i * 0.16, n, 0.24, 2.2)), wind: (S, t, a = 0.09) => air(S, t, a, 3.6, 340, 0.7, 1.4, 620),
  tune: (S, t, i = 0) => { const P = [[2, 4, 5, -1, 4, 2], [1, 3, 5, -1, 7, 5], [2, 5, 7, -1, 8, 7], [5, 4, 2, -1, 1, 0]][i % 4]; P.forEach((n, k) => n >= 0 && bar(S, t + k * 0.39, n + (i % 8 > 3 ? 1 : 0), 0.12, 1.5)); bar(S, t, 0, 0.1, 2.4); },
};
let S = null, on = true, ctx = null, master;
export const mute = (v) => { on = !v; if (master) master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.03); };
export function wake() { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); master = ctx.createGain(); master.gain.value = on ? 0.7 : 0; const c = ctx.createDynamicsCompressor(); master.connect(c); c.connect(ctx.destination); S = build(ctx, master); } if (ctx.state === "suspended") ctx.resume().catch(() => 0); }
export function play(fx, a) { window.__alog?.push({ t: performance.now() / 1000, fx, a }); if (S && on && ctx.state === "running") FX[fx](S, ctx.currentTime + 0.01, a); }
