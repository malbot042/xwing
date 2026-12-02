'use strict';
// =====================================================================
//  Control del jugador, arranque de partida y reglas de cada modo
// =====================================================================

const mode = () => MODES[G.modeI].id;
const myShipId = () => ROSTER[G.fac][G.shipI % 4];
const rivalShipId = () => ROSTER[otherFac(G.fac)][G.rivalI % 4];
const worldMouse = () => ({ x: G.cam.x - W / 2 + mouse.x, y: G.cam.y - H / 2 + mouse.y });

function resetWorld() {
  ents = []; shots = []; torps = []; parts = []; fx = []; pickups = []; gates = []; rocks = []; cells.clear();
  G.seed = (Math.random() * 1e9) | 0; G.gone = new Set(); G.rockMul = 1; G.field = null; G.clear = [];
  G.t = 0; G.msgs = []; G.banner = null; G.hurt = 0; G.shake = 0; G.hitMark = 0; G.over = null; G.overT = 0; G.capKills = 0;
  G.objs = []; G.waypts = []; G.inten = 0; G.tap = {}; G.time = 0; G.timer = 0; G.order = 'free'; G.spectate = null;
}
function makePlayer(x, y, a) {
  player = spawnShip(myShipId(), 0, x, y, a, { ai: false, name: 'LIDER' });
  player.isPlayer = true; return player;
}
function wingmen(n, x, y, a, list) {
  const F = FAC[G.fac], out = [];
  for (let i = 0; i < n; i++) {
    const o = SLOTS[i], c = Math.cos(a), s = Math.sin(a);
    const w = spawnShip(list ? list[i % list.length] : pick(FIGHTERS[G.fac]), 0, x + c * o[0] - s * o[1], y + s * o[0] + c * o[1], a, { name: F.wing + ' ' + (i + 2) });
    w.ai.slot = i; w.ai.order = 'free'; out.push(w);
  }
  return out;
}
function enemyGroup(n, x, y, a, list, o = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const id = pick(list), e = spawnShip(id, 1, x + rand(-120, 120), y + rand(-120, 120), a, { name: 'BANDIDO', role: o.role || (BOMBERS[otherFac(G.fac)].includes(id) ? 'bomber' : 'fighter') });
    if (o.guard) e.ai.guard = o.guard; if (o.forced) e.ai.forced = o.forced; if (o.home) e.ai.home = o.home;
    out.push(e);
  }
  return out;
}
const alive = (side, kind = 'ship') => ents.filter(e => e.alive && e.side === side && e.kind === kind && !(e.t && e.t.id === 'drone'));

function startGame() {
  savePrefs(); resetWorld();
  G.state = 'play'; G.mode = mode(); G.result = null;
  const M = MODES_IMPL[G.mode]; G.impl = M; M.setup();
  G.cam.x = player.x; G.cam.y = player.y;
  SFX.hyper();
}

// ---------- control del jugador ----------
function controlPlayer(dt) {
  const p = player, I = p.in, wm = worldMouse();
  I.pitch = null; I.prate = null; p.gunDir = null;
  if (OPTS.cockpit) {
      // mando suave, como la palanca de un avión planeando: al pulsar, la palanca se inclina poco a
    // poco (más rápido cuanto más tiempo la mantienes); al soltar, vuelve despacio al centro
    const yaw = pad && Math.abs(pad.mx) > 0.2 ? pad.mx : (K('d') ? 1 : 0) - (K('a') ? 1 : 0);
    const pit = pad && Math.abs(pad.my) > 0.2 ? -pad.my : (K('w') ? 1 : 0) - (K('s') ? 1 : 0);
    const stick = (v, t) => { const d = t - v, k = t && Math.sign(t) !== Math.sign(v) && v ? 2.4 : t ? 0.8 + Math.abs(v) * 0.8 : 2; return v + clamp(d, -k * dt, k * dt); };
    p.sy = stick(p.sy || 0, yaw); p.sp = stick(p.sp || 0, pit);
    const curve = v => v * Math.abs(v) * 0.4 + v * 0.6;   // precisión en el centro
    // la mira también dirige: si se aparta del morro, la nave gira y cabecea suavemente hacia ella
    let ay = 0, ap = 0;
    const cpn = Math.cos(p.pitch), nq = CAM.ok ? ckPt(p.x + Math.cos(p.a) * cpn * 900, p.y + Math.sin(p.a) * cpn * 900, p.z + Math.sin(p.pitch) * 900) : null;
    if (nq) {
      const Rr = Math.tan(GUN_CONE) * CKf, dz = v => Math.abs(v) < 0.12 ? 0 : v - Math.sign(v) * 0.12;
      const c = Math.cos(-CKr), sn = Math.sin(-CKr), mx = mouse.x - nq.x, my = mouse.y - nq.y;
      ay = clamp(dz((mx * c - my * sn) / Rr), -1, 1) * 0.35; ap = -clamp(dz((mx * sn + my * c) / Rr), -1, 1) * 0.35;
    }
    // boca abajo, girar a la derecha de la nave es girar a la izquierda del mundo
    const inv = Math.cos(p.pitch) < 0 ? -1 : 1;
    I.aim = p.a + clamp(curve(p.sy) + ay, -1, 1) * inv * p.t.turn * 0.6 / 4.5;
    // W/S mandan la velocidad de cabeceo: manteniendo W, la nave da un rizo completo
    I.prate = clamp(curve(p.sp) + ap, -1, 1);
    if (pad && Math.abs(pad.ax) + Math.abs(pad.ay) > 0.2) { mouse.x = W / 2 + pad.ax * W * 0.3; mouse.y = Math.round(H * 0.44) + pad.ay * H * 0.3; }
    cockpitAim(p, dt);
  }
  // vista cenital: la altitud se ajusta sola hacia el blanco o el siguiente objetivo
  else {
    const w = G.waypts.find(w => w.z != null); I.tz = p.target && p.target.alive ? zOf(p.target) + (p.target.kind === 'cap' ? 40 : 0) : w ? w.z : p.z * 0.98;
    if (pad && (Math.abs(pad.ax) + Math.abs(pad.ay) > 0.3)) I.aim = Math.atan2(pad.ay, pad.ax);
    else if (Math.hypot(wm.x - p.x, wm.y - p.y) > 6) I.aim = Math.atan2(wm.y - p.y, wm.x - p.x);
  }
  if (OPTS.cockpit) {
    // gas: flechas arriba/abajo (o X para frenar); sin tocar, velocidad de crucero
    I.th = (K('arrowup') ? 1 : 0) - (K('arrowdown') || K('x') ? 1 : 0);
    const tap = k => { const r = pressed[k] && G.t - (G.tap[k] || -9) < 0.3; if (pressed[k]) G.tap[k] = G.t; return r; };
    if (tap('a') || pressed.arrowleft) I.roll = -1; else if (tap('d') || pressed.arrowright) I.roll = 1;
    if (pad && pressed.padroll) I.roll = pad.mx < 0 ? -1 : 1;
  } else {
    I.th = (K('w') || K('arrowup') ? 1 : 0) - (K('s') || K('arrowdown') ? 1 : 0);
    // A / D: tonel lateral (esquiva)
    if (pressed.a || pressed.arrowleft) I.roll = -1; else if (pressed.d || pressed.arrowright) I.roll = 1;
    if (pad) { if (Math.abs(pad.my) > 0.3) I.th = clamp(-pad.my, -1, 1); if (pressed.padroll) I.roll = pad.mx < 0 ? -1 : 1; }
  }
  I.boost = K('shift') || K(' ');
  if (mouse.down || K('padfire') || K('j')) fireLasers(p);
  if (pressed.rmb || pressed.padtorp || pressed.f || pressed.k) {
    // el torpedo fija el blanco bajo la mira si no hay otro
    if (!p.target) { const c = enemyNearCursor(140); if (c) setTarget(c); }
    if (!fireTorp(p)) { if (p.torps <= 0) { SFX.deny(); toast('SIN ' + (TORP[p.t.torp] ? TORP[p.t.torp].short : 'TORPEDOS')); } }
  }
  if (p.t.turret) turretGunner(p, dt);
  // blancos: R el más cercano a la mira, Q / Tab el siguiente por distancia, E el que te ataca
  if (pressed.r) { const c = enemyNearCursor(1e9); if (c) setTarget(c); }
  if (pressed.q || pressed.tab) cycleTarget();
  if (pressed.e) { const a = ents.filter(e => e.alive && e.kind === 'ship' && isFoe(p, e) && e.ai && e.ai.tgt === p).sort((a, b) => dist(a, p) - dist(b, p))[0]; if (a) setTarget(a); else SFX.deny(); }
  if (p.target && !p.target.alive) p.target = null;
  updateLock(p, dt);
  // órdenes a la escuadra
  if (G.wingOrders) {
    const ord = pressed['1'] ? 'attack' : pressed['2'] ? 'cover' : pressed['3'] ? 'free' : null;
    if (ord) {
      if (ord === 'attack' && !p.target) { SFX.deny(); toast('FIJA UN BLANCO PRIMERO (R)'); }
      else { G.order = ord; for (const w of alive(0)) if (w.ai) { w.ai.order = ord; w.ai.rt = 0; } radio(FAC[G.fac].wing + ' 2', ord === 'attack' ? 'RECIBIDO, A POR SU BLANCO.' : ord === 'cover' ? 'TE CUBRIMOS, LIDER.' : 'LIBRE ACCION. CAZAD.'); }
    }
  }
  setEngine(p.th, p.boost);
}
// vista trasera: los cañones apuntan al punto del espacio bajo la mira (dentro de un cono delante
// del morro). Si la mira está sobre un enemigo lo enfoca: pasa a ser el blanco y los disparos van a
// su punto de anticipación
const GUN_CONE = 0.45;
function cockpitAim(p, dt) {
  if (!CAM.ok) { p.gunDir = null; return; }
  let foc = null, fd = 22;
  for (const e of ents) {
    if (!e.alive || !isFoe(p, e)) continue;
    const ap = aimPoint(e, p), q = ckPt(ap.x, ap.y, zOf(e)); if (!q || q.f > 1700) continue;
    let d = Math.hypot(q.x - mouse.x, q.y - mouse.y) - (e.kind === 'ship' ? e.t.r * CK.big * q.s : 10);
    if (e.kind === 'ship') { const lp = leadPoint(p, e, p.t.gun.spd), lq = ckPt(lp.x, lp.y, zOf(e) + (e.vz || 0) * lp.d / p.t.gun.spd); if (lq) d = Math.min(d, Math.hypot(lq.x - mouse.x, lq.y - mouse.y) - 4); }
    if (d < fd) { fd = d; foc = e; }
  }
  p.focus = foc;
  let tx, ty, tz;
  if (foc) {
    p.focusT = (p.focusT || 0) + dt;
    if (p.focusT > 0.2 && p.target !== foc) setTarget(foc);
    const gs = p.t.gun.spd, lp = foc.kind === 'ship' ? leadPoint(p, foc, gs) : Object.assign({ d: dist(p, foc) }, aimPoint(foc, p)), tt = lp.d / gs;
    tx = lp.x; ty = lp.y; tz = zOf(foc) + ((foc.vz || 0) - p.vz * 0.6) * tt;
  } else {
    p.focusT = 0;
    // rayo de la cámara a través de la mira (deshaciendo el alabeo), hasta 500 m
    const dx = mouse.x - W / 2, dy = mouse.y - CKh, c = Math.cos(-CKr), s = Math.sin(-CKr);
    const l = (dx * c - dy * s) / CKf, u = -(dx * s + dy * c) / CKf, n = Math.hypot(1, l, u);
    const cp = Math.cos(CAM.vp), sp = Math.sin(CAM.vp), f0 = (cp - u * sp) / n, dz = (sp + u * cp) / n, ll = l / n, ca = Math.cos(CAM.a), sa = Math.sin(CAM.a);
    const D = 500; tx = CAM.x + (f0 * ca - ll * sa) * D; ty = CAM.y + (f0 * sa + ll * ca) * D; tz = CAM.z + dz * D;
  }
  // dirección desde la nave, en el marco de la nave, limitada al cono de los cañones
  const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, ca = Math.cos(p.a), sa = Math.sin(p.a), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
  const f0 = dx * ca + dy * sa; let l = -dx * sa + dy * ca, f = f0 * cp + dz * sp, u = -f0 * sp + dz * cp;
  let n = Math.hypot(f, l, u) || 1; f /= n; l /= n; u /= n;
  p.gunOut = Math.acos(clamp(f, -1, 1)) > GUN_CONE;
  if (p.gunOut) { const k = Math.sin(GUN_CONE) / (Math.hypot(l, u) || 1); f = Math.cos(GUN_CONE); l *= k; u *= k; }
  const g0 = f * cp - u * sp, gz = f * sp + u * cp;
  p.gunDir = { x: g0 * ca - l * sa, y: g0 * sa + l * ca, z: gz };
}
function enemyNearCursor(maxD) {
  if (OPTS.cockpit) {
    // vista trasera: el enemigo que se ve más cerca del punto de mira
    let best = null, bs = 1e9;
    for (const e of ents) { if (!e.alive || !isFoe(player, e)) continue; const ap = aimPoint(e, player), q = ckPt(ap.x, ap.y, zOf(e)); if (!q) continue; const sc = Math.hypot(q.x - mouse.x, q.y - mouse.y) + q.f / 60; if (sc < bs) { bs = sc; best = e; } }
    return best;
  }
  const wm = worldMouse(); let best = null, bd = maxD;
  for (const e of ents) { if (!e.alive || !isFoe(player, e)) continue; const p = e.kind === 'cap' ? e : e, d = Math.hypot(p.x - wm.x, p.y - wm.y) - (e.kind === 'cap' ? e.R * 0.6 : 0); if (d < bd) { bd = d; best = e; } }
  return best;
}
function setTarget(e) { if (player.target !== e) { player.target = e; player.lock = 0; player.locked = false; SFX.sw(); } }
function cycleTarget() {
  const list = ents.filter(e => e.alive && isFoe(player, e)).sort((a, b) => dist(a, player) - dist(b, player));
  if (!list.length) return; const i = list.indexOf(player.target); setTarget(list[(i + 1) % list.length]);
}
function toast(t) { G.toast = { t, life: 1.6 }; }

// ---------- bucle de la partida ----------
function updateGame(dt) {
  G.time += dt;
  if (player && player.alive) controlPlayer(dt); else engineOff();
  for (const e of ents) if (e.alive && e.kind === 'ship') { if (e.ai && e !== player) { aiShip(e, dt); if (e.t.turret) turretGunner(e, dt); } shipPhysics(e, dt); }
  for (const e of ents) if (e.alive && e.kind === 'cap') updateCap(e, dt);
  if (OPTS.cockpit) updateChase(dt); else CAM.ok = false;
  collide(dt); updateShots(dt); updateTorps(dt); updateRocks(dt); updateParts(dt);
  ents = ents.filter(e => e.alive || e === player);
  for (const p of pickups) { p.a += dt; if (!p.got && player && player.alive && Math.hypot(p.x - player.x, p.y - player.y) < 22 && (!OPTS.cockpit || Math.abs(p.z - player.z) < 30)) { p.got = true; SFX.pickup(); if (G.impl.onPickup) G.impl.onPickup(p); } }
  G.impl.update(dt);
  // cámara: sigue a la nave (o al compañero que se observa) y se adelanta hacia la mira
  const f = player && player.alive ? player : G.spectate && G.spectate.alive ? G.spectate : null;
  if (f) {
    const ck = OPTS.cockpit && f === player, mx = ck ? Math.cos(f.a) * 350 : (mouse.x - W / 2) * 0.28, my = ck ? Math.sin(f.a) * 350 : (mouse.y - H / 2) * 0.28, tx = f.x + f.vx * 0.25 + (f === player ? mx : 0), ty = f.y + f.vy * 0.25 + (f === player ? my : 0);
    G.cam.x = lerp(G.cam.x, tx, clamp(dt * 6, 0, 1)); G.cam.y = lerp(G.cam.y, ty, clamp(dt * 6, 0, 1));
  }
  // intensidad para la música
  let n = 0; if (player) for (const e of ents) if (e.alive && e.side === 1 && dist(e, player) < 900) n++;
  G.inten = lerp(G.inten, clamp(n / 4, 0, 1), dt);
  for (const m of G.msgs) m.t -= dt; G.msgs = G.msgs.filter(m => m.t > 0);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  if (G.toast) { G.toast.life -= dt; if (G.toast.life <= 0) G.toast = null; }
  if (G.over) { G.overT += dt; if (G.overT > 2.5) finish(); }
}
function endGame(win, why) { if (G.over) return; G.over = { win, why }; G.overT = 0; banner(win ? 'VICTORIA' : 'DERROTA', why, win ? '#7dff3a' : '#ff4a3a', 3); (win ? SFX.win : SFX.lose)(); }
function finish() {
  engineOff();
  G.result = { win: G.over.win, why: G.over.why, time: G.time, kills: player ? player.kills : 0, mode: G.mode };
  if (G.over.win && G.mode === 'mission') { const k = G.fac + ':' + MISSIONS[G.missionI].id; if (!DONE[k] || G.time < DONE[k]) DONE[k] = Math.round(G.time); store.set('done', DONE); }
  G.state = 'result';
}
function onShipDown(s, killer) {
  if (s === player) {
    engineOff();
    if (G.impl.onPlayerDown) G.impl.onPlayerDown(); return;
  }
  if (killer === player) radio('', 'DERRIBO CONFIRMADO: ' + s.t.name, '#7dff3a');
  else if (s.side === 0 && s.t.id !== 'drone') radio(s.name, pick(['¡ME HAN DADO! ¡SALTO!', '¡PIERDO EL CONTROL!', '¡DEMASIADOS!']), '#ff8a6a');
  if (G.impl.onShipDown) G.impl.onShipDown(s, killer);
}
function onCapDown(c) { if (G.impl.onCapDown) G.impl.onCapDown(c); }
function onCapArrive(c) { if (G.impl.onCapArrive) G.impl.onCapArrive(c); }
function onGenDown(c, src) { radio('', c.gens.some(g => g.hp > 0) ? 'GENERADOR DESTRUIDO' : 'ESCUDOS ABAJO: ¡A POR EL CASCO!', '#7fe6ff'); }
// cuando cae el jugador en los modos de escuadra pilota a un compañero vivo
function takeOverWingman() {
  const w = alive(0).filter(e => e !== player).sort((a, b) => dist(a, G.cam) - dist(b, G.cam))[0];
  if (!w) return false;
  player = w; w.ai = null; w.isPlayer = true; w.name = 'LIDER'; G.spectate = null;
  radio('', 'AHORA PILOTAS ' + w.t.name, '#7dff3a'); return true;
}

// ---------- modos ----------
const MODES_IMPL = {
  // ENTRENAMIENTO: dianas fijas y móviles, circuito de anillos, sin muerte
  train: {
    setup() {
      G.rockMul = 0.6; G.clear = [{ x: 0, y: 0, r: 700 }];
      makePlayer(0, 0, -Math.PI / 2); player.god = true;
      this.armed = false; this.course(); this.targets();
      banner('ENTRENAMIENTO', 'VUELA, DISPARA Y PRUEBA LOS TORPEDOS', '#7fe6ff');
      radio('INSTRUCTOR', 'WASD PARA VOLAR, EL RATON APUNTA EL MORRO.');
      setTimeout(() => G.state === 'play' && G.mode === 'train' && radio('INSTRUCTOR', 'R FIJA BLANCO. MANTENLO DELANTE PARA BLOCAR TORPEDOS.'), 4500);
      setTimeout(() => G.state === 'play' && G.mode === 'train' && radio('INSTRUCTOR', 'CRUZA LOS ANILLOS EN ORDEN. T NUEVAS DIANAS, O DIANAS ARMADAS.'), 9500);
    },
    targets() {
      for (const e of ents) if (e.kind === 'ship' && e.t.id === 'drone') e.alive = false;
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, d = spawnShip('drone', 1, player.x + Math.cos(a) * 420, player.y + Math.sin(a) * 420, a, { role: 'drone' }); d.ai.armed = this.armed; d.vx = d.vy = 0; }
      for (let i = 0; i < 3; i++) { const a = rand(0, 6.283), d = spawnShip('drone', 1, player.x + Math.cos(a) * 900, player.y + Math.sin(a) * 900, a + 1.5, { role: 'drone' }); d.ai.circle = true; d.ai.armed = this.armed; }
    },
    course() {
      gates = []; let x = 0, y = -600, a = -Math.PI / 2;
      for (let i = 0; i < 10; i++) { gates.push({ x, y, z: i ? rand(-160, 160) : 0, r: 46, i }); a += rand(-0.9, 0.9); const d = rand(450, 650); x += Math.cos(a) * d; y += Math.sin(a) * d; }
      this.gi = 0; this.gT = 0; this.best = store.get('gates', 0);
    },
    update(dt) {
      const p = player;
      if (p.hull < p.maxHull) p.hull = Math.min(p.maxHull, p.hull + 10 * dt);
      p.torps = Math.max(p.torps, p.t.nt > 0 && G.frame % 300 === 0 ? p.t.nt : p.torps);
      if (pressed.t) { this.targets(); toast('NUEVAS DIANAS'); }
      if (pressed.o) { this.armed = !this.armed; for (const e of ents) if (e.alive && e.ai && e.ai.role === 'drone') e.ai.armed = this.armed; toast(this.armed ? 'DIANAS ARMADAS' : 'DIANAS DESARMADAS'); }
      if (pressed.g) { this.course(); toast('CIRCUITO REINICIADO'); }
      const g = gates[this.gi];
      if (this.gi > 0) this.gT += dt;
      if (g && Math.hypot(p.x - g.x, p.y - g.y) < g.r && (!OPTS.cockpit || Math.abs(p.z - g.z) < g.r)) {
        this.gi++; SFX.gate();
        if (this.gi >= gates.length) { const t = this.gT; banner('CIRCUITO COMPLETADO', t.toFixed(1) + ' S' + (!this.best || t < this.best ? ' · NUEVO RECORD' : ''), '#7dff3a'); if (!this.best || t < this.best) { this.best = t; store.set('gates', t); } this.course(); }
      }
      if (alive(1).length === 0 && !ents.some(e => e.alive && e.t && e.t.id === 'drone')) this.targets();
      G.objs = [g ? 'ANILLO ' + (this.gi + 1) + '/' + gates.length + (this.gi ? '  ' + this.gT.toFixed(1) + ' S' : '') : '', this.best ? 'RECORD ' + this.best.toFixed(1) + ' S' : '', 'DIANAS: T NUEVAS · O ' + (this.armed ? 'ARMADAS' : 'DESARMADAS') + ' · G CIRCUITO'];
      G.waypts = g ? [{ x: g.x, y: g.y, z: g.z, col: '#ffd23a', label: 'ANILLO' }] : [];
    },
  },

  // DUELO 1 VS 1 al mejor de tres rondas
  duel: {
    setup() { G.rockMul = 0.5; this.score = [0, 0]; this.round = 0; this.next(); },
    next() {
      this.round++; this.wait = 0;
      for (const e of ents) e.alive = false; ents = []; shots = []; torps = [];
      const cx = (G.cam.x || 0), cy = (G.cam.y || 0);
      G.clear = [{ x: cx, y: cy, r: 900 }]; cells.clear(); rockTick = 0;
      makePlayer(cx - 600, cy, 0);
      const r = spawnShip(rivalShipId(), 1, cx + 600, cy, Math.PI, { name: 'AS ENEMIGO', hullMul: 1.15 }); r.ai.elite = G.diffI === 2; r.ai.forced = player;
      this.rival = r;
      banner('RONDA ' + this.round, 'TU ' + player.t.name + ' CONTRA ' + r.t.name, '#ffd23a', 2.5);
    },
    update(dt) {
      if (this.wait) { this.wait -= dt; if (this.wait <= 0) { if (Math.max(...this.score) >= 2) endGame(this.score[0] >= 2, 'DUELO ' + this.score[0] + ' - ' + this.score[1]); else this.next(); } }
      if (this.rival.alive && !this.wait) this.rival.ai.forced = player.alive ? player : null;
      G.objs = ['RONDA ' + this.round + ' · ' + this.score[0] + ' - ' + this.score[1], 'GANA QUIEN LLEGUE A 2'];
      G.waypts = [];
    },
    roundOver(w) { if (this.wait || G.over) return; this.score[w]++; this.wait = 2.5; banner(w === 0 ? 'RONDA GANADA' : 'RONDA PERDIDA', this.score[0] + ' - ' + this.score[1], w === 0 ? '#7dff3a' : '#ff4a3a', 2.2); if (Math.max(...this.score) >= 2) this.wait = 0.01; },
    onShipDown(s) { if (s === this.rival) this.roundOver(0); },
    onPlayerDown() { this.roundOver(1); },
  },

  // BATALLA 5 VS 5: escuadrones mixtos; si caes, tomas un compañero
  squad: {
    setup() {
      G.rockMul = 0.8; G.wingOrders = true; G.clear = [{ x: 0, y: 0, r: 500 }, { x: 2400, y: 0, r: 500 }];
      makePlayer(0, 0, 0);
      const mine = ROSTER[G.fac].filter(id => id !== myShipId()), ef = otherFac(G.fac);
      wingmen(4, 0, 0, 0, [...mine, ROSTER[G.fac][0]]);
      const elist = [...ROSTER[ef], ROSTER[ef][0]];
      for (let i = 0; i < 5; i++) { const id = elist[i], e = spawnShip(id, 1, 2400 + rand(-80, 80), (i - 2) * 70, Math.PI, { name: 'BANDIDO ' + (i + 1) }); }
      banner('BATALLA 5 VS 5', 'ELIMINA AL ESCUADRON ENEMIGO', '#ffd23a');
      radio(FAC[G.fac].wing + ' 2', 'EN FORMACION. 1 ATACAR TU BLANCO, 2 CUBRIRTE, 3 LIBRE.');
    },
    update(dt) {
      const a = alive(0).length, e = alive(1).length;
      if (!G.over) { if (e === 0) endGame(true, 'ESCUADRON ENEMIGO ELIMINADO'); else if (a === 0) endGame(false, 'TU ESCUADRON HA CAIDO'); }
      if (!player.alive && !G.over) { if (pressed.enter || pressed[' '] || pressed.lmb) { takeOverWingman(); } }
      G.objs = ['ALIADOS ' + a + ' · ENEMIGOS ' + e, 'ORDENES: 1 ATACAR · 2 CUBRIRME · 3 LIBRE (' + ({ attack: 'ATACAR', cover: 'CUBRIR', free: 'LIBRE' })[G.order] + ')'];
      if (!player.alive && a) G.objs.push('ENTER: PILOTAR A UN COMPAÑERO');
      G.waypts = [];
    },
    onPlayerDown() { G.spectate = alive(0)[0] || null; if (alive(0).length) radio('', 'HAS CAIDO. ENTER PARA PILOTAR A UN COMPAÑERO.', '#ffd23a'); },
  },

  mission: {
    setup() { G.wingOrders = true; this.m = MISSIONS[G.missionI]; this.st = 0; this.T = 0; MISSION_IMPL[this.m.id].setup.call(this); banner(this.m.name, this.m.brief(G.fac)[0], '#ffd23a', 4); },
    update(dt) { this.T += dt; MISSION_IMPL[this.m.id].update.call(this, dt); if (player.alive === false && !G.over) { if (alive(0).length && (pressed.enter || pressed[' '])) takeOverWingman(); } },
    onPlayerDown() { if (alive(0).filter(e => e !== player).length) { G.spectate = alive(0)[0]; radio('', 'HAS CAIDO. ENTER PARA PILOTAR A UN COMPAÑERO.', '#ffd23a'); } else endGame(false, 'HAS SIDO DERRIBADO'); },
    onShipDown(s, k) { const f = MISSION_IMPL[this.m.id].onShipDown; if (f) f.call(this, s, k); if (!player.alive && !alive(0).length) endGame(false, 'TU ESCUADRON HA CAIDO'); },
    onCapDown(c) { const f = MISSION_IMPL[this.m.id].onCapDown; if (f) f.call(this, c); },
    onCapArrive(c) { const f = MISSION_IMPL[this.m.id].onCapArrive; if (f) f.call(this, c); },
    onPickup(p) { const f = MISSION_IMPL[this.m.id].onPickup; if (f) f.call(this, p); },
  },
};

// ---------- misiones ----------
const EF = () => otherFac(G.fac);
function spawnRing(n, list, d, o) { const a = rand(0, 6.283), x = player.x + Math.cos(a) * d, y = player.y + Math.sin(a) * d; radio('CONTROL', 'CONTACTOS: ' + n + ' CAZAS ENEMIGOS ENTRANDO.', '#ffd23a'); return enemyGroup(n, x, y, a + Math.PI, list, o); }
const MISSION_IMPL = {
  patrol: {
    setup() {
      G.rockMul = 1; G.clear = [{ x: 0, y: 0, r: 600 }];
      makePlayer(0, 0, 0); wingmen(3, 0, 0, 0); this.wave = 0; this.wT = 3;
    },
    update(dt) {
      const e = alive(1).length;
      if (!e && !G.over) {
        if (this.wave >= 3) { endGame(true, 'SECTOR DESPEJADO'); }
        else { this.wT -= dt; if (this.wT <= 0) { this.wave++; this.wT = 6; const n = Math.round((1 + this.wave * 2) * diff().n); const mine = alive(0).length; if (this.wave > 1 && mine < 4) { wingmen(Math.min(2, 4 - mine), player.x - 300, player.y, player.a).forEach((w, i) => w.ai.slot = 3 + i); radio('CONTROL', 'REFUERZOS EN CAMINO.', '#7dff3a'); } spawnRing(n, this.wave === 3 ? [...FIGHTERS[EF()], 'tiea', 'tiei'].filter(id => SHIPS[id].fac === EF()) : FIGHTERS[EF()], 1800); banner('OLEADA ' + this.wave + '/3', '', '#ffd23a', 2); } }
      }
      G.objs = ['OLEADA ' + this.wave + '/3 · ENEMIGOS ' + e, 'ALIADOS ' + alive(0).length];
      G.waypts = [];
    },
  },
  escort: {
    setup() {
      G.rockMul = 0.7; const goal = { x: 7000, y: rand(-1500, 1500) }; this.goal = goal; G.clear = [{ x: 0, y: 0, r: 700 }, goal];
      makePlayer(-200, 0, 0); wingmen(3, -200, 0, 0);
      this.convoy = []; this.arrived = 0; this.lost = 0;
      for (let i = 0; i < 3; i++) {
        const c = spawnCap('trans', 0, G.fac, 120 + i * 190, (i - 1) * 150, 0, { name: 'TRANSPORTE ' + (i + 1) });
        c.speed = 45; c.route = [{ x: goal.x * 0.5, y: goal.y * 0.5 + (i - 1) * 150 }, { x: goal.x + (i - 1) * 60, y: goal.y + (i - 1) * 150 }]; this.convoy.push(c);
      }
      this.wT = 12; this.wave = 0;
      radio('CONVOY', 'TRANSPORTES EN RUTA. NO NOS DEJEIS SOLOS.');
    },
    update(dt) {
      this.wT -= dt;
      if (this.wT <= 0 && this.convoy.some(c => c.alive && c.route && c.route.length)) {
        this.wave++; this.wT = 36 / diff().n;
        const tg = pick(this.convoy.filter(c => c.alive)), a = rand(0, 6.283), x = tg.x + Math.cos(a) * 1700, y = tg.y + Math.sin(a) * 1700;
        enemyGroup(Math.round(diff().n) + (this.wave > 2 ? 1 : 0), x, y, a + Math.PI, BOMBERS[EF()], { role: 'bomber', forced: tg });
        enemyGroup(Math.round(2 * diff().n), x, y, a + Math.PI, FIGHTERS[EF()]);
        radio('CONTROL', 'BOMBARDEROS HACIA EL ' + tg.name + '.', '#ffd23a');
      }
      const live = this.convoy.filter(c => c.alive && !c.home);
      if (!G.over) { if (this.arrived >= 2) endGame(true, this.arrived + ' TRANSPORTES A SALVO'); else if (3 - this.lost < 2) endGame(false, 'EL CONVOY HA CAIDO'); }
      G.objs = ['TRANSPORTES: ' + live.length + ' EN RUTA · ' + this.arrived + ' A SALVO · ' + this.lost + ' PERDIDOS', 'DISTANCIA AL SALTO ' + Math.round(Math.min(...live.map(c => Math.hypot(this.goal.x - c.x, this.goal.y - c.y)), 99999) / 10) + ' M'];
      G.waypts = [{ x: this.goal.x, y: this.goal.y, col: '#7fe6ff', label: 'SALTO' }, ...live.map(c => ({ x: c.x, y: c.y, col: '#7dff3a', label: '', ent: c }))];
    },
    onCapArrive(c) { if (!c.alive) return; c.home = true; this.arrived++; c.alive = false; addFx('ring', c.x, c.y, 120, 0.6, null, { col: 'rgba(200,230,255,' }); SFX.hyper(); radio(c.name, 'SALTAMOS. ¡GRACIAS, ESCOLTA!', '#7dff3a'); },
    onCapDown(c) { if (this.convoy.includes(c)) { this.lost++; radio('CONTROL', '¡HEMOS PERDIDO EL ' + c.name + '!', '#ff8a6a'); } },
  },
  assault: {
    setup() {
      G.rockMul = 0.5; G.clear = [{ x: 0, y: 0, r: 600 }, { x: 3600, y: 0, r: 900 }];
      makePlayer(0, 0, 0); wingmen(4, 0, 0, 0, G.fac === 'reb' ? ['ywing', 'bwing', 'xwing', 'xwing'] : ['tieb', 'tieb', 'tie', 'tiei']);
      for (const w of alive(0)) if (w !== player && BOMBERS[G.fac].includes(w.id)) w.ai.role = 'bomber';
      this.caps = [];
      if (G.fac === 'reb') { const c = spawnCap('sd', 1, 'imp', 3600, 0, Math.PI, { name: 'DESTRUCTOR ESTELAR' }); c.speed = 6; c.launch = { t: 15, every: 25 }; this.caps.push(c); }
      else { const c = spawnCap('frig', 1, 'reb', 3600, -150, Math.PI * 0.9, { name: 'FRAGATA REBELDE' }); c.speed = 10; c.launch = { t: 15, every: 28 }; this.caps.push(c); this.caps.push(spawnCap('corv', 1, 'reb', 3500, 350, Math.PI * 0.9, { name: 'CORBETA REBELDE' })); }
      enemyGroup(Math.round(3 * diff().n), 3000, 0, Math.PI, FIGHTERS[EF()], { home: this.caps[0] });
      radio('CONTROL', G.fac === 'reb' ? 'LOS GENERADORES ESTAN EN LA TORRE. TORPEDOS A LAS CUPULAS.' : 'EL GENERADOR ESTA EN EL MASTIL. BOMBAS EN CUANTO CAIGA.', '#ffd23a');
    },
    update(dt) {
      for (const c of this.caps) if (c.alive && c.launch && !c.dying) {
        c.launch.t -= dt;
        if (c.launch.t <= 0 && alive(1).length < 5 && (c.launch.n = (c.launch.n || 0) + 1) <= 6) { c.launch.t = c.launch.every / diff().n; const p = L2W(c, c.c.hangar[0], c.c.hangar[1]); enemyGroup(2, p.x, p.y, c.a + Math.PI / 2, FIGHTERS[EF()], { home: c }); radio('CONTROL', 'LA NAVE LANZA CAZAS.', '#ffd23a'); }
      }
      const live = this.caps.filter(c => c.alive);
      if (!live.length && !G.over) endGame(true, 'OBJETIVO DESTRUIDO');
      G.objs = live.map(c => c.name + ' ' + Math.ceil(c.hull / c.max * 100) + '%' + (genAlive(c) ? ' · ESCUDO ' + c.gens.filter(g => g.hp > 0).length + ' GEN.' : ' · SIN ESCUDO'));
      G.objs.push('ALIADOS ' + alive(0).length);
      G.waypts = live.map(c => ({ x: c.x, y: c.y, col: '#ff4a3a', label: 'OBJETIVO', ent: c }));
    },
  },
  defense: {
    setup() {
      G.rockMul = 0.6; G.clear = [{ x: 0, y: 0, r: 900 }];
      this.base = spawnCap('station', 0, G.fac, 0, 0, 0, { name: G.fac === 'reb' ? 'BASE REBELDE' : 'PUESTO IMPERIAL' });
      makePlayer(0, -320, 0); wingmen(3, 0, -320, 0);
      for (const w of alive(0)) if (w.ai) w.ai.guard = this.base;
      this.wT = 8; this.wave = 0; this.len = 180;
    },
    update(dt) {
      this.base.a += dt * 0.03;
      this.wT -= dt;
      const left = this.len - this.T;
      if (this.wT <= 0 && left > 15) {
        this.wave++; this.wT = 40 / diff().n;
        const a = rand(0, 6.283), x = Math.cos(a) * 2200, y = Math.sin(a) * 2200;
        enemyGroup(Math.round((1 + this.wave * 0.5) * diff().n), x, y, a + Math.PI, BOMBERS[EF()], { role: 'bomber', forced: this.base });
        enemyGroup(Math.round(diff().n) + (this.wave > 3 ? 1 : 0), x, y, a + Math.PI, FIGHTERS[EF()]);
        radio('CONTROL', 'OLEADA ' + this.wave + ' ENTRANDO POR EL ' + ['ESTE', 'SUR', 'OESTE', 'NORTE'][Math.round((a / 6.283) * 4) % 4] + '.', '#ffd23a');
      }
      if (!G.over && left <= 0) endGame(true, 'LA ESTACION HA RESISTIDO');
      G.objs = ['RESISTE ' + Math.max(0, Math.ceil(left / 60) - 1) + ':' + String(Math.max(0, Math.ceil(left) % 60)).padStart(2, '0'), this.base.name + ' ' + Math.ceil(this.base.hull / this.base.max * 100) + '%', 'ENEMIGOS ' + alive(1).length];
      G.waypts = [{ x: this.base.x, y: this.base.y, col: '#7dff3a', label: 'BASE', ent: this.base }];
    },
    onCapDown(c) { if (c === this.base) endGame(false, 'LA ESTACION HA CAIDO'); },
  },
  salvage: {
    setup() {
      const f = { x: 3200, y: rand(-800, 800), r: 1700 }; G.field = f; G.rockMul = 1; this.exit = { x: -400, y: 0, z: 0 }; G.clear = [{ x: 0, y: 0, r: 600 }];
      makePlayer(0, 0, 0); wingmen(2, 0, 0, 0);
      for (let i = 0; i < 5; i++) { const a = rand(0, 6.283), d = rand(300, f.r * 0.85); pickups.push({ x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d, z: rand(-150, 150), a: 0, got: false, kind: 'data' }); }
      // los contenedores no pueden quedar dentro de un asteroide: se despejan sus celdas
      for (const p of pickups) G.clear.push({ x: p.x, y: p.y, r: 10 });
      this.got = 0; this.wT = 25; this.hunters = 0;
      radio('CONTROL', 'SEÑALES DE LOS CONTENEDORES EN EL CAMPO DE ASTEROIDES. CUIDADO CON LAS ROCAS.');
    },
    update(dt) {
      this.wT -= dt;
      if (this.wT <= 0 && !G.over && alive(1).length < 5) { this.wT = 40 / diff().n; spawnRing(Math.round(3 * diff().n), EF() === 'imp' ? ['tiei', 'tie', 'tiei'] : ['awing', 'xwing'], 1400); }
      const left = pickups.filter(p => !p.got);
      if (!G.over && this.got >= 5 && Math.hypot(player.x - this.exit.x, player.y - this.exit.y) < 160) { SFX.hyper(); endGame(true, 'DATOS RECUPERADOS'); }
      G.objs = ['CONTENEDORES ' + this.got + '/5', this.got >= 5 ? 'VUELVE AL PUNTO DE SALTO' : 'PASA POR ENCIMA PARA RECOGERLOS'];
      G.waypts = this.got >= 5 ? [{ x: this.exit.x, y: this.exit.y, col: '#7fe6ff', label: 'SALTO' }] : left.map(p => ({ x: p.x, y: p.y, z: p.z, col: '#ffd23a', label: 'DATOS' }));
    },
    onPickup() { this.got++; toast('CONTENEDOR ' + this.got + '/5'); if (this.got === 5) radio('CONTROL', 'TODOS LOS DATOS A BORDO. VUELVE AL PUNTO DE SALTO.', '#7dff3a'); },
  },
};
