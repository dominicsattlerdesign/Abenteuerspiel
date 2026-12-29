/**
 * Gebiet 3 „Frostzinnen“: verschneite Berge nördlich von Sonnental.
 * Vom Fuß der Berge (Süden, Ankunft) bis zum Gletschertempel auf dem Gipfel (Norden).
 * Szene: src/areas/frostzinnen/index.js · Kälte: src/data/cold.js · Boss: src/data/iceboss.js (Schritt 6).
 *
 * Zonen (z wird nach Norden kleiner):
 *   level   Gegnerlevel [von, bis] (Gebietsstufe 16–22, Boss 24: areas.js)
 *   mix     Gegnerarten der Lager mit Gewicht (Frostgegner aus src/data/enemies.js, Schritt 5)
 *   storm   true = Schneesturm-Abschnitte liegen in der Zone (STORMS unten)
 *   bar     Farbe der Zone in der Fortschrittsleiste oben
 *   eliteType  Art des Elite-Gegners im Wächterlager am Zonenende
 */
export const FROST = {
  width: 110,
  zMax: 12, zMin: -425,
  zones: [
    { id: 'alm', mood: 'bergwiese', bar: '#a8b88099', name: 'Bergwiesen', icon: ':flower:', from: 12, to: -62, level: [16, 17], cap: 22,
      mix: { schneebestie: 2, splitterling: 2, frostgeist: 1 },
      light: { fog: 0xc4ccd0, hemi: 1.2, sun: 2.6 } },
    { id: 'tannen', mood: 'schneewald', bar: '#7c947c99', name: 'Verschneiter Tannenwald', icon: ':tree_fir:', from: -62, to: -132, level: [17, 18], cap: 22,
      eliteType: 'schneebestie',
      mix: { schneebestie: 3, frostgeist: 2, splitterling: 1 },
      light: { fog: 0xa8b8c4, hemi: 1.1, sun: 2.3 } },
    { id: 'pass', mood: 'pass', bar: '#9a948c99', name: 'Passstraße', icon: ':rock:', from: -132, to: -200, level: [18, 19], cap: 22, storm: true,
      eliteType: 'frostbaer',
      mix: { frostbaer: 2, schneebestie: 2, frostgeist: 2 },
      light: { fog: 0xb4bcc8, hemi: 1.15, sun: 2.4 } },
    { id: 'gletscher', mood: 'gletscher', bar: '#8cc8e899', name: 'Gletscher & Eishöhlen', icon: ':ice_block:', from: -200, to: -272, level: [19, 20], cap: 22, storm: true,
      eliteType: 'splitterling',
      mix: { splitterling: 3, frostgeist: 2, frostbaer: 1 },
      light: { fog: 0xb0c8dc, hemi: 1.25, sun: 2.5 } },
    { id: 'see', mood: 'bergsee', bar: '#6a9cc099', name: 'Zugefrorener Bergsee', icon: ':fishing:', from: -272, to: -335, level: [20, 21], cap: 22,
      eliteType: 'frostgeist',
      mix: { frostgeist: 3, frostbaer: 2, splitterling: 1 },
      light: { fog: 0xa4b8cc, hemi: 1.2, sun: 2.4 } },
    { id: 'gipfel', mood: 'alpengluehen', bar: '#e0a0a0cc', name: 'Gipfel & Gletschertempel', icon: ':mountain:', from: -335, to: -425, level: [21, 22], cap: 22, storm: true,
      eliteType: 'frostbaer',
      mix: { frostbaer: 2, schneebestie: 2, splitterling: 2, frostgeist: 1 },
      light: { fog: 0xd8c0c4, hemi: 1.2, sun: 2.6 } },
  ],
  /** Boss-Arena: Plateau im Gletschertempel (Gletscherherz, der Eiswächter) */
  arena: { z: -395, radius: 15 },
  /** Gegnerlager pro Zone (zusätzlich ein Wächter mit Elite am Zonenende) */
  camps: { alm: 3, tannen: 4, pass: 3, gletscher: 4, see: 3, gipfel: 3 },
  campSize: { alm: [2, 3], tannen: [3, 4], pass: [3, 4], gletscher: [3, 5], see: [3, 4], gipfel: [4, 5] },
};

/** Hauptweg: schwingt durch die Wiesen, wird am Pass enger und gerader (in den Fels gehauen) */
export function frostPathX(z) {
  const pass = z < -132 && z > -200 ? 0.45 : 1;
  return (Math.sin(z * 0.024) * 14 + Math.sin(z * 0.071 + 2) * 4) * pass + (z < -200 ? Math.sin(z * 0.03) * 3 : 0);
}

export const frostZoneAt = (z) => FROST.zones.find((zn) => z <= zn.from && z > zn.to) || FROST.zones[z > 0 ? 0 : FROST.zones.length - 1];

const px = frostPathX;

/** Wegpunkte: Steinsäulen mit Runen und schwebendem Eiskristall. Der erste ist der Ankunftsort. */
export const FROST_WAYPOINTS = [
  { id: 'fz_alm', name: 'Almwiese', icon: ':flower:', x: px(-4) + 4.5, z: -4, style: 'runensaeule' },
  { id: 'fz_posten', name: 'Bergposten', icon: ':sk_shield:', x: px(-150) + 5, z: -150, style: 'runensaeule' },
  { id: 'fz_gletscher', name: 'Gletscherzunge', icon: ':ice_block:', x: px(-224) - 5, z: -224, style: 'runensaeule' },
  { id: 'fz_see', name: 'Seeufer', icon: ':fishing:', x: px(-286) + 5, z: -286, style: 'runensaeule' },
  { id: 'fz_tempel', name: 'Tempeltreppe', icon: ':mountain:', x: px(-352) - 4.5, z: -352, style: 'runensaeule' },
];

/** Feste Orte */
export const MOUNTAIN_POST = { x: px(-158) + 15, z: -158, r: 12, name: 'Bergposten' };
/**
 * Leute am Bergposten (Figuren aus npcs.json, Plätze fx_npc_* in frostorte.glb → fz_bergposten).
 * dx/dz relativ zur Mitte des Bergpostens, face = Blickrichtung (0 = nach Süden zur Kamera).
 *   hedda   Kommandantin vor dem Wachhaus (Hauptgeschichte, Nebenaufträge, Kopfgeld „Weißfang“)
 *   gunnar  Händler hinter seinem Fellstand (Pelzware mit Wärme, heißer Kräutertee)
 */
export const FROST_POST_NPCS = [
  { id: 'hedda', icon: ':sk_shield:', dx: -2.6, dz: -0.6, face: 0.35 },
  { id: 'gunnar', icon: ':scarf:', dx: 0.8, dz: 5.5, face: 0 },
];
export const LAKE = { x: px(-305) - 22.5, z: -305, rx: 21, rz: 17 };      // Eisfläche (Ellipse); der Weg läuft am Ostufer
export const BROOK = { from: { x: -55, z: -58 }, to: { x: 55, z: -84 } };  // Bergbach mit Eisrändern, Holzsteg am Weg
export const ICE_GATE = { x: px(-372), z: -372 };                        // zugefrorenes Tempeltor (3 Runensteine)

/**
 * Schluchten am Pass: queren das ganze Feld, der Weg führt über eine Hängebrücke (fz_haengebruecke, 10 m).
 * z Mitte, top halbe Breite oben, floor halbe Breite unten, depth Tiefe (m). Die Linie schwingt etwas, an der Brücke gerade.
 */
export const GORGES = [
  { key: 'bruecke_a', z: -176, top: 3.7, floor: 1.4, depth: 5.5, wave: 1.6, seed: 1 },
  { key: 'bruecke_b', z: -196, top: 3.7, floor: 1.4, depth: 6.5, wave: 1.3, seed: 4 },
];
export const gorgeZ = (g, x) => g.z + Math.sin(x * 0.11 + g.seed) * g.wave * Math.min(1, Math.abs(x - px(g.z)) / 9);

/** Gletscherspalten (abseits des Wegs): Strecke a→b, halbe Breite w, Tiefe depth */
export const CREVASSES = [
  { a: { x: px(-210) - 9, z: -206 }, b: { x: px(-210) - 21, z: -212 }, w: 1.1, depth: 3.5 },   // endet vor der Westlichen Eishöhle
  { a: { x: px(-228) + 9, z: -226 }, b: { x: px(-228) + 30, z: -231 }, w: 1.3, depth: 4 },
  { a: { x: px(-248) - 8, z: -250 }, b: { x: px(-248) - 15, z: -262 }, w: 1.0, depth: 3 },
  { a: { x: px(-264) + 8, z: -262 }, b: { x: px(-264) + 22, z: -268 }, w: 1.2, depth: 3.5 },
];
function segDist(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
  return { d: Math.hypot(x - a.x - dx * t, z - a.z - dz * t), t };
}
/** Abstand zur Spalten-Mitte und wie weit die Spalte dort offen ist (0 an den Enden, 1 in der Mitte) */
export function crevasseAt(x, z) {
  let best = { d: 99, open: 0, c: null };
  for (const c of CREVASSES) {
    const { d, t } = segDist(x, z, c.a, c.b);
    const open = Math.min(1, Math.min(t, 1 - t) * 5);
    if (d - c.w * open < best.d - (best.c ? best.c.w * best.open : 0)) best = { d, open, c };
  }
  return best;
}
/** Lage auf dem See: < 1 innen (Ellipse) */
export const lakeE = (x, z) => ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;

/**
 * Zusätzliche Bodenhöhe der Frostzinnen (Terrain → area.heightAdd): Schluchten, Spalten, Seemulde (unter dem Eis).
 * smooth(a, b, x) aus Terrain.
 */
export function frostDip(x, z, smooth) {
  let h = 0;
  for (const g of GORGES) {
    const d = Math.abs(z - gorgeZ(g, x));
    if (d < g.top) h -= g.depth * (1 - smooth(g.floor, g.top, d)) ** 0.7;
  }
  if (z < -195 && z > -280) {
    const c = crevasseAt(x, z);
    if (c.c && c.open > 0) {
      const w = c.c.w * c.open;
      if (c.d < w + 0.3) h -= c.c.depth * (1 - smooth(w * 0.3, w + 0.3, c.d)) * c.open;
    }
  }
  const e = lakeE(x, z);
  if (e < 1) h -= 1.4 * (1 - smooth(0.55, 1.0, e));
  return h;
}

/** Eishöhlen am Gletscher: je ein Runenstein für das Tempeltor (Hauptquest „Das Tor im Eis“) */
export const ICE_CAVES = [
  { id: 'hoehle_west', name: 'Westliche Eishöhle', x: px(-212) - 32, z: -213, rot: 0.6 },   // mit Abstand zur Gletscherspalte
  { id: 'hoehle_ost', name: 'Östliche Eishöhle', x: px(-238) + 21, z: -238, rot: -0.7 },
  { id: 'hoehle_spalte', name: 'Höhle an der Spalte', x: px(-262) - 19, z: -262, rot: 0.4 },
];
/** Kristallhöhle (Linus im Eisblock) */
export const CRYSTAL_CAVE = { x: px(-252) + 24, z: -255, rot: -0.9 };

/** Schneesturm-Abschnitte (Kälte-Anzeige füllt sich, cold.js). z von → bis */
export const STORMS = [
  { from: -176, to: -200, name: 'Windiger Pass' },
  { from: -240, to: -268, name: 'Gletscherfeld' },
  { from: -338, to: -385, name: 'Gipfelgrat' },
];

/** Rettbare Leute (Ablauf wie bisher, npcs.js / Settlement) */
export const FROST_RESCUE = {
  frieda: { x: px(-122) + 17, z: -122, how: 'lawine', guard: 'schneebestie', where: 'Felsnische am Rand des Tannenwalds' },
  olaf: { x: LAKE.x - 6, z: LAKE.z - 4, how: 'scholle', guard: 'frostgeist', where: 'Eisscholle mitten im Bergsee' },
  // vor dem Eingang der Kristallhöhle (Öffnung zeigt in Richtung rot)
  linus: { x: CRYSTAL_CAVE.x + Math.sin(CRYSTAL_CAVE.rot) * 7.2, z: CRYSTAL_CAVE.z + Math.cos(CRYSTAL_CAVE.rot) * 7.2, face: CRYSTAL_CAVE.rot,
    how: 'eisblock', guard: 'splitterling', where: 'Kristallhöhle östlich des Gletschers' },
};

/** Fundorte für Aufträge und Begegnungen (quests.js, Schritt 7) */
export const FROST_SPOTS = {
  // Vorratskisten des Bergpostens in Schneewehen
  vorraete: [
    { x: px(-96) - 13, z: -96 }, { x: px(-118) + 12, z: -116 }, { x: px(-170) - 11, z: -170 }, { x: px(-187) + 10, z: -187 },
  ],
  // Schneemänner des Wanderers (nicht zerstören!)
  schneemaenner: [
    { x: px(-20) - 9, z: -20 }, { x: px(-44) + 10, z: -44 }, { x: px(-80) - 8, z: -80 }, { x: px(-108) + 9, z: -108 }, { x: px(-280) - 9, z: -278 },
  ],
  bergsteiger: { x: px(-206) + 7, z: -206 },     // will zum Gipfel
  wanderer: { x: px(-12) - 7, z: -12 },          // baut Schneemänner
  eisfischer: { x: LAKE.x + LAKE.rx * Math.sqrt(1 - (13 / LAKE.rz) ** 2) - 2.5, z: -292 },  // Eisfischer-Lager am Südostufer (Löcher im Eis)
  weissfang: { x: px(-186) - 14, z: -186 },     // Kopfgeld: riesige Elite-Schneebestie am Pass
  // Runensteine vor den Eishöhlen (Sockel fx_runestone im Modell fz_eishoehle: Blender (2.6, −4.9) = rechts vor dem Eingang)
  runen: ICE_CAVES.map((c) => {
    const lx = 2.6, lz = 4.9, s = Math.sin(c.rot), co = Math.cos(c.rot);
    return { x: c.x + lx * co + lz * s, z: c.z - lx * s + lz * co, y: 0.62, fixed: true };   // y: auf dem Steinsockel fx_runestone
  }),
  seil: { x: px(-216) + 9, z: -216 },          // Antons verlorenes Kletterseil am Gletscher
};

/**
 * Stimmungsorte aus frostzinnen.glb (Schritt 3). x/z Mitte, rot Drehung, r Freiraum (keine Deko, keine Lager).
 */
export const FROST_LANDMARKS = [
  { id: 'fz_almhuette', x: px(-30) - 14, z: -30, rot: 0.5, r: 7 },
  { id: 'fz_heustadel', key: 'stadel_a', x: px(-46) + 13, z: -46, rot: -0.3, r: 5 },
  { id: 'fz_heustadel', key: 'stadel_b', x: px(-12) + 16, z: -14, rot: 0.8, r: 5 },
  { id: 'fz_wasserfall', x: -48, z: -104, rot: 0.2, r: 9 },
  // ab hier aus frostorte.glb (blender/build_frostorte.py)
  { id: 'fz_bergposten', file: 'frostorte', x: MOUNTAIN_POST.x, z: MOUNTAIN_POST.z, rot: 0, r: MOUNTAIN_POST.r },
  { id: 'fz_seilbahn', file: 'frostorte', x: px(-140) - 16, z: -140, rot: 0.4, r: 6 },
  ...GORGES.map((g) => ({ id: 'fz_haengebruecke', file: 'frostorte', key: g.key, x: px(g.z), z: g.z, rot: 0, r: 0 })),
  { id: 'fz_stollen', file: 'frostorte', x: px(-188) - 17, z: -186, rot: 0.9, r: 6 },
  ...ICE_CAVES.map((c) => ({ id: 'fz_eishoehle', file: 'frostorte', key: c.id, x: c.x, z: c.z, rot: c.rot, r: 7 })),
  { id: 'fz_kristallhoehle', file: 'frostorte', x: CRYSTAL_CAVE.x, z: CRYSTAL_CAVE.z, rot: CRYSTAL_CAVE.rot, r: 8 },
  { id: 'fz_eisfischer', file: 'frostorte', x: FROST_SPOTS.eisfischer.x, z: FROST_SPOTS.eisfischer.z, rot: -0.35, r: 5 },
  { id: 'fz_tor', file: 'frostorte', x: ICE_GATE.x, z: ICE_GATE.z, rot: 0, r: 4 },
  { id: 'fz_tempel', file: 'frostorte', x: px(FROST.arena.z), z: FROST.arena.z, rot: 0, r: 20 },
];

/** Nebenwege */
export const FROST_PATHS = [
  { a: { x: px(-30), z: -30 }, b: { x: px(-30) - 9, z: -30 }, w: 1.2 },                    // zur Almhütte
  { a: { x: px(-158), z: -158 }, b: { x: MOUNTAIN_POST.x - 7, z: -157 }, w: 1.6 },          // zum Bergposten
  ...ICE_CAVES.map((c) => ({ a: { x: px(c.z), z: c.z }, b: { x: c.x + Math.sign(px(c.z) - c.x) * 5, z: c.z }, w: 1.0 })),
  { a: { x: px(-255), z: -255 }, b: { x: CRYSTAL_CAVE.x - 6, z: CRYSTAL_CAVE.z }, w: 1.0 },  // zur Kristallhöhle
];

/** Truhen (Gegenstandslevel = Gegnerlevel der Gegend, Goldtruhe +1). frozen: im Eis – mit Feuerschaden auftauen */
export const FROST_CHESTS = [
  { id: 'f_alm', type: 'wood', x: px(-30) - 8, z: -35, level: 16, where: 'Hinter der Almhütte' },
  { id: 'f_wasserfall', type: 'silver', x: -40, z: -100, level: 17, frozen: true, where: 'Am Fuß des zugefrorenen Wasserfalls' },
  { id: 'f_tannen', type: 'wood', x: px(-90) + 12, z: -90, level: 17, where: 'Unter umgestürzten Tannen' },
  { id: 'f_seilbahn', type: 'wood', x: px(-140) - 12, z: -135, level: 18, where: 'An der alten Seilbahnstation' },
  { id: 'f_stollen', type: 'silver', x: px(-188) - 13, z: -181, level: 19, where: 'Vor dem Bergwerksstollen' },
  { id: 'f_gletscher', type: 'gold', x: px(-246) - 22, z: -246, level: 20, frozen: true, where: 'Im Gletschereis eingefroren' },
  { id: 'f_see', type: 'silver', x: LAKE.x - LAKE.rx - 3, z: -300, level: 21, frozen: true, where: 'Am Westufer des Bergsees' },
  { id: 'f_gipfel', type: 'wood', x: px(-345) + 12, z: -345, level: 21, where: 'Bei den Gebetsfahnen' },
  { id: 'f_tempel', type: 'gold', x: px(-372) + 9, z: -368, level: 22, frozen: true, where: 'Vor dem Tempeltor' },
];

/** Bodenfarben und Licht (kühl, gedämpft – ART_STYLE.md) */
export const FROST_LOOK = {
  ground: { light: 0xeef0f2, mid: 0xdfe4e8, dark: 0xc4ccd4, path: 0xc6c6c8, pathDark: 0xa9adb4 },
  meadow: 0x8a9a6a,     // letzte grüne Flecken auf den Bergwiesen
  rock: 0x6c6a70,
  ice: 0x9cc8e0,
  grassTints: [0x8a9a6a, 0x7e8c60, 0x9aa478, 0x6e7c58],
  light: { sky: 0xd8e2ec, ground: 0x6a7480, hemi: 1.2, sun: 0xffe6c8, sunPower: 2.5, fog: 0xc4ccd0,
    skyTop: 0x7c98b8, fogNear: 30, fogFar: 80 },
};
