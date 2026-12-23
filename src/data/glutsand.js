import { PALETTE as P } from './palette.js';

/**
 * Gebiet 2 „Glutsand-Weiten“: Wüste und Prärie südöstlich von Sonnental.
 * Ein breites Gebiet (100 m) mit gewundenem Hauptweg von Süden (Ankunft) nach Norden (Sonnentempel)
 * und Nebenwegen zur Oase und zu den Ruinen. Szene: src/areas/glutsand/index.js,
 * Modelle: blender/build_glutsand.py (glutsand.glb, obelisk.glb).
 *
 * Zonen (z wird nach Norden kleiner):
 *   level   Gegnerlevel [von, bis] (Gebietsstufe 8–14, Boss 16: areas.js)
 *   mix     Gegnerarten der Lager mit Gewicht (Wüstengegner aus src/data/enemies.js)
 *   flora   Pflanzen pro 1000 m² (Kakteen, Büsche, Steine …, siehe FLORA unten)
 *   light   Nebelfarbe/Licht, weich überblendet
 *   bar     Farbe der Zone in der Fortschrittsleiste oben
 *   eliteType  Art des Elite-Gegners im Wächterlager am Zonenende (sonst zufällig aus mix)
 */
export const GLUTSAND = {
  width: 100,
  zMax: 12, zMin: -300,
  zones: [
    { id: 'steppe', mood: 'wuestenmittag', bar: '#b8c06a99', name: 'Kaktussteppe', icon: ':cactus:', from: 12, to: -75, level: [8, 9], cap: 14,
      mix: { kaktus: 4, skorpion: 2, schlange: 1 },
      flora: { saguaro: 6.6, feige: 4.8, fass: 4.2, busch: 7.2, gras: 18, stein: 3.6 },
      light: { fog: 0xd9c49e, hemi: 1.25, sun: 2.9 } },
    { id: 'duenen', mood: 'duenen', bar: '#e8c07899', name: 'Dünenmeer', icon: ':desert:', from: -75, to: -150, level: [10, 11], cap: 14,
      eliteType: 'skorpion',   // der Wächter am Ende des Dünenmeers ist ein Elite-Skorpion (Auftrag von Ruben)
      mix: { schlange: 3, skorpion: 3, kaktus: 1, geier: 1 },
      flora: { saguaro: 1.2, feige: 1.5, fass: 1.8, busch: 2.7, gras: 6, stein: 4.8 },
      light: { fog: 0xe3c79a, hemi: 1.3, sun: 3.0 } },
    { id: 'schlucht', mood: 'canyon', bar: '#d0705099', name: 'Geierschlucht', icon: ':bird:', from: -150, to: -215, level: [12, 13], cap: 14,
      mix: { geier: 3, skorpion: 2, schlange: 2, kaktus: 1 },
      flora: { saguaro: 2.1, feige: 2.4, fass: 2.4, busch: 6, gras: 9, stein: 7.8 },
      light: { fog: 0xcf9f80, hemi: 1.1, sun: 2.6 } },
    { id: 'tempel', mood: 'wuestengold', bar: '#e8a040cc', name: 'Sonnentempel', icon: ':sun:', from: -215, to: -300, level: [13, 14], cap: 14,
      mix: { skorpion: 3, geier: 2, schlange: 2, kaktus: 2 },
      flora: { saguaro: 1.8, feige: 1.8, fass: 1.8, busch: 3.6, gras: 7.5, stein: 4.2, palme: 0.9 },
      light: { fog: 0xe0b888, hemi: 1.2, sun: 2.9 } },
  ],
  /** Boss-Arena: Hof des Sonnentempels (Sandtyrann Glutstachel, Schritt 8) */
  arena: { z: -272, radius: 13 },
  /** Gegnerlager pro Zone (zusätzlich ein Wächter mit Elite am Zonenende) */
  camps: { steppe: 4, duenen: 4, schlucht: 4, tempel: 3 },
  campSize: { steppe: [2, 3], duenen: [3, 4], schlucht: [3, 4], tempel: [4, 5] },
};

/** Hauptweg: schwingt weit nach links und rechts (das Gebiet ist breit) */
export function glutsandPathX(z) {
  return Math.sin(z * 0.021) * 15 + Math.sin(z * 0.067 + 1) * 4;
}

export const glutsandZoneAt = (z) => GLUTSAND.zones.find((zn) => z <= zn.from && z > zn.to) || GLUTSAND.zones[z > 0 ? 0 : GLUTSAND.zones.length - 1];

const px = glutsandPathX;

/** Wegsteine (Sandstein-Obelisken). Der erste ist der Ankunftsort beim Reisen über die Weltkarte. */
export const GLUTSAND_WAYPOINTS = [
  { id: 'gs_tor', name: 'Glutsand-Tor', icon: ':cactus:', x: px(-4) + 4.5, z: -4, style: 'obelisk' },
  { id: 'gs_posten', name: 'Handelsposten Staubkrug', icon: ':merchant:', x: px(-46) + 6.5, z: -40.5, style: 'obelisk' },
  { id: 'gs_oase', name: 'Oase Palmenquell', icon: ':palm:', x: -27, z: -101, style: 'obelisk' },
  { id: 'gs_duenen', name: 'Dünenkamm', icon: ':desert:', x: px(-136) + 4.5, z: -136, style: 'obelisk' },
  { id: 'gs_schlucht', name: 'Geierschlucht', icon: ':bird:', x: px(-188) - 4.5, z: -188, style: 'obelisk' },
  { id: 'gs_tempel', name: 'Tempelvorhof', icon: ':sun:', x: px(-240) + 4.5, z: -240, style: 'obelisk' },
];

/** Oase und Handelsposten (feste Orte; der Handelsposten ist eine Schutzzone ohne Gegner) */
export const OASIS = { x: -36, z: -94, r: 8 };
export const TRADING_POST = { x: px(-46) + 15, z: -46, r: 11, name: 'Handelsposten „Staubkrug“' };

/**
 * Leute am Handelsposten (Figuren aus npcs.json). x/z relativ zur Mitte des Handelspostens,
 * Blickrichtung face (Bogenmaß, 0 = nach Süden zur Kamera).
 *   samira  Händlerin vor ihrem Marktstand (Laden mit Ware aus SHOP_LEVELS.tradingPost)
 *   ruben   Kundschafter vor dem Haus (Hauptgeschichte, Elite-Skorpion)
 */
export const POST_NPCS = [
  { id: 'samira', icon: ':basket:', dx: -2.1, dz: 3.5, face: 0.3 },
  { id: 'ruben', icon: ':person:', dx: 1.6, dz: 3.6, face: -0.5 },
];

/** Fundorte für Aufträge in den Glutsand-Weiten (quests.js) */
export const GLUTSAND_SPOTS = {
  // verlorene Wasserflaschen der Händlerin im Dünenmeer (abseits des Wegs)
  flaschen: [
    { x: px(-84) + 11, z: -84 }, { x: px(-104) - 12, z: -104 }, { x: px(-126) + 12, z: -126 }, { x: px(-143) - 10, z: -143 },
  ],
  // Spuren des Sandtyrannen vor dem Tempel: riesige Häutungsschuppen
  spuren: [
    { x: px(-232) + 8, z: -232 }, { x: px(-246) - 7, z: -246 }, { x: px(-252) + 5, z: -253 },
  ],
};

/**
 * Stimmungsorte aus glutsand.glb. x/z Mitte, rot Drehung (Bogenmaß), r Freiraum (keine Deko, keine Lager).
 * key: Name im Spiel (falls ein Teil mehrfach steht).
 */
export const GLUTSAND_LANDMARKS = [
  { id: 'gs_handelsposten', x: TRADING_POST.x, z: TRADING_POST.z, rot: 0, r: TRADING_POST.r },
  { id: 'gs_oase', x: OASIS.x, z: OASIS.z, rot: 0.3, r: OASIS.r },
  { id: 'gs_tempel', x: px(GLUTSAND.arena.z), z: GLUTSAND.arena.z, rot: 0, r: 17 },
  { id: 'gs_ruine_saeulen', x: px(-226) - 13, z: -226, rot: 0.4, r: 6 },
  { id: 'gs_ruine_mauer', x: px(-203) + 14, z: -203, rot: -0.5, r: 6 },
  { id: 'gs_ruine_schrein', x: px(-256) + 13, z: -256, rot: -0.3, r: 5 },
  { id: 'gs_felsbogen', x: px(-168), z: -168, rot: 0, r: 0 },   // der Weg führt unter dem Bogen durch
  // Tafelberge: am Rand der Steppe, beidseits der Schlucht (bilden die Engstelle)
  { id: 'gs_tafelberg_3', key: 'mesa_a', x: -44, z: -22, rot: 0.6, r: 12, s: 1.2 },
  { id: 'gs_tafelberg_1', key: 'mesa_b', x: 42, z: -62, rot: 2.0, r: 10, s: 1.3 },
  { id: 'gs_tafelberg_2', key: 'mesa_c', x: 34, z: -110, rot: 1.0, r: 8, s: 1.3 },
  { id: 'gs_tafelberg_3', key: 'mesa_d', x: px(-158) - 17, z: -158, rot: 2.4, r: 14, s: 1.4 },
  { id: 'gs_tafelberg_1', key: 'mesa_e', x: px(-178) + 15, z: -178, rot: 0.3, r: 12, s: 1.5 },
  { id: 'gs_tafelberg_2', key: 'mesa_f', x: px(-198) - 14, z: -198, rot: 1.7, r: 9, s: 1.5 },
  { id: 'gs_tafelberg_2', key: 'mesa_f2', x: px(-160) + 15, z: -156, rot: 0.6, r: 9, s: 1.5 },
  { id: 'gs_tafelberg_3', key: 'mesa_g', x: px(-220) + 21, z: -220, rot: 3.0, r: 13, s: 1.3 },
  { id: 'gs_tafelberg_2', key: 'mesa_h', x: -42, z: -250, rot: 0.9, r: 8, s: 1.3 },
  { id: 'gs_tafelberg_1', key: 'mesa_i', x: 43, z: -282, rot: 1.2, r: 10, s: 1.2 },
];

/** Nebenwege (Abstand zum Weg für Bodenfarbe und Deko-Freiraum) */
export const GLUTSAND_PATHS = [
  { a: { x: px(-84), z: -84 }, b: { x: OASIS.x + 5, z: OASIS.z + 2 }, w: 1.2 },        // zur Oase
  { a: { x: OASIS.x + 5, z: OASIS.z - 3 }, b: { x: -27, z: -101 }, w: 1.0 },          // Oase → Obelisk
  { a: { x: px(-46), z: -46 }, b: { x: TRADING_POST.x - 6, z: -43 }, w: 1.4 },          // zum Handelsposten
  { a: { x: px(-226), z: -226 }, b: { x: px(-226) - 9, z: -226 }, w: 1.0 },            // zur Säulenruine
  { a: { x: px(-256), z: -256 }, b: { x: px(-256) + 9, z: -255 }, w: 1.0 },            // zum Schrein
];

/** Truhen (Gegenstandslevel = Gegnerlevel der Gegend, Goldtruhe +1) */
export const GLUTSAND_CHESTS = [
  { id: 'g_steppe', type: 'wood', x: px(-30) - 9, z: -30, level: 8, where: 'Zwischen den Kakteen der Steppe' },
  { id: 'g_posten', type: 'wood', x: TRADING_POST.x + 9, z: TRADING_POST.z + 6, level: 9, where: 'Hinter dem Handelsposten' },
  { id: 'g_oase', type: 'silver', x: OASIS.x - 7, z: OASIS.z - 4, level: 10, where: 'Am Ufer der Oase' },
  { id: 'g_duene', type: 'gold', x: 40, z: -128, level: 10, where: 'Versteckt hinter den Dünen im Osten' },
  { id: 'g_bogen', type: 'wood', x: px(-168) + 6, z: -164, level: 12, where: 'Unter dem Felsbogen' },
  { id: 'g_mauer', type: 'silver', x: px(-203) + 12, z: -198, level: 13, where: 'An der eingestürzten Mauer' },
  { id: 'g_saeulen', type: 'wood', x: px(-226) - 13, z: -221.5, level: 13, where: 'Vor den drei Säulen' },
  { id: 'g_schrein', type: 'silver', x: px(-256) + 13, z: -251.5, level: 14, where: 'Vor dem Sonnenschrein' },
];

/** Pflanzen-Arten → Teile in glutsand.glb (Größe, Hindernis-Radius, darf durchsichtig werden) */
export const FLORA = {
  saguaro: { parts: ['gs_saguaro_1', 'gs_saguaro_2'], scale: [0.85, 1.25], r: 0.35, fade: true },
  feige: { parts: ['gs_feigenkaktus'], scale: [0.8, 1.2], r: 0.45 },
  fass: { parts: ['gs_fasskaktus'], scale: [0.7, 1.2], r: 0.35 },
  busch: { parts: ['gs_busch'], scale: [0.8, 1.4], r: 0 },
  gras: { parts: ['gs_grasbuschel'], scale: [0.7, 1.3], r: 0 },
  stein: { parts: ['gs_stein_1', 'gs_stein_2', 'gs_stein_3'], scale: [0.7, 1.3], r: 0.6 },
  palme: { parts: ['gs_palme'], scale: [0.85, 1.2], r: 0.3, fade: true },
};

/** Bodenfarben und Licht */
export const GLUTSAND_LOOK = {
  ground: { light: 0xe0c392, mid: 0xdbbb88, dark: 0xd2b07c, path: 0xb08660, pathDark: 0x9a7250 },
  grassTints: [P.dryGrass, 0xb8a064, 0xd0bc84, 0xa89a5a],
  light: { sky: 0xf0dcc0, ground: 0x8a6a48, hemi: 1.25, sun: 0xffe0b0, sunPower: 2.9, fog: 0xd9c49e,
    skyTop: 0x8eb0cc, fogNear: 30, fogFar: 78 },
};
