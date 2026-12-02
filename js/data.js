'use strict';
// =====================================================================
//  Datos: cazas, armas, naves capitales, modos, misiones y dificultad
// =====================================================================

const FAC = {
  reb: { name: 'ALIANZA', long: 'ALIANZA REBELDE', col: '#ff6a3a', ui: '#ffb070', laser: '#ff3a2a', core: '#ffd6c8', gl: 'r', wing: 'AZUL' },
  imp: { name: 'IMPERIO', long: 'IMPERIO GALACTICO', col: '#8ab4ff', ui: '#9fd0ff', laser: '#3aff4a', core: '#d6ffd8', gl: 'g', wing: 'SOMBRA' },
};
const otherFac = f => f === 'reb' ? 'imp' : 'reb';

// armas secundarias (botón derecho)
const TORP = {
  proton: { name: 'TORPEDO DE FOTONES', short: 'TORPEDOS', rech: 4, dmg: 140, vs: 38, spd: 430, acc: 900, turn: 2.4, life: 4.5, blast: 34, cd: 0.9, col: '#7fd0ff', gl: 'b' },
  conc: { name: 'MISIL DE CONMOCION', short: 'MISILES', rech: 2.5, dmg: 65, vs: 42, spd: 600, acc: 1400, turn: 3.6, life: 3.2, blast: 20, cd: 0.55, col: '#ffd27a', gl: 'o' },
  bomb: { name: 'BOMBA DE FOTONES', short: 'BOMBAS', rech: 5, dmg: 200, vs: 32, spd: 300, acc: 500, turn: 1.2, life: 5, blast: 60, cd: 1.2, col: '#ff8ae0', gl: 'p' },
};

// cazas: el morro apunta a +x; guns = cañones en coordenadas locales; link = cañones por disparo
const SHIPS = {
  xwing: {
    id: 'xwing', name: 'X-WING', fac: 'reb', role: 'CAZA POLIVALENTE', hull: 100, shield: 50, spd: 235, acc: 360, turn: 3.7, r: 10,
    guns: [[7, -10], [7, 10], [7, -7], [7, 7]], link: 2, gun: { dmg: 9, cd: 0.13, cost: 3.2, spd: 780, life: 0.85 }, torp: 'proton', nt: 6,
    desc: 'EQUILIBRADO: 4 CAÑONES LASER, ESCUDOS Y TORPEDOS',
  },
  awing: {
    id: 'awing', name: 'A-WING', fac: 'reb', role: 'INTERCEPTOR', hull: 75, shield: 35, spd: 305, acc: 480, turn: 4.6, r: 8,
    guns: [[3, -7], [3, 7]], link: 2, gun: { dmg: 7, cd: 0.1, cost: 2.4, spd: 820, life: 0.8 }, torp: 'conc', nt: 12,
    desc: 'EL MAS RAPIDO DE LA ALIANZA: FRAGIL PERO LETAL',
  },
  ywing: {
    id: 'ywing', name: 'Y-WING', fac: 'reb', role: 'CAZABOMBARDERO', hull: 150, shield: 55, spd: 180, acc: 250, turn: 2.9, r: 11,
    guns: [[12, -2], [12, 2]], link: 2, gun: { dmg: 9, cd: 0.19, cost: 3, spd: 740, life: 0.85 }, torp: 'proton', nt: 10, turret: true,
    desc: 'LENTO Y DURO. SU ARTILLERO DISPARA SOLO A LOS CAZAS CERCANOS',
  },
  bwing: {
    id: 'bwing', name: 'B-WING', fac: 'reb', role: 'CAZA DE ASALTO', hull: 170, shield: 80, spd: 190, acc: 260, turn: 2.6, r: 13,
    guns: [[8, -13], [8, 13], [6, 0]], link: 3, gun: { dmg: 11, cd: 0.2, cost: 4.4, spd: 760, life: 0.9 }, torp: 'proton', nt: 12,
    desc: 'BLINDADO Y CON MUCHA POTENCIA DE FUEGO CONTRA NAVES CAPITALES',
  },
  tie: {
    id: 'tie', name: 'TIE/LN', fac: 'imp', role: 'CAZA DE LINEA', hull: 110, shield: 0, spd: 270, acc: 440, turn: 4.3, r: 9,
    guns: [[6, -2], [6, 2]], link: 2, gun: { dmg: 8, cd: 0.11, cost: 2.4, spd: 800, life: 0.82 }, torp: 'conc', nt: 4,
    desc: 'AGIL Y BARATO. SIN ESCUDOS: MEJOR NO DEJARSE ALCANZAR',
  },
  tiei: {
    id: 'tiei', name: 'TIE INTERCEPTOR', fac: 'imp', role: 'INTERCEPTOR', hull: 115, shield: 0, spd: 315, acc: 520, turn: 4.8, r: 9,
    guns: [[5, -8], [5, 8], [5, -6], [5, 6]], link: 2, gun: { dmg: 8, cd: 0.1, cost: 2.6, spd: 820, life: 0.8 }, torp: 'conc', nt: 6,
    desc: 'CUATRO CAÑONES Y LA MAYOR VELOCIDAD DEL IMPERIO',
  },
  tieb: {
    id: 'tieb', name: 'TIE BOMBER', fac: 'imp', role: 'BOMBARDERO', hull: 210, shield: 0, spd: 185, acc: 260, turn: 2.7, r: 12,
    guns: [[8, -3], [8, 3]], link: 2, gun: { dmg: 9, cd: 0.2, cost: 3, spd: 740, life: 0.85 }, torp: 'bomb', nt: 8,
    desc: 'BOMBAS DE FOTONES DEVASTADORAS CONTRA NAVES GRANDES',
  },
  tiea: {
    id: 'tiea', name: 'TIE ADVANCED', fac: 'imp', role: 'CAZA DE ELITE', hull: 130, shield: 50, spd: 280, acc: 450, turn: 4.4, r: 10,
    guns: [[7, -3], [7, 3]], link: 2, gun: { dmg: 11, cd: 0.11, cost: 3, spd: 820, life: 0.85 }, torp: 'conc', nt: 8,
    desc: 'PROTOTIPO CON ESCUDOS: EL CAZA DE LOS ASES',
  },
  // dianas de entrenamiento
  drone: { id: 'drone', name: 'DIANA', fac: 'none', role: 'DRON', hull: 30, shield: 0, spd: 120, acc: 200, turn: 2.5, r: 9, guns: [[6, 0]], link: 1, gun: { dmg: 3, cd: 0.6, cost: 0, spd: 600, life: 0.9 }, torp: null, nt: 0 },
};
// equilibrio: daño de láser y cadencia globales (un caza aguanta unos segundos de fuego continuo)
// los TIE: sin escudos pero más maniobrables
for (const k in SHIPS) if (SHIPS[k].fac === 'imp') { SHIPS[k].turn = +(SHIPS[k].turn * 1.2).toFixed(2); SHIPS[k].hull = Math.round(SHIPS[k].hull * 1.32); }
for (const k in SHIPS) { const g = SHIPS[k].gun; g.dmg = +(g.dmg * 0.19 * (SHIPS[k].fac === 'imp' ? 1.4 : 1)).toFixed(2); g.cd = +(g.cd * 1.25).toFixed(3); }
const ROSTER = { reb: ['xwing', 'awing', 'ywing', 'bwing'], imp: ['tie', 'tiei', 'tieb', 'tiea'] };
// mezcla de cazas enemigos por rol: cazas (interceptan) y bombarderos (atacan naves grandes)
const FIGHTERS = { reb: ['xwing', 'xwing', 'awing', 'xwing', 'awing'], imp: ['tie', 'tie', 'tiei', 'tie', 'tiei', 'tiea'] };
const BOMBERS = { reb: ['ywing', 'bwing', 'ywing'], imp: ['tieb'] };

// naves grandes: poly = casco en coordenadas locales; turrets y gens = puntos sobre el casco
const CAPS = {
  sd: {
    id: 'sd', name: 'DESTRUCTOR ESTELAR', fac: 'imp', hull: 5200, spd: 14,
    poly: [[380, 0], [-330, -235], [-380, -215], [-400, -120], [-400, 120], [-380, 215], [-330, 235]],
    turrets: [[220, -50], [220, 50], [80, -100], [80, 100], [-70, -150], [-70, 150], [-200, -180], [-200, 180], [-330, -60], [-330, 60], [40, 0], [-150, 0]],
    gens: [[-300, -38], [-300, 38]], hangar: [-60, 0], tw: 3,
  },
  frig: {
    id: 'frig', name: 'FRAGATA DE ESCOLTA', fac: 'reb', hull: 3400, spd: 16,
    poly: [[250, -36], [250, 36], [215, 52], [110, 52], [110, 11], [-110, 11], [-110, 42], [-250, 42], [-262, 0], [-250, -42], [-110, -42], [-110, -11], [110, -11], [110, -52], [215, -52]],
    turrets: [[225, -38], [225, 38], [140, -40], [140, 40], [-140, -30], [-140, 30], [-230, -28], [-230, 28]],
    gens: [[0, 0]], hangar: [-180, 0], tw: 2,
  },
  corv: {
    id: 'corv', name: 'CORBETA', fac: 'reb', hull: 1500, spd: 26,
    poly: [[165, 0], [140, -22], [40, -28], [-120, -28], [-160, -36], [-178, 0], [-160, 36], [-120, 28], [40, 28], [140, 22]],
    turrets: [[110, -16], [110, 16], [-40, -20], [-40, 20], [-130, 0]], gens: [], tw: 1,
  },
  trans: {
    id: 'trans', name: 'TRANSPORTE', fac: 'any', hull: 2000, spd: 55,
    poly: [[62, 0], [46, -22], [-54, -22], [-66, 0], [-54, 22], [46, 22]], turrets: [[-30, 0]], gens: [], tw: 1,
  },
  station: {
    id: 'station', name: 'ESTACION', fac: 'any', hull: 14000, spd: 0,
    poly: Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * 6.283) * 210, Math.sin(i / 12 * 6.283) * 210]),
    turrets: Array.from({ length: 8 }, (_, i) => [Math.cos(i / 8 * 6.283 + 0.4) * 175, Math.sin(i / 8 * 6.283 + 0.4) * 175]),
    gens: [], hangar: [0, 0], tw: 2,
  },
};

const MODES = [
  { id: 'train', name: 'ENTRENAMIENTO', desc: 'DIANAS, CIRCUITO DE ANILLOS Y VUELO LIBRE. SIN MUERTE' },
  { id: 'duel', name: 'DUELO 1 VS 1', desc: 'TU CAZA CONTRA UN AS ENEMIGO. GANA QUIEN SE LLEVE DOS RONDAS' },
  { id: 'squad', name: 'BATALLA 5 VS 5', desc: 'TU ESCUADRON CONTRA OTRO. SI CAES, PILOTAS A UN COMPAÑERO' },
  { id: 'mission', name: 'MISIONES', desc: 'PATRULLA, ESCOLTA, ASALTO, DEFENSA Y RECUPERACION' },
];

// textos de cada misión según el bando del jugador (la lógica está en modes.js)
const MISSIONS = [
  { id: 'patrol', name: 'PATRULLA', brief: f => f === 'reb' ? ['CAZAS IMPERIALES RONDAN EL SECTOR.', 'ELIMINA TRES OLEADAS CON TU ESCUADRON.'] : ['UNA PATRULLA REBELDE HA SIDO DETECTADA.', 'ELIMINA TRES OLEADAS CON TU ESCUADRON.'] },
  { id: 'escort', name: 'ESCOLTA', brief: f => ['TRES TRANSPORTES VIAJAN AL PUNTO DE SALTO.', 'PROTEGELOS: AL MENOS DOS DEBEN LLEGAR.'] },
  { id: 'assault', name: 'ASALTO', brief: f => f === 'reb' ? ['UN DESTRUCTOR ESTELAR BLOQUEA EL SISTEMA.', 'DESTRUYE SUS GENERADORES DE ESCUDO Y DESPUES EL CASCO.'] : ['UNA FRAGATA REBELDE Y SU CORBETA HUYEN.', 'DESTRUYE EL GENERADOR DE LA FRAGATA Y AMBAS NAVES.'] },
  { id: 'defense', name: 'DEFENSA', brief: f => f === 'reb' ? ['BOMBARDEROS TIE ATACAN NUESTRA ESTACION.', 'RESISTE 3 MINUTOS SIN QUE CAIGA.'] : ['BOMBARDEROS REBELDES ATACAN EL PUESTO IMPERIAL.', 'RESISTE 3 MINUTOS SIN QUE CAIGA.'] },
  { id: 'salvage', name: 'RECUPERACION', brief: f => ['CINCO CONTENEDORES DE DATOS FLOTAN EN UN CAMPO', 'DE ASTEROIDES. RECOGELOS Y VUELVE AL PUNTO DE SALTO.'] },
];

const DIFFS = [
  { name: 'FACIL', aim: 0.16, react: 0.55, dmgIn: 0.55, dmgOut: 0.85, fire: 0.6, n: 0.75 },
  { name: 'NORMAL', aim: 0.08, react: 0.8, dmgIn: 1, dmgOut: 1, fire: 0.85, n: 1 },
  { name: 'DIFICIL', aim: 0.035, react: 1, dmgIn: 1.35, dmgOut: 1.15, fire: 1, n: 1.3 },
];

// ---------- escenarios ----------
// sky: 'space' (negro con estrellas) o colores de cielo; ground: suelo visible bajo la capa de combate
// (solid: se puede chocar con él); bodies: astros a distancia infinita (rumbo, elevación y radio en radianes)
const SCENES = [
  { id: 'deep', name: 'ESPACIO PROFUNDO', desc: 'NEBULOSAS, ESTRELLAS LEJANAS Y ASTEROIDES DISPERSOS.', sky: 'space', neb: 1, rocks: 1, bodies: 'default' },
  { id: 'yavin', name: 'YAVIN', desc: 'EN ORBITA DEL GIGANTE GASEOSO NARANJA, JUNTO A SU CUARTA LUNA, SELVATICA.', sky: 'space', neb: 0.4, rocks: 0.5,
    sun: { a: 2.4, e: 0.35, col: '255,236,200' },
    bodies: [{ type: 'gas', a: 0.5, e: -0.12, r: 0.62, pal: ['#c86a2a', '#e0a050', '#a0481e', '#f0c080', '#b85a24'], seed: 4 }, { type: 'forest', a: 1.35, e: 0.22, r: 0.07, seed: 9 }] },
  { id: 'tatooine', name: 'TATOOINE', desc: 'SOBRE EL PLANETA DESERTICO, CON SUS DOS SOLES EN EL HORIZONTE.', sky: 'space', neb: 0.3, rocks: 0.6,
    sun: { a: -0.42, e: 0.14, col: '255,240,190' }, sun2: { a: -0.3, e: 0.22, col: '255,200,140' },
    bodies: [{ type: 'desert', a: 0.2, e: -0.75, r: 0.72, seed: 3 }, { type: 'moon', a: 1.9, e: 0.3, r: 0.035, seed: 5 }] },
  { id: 'hoth', name: 'SISTEMA HOTH', desc: 'JUNTO AL PLANETA HELADO, EN UN CAMPO DE ASTEROIDES MUY DENSO.', sky: 'space', neb: 0.5, rocks: 2.4,
    sun: { a: 5.2, e: 0.25, col: '220,235,255' },
    bodies: [{ type: 'ice', a: -0.55, e: -0.22, r: 0.42, seed: 7 }, { type: 'moon', a: 2.2, e: 0.12, r: 0.05, seed: 2 }] },
  { id: 'endor', name: 'ENDOR', desc: 'ANTE LA LUNA FORESTAL Y LA SEGUNDA ESTRELLA DE LA MUERTE, A MEDIO CONSTRUIR.', sky: 'space', neb: 0.4, rocks: 0.4,
    sun: { a: 4.4, e: 0.3, col: '255,245,225' },
    bodies: [{ type: 'gas', a: 2.7, e: 0.25, r: 0.3, pal: ['#6a88b0', '#90a8c8', '#5a7090', '#b0c4dc', '#7890b0'], seed: 11 }, { type: 'forest', a: -0.45, e: -0.38, r: 0.48, seed: 6 }, { type: 'ds2', a: 0.38, e: 0.2, r: 0.11, seed: 1 }] },
  { id: 'deathstar', name: 'ESTRELLA DE LA MUERTE', desc: 'A RAS DE LA SUPERFICIE DE LA ESTACION: PANELES, TORRES Y LA ZANJA (VUELA DENTRO).', sky: 'space', neb: 0.3, rocks: 0,
    ground: 'ds', solid: true, trench: true, floor: -220, sun: { a: 1.2, e: 0.4, col: '255,250,235' }, bodies: [{ type: 'gas', a: 3.4, e: 0.3, r: 0.16, pal: ['#c86a2a', '#e0a050', '#a0481e', '#f0c080', '#b85a24'], seed: 4 }] },
  { id: 'bespin', name: 'BESPIN (ATMOSFERA)', desc: 'ENTRE LAS NUBES DEL GIGANTE GASEOSO, SOBRE UN MAR DE NUBES SIN FONDO.', sky: ['#7a3428', '#b85c40', '#d88a5c'], rocks: 0,
    ground: 'clouds', floor: -260, sun: { a: 0.8, e: 0.25, col: '255,240,210' }, bodies: [{ type: 'moon', a: 2.5, e: 0.45, r: 0.05, seed: 8 }] },
  { id: 'hothsur', name: 'HOTH (SUPERFICIE)', desc: 'A RAS DE LAS LLANURAS HELADAS, BAJO UN CIELO BLANCO Y CON NIEVE.', sky: ['#3a5a84', '#6a8cb0', '#9ab2cc'], rocks: 0,
    ground: 'snow', solid: true, floor: -200, sun: { a: 5.0, e: 0.18, col: '255,255,240' }, bodies: [] },
];
