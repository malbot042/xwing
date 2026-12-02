'use strict';
// =====================================================================
//  Dibujo: fondo infinito, cazas y naves capitales vistos desde arriba,
//  proyectiles, efectos y HUD (radar, minimapa, blanco, mira)
// =====================================================================

const SX = x => x - G.cam.x + W / 2, SY = y => y - G.cam.y + H / 2;
let camX = 0, camY = 0;

// ---------- fondo ----------
const planetCache = new Map();
function planetSprite(seed, r) {
  const k = seed + ':' + r; if (planetCache.has(k)) return planetCache.get(k);
  const c = mk(r * 2 + 4, r * 2 + 4), x = c.getContext('2d'), rng = mulberry(seed);
  const hues = [[70, 120, 200], [200, 120, 70], [120, 180, 110], [180, 90, 160], [210, 190, 140], [90, 160, 190]], h = hues[seed % hues.length];
  x.save(); x.beginPath(); x.arc(r + 2, r + 2, r, 0, 6.283); x.clip();
  x.fillStyle = `rgb(${h[0] * 0.5},${h[1] * 0.5},${h[2] * 0.5})`; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(${h[0]},${h[1]},${h[2]},${0.15 + rng() * 0.3})`; const y = rng() * r * 2; x.fillRect(0, y, c.width, 2 + rng() * r * 0.25); }
  const g = x.createRadialGradient(r * 0.6, r * 0.6, r * 0.2, r + 2, r + 2, r * 1.15); g.addColorStop(0, 'rgba(255,255,255,0.15)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.restore(); planetCache.set(k, c); return c;
}
function drawBG() {
  ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
  // nebulosas (parallax 0.12)
  ctx.globalCompositeOperation = 'lighter';
  const np = 0.12, NC = 1400, nx = G.cam.x * np, ny = G.cam.y * np;
  for (let cy = Math.floor((ny - H) / NC); cy <= Math.floor((ny + H) / NC); cy++) for (let cx = Math.floor((nx - W) / NC); cx <= Math.floor((nx + W) / NC); cx++) {
    const h = hash(cx * 3 + 11, cy * 5 + G.seed % 1000); if (h > 0.55) continue;
    const x = cx * NC + hash(cx, cy + 9) * NC - nx + W / 2, y = cy * NC + hash(cx + 4, cy) * NC - ny + H / 2, r = 300 + hash(cx + 2, cy + 7) * 500;
    glow([GL.p, GL.b, GL.r, GL.g][Math.floor(h * 7.27) % 4], x, y, r, 0.09);
    glow(GL.b, x + r * 0.3, y - r * 0.2, r * 0.6, 0.06);
  }
  ctx.globalCompositeOperation = 'source-over';
  // planetas lejanos (parallax 0.04)
  const pp = 0.04, PC = 900, px = G.cam.x * pp, py = G.cam.y * pp;
  for (let cy = Math.floor((py - H) / PC); cy <= Math.floor((py + H) / PC); cy++) for (let cx = Math.floor((px - W) / PC); cx <= Math.floor((px + W) / PC); cx++) {
    const h = hash(cx * 17 + 3, cy * 23 + G.seed % 777); if (h > 0.22) continue;
    const r = 18 + Math.floor(hash(cx, cy * 3) * 60), x = cx * PC + hash(cx + 1, cy) * PC - px + W / 2, y = cy * PC + hash(cx, cy + 1) * PC - py + H / 2;
    if (x < -r * 2 || x > W + r * 2 || y < -r * 2 || y > H + r * 2) continue;
    ctx.drawImage(planetSprite((hash(cx, cy) * 1e6) | 0, r), Math.round(x - r - 2), Math.round(y - r - 2));
  }
  // estrellas en tres capas
  const layers = [[0.08, 256, 10, '#5a6078'], [0.22, 256, 7, '#9aa0c0'], [0.5, 320, 5, '#e8ecff']];
  for (const [p, T, n, col] of layers) {
    const ox = G.cam.x * p - W / 2, oy = G.cam.y * p - H / 2;
    ctx.fillStyle = col;
    for (let ty = Math.floor(oy / T); ty <= Math.floor((oy + H) / T); ty++) for (let tx = Math.floor(ox / T); tx <= Math.floor((ox + W) / T); tx++) {
      const rng = mulberry(((tx * 73856093) ^ (ty * 19349663) ^ (p * 1000 | 0)) | 0);
      for (let i = 0; i < n; i++) { const x = tx * T + rng() * T - ox, y = ty * T + rng() * T - oy, b = rng(); ctx.globalAlpha = 0.4 + b * 0.6; ctx.fillRect(x | 0, y | 0, b > 0.93 && p > 0.3 ? 2 : 1, 1); }
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- utilidades de dibujo ----------
function P(pts, fill, stroke) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); } }
const mirror = pts => pts.map(([x, y]) => [x, -y]);
function PM(pts, fill, stroke) { P(pts, fill, stroke); P(mirror(pts), fill, stroke); }
function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function C(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }

// ---------- cazas (morro hacia +x) ----------
const SHIP_DRAW = {
  xwing(th) {
    const hull = '#d8d4cc', dk = '#8a8680', red = '#c8382a';
    PM([[-6, -2], [-2, -2], [1, -11], [-5, -11]], hull, dk);       // alas en X (vistas desde arriba)
    PM([[-4, -8], [-1, -8], [0, -10], [-4, -10]], red);
    R(-3, -11.5, 13, 1.5, '#b0aca4'); R(-3, 10, 13, 1.5, '#b0aca4');   // cañones de punta de ala
    R(9, -11.5, 2, 1.5, red); R(9, 10, 2, 1.5, red);
    R(-10, -5, 6, 3, '#9a968e'); R(-10, 2, 6, 3, '#9a968e');            // motores
    P([[14, 0], [8, -1.6], [-9, -2.6], [-9, 2.6], [8, 1.6]], hull, dk);
    R(1, -1, 4, 2, '#20283a'); R(-7, -0.5, 4, 1, '#e8c060');
    if (th > 0.05) { glow(GL.r, -11, -3.5, 3 + th * 3, 0.9); glow(GL.r, -11, 3.5, 3 + th * 3, 0.9); }
  },
  awing(th) {
    const hull = '#dcd8d0', red = '#c83a2a';
    P([[11, 0], [-6, -7.5], [-8, -6], [-8, 6], [-6, 7.5]], hull, '#8a8680');
    PM([[6, -2], [-5, -6.5], [-6, -5], [4, -1]], red);
    R(-7, -8.5, 7, 1.5, '#9a968e'); R(-7, 7, 7, 1.5, '#9a968e');
    R(-9, -4, 3, 3, '#7a766e'); R(-9, 1, 3, 3, '#7a766e');
    R(0, -1.2, 4, 2.4, '#20283a');
    if (th > 0.05) { glow(GL.r, -10, -2.5, 3 + th * 3); glow(GL.r, -10, 2.5, 3 + th * 3); }
  },
  ywing(th) {
    const hull = '#d4d0c4', yel = '#d8b048';
    R(-15, -9.5, 17, 4, '#b8b4a8'); R(-15, 5.5, 17, 4, '#b8b4a8');     // góndolas
    R(-15, -9.5, 2, 4, '#5a5a62'); R(-15, 5.5, 2, 4, '#5a5a62');
    R(-2, -8, 3, 16, '#a8a498');                                         // travesaño
    R(-4, -2, 10, 4, '#a8a498');
    P([[12, 0], [9, -3.5], [5, -3.5], [4, 0], [5, 3.5], [9, 3.5]], hull, '#7a766e');
    R(7, -1, 3, 2, '#20283a'); R(4.5, -3.5, 1.5, 7, yel);
    R(-8, -9.5, 2, 4, yel); R(-8, 5.5, 2, 4, yel);
    if (th > 0.05) { glow(GL.r, -16, -7.5, 3 + th * 3); glow(GL.r, -16, 7.5, 3 + th * 3); }
  },
  bwing(th) {
    const hull = '#c8c4bc', dk = '#6a6660';
    P([[3, -15], [5, -13], [5, 13], [3, 15], [-4, 15], [-6, 10], [-6, -10], [-4, -15]], hull, dk);  // ala principal
    R(-5, -2, 12, 4, '#a8a49c');                                          // alas S
    C(4, -14, 3.5, '#d8d4cc'); R(4, -15, 3, 2, '#20283a');                // cabina
    R(3, 12, 8, 2, '#8a8680'); R(4, -11, 6, 1.5, '#8a8680'); R(6, -1, 4, 2, '#8a8680');
    R(-4, -9, 2, 6, '#c86a2a'); R(-4, 3, 2, 6, '#c86a2a');
    C(-6, 0, 2.6, '#5a5a62');
    if (th > 0.05) glow(GL.r, -8, 0, 4 + th * 4);
  },
  tie(th) {
    const wing = '#2a2e38', fr = '#6a7080';
    R(-7, -11, 14, 2.5, wing); R(-7, 8.5, 14, 2.5, wing);
    R(-7, -11, 14, 0.8, fr); R(-7, 10.2, 14, 0.8, fr); R(-0.5, -11, 1, 2.5, fr); R(-0.5, 8.5, 1, 2.5, fr);
    R(-1, -8.5, 2, 17, '#5a6070');
    C(0, 0, 3.8, '#6a7080'); C(1.2, 0, 1.6, '#1a2230'); ctx.strokeStyle = '#8a96b0'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(1.2, 0, 1.6, 0, 6.283); ctx.stroke();
    if (th > 0.05) glow(GL.b, -4.5, 0, 2.5 + th * 3);
  },
  tiei(th) {
    const wing = '#2a2e38', fr = '#6a7080';
    PM([[-7, -8.5], [6, -8.5], [10, -12], [7, -12], [5, -11], [-7, -11]], wing, fr);
    R(-1, -8.5, 2, 17, '#5a6070');
    C(0, 0, 3.6, '#6a7080'); C(1.2, 0, 1.5, '#1a2230');
    R(6, -12, 2, 1, '#ff5a4a'); R(6, 11, 2, 1, '#ff5a4a');
    if (th > 0.05) glow(GL.b, -4.5, 0, 2.5 + th * 3);
  },
  tieb(th) {
    const wing = '#2a2e38', fr = '#6a7080';
    PM([[-8, -11], [6, -11], [8, -10], [6, -8.5], [-8, -8.5]], wing, fr);
    R(-1, -8.5, 2, 17, '#5a6070');
    C(3, -3, 3.4, '#6a7080'); C(4, -3, 1.4, '#1a2230');                  // cabina
    P([[9, 3], [6, 5.5], [-7, 5.5], [-8, 3], [-7, 0.5], [6, 0.5]], '#5a6070', '#3a3e48');   // compartimento de bombas
    if (th > 0.05) { glow(GL.b, -6, -3, 2.5 + th * 2.5); glow(GL.b, -9, 3, 2.5 + th * 2.5); }
  },
  tiea(th) {
    const wing = '#2a2e38', fr = '#7a8090';
    PM([[-6, -6], [4, -6], [7, -10], [2, -11], [-8, -11], [-9, -8]], wing, fr);
    R(-9, -3.5, 7, 7, '#5a6070');
    C(0, 0, 4, '#7a8090'); C(1.5, 0, 1.6, '#1a2230');
    if (th > 0.05) { glow(GL.b, -10, -2, 2.5 + th * 3); glow(GL.b, -10, 2, 2.5 + th * 3); }
  },
  drone() {
    C(0, 0, 5, '#5a5248'); C(0, 0, 3, '#8a7a60');
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; R(Math.cos(a) * 7 - 1, Math.sin(a) * 7 - 1, 2, 2, '#aaa'); }
    if ((G.t * 2 | 0) % 2) C(0, 0, 1.4, '#ff3a2a');
  },
};
function drawShip(s) {
  const x = SX(s.x), y = SY(s.y); if (x < -40 || y < -40 || x > W + 40 || y > H + 40) return;
  ctx.save(); ctx.translate(x, y);
  // altitud: más arriba se ve más grande, más abajo más pequeña
  const ka = clamp(1 + (s.z || 0) / 900, 0.6, 1.45); ctx.scale(ka, ka);
  // sombra / halo de bando para distinguir amigos y enemigos
  if (s !== player && s.t.id !== 'drone') { ctx.globalAlpha = 0.18; C(0, 0, s.t.r + 4, s.side === 0 ? '#3a8aff' : '#ff3a2a'); ctx.globalAlpha = 1; }
  ctx.rotate(s.a);
  // alabeo al girar y tonel: la nave se estrecha como si rotara sobre su eje
  const roll = s.rollT ? Math.cos((1 - s.rollT / 0.45) * Math.PI * 2) : 1;
  ctx.scale(1, roll * (1 - Math.abs(s.bank || 0) * 0.45) || 0.05);
  SHIP_DRAW[s.id](s.th);
  if (s.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = s.flash * 0.7; C(0, 0, s.t.r, '#ff8040'); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  if (s.shFlash > 0) { ctx.strokeStyle = `rgba(120,200,255,${s.shFlash * 0.9})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, s.t.r + 5, s.shA - 1, s.shA + 1); ctx.stroke(); ctx.globalAlpha = s.shFlash * 0.2; C(x, y, s.t.r + 5, '#7fd0ff'); ctx.globalAlpha = 1; }
}

// ---------- naves capitales ----------
const CAP_DRAW = {
  sd(c) {
    const p = c.c.poly; P(p, '#8c929c', '#4a4e58');
    P([[360, 0], [-330, -60], [-330, 60]], '#9ca2ac');                     // lomo central
    ctx.strokeStyle = '#6a707a'; ctx.lineWidth = 1;
    for (let i = 1; i < 9; i++) { const x = 380 - i * 80, hw = 235 * (380 - x) / 710; ctx.beginPath(); ctx.moveTo(x, -hw * 0.95); ctx.lineTo(x, hw * 0.95); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(370, 0); ctx.lineTo(-380, 0); ctx.stroke();
    for (let i = 0; i < 40; i++) { const rng = mulberry(i * 99 + 7), x = -350 + rng() * 650, hw = 235 * (380 - x) / 710 * 0.85, y = (rng() * 2 - 1) * hw; R(x, y, 4 + rng() * 10, 2 + rng() * 5, rng() < 0.5 ? '#7a808a' : '#a4aab4'); }
    R(-360, -48, 90, 96, '#7a808a'); R(-345, -30, 60, 60, '#9ca2ac'); R(-300, -70, 20, 140, '#6a707a');   // torre de mando
    for (let i = -1; i <= 1; i++) glow(GL.b, -405, i * 90, 30, 0.9);
  },
  frig(c) {
    P(c.c.poly, '#d4d0c8', '#7a766e');
    R(120, -48, 90, 96, '#c4c0b8'); R(-240, -38, 120, 76, '#bcb8b0');
    for (let i = 0; i < 6; i++) R(130 + i * 14, -40, 6, 80, '#aaa69e');
    R(-100, -6, 200, 12, '#9a968e');
    for (let i = -1; i <= 1; i++) glow(GL.r, -268, i * 24, 16, 0.9);
    R(225, -10, 20, 20, '#8a8680');
  },
  corv(c) {
    P(c.c.poly, '#e0dcd4', '#8a8680');
    R(-110, -6, 230, 12, '#c8382a'); R(60, -24, 60, 48, '#d0ccc4'); R(120, -18, 30, 36, '#c8c4bc');
    for (let i = 0; i < 11; i++) glow(GL.b, -176, -30 + i * 6, 6, 0.9);
  },
  trans(c) {
    const imp = c.fac === 'imp';
    P(c.c.poly, imp ? '#7a808a' : '#c8b898', imp ? '#3a3e48' : '#6a5a48');
    for (let i = 0; i < 4; i++) R(-44 + i * 22, -18, 16, 36, imp ? '#5a6070' : '#a8987a');
    R(40, -6, 14, 12, '#20283a');
    glow(imp ? GL.b : GL.r, -68, -10, 10, 0.9); glow(imp ? GL.b : GL.r, -68, 10, 10, 0.9);
  },
  station(c) {
    const imp = c.fac === 'imp', a = imp ? '#6a707a' : '#8a8478', b = imp ? '#9ca2ac' : '#b8b0a0';
    P(c.c.poly, a, '#3a3e48');
    C(0, 0, 160, b); C(0, 0, 120, a); C(0, 0, 60, b); C(0, 0, 24, '#2a2e38');
    for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate(i * 1.047); R(24, -8, 140, 16, a); R(60, -4, 90, 8, b); ctx.restore(); }
    for (let i = 0; i < 24; i++) { const an = i / 24 * 6.283; R(Math.cos(an) * 190 - 2, Math.sin(an) * 190 - 2, 4, 4, (G.t * 2 + i) % 6 < 1 ? '#ffe080' : '#3a3e48'); }
  },
};
function drawCap(c) {
  const x = SX(c.x), y = SY(c.y); if (x < -c.R - 50 || y < -c.R - 50 || x > W + c.R + 50 || y > H + c.R + 50) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(c.a);
  CAP_DRAW[c.id](c);
  // generadores de escudo (cúpulas) y torretas
  for (const g of c.gens) { if (g.hp > 0) { C(g.lx, g.ly, 14, '#a8b0bc'); C(g.lx, g.ly, 10, '#cfd6e0'); glow(GL.b, g.lx, g.ly, 14 + Math.sin(G.t * 4) * 2, 0.5); } else { C(g.lx, g.ly, 12, '#2a2422'); C(g.lx, g.ly, 6, '#4a2a1a'); } }
  for (const t of c.turrets) {
    if (t.hp > 0) { R(t.lx - 3, t.ly - 3, 6, 6, '#3a3e48'); ctx.save(); ctx.translate(t.lx, t.ly); ctx.rotate(t.a - c.a); R(0, -1, 7, 2, '#5a606a'); ctx.restore(); }
    else R(t.lx - 3, t.ly - 3, 6, 6, '#1a1412');
  }
  if (c.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = c.flash * 0.15; P(c.c.poly, '#ff9050'); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (c.shFlash > 0 && genAlive(c)) { ctx.globalAlpha = c.shFlash * 0.35; ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 3; ctx.beginPath(); c.c.poly.forEach(([px, py], i) => i ? ctx.lineTo(px * 1.04, py * 1.08) : ctx.moveTo(px * 1.04, py * 1.08)); ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1; }
  // fuego en el casco dañado
  const dmg = 1 - c.hull / c.max;
  if (dmg > 0.3) for (let i = 0; i < dmg * 8; i++) { const rng = mulberry(c.sid * 31 + i), p = c.c.poly[(rng() * c.c.poly.length) | 0], k = rng() * 0.7; glow(GL.o, p[0] * k, p[1] * k, 8 + Math.sin(G.t * 9 + i) * 3, 0.7); }
  ctx.restore();
}

// ---------- asteroides ----------
function drawRocks() {
  for (const r of rocks) {
    const x = SX(r.x), y = SY(r.y); if (x < -r.r || y < -r.r || x > W + r.r || y > H + r.r) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(r.a);
    const s = r.shade, base = `rgb(${88 * s | 0},${80 * s | 0},${72 * s | 0})`;
    P(r.poly, base, '#2a2622');
    ctx.save(); ctx.clip(); ctx.fillStyle = `rgba(${150 * s | 0},${140 * s | 0},${120 * s | 0},0.6)`; ctx.beginPath(); ctx.arc(-r.r * 0.25, -r.r * 0.25, r.r * 0.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 3; i++) { const p = r.poly[(i * 4) % r.poly.length]; ctx.beginPath(); ctx.arc(p[0] * 0.4, p[1] * 0.4, r.r * 0.16, 0, 6.283); ctx.fill(); }
    ctx.restore();
    if (r.hit > 0) { ctx.globalAlpha = r.hit * 0.4; P(r.poly, '#ffd0a0'); ctx.globalAlpha = 1; }
    ctx.restore();
  }
}

// ---------- mundo ----------
function drawWorld() {
  const sh = G.shake; G.cam.x += rand(-sh, sh) * 0.5; G.cam.y += rand(-sh, sh) * 0.5;
  drawBG();
  // anillos del circuito y contenedores
  gates.forEach((g, i) => {
    const x = SX(g.x), y = SY(g.y), cur = G.impl && G.impl.gi === i;
    if (i < (G.impl.gi || 0)) return;
    ctx.strokeStyle = cur ? '#ffd23a' : 'rgba(255,210,58,0.3)'; ctx.lineWidth = cur ? 2 : 1;
    ctx.beginPath(); ctx.arc(x, y, g.r, 0, 6.283); ctx.stroke();
    if (cur) { glow(GL.y, x, y, g.r * 1.3, 0.25 + Math.sin(G.t * 5) * 0.1); text(String(i + 1), x, y - 2, '#ffd23a', 1, 'center'); }
  });
  for (const p of pickups) {
    if (p.got) continue; const x = SX(p.x), y = SY(p.y);
    glow(GL.y, x, y, 16 + Math.sin(G.t * 4) * 3, 0.6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.a); R(-5, -4, 10, 8, '#c8a848'); R(-5, -1, 10, 2, '#6a5a2a'); ctx.restore();
  }
  // lo que vuela por debajo de las naves grandes queda tapado por ellas
  const ships = ents.filter(e => e.alive && e.kind === 'ship').sort((a, b) => a.z - b.z);
  for (const e of ships) if (e.z < -25) drawShip(e);
  for (const e of ents) if (e.alive && e.kind === 'cap') drawCap(e);
  drawRocks();
  // partículas de fondo (humo) y estelas
  for (const p of parts) { const x = SX(p.x), y = SY(p.y); if (x < 0 || y < 0 || x > W || y > H) continue; ctx.globalAlpha = clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.col; ctx.fillRect(x | 0, y | 0, p.size, p.size); }
  ctx.globalAlpha = 1;
  for (const t of torps) {
    const x = SX(t.x), y = SY(t.y); glow(GL[t.d.gl], x, y, 9, 0.9);
    ctx.save(); ctx.translate(x, y); ctx.rotate(t.a); R(-3, -1, 6, 2, '#fff'); ctx.restore();
  }
  for (const e of ships) if (e.z >= -25) drawShip(e);
  // láseres
  ctx.globalCompositeOperation = 'lighter';
  for (const s of shots) {
    const x = SX(s.x), y = SY(s.y); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
    const sp = Math.hypot(s.vx, s.vy), dx = s.vx / sp * s.len, dy = s.vy / sp * s.len;
    ctx.strokeStyle = s.col; ctx.lineWidth = s.w + 1.5; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = s.core; ctx.lineWidth = s.w; ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(x - dx * 0.8, y - dy * 0.8); ctx.lineTo(x, y); ctx.stroke();
  }
  for (const f of fx) {
    const x = SX(f.x), y = SY(f.y), k = f.life / f.max;
    if (f.type === 'glow') glow(f.g, x, y, f.r * (0.6 + 0.4 * k), k);
    else if (f.type === 'ring') { ctx.strokeStyle = f.col + (k * 0.8) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, f.r * (1 - k * k), 0, 6.283); ctx.stroke(); }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// ---------- HUD ----------
const sideCol = e => e.side === 0 ? '#5aa8ff' : '#ff4a3a';
function drawBrackets(x, y, r, col) {
  ctx.fillStyle = col; const k = 4;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const cx = Math.round(x + sx * r), cy = Math.round(y + sy * r); ctx.fillRect(sx < 0 ? cx : cx - k + 1, cy, k, 1); ctx.fillRect(cx, sy < 0 ? cy : cy - k + 1, 1, k); }
}
function edgeArrow(wx, wy, col, label) {
  const x = SX(wx), y = SY(wy), m = 14, bh = H - PANEL_H, cyc = bh / 2;
  if (x > m && y > m && x < W - m && y < bh - m) return false;
  const a = Math.atan2(y - cyc, x - W / 2), hw = W / 2 - m, hh = bh / 2 - m, k = Math.min(hw / Math.abs(Math.cos(a) || 1e-6), hh / Math.abs(Math.sin(a) || 1e-6));
  const ax = W / 2 + Math.cos(a) * k, ay = cyc + Math.sin(a) * k;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); P([[6, 0], [-3, -4], [-3, 4]], col); ctx.restore();
  const d = Math.round(Math.hypot(wx - player.x, wy - player.y) / 10);
  text((label ? label + ' ' : '') + d + 'M', clamp(ax - Math.cos(a) * 18, 20, W - 20), clamp(ay - Math.sin(a) * 12 - 2, 8, bh - 10), col, 1, 'center');
  return true;
}
function drawRadar(cx, cy, R0, inPanel) {
  const p = player, range = 2200, rot = -p.a - Math.PI / 2;
  ctx.fillStyle = 'rgba(2,8,20,0.78)'; ctx.beginPath(); ctx.arc(cx, cy, R0 + 2, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#1d3a5a'; ctx.lineWidth = 1; for (const k of [1, 0.5]) { ctx.beginPath(); ctx.arc(cx, cy, R0 * k, 0, 6.283); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(cx - R0, cy); ctx.lineTo(cx + R0, cy); ctx.moveTo(cx, cy - R0); ctx.lineTo(cx, cy + R0); ctx.stroke();
  // barrido
  const sw = (G.t * 2.2) % 6.283; ctx.fillStyle = 'rgba(90,170,255,0.12)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R0, sw, sw + 0.5); ctx.closePath(); ctx.fill();
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const blip = (wx, wy, col, s) => { const dx = (wx - p.x) / range * R0, dy = (wy - p.y) / range * R0; let x = dx * cr - dy * sr, y = dx * sr + dy * cr; const d = Math.hypot(x, y); if (d > R0) { x *= R0 / d; y *= R0 / d; ctx.globalAlpha = 0.5; } ctx.fillStyle = col; ctx.fillRect(Math.round(cx + x - s / 2), Math.round(cy + y - s / 2), s, s); ctx.globalAlpha = 1; };
  for (const r of rocks) if (Math.abs(r.x - p.x) < range && Math.abs(r.y - p.y) < range) blip(r.x, r.y, '#4a4640', r.r > 30 ? 2 : 1);
  for (const e of ents) if (e.alive && e !== p) { blip(e.x, e.y, e.kind === 'ship' && e.t.id === 'drone' ? '#ffb040' : sideCol(e), e.kind === 'cap' ? 4 : 2); if (e.kind === 'ship' && Math.abs(e.z - p.z) > 80) { const dx = (e.x - p.x) / range * R0, dy = (e.y - p.y) / range * R0, x = dx * cr - dy * sr, y = dx * sr + dy * cr; if (Math.hypot(x, y) < R0) { ctx.fillStyle = '#c8d0e0'; ctx.fillRect(Math.round(cx + x), Math.round(cy + y) + (e.z > p.z ? -3 : 2), 1, 1); } } }
  for (const t of torps) blip(t.x, t.y, '#ffffff', 1);
  for (const w of G.waypts) if (!w.ent) blip(w.x, w.y, w.col, 3);
  if (p.target && p.target.alive) { ctx.globalAlpha = (G.t * 4 | 0) % 2 ? 1 : 0.4; blip(p.target.x, p.target.y, '#ffd23a', 3); ctx.globalAlpha = 1; }
  P([[cx, cy - 4], [cx - 3, cy + 3], [cx + 3, cy + 3]], '#e8f0ff');
  if (!inPanel) text('RADAR', cx, cy + R0 + 4, '#5a7aa0', 1, 'center');
}
function drawMinimap(x0, y0, S, inPanel) {
  const p = player && player.alive ? player : G.spectate || player, range = 7000, k = S / (range * 2), cxw = p ? p.x : G.cam.x, cyw = p ? p.y : G.cam.y;
  box(x0, y0, S, S, 'rgba(2,8,20,0.8)', '#16223a');
  const mx = wx => x0 + S / 2 + (wx - cxw) * k, my = wy => y0 + S / 2 + (wy - cyw) * k;
  const inb = (x, y) => x >= x0 + 1 && y >= y0 + 1 && x < x0 + S - 1 && y < y0 + S - 1;
  // zona de asteroides de la misión
  if (G.field) { ctx.strokeStyle = 'rgba(160,140,110,0.4)'; ctx.beginPath(); ctx.arc(mx(G.field.x), my(G.field.y), G.field.r * k, 0, 6.283); ctx.stroke(); }
  ctx.save(); ctx.beginPath(); ctx.rect(x0 + 1, y0 + 1, S - 2, S - 2); ctx.clip();
  for (const g of gates) { const x = mx(g.x), y = my(g.y); if (g.i >= (G.impl.gi || 0)) { ctx.fillStyle = g.i === G.impl.gi ? '#ffd23a' : '#6a5a2a'; ctx.fillRect(x - 1, y - 1, 2, 2); } }
  for (const w of G.waypts) { const x = mx(w.x), y = my(w.y); ctx.strokeStyle = w.col; ctx.strokeRect(Math.round(x) - 2.5, Math.round(y) - 2.5, 5, 5); }
  for (const e of ents) {
    if (!e.alive) continue; const x = mx(e.x), y = my(e.y);
    if (e.kind === 'cap') { ctx.save(); ctx.translate(x, y); ctx.rotate(e.a); ctx.scale(k, k); P(e.c.poly, sideCol(e)); ctx.restore(); }
    else if (e !== player) { ctx.fillStyle = e.t.id === 'drone' ? '#ffb040' : sideCol(e); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
  }
  ctx.restore();
  if (player && player.alive) { ctx.save(); ctx.translate(mx(player.x), my(player.y)); ctx.rotate(player.a); P([[3, 0], [-2, -2], [-2, 2]], '#ffffff'); ctx.restore(); }
  // cuadro de la vista
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.strokeRect(Math.round(x0 + S / 2 - W / 2 * k) + 0.5, Math.round(y0 + S / 2 - H / 2 * k) + 0.5, Math.round(W * k), Math.round(H * k));
  text('N', x0 + S / 2, y0 + 2, '#5a7aa0', 1, 'center');
}
function drawCrosshair() {
  const p = player; if (!p || !p.alive) return;
  // punto de mira de los cañones: hacia donde apunta el morro ahora mismo
  const nd = 140, nx = SX(p.x + Math.cos(p.a) * nd), ny = SY(p.y + Math.sin(p.a) * nd);
  ctx.fillStyle = 'rgba(160,220,255,0.7)'; ctx.fillRect(nx - 3, ny, 2, 1); ctx.fillRect(nx + 2, ny, 2, 1); ctx.fillRect(nx, ny - 3, 1, 2); ctx.fillRect(nx, ny + 2, 1, 2);
  const t = p.target;
  if (t && t.alive) {
    const ap = aimPoint(t, p), x = SX(ap.x), y = SY(ap.y), r = t.kind === 'cap' ? (genAlive(t) ? 18 : 30) : t.t.r + 5;
    const col = p.locked ? '#ff4a3a' : '#ffd23a';
    if (!edgeArrow(t.x, t.y, col, 'BLANCO')) {
      drawBrackets(x, y, r + (1 - p.lock) * 10, col);
      if (p.lock > 0 && !p.locked) { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + p.lock * 6.283); ctx.stroke(); }
      if (p.locked) text('BLOCADO', x, y + r + 4, col, 1, 'center');
      // punto de anticipación para el láser
      if (t.kind === 'ship') { const lp = leadPoint(p, t, p.t.gun.spd), lx = SX(lp.x), ly = SY(lp.y); ctx.strokeStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(lx, ly - 3); ctx.lineTo(lx + 3, ly); ctx.lineTo(lx, ly + 3); ctx.lineTo(lx - 3, ly); ctx.closePath(); ctx.stroke(); }
    }
  }
  // mira del ratón
  const mx = Math.round(mouse.x), my = Math.round(mouse.y), hm = G.hitMark > 0;
  ctx.strokeStyle = hm ? '#ff6a4a' : '#7fe6ff'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(mx + 0.5, my + 0.5, 6, 0, 6.283); ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(mx - 10, my, 4, 1); ctx.fillRect(mx + 7, my, 4, 1); ctx.fillRect(mx, my - 10, 1, 4); ctx.fillRect(mx, my + 7, 1, 4); ctx.fillRect(mx, my, 1, 1);
}
function drawHUD(ck) {
  const p = player, F = FAC[G.fac];
  if (!ck) {
  // aliados/enemigos en pantalla: marcas y flechas a los objetivos
  for (const e of ents) if (e.alive && e.kind === 'ship' && e !== p && e.side === 1 && e !== (p && p.target)) { const x = SX(e.x), y = SY(e.y); if (x > 0 && y > 0 && x < W && y < H) drawBrackets(x, y, e.t.r + 3, 'rgba(255,74,58,0.55)'); }
  if (p) for (const w of G.waypts) { if (!edgeArrow(w.x, w.y, w.col, w.label) && w.label && !w.ent) text(w.label, SX(w.x), SY(w.y) - (gates.length ? 54 : 22), w.col, 1, 'center'); }
  if (p && p.alive) drawCrosshair();
  }
  // daño recibido: viñeta roja
  if (G.hurt > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.6); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,30,20,${G.hurt * 0.45})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  // radio (arriba a la izquierda), avisos y titulares
  let y = 6;
  for (const m of G.msgs) { const a = clamp(m.t, 0, 1); ctx.globalAlpha = a; if (m.who) { const w = text(m.who + ':', 6, y, '#ffd23a'); text(m.txt, 6 + w + 4, y, m.col); } else text(m.txt, 6, y, m.col); ctx.globalAlpha = 1; y += 8; }
  if (G.toast) text(G.toast.t, W / 2, H / 2 + 46, '#ffd23a', 1, 'center');
  if (G.banner) { const b = G.banner, a = clamp(b.t, 0, 1); ctx.globalAlpha = a; text(b.txt, W / 2, H * 0.24, b.col, 3, 'center'); if (b.sub) text(b.sub, W / 2, H * 0.24 + 20, '#e8ecff', 1, 'center'); ctx.globalAlpha = 1; }
  if (p && !p.alive) text('DERRIBADO', W / 2, H - PANEL_H - 22, '#ff4a3a', 2, 'center');
  drawPanel(ck);
}

// ---------- panel de mando (franja inferior) ----------
// NAVE · ARMAS · RADAR · MAPA · BLANCO · MISION: toda la información en una franja baja
const PANEL_H = 64;
const trunc = (s, n) => { s = norm(s); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '.' : s; };
function pbar(x, y, w, f, col, lab, labCol, val) {
  text(lab, x, y, labCol); bar(x + 14, y + 1, w - 14 - (val != null ? 15 : 0), 3, f, col, '#101a30');
  if (val != null) text(String(val), x + w, y, '#c8d0e0', 1, 'right', null);
}
function drawPanel(ck) {
  const p = player, F = FAC[G.fac], y0 = H - PANEL_H;
  ctx.fillStyle = 'rgba(3,6,14,0.93)'; ctx.fillRect(0, y0, W, PANEL_H);
  ctx.fillStyle = F.col; ctx.globalAlpha = 0.6; ctx.fillRect(0, y0, W, 1); ctx.globalAlpha = 1;
  ctx.fillStyle = '#16223a'; ctx.fillRect(0, y0 + 1, W, 1);
  // anchos: la misión se queda con lo que sobra; en pantallas estrechas se quita el mapa
  let wN = 112, wA = 84, wR = 62, wM = 62, wB = 114;
  let wO = W - wN - wA - wR - wM - wB; if (wO < 96 || !OPTS.mini) { wO += wM; wM = 0; }
  const sec = []; let x = 0;
  for (const w of [wN, wA, wR, wM, wB, wO]) { sec.push(x); x += w; }
  const sep = xx => { ctx.fillStyle = '#16223a'; ctx.fillRect(xx, y0 + 4, 1, PANEL_H - 8); };
  for (const k of [1, 2, 3, 4, 5]) if (!(k === 4 && !wM)) sep(sec[k]);
  const head = (xx, t) => text(t, xx + 5, y0 + 5, '#4a6a90');
  // --- NAVE
  let xx = sec[0] + 5, yy = y0 + 5;
  if (!p) return;
  text(trunc(p.t.name, 15), xx, yy, F.ui); text('X' + p.kills, sec[0] + wN - 5, yy, '#8a9ab0', 1, 'right'); yy += 9;
  if (!p.alive) { text('DERRIBADO', xx, yy + 8, '#ff4a3a'); if (alive(0).length && G.mode !== 'duel' && G.mode !== 'train') text('ENTER: OTRA NAVE', xx, yy + 18, '#ffd23a'); }
  else {
    const W1 = wN - 10, hf = p.hull / p.maxHull;
    if (p.t.shield) pbar(xx, yy, W1, p.shield / p.t.shield, '#5ab0ff', 'ES', '#7fd0ff', Math.round(p.shield)); else text('SIN ESCUDOS', xx, yy, '#3a4a60');
    yy += 8;
    pbar(xx, yy, W1, hf, hf > 0.5 ? '#7dff3a' : hf > 0.25 ? '#ffd23a' : (G.t * 4 | 0) % 2 ? '#ff4a3a' : '#802020', 'CA', '#c8d0e0', Math.round(p.hull)); yy += 8;
    pbar(xx, yy, W1, p.energy / 100, p.boost ? '#ffffff' : '#ffd23a', 'EN', '#ffe080', Math.round(p.energy)); yy += 9;
    const sp = Math.round(Math.hypot(p.vx, p.vy, p.vz)), zt = Math.round(p.z / 10), vz = Math.round(p.vz / 10);
    text('VEL ' + sp, xx, yy, p.boost ? '#ffffff' : '#8a9ab0'); if (p.boost) text('TURBO', sec[0] + wN - 5, yy, '#ffffff', 1, 'right'); yy += 8;
    text('ALT ' + (zt > 0 ? '+' : '') + zt, xx, yy, Math.abs(p.z) > ZMAX - 40 ? '#ff4a3a' : '#8a9ab0');
    text((vz > 0 ? '^' : vz < 0 ? 'V' : '=') + Math.abs(vz), xx + 50, yy, vz > 2 ? '#7dff3a' : vz < -2 ? '#ffd23a' : '#8a9ab0');
    bar(sec[0] + wN - 22, yy + 1, 17, 3, (p.z + ZMAX) / (ZMAX * 2), '#5ab0ff', '#101a30');
  }
  // --- ARMAS
  xx = sec[1] + 5; yy = y0 + 5; head(sec[1], 'ARMAS'); yy += 9;
  const g = p.t.gun, ready = p.cd <= 0 && p.energy >= g.cost;
  text('LASER X' + p.t.link, xx, yy, ready ? '#ff8a6a' : '#6a4a40'); C(sec[1] + wA - 8, yy + 2, 2, ready ? '#7dff3a' : '#3a3a3a'); yy += 9;
  const td = TORP[p.t.torp];
  if (td) {
    text(td.short + ' ' + p.torps, xx, yy, p.torps ? td.col : '#6a3a3a'); yy += 7;
    const per = Math.min(p.t.nt, 12), pw = Math.floor((wA - 10) / per);
    for (let i = 0; i < p.t.nt; i++) { const px = xx + (i % per) * pw, py = yy + (i >= per ? 4 : 0); R(px, py, pw - 2, 3, i < p.torps ? td.col : '#22283a'); if (i === p.torps) { ctx.fillStyle = td.col; ctx.globalAlpha = 0.6; ctx.fillRect(px, py, Math.round((pw - 2) * (p.torpR || 0)), 3); ctx.globalAlpha = 1; } }
    yy += p.t.nt > per ? 10 : 6;
  }
  text(p.locked ? 'BLOCADO' : p.lock > 0 ? 'BLOCANDO ' + Math.round(p.lock * 100) : 'SIN BLOCAJE', xx, yy, p.locked ? '#ff4a3a' : p.lock > 0 ? '#ffd23a' : '#4a5a70'); yy += 8;
  text('TONEL', xx, yy, (p.rollCd || 0) > 0 ? '#3a4a60' : '#7fd0ff'); if (G.wingOrders) text(({ attack: 'ATQ', cover: 'CUB', free: 'LIB' })[G.order], sec[1] + wA - 5, yy, '#8a9ab0', 1, 'right');
  // --- RADAR
  const rcx = sec[2] + wR / 2, rcy = y0 + PANEL_H / 2 + 1;
  drawRadar(rcx, rcy, 26, true);
  // --- MAPA
  if (wM) drawMinimap(sec[3] + 3, y0 + 4, wM - 6, true);
  // --- BLANCO
  xx = sec[4] + 5; yy = y0 + 5; head(sec[4], 'BLANCO'); yy += 9;
  const t = p.target, nB = Math.floor((wB - 10) / 4);
  if (t && t.alive) {
    const d = Math.round(dist(p, t) / 10), dz = Math.round((zOf(t) - p.z) / 10), hostile = isFoe(p, t);
    text(trunc(t.kind === 'cap' ? t.name : t.t.name, nB), xx, yy, hostile ? '#ffd23a' : '#7fd0ff'); yy += 8;
    text(d + 'M' + (Math.abs(dz) > 2 ? (dz > 0 ? ' ^' : ' V') + Math.abs(dz) : ''), xx, yy, '#c8d0e0');
    if (t.kind === 'ship' && t.ai && t.ai.tgt === p) text('TE ATACA', sec[4] + wB - 5, yy, (G.t * 3 | 0) % 2 ? '#ff4a3a' : '#802020', 1, 'right');
    yy += 8;
    if (t.kind === 'ship') {
      if (t.t.shield) pbar(xx, yy, wB - 10, t.shield / t.t.shield, '#5ab0ff', 'ES', '#7fd0ff'); else text('SIN ESCUDOS', xx, yy, '#3a4a60');
      yy += 8; pbar(xx, yy, wB - 10, t.hull / t.maxHull, '#ff6a3a', 'CA', '#c8d0e0'); yy += 8;
    } else {
      pbar(xx, yy, wB - 10, t.hull / t.max, '#ff6a3a', 'CA', '#c8d0e0'); yy += 8;
      if (t.gens.length) { const n = t.gens.filter(g => g.hp > 0).length; text('GENERADORES ' + n + '/' + t.gens.length, xx, yy, n ? '#7fd0ff' : '#6a7a8a'); }
      else text('TORRETAS ' + t.turrets.filter(q => q.hp > 0).length, xx, yy, '#8a9ab0');
      yy += 8;
    }
    bar(xx, yy + 1, wB - 10, 2, p.lock, p.locked ? '#ff4a3a' : '#ffd23a', '#101a30');
  } else { text('SIN BLANCO', xx, yy, '#4a5a70'); yy += 9; text('R  EN LA MIRA', xx, yy, '#4a6a90'); yy += 8; text('Q  SIGUIENTE', xx, yy, '#4a6a90'); yy += 8; text('E  QUIEN ATACA', xx, yy, '#4a6a90'); }
  // --- MISION
  xx = sec[5] + 5; yy = y0 + 5;
  const nO = Math.floor((wO - 10) / 4), tt = Math.round(G.time);
  text(trunc(G.mode === 'mission' ? MISSIONS[G.missionI].name : MODES[G.modeI].name, nO - 6), xx, yy, F.ui);
  text(Math.floor(tt / 60) + ':' + String(tt % 60).padStart(2, '0'), sec[5] + wO - 5, yy, '#8a9ab0', 1, 'right'); yy += 9;
  for (const o of G.objs) { if (!o || yy > H - 10) continue; text(trunc(o, nO), xx, yy, '#c8d0e0'); yy += 8; }
  if (yy <= H - 10) { const a = alive(0).length, e = alive(1).length; text('ALIADOS ' + a + ' · ENEMIGOS ' + e, xx, H - 10, '#4a6a90'); }
}
