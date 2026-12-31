/* sun.js — 해의 자리. 위도, 날짜(해의 황경), 진태양시만으로 구한다. 대기 굴절은 무시하고 해는 점으로 본다 */
export const RAD = Math.PI / 180, TILT = 23.44; // 지구 자전축 기울기(도)
const ECC = 0.0167, PERI = 283.3, YEAR = 365.2422, EQX = 78.615; // 이심률, 근일점의 황경, 1월 1일 0시부터 춘분(3월 20일 14시 46분 UT, 2026년)까지 날수
const mod = (a, n) => ((a % n) + n) % n;
/** 황경(도) → 적위(도) */
export const decl = (lam) => Math.asin(Math.sin(TILT * RAD) * Math.sin(lam * RAD)) / RAD;
/** 해를 향하는 단위 벡터. x 동쪽, y 위, z 남쪽 */
export function dir(lat, lam, hour) { const p = lat * RAD, d = decl(lam) * RAD, H = (hour - 12) * 15 * RAD; return [-Math.cos(d) * Math.sin(H), Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H), -(Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(H))]; }
/** 고도와 방위각(북 0, 동 90) */
export function altaz(lat, lam, hour) { const [x, y, z] = dir(lat, lam, hour); return { alt: Math.asin(Math.max(-1, Math.min(1, y))) / RAD, az: mod(Math.atan2(x, -z) / RAD, 360) }; }
/** 해 뜨는 시각과 지는 시각. 종일 떠 있으면 up:1, 종일 안 뜨면 up:-1 */
export function rise(lat, lam) { const c = -Math.tan(lat * RAD) * Math.tan(decl(lam) * RAD); if (c <= -1) return { up: 1, a: 0, z: 24 }; if (c >= 1) return { up: -1, a: 12, z: 12 }; const h = Math.acos(c) / RAD / 15; return { up: 0, a: 12 - h, z: 12 + h }; }
/** 황경 → 1월 1일부터의 날수(케플러 방정식). 지구가 겨울에 조금 빨리 돌기 때문에 황경 1도가 딱 하루는 아니다 */
const mean = (lam) => { const v = (lam - PERI) * RAD, E = 2 * Math.atan2(Math.sqrt(1 - ECC) * Math.sin(v / 2), Math.sqrt(1 + ECC) * Math.cos(v / 2)); return (E - ECC * Math.sin(E)) / RAD; };
const M0 = mean(0); export const dayOf = (lam) => mod(EQX + (mod(mean(mod(lam, 360)) - M0, 360) / 360) * YEAR, YEAR);
const ML = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const md = (lam) => { let d = Math.min(364, Math.floor(dayOf(lam))), m = 0; while (d >= ML[m]) d -= ML[m++]; return [m + 1, d + 1]; };
/** 월, 일 → 그날 낮의 황경 */
export function lamOf(m, d) { let n = d - 0.5; for (let i = 0; i < m - 1; i++) n += ML[i]; let a = mod((n - EQX) * 0.9856, 360); for (let i = 0; i < 20; i++) { let e = n - dayOf(a); if (e > 180) e -= YEAR; if (e < -180) e += YEAR; a = mod(a + e * 0.9856, 360); } return a; }
