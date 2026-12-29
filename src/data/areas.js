import { FOREST, forestPathX } from './forest.js';
import { FOREST_DETAIL } from './forestDetail.js';
import { PALETTE as P } from './palette.js';
import { VILLAGE_BOUNDS, villageDecorAllowed, inPlot, desertAmount, snowAmount, BERG_DECOR, villageMoodAt } from './village.js';

/**
 * Gebiete des Spiels: das sichere Dorf und der Funkelwald.
 * Licht, Größe, Deko-Mengen und wichtige Orte lassen sich hier anpassen.
 */
let SAND = null, SNOW = null;   // wiederverwendete Farben fürs Einfärben
/**
 * Abstand beim Verteilen von Objekten (Bäume, Felsen, Büsche, Stämme, Kisten, Fässer …) in allen Gebieten:
 *   gap    so viel Luft (m) bleibt mindestens zwischen den Hindernis-Kreisen zweier Objekte
 *   treeGap  Bäume untereinander (Kronen dürfen sich berühren, Stämme nicht zu dicht)
 *   tries  so oft wird ein neuer Platz gesucht, bevor ein Objekt wegfällt
 */
export const PLACEMENT = { gap: 0.7, treeGap: 0.9, tries: 6 };

export const AREAS = {
  village: {
    name: 'Dorf Sonnental',
    bounds: VILLAGE_BOUNDS,         // mit Waldviertel, Wüstenviertel und freien Bauplätzen (src/data/village.js)
    spawn: { x: 0, z: 6 },          // Startpunkt bei neuem Spiel / nach Ohnmacht
    arrive: { x: 0, z: -15 },       // Ankunft durch das Portal
    portal: { x: 0, z: -20 },       // Portal in den Funkelwald
    // Späte Nachmittagssonne + bläuliches Himmelslicht (ART_STYLE.md)
    ground: { path: 0x9c8668, pathDark: 0x735e48 },   // Erdwege: weniger orange als im Wald (goldenes Licht färbt schon warm)
    light: { sky: P.skyFill, ground: P.grassDark, hemi: 0.95, sun: P.sunlight, sunPower: 2.4, fog: P.skyHorizon, skyTop: P.skyTop, fogNear: 40, fogFar: 95 },
    decor: { trees: 115, pines: 40, bushes: 80, flowers: 1100, grass: 8000, rocks: 26, fireflies: 0 },
    // Licht & Atmosphäre wie in den Gebieten: goldene Stunde, je Viertel eigene Stimmung (lighting.js: dorf …)
    moods: true,
    moodAt: villageMoodAt,
    foreground: false,              // keine dunklen Äste am Bildrand
    // Bäume/Büsche: im alten Dorf nur am Rand, nie auf Bauplätzen; Kleinzeug nicht auf Bauplätzen, im Wüstenviertel karg
    decorAllowed: villageDecorAllowed,
    smallDecorAllowed: (x, z, kind) => !inPlot(x, z, kind === 'bush' ? 1.8 : 0.4) && (kind === 'stone' || desertAmount(x, z) < (kind === 'grass' ? 0.75 : 0.35))
      && (kind === 'stone' || snowAmount(x, z) < (kind === 'grass' ? 0.22 : 0.12))
      && Math.hypot(x - BERG_DECOR.pond.x, z - BERG_DECOR.pond.z) > BERG_DECOR.pond.r + 0.8,
    // Bergviertel: verschneite Tannen
    pineColor: (x, z, i) => snowAmount(x, z) > 0.3 ? [0x4f6e62, 0x5a7a70, 0x46645a][i % 3] : undefined,
    // Wüstenviertel: sandiger Boden mit weichem Übergang
    groundTint: (x, z, c, fbm, smooth, path = 0) => {
      const k = desertAmount(x, z);
      if (k > 0) {
        const n = fbm(x * 0.3, z * 0.3);
        c.lerp((SAND ||= c.clone()).setHex(n > 0.5 ? 0xe0bf86 : 0xd2a970), k * (0.75 + n * 0.25));
      }
      // Bergviertel: Schneedecke mit Flecken (Gras schaut am Rand durch)
      const w = snowAmount(x, z);
      if (w > 0) {
        const n = fbm(x * 0.45 + 30, z * 0.45);
        c.lerp((SNOW ||= c.clone()).setHex(n > 0.55 ? 0xe4eaf0 : 0xd2dbe4), Math.min(1, w * (0.55 + n * 0.6)) * (1 - Math.max(0, path) * 0.55));   // Wege: festgetretener Schnee
      }
    },
  },
  forest: {
    name: 'Funkelwald',
    // Langer Waldstreifen – Maße und Zonen stehen in src/data/forest.js
    bounds: { minX: -FOREST.width / 2, maxX: FOREST.width / 2, minZ: FOREST.zMin, maxZ: FOREST.zMax },
    spawn: { x: forestPathX(4), z: 4 },
    arrive: { x: forestPathX(4), z: 4.5 },
    portal: { x: forestPathX(3) - 4.5, z: 3 },      // Rückweg ins Dorf (gleich neben dem Start)
    light: { sky: 0xb4c0cc, ground: 0x34432a, hemi: 1.15, sun: P.sunlight, sunPower: 2.6, fog: 0x6a8480, skyTop: 0x5f7f98, fogNear: 26, fogFar: 62 },
    decor: 'density',  // Menge ergibt sich aus FOREST.decorDensity × Fläche
    moods: true,       // Lichtstimmungen je Zone (src/data/lighting.js, ART_STYLE.md → Umgebungsstimmung)
    backlight: true,   // Gegenlicht: Sonne hinter dem Bild (BACKLIGHT_SUN)
    pathX: forestPathX,
    ravine: FOREST_DETAIL.ravine,   // Schlucht mit Bach und Baumstamm-Brücke (src/data/forestDetail.js)
  },
};

/**
 * Aufbau des Dorfs Sonnental (Bildschirm oben = Norden = −z, Kamera schaut von Süden).
 * Hohe Häuser stehen im Norden, Westen und Osten, damit sie die Figur nicht verdecken.
 *
 * buildings: x/z = Mitte, door = Richtung der Haustür ('s' Süden/zur Kamera, 'e' Osten, 'w' Westen),
 *            w/d = Breite/Tiefe in Metern (Welt-x/-z), doorU = Tür seitlich versetzt,
 *            model = Blender-Datei (models.js), wall/roof = Palettenfarben für den Platzhalter
 */
export const VILLAGE = {
  plaza: { x: 0, z: 0, r: 8.5 },         // gepflasterter Dorfplatz
  fountain: { x: 0, z: 0 },
  buildings: [
    { id: 'smithy', model: 'house_smithy', kind: 'smithy', name: 'Schmiede', x: -16, z: -2, doorU: 0.9, door: 'e', w: 5, d: 6, wall: 'stone', roof: 'roofRed' },
    { id: 'witch', model: 'house_witch', kind: 'witch', name: 'Hexenhütte', x: 16, z: -3, doorU: -0.6, door: 'w', w: 4.5, d: 5, wall: 'plasterPink', roof: 'roofPurple' },
    { id: 'tavern', model: 'house_tavern', kind: 'tavern', name: 'Taverne „Zum Fröhlichen Pilz“', x: -11, z: -16, door: 's', w: 8, d: 6, wall: 'plaster', roof: 'roofOrange' },
    { id: 'elder', model: 'house_elder', kind: 'elder', name: 'Haus von Oma Linde', x: 11, z: -16.5, doorU: 0.4, door: 's', w: 7, d: 6, wall: 'plaster', roof: 'roofGreen' },
    { id: 'barn', model: 'house_barn', kind: 'barn', name: 'Lagerhaus', x: 18.5, z: 8.5, door: 'w', w: 6, d: 7, wall: 'wood', roof: 'roofRed' },
    { id: 'home1', model: 'house_home_a', kind: 'home', name: 'Wohnhaus', x: -18.5, z: 9, doorU: -0.8, door: 'e', w: 5, d: 5.5, wall: 'plaster', roof: 'roofBlue' },
    { id: 'home2', model: 'house_home_b', kind: 'home', name: 'Wohnhaus', x: 23, z: -13, doorU: -0.8, door: 'w', w: 4.5, d: 5, wall: 'plasterPink', roof: 'roofOrange' },
  ],
  // Bach im Süden (von West nach Ost) mit Holzbrücke; dahinter Felder
  stream: { z: 17, amp: 1.4, freq: 0.17, width: 2.6, bridgeX: 0 },
  fields: { x: -12, z: 22.5, w: 14, d: 5 },
  // Bewohner (bis sie in ihre Häuser umziehen) und Lagertruhe
  smith: { x: -13.9, z: 2.6 },      // arbeitet am Amboss im Unterstand der Schmiede
  witch: { x: 12.0, z: -5.4 },      // rührt im Kessel vor ihrer Hütte
  elder: { x: 7.5, z: -11.5 },
  stash: { x: 13.5, z: 10.5 },
  paul: { x: 4.2, z: 12.4 },        // Dorfkind Paul spielt am Bach
  konrad: { x: 3.6, z: -18.2 },     // Wache Konrad steht am Portal in den Funkelwald
  townPortal: { x: 5, z: -9 },   // hier erscheint dein Portal zurück in den Wald
  travelStation: { x: 7.4, z: 3.4, rot: -0.75 },  // Reisestation mit Weltkarte am Dorfplatz
};

/** Tür eines Hauses (Weltposition) – dorthin führen die Wege */
export function doorOf(b, extra = 0) {
  const off = (b.door === 'e' || b.door === 'w' ? b.w : b.d) / 2 + extra;
  const dir = { s: [0, 1], e: [1, 0], w: [-1, 0] }[b.door];
  const side = { s: [1, 0], e: [0, -1], w: [0, 1] }[b.door]; // lokale +X-Richtung der Hausfront
  const u = b.doorU || 0;
  return { x: b.x + dir[0] * off + side[0] * u, z: b.z + dir[1] * off + side[1] * u };
}

/** Bach-Mittellinie: z an der Stelle x */
export function streamZ(x) {
  const S = VILLAGE.stream;
  return S.z + Math.sin(x * S.freq) * S.amp;
}

/** Was beim Ohnmächtigwerden passiert */
// Wie viel Gold beim Ohnmächtigwerden verloren geht, hängt von der Schwierigkeit ab (src/data/settings.js)

// ===========================================================================
//  Weltkarte: alle Gebiete des Reichs
// ===========================================================================
/**
 * Jedes Gebiet der Weltkarte. Ein neues Gebiet anlegen: siehe NEUES_GEBIET.md.
 *
 *   id                  eindeutiger Name (auch im Spielstand)
 *   name                Anzeigename
 *   position            Lage auf der Weltkarte (x 0…1000 nach Osten, y 0…700 nach Süden; Dorf = Mitte)
 *   status              'offen'          → auf der Karte sichtbar und bereisbar
 *                       'gesperrt'       → unter Nebel; wird offen, sobald freischaltBedingung erfüllt ist
 *                       'in Entwicklung' → unter Nebel, nie bereisbar (Gebiet ist noch nicht fertig)
 *   freischaltBedingung null oder { boss: 'gebiet-id' } | { level: 10 } | { quest: 'quest-id' }
 *   stufe               { gegner: [von, bis], boss: Level, ziel: [von, bis] } – Gegnerlevel, Boss-Level und
 *                       Figur-Level am Ende des Gebiets (Formeln dazu: scaling.js). Daraus ergibt sich
 *                       empfohlenesLevel (wird auf der Weltkarte angezeigt) und das Angebot der Händler.
 *   szene               () => import('../areas/<ordner>/index.js') – wird erst beim Betreten geladen
 *   vorschaubild        Bild im Gebiets-Info-Feld (aus assets/areas/), null = gezeichnetes Symbol
 *   symbol, landschaft  Symbol und Landschaftsart für die Zeichnung ('wald', 'berge', 'kueste',
 *                       'sumpf', 'wueste', 'insel', 'himmel')
 *   umriss              grober Umriss auf der Karte (Radius in Kartenpunkten)
 *   boss                { name, key } – Endboss; key = Merker im Spielstand (game.quest[key] = besiegt)
 *
 * Das Dorf Sonnental (WORLD_HOME) ist kein Gebiet zum Bereisen, sondern die Mitte der Karte.
 */
export const WORLD_HOME = { id: 'village', name: 'Sonnental', position: { x: 500, y: 370 } };

export const GEBIETE = [
  {
    id: 'forest', name: 'Funkelwald', position: { x: 340, y: 215 },
    status: 'offen', freischaltBedingung: null,
    stufe: { gegner: [1, 6], boss: 8, ziel: [7, 8] },
    szene: () => import('../areas/funkelwald/index.js'),
    vorschaubild: 'funkelwald', symbol: ':tree_fir:', landschaft: 'wald', umriss: 120,
    boss: { name: 'Königin Kribbelbein', key: 'bossDefeated' },
  },
  {
    id: 'frostzinnen', name: 'Frostzinnen', position: { x: 560, y: 95 },
    status: 'gesperrt', freischaltBedingung: { boss: 'glutsand' },
    stufe: { gegner: [16, 22], boss: 24, ziel: [21, 22] },
    szene: () => import('../areas/frostzinnen/index.js'),
    vorschaubild: 'frostzinnen', symbol: ':mountain:', landschaft: 'berge', umriss: 125,
    boss: { name: 'Gletscherherz, der Eiswächter', key: 'frostBossDefeated' },
  },
  {
    id: 'himmelsfels', name: 'Himmelsfels', position: { x: 850, y: 120 },
    status: 'in Entwicklung', freischaltBedingung: { level: 25 },
    stufe: { gegner: [26, 30], boss: 32, ziel: [29, 30] },
    szene: () => import('../areas/_vorlage/index.js'),
    vorschaubild: null, symbol: ':cloud:', landschaft: 'himmel', umriss: 80,
  },
  {
    id: 'glutsand', name: 'Glutsand-Weiten', position: { x: 860, y: 420 },
    status: 'gesperrt', freischaltBedingung: { boss: 'forest' },
    stufe: { gegner: [8, 14], boss: 16, ziel: [14, 15] },
    szene: () => import('../areas/glutsand/index.js'),
    vorschaubild: null, symbol: ':desert:', landschaft: 'wueste', umriss: 120,
    boss: { name: 'Sandtyrann Glutstachel', key: 'sandBossDefeated' },
  },
  {
    id: 'nebelmoor', name: 'Nebelmoor', position: { x: 520, y: 600 },
    status: 'in Entwicklung', freischaltBedingung: { level: 17 },
    stufe: { gegner: [18, 21], boss: 22, ziel: [21, 22] },
    szene: () => import('../areas/_vorlage/index.js'),
    vorschaubild: null, symbol: ':flower:', landschaft: 'sumpf', umriss: 115,
  },
  {
    id: 'muschelkueste', name: 'Muschelküste', position: { x: 165, y: 420 },
    status: 'in Entwicklung', freischaltBedingung: { level: 20 },
    stufe: { gegner: [20, 24], boss: 25, ziel: [24, 25] },
    szene: () => import('../areas/_vorlage/index.js'),
    vorschaubild: null, symbol: ':shell:', landschaft: 'kueste', umriss: 105,
  },
  {
    id: 'schildkroeteninsel', name: 'Schildkröteninsel', position: { x: 150, y: 625 },
    status: 'in Entwicklung', freischaltBedingung: { level: 22 },
    stufe: { gegner: [23, 27], boss: 28, ziel: [27, 28] },
    szene: () => import('../areas/_vorlage/index.js'),
    vorschaubild: null, symbol: ':slow:', landschaft: 'insel', umriss: 70,
  },
];

// Empfohlenes Level: vom niedrigsten Gegnerlevel bis zum Boss-Level
for (const g of GEBIETE) g.empfohlenesLevel = [g.stufe.gegner[0], g.stufe.boss];

/** Gegner-/Boss-/Ziel-Level pro Gebiet: { forest: { enemies: [1, 6], boss: 8, target: [7, 8] }, … } */
export const AREA_LEVELS = Object.fromEntries(GEBIETE.map((g) => [g.id, { enemies: g.stufe.gegner, boss: g.stufe.boss, target: g.stufe.ziel }]));

export const gebietById = (id) => GEBIETE.find((g) => g.id === id);

/** Text zur Freischalt-Bedingung (für die Karte) */
export function bedingungText(b) {
  if (!b) return '';
  if (b.boss) return `Besiege den Boss im ${gebietById(b.boss)?.name || b.boss}`;
  if (b.level) return `Erreiche Level ${b.level}`;
  if (b.quest) return 'Schließe einen besonderen Auftrag ab';
  return '';
}

/**
 * Ist ein Gebiet bereisbar? `ctx` = { level, bossDefeated(id), questDone(id), unlocked: Set }
 * 'offen' → immer; 'gesperrt' → wenn schon freigeschaltet (Spielstand) oder Bedingung erfüllt;
 * 'in Entwicklung' → nie.
 */
export function gebietOffen(g, ctx) {
  if (!g || !g.szene) return false;
  if (g.status === 'offen') return true;
  if (g.status !== 'gesperrt') return false;
  if (ctx.unlocked?.has(g.id)) return true;
  const b = g.freischaltBedingung;
  if (!b) return true;
  if (b.boss) return !!ctx.bossDefeated?.(b.boss);
  if (b.level) return (ctx.level || 1) >= b.level;
  if (b.quest) return !!ctx.questDone?.(b.quest);
  return false;
}
