'use strict';
// =====================================================================
//  Bucle principal y máquina de estados
// =====================================================================
function update(dt) {
  pollPad();
  G.t += dt; G.frame++; crtT += dt;
  G.shake = Math.max(0, G.shake - dt * 20); G.hitMark = Math.max(0, (G.hitMark || 0) - dt); G.hurt = Math.max(0, G.hurt - dt * 0.8);
  if (pressed.m) toggleMute();
  if (pressed.c) { OPTS.crt = OPTS.crt ? 0 : 8; saveOpts(); }
  if (AU.mus) AU.mus.gain.value = (G.state === 'play' ? 0.14 : 0.1) * OPTS.mus / 6;
  switch (G.state) {
    case 'menu': updateMenu(); break;
    case 'hangar': updateHangar(); break;
    case 'play':
      if (pressed.escape || pressed.p) { G.state = 'pause'; G.pauseSel = 0; engineOff(); break; }
      // en vista trasera, Z y la rueda cambian el campo de visión; en cenital, el zoom
      if (cockpitOn()) { if (pressed.z || mouse.wheel) { OPTS.fovI = clamp(pressed.z ? (OPTS.fovI + 1) % CK.fovs.length : OPTS.fovI + mouse.wheel, 0, CK.fovs.length - 1); saveOpts(); toast('CAMPO DE VISION ' + Math.round(CK.fovs[OPTS.fovI] * 57.3) + ' GRADOS'); } }
      else { if (pressed.z) setZoom((ZI + 1) % ZOOMS.length); if (mouse.wheel) setZoom(ZI + mouse.wheel); }
      if (pressed.n) { OPTS.mini = !OPTS.mini; saveOpts(); }
      if (pressed.v) { OPTS.cockpit = !OPTS.cockpit; saveOpts(); toast(OPTS.cockpit ? 'VISTA TRASERA: WASD VUELA · RATON APUNTA · FLECHAS GAS' : 'VISTA CENITAL'); }
      updateGame(dt); break;
    case 'pause': updatePause(); break;
    case 'result': updateResult(); break;
  }
}
const cockpitOn = () => OPTS.cockpit && player && player.alive;
function drawCursor() {
  const x = Math.round(mouse.x), y = Math.round(mouse.y);
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, 3, 9); ctx.fillRect(x - 1, y - 1, 7, 3);
  ctx.fillStyle = '#ffd23a'; ctx.fillRect(x, y, 1, 7); ctx.fillRect(x, y, 5, 1); ctx.fillRect(x + 1, y + 1, 2, 2);
}
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  if (G.state === 'menu') { drawTitleBG(); ui(drawMenu); drawCursor(); }
  else if (G.state === 'hangar') { drawTitleBG(); ui(drawHangar); drawCursor(); }
  else {
    const cx = G.cam.x, cy = G.cam.y;
    if (cockpitOn()) { const sh = G.shake; ctx.save(); ctx.translate(rand(-sh, sh) * 0.4, rand(-sh, sh) * 0.4); drawCockpit(); ctx.restore(); drawHUD(true); }
    else { drawWorld(); drawHUD(); }
    G.cam.x = cx; G.cam.y = cy;
    if (G.state === 'pause') { ui(drawPause); drawCursor(); }
    if (G.state === 'result') { ui(drawResult); drawCursor(); }
  }
}
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  try { update(dt); render(); post(); }
  catch (err) { console.error(err); }
  pressed = {}; mouse.wheel = 0; mouse.moved = 0;
  requestAnimationFrame(frame);
}
// arranque directo para pruebas: index.html?demo=squad&fac=imp&ship=1&mission=2&warp=600
(function demo() {
  const q = new URLSearchParams(location.search);
  if (q.has('fac')) G.fac = q.get('fac') === 'imp' ? 'imp' : 'reb';
  if (q.has('ship')) G.shipI = +q.get('ship') % 4;
  if (q.has('rival')) G.rivalI = +q.get('rival') % 4;
  if (q.has('mission')) G.missionI = clamp(+q.get('mission'), 0, MISSIONS.length - 1);
  if (q.has('diff')) G.diffI = clamp(+q.get('diff'), 0, 2);
  const scr = q.get('screen'); if (scr === 'hangar') { const i = MODES.findIndex(m => m.id === q.get('mode')); if (i >= 0) G.modeI = i; G.state = 'hangar'; return; }
  const i = MODES.findIndex(m => m.id === q.get('demo')); if (i < 0) return;
  G.modeI = i; startGame();
  // piloto automático para capturas: el jugador vuela con la IA
  if (q.get('auto')) controlPlayer = function (dt) { if (!player.ai) player.ai = { st: 'pursue', t: 0, rt: 0, jink: 0, off: 0, order: 'free', role: 'fighter' }; aiShip(player, dt); };
  const dump = () => { const d = document.getElementById('dbg') || document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'dbg' })); d.textContent += JSON.stringify({ t: +G.time.toFixed(1), st: G.state, over: G.over, p: player && { alive: player.alive, hull: player.hull | 0, sh: player.shield | 0, x: player.x | 0, y: player.y | 0, k: player.kills }, cam: [G.cam.x | 0, G.cam.y | 0], spec: G.spectate && [G.spectate.x | 0, G.spectate.y | 0], a0: alive(0).length, a1: alive(1).length, caps: ents.filter(e => e.kind === 'cap').map(c => [c.name, c.hull | 0, c.gens.map(g => g.hp | 0)]), objs: G.objs, rocks: rocks.length,  shots: shots.length }) + '\n'; };
  if (q.get('god')) player.god = true;
  if (q.has('cockpit')) { OPTS.cockpit = q.get('cockpit') === '1'; }
  for (let k = 0, n = +(q.get('warp') || 0); k < n && G.state === 'play'; k++) { update(1 / 60); pressed = {}; if (q.get('dump') && k % (+q.get('dump')) === 0) dump(); }
  if (q.get('dump')) dump();
})();
requestAnimationFrame(frame);
window.__XW = { G, get ents() { return ents; }, get player() { return player; }, get rocks() { return rocks; }, startGame, update, render };
