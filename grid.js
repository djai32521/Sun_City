/* grid.js — 블록 격자와 빛 판정. 화면(three.js)과 무관하게, 돌에서 해 쪽으로 광선을 쏘아 무엇에 막히는지 센다 */
import { dir } from "./sun.js";
const F = 0.06, A = 0.45, B = 0.55; // 창틀 두께, 창이 놓이는 자리(칸 한가운데)
const swap = (b) => [b[2], b[1], b[0], b[5], b[4], b[3]], lay = (b) => [b[0], b[2] + 0.45, b[1], b[3], b[5] + 0.45, b[4]], face = (r) => (b) => (r === 2 ? lay(b) : r & 1 ? swap(b) : b);
const FRAME = [[0, 0, A, F, 1, B], [1 - F, 0, A, 1, 1, B], [F, 0, A, 1 - F, F, B], [F, 1 - F, A, 1 - F, 1, B]], PANE = [F, F, 0.485, 1 - F, 1 - F, 0.515];
/** 색유리는 빨강·초록·파랑 가운데 하나를 막는다. 겹치면 막는 것이 더해진다: 하늘 + 노랑 = 초록 */
export const TINT = { cy: 0b011, ye: 0b110, pk: 0b101 }, PIECES = ["wall", "win", "eave", "post", "cy", "ye", "pk", "shut"];
/** 창과 색유리는 남북·동서로 세우거나 눕혀서(2) 지붕에 끼운다 */
export const turns = (k) => (k === "shut" ? 4 : k === "win" || TINT[k] ? 3 : 1), flat = (k, r) => k === "eave" || (r === 2 && k !== "shut"), tall = (k) => (k === "post" ? 2 : 1);
/** 덧창: 0·1은 해가 길어지는 반년(동지→하지)에 열리고, 2·3은 짧아지는 반년(하지→동지)에 열린다 */
export const open = (r, lam) => (((lam % 360) + 360) % 360 >= 90 && ((lam % 360) + 360) % 360 < 270 ? r >= 2 : r < 2);
export function boxes(k, r = 0, lam = 0) { if (k === "wall") return [[0, 0, 0, 1, 1, 1]]; if (k === "eave") return [[0, 0.8, 0, 1, 1, 1]]; if (k === "post") return [[0.15, 0, 0.15, 0.85, 2, 0.85]]; if (k === "trunk") return [[0.38, 0, 0.38, 0.62, 1, 0.62]]; if (k === "crown") return [[0.04, 0, 0.04, 0.96, 0.9, 0.96]]; const f = k === "shut" && !open(r, lam) ? [...FRAME, PANE] : FRAME; return f.map(face(k === "shut" ? r & 1 : r)); }
export const pane = (r) => face(r)(PANE);
const key = (x, y, z) => (x + 64) * 65536 + (z + 64) * 256 + y + 16;
export class World {
  constructor(lat, terr = {}) { this.lat = lat; this.terr = new Map(Object.entries(terr)); this.m = new Map(); this.top = 1; }
  floor(x, z) { return this.terr.get(x + "," + z) ?? 0; }
  at(x, y, z) { return this.m.get(key(x, y, z)); }
  add(it) { for (let i = 0; i < tall(it.k); i++) this.m.set(key(it.x, it.y + i, it.z), it); this.top = Math.max(this.top, it.y + tall(it.k)); return it; }
  del(it) { for (let i = 0; i < tall(it.k); i++) this.m.delete(key(it.x, it.y + i, it.z)); }
  items() { return [...new Set(this.m.values())]; }
  /** p에서 d 쪽으로. 막히면 {hit, t}, 하늘까지 가면 {mask: 통과한 색} */
  ray(p, d, lam) {
    if (d[1] <= 0) return { hit: "night", t: 0 }; let c = p.map(Math.floor), mask = 7; const s = d.map(Math.sign), inv = d.map((v) => 1 / v), dt = inv.map(Math.abs), tm = p.map((v, i) => (d[i] ? ((s[i] > 0 ? c[i] + 1 : c[i]) - v) * inv[i] : Infinity)); let t = 0;
    for (let n = 0; n < 400 && c[1] < this.top; n++) {
      if (c[1] < this.floor(c[0], c[2])) return { hit: "ground", t }; const it = this.at(c[0], c[1], c[2]);
      if (it) { const o = [it.x, it.y, it.z]; for (const b of boxes(it.k, it.r, lam)) { const h = slab(p, inv, o, b); if (h >= 0) return { hit: it, t: h }; } if (TINT[it.k] && slab(p, inv, o, pane(it.r)) >= 0) { mask &= TINT[it.k]; } }
      const i = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : tm[1] < tm[2] ? 1 : 2; t = tm[i]; c[i] += s[i]; tm[i] += dt[i];
    } return { mask, t }; }
  /** 돌 하나를 아홉 점에서 본다. n = 빛이 닿은 점, col = 그 점들의 색, by = 막은 것 */
  look(st, lam, hour) { const d = dir(this.lat, lam, hour), o = { n: 0, col: {}, by: [], d, hits: [] }; for (const p of spots(st)) { const r = facing(st, d) ? this.ray(p, d, lam) : { hit: "back", t: 0 }; if (r.hit) o.by.push(r.hit); else { o.n++; o.col[r.mask] = (o.col[r.mask] || 0) + 1; } o.hits.push(r); } return o; }
  /** 약속 하나가 지켜지는가. want: 1 볕(아홉 점 가운데 여섯 이상), 0 그늘(셋 이하), 그 밖은 색 */
  keeps(c, st) { const q = this.look(st, c.l, c.h); return c.want === 1 ? q.n >= 6 : c.want === 0 ? q.n <= 3 : (q.col[COL[c.want]] || 0) >= 6; }
}
export const COL = { green: 0b010, red: 0b100, blue: 0b001 };
const facing = (st, d) => (st.f === "n" ? d[2] < 0 : st.f === "s" ? d[2] > 0 : st.f === "e" ? d[0] > 0 : st.f === "w" ? d[0] < 0 : 1);
/** 돌의 아홉 점. f가 없으면 바닥 돌, n·s·e·w는 그쪽을 보는 벽 돌(칸은 벽 앞의 빈칸) */
export function spots(st) { const o = [], E = 0.002; for (const a of [0.2, 0.5, 0.8]) for (const b of [0.2, 0.5, 0.8]) o.push(st.f === "s" ? [st.x + a, st.y + b, st.z + E] : st.f === "n" ? [st.x + a, st.y + b, st.z + 1 - E] : st.f === "e" ? [st.x + E, st.y + b, st.z + a] : st.f === "w" ? [st.x + 1 - E, st.y + b, st.z + a] : [st.x + a, st.y + E, st.z + b]); return o; }
/** 광선과 상자. 안 만나면 -1 */
function slab(p, inv, o, b) { let a = 0, z = 1e9; for (let i = 0; i < 3; i++) { let t1 = (o[i] + b[i] - p[i]) * inv[i], t2 = (o[i] + b[i + 3] - p[i]) * inv[i]; if (Number.isNaN(t1) || Number.isNaN(t2)) { if (p[i] < o[i] + b[i] || p[i] > o[i] + b[i + 3]) return -1; continue; } if (t1 > t2) [t1, t2] = [t2, t1]; a = Math.max(a, t1); z = Math.min(z, t2); if (a >= z) return -1; } return a; }
const SIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** 받칠 것이 있는가. 처마와 눕힌 창만은 옆의 벽·창·기둥에 매달 수 있다 */
export function held(w, k, x, y, z, r = 0) { if (y <= w.floor(x, z)) return true; if (w.at(x, y - 1, z)) return true; return flat(k, r) && SIDE.some(([a, b]) => { const n = w.at(x + a, y, z + b); return (n && !flat(n.k, n.r)) || w.floor(x + a, z + b) > y; }); }
/** 놓을 수 있으면 "", 아니면 까닭 */
export function why(w, job, k, x, y, z, r = 0) { const a = job.area; if (x < a[0] || x >= a[0] + a[2] || z < a[1] || z >= a[1] + a[3]) return "out"; if (y + tall(k) > job.top) return "high"; for (let i = 0; i < tall(k); i++) { if (w.at(x, y + i, z)) return "full"; if (job.stones.some((s) => s.x === x && s.y === y + i && s.z === z)) return "stone"; } if (y < w.floor(x, z)) return "full"; return held(w, k, x, y, z, r) ? "" : "air"; }
