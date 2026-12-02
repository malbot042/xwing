'use strict';
// =====================================================================
//  Mundo: estado global, espacio infinito por celdas (asteroides),
//  partículas y efectos
// =====================================================================

const SAVE = store.get('prefs', {});
const G = {
  state: 'menu', t: 0, frame: 0, shake: 0, hurt: 0, inten: 0,
  modeI: SAVE.modeI | 0, fac: SAVE.fac || 'reb', shipI: SAVE.shipI | 0, rivalI: SAVE.rivalI | 0, missionI: SAVE.missionI | 0, diffI: SAVE.diffI == null ? 1 : SAVE.diffI, sceneI: SAVE.sceneI | 0,
  menuSel: SAVE.modeI | 0, hgRow: 0, pauseSel: 0,
  cam: { x: 0, y: 0 }, msgs: [], seed: 1,
};
function savePrefs() { store.set('prefs', { modeI: G.modeI, fac: G.fac, shipI: G.shipI, rivalI: G.rivalI, missionI: G.missionI, diffI: G.diffI, sceneI: G.sceneI }); }
const DONE = store.get('done', {});   // misiones completadas por bando: { 'reb:patrol': mejor tiempo }

let ents = [], shots = [], torps = [], parts = [], fx = [], pickups = [], gates = [];
let player = null;
const diff = () => DIFFS[G.diffI];
const scene = () => SCENES[G.sceneI] || SCENES[0];
// suelo de la capa de combate (y la zanja de la Estrella de la Muerte, 100 m más honda)
const TRENCH_W = 60, TRENCH_D = 100;
const floorBase = () => scene().floor != null ? scene().floor : -(ZMAX + 90);
const floorAt = (x, y) => floorBase() - (scene().trench && Math.abs(y) < TRENCH_W ? TRENCH_D : 0);

// ---------- mensajes de radio ----------
function radio(who, txt, col = '#c8e0ff') { G.msgs.push({ who, txt, col, t: 5 }); if (G.msgs.length > 4) G.msgs.shift(); SFX.radio(); }
function banner(txt, sub = '', col = '#ffd23a', t = 3) { G.banner = { txt, sub, col, t, max: t }; }

// ---------- asteroides por celdas ----------
const CELL = 900;
let rocks = [];                       // activos (los de las celdas cercanas + fragmentos)
const cells = new Map();              // clave → rocas de esa celda
function rockPoly(rng, r) { const n = 9 + (r > 30 ? 3 : 0), p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = 0.72 + rng() * 0.32; p.push([Math.cos(a) * r * k, Math.sin(a) * r * k]); } return p; }
function makeRock(x, y, r, rng, key, id) {
  return { x, y, z: Math.max((hash(x | 0, y | 0) - 0.5) * 2 * (ZMAX - 40), floorBase() + r + 30), r, vx: 0, vy: 0, a: rng() * 6.28, va: (rng() - 0.5) * 0.6, hp: r * r * 0.12, poly: rockPoly(rng, r), shade: 0.75 + rng() * 0.4, key, id, hit: 0 };
}
function rockDensityAt(cx, cy) {
  if (G.rockMul === 0) return 0;
  let d = fbm(cx * 0.32 + 50, cy * 0.32 + 50, G.seed % 97);
  let n = d > 0.6 ? (d - 0.6) * 70 : (hash(cx * 7 + G.seed, cy * 13) < 0.12 ? 1 : 0);
  // campo forzado por la misión (recuperación)
  n *= scene().rocks;   // el escenario: más rocas junto a Hoth, ninguna en la atmósfera
  if (G.field) { const dx = (cx + 0.5) * CELL - G.field.x, dy = (cy + 0.5) * CELL - G.field.y; if (Math.hypot(dx, dy) < G.field.r) n = Math.max(n, 9); }
  // zonas despejadas (bases, salida)
  for (const c of G.clear || []) if (Math.hypot((cx + 0.5) * CELL - c.x, (cy + 0.5) * CELL - c.y) < c.r + CELL * 0.7) n = 0;
  return Math.floor(n * (G.rockMul == null ? 1 : G.rockMul));
}
function loadCell(cx, cy) {
  const key = cx + ',' + cy, arr = [], n = rockDensityAt(cx, cy);
  const rng = mulberry((hash(cx, cy) * 1e9 | 0) ^ G.seed);
  for (let i = 0; i < n; i++) {
    if (G.gone.has(key + ':' + i)) { rng(); rng(); rng(); continue; }
    const big = rng(), r = big < 0.6 ? rand(7, 16) : big < 0.9 ? rand(16, 32) : rand(32, 62);
    arr.push(makeRock(cx * CELL + rng() * CELL, cy * CELL + rng() * CELL, r, rng, key, key + ':' + i));
  }
  cells.set(key, arr);
}
let rockTick = 0;
function updateRocks(dt) {
  if (--rockTick <= 0) {
    rockTick = 15;
    const ccx = Math.floor(G.cam.x / CELL), ccy = Math.floor(G.cam.y / CELL), need = new Set();
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const k = (ccx + dx) + ',' + (ccy + dy); need.add(k); if (!cells.has(k)) loadCell(ccx + dx, ccy + dy); }
    for (const k of [...cells.keys()]) if (!need.has(k)) cells.delete(k);
    rocks = [];
    for (const arr of cells.values()) for (const r of arr) rocks.push(r);
  }
  for (const r of rocks) { r.a += r.va * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vx *= 1 - 0.2 * dt; r.vy *= 1 - 0.2 * dt; r.hit = Math.max(0, r.hit - dt * 4); }
}
function hitRock(r, dmg, x, y) {
  r.hp -= dmg; r.hit = 1; spark(x, y, '#c8b8a0', 3, 120, r.z);
  if (r.hp > 0) return;
  G.gone.add(r.id);
  const arr = cells.get(r.key); if (arr) { const i = arr.indexOf(r); if (i >= 0) arr.splice(i, 1); }
  const i = rocks.indexOf(r); if (i >= 0) rocks.splice(i, 1);
  explode(r.x, r.y, r.r * 0.6, '#b8a890', false, 0, 0, r.z);
  SFX.small(vol(r.x, r.y));
  // las rocas grandes se parten en fragmentos
  if (r.r > 20 && arr) {
    const rng = mulberry(Math.random() * 1e9 | 0), n = r.r > 40 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const a = rng() * 6.283, c = makeRock(r.x + Math.cos(a) * r.r * 0.4, r.y + Math.sin(a) * r.r * 0.4, r.r * rand(0.4, 0.55), rng, r.key, r.id + '/' + k);
      c.z = r.z + rand(-1, 1) * r.r * 0.4; c.vx = Math.cos(a) * rand(20, 50); c.vy = Math.sin(a) * rand(20, 50); arr.push(c); rocks.push(c);
    }
  }
}

// ---------- partículas y efectos ----------
function part(x, y, vx, vy, life, col, size = 1, drag = 1.5, z = 0, vz = 0) { if (parts.length > 1400) return; parts.push({ x, y, z, vx, vy, vz, life, max: life, col, size, drag }); }
function spark(x, y, col, n = 5, sp = 120, z = 0) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(0.3, 1) * sp; part(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(0.15, 0.4), col, 1, 1.5, z, rand(-1, 1) * s); } }
function addFx(type, x, y, r, life, g, extra) { fx.push(Object.assign({ type, x, y, z: 0, r, life, max: life, g }, extra || {})); }
function explode(x, y, size, col = '#ffb050', big = true, vx = 0, vy = 0, z = 0) {
  addFx('glow', x, y, size * 2.6, 0.5 + size / 120, GL.o, { z });
  addFx('glow', x, y, size * 1.3, 0.3, GL.w, { z });
  if (big) addFx('ring', x, y, size * 2.2, 0.45, null, { col: 'rgba(255,220,160,', z });
  const n = Math.min(60, 10 + size * 1.2);
  for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(0.2, 1) * (60 + size * 4); part(x, y, vx + Math.cos(a) * s, vy + Math.sin(a) * s, rand(0.3, 0.9), pick(['#fff4c0', '#ffb050', '#ff6a2a', col]), rand(1, 2.5) | 0, 2.2, z, rand(-1, 1) * s); }
  if (big) for (let i = 0; i < n / 3; i++) { const a = rand(0, 6.283), s = rand(20, 90); part(x, y, vx + Math.cos(a) * s, vy + Math.sin(a) * s, rand(1, 2.5), '#56586a', 2, 0.6, z, rand(-1, 1) * s); }
  G.shake = Math.max(G.shake, clamp(size / 6 * vol(x, y), 0, 9));
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = 1 - p.drag * dt; p.vx *= k; p.vy *= k; p.vz *= k; }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt; if (f.life <= 0) fx.splice(i, 1); }
}
