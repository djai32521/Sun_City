/* solve.js — 되는 집을 찾아보는 계산. 귀띔과 AI 의뢰 검사, 그리고 배포 전 검사에 쓴다 */
import { World, why, held, tall, turns } from "./grid.js";
export const rng = (s) => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
export const gap = (w, job, c) => { const st = job.stones[c.s]; const q = w.look(st, c.l, c.h); if (c.want === 1) return Math.max(0, 6 - q.n); if (c.want === 0) return Math.max(0, q.n - 3); return Math.max(0, 6 - (q.col[{ green: 2, red: 4, blue: 1 }[c.want]] || 0)); };
/* 색을 맞추는 의뢰는 한 장만 지나도 조금 나아진 것으로 친다(찾기 전용) */
const near = (w, job, c) => { const m = { green: 2, red: 4, blue: 1 }[c.want]; if (!m) return 0; const q = w.look(job.stones[c.s], c.l, c.h); let half = 0, full = 0; for (const k in q.col) if (+k !== 7 && +k & m) (+k === m ? (full += q.col[k]) : (half += q.col[k])); return -Math.min(2.5, half * 0.42) * (full < 6 ? 1 : 0); };
export const ok = (w, job) => job.conds.every((c) => gap(w, job, c) === 0);
const count = (tray) => ({ ...tray });
export function put(w, k, x, y, z, r) { return w.add({ k, x, y, z, r, mine: 1 }); }
/** 놓을 자리 하나를 고르게 뽑는다 */
export function spot(w, job, k, R, tries = 80) { const a = job.area, lo = job.low ?? 0; for (let i = 0; i < tries; i++) { const x = a[0] + ((R() * a[2]) | 0), z = a[1] + ((R() * a[3]) | 0), y = lo + ((R() * (job.top - lo)) | 0), r = (R() * turns(k)) | 0; if (!why(w, job, k, x, y, z, r)) return { k, x, y, z, r }; } return null; }
/** 가진 블록을 몽땅 아무 데나. any = 놓는 도중 한 번이라도 맞았는가 */
export function scatter(w, job, R) { const bag = Object.entries(job.tray).flatMap(([k, n]) => Array(n).fill(k)), put_ = []; let any = false; for (let i = bag.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } for (const k of bag) { const s = spot(w, job, k, R); if (!s) continue; put_.push(w.add({ ...s, mine: 1 })); any ||= ok(w, job); } const end = ok(w, job); for (const it of put_) w.del(it); return { any, end }; }
/** 무작위로 고쳐 가며 되는 집 찾기. w는 원래대로 돌려놓는다 */
export function find(w, job, R, steps = 4000, also = () => 0) {
  let mine = [], left = count(job.tray); const cost = () => job.conds.reduce((a, c) => a + gap(w, job, c) + near(w, job, c), 0) + also() * 9; let e = cost(), best = null;
  const drop = (it) => { w.del(it); mine.splice(mine.indexOf(it), 1); left[it.k]++; }, add = (s) => { const it = w.add({ ...s, mine: 1 }); mine.push(it); left[s.k]--; return it; };
  for (let n = 0; n < steps; n++) { if (e <= 0 && ok(w, job) && !also()) { best = mine.map(({ k, x, y, z, r }) => ({ k, x, y, z, r })); break; } const T = 0.9 * (1 - (n % 1000) / 1000) + 0.05, u = R(); let undo = null; const ks = Object.keys(left).filter((k) => left[k] > 0);
    if (u < 0.5 && ks.length) { const s = spot(w, job, ks[(R() * ks.length) | 0], R, 12); if (!s) continue; const it = add(s); undo = () => drop(it); }
    else if (mine.length) { const it = mine[(R() * mine.length) | 0]; drop(it); if (mine.some((m) => !held(w, m.k, m.x, m.y, m.z, m.r))) { add(it); continue; } let nw = null; if (u < 0.85) { const s = spot(w, job, it.k, R, 12); if (s) nw = add(s); } undo = () => { if (nw) drop(nw); add(it); }; } else continue;
    const f = cost(); if (f <= e || R() < Math.exp((e - f) / (T * 2.5))) e = f; else undo(); }
  for (const it of [...mine]) w.del(it); return best; }
/** 없어도 되는 블록을 빼서 단출하게 */
export function trim(w, job, list, also = () => 0) { let cur = list.map((s) => w.add({ ...s, mine: 1 })); for (let go = true; go; ) { go = false; for (const it of [...cur].sort((a, b) => b.y - a.y)) { w.del(it); const rest = cur.filter((q) => q !== it); if (ok(w, job) && !also() && rest.every((m) => held(w, m.k, m.x, m.y, m.z, m.r))) { cur = rest; go = true; } else w.add(it); } } const o = cur.map(({ k, x, y, z, r }) => ({ k, x, y, z, r })); for (const it of cur) w.del(it); return o; }
