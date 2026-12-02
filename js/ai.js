'use strict';
// =====================================================================
//  IA de cazas: persecución con anticipación, pasadas de ataque,
//  evasión, formación, escolta, bombardeo y esquiva de obstáculos
// =====================================================================

const SLOTS = [[-46, -42], [-46, 42], [-92, -84], [-92, 84], [-138, -126], [-138, 126]];
function skillOf(s) {
  if (s.ai.elite) return { aim: 0.02, react: 1, fire: 1 };
  return s.side === 0 ? { aim: 0.07, react: 0.85, fire: 0.9 } : diff();
}
function leadPoint(s, t, spd) {
  const p = aimPoint(t, s), d = Math.hypot(p.x - s.x, p.y - s.y), tt = d / spd;
  const tvx = t.vx || 0, tvy = t.vy || 0;
  return { x: p.x + (tvx - s.vx * 0.6) * tt, y: p.y + (tvy - s.vy * 0.6) * tt, d };
}
function pickTarget(s) {
  const ai = s.ai;
  if (s.side === 0 && player && player.alive && player !== s) {
    if (ai.order === 'attack' && player.target && player.target.alive && isFoe(s, player.target)) return player.target;
  }
  if (ai.forced && ai.forced.alive) return ai.forced;
  let best = null, bs = 1e9;
  const anchor = ai.guard && ai.guard.alive ? ai.guard : null;
  for (const e of ents) {
    if (!e.alive || !isFoe(s, e) || e.god) continue;
    let d = dist(s, e);
    if (anchor && dist(anchor, e) > 1600) continue;
    if (e.kind === 'cap') d = ai.role === 'bomber' ? d * 0.3 : d * 2.5 + 800;
    else {
      if (ai.role === 'bomber') d *= 1.8;
      if (e.t.id === 'drone') d *= 0.8;
      if (ai.threat === e) d *= 0.45;
      if (s.side === 0 && ai.order === 'cover' && e.ai && e.ai.tgt === player) d *= 0.3;
      if (e.ai && e.ai.tgt === s) d *= 0.7;
    }
    if (d < bs) { bs = d; best = e; }
  }
  return best;
}
function avoid(s, aim) {
  // anticipa la posición y se aparta de asteroides y naves capitales
  const look = 1.4, px = s.x + s.vx * look, py = s.y + s.vy * look;
  for (const r of rocks) {
    if (Math.abs(r.x - px) > r.r + 120 || Math.abs(r.y - py) > r.r + 120 || Math.abs(r.z - s.z) > r.r + s.t.r + 15) continue;
    const d = segDist(r.x, r.y, s.x, s.y, px, py);
    if (d < r.r + s.t.r + 18) { const away = Math.atan2(s.y - r.y, s.x - r.x), side = wrap(aim - away) > 0 ? 1 : -1; return away + side * 1.1; }
  }
  for (const c of ents) {
    if (c.kind !== 'cap' || !c.alive || Math.hypot(c.x - px, c.y - py) > c.R + 100 || s.z > 30 || s.z < -capH(c) - 30) continue;
    const l = W2L(c, px, py), n = polyNearest(c.c.poly, l.x, l.y);
    if (polyIn(c.c.poly, l.x, l.y) || n.d < 50) { const w = L2W(c, n.x, n.y), away = Math.atan2(s.y - w.y, s.x - w.x); return polyIn(c.c.poly, l.x, l.y) ? away : wrap(away + (wrap(aim - away) > 0 ? 0.9 : -0.9)); }
  }
  return aim;
}
function aiShip(s, dt) {
  const ai = s.ai, I = s.in, sk = skillOf(s), t = s.t;
  I.fire = false; I.torp = false; I.st = 0; I.boost = false; I.spd = null; I.pitch = null; I.prate = null; I.yrate = null; I.rollIn = 0; I.tz = s.z;
  ai.t -= dt; ai.rt -= dt; ai.torpT = (ai.torpT == null ? rand(6, 14) : ai.torpT) - dt;
  ai.wob = (ai.wob || 0) + dt * rand(0.5, 1.5);
  // dianas de entrenamiento
  if (ai.role === 'drone') {
    I.aim = ai.circle ? s.a + 0.6 : s.a; I.th = ai.circle ? 0.55 : 0;
    if (ai.armed && player && player.alive) {
      const d = dist(s, player), a = angTo(s, player); I.aim = a;
      if (d < 600 && Math.abs(wrap(a - s.a)) < 0.25) fireLasers(s);
    }
    return;
  }
  if (ai.rt <= 0 || !ai.tgt || !ai.tgt.alive) { ai.rt = rand(1, 2) / sk.react; ai.tgt = pickTarget(s); s.target = ai.tgt; }
  const tg = ai.tgt;
  // formación con el jugador cuando no hay enemigos cerca
  const lead = s.side === 0 && player && player.alive && player !== s ? player : null;
  if (lead && ai.order !== 'attack' && (!tg || dist(tg, lead) > 1700) && !(ai.role === 'bomber' && tg && tg.kind === 'cap')) {
    const k = ai.slot || 0, o = SLOTS[k % SLOTS.length], fp = L2W(lead, o[0], o[1]);
    const d = Math.hypot(fp.x - s.x, fp.y - s.y);
    I.tz = lead.z;
    if (d > 70) { I.aim = Math.atan2(fp.y - s.y, fp.x - s.x); I.th = clamp(d / 220, 0.2, 1); I.boost = d > 500; }
    else { I.aim = lead.a; const ahead = (fp.x - s.x) * Math.cos(lead.a) + (fp.y - s.y) * Math.sin(lead.a); I.spd = Math.hypot(lead.vx, lead.vy) + clamp(ahead * 1.5, -60, 60); }
    I.aim = avoid(s, I.aim); return;
  }
  if (!tg) {
    // sin blancos: hacia su punto de reunión o deriva
    const home = ai.home || (ai.guard && ai.guard.alive ? ai.guard : null);
    I.tz = s.z * 0.98;
    if (home && Math.hypot(home.x - s.x, home.y - s.y) > 300) { I.aim = Math.atan2(home.y - s.y, home.x - s.x); I.th = 0.8; }
    else { I.aim = s.a + 0.4; I.th = 0.5; }
    I.aim = avoid(s, I.aim); return;
  }
  const gspd = t.gun.spd, range = gspd * t.gun.life * 0.92;
  const lp = leadPoint(s, tg, gspd), d = lp.d, isCap = tg.kind === 'cap';
  const err = Math.sin(ai.wob * 2.3 + ai.off * 9) * sk.aim * 1.6;
  let aim = Math.atan2(lp.y - s.y, lp.x - s.x) + err;
  // altitud: busca la del blanco (sobre la cubierta si es una nave grande)
  I.tz = isCap ? 40 : zOf(tg) + (tg.vz || 0) * Math.min(d / gspd, 1.5) + err * 120;
  // reacciona a los impactos
  if (G.t - s.hitT < 0.25 && ai.st === 'pursue' && Math.random() < 0.25 * sk.react && !isCap) { ai.st = 'evade'; ai.t = rand(1.5, 3); ai.ev = Math.random() < 0.5 ? 1 : -1; if (Math.random() < 0.5) I.roll = ai.ev; }
  if (ai.st === 'pursue') {
    I.th = 1; I.boost = d > 1200 && s.energy > 60;
    // si el blanco se le ha pasado (cruce de frente o lo tiene a la cola) o está encima, se aleja
    // en línea casi recta un rato antes de volver en un arco abierto, en vez de dar la vuelta en seco
    const close = isCap ? 260 : 120 + ai.off * 40, behindMe = !isCap && d < 380 && Math.abs(wrap(angTo(s, tg) - s.a)) > 2.2;
    // dando vueltas sin poder apuntar (le ganan el giro): se separa para rehacer la pasada
    ai.circ = !isCap && d < 500 && Math.abs(wrap(angTo(s, tg) - s.a)) > 0.9 ? (ai.circ || 0) + dt : 0;
    if ((d < close && (isCap || Math.random() < dt * 3)) || (behindMe && Math.random() < dt * 0.8) || ai.circ > rand(2, 4)) { ai.circ = 0; ai.st = 'break'; ai.t = isCap ? rand(2.2, 3.2) : rand(1.4, 2.6); ai.ba = s.a + (Math.random() < 0.5 ? 1 : -1) * rand(0.25, 0.7); ai.bz = clamp(s.z + rand(-1, 1) * 220, -ZMAX + 60, ZMAX - 60); }
    // si el blanco está más cerca que el láser y casi de cara, reduce para no pasarse
    if (!isCap && d < 220 && Math.abs(wrap(aim - s.a)) < 0.4) I.th = -0.4;
  } else if (ai.st === 'break') {
    aim = ai.ba; I.th = isCap ? 1 : 0.55; I.boost = isCap && s.energy > 30; I.tz = isCap ? 120 : ai.bz;
    if (ai.t <= 0) ai.st = 'pursue';
  } else if (ai.st === 'evade') {
    const src = ai.threat && ai.threat.alive ? ai.threat : tg;
    // evasión: eses amplias alejándose del atacante, sin turbo (se le puede seguir)
    aim = Math.atan2(s.y - src.y, s.x - src.x) + ai.ev * (0.7 + Math.sin(G.t * 1.6 + ai.off * 5) * 0.7); I.th = 0.5; I.tz = clamp(s.z + ai.ev * Math.sin(G.t * 1.2 + ai.off) * 200, -ZMAX + 40, ZMAX - 40);
    if (ai.t <= 0) ai.st = 'pursue';
  }
  I.aim = avoid(s, aim);
  // disparo
  const off = Math.abs(wrap(Math.atan2(lp.y - s.y, lp.x - s.x) - s.a)), tol = 0.06 + Math.atan2(isCap ? 60 : tg.t.r, Math.max(d, 1));
  if (ai.st !== 'break' && d < range && off < tol + sk.aim * 0.5 && Math.abs(zOf(tg) - s.z) < d * 0.5 + 20 && Math.random() < sk.fire && s.energy > 25) I.fire = true;
  if (I.fire) fireLasers(s);
  // torpedos: los bombarderos contra naves grandes; los cazas, de vez en cuando
  updateLock(s, dt);
  if (s.locked && s.torps > 0 && ai.torpT <= 0) {
    const want = isCap ? d < 1100 : (ai.role === 'bomber' ? false : d < 900 && Math.random() < 0.5);
    if (want && fireTorp(s)) ai.torpT = isCap ? rand(3, 5) : rand(22, 36) / sk.react;
    else ai.torpT = 0.5;
  }
}
