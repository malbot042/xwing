'use strict';
// =====================================================================
//  Dibujo: fondo del título, siluetas de los cazas (hangar),
//  HUD y panel de mando (radar, mapa, blanco, misión)
// =====================================================================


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
// ---------- HUD ----------
const sideCol = e => e.side === 0 ? '#5aa8ff' : '#ff4a3a';
function drawBrackets(x, y, r, col) {
  ctx.fillStyle = col; const k = 4;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const cx = Math.round(x + sx * r), cy = Math.round(y + sy * r); ctx.fillRect(sx < 0 ? cx : cx - k + 1, cy, k, 1); ctx.fillRect(cx, sy < 0 ? cy : cy - k + 1, 1, k); }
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
  text('N', x0 + S / 2, y0 + 2, '#5a7aa0', 1, 'center');
}
function drawHUD() {
  const p = player, F = FAC[G.fac];
  // daño recibido: viñeta roja
  if (G.hurt > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.6); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,30,20,${G.hurt * 0.45})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  // radio (arriba a la izquierda), avisos y titulares
  let y = 6;
  for (const m of G.msgs) { const a = clamp(m.t, 0, 1); ctx.globalAlpha = a; if (m.who) { const w = text(m.who + ':', 6, y, '#ffd23a'); text(m.txt, 6 + w + 4, y, m.col); } else text(m.txt, 6, y, m.col); ctx.globalAlpha = 1; y += 8; }
  if (G.toast) text(G.toast.t, W / 2, H / 2 + 46, '#ffd23a', 1, 'center');
  if (G.banner) { const b = G.banner, a = clamp(b.t, 0, 1); ctx.globalAlpha = a; text(b.txt, W / 2, H * 0.24, b.col, 3, 'center'); if (b.sub) text(b.sub, W / 2, H * 0.24 + 20, '#e8ecff', 1, 'center'); ctx.globalAlpha = 1; }
  if (p && !p.alive) text('DERRIBADO', W / 2, H - PANEL_H - 22, '#ff4a3a', 2, 'center');
  drawPanel();
}

// ---------- panel de mando (franja inferior) ----------
// salpicadero metálico con pantallas empotradas:
// NAVE (esquema, escudos, impactos) · SISTEMAS (velocidad, niveles, altitud) · ARMAS · RADAR · MAPA · BLANCO (monitor) · MISION
const PANEL_H = 70;
const trunc = (s, n) => { s = norm(s); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '.' : s; };
// pantalla empotrada con marco biselado
function pScreen(x, y, w, h) {
  ctx.fillStyle = '#323a46'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#06080c'; ctx.fillRect(x - 1, y - 1, w + 2, 1); ctx.fillRect(x - 1, y - 1, 1, h + 2);
  ctx.fillStyle = '#4a5464'; ctx.fillRect(x - 1, y + h, w + 2, 1); ctx.fillRect(x + w, y - 1, 1, h + 2);
  ctx.fillStyle = '#020508'; ctx.fillRect(x, y, w, h);
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(40,80,110,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
// cristal: líneas de barrido y reflejo
function pGlass(x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let yy = y + 1; yy < y + h; yy += 2) ctx.fillRect(x, yy, w, 1);
  ctx.fillStyle = 'rgba(200,230,255,0.035)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.5, y); ctx.lineTo(x + w * 0.3, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
}
const pLabel = (t, x, y, col = '#3e6080') => text(t, x, y, col, 1, 'left', null);
// barra de segmentos (horizontal)
function segBar(x, y, w, f, col, n = 0) {
  n = n || Math.max(4, Math.floor(w / 4)); const sw = w / n, on = Math.round(clamp(f, 0, 1) * n);
  for (let i = 0; i < n; i++) { ctx.fillStyle = i < on ? col : '#0e1824'; ctx.fillRect(Math.round(x + i * sw), y, Math.max(1, Math.round(sw) - 1), 3); }
}
// columna de segmentos (vertical), se llena de abajo arriba
function segCol(x, y, w, h, f, col, n = 10) {
  const sh = h / n, on = Math.round(clamp(f, 0, 1) * n);
  for (let i = 0; i < n; i++) { ctx.fillStyle = i < on ? col : '#0e1824'; ctx.fillRect(x, Math.round(y + h - (i + 1) * sh), w, Math.max(1, Math.round(sh) - 1)); }
}
const lvlCol = f => f > 0.5 ? '#7dff3a' : f > 0.25 ? '#ffd23a' : (G.t * 4 | 0) % 2 ? '#ff4a3a' : '#902818';
const sideName = a => Math.abs(a) < 0.785 ? 'PROA' : Math.abs(a) > 2.356 ? 'POPA' : a > 0 ? 'ESTRIBOR' : 'BABOR';
// holograma: la silueta de una nave en un lienzo aparte, teñida
const holoCv = [mk(96, 96), mk(96, 96)];
function holo(i, draw, tint, a) {
  const c = holoCv[i], x = c.getContext('2d'), sv = ctx;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, 96, 96);
  ctx = x; x.save(); x.translate(48, 48); draw(); x.restore(); ctx = sv;
  x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = tint; x.fillRect(0, 0, 96, 96);
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  return c;
}
// esquema de una nave (proa arriba) con su anillo de escudos, impactos recientes y marcas en el casco
// rot: giro extra (rumbo relativo del blanco); mono: color del monitor
function shipSchematic(e, cx, cy, size, rot, idx, mono) {
  const r = e.t.r, k = size / (r * 3.1), A = rot - Math.PI / 2, ca = Math.cos(A), sa = Math.sin(A);
  const L = (lx, ly) => ({ x: cx + (lx * ca - ly * sa) * k, y: cy + (lx * sa + ly * ca) * k });
  const hf = clamp(e.hull / e.maxHull, 0, 1);
  const tint = mono || (hf > 0.5 ? '#5ab0ff' : hf > 0.25 ? '#ffb040' : '#ff4a3a');
  const img = holo(idx, () => { ctx.rotate(A); ctx.scale(k, k); SHIP_DRAW[e.id](e.th || 0); }, tint, mono ? 0.75 : 0.18 + (1 - hf) * 0.5);
  ctx.drawImage(img, Math.round(cx - 48), Math.round(cy - 48));
  if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; glow(GL.o, cx, cy, r * k * 1.3, e.flash * 0.6); ctx.globalCompositeOperation = 'source-over'; }
  // anillo de escudos: 16 segmentos, más tenues cuanto más bajos
  const R0 = r * 1.4 * k, N = 16, sf = e.t.shield ? clamp(e.shield / e.t.shield, 0, 1) : 0, hits = (e.hits || []).filter(h => G.t - h.t < 0.9);
  for (let i = 0; i < N; i++) {
    const a0 = i / N * 6.283 + 0.06, a1 = (i + 1) / N * 6.283 - 0.06, am = (a0 + a1) / 2;
    let fl = 0; for (const h of hits) if (h.sh) { const sa2 = Math.atan2(Math.sin(h.a + A), Math.cos(h.a + A)), d = Math.abs(wrap(am - sa2)); if (d < 0.6) fl = Math.max(fl, (1 - d / 0.6) * (1 - (G.t - h.t) / 0.9)); }
    if (!e.t.shield) { if (i % 2) continue; ctx.strokeStyle = '#1a2430'; }
    else ctx.strokeStyle = fl > 0.05 ? `rgba(230,245,255,${0.5 + fl * 0.5})` : sf > 0.01 ? `rgba(110,190,255,${0.45 + sf * 0.55})` : '#1a2430';
    ctx.lineWidth = fl > 0.3 ? 2 : 1; ctx.beginPath(); ctx.arc(cx, cy, R0, a0, a1); ctx.stroke();
  }
  ctx.lineWidth = 1;
  // marcas en el casco (las recientes parpadean)
  for (const sc of e.scars || []) { const q = L(sc.x, sc.y), age = G.t - sc.t; ctx.fillStyle = age < 1.2 ? ((G.t * 10 | 0) % 2 ? '#ffffff' : '#ff8030') : 'rgba(255,70,40,0.75)'; ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, age < 1.2 ? 3 : 2, age < 1.2 ? 3 : 2); }
  // impactos en el casco sin escudo: flecha roja desde ese lado
  for (const h of hits) if (h.hull) { const sa2 = h.a + A, x = cx + Math.cos(sa2) * (R0 + 4), y = cy + Math.sin(sa2) * (R0 + 4); ctx.save(); ctx.translate(x, y); ctx.rotate(sa2 + Math.PI); ctx.globalAlpha = 1 - (G.t - h.t) / 0.9; P([[3, 0], [-2, -2.5], [-2, 2.5]], '#ff4a3a'); ctx.restore(); ctx.globalAlpha = 1; }
  return { k, L, hits };
}
// esquema de una nave capital (proa arriba)
function capSchematic(c, cx, cy, size, rot, idx, mono) {
  const k = size / (c.R * 2.05), A = rot - Math.PI / 2;
  const img = holo(idx, () => { ctx.rotate(A); ctx.scale(k, k); P(c.c.poly, 'rgba(150,156,166,0.3)', '#e0e6f0'); }, mono, 0.75);
  ctx.drawImage(img, Math.round(cx - 48), Math.round(cy - 48));
  const ca = Math.cos(A), sa = Math.sin(A), L = (lx, ly) => ({ x: cx + (lx * ca - ly * sa) * k, y: cy + (lx * sa + ly * ca) * k });
  for (const g of c.gens) { const q = L(g.lx, g.ly); ctx.strokeStyle = g.hp > 0 ? ((G.t * 3 | 0) % 2 ? '#7fe6ff' : '#4ab0d0') : '#5a2a1a'; ctx.beginPath(); ctx.arc(q.x, q.y, 2.5, 0, 6.283); ctx.stroke(); }
  for (const t of c.turrets) { const q = L(t.lx, t.ly); ctx.fillStyle = t.hp > 0 ? '#ffd23a' : '#3a2a1a'; ctx.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); }
  if (c.shFlash > 0 && genAlive(c)) { ctx.globalAlpha = c.shFlash * 0.6; ctx.strokeStyle = '#7fd0ff'; ctx.beginPath(); ctx.ellipse(cx, cy, size * 0.3, size * 0.5, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
  if (c.flash > 0) { ctx.globalCompositeOperation = 'lighter'; glow(GL.o, cx, cy, size * 0.4, c.flash * 0.5); ctx.globalCompositeOperation = 'source-over'; }
}
function panelLayout() {
  const narrow = W < 600, wide = W > 700;
  const w = { ship: narrow ? 78 : 92, sys: narrow ? 72 : 84, arm: narrow ? 58 : 70, rad: 60, map: 60, tgt: narrow ? 120 : wide ? 170 : 150 };
  let mis = W - 8 - (w.ship + w.sys + w.arm + w.rad + w.tgt) - 6 * 5, map = 0;
  if (OPTS.mini && mis - w.map - 6 >= 100) { map = w.map; mis -= w.map + 6; }
  const order = [['ship', w.ship], ['sys', w.sys], ['arm', w.arm], ['rad', w.rad], ['map', map], ['tgt', w.tgt], ['mis', mis]], L = {};
  let x = 5; for (const [k, ww] of order) { if (!ww) continue; L[k] = { x, w: ww }; x += ww + 6; }
  return L;
}
function drawPanel() {
  const p = player, F = FAC[G.fac], y0 = H - PANEL_H;
  // chapa del salpicadero
  const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, '#262d38'); g.addColorStop(0.1, '#1a2029'); g.addColorStop(1, '#0b0e13');
  ctx.fillStyle = g; ctx.fillRect(0, y0, W, PANEL_H);
  ctx.fillStyle = '#5a6474'; ctx.fillRect(0, y0, W, 1); ctx.fillStyle = '#0a0c10'; ctx.fillRect(0, y0 + 1, W, 1);
  ctx.fillStyle = F.col; ctx.globalAlpha = 0.5; ctx.fillRect(0, y0 + 2, W, 1); ctx.globalAlpha = 1;
  if (!p) return;
  const Ly = panelLayout(), sy = y0 + 7, sh = PANEL_H - 10;
  // remaches entre pantallas
  for (const k in Ly) { const xx = Ly[k].x + Ly[k].w + 3; if (xx > W - 4) continue; for (const yy of [y0 + 8, H - 6]) { C(xx, yy, 1.2, '#4a5464'); ctx.fillStyle = '#0a0c10'; ctx.fillRect(Math.round(xx), Math.round(yy), 1, 1); } }
  for (const k in Ly) pScreen(Ly[k].x, sy, Ly[k].w, sh);
  panelShip(p, Ly.ship.x, sy, Ly.ship.w, sh, F);
  panelSys(p, Ly.sys.x, sy, Ly.sys.w, sh);
  panelArms(p, Ly.arm.x, sy, Ly.arm.w, sh);
  const rr = Math.min(Ly.rad.w, sh) / 2 - 2; drawRadar(Ly.rad.x + Ly.rad.w / 2, sy + sh / 2, rr, true); pLabel('RAD', Ly.rad.x + 2, sy + 2);
  if (Ly.map) { const S = Math.min(Ly.map.w, sh); drawMinimap(Ly.map.x + (Ly.map.w - S) / 2, sy + (sh - S) / 2, S, true); }
  panelTarget(p, Ly.tgt.x, sy, Ly.tgt.w, sh);
  panelMission(Ly.mis.x, sy, Ly.mis.w, sh, F);
  for (const k in Ly) pGlass(Ly[k].x, sy, Ly[k].w, sh);
}
// --- NAVE: esquema con escudos e impactos
function panelShip(p, x, y, w, h, F) {
  text(trunc(p.t.name, Math.floor((w - 20) / 4)), x + 3, y + 2, F.ui, 1, 'left', null); text('X' + p.kills, x + w - 3, y + 2, '#6a7a90', 1, 'right', null);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y + 7, w, h - 14); ctx.clip();
  const sc = shipSchematic(p, x + w / 2, y + h / 2, h - 16, 0, 0, p.alive ? null : '#ff4a3a');
  // luces de los cañones: verde listo, blanco al disparar
  if (p.alive) for (let i = 0; i < p.t.guns.length; i++) { const [gx, gy] = p.t.guns[i], q = sc.L(gx, gy), f = G.t - ((p.gunT || [])[i] || -9); ctx.fillStyle = f < 0.08 ? '#ffffff' : p.cd <= 0 && p.energy >= p.t.gun.cost ? '#7dff3a' : '#2a4a2a'; ctx.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); if (f < 0.08) glow(GL[F.gl], q.x, q.y, 4, 0.8); }
  ctx.restore();
  if (!p.alive) { text('DERRIBADO', x + w / 2, y + h / 2 - 3, (G.t * 3 | 0) % 2 ? '#ff4a3a' : '#ffd23a', 1, 'center'); if (alive(0).filter(e => e !== p).length && G.mode !== 'duel' && G.mode !== 'train') text('ENTER: OTRA', x + w / 2, y + h - 7, '#ffd23a', 1, 'center', null); return; }
  // aviso del último impacto, o escudo y casco
  const last = sc.hits[sc.hits.length - 1];
  if (last && G.t - last.t < 0.9) text((last.hull ? 'CASCO ' : 'ESC. ') + sideName(last.a), x + w / 2, y + h - 7, last.hull ? '#ff4a3a' : '#bfe6ff', 1, 'center', null);
  else {
    const hf = p.hull / p.maxHull;
    text(p.t.shield ? 'ES ' + Math.round(p.shield / p.t.shield * 100) : 'SIN ES', x + 3, y + h - 7, p.t.shield ? '#7fd0ff' : '#3a4a60', 1, 'left', null);
    text('CA ' + Math.round(hf * 100), x + w - 3, y + h - 7, lvlCol(hf), 1, 'right', null);
  }
}
// --- SISTEMAS: velocímetro, niveles y altímetro
function panelSys(p, x, y, w, h) {
  if (!p.alive) { pLabel('SISTEMAS', x + 3, y + 2); text('SIN DATOS', x + w / 2, y + h / 2 - 2, '#3a4a60', 1, 'center', null); return; }
  // velocímetro de aguja
  const sp = Math.hypot(p.vx, p.vy, p.vz), max = p.t.spd * 1.7, gx = x + 17, gy = y + 21, R0 = 13, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
  ctx.strokeStyle = '#1a2a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gx, gy, R0, a0, a1); ctx.stroke();
  const f = clamp(sp / max, 0, 1); ctx.strokeStyle = p.boost ? '#ffffff' : '#5ab0ff'; ctx.beginPath(); ctx.arc(gx, gy, R0, a0, a0 + (a1 - a0) * f); ctx.stroke(); ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; ctx.fillStyle = '#4a6a8a'; ctx.fillRect(Math.round(gx + Math.cos(a) * (R0 - 4)), Math.round(gy + Math.sin(a) * (R0 - 4)), 1, 1); }
  const ac = a0 + (a1 - a0) * clamp(p.t.spd / max, 0, 1); ctx.fillStyle = '#ffd23a'; ctx.fillRect(Math.round(gx + Math.cos(ac) * (R0 + 3)), Math.round(gy + Math.sin(ac) * (R0 + 3)), 1, 1);   // crucero
  const an = a0 + (a1 - a0) * f; ctx.strokeStyle = '#ff8a3a'; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(an) * (R0 - 2), gy + Math.sin(an) * (R0 - 2)); ctx.stroke(); C(gx, gy, 1.5, '#8a9ab0');
  text(String(Math.round(sp)), gx, gy + 6, p.boost ? '#ffffff' : '#c8d0e0', 1, 'center', null);
  text(p.boost ? 'TURBO' : 'VEL', gx, y + 2, p.boost ? ((G.t * 6 | 0) % 2 ? '#ffffff' : '#ffd23a') : '#3e6080', 1, 'center', null);
  const zt = Math.round(p.z / 10), vz = Math.round(p.vz / 10);
  text('A' + (zt > 0 ? '+' : '') + zt, x + 3, y + h - 15, p.z > ZMAX - 40 || p.z < Math.max(-ZMAX + 40, floorBase() + 60) ? '#ff4a3a' : '#8a9ab0', 1, 'left', null);
  text((vz > 0 ? '^' : vz < 0 ? 'V' : '=') + Math.abs(vz), x + 3, y + h - 7, vz > 2 ? '#7dff3a' : vz < -2 ? '#ffd23a' : '#6a7a90', 1, 'left', null);
  // columnas: escudo, casco, energía
  const cx0 = x + 36, ch = h - 16, cols = [['E', p.t.shield ? p.shield / p.t.shield : 0, '#5ab0ff'], ['C', p.hull / p.maxHull, lvlCol(p.hull / p.maxHull)], ['N', p.energy / 100, p.boost ? '#ffffff' : '#ffd23a']];
  cols.forEach(([l, v, c], i) => { const xx = cx0 + i * 10; segCol(xx, y + 3, 6, ch, v, c); text(l, xx + 1, y + h - 8, '#4a6a8a', 1, 'left', null); });
  // altímetro: cinta con techo y fondo en rojo
  const tx = x + w - 9, th = h - 6, ty = y + 3;
  ctx.fillStyle = '#0e1824'; ctx.fillRect(tx, ty, 5, th);
  const zz = z => ty + th / 2 - z / (ZMAX + 90) * th / 2;
  ctx.fillStyle = 'rgba(255,74,58,0.5)'; ctx.fillRect(tx, ty, 5, Math.round(zz(ZMAX - 40) - ty)); const lo = Math.max(-ZMAX + 40, floorBase() + 60); ctx.fillRect(tx, Math.round(zz(lo)), 5, Math.round(ty + th - zz(lo)));
  for (let i = -3; i <= 3; i++) { ctx.fillStyle = i ? '#2a3a4a' : '#4a6a8a'; ctx.fillRect(tx, Math.round(zz(i * 120)), i ? 2 : 5, 1); }
  const my = Math.round(clamp(zz(p.z), ty, ty + th - 1)); P([[tx - 1, my], [tx - 5, my - 3], [tx - 5, my + 3]], '#7fe6ff'); ctx.fillStyle = '#7fe6ff'; ctx.fillRect(tx, my, 5, 1);
  const t = p.target; if (t && t.alive) { const ty2 = Math.round(clamp(zz(zOf(t)), ty, ty + th - 1)); ctx.fillStyle = '#ffd23a'; ctx.fillRect(tx + 1, ty2 - 1, 3, 3); }
}
// --- ARMAS: condensadores del láser, lanzador de torpedos y tonel
function panelArms(p, x, y, w, h) {
  pLabel('LASER X' + p.t.link, x + 3, y + 2);
  if (!p.alive) return;
  const g = p.t.gun, n = p.t.guns.length, cw = Math.min(8, Math.floor((w - 8) / n)), ready = p.energy >= g.cost;
  for (let i = 0; i < n; i++) {
    const xx = x + 4 + i * cw, f = G.t - ((p.gunT || [])[i] || -9), ch = clamp(1 - p.cd / g.cd, 0, 1);
    segCol(xx, y + 9, cw - 3, 10, ready ? ch : 0, f < 0.1 ? '#ffffff' : ready && ch >= 1 ? '#ff8a6a' : '#8a3a2a', 5);
  }
  const td = TORP[p.t.torp];
  if (td) {
    text(td.short + ' ' + p.torps, x + 3, y + 22, p.torps ? td.col : '#6a3a3a', 1, 'left', null);
    // tubos: torpedos cargados y el que se está recargando
    const per = Math.min(p.t.nt, Math.floor((w - 6) / 5)), rows = Math.ceil(p.t.nt / per);
    for (let i = 0; i < p.t.nt; i++) {
      const xx = x + 4 + (i % per) * 5, yy = y + 29 + Math.floor(i / per) * 10, th = rows > 1 ? 8 : 12;
      ctx.fillStyle = '#0e1824'; ctx.fillRect(xx, yy, 3, th);
      if (i < p.torps) { ctx.fillStyle = td.col; ctx.fillRect(xx, yy + 1, 3, th - 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(xx + 1, yy, 1, 1); }
      else if (i === p.torps) { const fh = Math.round((th - 1) * (p.torpR || 0)); ctx.fillStyle = td.col; ctx.globalAlpha = 0.55; ctx.fillRect(xx, yy + th - fh, 3, fh); ctx.globalAlpha = 1; }
    }
  } else text('SIN TUBOS', x + 3, y + 22, '#3a4a60', 1, 'left', null);
  const rc = (p.rollCd || 0) > 0;
  C(x + 5, y + h - 5, 1.5, rc ? '#2a3a4a' : '#7fd0ff'); text('TONEL', x + 9, y + h - 7, rc ? '#3a4a60' : '#7fd0ff', 1, 'left', null);
  if (G.wingOrders) text(({ attack: 'ATQ', cover: 'CUB', free: 'LIB' })[G.order], x + w - 3, y + h - 7, '#8a9ab0', 1, 'right', null);
}
// --- BLANCO: monitor con la imagen del blanco y sus datos
function panelTarget(p, x, y, w, h) {
  const mw = Math.min(h, Math.floor(w * 0.42)), t = p.target, ix = x + mw + 4, iw = w - mw - 6, nc = Math.floor(iw / 4);
  ctx.fillStyle = '#0c1a12'; ctx.fillRect(x + mw + 1, y + 2, 1, h - 4);
  const mc = x + mw / 2, my = y + h / 2;
  if (t && t.alive) {
    const hostile = isFoe(p, t), mono = hostile ? '#ffb040' : '#60c0ff';
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, mw, h); ctx.clip();
    // rejilla del monitor
    ctx.fillStyle = 'rgba(80,255,140,0.06)'; for (let i = 6; i < mw; i += 8) ctx.fillRect(x + i, y, 1, h); for (let i = 6; i < h; i += 8) ctx.fillRect(x, y + i, mw, 1);
    if (t.kind === 'ship') shipSchematic(t, mc, my, mw - 10, wrap(t.a - p.a), 1, mono);
    else capSchematic(t, mc, my, mw - 6, wrap(t.a - p.a), 1, mono);
    ctx.restore();
    drawBrackets(mc, my, mw / 2 - 4, p.locked ? '#ff4a3a' : 'rgba(120,255,160,0.5)');
    if (p.lock > 0 && !p.locked) { ctx.strokeStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(mc, my, mw / 2 - 6, -Math.PI / 2, -Math.PI / 2 + p.lock * 6.283); ctx.stroke(); }
    // datos
    let yy = y + 2;
    text(trunc(t.kind === 'cap' ? t.name : t.t.name, nc), ix, yy, hostile ? '#ffd23a' : '#7fd0ff', 1, 'left', null); yy += 7;
    pLabel(trunc(t.kind === 'cap' ? 'NAVE CAPITAL' : t.t.role, nc), ix, yy); yy += 8;
    const d = Math.round(dist(p, t) / 10), dz = Math.round((zOf(t) - p.z) / 10);
    text(d + 'M', ix, yy, '#c8d0e0', 1, 'left', null); if (Math.abs(dz) > 2) text((dz > 0 ? '^' : 'V') + Math.abs(dz), ix + iw - 2, yy, '#8a9ab0', 1, 'right', null); yy += 8;
    if (t.kind === 'ship') {
      pLabel('ES', ix, yy); if (t.t.shield) segBar(ix + 10, yy + 1, iw - 12, t.shield / t.t.shield, '#5ab0ff'); else pLabel('--', ix + 10, yy, '#2a3a4a'); yy += 7;
      pLabel('CA', ix, yy); segBar(ix + 10, yy + 1, iw - 12, t.hull / t.maxHull, lvlCol(t.hull / t.maxHull)); yy += 8;
      if (t.ai && t.ai.tgt === p) text('TE ATACA', ix, yy, (G.t * 3 | 0) % 2 ? '#ff4a3a' : '#802020', 1, 'left', null);
      else if (t.hits && t.hits.length && G.t - t.hits[t.hits.length - 1].t < 0.8) text('IMPACTO', ix, yy, '#7dff3a', 1, 'left', null);
    } else {
      pLabel('CA', ix, yy); segBar(ix + 10, yy + 1, iw - 12, t.hull / t.max, lvlCol(t.hull / t.max)); yy += 7;
      if (t.gens.length) { const n = t.gens.filter(q => q.hp > 0).length; text('GEN ' + n + '/' + t.gens.length + (n ? '' : ' ABAJO'), ix, yy, n ? '#7fd0ff' : '#7dff3a', 1, 'left', null); }
      else text('TORRETAS ' + t.turrets.filter(q => q.hp > 0).length, ix, yy, '#8a9ab0', 1, 'left', null);
      yy += 8;
    }
    text(p.locked ? 'BLOCADO' : p.lock > 0 ? 'BLOCANDO' : 'SIN BLOCAJE', ix, y + h - 7, p.locked ? ((G.t * 4 | 0) % 2 ? '#ff4a3a' : '#ffd23a') : p.lock > 0 ? '#ffd23a' : '#3e6080', 1, 'left', null);
  } else {
    // sin señal: nieve
    const rng = mulberry((G.t * 20 | 0) + 1); ctx.fillStyle = 'rgba(120,255,160,0.25)';
    for (let i = 0; i < mw * h / 14; i++) ctx.fillRect(x + (rng() * mw | 0), y + (rng() * h | 0), 1, 1);
    text('SIN SEÑAL', mc, my - 2, '#3e8060', 1, 'center', null);
    let yy = y + 2; pLabel('BLANCO', ix, yy); yy += 10;
    for (const [k2, d2] of [['R', 'EN LA MIRA'], ['Q', 'SIGUIENTE'], ['E', 'QUIEN ATACA']]) { text(k2, ix, yy, '#ffd23a', 1, 'left', null); text(trunc(d2, nc - 2), ix + 8, yy, '#4a6a90', 1, 'left', null); yy += 8; }
  }
}
// --- MISION: nombre, reloj, objetivos y fuerzas
function panelMission(x, y, w, h, F) {
  const nO = Math.floor((w - 6) / 4), tt = Math.round(G.time);
  text(trunc(G.mode === 'mission' ? MISSIONS[G.missionI].name : MODES[G.modeI].name, nO - 6), x + 3, y + 2, F.ui, 1, 'left', null);
  text(Math.floor(tt / 60) + ':' + String(tt % 60).padStart(2, '0'), x + w - 3, y + 2, '#8a9ab0', 1, 'right', null);
  let yy = y + 10;
  for (const o of G.objs) { if (!o || yy > y + h - 16) continue; text(trunc(o, nO), x + 3, yy, '#c8d0e0', 1, 'left', null); yy += 7; }
  // fuerzas: un piloto por cuadradito
  const a = alive(0).length, e = alive(1).length, bx = x + 3, by = y + h - 6;
  for (let i = 0; i < Math.min(a, 12); i++) R(bx + i * 4, by, 3, 3, '#5aa8ff');
  for (let i = 0; i < Math.min(e, 12); i++) R(x + w - 6 - i * 4, by, 3, 3, '#ff4a3a');
  text(a + ' VS ' + e, x + w / 2, by - 1, '#4a6a90', 1, 'center', null);
}
