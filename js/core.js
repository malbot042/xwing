'use strict';
// =====================================================================
//  XWING — núcleo: utilidades, pantalla, fuente pixel, audio sintetizado,
//  entrada (teclado, ratón, mando) y post-proceso CRT plano
// =====================================================================

// ---------- utilidades ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.random() * a.length | 0];
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
const turnTo = (a, t, d) => { const df = wrap(t - a); return Math.abs(df) <= d ? t : a + Math.sign(df) * d; };
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(x, y) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi + s * 31, yi), b = hash(xi + 1 + s * 31, yi), c = hash(xi + s * 31, yi + 1), d = hash(xi + 1 + s * 31, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, y, s, oct = 3) { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { v += vnoise(x * f, y * f, s + i * 17) * a; n += a; a *= 0.5; f *= 2; } return v / n; }
// distancia de un punto a un segmento (para disparos rápidos sin atravesar)
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
// polígonos (naves capitales): punto dentro y empuje hacia fuera
function polyIn(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
function polyNearest(poly, x, y) {
  let best = 1e9, bx = 0, by = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [cx, cy] = poly[i], dx = cx - ax, dy = cy - ay, l = dx * dx + dy * dy;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1), qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(x - qx, y - qy);
    if (d < best) { best = d; bx = qx; by = qy; }
  }
  return { d: best, x: bx, y: by };
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('xw_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('xw_' + k, JSON.stringify(v)); } catch (e) { } },
};

// ---------- pantalla ----------
const ZOOMS = [[512, 288, 'CERCA'], [640, 360, 'NORMAL'], [768, 432, 'LEJOS'], [896, 504, 'MUY LEJOS']];
let ZI = clamp(store.get('zoom', 1) | 0, 0, ZOOMS.length - 1);
let W = ZOOMS[ZI][0], H = ZOOMS[ZI][1];
const UW = 480, UH = 270;           // caja fija para menús y hangar
const scr = document.getElementById('screen');
const dctx = scr.getContext('2d');
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const game = mk(W, H); let ctx = game.getContext('2d');
const bloomC = mk(W / 2, H / 2), bctx = bloomC.getContext('2d');
const chR = mk(W, H), chG = mk(W, H), chB = mk(W, H);
const noiseC = mk(128, 128), nctx = noiseC.getContext('2d');
let overlay = null, SC = 1;
let FILTER_OK = false; try { bctx.filter = 'blur(1px)'; FILTER_OK = bctx.filter === 'blur(1px)'; bctx.filter = 'none'; } catch (e) { }
function setZoom(i) {
  ZI = clamp(i, 0, ZOOMS.length - 1); W = ZOOMS[ZI][0]; H = ZOOMS[ZI][1];
  for (const c of [game, chR, chG, chB]) { c.width = W; c.height = H; }
  bloomC.width = W / 2; bloomC.height = H / 2;
  store.set('zoom', ZI); resize();
}
let UIX = 0, UIY = 0;
function ui(fn) { const sw = W, sh = H; UIX = (sw - UW) >> 1; UIY = (sh - UH) >> 1; ctx.save(); ctx.translate(UIX, UIY); W = UW; H = UH; try { fn(); } finally { W = sw; H = sh; ctx.restore(); UIX = 0; UIY = 0; } }
function fullRect() { ctx.fillRect(-UIX, -UIY, game.width, game.height); }
// ratón en coordenadas de la caja de menús: el margen sale del tamaño real del lienzo (dentro de ui() W y H
// valen el de la caja, y usarlos daba un margen 0 y el puntero desfasado)
const umx = () => mouse.x - ((game.width - UW) >> 1), umy = () => mouse.y - ((game.height - UH) >> 1);

// ---------- fuente pixel 3x5 ----------
const FONT = {};
"A010101111101101|B110101110101110|C011100100100011|D110101101101110|E111100110100111|F111100110100100|G011100101101011|H101101111101101|I111010010010111|J001001001101010|K101101110101101|L100100100100111|M101111111101101|N110101101101101|O010101101101010|P110101110100100|Q010101101110011|R110101110101101|S011100010001110|T111010010010010|U101101101101111|V101101101101010|W101101111111101|X101101010101101|Y101101010010010|Z111001010100111|0111101101101111|1010110010010111|2110001010100111|3110001010001110|4101101111001001|5111100110001110|6011100111101111|7111001010010010|8111101111101111|9111101111001110|.000000000000010|,000000000010100|:000010000010000|!010010010000010|?110001010000010|-000000111000000|/001001010100100|%101001010100101|'010010000000000|(010100100100010|)010001001001010|+000010111010000|>100010001010100|<001010100010001|_000000000000111|[110100100100110|]011001001001011|=000111000111000|¡010000010010010|¿010000010100011|*000101010101000|#101111101111101|^010101000000000|·000000010000000|&010101010101011|«001010100010001|»100010001010100"
  .split('|').forEach(s => FONT[s[0]] = s.slice(1));
function norm(s) { return String(s).toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'Ñ'); }
function drawStr(s, x, y, col, sc) {
  ctx.fillStyle = col;
  for (let i = 0; i < s.length; i++) {
    let g = FONT[s[i]];
    if (s[i] === 'Ñ') { g = FONT.N; ctx.fillRect(x + i * 4 * sc, y - 2 * sc, 3 * sc, sc); }
    if (!g) continue;
    for (let k = 0; k < 15; k++) if (g.charCodeAt(k) === 49) ctx.fillRect(x + i * 4 * sc + (k % 3) * sc, y + ((k / 3) | 0) * sc, sc, sc);
  }
}
function text(s, x, y, col = '#fff', sc = 1, al = 'left', sh = '#000') {
  s = norm(s); const w = s.length * 4 * sc - sc;
  if (al === 'center') x -= w / 2; else if (al === 'right') x -= w;
  x = Math.round(x); y = Math.round(y);
  if (sh) drawStr(s, x + sc, y + sc, sh, sc);
  drawStr(s, x, y, col, sc);
  return w;
}
const textW = (s, sc = 1) => norm(s).length * 4 * sc - sc;
function box(x, y, w, h, bg = 'rgba(2,6,18,0.8)', line = '#1d2c48') { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = line; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); }
function bar(x, y, w, h, f, col, bg = '#0c1428') { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, Math.round(w * clamp(f, 0, 1)), h); }

function radial(col, inner) { const c = mk(64, 64), x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(inner, `rgba(${col},.55)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; }
const GL = { b: radial('90,170,255', .3), o: radial('255,140,40', .3), g: radial('90,255,110', .3), r: radial('255,70,50', .3), y: radial('255,230,140', .3), w: radial('255,255,255', .3), p: radial('200,120,255', .3) };
function glow(g, x, y, r, a = 1) { ctx.globalAlpha = a; ctx.drawImage(g, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }

// ---------- audio (sintetizado, sin ficheros) ----------
const OPTS = Object.assign({ vol: 8, mus: 6, sfx: 8, crt: 8, mini: true, fovI: 1 }, store.get('opts', {}));
function saveOpts() { store.set('opts', OPTS); applyVolume(); }
const AU = { ctx: null, on: store.get('sound', true), engG: null, engF: null, hitT: 0 };
// volumen general (silencio con M), efectos y música por separado (0 a 10)
function applyVolume() { if (AU.master) AU.master.gain.value = AU.on ? 0.55 * OPTS.vol / 8 : 0; if (AU.sfx) AU.sfx.gain.value = 0.9 * OPTS.sfx / 8; }
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const a = AU.ctx = new C();
  AU.master = a.createGain(); applyVolume(); AU.master.connect(a.destination);
  const comp = a.createDynamicsCompressor(); comp.connect(AU.master);
  AU.sfx = a.createGain(); AU.sfx.gain.value = 0.9 * OPTS.sfx / 8; AU.sfx.connect(comp);
  AU.mus = a.createGain(); AU.mus.gain.value = 0.14; AU.mus.connect(comp);
  const len = a.sampleRate; AU.nb = a.createBuffer(1, len, a.sampleRate); const d = AU.nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  // zumbido continuo del motor (sube con el empuje)
  const s = a.createBufferSource(); s.buffer = AU.nb; s.loop = true; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; f.Q.value = 0.5; const g = a.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(); AU.engG = g; AU.engF = f;
  startMusic();
}
function nz(dur, f0, f1, type, vol, q = 1, delay = 0) { const a = AU.ctx; if (!a || vol < 0.003) return; const t = a.currentTime + delay; const s = a.createBufferSource(); s.buffer = AU.nb; const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
function tn(type, f0, f1, dur, vol, delay = 0) { const a = AU.ctx; if (!a || vol < 0.003) return; const t = a.currentTime + delay; const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + 0.05); }
const SFX = {
  laserR(v = 1) { tn('sawtooth', 1500, 220, 0.16, 0.05 * v); tn('square', 900, 120, 0.12, 0.025 * v); },
  laserI(v = 1) { tn('sawtooth', 2100, 400, 0.12, 0.045 * v); tn('sine', 3000, 700, 0.1, 0.03 * v); },
  turret(v = 1) { tn('sawtooth', 700, 90, 0.22, 0.05 * v); },
  torp(v = 1) { nz(0.5, 900, 200, 'bandpass', 0.25 * v, 0.8); tn('sine', 300, 900, 0.3, 0.05 * v); },
  boom(v = 1) { nz(0.9, 1300, 40, 'lowpass', 0.9 * v, 0.7); tn('sine', 90, 25, 0.6, 0.45 * v); },
  bigboom(v = 1) { nz(2.2, 900, 30, 'lowpass', 1 * v, 0.6); tn('sine', 60, 18, 1.6, 0.6 * v); nz(1.2, 3000, 300, 'bandpass', 0.2 * v, 0.6, 0.3); },
  small(v = 1) { nz(0.25, 1800, 200, 'lowpass', 0.3 * v, 0.8); },
  hit(v = 1) { const n = performance.now(); if (n - AU.hitT < 40) return; AU.hitT = n; nz(0.06, 3800, 1200, 'highpass', 0.12 * v, 1); },
  shield(v = 1) { tn('sine', 800, 1600, 0.12, 0.05 * v); nz(0.1, 5000, 2000, 'bandpass', 0.06 * v, 2); },
  hurt() { tn('square', 220, 70, 0.18, 0.1); nz(0.15, 1400, 300, 'lowpass', 0.25); },
  alarm() { tn('square', 880, 880, 0.08, 0.05); tn('square', 660, 660, 0.08, 0.05, 0.1); },
  lock() { tn('square', 1400, 1400, 0.04, 0.04); tn('square', 1900, 1900, 0.05, 0.04, 0.06); },
  locking() { tn('square', 1100, 1100, 0.025, 0.025); },
  roll() { nz(0.35, 600, 2400, 'bandpass', 0.12, 1.2); tn('sine', 300, 700, 0.3, 0.03); },
  sw() { tn('square', 400, 600, 0.05, 0.06); },
  deny() { tn('square', 160, 120, 0.15, 0.07); },
  ok() { tn('square', 523, 523, 0.06, 0.07); tn('square', 784, 784, 0.1, 0.07, 0.07); },
  radio() { nz(0.12, 3000, 2000, 'bandpass', 0.07, 3); tn('square', 1200, 1200, 0.03, 0.035, 0.02); tn('square', 900, 900, 0.03, 0.035, 0.08); },
  gate() { tn('square', 659, 659, 0.07, 0.06); tn('square', 988, 988, 0.12, 0.06, 0.07); },
  pickup() { [523, 659, 784].forEach((f, i) => tn('square', f, f, 0.08, 0.06, i * 0.06)); },
  hyper() { tn('sawtooth', 80, 1600, 1.2, 0.08); nz(1.2, 400, 6000, 'bandpass', 0.2, 0.8); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tn('square', f, f, 0.18, 0.07, i * 0.12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tn('square', f, f * 0.98, 0.22, 0.07, i * 0.16)); },
};
function setEngine(th, boost) { if (!AU.engG) return; const t = AU.ctx.currentTime; AU.engG.gain.setTargetAtTime(boost ? 0.06 : th * 0.012, t, 0.15); AU.engF.frequency.setTargetAtTime(boost ? 260 : 140, t, 0.2); }
function engineOff() { if (AU.engG) AU.engG.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.05); }
function toggleMute() { AU.on = !AU.on; store.set('sound', AU.on); applyVolume(); }
function vol(x, y) { if (typeof G === 'undefined' || !G.cam) return 1; const d = Math.hypot(x - G.cam.x, y - G.cam.y); return clamp(1.15 - d / 650, 0, 1); }

// música: progresiones menores, épicas y con marcha en combate
const SONGS = [
  { bpm: 84, root: 38, bass: [0, -1, -1, -1, 0, -1, 7, -1, 0, -1, -1, -1, 5, -1, 3, -1], prog: [0, -4, -2, -5], chord: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7]], wave: 'triangle', lead: 'sine', drum: 'calm' },
  { bpm: 120, root: 36, bass: [0, 0, 7, 0, 0, 0, 8, 7, 0, 0, 7, 0, 3, 2, 0, -1], prog: [0, -4, -2, -7], chord: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]], wave: 'sawtooth', lead: 'square', drum: 'march' },
  { bpm: 144, root: 33, bass: [0, 0, 12, 0, 0, 13, 0, 12, 0, 0, 12, 0, 15, 13, 12, 10], prog: [0, 1, 0, -2], chord: [[0, 3, 6], [0, 3, 7], [0, 3, 6], [0, 3, 7]], wave: 'sawtooth', lead: 'square', drum: 'heavy' },
];
function curSong() { if (typeof G === 'undefined' || G.state !== 'play') return SONGS[0]; return (G.inten || 0) > 0.55 ? SONGS[2] : SONGS[1]; }
function startMusic() {
  const a = AU.ctx, mf = m => 440 * Math.pow(2, (m - 69) / 12); let step = 0, next = a.currentTime + 0.2;
  const note = (type, f, t, dur, v, lp) => { const o = a.createOscillator(); o.type = type; o.frequency.value = f; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(fl); fl.connect(g); g.connect(AU.mus); o.start(t); o.stop(t + dur + 0.02); };
  const noise = (t, dur, v, hp) => { const s = a.createBufferSource(); s.buffer = AU.nb; const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(AU.mus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); };
  const kick = t => { const o = a.createOscillator(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); const g = a.createGain(); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(AU.mus); o.start(t); o.stop(t + 0.2); };
  setInterval(() => {
    if (a.state !== 'running') return; if (next < a.currentTime) next = a.currentTime + 0.05;
    while (next < a.currentTime + 0.25) {
      const S = curSong(), spb = 60 / S.bpm / 2, t = next, s = step % 16, bar = (step >> 4) % 4, I = (typeof G !== 'undefined' && G.state === 'play') ? (G.inten || 0) : 0, root = S.root + S.prog[bar];
      const bn = S.bass[s]; if (bn >= 0) note(S.wave, mf(root + bn), t, spb * 0.9, 0.15, S.wave === 'sawtooth' ? 520 : 650);
      if (S.drum === 'calm') { if (s === 0 || s === 10) kick(t); if (s % 4 === 2) noise(t, 0.03, 0.03, 7000); }
      else if (S.drum === 'march') { if (s % 4 === 0) kick(t); if (s % 8 === 4 || s === 14) noise(t, 0.12, 0.2, 1500); if (s % 2 === 0) noise(t, 0.03, 0.05, 7000); }
      else { if (s % 2 === 0) kick(t); if (s % 8 === 4) noise(t, 0.12, 0.26, 1500); noise(t, 0.03, 0.05, 7000); }
      // fanfarria: arpegio de metales cada 4 compases en la primera mitad, continuo en combate intenso
      if (((step % 64) >= 32 || I > 0.5) && step % 2 === 0) { const ch = S.chord[bar]; note(S.lead, mf(root + 24 + ch[(step >> 1) % 3]), t, spb * 1.8, 0.05 + I * 0.03, 3000); }
      if (S.drum === 'calm' && s === 0 && bar === 0) { [0, 7, 12].forEach((n, i) => note('sine', mf(root + 24 + n), t + i * spb * 2, spb * 6, 0.035, 2500)); }
      step++; next += spb;
    }
  }, 50);
}

// ---------- entrada ----------
const keys = {}; let pressed = {};
const mouse = { x: 320, y: 180, down: false, rdown: false, moved: 0, wheel: 0 };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (!keys[k]) pressed[k] = true; keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab', 'enter', 'f1'].includes(k)) e.preventDefault();
  auInit();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function mpos(e) { const r = scr.getBoundingClientRect(); mouse.x = clamp((e.clientX - r.left) / r.width * W, 0, W - 1); mouse.y = clamp((e.clientY - r.top) / r.height * H, 0, H - 1); }
addEventListener('mousemove', e => { mouse.moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); mpos(e); });
scr.addEventListener('mousedown', e => {
  mpos(e); auInit();
  if (e.button === 0) { mouse.down = true; pressed.lmb = true; }
  else if (e.button === 2) { mouse.rdown = true; pressed.rmb = true; }
  e.preventDefault();
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; else if (e.button === 2) mouse.rdown = false; });
scr.addEventListener('contextmenu', e => e.preventDefault());
scr.addEventListener('wheel', e => { mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
addEventListener('blur', () => { mouse.down = mouse.rdown = false; for (const k in keys) keys[k] = false; });
const K = k => !!(keys[k] || padKeys[k]);

// ---------- mando ----------
let pad = null; const padKeys = {};
function pollPad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const p of gps) if (p && p.connected) { g = p; break; }
  if (!g) { pad = null; for (const k in padKeys) padKeys[k] = false; return; }
  const dz = v => Math.abs(v || 0) < 0.2 ? 0 : v, b = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
  pad = { mx: dz(g.axes[0]), my: dz(g.axes[1]), ax: dz(g.axes[2]), ay: dz(g.axes[3]) };
  // RT láser · LT/RB torpedo · A turbo · X fijar blanco · Y siguiente blanco · Start pausa
  const map = { padfire: b(7), padtorp: b(6) || b(5), padroll: b(4) || b(1), shift: b(0), r: b(2), q: b(3), escape: b(9), enter: b(9) || b(8) || b(0), arrowup: b(12), arrowdown: b(13), arrowleft: b(14), arrowright: b(15) };
  for (const k in map) { if (map[k] && !padKeys[k]) pressed[k] = true; padKeys[k] = map[k]; }
}

// ---------- CRT plano ----------
function buildOverlay(cw, ch, s) {
  overlay = mk(cw, ch); const o = overlay.getContext('2d');
  if (s >= 2) { const sl = mk(1, s), x = sl.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(0, s - 1, 1, 1); if (s >= 4) { x.fillStyle = 'rgba(0,0,0,0.15)'; x.fillRect(0, s - 2, 1, 1); } o.fillStyle = o.createPattern(sl, 'repeat'); o.fillRect(0, 0, cw, ch); }
  const vg = o.createRadialGradient(cw / 2, ch / 2, ch * 0.4, cw / 2, ch / 2, Math.hypot(cw, ch) / 2); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); o.fillStyle = vg; o.fillRect(0, 0, cw, ch);
}
function regenNoise() { const id = nctx.createImageData(128, 128), d = id.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } nctx.putImageData(id, 0, 0); }
let crtT = 0, crtFrame = 0;
// intensidad del resplandor del CRT: con cielos claros (atmósfera) lo satura todo a blanco
let bloomK = 1;
function post() {
  crtFrame++;
  const cw = scr.width, ch = scr.height, crt = OPTS.crt / 10;
  dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.imageSmoothingEnabled = false;
  if (crt > 0) {
    [[chR, '#f00'], [chG, '#0f0'], [chB, '#00f']].forEach(([cv, col]) => { const c = cv.getContext('2d'); c.globalCompositeOperation = 'copy'; c.drawImage(game, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = col; c.fillRect(0, 0, W, H); });
    dctx.fillStyle = '#000'; dctx.fillRect(0, 0, cw, ch); dctx.globalCompositeOperation = 'lighter';
    const o = Math.max(1, Math.round(SC * 0.3 * crt));
    dctx.drawImage(chR, o, 0, cw, ch); dctx.drawImage(chG, 0, 0, cw, ch); dctx.drawImage(chB, -o, 0, cw, ch);
    bctx.globalCompositeOperation = 'copy'; if (FILTER_OK) bctx.filter = 'brightness(0.8) contrast(2) blur(2px)'; bctx.drawImage(game, 0, 0, W / 2, H / 2); if (FILTER_OK) bctx.filter = 'none';
    dctx.imageSmoothingEnabled = true; dctx.globalAlpha = (FILTER_OK ? 0.6 : 0.12) * crt * bloomK; dctx.drawImage(bloomC, 0, 0, cw, ch);
    dctx.globalAlpha = 1; dctx.globalCompositeOperation = 'source-over';
    dctx.globalAlpha = crt; dctx.drawImage(overlay, 0, 0); dctx.globalAlpha = 1;
    if ((crtFrame & 1) === 0) regenNoise();
    dctx.globalAlpha = 0.035 * crt; dctx.fillStyle = dctx.createPattern(noiseC, 'repeat'); dctx.fillRect(0, 0, cw, ch);
    const by = ((crtT * 0.18) % 1.4 - 0.2) * ch, gr = dctx.createLinearGradient(0, by, 0, by + ch * 0.18); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    dctx.globalAlpha = 0.04 * crt; dctx.fillStyle = gr; dctx.fillRect(0, by, cw, ch * 0.18); dctx.globalAlpha = 1;
  } else dctx.drawImage(game, 0, 0, cw, ch);
}
function resize() {
  const dpr = window.devicePixelRatio || 1, aw = innerWidth * dpr, ah = innerHeight * dpr;
  let s = Math.floor(Math.min(aw / W, ah / H)); if (s < 1) s = 1; SC = s;
  scr.width = W * s; scr.height = H * s; let cw = W * s / dpr; const fit = Math.min(innerWidth / W, innerHeight / H) * W; if (cw < fit * 0.86) cw = fit;
  scr.style.width = cw + 'px'; scr.style.height = (cw * H / W) + 'px';
  buildOverlay(scr.width, scr.height, s);
}
addEventListener('resize', resize); resize();
