/**
 * Frostzinnen – Landschaft, Wetter und Leben (Gebiet 3, Schritt 3). Modelle: blender/build_frostzinnen.py.
 * Dichten je 1000 m² und Zone (FROST.zones: alm, tannen, pass, gletscher, see, gipfel).
 */
import { BROOK } from './frostzinnen.js';

export const FROST_DETAIL = {
  /**
   * Bergbach mit Eisrändern (nutzt die Schlucht aus Terrain.js: flach, schräg von links oben nach rechts unten).
   * Der Weg quert ihn auf einem Holzsteg (fz_steg).
   */
  brook: {
    z: (BROOK.from.z + BROOK.to.z) / 2, tilt: (BROOK.to.z - BROOK.from.z) / (BROOK.to.x - BROOK.from.x),
    amp: 1.6, freq: 0.08, water: 0.85, floor: 1.3, top: 2.6, depth: 1.25, bridge: { half: 0.82, height: 0.36 },
  },

  /** Pflanzen und Felsen. parts: Modell-Teile; r: Hindernis-Radius (m, × Größe); tall: als Baum (Tafeln in der Ferne) */
  flora: {
    tanne:   { parts: ['fz_tanne_1', 'fz_tanne_2', 'fz_tanne_3'], scale: [0.85, 1.3], r: 0.55, tall: true, fade: true },
    jung:    { parts: ['fz_tanne_jung'], scale: [0.8, 1.4], r: 0.3, tall: true },
    tot:     { parts: ['fz_tanne_tot'], scale: [0.85, 1.15], r: 0.3, tall: true, fade: true },
    fels:    { parts: ['fz_fels_1', 'fz_fels_2', 'fz_fels_3'], scale: [0.7, 1.3], r: 0.9, tall: true },
    busch:   { parts: ['fz_busch'], scale: [0.8, 1.3], r: 0.5 },
    stumpf:  { parts: ['fz_stumpf'], scale: [0.8, 1.2], r: 0.35 },
    stamm:   { parts: ['fz_stamm'], scale: [0.8, 1.1], r: 0 },          // Hindernisse entlang des Stamms (siehe FrostDetail)
    wehe:    { parts: ['fz_wehe'], scale: [0.6, 1.15] },
    gras:    { parts: ['fz_gras'], scale: [0.8, 1.5] },
    eis:     { parts: ['fz_eisbrocken'], scale: [0.6, 1.2], r: 0.5 },
  },
  cover: {
    alm:       { tanne: 2.2, jung: 1.6, fels: 0.9, busch: 1.8, stumpf: 0.5, wehe: 1.4, gras: 26, stamm: 0.15 },
    tannen:    { tanne: 13, jung: 4, tot: 0.9, fels: 1.1, busch: 2.2, stumpf: 1.0, wehe: 2.4, gras: 8, stamm: 0.55 },
    pass:      { tanne: 1.4, jung: 0.8, tot: 0.6, fels: 3.2, busch: 1.2, wehe: 3.0, gras: 6 },
    gletscher: { fels: 2.0, eis: 2.6, wehe: 2.8, gras: 2 },
    see:       { tanne: 2.2, jung: 1.2, tot: 0.4, fels: 1.6, busch: 1.4, wehe: 2.2, gras: 7, stamm: 0.2 },
    gipfel:    { fels: 2.6, eis: 1.0, wehe: 3.2, gras: 2, tot: 0.3 },
  },
  /** Zäune auf den Bergwiesen (Felder entlang x, 3 m je Feld) und Wegkreuze am Weg */
  fences: [
    { x: -30, z: -6, n: 5, rot: 0.15 }, { x: 22, z: -22, n: 4, rot: -0.4 }, { x: -36, z: -50, n: 4, rot: 0.6 },
    { x: 30, z: -40, n: 3, rot: 1.2 },
  ],
  crosses: [{ z: -20, side: 1 }, { z: -96, side: -1 }, { z: -146, side: 1 }, { z: -330, side: -1 }],
  /** Kleine Jagdhütte im Tannenwald (Fenster leuchten warm, Kamin raucht) */
  huts: [{ id: 'fz_jagdhuette', x: 26, z: -116, rot: -0.6 }],

  /**
   * Schneefall: Stärke je Zone (0–1) und im Sturm (STORMS in frostzinnen.js). Flocken fallen um die Kamera in einem
   * Kasten (box, m); speed m/s, drift: seitliches Treiben; wind: Treiben im Sturm.
   */
  snowfall: {
    zones: { alm: 0.25, tannen: 0.55, pass: 0.6, gletscher: 0.5, see: 0.4, gipfel: 0.7 },
    storm: 1.0, box: [46, 22, 40], speed: [1.0, 1.8], drift: 0.6, wind: 9,
  },
  /** Fußspuren: Textur deckt 28 × 28 m um die Figur; füllen sich in fill s (bei Schneefall schneller) wieder mit Schnee */
  trails: { span: 28, fill: 40, fillSnow: 18, decals: 70, step: 0.75 },
  /** Atemwolken (Figur, Gegner in der Nähe, Tiere) und Pulverschnee unter den Füßen */
  breath: { every: [2.2, 3.4], size: 0.55, life: 1.4, powder: 0.45 },
  /** Schnee rieselt von Tannenästen (bei Böen, in der Nähe der Figur) */
  branchSnow: { every: [2.5, 6], range: 14 },

  /** Tiere (nicht angreifbar); Anzahl um die Figur, wird mit der Grafikstufe (animals) skaliert */
  animals: {
    hare: 3, fox: 1, ptarmigan: 2, eagle: 2, ibex: 2, marmot: 3, fish: 6,
    flee: { hare: 7, fox: 9, ptarmigan: 6, marmot: 10, ibex: 12 },
    eagleHeight: [16, 22], eagleRadius: [14, 24], respawn: [5, 12], fight: 12,
  },
  sounds: {
    wind: 0.05, windStorm: 0.22, gust: 0.35, crunch: 0.28, crack: 0.35, avalanche: 0.25, eagle: 0.35, whistle: 0.4,
    flump: 0.3, eagleEvery: [24, 50], avalancheEvery: [55, 110], crackEvery: [18, 40],
  },
};
