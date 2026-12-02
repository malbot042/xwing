'use strict';
// =====================================================================
//  Menús: título, hangar (bando, nave, rival/misión, dificultad),
//  pausa y resultado
// =====================================================================

const hit = (x, y, w, h) => { const mx = umx(), my = umy(); return mx >= x && my >= y && mx < x + w && my < y + h; };
const clickIn = (x, y, w, h) => pressed.lmb && hit(x, y, w, h);
const CONTROLS = [
  ['RATON', 'PILOTA Y APUNTA'], ['W / S', 'ACELERAR / FRENAR'], ['A / D', 'VOLTEAR LA NAVE'], ['FLECHA IZ/DE', 'TONEL (ESQUIVA)'],
  ['CLIC IZQ.', 'LASER'], ['CLIC DER./F', 'TORPEDO DE FOTONES'], ['MAYUS / ESP.', 'TURBO'], ['R · Q · E', 'BLANCO: MIRA · SIG. · ATACANTE'],
  ['1 · 2 · 3', 'ESCUADRA: ATACAR · CUBRIR · LIBRE'], ['Z N C M', 'VISION · MAPA · CRT · SONIDO'], ['P / ESC', 'PAUSA'],
];

// fondo animado del título: el espacio con cazas cruzando
const deco = [];
function drawTitleBG() {
  G.cam.x += 0.6; G.cam.y += 0.15;
  drawBG();
  if (deco.length < 5 && Math.random() < 0.02) {
    const side = Math.random() < 0.5, fac = side ? 'reb' : 'imp', y = rand(0, H), dir = Math.random() < 0.5 ? 1 : -1;
    deco.push({ id: pick(ROSTER[fac]), x: dir > 0 ? -30 : W + 30, y, a: dir > 0 ? rand(-0.2, 0.2) : Math.PI + rand(-0.2, 0.2), v: rand(60, 140), cd: rand(0.3, 1.5), fac });
  }
  for (let i = deco.length - 1; i >= 0; i--) {
    const d = deco[i]; d.x += Math.cos(d.a) * d.v / 60; d.y += Math.sin(d.a) * d.v / 60;
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); SHIP_DRAW[d.id](0.8); ctx.restore();
    if (d.x < -60 || d.x > W + 60) deco.splice(i, 1);
  }
}
function drawShipBig(id, x, y, sc, a) { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(a); SHIP_DRAW[id](0.7 + Math.sin(G.t * 3) * 0.3); ctx.restore(); }

// ---------- menú principal ----------
function updateMenu() {
  if (pressed.arrowup || pressed.w) { G.menuSel = (G.menuSel + 3) % 4; SFX.sw(); }
  if (pressed.arrowdown || pressed.s) { G.menuSel = (G.menuSel + 1) % 4; SFX.sw(); }
  for (let i = 0; i < 4; i++) if (pressed[String(i + 1)]) { G.menuSel = i; G.modeI = i; G.state = 'hangar'; G.hgRow = 0; SFX.ok(); }
  if (pressed.enter) { G.modeI = G.menuSel; G.state = 'hangar'; G.hgRow = 0; SFX.ok(); }
}
function drawMenu() {
  const t = 'XWING';
  text(t, W / 2, 26, '#000', 7, 'center', null);
  text(t, W / 2 - 1, 24, '#ffd23a', 7, 'center', '#a05a10');
  text('COMBATE ESPACIAL EN 3D · ALIANZA CONTRA IMPERIO', W / 2, 68, '#9fb0d0', 1, 'center');
  for (let i = 0; i < 4; i++) {
    const y = 90 + i * 22, sel = i === G.menuSel, m = MODES[i];
    if (hit(W / 2 - 110, y - 3, 220, 18)) { if (mouse.moved && G.menuSel !== i) { G.menuSel = i; } if (pressed.lmb) { G.modeI = i; G.state = 'hangar'; G.hgRow = 0; SFX.ok(); } }
    box(W / 2 - 110, y - 3, 220, 18, sel ? 'rgba(60,40,10,0.85)' : 'rgba(2,6,18,0.7)', sel ? '#ffd23a' : '#1d2c48');
    text('[' + (i + 1) + '] ' + m.name, W / 2 - 102, y + 2, sel ? '#ffd23a' : '#c8d0e0', 1);
    if (sel) text(m.desc, W / 2, 182, '#e8ecff', 1, 'center');
  }
  // controles
  box(40, 195, W - 80, 70);
  CONTROLS.forEach(([k, d], i) => { const x = 46 + (i % 2) * 198, y = 200 + (i >> 1) * 11; text(k, x, y, '#ffd23a'); text(d, x + 54, y, '#a8b4c8'); });
}

// ---------- hangar ----------
function hgRows() {
  const r = ['fac', 'ship'];
  if (G.modeI === 1) r.push('rival');
  if (G.modeI === 3) r.push('mission');
  r.push('scene', 'diff', 'go'); return r;
}
function hgChange(row, d) {
  if (row === 'fac') { G.fac = G.fac === 'reb' ? 'imp' : 'reb'; }
  else if (row === 'ship') G.shipI = (G.shipI + d + 4) % 4;
  else if (row === 'rival') G.rivalI = (G.rivalI + d + 4) % 4;
  else if (row === 'mission') G.missionI = (G.missionI + d + MISSIONS.length) % MISSIONS.length;
  else if (row === 'diff') G.diffI = clamp(G.diffI + d, 0, 2);
  else if (row === 'scene') G.sceneI = (G.sceneI + d + SCENES.length) % SCENES.length;
  else return;
  SFX.sw(); savePrefs();
}
function updateHangar() {
  const rows = hgRows(); G.hgRow = clamp(G.hgRow, 0, rows.length - 1);
  if (pressed.escape) { G.state = 'menu'; SFX.sw(); return; }
  if (pressed.arrowup || pressed.w) { G.hgRow = (G.hgRow + rows.length - 1) % rows.length; SFX.sw(); }
  if (pressed.arrowdown || pressed.s) { G.hgRow = (G.hgRow + 1) % rows.length; SFX.sw(); }
  if (pressed.arrowleft || pressed.a) hgChange(rows[G.hgRow], -1);
  if (pressed.arrowright || pressed.d) hgChange(rows[G.hgRow], 1);
  if (pressed.enter) { SFX.ok(); startGame(); }
}
function statBars(x, y, t) {
  const rows = [['VELOCIDAD', t.spd / 320], ['MANIOBRA', t.turn / 5], ['CASCO', t.hull / 180], ['ESCUDO', t.shield / 140], ['FUEGO', t.gun.dmg * t.link / t.gun.cd / 26]];
  rows.forEach(([n, f], i) => { text(n, x, y + i * 9, '#8a9ab0'); bar(x + 46, y + i * 9, 76, 4, f, f > 0 ? '#ffd23a' : '#3a3a3a'); });
}
function drawHangar() {
  const rows = hgRows(), F = FAC[G.fac], ship = SHIPS[myShipId()];
  text('HANGAR · ' + MODES[G.modeI].name, W / 2, 8, '#ffd23a', 2, 'center');
  const names = {
    fac: ['BANDO', F.long],
    ship: ['NAVE', ship.name + ' · ' + ship.role],
    rival: ['RIVAL', SHIPS[rivalShipId()].name],
    mission: ['MISION', (G.missionI + 1) + '. ' + MISSIONS[G.missionI].name + (DONE[G.fac + ':' + MISSIONS[G.missionI].id] ? ' *' : '')],
    scene: ['ESCENARIO', scene().name],
    diff: ['DIFICULTAD', DIFFS[G.diffI].name],
    go: ['', '» DESPEGAR «'],
  };
  rows.forEach((r, i) => {
    const y = 32 + i * 20, sel = i === G.hgRow, [lab, val] = names[r];
    if (hit(8, y - 4, 224, 17)) { if (mouse.moved) G.hgRow = i; if (pressed.lmb) { G.hgRow = i; if (r === 'go') { SFX.ok(); startGame(); return; } hgChange(r, umx() < 120 ? -1 : 1); } }
    box(8, y - 4, 224, 17, sel ? 'rgba(60,40,10,0.85)' : 'rgba(2,6,18,0.75)', sel ? '#ffd23a' : '#1d2c48');
    if (r === 'go') { text(val, 120, y + 2, sel ? '#7dff3a' : '#c8d0e0', 1, 'center'); return; }
    text(lab, 14, y + 2, '#8a9ab0'); text('<', 76, y + 2, sel ? '#ffd23a' : '#4a5a70'); text(val, 154, y + 2, sel ? '#ffffff' : '#c8d0e0', 1, 'center'); text('>', 222, y + 2, sel ? '#ffd23a' : '#4a5a70');
  });
  // ficha de la nave
  box(242, 24, 230, 150);
  drawShipBig(ship.id, 300, 80, 3.2, -Math.PI / 2 + Math.sin(G.t * 0.8) * 0.5);
  text(ship.name, 345, 32, F.ui, 2);
  text(ship.role, 345, 46, '#8a9ab0');
  statBars(345, 58, ship);
  const td = TORP[ship.torp];
  text('SECUNDARIA: ' + ship.nt + ' ' + td.short + ' (SE RECARGAN)', 250, 112, td.col);
  text(ship.desc, 250, 122, '#c8d0e0');
  if (ship.turret) text('ARTILLERO DE COLA AUTOMATICO', 250, 132, '#7fd0ff');
  text(ship.link + ' DE ' + ship.guns.length + ' CAÑONES POR DISPARO · ' + (ship.shield ? 'CON ESCUDOS' : 'SIN ESCUDOS'), 250, 142, '#8a9ab0');
  // información del modo
  box(8, 180, W - 16, 82);
  let y = 186;
  if (G.modeI === 3) {
    const m = MISSIONS[G.missionI]; text('MISION ' + (G.missionI + 1) + ': ' + m.name, 16, y, '#ffd23a'); y += 11;
    m.brief(G.fac).forEach(l => { text(l, 16, y, '#e8ecff'); y += 9; });
    const best = DONE[G.fac + ':' + m.id]; if (best) { text('COMPLETADA EN ' + Math.floor(best / 60) + ':' + String(best % 60).padStart(2, '0'), 16, y + 2, '#7dff3a'); }
  } else if (G.modeI === 1) {
    const r = SHIPS[rivalShipId()]; text('RIVAL: ' + r.name + ' · ' + r.role, 16, y, FAC[otherFac(G.fac)].ui); y += 11; text(r.desc, 16, y, '#c8d0e0'); y += 9; text('EL AS ENEMIGO TIENE UN 15% MAS DE CASCO. EN DIFICIL APUNTA COMO UN AS.', 16, y, '#8a9ab0');
    drawShipBig(r.id, W - 50, 222, 2.2, Math.PI / 2 + Math.sin(G.t) * 0.4);
  } else {
    text(MODES[G.modeI].desc, 16, y, '#e8ecff'); y += 11;
    if (G.modeI === 0) text('DIANAS FIJAS Y MOVILES, CIRCUITO DE 10 ANILLOS CON RECORD Y TORPEDOS INFINITOS.', 16, y, '#8a9ab0');
    else text('TU ESCUADRA LLEVA LAS OTRAS NAVES DE TU BANDO; EL ENEMIGO, LAS CUATRO DEL SUYO.', 16, y, '#8a9ab0');
  }
  text('ESCENARIO: ' + scene().name, 16, 236, '#7fd0ff'); text(trunc(scene().desc, Math.floor((W - 32) / 4)), 16, 245, '#8a9ab0');
  text('FLECHAS O WASD: ELEGIR Y CAMBIAR · ENTER DESPEGAR · ESC MENU', W / 2, 256, '#5a6a80', 1, 'center');
}

// ---------- pausa ----------
const PAUSE = ['CONTINUAR', 'REINICIAR', 'HANGAR', 'MENU'];
function updatePause() {
  if (pressed.escape || pressed.p) { G.state = 'play'; return; }
  if (pressed.arrowup || pressed.w) { G.pauseSel = (G.pauseSel + 3) % 4; SFX.sw(); }
  if (pressed.arrowdown || pressed.s) { G.pauseSel = (G.pauseSel + 1) % 4; SFX.sw(); }
  if (pressed.enter) pauseAct(G.pauseSel);
}
function pauseAct(i) { SFX.ok(); if (i === 0) G.state = 'play'; else if (i === 1) startGame(); else { engineOff(); G.state = i === 2 ? 'hangar' : 'menu'; } }
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; fullRect();
  text('PAUSA', W / 2, 20, '#ffd23a', 3, 'center');
  PAUSE.forEach((n, i) => {
    const y = 56 + i * 20, sel = i === G.pauseSel;
    if (hit(W / 2 - 70, y - 4, 140, 16)) { if (mouse.moved) G.pauseSel = i; if (pressed.lmb) pauseAct(i); }
    box(W / 2 - 70, y - 4, 140, 16, sel ? 'rgba(60,40,10,0.9)' : 'rgba(2,6,18,0.85)', sel ? '#ffd23a' : '#1d2c48');
    text(n, W / 2, y + 2, sel ? '#ffd23a' : '#c8d0e0', 1, 'center');
  });
  box(40, 141, W - 80, 70);
  CONTROLS.forEach(([k, d], i) => { const x = 46 + (i % 2) * 198, y = 146 + (i >> 1) * 11; text(k, x, y, '#ffd23a'); text(d, x + 54, y, '#a8b4c8'); });
  text('VISION: ' + Math.round(CK.fovs[OPTS.fovI | 0] * 57.3) + ' GRADOS · CRT: ' + (OPTS.crt ? 'SI' : 'NO') + ' · SONIDO: ' + (AU.on ? 'SI' : 'NO'), W / 2, 216, '#8a9ab0', 1, 'center');
}

// ---------- resultado ----------
function updateResult() {
  if (pressed.enter) { G.state = 'hangar'; SFX.ok(); }
  else if (pressed.r) startGame();
  else if (pressed.escape) G.state = 'menu';
}
function drawResult() {
  const r = G.result;
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; fullRect();
  text(r.win ? 'VICTORIA' : 'DERROTA', W / 2, 50, r.win ? '#7dff3a' : '#ff4a3a', 5, 'center');
  text(r.why, W / 2, 86, '#e8ecff', 1, 'center');
  const t = Math.round(r.time);
  text('TIEMPO ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + ' · DERRIBOS ' + r.kills + (G.capKills ? ' · NAVES CAPITALES ' + G.capKills : ''), W / 2, 104, '#ffd23a', 1, 'center');
  const opts = [['ENTER', 'HANGAR'], ['R', 'REPETIR'], ['ESC', 'MENU']];
  opts.forEach(([k, n], i) => {
    const x = W / 2 - 150 + i * 105, y = 140;
    if (hit(x, y, 90, 18) && pressed.lmb) { if (i === 0) G.state = 'hangar'; else if (i === 1) startGame(); else G.state = 'menu'; SFX.ok(); }
    box(x, y, 90, 18, 'rgba(2,6,18,0.85)', hit(x, y, 90, 18) ? '#ffd23a' : '#1d2c48'); text(k + ' ' + n, x + 45, y + 6, '#c8d0e0', 1, 'center');
  });
}
