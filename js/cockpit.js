'use strict';
// =====================================================================
//  Vista de cabina (V): el mundo 2D proyectado en perspectiva desde el
//  asiento del piloto. Todo vuela en el mismo plano; los ojos están un
//  poco por encima, así que se ven las naves en escorzo y las naves
//  capitales como bloques con cubierta y costados.
// =====================================================================

const CK = { fov: 1.3, fovs: [0.95, 1.3, 1.65, 2.0], big: 1.6, eh: 9, near: 4, far: 3200, sq: 0.42 };
let CKf = 1, CKh = 0;                       // distancia focal y línea del horizonte (por fotograma)
const ckStars = (() => { const r = mulberry(7), a = []; for (let i = 0; i < 420; i++) a.push({ a: r() * 6.283, y: r() * 2 - 1, b: r() }); return a; })();
const ckBodies = (() => { const r = mulberry(99), a = []; for (let i = 0; i < 4; i++) a.push({ a: r() * 6.283, y: -0.35 + r() * 0.5, r: 10 + r() * 34, seed: (r() * 1e6) | 0 }); return a; })();

function ckView(x, y) { const p = player, dx = x - p.x, dy = y - p.y, c = Math.cos(p.a), s = Math.sin(p.a); return { f: dx * c + dy * s, l: -dx * s + dy * c }; }
function ckProj(f, l, z = 0) { const s = CKf / f; return { x: W / 2 + l * s, y: CKh + (CK.eh - z) * s, s }; }
function ckPt(x, y, z = 0) { const v = ckView(x, y); if (v.f < CK.near) return null; const p = ckProj(v.f, v.l, z); p.f = v.f; return p; }
// recorta un polígono (en coordenadas de vista) contra el plano cercano
function ckClip(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ia = a.f >= CK.near, ib = b.f >= CK.near;
    if (ia) out.push(a);
    if (ia !== ib) { const t = (CK.near - a.f) / (b.f - a.f); out.push({ f: CK.near, l: a.l + (b.l - a.l) * t }); }
  }
  return out;
}
function ckPoly(vp, z, fill, stroke) {
  if (vp.length < 3) return;
  ctx.beginPath(); vp.forEach((v, i) => { const p = ckProj(v.f, v.l, z); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

// ---------- fondo: estrellas y astros fijos según el rumbo ----------
function ckBackground() {
  ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
  const a0 = player.a, half = Math.atan(W / 2 / CKf) + 0.05;
  for (const b of ckBodies) {
    const rel = wrap(b.a - a0); if (Math.abs(rel) > half + 0.4) continue;
    const x = W / 2 + Math.tan(clamp(rel, -1.4, 1.4)) * CKf, y = CKh + b.y * H * 0.5, r = Math.round(b.r);
    ctx.drawImage(planetSprite(b.seed, r), Math.round(x - r - 2), Math.round(y - r - 2));
  }
  ctx.globalCompositeOperation = 'lighter';
  glow([GL.p, GL.b][0], W / 2 + Math.tan(clamp(wrap(1.1 - a0), -1.4, 1.4)) * CKf, CKh - H * 0.15, H * 0.9, Math.abs(wrap(1.1 - a0)) < 1.6 ? 0.08 : 0);
  ctx.globalCompositeOperation = 'source-over';
  for (const s of ckStars) {
    const rel = wrap(s.a - a0); if (Math.abs(rel) > half) continue;
    ctx.globalAlpha = 0.35 + s.b * 0.65; ctx.fillStyle = s.b > 0.9 ? '#ffffff' : '#9aa0c0';
    ctx.fillRect(Math.round(W / 2 + Math.tan(rel) * CKf), Math.round(CKh + s.y * H * 0.62), 1, 1);
  }
  ctx.globalAlpha = 1;
  // polvo espacial cercano: da sensación de velocidad
  const C = 140, p = player;
  for (let cy = Math.floor((p.y - 700) / C); cy <= Math.floor((p.y + 700) / C); cy++) for (let cx = Math.floor((p.x - 700) / C); cx <= Math.floor((p.x + 700) / C); cx++) {
    const h = hash(cx, cy + 77); if (h > 0.5) continue;
    const q = ckPt(cx * C + hash(cx + 3, cy) * C, cy * C + hash(cx, cy + 5) * C, (hash(cx + 9, cy + 1) - 0.5) * 60);
    if (!q || q.f > 700) continue;
    ctx.globalAlpha = clamp(1 - q.f / 700, 0, 1) * 0.7; ctx.fillStyle = '#8a90a8'; const sz = q.f < 120 ? 2 : 1; ctx.fillRect(q.x | 0, q.y | 0, sz, sz);
  }
  ctx.globalAlpha = 1;
}

// ---------- objetos ----------
function ckDrawShip(e, q) {
  const s = clamp(q.s * CK.big, 0.05, 7);   // los cazas se dibujan algo más grandes para que se lean bien
  ctx.save(); ctx.translate(q.x, q.y); ctx.scale(s, s * CK.sq); ctx.rotate(e.a - player.a - Math.PI / 2);
  SHIP_DRAW[e.id](e.th);
  if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.flash * 0.7; C(0, 0, e.t.r, '#ff8040'); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  if (e.shFlash > 0) { ctx.globalAlpha = e.shFlash * 0.5; ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(q.x, q.y, (e.t.r + 4) * s, (e.t.r + 4) * s * CK.sq, 0, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
  // marca de bando cuando está lejos
  if (e.t.id !== 'drone' && s < 1.2) { ctx.fillStyle = e.side === 0 ? 'rgba(90,168,255,0.8)' : 'rgba(255,74,58,0.8)'; ctx.fillRect(q.x - 1, q.y - Math.max(6, e.t.r * s * 0.6) - 3, 3, 2); }
}
const CAP_H = { sd: 70, frig: 40, corv: 30, trans: 22, station: 60 };
const CAP_COL = { sd: ['#9ca2ac', '#6a707a', '#4a4e58'], frig: ['#d4d0c8', '#9a968e', '#6a665e'], corv: ['#e0dcd4', '#a8a49c', '#7a766e'], trans: ['#c8b898', '#9a8a6a', '#6a5a48'], station: ['#b8b0a0', '#8a8478', '#5a5448'] };
function ckDrawCap(c) {
  const hgt = CAP_H[c.id] || 30, col = c.fac === 'imp' && c.id !== 'sd' ? ['#9ca2ac', '#6a707a', '#4a4e58'] : CAP_COL[c.id];
  const vp = ckClip(c.c.poly.map(([lx, ly]) => { const w = L2W(c, lx, ly); return ckView(w.x, w.y); }));
  if (vp.length < 3) return;
  // costados (del más lejano al más cercano), luego la cubierta
  const edges = [];
  for (let i = 0; i < vp.length; i++) { const a = vp[i], b = vp[(i + 1) % vp.length]; edges.push({ a, b, f: (a.f + b.f) / 2 }); }
  edges.sort((x, y) => y.f - x.f);
  for (const e of edges) {
    if (e.a.f <= CK.near + 0.01 && e.b.f <= CK.near + 0.01) continue;
    const p1 = ckProj(e.a.f, e.a.l, 0), p2 = ckProj(e.b.f, e.b.l, 0), p3 = ckProj(e.b.f, e.b.l, -hgt), p4 = ckProj(e.a.f, e.a.l, -hgt);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y); ctx.closePath();
    ctx.fillStyle = col[2]; ctx.fill(); ctx.strokeStyle = col[1]; ctx.lineWidth = 1; ctx.stroke();
  }
  ckPoly(vp, 0, c.flash > 0 ? '#ffb080' : col[0], col[2]);
  // detalle: lomo central y luces de los motores
  const sp = [[c.c.poly[0][0] * 0.9, 0], [-c.R * 0.85, 0]].map(([lx, ly]) => { const w = L2W(c, lx, ly); return ckView(w.x, w.y); });
  const sc = ckClip([sp[0], sp[1], { f: sp[1].f + 0.01, l: sp[1].l + 0.01 }]);
  if (sc.length >= 2) { const a = ckProj(sc[0].f, sc[0].l, 0), b = ckProj(sc[1].f, sc[1].l, 0); ctx.strokeStyle = col[1]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (const g of c.gens) { const w = L2W(c, g.lx, g.ly), q = ckPt(w.x, w.y, 14); if (!q) continue; const r = clamp(14 * q.s, 1, 80); if (g.hp > 0) { C(q.x, q.y, r, '#cfd6e0'); glow(GL.b, q.x, q.y, r * 1.6, 0.5); } else C(q.x, q.y, r * 0.8, '#2a2422'); }
  for (const t of c.turrets) { if (t.hp <= 0) continue; const w = L2W(c, t.lx, t.ly), q = ckPt(w.x, w.y, 5); if (!q) continue; const r = clamp(4 * q.s, 1, 30); R(q.x - r, q.y - r, r * 2, r * 1.4, '#3a3e48'); }
  if (c.shFlash > 0 && genAlive(c)) { ctx.globalAlpha = c.shFlash * 0.25; ckPoly(vp, 0, '#7fd0ff'); ctx.globalAlpha = 1; }
}
function ckDrawRock(r, q) {
  const rad = r.r * q.s; if (rad < 0.6) { ctx.fillStyle = '#6a625a'; ctx.fillRect(q.x | 0, (q.y - rad) | 0, 1, 1); return; }
  const s = r.shade, y = q.y - rad * 0.4;
  ctx.save(); ctx.translate(q.x, y); ctx.scale(q.s, q.s); ctx.rotate(r.a);
  P(r.poly, `rgb(${88 * s | 0},${80 * s | 0},${72 * s | 0})`, '#2a2622');
  ctx.fillStyle = `rgba(${150 * s | 0},${140 * s | 0},${120 * s | 0},0.5)`; ctx.beginPath(); ctx.arc(-r.r * 0.25, -r.r * 0.25, r.r * 0.55, 0, 6.283); ctx.fill();
  if (r.hit > 0) { ctx.globalAlpha = r.hit * 0.4; P(r.poly, '#ffd0a0'); ctx.globalAlpha = 1; }
  ctx.restore();
}

// ---------- cabina (marco por bando) ----------
function ckFrame() {
  const imp = player.fac === 'imp';
  ctx.fillStyle = imp ? '#14161c' : '#1c1a18';
  if (imp) {
    // ventana octogonal del TIE con sus radios
    const cx = W / 2, cy = CKh - 4, r = Math.min(W * 0.62, H * 0.95);
    ctx.beginPath(); ctx.rect(0, 0, W, H);
    for (let i = 0; i <= 8; i++) { const a = i / 8 * 6.283 + Math.PI / 8, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.62; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.fill('evenodd');
    ctx.strokeStyle = '#2a2e38'; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + Math.PI / 8; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 16); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.62); ctx.stroke(); }
    ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, 26, 16, 0, 0, 6.283); ctx.stroke();
  } else {
    // montantes de la cubierta y morro del caza
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.07, 0); ctx.lineTo(W * 0.2, H * 0.8); ctx.lineTo(W * 0.15, H * 0.8); ctx.lineTo(0, H * 0.3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.93, 0); ctx.lineTo(W * 0.8, H * 0.8); ctx.lineTo(W * 0.85, H * 0.8); ctx.lineTo(W, H * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillRect(0, 0, W, 6);
    ctx.fillStyle = '#3a342c'; ctx.fillRect(W * 0.07, 6, W * 0.86, 1);
    if (player.t.id !== 'bwing') { P([[W / 2, H * 0.62], [W / 2 - 16, H * 0.82], [W / 2 + 16, H * 0.82]], '#b8b4ac', '#6a665e'); R(W / 2 - 1, H * 0.66, 2, H * 0.16, '#c83a2a'); }
  }
  // consola
  ctx.fillStyle = imp ? '#1a1c24' : '#24201c';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 70); ctx.lineTo(W * 0.3, H - 82); ctx.lineTo(W * 0.7, H - 82); ctx.lineTo(W, H - 70); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = imp ? '#2a2e38' : '#3a342c'; ctx.fillRect(W * 0.3, H - 82, W * 0.4, 2);
  // pilotos parpadeantes
  for (let i = 0; i < 6; i++) R(W * 0.36 + i * 8, H - 76, 3, 2, (G.t * 3 + i * 1.7) % 4 < 1 ? '#ff4a3a' : (i % 2 ? '#7dff3a' : '#3a4a3a'));
}

// ---------- HUD de cabina ----------
function ckMarker(x, y, col, label, wx, wy) {
  const d = Math.round(Math.hypot(wx - player.x, wy - player.y) / 10);
  ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.stroke();
  text((label ? label + ' ' : '') + d + 'M', x, y - 12, col, 1, 'center');
}
function ckEdge(wx, wy, col, label) {
  // flecha en el borde izquierdo o derecho hacia lo que queda fuera de la vista
  const rel = wrap(Math.atan2(wy - player.y, wx - player.x) - player.a), left = rel < 0, x = left ? 14 : W - 14, y = CKh - 30;
  ctx.save(); ctx.translate(x, y); if (left) ctx.scale(-1, 1); P([[6, 0], [-3, -5], [-3, 5]], col); ctx.restore();
  text((label ? label + ' ' : '') + Math.round(Math.hypot(wx - player.x, wy - player.y) / 10) + 'M', left ? 22 : W - 22, y - 3, col, 1, left ? 'left' : 'right');
}
function ckInView(q) { return q && q.x > 8 && q.x < W - 8; }
function ckHUD() {
  const p = player;
  // retícula fija: hacia donde disparan los cañones
  const cx = W / 2, cy = CKh + CK.eh * CKf / 400;
  ctx.strokeStyle = 'rgba(160,220,255,0.75)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx - 14, cy); ctx.lineTo(cx - 5, cy); ctx.moveTo(cx + 5, cy); ctx.lineTo(cx + 14, cy); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 4); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 10); ctx.stroke();
  ctx.fillStyle = 'rgba(160,220,255,0.5)'; for (let i = -5; i <= 5; i++) if (i) ctx.fillRect(Math.round(cx + i * 30), Math.round(CKh), 1, i % 5 ? 2 : 4);
  // enemigos: marcas
  for (const e of ents) if (e.alive && e.kind === 'ship' && e.side === 1 && e !== p.target) { const q = ckPt(e.x, e.y); if (ckInView(q) && q.f < 2500) drawBrackets(q.x, q.y, Math.max(5, e.t.r * q.s), 'rgba(255,74,58,0.55)'); }
  // objetivos
  for (const w of G.waypts) { if (w.ent && w.ent === p.target) continue; const q = ckPt(w.x, w.y); if (ckInView(q)) ckMarker(q.x, q.y, w.col, w.label, w.x, w.y); else ckEdge(w.x, w.y, w.col, w.label); }
  // blanco
  const t = p.target;
  if (t && t.alive) {
    const ap = aimPoint(t, p), q = ckPt(ap.x, ap.y, t.kind === 'cap' ? 14 : 0), col = p.locked ? '#ff4a3a' : '#ffd23a';
    if (ckInView(q)) {
      const r = Math.max(6, (t.kind === 'cap' ? 18 : t.t.r * CK.big) * q.s) + 3;
      drawBrackets(q.x, q.y, r + (1 - p.lock) * 10, col);
      if (p.lock > 0 && !p.locked) { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(q.x, q.y, r + 6, -Math.PI / 2, -Math.PI / 2 + p.lock * 6.283); ctx.stroke(); }
      text((p.locked ? 'BLOCADO ' : '') + Math.round(dist(p, t) / 10) + 'M', q.x, q.y + r + 4, col, 1, 'center');
      if (t.kind === 'ship') { const lp = leadPoint(p, t, p.t.gun.spd), lq = ckPt(lp.x, lp.y); if (lq) { ctx.strokeStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(lq.x, lq.y - 3); ctx.lineTo(lq.x + 3, lq.y); ctx.lineTo(lq.x, lq.y + 3); ctx.lineTo(lq.x - 3, lq.y); ctx.closePath(); ctx.stroke(); } }
    } else ckEdge(t.x, t.y, col, 'BLANCO');
  }
  // mando: el ratón marca hacia dónde giras
  const mx = Math.round(mouse.x), my = Math.round(clamp(mouse.y, 10, H - 90)), hm = G.hitMark > 0;
  ctx.strokeStyle = hm ? '#ff6a4a' : '#7fe6ff'; ctx.beginPath(); ctx.arc(mx + 0.5, my + 0.5, 4, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = 'rgba(127,230,255,0.25)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
}

function drawCockpit() {
  const p = player;
  CK.fov = CK.fovs[OPTS.fovI | 0] || 1.3; CKf = W / 2 / Math.tan(CK.fov / 2); CKh = Math.round(H * 0.44);
  ckBackground();
  // todo lo visible, ordenado de lejos a cerca
  const L = [];
  for (const e of ents) {
    if (!e.alive || e === p) continue;
    const v = ckView(e.x, e.y), rr = e.kind === 'cap' ? e.R : 30;
    if (v.f < -rr || v.f > (e.kind === 'cap' ? 6000 : CK.far) + rr) continue;
    L.push({ k: e.kind, e, f: e.kind === 'cap' ? Math.max(v.f + e.R * 0.3, 1) : v.f });
  }
  for (const r of rocks) { const v = ckView(r.x, r.y); if (v.f > CK.near && v.f < CK.far && Math.abs(v.l) < v.f * 1.3 + r.r) L.push({ k: 'rock', e: r, f: v.f }); }
  for (const g of gates) { if (g.i < (G.impl.gi || 0)) continue; const v = ckView(g.x, g.y); if (v.f > CK.near) L.push({ k: 'gate', e: g, f: v.f }); }
  for (const pk of pickups) { if (pk.got) continue; const v = ckView(pk.x, pk.y); if (v.f > CK.near) L.push({ k: 'pick', e: pk, f: v.f }); }
  for (const t of torps) { const v = ckView(t.x, t.y); if (v.f > CK.near) L.push({ k: 'torp', e: t, f: v.f }); }
  L.sort((a, b) => b.f - a.f);
  for (const o of L) {
    const e = o.e;
    if (o.k === 'cap') { ckDrawCap(e); continue; }
    const q = ckPt(e.x, e.y); if (!q || q.x < -200 || q.x > W + 200) continue;
    if (o.k === 'ship') ckDrawShip(e, q);
    else if (o.k === 'rock') ckDrawRock(e, q);
    else if (o.k === 'gate') { const r = e.r * q.s, cur = G.impl.gi === e.i; ctx.strokeStyle = cur ? '#ffd23a' : 'rgba(255,210,58,0.35)'; ctx.lineWidth = cur ? 2 : 1; ctx.beginPath(); ctx.ellipse(q.x, q.y - r * 0.2, r * 0.35, r, 0, 0, 6.283); ctx.stroke(); if (cur) text(String(e.i + 1), q.x, q.y - r * 1.2 - 8, '#ffd23a', 1, 'center'); }
    else if (o.k === 'pick') { glow(GL.y, q.x, q.y, clamp(16 * q.s, 3, 80), 0.7); R(q.x - 5 * q.s, q.y - 4 * q.s, 10 * q.s, 6 * q.s, '#c8a848'); }
    else if (o.k === 'torp') glow(GL[e.d.gl], q.x, q.y, clamp(9 * q.s, 2, 40), 0.95);
  }
  // partículas
  for (const pt of parts) { const v = ckView(pt.x, pt.y); if (v.f < CK.near || v.f > 1600) continue; const q = ckProj(v.f, v.l, 0); if (q.x < 0 || q.x > W) continue; ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1); ctx.fillStyle = pt.col; const s = clamp(pt.size * q.s, 1, 4); ctx.fillRect(q.x | 0, q.y | 0, s, s); }
  ctx.globalAlpha = 1;
  // láseres y destellos
  ctx.globalCompositeOperation = 'lighter';
  for (const s of shots) {
    const sp = Math.hypot(s.vx, s.vy), tx = s.x - s.vx / sp * s.len * 1.6, ty = s.y - s.vy / sp * s.len * 1.6;
    const a = ckView(s.x, s.y), b = ckView(tx, ty); if (a.f < CK.near && b.f < CK.near) continue;
    const cl = ckClip([a, b, { f: b.f + 0.001, l: b.l }]); if (cl.length < 2) continue;
    const p1 = ckProj(cl[0].f, cl[0].l, 0), p2 = ckProj(cl[1].f, cl[1].l, 0), w = clamp(s.w * (p1.s + p2.s) / 2, 1, 7);
    ctx.strokeStyle = s.col; ctx.lineWidth = w + 1.5; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    ctx.strokeStyle = s.core; ctx.lineWidth = w; ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  for (const f of fx) {
    const q = ckPt(f.x, f.y); if (!q) continue; const k = f.life / f.max;
    if (f.type === 'glow') glow(f.g, q.x, q.y, clamp(f.r * (0.6 + 0.4 * k) * q.s, 2, W), k);
    else if (f.type === 'ring') { ctx.strokeStyle = f.col + (k * 0.8) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(q.x, q.y, f.r * (1 - k * k) * q.s, f.r * (1 - k * k) * q.s * CK.sq, 0, 0, 6.283); ctx.stroke(); }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  // la cabina se mueve un poco con los giros y los impactos
  ckFrame();
  ckHUD();
}
