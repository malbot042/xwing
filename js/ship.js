'use strict';
// =====================================================================
//  Naves: cazas y naves capitales, vuelo, armas, proyectiles y daño
// =====================================================================

const L2W = (o, lx, ly) => { const c = Math.cos(o.a), s = Math.sin(o.a); return { x: o.x + c * lx - s * ly, y: o.y + s * lx + c * ly }; };
const W2L = (o, x, y) => { const c = Math.cos(o.a), s = Math.sin(o.a), dx = x - o.x, dy = y - o.y; return { x: c * dx + s * dy, y: -s * dx + c * dy }; };
let SID = 1;
// tercera dimensión: altitud (z) dentro de una capa de ±ZMAX; las naves grandes
// ocupan de su cubierta (z = 0) hacia abajo
const ZMAX = 380;
const CAP_H = { sd: 70, frig: 40, corv: 30, trans: 22, station: 60 };
const capH = c => CAP_H[c.id] || 30;
// altitud a la que apuntar de una entidad (en naves grandes, la cubierta)
const zOf = e => e.kind === 'cap' ? 8 : (e.z || 0);

function spawnShip(id, side, x, y, a = 0, o = {}) {
  const t = SHIPS[id];
  const s = {
    kind: 'ship', sid: SID++, t, id, side, fac: t.fac, x, y, vx: Math.cos(a) * t.spd * 0.62, vy: Math.sin(a) * t.spd * 0.62, a, z: o.z != null ? o.z : rand(-40, 40), vz: 0, pitch: 0,
    hull: t.hull, shield: t.shield, energy: 100, torps: t.nt, cd: rand(0, 0.3), tcd: 0, gi: 0, turretCd: 0,
    target: null, lock: 0, locked: false, hitT: -9, flash: 0, shFlash: 0, kills: 0, alive: true, th: 0, boost: false,
    in: { aim: a, th: 0, st: 0, roll: 0, spd: null, pitch: null, tz: null, boost: false, fire: false, torp: false }, v: t.spd * 0.62, bank: 0, rollT: 0,
    ai: o.ai === false ? null : { st: 'pursue', t: 0, rt: rand(0, 1), jink: 0, off: rand(-1, 1), order: o.order || 'free', role: o.role || 'fighter' },
    name: o.name || t.name, ...o.extra,
  };
  if (o.hullMul) { s.hull *= o.hullMul; s.maxHull = s.hull; } else s.maxHull = t.hull;
  ents.push(s); return s;
}
function spawnCap(id, side, fac, x, y, a = 0, o = {}) {
  const c = CAPS[id];
  const e = {
    kind: 'cap', sid: SID++, c, id, side, fac, x, y, a, vx: 0, vy: 0, hull: c.hull * (o.hullMul || 1), alive: true, name: o.name || c.name,
    turrets: c.turrets.map(([lx, ly]) => ({ lx, ly, hp: 140, max: 140, a: 0, cd: rand(0, 2), tgt: null, rt: 0 })),
    gens: c.gens.map(([lx, ly]) => ({ lx, ly, hp: 420, max: 420 })),
    R: Math.max(...c.poly.map(p => Math.hypot(p[0], p[1]))), flash: 0, shFlash: 0, dying: 0, speed: c.spd, route: null, launch: null, ...o.extra,
  };
  e.max = e.hull; ents.push(e); return e;
}
const genAlive = c => c.gens && c.gens.some(g => g.hp > 0);
const isFoe = (a, b) => a.side !== b.side;
// posición a la que apuntar (en naves grandes, el generador vivo más cercano)
function aimPoint(t, from) {
  if (t.kind !== 'cap') return t;
  let best = null, bd = 1e9;
  for (const g of t.gens) if (g.hp > 0) { const p = L2W(t, g.lx, g.ly), d = from ? Math.hypot(p.x - from.x, p.y - from.y) : 0; if (d < bd) { bd = d; best = p; } }
  if (best) return best;
  if (from) { const l = W2L(t, from.x, from.y), n = polyNearest(t.c.poly, l.x * 0.6, l.y * 0.6); return L2W(t, n.x * 0.85, n.y * 0.85); }
  return t;
}

// ---------- vuelo ----------
// vuelo arcade, tipo avión: la nave siempre avanza hacia donde mira el morro,
// sin deriva espacial. W acelera, S frena (sin marcha atrás), A/D hacen un tonel
// lateral para esquivar y el giro es más cerrado cuanto más despacio vas
function shipPhysics(s, dt) {
  const t = s.t, I = s.in, drone = t.id === 'drone';
  const boosting = I.boost && s.energy > 4 && I.th >= 0 && !drone && !s.rollT;
  s.boost = boosting;
  if (s.v == null) s.v = Math.hypot(s.vx, s.vy);
  // velocidad objetivo: crucero sin tocar nada, máxima con W, mínima con S
  // cabeceo: el piloto lo da directamente (vista trasera) o se busca una altitud (IA y vista cenital).
  // La capa de combate tiene techo y suelo blandos que enderezan la nave
  if (!drone && I.prate != null) {
    // mando por velocidad de cabeceo (jugador en vista trasera): permite rizos y vuelo invertido
    // alabeo: A/D voltean la nave sobre su eje; al soltar vuelve sola a la posición normal
    if (I.rollIn) s.rr = approach(s.rr || 0, I.rollIn * 2.8, 7 * dt);
    else {
      // «derecha» depende del cabeceo: tras medio rizo (cabeceo ~180) lo derecho es un alabeo de 180.
      // Cerca de lo derecho se endereza sola; boca abajo sigue así hasta que voltees con A/D
      const base = Math.cos(s.pitch) >= 0 ? 0 : Math.PI, r0 = s.roll || 0, lv = base + Math.round((r0 - base) / 6.283) * 6.283, d = r0 - lv;
      s.rr = approach(s.rr || 0, Math.abs(d) < 1.2 ? clamp(-d * 3, -2.6, 2.6) : 0, 10 * dt);
    }
    s.roll = (s.roll || 0) + s.rr * dt;
    // la palanca manda velocidades de cabeceo y giro respecto a la nave; con alabeo se reparten
    const r = s.roll, q = I.prate * t.turn * 0.55, w = (I.yrate || 0) * t.turn * 0.6, cr = Math.cos(r), sr = Math.sin(r);
    const cpp = Math.cos(s.pitch), cps = (cpp < 0 ? -1 : 1) * Math.max(Math.abs(cpp), 0.25);
    s.pv = approach(s.pv || 0, q * cr - w * sr, t.turn * 1.6 * dt);
    s.avT = (q * sr + w * cr) / cps;
    // sin mando y cerca del nivel, la nave se nivela sola despacio, planeando
    if (!I.prate && !I.yrate && !I.rollIn && Math.cos(s.pitch) * Math.cos(s.roll) > 0.5) { const lv = Math.round(s.pitch / Math.PI) * Math.PI, d = s.pitch - lv; if (Math.abs(d) < 0.6) s.pv = approach(s.pv, -d * 1.1, 1.2 * dt); }
    s.pitch += s.pv * dt;
  } else if (!drone) {
    s.avT = null; s.roll = 0; s.rr = 0;
    // tras un rizo, vuelve a una actitud normal equivalente (mismo morro, sin ir boca abajo)
    if (Math.cos(s.pitch) < 0) { s.a = wrap(s.a + Math.PI); s.pitch = Math.PI - s.pitch; s.pv = -(s.pv || 0); }
    s.pitch = wrap(s.pitch);
    let wp = I.pitch != null ? I.pitch * 0.7 : clamp(((I.tz != null ? I.tz : s.z) - s.z) / 220, -1, 1) * 0.55;
    wp = clamp(wp, (Math.max(-ZMAX, floorBase() + 80) - s.z) / 140, (ZMAX - s.z) / 140);
    // el cabeceo sigue a la palanca con inercia (entra y sale suave)
    const pk = s.ai ? 0.65 : 1;   // la IA cabecea más despacio
    s.pv = approach(s.pv || 0, clamp((clamp(wp, -0.8, 0.8) - s.pitch) * 3, -1.4 * pk, 1.4 * pk), 4 * pk * dt);
    s.pitch = clamp(s.pitch + s.pv * dt, -0.8, 0.8);
  }
  const cruise = t.spd * 0.62, vmin = drone ? 0 : t.spd * 0.3, vmax = t.spd * (boosting ? 1.6 : 1);
  let tgt = I.spd != null ? clamp(I.spd, vmin, vmax) : drone ? Math.max(0, I.th) * t.spd : I.th > 0 ? lerp(cruise, vmax, I.th) : lerp(cruise, vmin, -I.th);
  if (boosting) tgt = vmax;
  // gravedad arcade: subir cuesta velocidad y picar la da
  if (!drone) tgt = clamp(tgt - Math.sin(s.pitch) * t.spd * 0.45, vmin, vmax * 1.25);
  // tras un choque la nave pierde la velocidad de verdad
  const real = Math.hypot(s.vx, s.vy); if (real < s.v * 0.6) s.v = real;
  // planeo: al soltar el acelerador la nave conserva la velocidad y vuelve despacio al crucero;
  // acelerar y frenar a fondo es progresivo
  const coast = !drone && !I.th && !boosting && I.spd == null;
  s.v = approach(s.v, tgt, (coast ? t.acc * 0.18 : tgt > s.v ? t.acc * (boosting ? 1.2 : 0.75) : t.acc * 0.9) * dt);
  // giro: más cerrado a baja velocidad, más abierto con turbo
  const sf = s.v / t.spd, rate = t.turn * (1.35 - 0.45 * clamp(sf, 0, 1.6)) * (boosting ? 0.8 : 1);
  // el morro tiene inercia de giro: entra y sale de las curvas con suavidad
  // la IA gira bastante menos que el jugador (según la dificultad) y entra en los virajes despacio:
  // sus maniobras son arcos amplios y se le puede ganar la cola
  const aiR = s.ai && s !== player && !drone ? (s.ai.elite ? AI_TURN[2] : AI_TURN[G.diffI] || AI_TURN[1]) : 0;
  const want = s.avT != null && I.prate != null ? clamp(s.avT, -rate * 1.3, rate * 1.3) : aiR ? clamp(wrap(I.aim - s.a) * 2.5, -aiR * Math.sqrt(t.turn * 4.3), aiR * Math.sqrt(t.turn * 4.3)) : clamp(wrap(I.aim - s.a) * 4.5, -rate, rate);
  s.av = approach(s.av || 0, want, rate * (aiR ? 2.6 : 7) * dt);
  s.a = wrap(s.a + s.av * dt);
  s.bank = approach(s.bank || 0, clamp(s.av / t.turn, -1, 1) * 0.6 * (Math.cos(s.pitch) < 0 ? -1 : 1), dt * 3);
  // los virajes cerrados cuestan velocidad, como a un avión
  if (!drone) s.v = Math.max(vmin, s.v - Math.abs(s.av) / t.turn * t.spd * 0.22 * dt);
  // tonel: impulso lateral corto con un instante de invulnerabilidad a los láseres
  s.rollCd = Math.max(0, (s.rollCd || 0) - dt);
  if (I.roll && !s.rollT && s.rollCd <= 0 && s.energy >= 12 && !drone) { s.rollT = 0.45; s.rollDir = Math.sign(I.roll); s.rollCd = 1.1; s.energy -= 12; if (s === player) SFX.roll(); }
  I.roll = 0;
  let lat = 0;
  if (s.rollT) { lat = s.rollDir * t.spd * 1.1 * Math.sin(s.rollT / 0.45 * Math.PI); s.rollT = Math.max(0, s.rollT - dt); }
  const ca = Math.cos(s.a), sa = Math.sin(s.a);
  const hv = s.v * Math.cos(s.pitch); s.vz = s.v * Math.sin(s.pitch); s.z += s.vz * dt;
  // techo y fondo de la capa de combate (con margen para acabar un rizo)
  if (s.z > ZMAX + 90) s.z = ZMAX + 90;
  const fl = floorAt(s.x, s.y);
  if (s.z < fl) {
    s.z = fl;
    // suelo sólido (Hoth, Estrella de la Muerte): rozarlo daña y la nave rebota hacia arriba
    if (scene().solid && s.vz < -25 && !drone) {
      damage(s, -s.vz * 0.12, s.x, s.y, null); spark(s.x, s.y, scene().ground === 'snow' ? '#ffffff' : '#ffd080', 10, 140, s.z);
      if (s === player) { SFX.small(0.8); G.shake = Math.max(G.shake, 4); }
      s.pitch = Math.max(s.pitch, 0.25); s.pv = Math.max(s.pv || 0, 0.6);
    }
  }
  // dentro de la zanja: las paredes también son sólidas
  if (scene().trench && s.z < floorBase() && Math.abs(s.y) > TRENCH_W - t.r) {
    const sy = Math.sign(s.y) || 1; s.y = sy * (TRENCH_W - t.r); if (s.vy * sy > 0) { if (Math.abs(s.vy) > 40 && !drone) { damage(s, Math.abs(s.vy) * 0.08, s.x, s.y + sy * t.r, null); spark(s.x, s.y + sy * t.r, '#ffd080', 8, 120, s.z); if (s === player) SFX.small(0.7); } s.vy *= -0.3; }
  }
  const dvx = ca * hv - sa * lat, dvy = sa * hv + ca * lat, grip = Math.min(1, (boosting ? 2.4 : 3.4) * dt);   // agarre bajo: derrapa un poco en las curvas
  s.vx += (dvx - s.vx) * grip; s.vy += (dvy - s.vy) * grip;
  s.x += s.vx * dt; s.y += s.vy * dt;
  s.th = approach(s.th, clamp(s.v / t.spd - 0.2, 0, 1) + (boosting ? 0.6 : 0), dt * 4);
  if (boosting) s.energy -= 26 * dt; else s.energy = Math.min(100, s.energy + 24 * dt);
  if (t.shield && G.t - s.hitT > 5) s.shield = Math.min(t.shield, s.shield + t.shield * 0.05 * dt);
  // las armas secundarias se recargan solas: nunca se agotan del todo
  const td = TORP[t.torp]; if (td && s.torps < t.nt) { s.torpR = (s.torpR || 0) + dt / td.rech; if (s.torpR >= 1) { s.torpR = 0; s.torps++; } } else s.torpR = 0;
  s.cd -= dt; s.tcd -= dt; s.flash = Math.max(0, s.flash - dt * 5); s.shFlash = Math.max(0, s.shFlash - dt * 4);
  // estela del motor
  if (s.th > 0.15 && G.frame % 2 === 0 && Math.abs(s.x - G.cam.x) < W * 1.5 && Math.abs(s.y - G.cam.y) < W * 1.5) {
    const b = L2W(s, -t.r * 0.9, rand(-2, 2)), c = s.fac === 'imp' ? '#9fc4ff' : '#ffb070';
    part(b.x, b.y, s.vx * 0.3 - ca * 40, s.vy * 0.3 - sa * 40, 0.25 + s.th * 0.2, boosting ? '#ffffff' : c, 1, 3, s.z);
  }
  // humo con el casco dañado
  if (s.hull < s.maxHull * 0.35 && Math.random() < 0.3) part(s.x, s.y, s.vx * 0.2 + rand(-15, 15), s.vy * 0.2 + rand(-15, 15), rand(0.4, 0.9), Math.random() < 0.3 ? '#ff8a3a' : '#4a4a56', 2, 1, s.z);
}

// ---------- armas ----------
function fireLasers(s) {
  const t = s.t, g = t.gun;
  if (s.cd > 0 || s.energy < g.cost) return false;
  s.cd = g.cd; s.energy -= g.cost;
  const F = FAC[s.fac] || { laser: '#ff60ff', core: '#ffe0ff', gl: 'p' };
  // en vista trasera los cañones del jugador siguen al punto de mira (gunDir)
  const gd = s === player && s.gunDir, cp = Math.cos(s.pitch);
  const ca = gd ? gd.x : Math.cos(s.a) * cp, sa = gd ? gd.y : Math.sin(s.a) * cp;
  const vz = gd ? gd.z * g.spd : vertAim(s, g.spd, Math.sin(s.pitch) * g.spd, 0.5);
  // convergencia: todos los cañones apuntan al mismo punto, a la distancia del blanco
  const tg = s.focus || s.target || (s.ai && s.ai.tgt), cd = clamp(tg && tg.alive ? Math.hypot(tg.x - s.x, tg.y - s.y) : 350, 90, 800);
  const cx = s.x + ca * cd, cy = s.y + sa * cd, cz = s.z + vz / g.spd * cd;
  for (let k = 0; k < t.link; k++) {
    const gi = s.gi % t.guns.length, [lx, ly] = t.guns[gi]; s.gi++; (s.gunT || (s.gunT = []))[gi] = G.t;
    const p = L2W(s, lx, ly), dx = cx - p.x, dy = cy - p.y, dz = cz - s.z, dn = Math.hypot(dx, dy, dz) || 1;
    shots.push({ x: p.x, y: p.y, z: s.z, px: p.x, py: p.y, vx: s.vx * 0.6 + dx / dn * g.spd, vy: s.vy * 0.6 + dy / dn * g.spd, vz: s.vz * 0.6 + dz / dn * g.spd, life: g.life, dmg: g.dmg, side: s.side, owner: s, col: F.laser, core: F.core, len: 9, w: s.t.id === 'bwing' ? 2 : 1 });
    addFx('glow', p.x, p.y, 7, 0.06, GL[F.gl], { z: s.z });
  }
  const v = vol(s.x, s.y) * (s === player ? 1 : 0.6); if (v > 0.05) (s.fac === 'imp' ? SFX.laserI : SFX.laserR)(v);
  return true;
}
// ayuda de puntería vertical: si el blanco está delante, corrige la altura del disparo
// hasta un margen (amplio en la vista cenital, pequeño en vista trasera)
function vertAim(s, spd, base, assist) {
  const t = s.target || (s.ai && s.ai.tgt);
  if (!t || !t.alive) return base;
  const p = aimPoint(t, s), d = Math.hypot(p.x - s.x, p.y - s.y);
  if (d > spd * 1.3 || Math.abs(wrap(Math.atan2(p.y - s.y, p.x - s.x) - s.a)) > 0.4) return base;
  const tt = d / spd, need = (zOf(t) + (t.vz || 0) * tt - s.z) / Math.max(tt, 0.05);
  return clamp(need, base - spd * assist, base + spd * assist);
}
function fireTorp(s) {
  const d = TORP[s.t.torp];
  if (!d || s.tcd > 0) return false;
  if (s.torps <= 0) { if (s === player && s.tcd > -0.5) { } return false; }
  s.torps--; s.tcd = d.cd;
  const side = (s.torps % 2) ? 1 : -1, p = L2W(s, 2, side * s.t.r * 0.5);
  const tg = s.locked && s.target && s.target.alive ? s.target : null;
  torps.push({ d, x: p.x, y: p.y, z: s.z, vz: s.vz, a: s.a, vx: s.vx + Math.cos(s.a) * 120, vy: s.vy + Math.sin(s.a) * 120, side: s.side, owner: s, target: tg, life: d.life, arm: 0.15 });
  SFX.torp(vol(s.x, s.y)); return true;
}
// fijación de blanco para torpedos: el blanco ha de estar delante y a tiro
function updateLock(s, dt) {
  const t = s.target;
  if (!t || !t.alive) { s.target = null; s.lock = 0; s.locked = false; return; }
  const p = aimPoint(t, s), d = Math.hypot(p.x - s.x, p.y - s.y), off = Math.abs(wrap(Math.atan2(p.y - s.y, p.x - s.x) - s.a));
  // ángulo en 3D entre el morro y el blanco (vale también boca abajo)
  const dz = zOf(t) - s.z, dd = Math.hypot(d, dz) || 1, cp = Math.cos(s.pitch), dot = (Math.cos(s.a) * cp * (p.x - s.x) + Math.sin(s.a) * cp * (p.y - s.y) + Math.sin(s.pitch) * dz) / dd;
  void off; const ok = d < 1700 && dot > Math.cos(0.5) && s.torps > 0;
  const was = s.locked;
  s.lock = ok ? Math.min(1, s.lock + dt / 0.9) : Math.max(0, s.lock - dt * 1.5);
  s.locked = s.lock >= 1;
  if (s === player) { if (s.locked && !was) SFX.lock(); else if (ok && !s.locked && G.frame % 9 === 0) SFX.locking(); }
}
// artillero de cola del Y-WING
function turretGunner(s, dt) {
  s.turretCd -= dt; if (s.turretCd > 0) return;
  let best = null, bd = 430;
  for (const e of ents) if (e.kind === 'ship' && e.alive && isFoe(s, e)) { const d = Math.hypot(e.x - s.x, e.y - s.y, e.z - s.z); if (d < bd) { bd = d; best = e; } }
  if (!best) { s.turretCd = 0.3; return; }
  s.turretCd = 0.38;
  const tt = bd / 700, a = Math.atan2(best.y + best.vy * tt - s.y, best.x + best.vx * tt - s.x) + rand(-0.08, 0.08), F = FAC[s.fac];
  shots.push({ x: s.x, y: s.y, z: s.z, px: s.x, py: s.y, vx: s.vx * 0.5 + Math.cos(a) * 700, vy: s.vy * 0.5 + Math.sin(a) * 700, vz: (best.z + best.vz * tt - s.z) / tt, life: 0.7, dmg: 1.2, side: s.side, owner: s, col: '#7fd0ff', core: '#e0f4ff', len: 6, w: 1 });
  if (s === player) SFX.laserR(0.35);
}

// giro máximo de la IA: fácil, normal, difícil/as (por la media entre el giro de la nave y 4.3, para
// que las diferencias entre naves no decidan solas los combates entre IA). El jugador llega a 0.6·t.turn
const AI_TURN = [0.3, 0.38, 0.46];

// ---------- daño ----------
function damage(e, dmg, x, y, src, sub) {
  if (!e.alive) return;
  if (src && src.side === 0) dmg *= diff().dmgOut;
  if (e.side === 0) dmg *= diff().dmgIn;
  if (e.kind === 'ship') {
    e.hitT = G.t; e.lastAtk = src && src.alive ? src : e.lastAtk;
    if (e.ai && src && src.kind === 'ship' && Math.random() < 0.35) e.ai.threat = src;
    // impacto en coordenadas de la nave (morro hacia +x): para marcarlo en el panel
    let hx = x - e.x, hy = y - e.y; if (!(Math.hypot(hx, hy) > 1)) { const r = rand(0, 6.283); hx = Math.cos(r); hy = Math.sin(r); }
    const ca = Math.cos(-e.a), sa = Math.sin(-e.a), lx = hx * ca - hy * sa, ly = hx * sa + hy * ca, ld = Math.hypot(lx, ly), lk = Math.min(1, e.t.r * 0.75 / ld);
    const hit = { a: Math.atan2(ly, lx), x: lx * lk, y: ly * lk, t: G.t, sh: e.shield > 0, hull: false };
    (e.hits || (e.hits = [])).push(hit); if (e.hits.length > 8) e.hits.shift();
    if (e.shield > 0) {
      const a = Math.min(e.shield, dmg); e.shield -= a; dmg -= a; e.shFlash = 1; e.shA = Math.atan2(y - e.y, x - e.x);
      if (e === player) SFX.shield();
    }
    if (dmg > 0) {
      e.hull -= dmg; e.flash = 1; spark(x, y, '#ffd080', 4, 120, e.z);
      hit.hull = true; (e.scars || (e.scars = [])).push({ x: hit.x, y: hit.y, t: G.t, d: dmg }); if (e.scars.length > 14) e.scars.shift();
      if (e.god && e.hull < 1) e.hull = 1;
      if (e === player) { SFX.hurt(); G.hurt = Math.min(1, G.hurt + dmg / 40); G.shake = Math.max(G.shake, 3); }
    }
    if (e.hull <= 0) killShip(e, src);
  } else if (e.kind === 'cap') {
    if (sub && sub.hp > 0) {
      sub.hp -= dmg; e.flash = 0.6; spark(x, y, '#ffd080', 4);
      if (sub.hp <= 0) { explode(x, y, sub.lx !== undefined && e.gens.includes(sub) ? 40 : 18, '#ffb050'); SFX.boom(vol(x, y) * 0.8); if (e.gens.includes(sub)) onGenDown(e, src); }
      return;
    }
    if (genAlive(e)) { dmg *= 0.1; e.shFlash = 1; }
    e.hull -= dmg; e.flash = 0.5; spark(x, y, '#ffd080', 3);
    if (e.hull <= 0 && !e.dying) { e.dying = 2.6; e.hull = 0; if (src && src.side === 0) G.capKills = (G.capKills || 0) + 1; }
  }
}
function killShip(s, src) {
  if (!s.alive) return;
  s.alive = false;
  explode(s.x, s.y, s.t.r * 1.6, FAC[s.fac] ? FAC[s.fac].col : '#fff', true, s.vx * 0.5, s.vy * 0.5, s.z);
  SFX.boom(vol(s.x, s.y));
  const killer = src && src.kind === 'ship' ? src : s.lastAtk;
  if (killer && killer.side !== s.side) { killer.kills++; if (killer === player) G.hitMark = 0.5; }
  if (typeof onShipDown === 'function') onShipDown(s, killer);
}

// ---------- naves capitales ----------
function updateCap(c, dt) {
  c.flash = Math.max(0, c.flash - dt * 3); c.shFlash = Math.max(0, c.shFlash - dt * 2);
  if (c.dying) {
    c.dying -= dt;
    if (Math.random() < dt * 14) { const p = c.c.poly[rint(0, c.c.poly.length - 1)], k = rand(0, 0.9), w = L2W(c, p[0] * k, p[1] * k); explode(w.x, w.y, rand(15, 40), '#ffb050'); if (Math.random() < 0.3) SFX.boom(vol(w.x, w.y) * 0.7); }
    if (c.dying <= 0) {
      c.alive = false; explode(c.x, c.y, Math.min(140, c.R * 0.45), '#ffffff'); addFx('ring', c.x, c.y, c.R * 2, 1.2, null, { col: 'rgba(200,230,255,' });
      SFX.bigboom(vol(c.x, c.y) + 0.3); G.shake = 10;
      if (typeof onCapDown === 'function') onCapDown(c);
    }
    return;
  }
  // ruta (transportes y convoyes) o deriva lenta hacia delante
  if (c.route && c.route.length) {
    const w = c.route[0], a = Math.atan2(w.y - c.y, w.x - c.x);
    c.a = turnTo(c.a, a, 0.25 * dt);
    if (Math.hypot(w.x - c.x, w.y - c.y) < 60) { c.route.shift(); if (!c.route.length && typeof onCapArrive === 'function') onCapArrive(c); }
  }
  c.vx = Math.cos(c.a) * c.speed; c.vy = Math.sin(c.a) * c.speed;
  c.x += c.vx * dt; c.y += c.vy * dt;
  // torretas
  const F = FAC[c.fac] || FAC.reb;
  for (const tu of c.turrets) {
    if (tu.hp <= 0) continue;
    const p = L2W(c, tu.lx, tu.ly);
    tu.rt -= dt;
    if (tu.rt <= 0) {
      tu.rt = rand(0.4, 0.8); tu.tgt = null; let bd = 650;
      for (const e of ents) if (e.kind === 'ship' && e.alive && isFoe(c, e) && !e.god) { const d = Math.hypot(e.x - p.x, e.y - p.y, e.z); if (d < bd) { bd = d; tu.tgt = e; } }
    }
    const e = tu.tgt; if (!e || !e.alive) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y), tt = d / 560;
    tu.a = Math.atan2(e.y + e.vy * tt - p.y, e.x + e.vx * tt - p.x);
    tu.cd -= dt;
    if (tu.cd <= 0 && d < 650) {
      tu.cd = rand(1.2, 2.0) / (c.side === 0 ? 1 : 0.6 + diff().fire * 0.5);
      const a = tu.a + rand(-1, 1) * (0.05 + diff().aim * 0.6);
      shots.push({ x: p.x, y: p.y, z: 6, px: p.x, py: p.y, vx: Math.cos(a) * 560 + c.vx, vy: Math.sin(a) * 560 + c.vy, vz: (e.z + e.vz * tt - 6) / tt + rand(-1, 1) * 560 * (0.03 + diff().aim * 0.4), life: 1.3, dmg: 3, side: c.side, owner: c, col: F.laser, core: F.core, len: 13, w: 2 });
      if (vol(p.x, p.y) > 0.2) SFX.turret(vol(p.x, p.y) * 0.5);
    }
  }
}

// ---------- proyectiles ----------
function shotHits(sh, e) {
  // devuelve [subsistema|null] si el disparo toca a la entidad
  if (e.kind === 'ship') return !e.rollT && Math.abs(sh.z - e.z) < e.t.r * 0.9 && segDist(e.x, e.y, sh.px, sh.py, sh.x, sh.y) < e.t.r * 0.9 ? [null] : null;
  if (Math.hypot(sh.x - e.x, sh.y - e.y) > e.R + 20 || sh.z > 22 || sh.z < -capH(e) - 4) return null;
  for (const g of e.gens) if (g.hp > 0) { const p = L2W(e, g.lx, g.ly); if (segDist(p.x, p.y, sh.px, sh.py, sh.x, sh.y) < 15) return [g]; }
  for (const tu of e.turrets) if (tu.hp > 0) { const p = L2W(e, tu.lx, tu.ly); if (segDist(p.x, p.y, sh.px, sh.py, sh.x, sh.y) < 8) return [tu]; }
  const l = W2L(e, sh.x, sh.y); return sh.z < 3 && polyIn(e.c.poly, l.x, l.y) ? [null] : null;
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.px = s.x; s.py = s.y; s.x += s.vx * dt; s.y += s.vy * dt; s.z += (s.vz || 0) * dt; s.life -= dt;
    let hit = s.life <= 0;
    if (!hit) for (const e of ents) {
      if (!e.alive || e.side === s.side || (e.kind === 'ship' && Math.abs(e.x - s.x) > 40)) continue;
      const h = shotHits(s, e);
      if (h) { damage(e, s.dmg, s.x, s.y, s.owner, h[0]); addFx('glow', s.x, s.y, 10, 0.12, GL[e.kind === 'ship' && e.shield > 0 ? 'b' : 'o'], { z: s.z }); if (s.owner === player) { G.hitMark = Math.max(G.hitMark || 0, 0.15); SFX.hit(); } hit = true; break; }
    }
    if (!hit) for (let j = torps.length - 1; j >= 0; j--) { const t = torps[j]; if (t.side === s.side || Math.abs(t.x - s.x) > 20 || Math.abs(t.z - s.z) > 9) continue; if (segDist(t.x, t.y, s.px, s.py, s.x, s.y) < (t.d === TORP.bomb ? 7 : 5)) { explode(t.x, t.y, 10, t.d.col, false, 0, 0, t.z); SFX.small(vol(t.x, t.y)); if (s.owner === player) toast(t.d.short === 'BOMBAS' ? 'BOMBA DERRIBADA' : 'TORPEDO DERRIBADO'); torps[j] = torps[torps.length - 1]; torps.pop(); hit = true; break; } }
    if (!hit) for (const r of rocks) { if (Math.abs(r.x - s.x) > r.r + 14 || Math.abs(r.z - s.z) > r.r * 0.85) continue; if (segDist(r.x, r.y, s.px, s.py, s.x, s.y) < Math.sqrt(Math.max(0, (r.r * 0.85) ** 2 - (r.z - s.z) ** 2))) { hitRock(r, s.dmg, s.x, s.y); hit = true; break; } }
    if (hit) { shots[i] = shots[shots.length - 1]; shots.pop(); }
  }
}
function torpBlast(t) {
  const d = t.d;
  explode(t.x, t.y, d.blast * 0.7, d.col, true, 0, 0, t.z); SFX.boom(vol(t.x, t.y) * 0.9);
  for (const e of ents) {
    if (!e.alive || e.side === t.side) continue;
    if (e.kind === 'ship') { const r = Math.hypot(e.x - t.x, e.y - t.y, e.z - t.z); if (r < d.blast + e.t.r) damage(e, d.vs * (1 - r / (d.blast + e.t.r) * 0.5), t.x, t.y, t.owner); }
    else if (t.z < d.blast + 16 && t.z > -capH(e) - d.blast) {
      let sub = null;
      for (const g of e.gens) if (g.hp > 0) { const p = L2W(e, g.lx, g.ly); if (Math.hypot(p.x - t.x, p.y - t.y) < d.blast + 16) sub = g; }
      if (!sub) for (const tu of e.turrets) if (tu.hp > 0) { const p = L2W(e, tu.lx, tu.ly); if (Math.hypot(p.x - t.x, p.y - t.y) < d.blast) { damage(e, d.dmg, p.x, p.y, t.owner, tu); } }
      const l = W2L(e, t.x, t.y);
      if (sub) damage(e, d.dmg * 1.6, t.x, t.y, t.owner, sub);
      else if (polyIn(e.c.poly, l.x, l.y) || polyNearest(e.c.poly, l.x, l.y).d < d.blast) damage(e, d.dmg, t.x, t.y, t.owner);
    }
  }
  for (const r of rocks) if (Math.hypot(r.x - t.x, r.y - t.y, r.z - t.z) < d.blast + r.r) hitRock(r, d.dmg, r.x, r.y);
}
function updateTorps(dt) {
  for (let i = torps.length - 1; i >= 0; i--) {
    const t = torps[i], d = t.d; t.life -= dt; t.arm -= dt;
    if (t.target && t.target.alive) {
      const p = aimPoint(t.target, t), dd = Math.hypot(p.x - t.x, p.y - t.y), tt = dd / d.spd;
      const tv = t.target.kind === 'ship' ? t.target : { vx: t.target.vx, vy: t.target.vy };
      t.a = turnTo(t.a, Math.atan2(p.y + tv.vy * tt * 0.8 - t.y, p.x + tv.vx * tt * 0.8 - t.x), d.turn * dt);
      t.vz = approach(t.vz, clamp((zOf(t.target) - t.z) / Math.max(tt, 0.1), -d.spd * 0.6, d.spd * 0.6), d.acc * dt);
    } else t.vz *= 1 - dt;
    t.z += t.vz * dt;
    const ca = Math.cos(t.a), sa = Math.sin(t.a);
    t.vx += ca * d.acc * dt; t.vy += sa * d.acc * dt;
    let vf = t.vx * ca + t.vy * sa, vl = -t.vx * sa + t.vy * ca; vl *= 1 - 4 * dt; vf = Math.min(vf, d.spd);
    t.vx = ca * vf - sa * vl; t.vy = sa * vf + ca * vl;
    t.x += t.vx * dt; t.y += t.vy * dt;
    if (G.frame % 2 === 0) part(t.x - ca * 4, t.y - sa * 4, -ca * 30 + rand(-10, 10), -sa * 30 + rand(-10, 10), 0.45, '#a8a8b8', 1, 2, t.z);
    let boom = t.life <= 0;
    if (!boom && t.arm <= 0) for (const e of ents) {
      if (!e.alive || e.side === t.side) continue;
      if (e.kind === 'ship') { if (Math.hypot(e.x - t.x, e.y - t.y, e.z - t.z) < e.t.r + 5) { boom = true; break; } }
      else if (Math.hypot(e.x - t.x, e.y - t.y) < e.R + 10 && t.z < 24 && t.z > -capH(e) - 4) {
        const l = W2L(e, t.x, t.y); if (t.z < 3 && polyIn(e.c.poly, l.x, l.y)) { boom = true; break; }
        for (const g of e.gens) if (g.hp > 0) { const p = L2W(e, g.lx, g.ly); if (Math.hypot(p.x - t.x, p.y - t.y, t.z - 8) < 18) boom = true; }
        if (boom) break;
      }
    }
    if (!boom) for (const r of rocks) if (Math.abs(r.x - t.x) < r.r + 4 && Math.hypot(r.x - t.x, r.y - t.y, r.z - t.z) < r.r * 0.85) { boom = true; break; }
    if (boom) { torpBlast(t); torps[i] = torps[torps.length - 1]; torps.pop(); }
  }
}

// ---------- colisiones (en 3D) ----------
function collide(dt) {
  const ships = ents.filter(e => e.kind === 'ship' && e.alive);
  for (const s of ships) {
    // asteroides: esferas
    for (const r of rocks) {
      const dx = s.x - r.x, dy = s.y - r.y, dz = s.z - r.z, m = r.r * 0.85 + s.t.r * 0.7;
      if (Math.abs(dx) > m || Math.abs(dy) > m || Math.abs(dz) > m) continue;
      const d = Math.hypot(dx, dy, dz); if (d >= m || d === 0) continue;
      const nx = dx / d, ny = dy / d, nz = dz / d, vn = s.vx * nx + s.vy * ny + s.vz * nz;
      s.x = r.x + nx * m; s.y = r.y + ny * m; s.z = r.z + nz * m;
      if (vn < 0) {
        s.vx -= 1.6 * vn * nx; s.vy -= 1.6 * vn * ny; s.pitch = clamp(s.pitch + nz * 0.5, -0.8, 0.8);
        if (-vn > 60) { damage(s, -vn * 0.05, s.x - nx * s.t.r, s.y - ny * s.t.r, null); spark(s.x - nx * s.t.r, s.y - ny * s.t.r, '#d8c8a8', 6, 120, s.z); if (s === player) SFX.small(0.6); }
      }
    }
    // naves capitales: bloques desde la cubierta (z = 0) hasta su quilla
    for (const c of ents) {
      if (c.kind !== 'cap' || !c.alive || Math.hypot(c.x - s.x, c.y - s.y) > c.R + s.t.r) continue;
      const h = capH(c), rz = s.t.r * 0.6;
      if (s.z > rz || s.z < -h - rz) continue;
      const l = W2L(c, s.x, s.y), inside = polyIn(c.c.poly, l.x, l.y), n = polyNearest(c.c.poly, l.x, l.y);
      if (!inside && n.d > s.t.r * 0.7) continue;
      // sale por donde menos ha entrado: arriba, abajo o por el costado
      const up = rz - s.z, down = s.z + h + rz, side = inside ? n.d + s.t.r * 0.7 : s.t.r * 0.7 - n.d;
      if (inside && up <= down && up <= side) { s.z = rz; if (s.vz < 0) { if (-s.vz > 50) { damage(s, -s.vz * 0.1, s.x, s.y, null); spark(s.x, s.y, '#ffd080', 8, 120, 0); if (s === player) SFX.small(0.7); } s.pitch = Math.max(s.pitch, 0.15); } continue; }
      if (inside && down < side) { s.z = -h - rz; if (s.vz > 0) { if (s.vz > 50) damage(s, s.vz * 0.1, s.x, s.y, null); s.pitch = Math.min(s.pitch, -0.15); } continue; }
      let nx = l.x - n.x, ny = l.y - n.y, d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d; if (inside) { nx = -nx; ny = -ny; }
      const m = s.t.r * 0.7 + 1, w = L2W(c, n.x + nx * m, n.y + ny * m); s.x = w.x; s.y = w.y;
      const ca = Math.cos(c.a), sa = Math.sin(c.a), wx = ca * nx - sa * ny, wy = sa * nx + ca * ny, vn = (s.vx - c.vx) * wx + (s.vy - c.vy) * wy;
      if (vn < 0) { s.vx -= 1.5 * vn * wx; s.vy -= 1.5 * vn * wy; if (-vn > 40) { damage(s, -vn * 0.1, s.x, s.y, null); spark(s.x - wx * 6, s.y - wy * 6, '#ffd080', 8, 120, s.z); if (s === player) SFX.small(0.7); } }
    }
  }
  // cazas entre sí
  for (let i = 0; i < ships.length; i++) for (let j = i + 1; j < ships.length; j++) {
    const a = ships[i], b = ships[j], m = (a.t.r + b.t.r) * 0.7, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    if (Math.abs(dx) > m || Math.abs(dy) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dy, dz); if (d >= m || d === 0) continue;
    const nx = dx / d, ny = dy / d, nz = dz / d, rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz, push = (m - d) / 2;
    a.x -= nx * push; a.y -= ny * push; a.z -= nz * push; b.x += nx * push; b.y += ny * push; b.z += nz * push;
    if (rv < 0) { a.vx += rv * nx * 0.8; a.vy += rv * ny * 0.8; b.vx -= rv * nx * 0.8; b.vy -= rv * ny * 0.8; if (-rv > 60) { damage(a, -rv * 0.025, a.x + nx * 5, a.y + ny * 5, null); damage(b, -rv * 0.025, b.x - nx * 5, b.y - ny * 5, null); } }
  }
}
