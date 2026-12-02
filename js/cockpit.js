'use strict';
// =====================================================================
//  Vista trasera: el combate en 3D visto desde detrás de la nave.
//  La cámara la sigue con un poco de retraso; el ratón pilota y apunta,
//  W/S dan gas y A/D voltean.
// =====================================================================

const CK = { fov: 1.3, fovs: [0.95, 1.3, 1.65, 2.0], big: 1.6, eh: 0, near: 4, far: 3400, back: 115, up: 27, tilt: -0.11 };
// cámara de persecución: posición, rumbo y cabeceo (siguen a la nave con retraso)
const CAM = { x: 0, y: 0, z: 0, a: 0, p: 0, ok: false };
let CKf = 1, CKh = 0, CKr = 0, CKrc = 1, CKrs = 0;   // focal, horizonte de pantalla, alabeo
const ckStars = (() => { const r = mulberry(7), a = []; for (let i = 0; i < 600; i++) a.push({ a: r() * 6.283, e: Math.asin(r() * 2 - 1) * 0.9, b: r() }); return a; })();
const ckBodies = (() => { const r = mulberry(99), a = []; for (let i = 0; i < 4; i++) a.push({ a: r() * 6.283, e: -0.25 + r() * 0.6, r: 10 + r() * 34, seed: (r() * 1e6) | 0 }); return a; })();

// mundo → vista: f hacia delante, l a la derecha, u hacia arriba (con el cabeceo de la nave)
// la nave que sigue la cámara: la tuya o, si has caído, el compañero que observas
const viewShip = () => player && player.alive ? player : G.spectate && G.spectate.alive ? G.spectate : player;
function updateChase(dt) {
  const p = viewShip(); if (!p) { CAM.ok = false; return; }
  if (!p.alive && CAM.ok) return;   // sin nadie a quien seguir, la cámara se queda donde cayó la nave
  if (!CAM.ok) { CAM.a = p.a; CAM.p = p.pitch; CAM.r = p.roll || 0; CAM.ok = true; }
  const k = 1 - Math.exp(-3.5 * dt);
  CAM.a = wrap(CAM.a + wrap(p.a - CAM.a) * k); CAM.p += (p.pitch - CAM.p) * k; CAM.r = (CAM.r || 0) + ((p.roll || 0) - (CAM.r || 0)) * (1 - Math.exp(-6 * dt));
  const cp = Math.cos(CAM.p), fx = Math.cos(CAM.a) * cp, fy = Math.sin(CAM.a) * cp, fz = Math.sin(CAM.p);
  CAM.x = p.x - fx * CK.back; CAM.y = p.y - fy * CK.back; CAM.z = p.z - fz * CK.back + CK.up;
  CAM.vp = CAM.p - Math.atan2(CK.up, CK.back + 900);   // mira al punto que tiene el morro delante: la nave queda abajo y el morro en el centro
}
function ckView(x, y, z = 0) {
  const dx = x - CAM.x, dy = y - CAM.y, dz = z - CAM.z, c = Math.cos(CAM.a), s = Math.sin(CAM.a);
  const f0 = dx * c + dy * s, l = -dx * s + dy * c, cp = Math.cos(CAM.vp), sp = Math.sin(CAM.vp);
  return { f: f0 * cp + dz * sp, l, u: -f0 * sp + dz * cp };
}
// vista → pantalla, con el alabeo aplicado
function ckRot(x, y) { return { x: W / 2 + x * CKrc - y * CKrs, y: CKh + x * CKrs + y * CKrc }; }
function ckProj(v) { const s = CKf / v.f, q = ckRot(v.l * s, -v.u * s); q.s = s; return q; }
function ckPt(x, y, z = 0) { const v = ckView(x, y, z); if (v.f < CK.near) return null; const q = ckProj(v); q.f = v.f; return q; }
function ckClip(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ia = a.f >= CK.near, ib = b.f >= CK.near;
    if (ia) out.push(a);
    if (ia !== ib) { const t = (CK.near - a.f) / (b.f - a.f); out.push({ f: CK.near, l: a.l + (b.l - a.l) * t, u: a.u + (b.u - a.u) * t }); }
  }
  return out;
}
function ckFace(pts, fill, stroke) {
  const vp = ckClip(pts); if (vp.length < 3) return;
  ctx.beginPath(); vp.forEach((v, i) => { const q = ckProj(v); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}
// posición en pantalla de un astro a distancia infinita (rumbo y elevación)
function ckSky(az, el) {
  const ra = wrap(az - CAM.a);   // sin descartar por rumbo: en un rizo la cámara mira hacia atrás
  const f0 = Math.cos(ra) * Math.cos(el), l = Math.sin(ra) * Math.cos(el), dz = Math.sin(el), cp = Math.cos(CAM.vp), sp = Math.sin(CAM.vp);
  const f = f0 * cp + dz * sp, u = -f0 * sp + dz * cp; if (f < 0.05) return null;
  return ckRot(l / f * CKf, -u / f * CKf);
}

// ---------- astros ----------
// cada tipo se pinta una vez por tamaño en un lienzo aparte (con su luz y su atmósfera)
const bodyCache = new Map();
function bodySprite(b, r) {
  r = Math.max(4, Math.round(r / 3) * 3);
  const key = b.type + ':' + r + ':' + b.seed; if (bodyCache.has(key)) return bodyCache.get(key);
  if (bodyCache.size > 40) bodyCache.clear();
  const S = r * 2 + 8, c = mk(S, S), x = c.getContext('2d'), rng = mulberry(b.seed * 977 + 13), o = S / 2;
  const blob = (px, py, rx, ry, col, a, rot = 0) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); x.ellipse(px, py, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, 6.283); x.fill(); x.globalAlpha = 1; };
  x.save(); x.beginPath(); x.arc(o, o, r, 0, 6.283); x.clip();
  if (b.type === 'gas') {
    // bandas onduladas y remolinos
    const pal = b.pal; x.fillStyle = pal[0]; x.fillRect(0, 0, S, S);
    let y = o - r; while (y < o + r) { const h = r * (0.04 + rng() * 0.12), col = pal[(rng() * pal.length) | 0]; x.fillStyle = col; x.globalAlpha = 0.7; x.beginPath(); x.moveTo(0, y); for (let k = 0; k <= 12; k++) x.lineTo(k / 12 * S, y + Math.sin(k * 1.3 + rng() * 2) * h * 0.25); x.lineTo(S, y + h); x.lineTo(0, y + h); x.fill(); y += h; }
    x.globalAlpha = 1;
    for (let i = 0; i < 40; i++) blob(o + (rng() - 0.5) * 2 * r, o + (rng() - 0.5) * 2 * r, r * (0.05 + rng() * 0.15), r * (0.01 + rng() * 0.03), pal[(rng() * pal.length) | 0], 0.5);
    blob(o + r * 0.25, o + r * 0.3, r * 0.14, r * 0.07, pal[2], 0.8); blob(o + r * 0.25, o + r * 0.3, r * 0.08, r * 0.035, pal[3], 0.7);
  } else if (b.type === 'desert') {
    x.fillStyle = '#d8b07a'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) blob(o + (rng() - 0.5) * 2 * r, o + (rng() - 0.5) * 2 * r, r * (0.04 + rng() * 0.2), r * (0.02 + rng() * 0.1), rng() < 0.5 ? '#b88a56' : '#ecc898', 0.45, rng() * 3);
    for (let i = 0; i < 14; i++) { const px = o + (rng() - 0.5) * 1.6 * r, py = o + (rng() - 0.5) * 1.6 * r, rr = r * (0.01 + rng() * 0.04); blob(px, py, rr, rr, '#9a7446', 0.6); blob(px - rr * 0.2, py - rr * 0.2, rr * 0.7, rr * 0.7, '#e8c898', 0.5); }
  } else if (b.type === 'ice') {
    x.fillStyle = '#dfe8f2'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) blob(o + (rng() - 0.5) * 2 * r, o + (rng() - 0.5) * 2 * r, r * (0.03 + rng() * 0.18), r * (0.02 + rng() * 0.08), rng() < 0.6 ? '#a8bcd4' : '#ffffff', 0.5, rng() * 3);
    x.strokeStyle = 'rgba(120,150,190,0.5)'; x.lineWidth = Math.max(1, r / 120);
    for (let i = 0; i < 18; i++) { let px = o + (rng() - 0.5) * 2 * r, py = o + (rng() - 0.5) * 2 * r; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (rng() - 0.5) * r * 0.25; py += (rng() - 0.5) * r * 0.25; x.lineTo(px, py); } x.stroke(); }
  } else if (b.type === 'forest') {
    x.fillStyle = '#3c6a3a'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 80; i++) blob(o + (rng() - 0.5) * 2 * r, o + (rng() - 0.5) * 2 * r, r * (0.04 + rng() * 0.2), r * (0.03 + rng() * 0.12), rng() < 0.5 ? '#2a4e2c' : '#5a8a4a', 0.5, rng() * 3);
    for (let i = 0; i < 6; i++) blob(o + (rng() - 0.5) * 1.6 * r, o + (rng() - 0.5) * 1.6 * r, r * (0.05 + rng() * 0.08), r * (0.04 + rng() * 0.06), '#5a7a9a', 0.6);
    for (let i = 0; i < 30; i++) blob(o + (rng() - 0.5) * 2 * r, o + (rng() - 0.5) * 2 * r, r * (0.06 + rng() * 0.2), r * (0.01 + rng() * 0.03), '#ffffff', 0.45, rng() - 0.5);
  } else if (b.type === 'moon') {
    x.fillStyle = '#a8a49c'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 20; i++) { const px = o + (rng() - 0.5) * 1.8 * r, py = o + (rng() - 0.5) * 1.8 * r, rr = r * (0.05 + rng() * 0.15); blob(px, py, rr, rr, '#7a766e', 0.6); }
  } else if (b.type === 'ds2' || b.type === 'ds') {
    // estación de combate: esfera gris con paneles, zanja ecuatorial y el plato del superláser
    x.fillStyle = '#8c9098'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 160; i++) { const px = o + (rng() - 0.5) * 2 * r, py = o + (rng() - 0.5) * 2 * r, w = r * (0.02 + rng() * 0.06); x.fillStyle = rng() < 0.5 ? '#787c84' : '#a0a4ac'; x.globalAlpha = 0.6; x.fillRect(px, py, w, w * 0.5); }
    x.globalAlpha = 1; x.fillStyle = '#3a3c42'; x.fillRect(0, o - r * 0.012, S, Math.max(1, r * 0.025));
    const dx = o + r * 0.32, dy = o - r * 0.38, dr = r * 0.24; blob(dx, dy, dr, dr, '#62666e', 1); blob(dx + dr * 0.15, dy + dr * 0.15, dr * 0.75, dr * 0.75, '#7a7e86', 1); blob(dx, dy, dr * 0.12, dr * 0.12, '#3a3c42', 1);
    if (b.type === 'ds2') {
      // a medio construir: media esfera es solo el armazón
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(o - r * 1.1, o + r * 0.1); for (let k = 0; k <= 10; k++) x.lineTo(o - r + k / 10 * 2 * r, o + r * 0.1 + Math.sin(k * 2.1) * r * 0.08); x.lineTo(o + r * 1.1, o + r * 1.1); x.lineTo(o - r * 1.1, o + r * 1.1); x.fill(); x.globalCompositeOperation = 'source-over';
      x.strokeStyle = 'rgba(150,156,166,0.7)'; x.lineWidth = Math.max(1, r / 60);
      for (let k = 1; k < 6; k++) { x.beginPath(); x.ellipse(o, o, r * k / 6 * 1.0, r, 0, 0, 3.1416); x.stroke(); }
      for (let k = 1; k < 5; k++) { const yy = o + k / 5 * r, ww = Math.sqrt(Math.max(0, r * r - (yy - o) * (yy - o))); x.beginPath(); x.moveTo(o - ww, yy); x.lineTo(o + ww, yy); x.stroke(); }
    }
  }
  // luz: un lado iluminado y el otro en sombra
  const g = x.createRadialGradient(o - r * 0.45, o - r * 0.4, r * 0.1, o, o, r * 1.3);
  g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,10,0.88)');
  x.fillStyle = g; x.fillRect(0, 0, S, S); x.restore();
  // atmósfera: borde brillante
  const atm = { gas: 'rgba(255,200,140,0.5)', ice: 'rgba(190,220,255,0.6)', forest: 'rgba(160,210,255,0.5)', desert: 'rgba(255,220,170,0.45)' }[b.type];
  if (atm) { x.strokeStyle = atm; x.lineWidth = Math.max(1, r / 40); x.beginPath(); x.arc(o, o, r, 2.4, 5.6); x.stroke(); }
  bodyCache.set(key, c); return c;
}
function ckBodies2(sc) {
  const list = sc.bodies === 'default' ? ckBodies.map(b => ({ type: 'gas', a: b.a, e: b.e, r: b.r / 420, pal: ['#6a5a8a', '#8a7aa8', '#4a3a6a', '#a898c0', '#5a4a7a'], seed: b.seed % 997 })) : sc.bodies;
  for (const b of list) {
    const q = ckSky(b.a + (G.skyA || 0), b.e); if (!q) continue;
    const r = Math.min(b.r * CKf, 900); if (q.x < -r * 1.2 || q.x > W + r * 1.2 || q.y < -r * 1.2 || q.y > H + r * 1.2) continue;
    const img = bodySprite(b, r); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(CKr); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
  }
}
function ckSun(su, sky) {
  if (!su) return; const q = ckSky(su.a + (G.skyA || 0), su.e); if (!q) return;
  ctx.globalCompositeOperation = 'lighter'; const g = GL.w; glow(GL.y, q.x, q.y, H * (sky ? 0.5 : 0.35), 0.35); glow(g, q.x, q.y, 14, 1); ctx.globalCompositeOperation = 'source-over';
  C(q.x, q.y, 5, `rgb(${su.col})`);
}

// ---------- cielo y suelo ----------
// el horizonte en pantalla: en la vista sin alabeo es la recta y = tan(cabeceo)·focal
function ckHorizon() { const cp = Math.cos(CAM.vp), sp = Math.sin(CAM.vp); return { y: clamp(sp / (Math.abs(cp) < 1e-3 ? 1e-3 : cp) * CKf, -W * 4, W * 4), down: cp > 0 }; }
function ckSkyFill(cols) {
  const h = ckHorizon(), B = W * 3;
  ctx.save(); ctx.translate(W / 2, CKh); ctx.rotate(CKr);
  // cielo: del cenit al horizonte
  const g = ctx.createLinearGradient(0, h.y + (h.down ? -H * 1.2 : H * 1.2), 0, h.y);
  g.addColorStop(0, cols[0]); g.addColorStop(0.75, cols[1]); g.addColorStop(1, cols[2]);
  ctx.fillStyle = g; ctx.fillRect(-B, -B, B * 2, B * 2);
  ctx.restore();
}
function ckGroundFill(sc) {
  const h = ckHorizon(), B = W * 3, base = { ds: ['#5a5e66', '#2a2c32'], snow: ['#e4ecf4', '#b4c2d2'], clouds: ['#f8d0a4', '#e0a070'] }[sc.ground];
  ctx.save(); ctx.translate(W / 2, CKh); ctx.rotate(CKr);
  const y0 = h.y, y1 = h.down ? y0 + H * 1.5 : y0 - H * 1.5, g = ctx.createLinearGradient(0, y0, 0, y1);
  const haze = Array.isArray(sc.sky) ? sc.sky[2] : '#3a3e48';
  g.addColorStop(0, haze); g.addColorStop(0.08, base[0]); g.addColorStop(1, base[1]);
  ctx.fillStyle = g; if (h.down) ctx.fillRect(-B, y0, B * 2, B); else ctx.fillRect(-B, -B + y0, B * 2, B);
  ctx.restore();
}
// detalles del suelo alrededor de la cámara (se mueven con la nave: sensación de velocidad y altura)
function ckGroundDetail(sc) {
  const Zg = floorBase(), p = CAM;
  if (sc.ground === 'ds') {
    const Cg = 160, R0 = 1700, x0 = Math.floor((p.x - R0) / Cg), x1 = Math.floor((p.x + R0) / Cg), y0 = Math.floor((p.y - R0) / Cg), y1 = Math.floor((p.y + R0) / Cg);
    // paneles de distinto tono y torres con luces
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const X = cx * Cg, Y = cy * Cg; if (sc.trench && Y < TRENCH_W && Y + Cg > -TRENCH_W) continue;
      const h = hash(cx * 7 + 3, cy * 11 + 5); if (h > 0.7) continue;
      const v = [ckView(X + 8, Y + 8, Zg), ckView(X + Cg - 8, Y + 8, Zg), ckView(X + Cg - 8, Y + Cg - 8, Zg), ckView(X + 8, Y + Cg - 8, Zg)];
      if (v.every(w => w.f < CK.near) || Math.hypot(X - p.x, Y - p.y) > R0) continue;
      ckFace(v, ['#3e424a', '#4e525a', '#6c7078', '#7a7e86', '#585c64'][(h * 7.3 | 0) % 5]);
      if (h < 0.05) {   // torre
        const th = 25 + hash(cx, cy) * 60, a = X + Cg / 2 - 15, b2 = Y + Cg / 2 - 15;
        const top = [ckView(a, b2, Zg + th), ckView(a + 30, b2, Zg + th), ckView(a + 30, b2 + 30, Zg + th), ckView(a, b2 + 30, Zg + th)];
        for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const s1 = [[a, b2], [a + 30, b2], [a + 30, b2 + 30], [a, b2 + 30]]; ckFace([ckView(s1[i][0], s1[i][1], Zg), ckView(s1[j][0], s1[j][1], Zg), top[j], top[i]], i % 2 ? '#3a3e46' : '#50545c'); }
        ckFace(top, '#7a7e86'); const lq = ckPt(a + 15, b2 + 15, Zg + th + 4); if (lq && (G.t * 2 + cx) % 2 < 1) { ctx.fillStyle = '#ff5040'; ctx.fillRect(lq.x | 0, lq.y | 0, 2, 2); }
      }
    }
    // retícula de paneles
    ctx.strokeStyle = 'rgba(24,26,32,0.9)'; ctx.lineWidth = 1;
    const seg = (ax, ay, bx, by) => { let A = ckView(ax, ay, Zg), Bv = ckView(bx, by, Zg); if (A.f < CK.near && Bv.f < CK.near) return; if (A.f < CK.near) { const t = (CK.near - A.f) / (Bv.f - A.f); A = { f: CK.near, l: A.l + (Bv.l - A.l) * t, u: A.u + (Bv.u - A.u) * t }; } if (Bv.f < CK.near) { const t = (CK.near - Bv.f) / (A.f - Bv.f); Bv = { f: CK.near, l: Bv.l + (A.l - Bv.l) * t, u: Bv.u + (A.u - Bv.u) * t }; } const q1 = ckProj(A), q2 = ckProj(Bv); ctx.beginPath(); ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y); ctx.stroke(); };
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy < y1; cy++) { const Y = cy * Cg; if (sc.trench && Y < TRENCH_W && Y + Cg > -TRENCH_W) continue; seg(cx * Cg, Y, cx * Cg, Y + Cg); }
    for (let cy = y0; cy <= y1; cy++) { const Y = cy * Cg; if (sc.trench && Math.abs(Y) < TRENCH_W) continue; seg(x0 * Cg, Y, x1 * Cg, Y); }
    // la zanja: fondo y paredes
    if (sc.trench && Math.abs(p.y) < R0) {
      const L0 = p.x - R0, L1 = p.x + R0, Zb = Zg - TRENCH_D, N = 8;
      for (let k = 0; k < N; k++) {
        const xa = L0 + (L1 - L0) * k / N, xb = L0 + (L1 - L0) * (k + 1) / N;
        ckFace([ckView(xa, -TRENCH_W, Zb), ckView(xb, -TRENCH_W, Zb), ckView(xb, TRENCH_W, Zb), ckView(xa, TRENCH_W, Zb)], '#16181c');
        for (const sy of [-1, 1]) { if (p.y * sy > TRENCH_W) continue; ckFace([ckView(xa, sy * TRENCH_W, Zb), ckView(xb, sy * TRENCH_W, Zb), ckView(xb, sy * TRENCH_W, Zg), ckView(xa, sy * TRENCH_W, Zg)], sy < 0 ? '#3a3d44' : '#2c2e34', 'rgba(20,20,24,0.6)'); }
      }
      // luces y tuberías en las paredes
      for (let k = Math.floor(L0 / 90); k < L1 / 90; k++) for (const sy of [-1, 1]) { const q = ckPt(k * 90, sy * (TRENCH_W - 1), Zg - 30 - hash(k, sy) * 50); if (q && q.f < 1400) { ctx.fillStyle = hash(k * 3, sy) < 0.3 ? '#ffd080' : '#6a6e78'; ctx.fillRect(q.x | 0, q.y | 0, Math.max(1, q.s * 4) | 0, Math.max(1, q.s * 2) | 0); } }
    }
  } else if (sc.ground === 'snow') {
    // ventisqueros, sombras y rocas que asoman
    const Cg = 200, R0 = 1800;
    for (let cy = Math.floor((p.y - R0) / Cg); cy <= Math.floor((p.y + R0) / Cg); cy++) for (let cx = Math.floor((p.x - R0) / Cg); cx <= Math.floor((p.x + R0) / Cg); cx++) {
      const h = hash(cx * 5 + 1, cy * 9 + 2); if (h > 0.55) continue;
      const X = cx * Cg + hash(cx, cy + 1) * Cg, Y = cy * Cg + hash(cx + 1, cy) * Cg, q = ckPt(X, Y, Zg); if (!q || q.f > R0 || q.x < -80 || q.x > W + 80) continue;
      const fl = clamp((CAM.z - Zg) / Math.max(q.f, 1), 0.08, 1), rr = (h < 0.08 ? 14 : 30 + h * 60) * q.s, a = clamp(1 - q.f / R0, 0, 1);
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(CKr); ctx.globalAlpha = a * 0.8; ctx.fillStyle = h < 0.08 ? '#3a4250' : h < 0.35 ? '#8a9cb2' : '#ffffff';
      ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1, rr), Math.max(0.5, rr * fl), 0, 0, 6.283); ctx.fill(); ctx.restore();
    }
    ctx.globalAlpha = 1;
  } else if (sc.ground === 'clouds') {
    // mar de nubes y bancos de nubes a distintas alturas (se atraviesan)
    const Cg = 260, R0 = 2600;
    ctx.globalAlpha = 1;
    for (let cy = Math.floor((p.y - R0) / Cg); cy <= Math.floor((p.y + R0) / Cg); cy++) for (let cx = Math.floor((p.x - R0) / Cg); cx <= Math.floor((p.x + R0) / Cg); cx++) {
      const h = hash(cx * 3 + 7, cy * 5 + 1); if (h > 0.6) continue;
      const X = cx * Cg + hash(cx, cy + 2) * Cg, Y = cy * Cg + hash(cx + 2, cy) * Cg, q = ckPt(X, Y, Zg + h * 40); if (!q || q.f > R0 || q.x < -300 || q.x > W + 300) continue;
      const rr = (120 + h * 260) * q.s, a = clamp(1 - q.f / R0, 0, 1) * 0.35;
      glow(h < 0.25 ? CLOUD_D : CLOUD_L, q.x, q.y, Math.min(rr, W), a);
    }
    const Cb = 700, Rb = 3400;
    for (let cy = Math.floor((p.y - Rb) / Cb); cy <= Math.floor((p.y + Rb) / Cb); cy++) for (let cx = Math.floor((p.x - Rb) / Cb); cx <= Math.floor((p.x + Rb) / Cb); cx++) {
      const h = hash(cx * 13 + 2, cy * 17 + 9); if (h > 0.3) continue;
      const z = (hash(cx + 9, cy + 4) - 0.5) * 2 * (ZMAX - 60), X = cx * Cb + hash(cx + 5, cy) * Cb, Y = cy * Cb + hash(cx, cy + 5) * Cb, q = ckPt(X, Y, z); if (!q || q.f > Rb) continue;
      for (let k = 0; k < 4; k++) { const qq = ckPt(X + (hash(cx + k, cy) - 0.5) * 300, Y + (hash(cx, cy + k) - 0.5) * 300, z + (hash(cx + k, cy + k) - 0.5) * 60); if (!qq) continue; glow(CLOUD_L, qq.x, qq.y, Math.min((160 + h * 300) * qq.s, W * 1.5), clamp(1 - qq.f / Rb, 0, 1) * (qq.f < 200 ? qq.f / 200 : 1) * 0.3); }
    }
  }
}
const CLOUD_L = radial('250,206,166', 0.45), CLOUD_D = radial('196,112,80', 0.45);

// ---------- fondo ----------
function ckBackground() {
  const sc = scene(), atmo = Array.isArray(sc.sky);
  if (atmo) ckSkyFill(sc.sky);
  else {
    ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const nk = sc.neb == null ? 1 : sc.neb;
    const nb = ckSky(1.1, 0.15); if (nb) glow(GL.p, nb.x, nb.y, H * 0.9, 0.08 * nk);
    const nb2 = ckSky(3.9, -0.2); if (nb2) glow(GL.b, nb2.x, nb2.y, H * 0.7, 0.07 * nk);
    ctx.globalCompositeOperation = 'source-over';
    for (const s of ckStars) { const q = ckSky(s.a, s.e); if (!q || q.x < 0 || q.y < 0 || q.x > W || q.y > H) continue; ctx.globalAlpha = 0.35 + s.b * 0.65; ctx.fillStyle = s.b > 0.9 ? '#ffffff' : '#9aa0c0'; ctx.fillRect(q.x | 0, q.y | 0, 1, 1); }
    ctx.globalAlpha = 1;
  }
  ckSun(sc.sun, atmo); ckSun(sc.sun2, atmo);
  ckBodies2(sc);
  if (sc.ground) { ckGroundFill(sc); ckGroundDetail(sc); }
  // partículas cercanas: polvo en el espacio, nieve en Hoth, bruma en Bespin (sensación de velocidad)
  const C = 120, p = CAM, snow = sc.ground === 'snow', col = snow ? '#ffffff' : sc.ground === 'clouds' ? '#fff0e0' : '#8a90a8';
  for (let cy = Math.floor((p.y - 600) / C); cy <= Math.floor((p.y + 600) / C); cy++) for (let cx = Math.floor((p.x - 600) / C); cx <= Math.floor((p.x + 600) / C); cx++) {
    for (let k = 0; k < (snow ? 4 : 2); k++) {
      const fall = snow ? G.t * 30 : 0, z = Math.floor((p.z + fall) / 150 + k - 0.5) * 150 + ((hash(cx * 7 + k, cy * 3) * 150) - fall % 150 + 150) % 150 - (snow ? 0 : 0);
      const q = ckPt(cx * C + hash(cx + 3, cy + k) * C, cy * C + hash(cx + k, cy + 5) * C, z);
      if (!q || q.f > 600 || q.x < 0 || q.x > W) continue;
      ctx.globalAlpha = clamp(1 - q.f / 600, 0, 1) * 0.7; ctx.fillStyle = col; const sz = q.f < 100 ? 2 : 1; ctx.fillRect(q.x | 0, q.y | 0, sz, sz);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- objetos ----------
function ckDrawShip(e, q) {
  if (REAR_DRAW[e.id]) {
    ckDraw3D(e, q, CK.big, false);
    const s = q.s * CK.big;
    if (e.t.id !== 'drone' && s < 1.2) { ctx.fillStyle = e.side === 0 ? 'rgba(90,168,255,0.8)' : 'rgba(255,74,58,0.8)'; ctx.fillRect(q.x - 1, q.y - Math.max(6, e.t.r * s * 0.6) - 3, 3, 2); }
    return;
  }
  const s = clamp(q.s * CK.big, 0.05, 7);   // los cazas se dibujan algo más grandes para que se lean bien
  // se ven más planos cuanto más a su altura estás; desde abajo, al revés
  const p = CAM, el = Math.atan2(CAM.z - e.z, Math.hypot(e.x - CAM.x, e.y - CAM.y)), sq = clamp(Math.abs(Math.sin(el)) * 1.2 + 0.3, 0.3, 1) * (el < 0 ? -1 : 1);
  ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(CKr); ctx.scale(s, s * sq); ctx.rotate(e.a - CAM.a - Math.PI / 2);
  SHIP_DRAW[e.id](e.th);
  if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.flash * 0.7; C(0, 0, e.t.r, '#ff8040'); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  if (e.shFlash > 0) { ctx.globalAlpha = e.shFlash * 0.5; ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q.x, q.y, (e.t.r + 4) * s, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
  if (e.t.id !== 'drone' && s < 1.2) { ctx.fillStyle = e.side === 0 ? 'rgba(90,168,255,0.8)' : 'rgba(255,74,58,0.8)'; ctx.fillRect(q.x - 1, q.y - Math.max(6, e.t.r * s * 0.6) - 3, 3, 2); }
}
const CAP_COL = { sd: ['#9ca2ac', '#6a707a', '#4a4e58'], frig: ['#d4d0c8', '#9a968e', '#6a665e'], corv: ['#e0dcd4', '#a8a49c', '#7a766e'], trans: ['#c8b898', '#9a8a6a', '#6a5a48'], station: ['#b8b0a0', '#8a8478', '#5a5448'] };
function ckDrawCap(c) {
  const h = capH(c), col = c.fac === 'imp' && c.id !== 'sd' ? CAP_COL.sd : CAP_COL[c.id], eye = CAM.z;
  const W2 = c.c.poly.map(([lx, ly]) => L2W(c, lx, ly));
  const top = W2.map(w => ckView(w.x, w.y, 0)), bot = W2.map(w => ckView(w.x, w.y, -h));
  // caras: costados, cubierta y quilla, de la más lejana a la más cercana
  const faces = [];
  for (let i = 0; i < W2.length; i++) { const j = (i + 1) % W2.length; faces.push({ pts: [top[i], top[j], bot[j], bot[i]], f: (top[i].f + top[j].f) / 2, fill: col[2], st: col[1] }); }
  const mf = pts => pts.reduce((a, v) => a + v.f, 0) / pts.length;
  if (eye > 0) faces.push({ pts: top, f: mf(top) - c.R * 0.2, fill: c.flash > 0 ? '#ffb080' : col[0], st: col[2] });
  if (eye < -h) faces.push({ pts: bot, f: mf(bot) - c.R * 0.2, fill: col[1], st: col[2] });
  faces.sort((a, b) => b.f - a.f);
  for (const fc of faces) ckFace(fc.pts, fc.fill, fc.st);
  if (eye > 0) {
    const a = L2W(c, c.c.poly[0][0] * 0.85, 0), b = L2W(c, -c.R * 0.8, 0), qa = ckPt(a.x, a.y, 0), qb = ckPt(b.x, b.y, 0);
    if (qa && qb) { ctx.strokeStyle = col[1]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(qa.x, qa.y); ctx.lineTo(qb.x, qb.y); ctx.stroke(); }
    for (const g of c.gens) { const w = L2W(c, g.lx, g.ly), q = ckPt(w.x, w.y, 9); if (!q) continue; const r = clamp(14 * q.s, 1, 90); if (g.hp > 0) { C(q.x, q.y, r, '#cfd6e0'); glow(GL.b, q.x, q.y, r * 1.6, 0.5); } else C(q.x, q.y, r * 0.8, '#2a2422'); }
    for (const t of c.turrets) { if (t.hp <= 0) continue; const w = L2W(c, t.lx, t.ly), q = ckPt(w.x, w.y, 4); if (!q) continue; const r = clamp(4 * q.s, 1, 30); R(q.x - r, q.y - r, r * 2, r * 1.4, '#3a3e48'); }
  }
  if (c.shFlash > 0 && genAlive(c)) { ctx.globalAlpha = c.shFlash * 0.25; ckFace(top, '#7fd0ff'); ctx.globalAlpha = 1; }
}
function ckDrawRock(r, q) {
  const rad = r.r * q.s; if (rad < 0.6) { ctx.fillStyle = '#6a625a'; ctx.fillRect(q.x | 0, q.y | 0, 1, 1); return; }
  const s = r.shade;
  ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.s, q.s); ctx.rotate(r.a);
  P(r.poly, `rgb(${88 * s | 0},${80 * s | 0},${72 * s | 0})`, '#2a2622');
  ctx.fillStyle = `rgba(${150 * s | 0},${140 * s | 0},${120 * s | 0},0.5)`; ctx.beginPath(); ctx.arc(-r.r * 0.25, -r.r * 0.25, r.r * 0.55, 0, 6.283); ctx.fill();
  if (r.hit > 0) { ctx.globalAlpha = r.hit * 0.4; P(r.poly, '#ffd0a0'); ctx.globalAlpha = 1; }
  ctx.restore();
}

// ---------- tu nave vista desde atrás (x a la derecha, y hacia abajo) ----------
const REAR_DRAW = {
  xwing(th) {
    const hull = '#d8d4cc', dk = '#7a766e';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P([[sx * 1.6, sy * 0.8], [sx * 11.5, sy * 6.2], [sx * 11.5, sy * 7.6], [sx * 1.6, sy * 2.2]], hull, dk); R(sx * 11.5 - 0.8, sy * 6.9 - 0.8, 1.6, 1.6, '#c8382a'); }
    P([[-2.4, -2.2], [2.4, -2.2], [2.6, 2.2], [-2.6, 2.2]], '#b8b4ac', dk);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { C(sx * 3.6, sy * 2.1, 1.3, '#5a5650'); glow(GL.r, sx * 3.6, sy * 2.1, 2 + th * 3, 0.9); }
  },
  awing(th) {
    P([[-7.5, 1.6], [7.5, 1.6], [4.5, -2.2], [-4.5, -2.2]], '#dcd8d0', '#7a766e'); R(-7.5, 0.4, 15, 1.2, '#c83a2a');
    C(0, -2.4, 1.4, '#3a4050');
    for (const sx of [-1, 1]) { R(sx * 7.5 - 0.8, -1, 1.6, 2.6, '#9a968e'); C(sx * 2.8, 0, 1.6, '#5a5650'); glow(GL.r, sx * 2.8, 0, 2.5 + th * 3.5, 0.9); }
  },
  ywing(th) {
    R(-7.5, -0.7, 15, 1.4, '#a8a498'); C(0, -1.6, 2.2, '#d4d0c4'); R(-1, -3.6, 2, 1, '#20283a');
    for (const sx of [-1, 1]) { C(sx * 7.5, 0, 2.6, '#b8b4a8'); C(sx * 7.5, 0, 1.6, '#5a5a62'); glow(GL.r, sx * 7.5, 0, 2.5 + th * 3.5, 0.9); }
  },
  bwing(th) {
    R(-1.3, -14, 2.6, 28, '#c8c4bc'); R(-6.5, -0.8, 13, 1.6, '#a8a49c'); C(0, -14, 2.8, '#d8d4cc'); R(-1, -15.5, 2, 1.2, '#20283a');
    R(-0.5, 12, 1, 3, '#8a8680'); C(0, 0, 1.8, '#5a5650'); glow(GL.r, 0, 0, 3 + th * 4, 0.9);
  },
  tie(th) {
    for (const sx of [-1, 1]) { P([[sx * 8.6, -7], [sx * 9.6, -3.5], [sx * 9.6, 3.5], [sx * 8.6, 7], [sx * 7.8, 3.5], [sx * 7.8, -3.5]], '#2a2e38', '#6a7080'); }
    R(-8, -0.6, 16, 1.2, '#5a6070'); C(0, 0, 3.4, '#6a7080'); glow(GL.b, 0, 0, 1.5 + th * 2.5, 0.9);
  },
  tiei(th) {
    for (const sx of [-1, 1]) { P([[sx * 7.6, -7.5], [sx * 9.4, -2], [sx * 9.4, 2], [sx * 7.6, 7.5], [sx * 8.4, 2], [sx * 8.4, -2]], '#2a2e38', '#6a7080'); }
    R(-8, -0.6, 16, 1.2, '#5a6070'); C(0, 0, 3.2, '#6a7080'); glow(GL.b, 0, 0, 1.5 + th * 2.5, 0.9);
  },
  tieb(th) {
    for (const sx of [-1, 1]) { P([[sx * 9, -6.5], [sx * 10, -2], [sx * 10, 2], [sx * 9, 6.5], [sx * 8.2, 2], [sx * 8.2, -2]], '#2a2e38', '#6a7080'); }
    R(-8.5, -0.6, 17, 1.2, '#5a6070'); C(-2.6, -0.4, 3, '#6a7080'); C(2.6, 0.4, 2.8, '#5a6070');
    glow(GL.b, -2.6, -0.4, 1.4 + th * 2, 0.9); glow(GL.b, 2.6, 0.4, 1.4 + th * 2, 0.9);
  },
  tiea(th) {
    for (const sx of [-1, 1]) { P([[sx * 6, -6.5], [sx * 9, -2.5], [sx * 9, 2.5], [sx * 6, 6.5], [sx * 7.4, 2], [sx * 7.4, -2]], '#2a2e38', '#7a8090'); }
    R(-6.5, -0.6, 13, 1.2, '#5a6070'); R(-3.2, -3, 6.4, 6, '#5a6070'); C(0, -0.5, 3, '#7a8090');
    glow(GL.b, -1.6, 0.5, 1.4 + th * 2.5, 0.9); glow(GL.b, 1.6, 0.5, 1.4 + th * 2.5, 0.9);
  },
};
// ---------- cazas en 3D simulado ----------
// Cada caza se dibuja con dos siluetas planas colocadas con su orientación real en el espacio:
// la planta (vista desde arriba, en el plano de las alas) y la sección trasera (vista desde atrás).
// Proyectando los ejes de la nave a la pantalla, al cabecear, girar o alabear se ven de canto,
// de lado o por arriba y por abajo, como un modelo 3D.
function ckAxes(e, roll) {
  const a = e.a, pt = e.pitch || 0, ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(pt), sp = Math.sin(pt), cr = Math.cos(roll), sr = Math.sin(roll);
  const f = [ca * cp, sa * cp, sp], r0 = [-sa, ca, 0], u0 = [-ca * sp, -sa * sp, cp];
  return { f, rt: [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, -u0[2] * sr], up: [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr] };
}
function ckDraw3D(e, q, big, me) {
  const barrel = e.rollT ? (1 - e.rollT / 0.45) * 6.283 * e.rollDir : 0;
  const roll = (e.roll || 0) + (e.bank || 0) * (me ? 0.5 : 1) + barrel, A = ckAxes(e, roll);
  // pantalla por unidad a lo largo de cada eje (en torno al centro de la nave)
  const o = ckView(e.x, e.y, e.z); if (o.f < CK.near) return;
  const P0 = ckProj(o), ax = v => { const w = ckView(e.x + v[0] * 2, e.y + v[1] * 2, e.z + v[2] * 2); if (w.f < CK.near) return null; const p = ckProj(w); return { x: (p.x - P0.x) / 2 * big, y: (p.y - P0.y) / 2 * big }; };
  const F = ax(A.f), R = ax(A.rt), U = ax(A.up); if (!F || !R || !U) return;
  // desde dónde la vemos: por detrás o por delante, por encima o por debajo
  const vx = CAM.x - e.x, vy = CAM.y - e.y, vz = CAM.z - e.z, behind = vx * A.f[0] + vy * A.f[1] + vz * A.f[2] < 0, above = vx * A.up[0] + vy * A.up[1] + vz * A.up[2] > 0;
  const back = -e.t.r * 0.45, Q = { x: P0.x + F.x * back, y: P0.y + F.y * back };   // la sección trasera, detrás del centro
  const plan = () => { ctx.save(); ctx.transform(F.x, F.y, R.x, R.y, P0.x, P0.y); if (!above) ctx.filter = 'brightness(0.6)'; SHIP_DRAW[e.id](behind ? e.th : 0); ctx.restore(); };
  const rear = () => { ctx.save(); ctx.transform(R.x, R.y, -U.x, -U.y, Q.x, Q.y); if (!behind) ctx.filter = 'brightness(0.75)'; REAR_DRAW[e.id](behind ? e.th : 0); ctx.restore(); };
  if (behind) { plan(); rear(); } else { rear(); plan(); }
  const s = q.s * big;
  if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.flash * 0.6; C(P0.x, P0.y, e.t.r * s, '#ff8040'); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (e.shFlash > 0) { ctx.globalAlpha = e.shFlash * (me ? 0.4 : 0.5); ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = me ? 2 : 1; ctx.beginPath(); ctx.arc(P0.x, P0.y, (e.t.r + 4) * s, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1; }
}
function ckDrawPlayer(q, p) { ckDraw3D(p, q, 1, true); }

// ---------- HUD de la vista trasera ----------
function ckOnScreen(q) { return q && q.x > 8 && q.x < W - 8 && q.y > 8 && q.y < H - PANEL_H; }
function ckMarker(q, col, label, wx, wy) {
  const d = Math.round(Math.hypot(wx - player.x, wy - player.y) / 10);
  ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(q.x, q.y - 4); ctx.lineTo(q.x + 4, q.y); ctx.lineTo(q.x, q.y + 4); ctx.lineTo(q.x - 4, q.y); ctx.closePath(); ctx.stroke();
  text((label ? label + ' ' : '') + d + 'M', q.x, q.y - 12, col, 1, 'center');
}
// flecha en el borde de la vista hacia lo que queda fuera (también arriba o abajo)
function ckEdge(wx, wy, wz, col, label) {
  const v = ckView(wx, wy, wz); let dx = v.l, dy = -v.u;
  if (v.f < 0 && Math.hypot(dx, dy) < 1) dy = 1;
  const a = Math.atan2(dy, dx) + CKr, rx = W * 0.44, ry = (H - PANEL_H - 4) * 0.42, cx = W / 2, cy = (H - PANEL_H) / 2 + 4;
  const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); P([[6, 0], [-3, -5], [-3, 5]], col); ctx.restore();
  text((label ? label + ' ' : '') + Math.round(Math.hypot(wx - player.x, wy - player.y) / 10) + 'M', clamp(x - Math.cos(a) * 20, 24, W - 24), clamp(y - Math.sin(a) * 12 - 2, 10, H - PANEL_H - 10), col, 1, 'center');
}
function ckHUD() {
  const p = player, cx = W / 2, cy = CKh, live = p.alive;
  // escala de cabeceo: línea de nivel y marcas cada 10 grados, inclinadas con el alabeo
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H - PANEL_H); ctx.clip();
  ctx.strokeStyle = 'rgba(120,200,160,0.45)'; ctx.lineWidth = 1;
  const az = CAM.a + (Math.cos(CAM.vp) < 0 ? Math.PI : 0);   // rumbo hacia el que mira de verdad la cámara
  for (let k = -6; k <= 6; k++) {
    const el = k * 0.1745, w = k ? 0.06 : 0.17, q0 = ckSky(az, el), qa = ckSky(az - w, el), qb = ckSky(az + w, el);
    if (!q0 || !qa || !qb) continue;
    const m = (u, v, t) => ({ x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t }), a2 = m(qa, q0, 0.65), b2 = m(qb, q0, 0.65);
    ctx.beginPath(); ctx.moveTo(qa.x, qa.y); ctx.lineTo(a2.x, a2.y); ctx.moveTo(qb.x, qb.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    if (k) text(String(Math.abs(k * 10)), qb.x + 4, qb.y - 2, 'rgba(120,200,160,0.7)', 1, 'left', null);
  }
  ctx.restore();
  // derribado: solo las marcas de enemigos y objetivos
  if (!live) {
    for (const e of ents) if (e.alive && e.kind === 'ship' && e.side === 1) { const q = ckPt(e.x, e.y, e.z); if (ckOnScreen(q) && q.f < 2500) drawBrackets(q.x, q.y, Math.max(5, e.t.r * CK.big * q.s), 'rgba(255,74,58,0.55)'); }
    for (const w of G.waypts) { const z = w.z != null ? w.z : 0, q = ckPt(w.x, w.y, z); if (ckOnScreen(q)) ckMarker(q, w.col, w.label, w.x, w.y); }
    return;
  }
  // morro: hacia dónde apunta la nave
  const cpn = Math.cos(p.pitch), nq = ckPt(p.x + Math.cos(p.a) * cpn * 900, p.y + Math.sin(p.a) * cpn * 900, p.z + Math.sin(p.pitch) * 900);
  if (nq) { const nx = nq.x, ny = nq.y; ctx.strokeStyle = 'rgba(160,220,255,0.6)'; ctx.beginPath(); ctx.moveTo(nx - 10, ny); ctx.lineTo(nx - 4, ny + 4); ctx.lineTo(nx, ny); ctx.lineTo(nx + 4, ny + 4); ctx.lineTo(nx + 10, ny); ctx.stroke(); }
  // enemigos: marcas
  for (const e of ents) if (e.alive && e.kind === 'ship' && e.side === 1 && e !== p.target) { const q = ckPt(e.x, e.y, e.z); if (ckOnScreen(q) && q.f < 2500) drawBrackets(q.x, q.y, Math.max(5, e.t.r * CK.big * q.s), 'rgba(255,74,58,0.55)'); }
  // objetivos
  for (const w of G.waypts) { if (w.ent && w.ent === p.target) continue; const z = w.z != null ? w.z : 0, q = ckPt(w.x, w.y, z); if (ckOnScreen(q)) ckMarker(q, w.col, w.label, w.x, w.y); else ckEdge(w.x, w.y, z, w.col, w.label); }
  // blanco
  const t = p.target;
  if (t && t.alive) {
    const ap = aimPoint(t, p), tz = zOf(t), q = ckPt(ap.x, ap.y, tz), col = p.locked ? '#ff4a3a' : '#ffd23a';
    if (ckOnScreen(q)) {
      const r = Math.max(6, (t.kind === 'cap' ? 18 : t.t.r * CK.big) * q.s) + 3, dz = Math.round((tz - p.z) / 10);
      drawBrackets(q.x, q.y, r + (1 - p.lock) * 10, col);
      text(trunc(t.kind === 'cap' ? t.name : t.t.name, 22), q.x, q.y - r - (1 - p.lock) * 10 - 9, col, 1, 'center');
      if (p.lock > 0 && !p.locked) { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(q.x, q.y, r + 6, -Math.PI / 2, -Math.PI / 2 + p.lock * 6.283); ctx.stroke(); }
      text((p.locked ? 'BLOCADO ' : '') + Math.round(dist(p, t) / 10) + 'M' + (Math.abs(dz) > 2 ? (dz > 0 ? ' ^' : ' V') + Math.abs(dz) : ''), q.x, q.y + r + 4, col, 1, 'center');
      if (t.kind === 'ship') { const lp = leadPoint(p, t, p.t.gun.spd), lq = ckPt(lp.x, lp.y, tz + (t.vz || 0) * lp.d / p.t.gun.spd); if (lq) { ctx.strokeStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(lq.x, lq.y - 3); ctx.lineTo(lq.x + 3, lq.y); ctx.lineTo(lq.x, lq.y + 3); ctx.lineTo(lq.x - 3, lq.y); ctx.closePath(); ctx.stroke(); } }
    } else ckEdge(t.x, t.y, tz, col, 'BLANCO');
  }
  // punto de mira de los cañones (ratón): rojo al enfocar un blanco, gris fuera del cono
  const mx = Math.round(mouse.x), my = Math.round(mouse.y), hm = G.hitMark > 0;
  void cx; void cy;
  const mc = hm ? '#ff6a4a' : p.focus ? '#ff4a3a' : p.gunOut ? 'rgba(160,170,190,0.6)' : '#7fe6ff';
  ctx.strokeStyle = mc; ctx.fillStyle = mc; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(mx + 0.5, my + 0.5, p.focus ? 9 : 7, 0, 6.283); ctx.stroke();
  ctx.fillRect(mx - 12, my, 5, 1); ctx.fillRect(mx + 8, my, 5, 1); ctx.fillRect(mx, my - 12, 1, 5); ctx.fillRect(mx, my + 8, 1, 5); ctx.fillRect(mx, my, 1, 1);
  if (p.focus) text('ENFOCADO', mx, my + 14, '#ff4a3a', 1, 'center');
  // los disparos salen hacia aquí aunque la mira esté fuera del cono
  if (p.gunOut && p.gunDir) { const g = p.gunDir, q = ckPt(p.x + g.x * 600, p.y + g.y * 600, p.z + g.z * 600); if (q) { ctx.strokeStyle = 'rgba(127,230,255,0.7)'; ctx.strokeRect(Math.round(q.x) - 2.5, Math.round(q.y) - 2.5, 5, 5); } }
  if (p.z > ZMAX - 40 || p.z < Math.max(-ZMAX + 40, floorBase() + 60)) text(p.z > 0 ? 'TECHO DE COMBATE' : scene().solid ? 'SUELO' : scene().ground === 'clouds' ? 'MAR DE NUBES' : 'FONDO DE COMBATE', cx, cy + 40, (G.t * 4 | 0) % 2 ? '#ff4a3a' : '#ffd23a', 1, 'center');
}

function drawCockpit() {
  const p = viewShip();
  CK.fov = CK.fovs[OPTS.fovI | 0] || 1.3; CKf = W / 2 / Math.tan(CK.fov / 2); CKh = Math.round(H * 0.44);
  if (!CAM.ok) updateChase(0);
  CKr = -(CAM.r || 0) - (p.alive ? p.bank || 0 : 0) * 0.2; CKrc = Math.cos(CKr); CKrs = Math.sin(CKr);
  ckBackground();
  // todo lo visible, ordenado de lejos a cerca
  const L = [];
  for (const e of ents) {
    if (!e.alive) continue;
    if (e === p) { const v = ckView(p.x, p.y, p.z); if (v.f > CK.near) L.push({ k: 'me', e, f: v.f }); continue; }
    if (e.kind === 'cap') { const v = ckView(e.x, e.y, -capH(e) / 2); if (v.f < -e.R || v.f > 6000 + e.R) continue; L.push({ k: 'cap', e, f: Math.max(Math.hypot(e.x - CAM.x, e.y - CAM.y) - e.R * 0.5, 1) }); continue; }
    const v = ckView(e.x, e.y, e.z); if (v.f < CK.near || v.f > CK.far) continue; L.push({ k: 'ship', e, f: v.f });
  }
  for (const r of rocks) { const v = ckView(r.x, r.y, r.z); if (v.f > CK.near && v.f < CK.far && Math.abs(v.l) < v.f * 1.3 + r.r) L.push({ k: 'rock', e: r, f: v.f }); }
  for (const g of gates) { if (g.i < (G.impl.gi || 0)) continue; const v = ckView(g.x, g.y, g.z || 0); if (v.f > CK.near) L.push({ k: 'gate', e: g, f: v.f }); }
  for (const pk of pickups) { if (pk.got) continue; const v = ckView(pk.x, pk.y, pk.z || 0); if (v.f > CK.near) L.push({ k: 'pick', e: pk, f: v.f }); }
  for (const t of torps) { const v = ckView(t.x, t.y, t.z); if (v.f > CK.near) L.push({ k: 'torp', e: t, f: v.f }); }
  L.sort((a, b) => b.f - a.f);
  for (const o of L) {
    const e = o.e;
    if (o.k === 'cap') { ckDrawCap(e); continue; }
    const q = ckPt(e.x, e.y, e.z || 0); if (!q || q.x < -200 || q.x > W + 200 || q.y < -200 || q.y > H + 200) continue;
    if (o.k === 'me') ckDrawPlayer(q, e);
    else if (o.k === 'ship') ckDrawShip(e, q);
    else if (o.k === 'rock') ckDrawRock(e, q);
    else if (o.k === 'gate') { const r = e.r * q.s, cur = G.impl.gi === e.i; ctx.strokeStyle = cur ? '#ffd23a' : 'rgba(255,210,58,0.35)'; ctx.lineWidth = cur ? 2 : 1; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.283); ctx.stroke(); if (cur) text(String(e.i + 1), q.x, q.y - r - 8, '#ffd23a', 1, 'center'); }
    else if (o.k === 'pick') { glow(GL.y, q.x, q.y, clamp(16 * q.s, 3, 80), 0.7); R(q.x - 5 * q.s, q.y - 4 * q.s, 10 * q.s, 6 * q.s, '#c8a848'); }
    else if (o.k === 'torp') glow(GL[e.d.gl], q.x, q.y, clamp(9 * q.s, 2, 40), 0.95);
  }
  for (const pt of parts) { const v = ckView(pt.x, pt.y, pt.z); if (v.f < CK.near || v.f > 1600) continue; const q = ckProj(v); if (q.x < 0 || q.x > W || q.y < 0 || q.y > H) continue; ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1); ctx.fillStyle = pt.col; const s = clamp(pt.size * q.s, 1, 4); ctx.fillRect(q.x | 0, q.y | 0, s, s); }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  for (const s of shots) {
    const sp = Math.hypot(s.vx, s.vy, s.vz || 0), k = s.len * 1.6 / sp;
    let A = ckView(s.x, s.y, s.z), B = ckView(s.x - s.vx * k, s.y - s.vy * k, s.z - (s.vz || 0) * k);
    if (A.f < CK.near && B.f < CK.near) continue;
    if (A.f < CK.near) { const t = (CK.near - A.f) / (B.f - A.f); A = { f: CK.near, l: A.l + (B.l - A.l) * t, u: A.u + (B.u - A.u) * t }; }
    if (B.f < CK.near) { const t = (CK.near - B.f) / (A.f - B.f); B = { f: CK.near, l: B.l + (A.l - B.l) * t, u: B.u + (A.u - B.u) * t }; }
    const p1 = ckProj(A), p2 = ckProj(B), w = clamp(s.w * (p1.s + p2.s) / 2, 1, 7);
    ctx.strokeStyle = s.col; ctx.lineWidth = w + 1.5; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    ctx.strokeStyle = s.core; ctx.lineWidth = w; ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  for (const f of fx) {
    const q = ckPt(f.x, f.y, f.z || 0); if (!q) continue; const k = f.life / f.max;
    if (f.type === 'glow') glow(f.g, q.x, q.y, clamp(f.r * (0.6 + 0.4 * k) * q.s, 2, W), k);
    else if (f.type === 'ring') { ctx.strokeStyle = f.col + (k * 0.8) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, f.r * (1 - k * k) * q.s, 0, 6.283); ctx.stroke(); }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ckHUD();
}
