/**
 * Dorf Sonnental – Umgebung, Gärten, Hof- und Weidetiere, Tagesabläufe (Kaladronien Schritt 7).
 * Teile aus blender/build_dorfland.py (dorfland.glb); Positionen in Metern (Dorfplatz-Mitte = 0/0, Süden = +z).
 * rot = Drehung in Rad (0 = Vorderseite nach Süden zur Kamera).
 * Gebaut und belebt von src/systems/VillageCountry.js.
 */

/** Zaunzug entlang eines Rechtecks (Teil pasture_fence, 3 m je Stück); gate = Seite + Stück-Nummer mit Gatter */
function fenceRect(x0, z0, x1, z1, gate) {
  const out = [];
  const side = (ax, az, bx, bz, name) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 3));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      out.push({ part: gate && gate[0] === name && gate[1] === i ? 'pasture_gate' : 'pasture_fence',
        x: ax + (bx - ax) * k, z: az + (bz - az) * k, rot: -Math.atan2(bz - az, bx - ax), sx: len / n / 3 });
    }
  };
  side(x0, z0, x1, z0, 'n'); side(x1, z0, x1, z1, 'e'); side(x1, z1, x0, z1, 's'); side(x0, z1, x0, z0, 'w');
  return out;
}

/** Flächen (Rechtecke [x0, z0, x1, z1]): Tiere bleiben darin; dort wachsen keine zufälligen Bäume */
export const COUNTRY_AREAS = {
  pasture: [-54, -50, -36, -36],      // Kuhweide im Nordwesten (Dorfrand)
  paddock: [23, 4.5, 29.5, 12],       // Pferdekoppel östlich vom Lagerhaus
  mill: [26, 20, 46, 29],             // Windmühle mit Weizenfeldern südöstlich des Bachs
  orchard: [-42, 20.5, -23, 27.5],    // Obstwiese südwestlich
  gardens: [-27.5, 5, -23, 11],       // Gemüsegarten hinter dem Wohnhaus
  herbs: [19.5, -9.5, 23.5, -5.5],    // Kräuterbeet bei der Hexenhütte
};

/** Unbewegte Teile (merged je Gegend → wenige Draw-Calls) */
export const COUNTRY_DECOR = [
  // Kuhweide: Zaun mit Gatter im Süden, Tränke, Heuhaufen, Hecke am Rand
  ...fenceRect(-54, -50, -36, -36, ['s', 3]).map((d) => ({ ...d, group: 'pasture' })),
  { part: 'trough', x: -39, z: -38.2, rot: 0.1, group: 'pasture' },
  { part: 'haystack', x: -51, z: -47, rot: 0, group: 'pasture' },
  { part: 'hedge', x: -57, z: -44, rot: Math.PI / 2, group: 'pasture' },
  { part: 'hedge', x: -57, z: -41.5, rot: Math.PI / 2 + 0.1, group: 'pasture' },
  // Pferdekoppel mit Unterstand
  ...fenceRect(23, 4.5, 29.5, 12, ['w', 1]).map((d) => ({ ...d, group: 'paddock' })),
  { part: 'stable', x: 26.3, z: 6.6, rot: 0, group: 'paddock' },
  { part: 'woodpile', x: 22.2, z: 13.6, rot: 0.2, group: 'paddock' },
  // Windmühle mit Feldern, Vogelscheuche und Heuhaufen
  { part: 'windmill', x: 41, z: 24.5, rot: -0.35, id: 'MILL', group: 'mill' },
  ...[[29, 21.8], [33, 21.8], [29, 25], [33, 25], [37, 27.6]].map(([x, z], i) => ({ part: 'wheat_patch', x, z, rot: i === 4 ? 0.1 : 0, group: 'mill' })),
  { part: 'scarecrow', x: 31, z: 23.4, rot: 0.4, group: 'mill' },
  { part: 'haystack', x: 45, z: 27.6, rot: 0, group: 'mill' },
  // Obstwiese: Apfel- und Birnbäume, Bienenkörbe, Beerensträucher
  { part: 'apple_tree', x: -38, z: 22.6, rot: 0.3, group: 'orchard' },
  { part: 'apple_tree', x: -32.5, z: 24.6, rot: 2.1, group: 'orchard' },
  { part: 'pear_tree', x: -27.6, z: 22.2, rot: 1.0, group: 'orchard' },
  { part: 'apple_tree', x: -35.5, z: 26.6, rot: 4.0, group: 'orchard' },
  { part: 'pear_tree', x: -41.4, z: 26.2, rot: 5.0, group: 'orchard' },
  { part: 'beehive', x: -25.2, z: 26.4, rot: -0.2, group: 'orchard' },
  { part: 'berry_bush', x: -29.6, z: 26.9, rot: 0.4, group: 'orchard' },
  { part: 'berry_bush', x: -23.8, z: 22.6, rot: 1.4, group: 'orchard' },
  // Gemüsegarten hinter dem Wohnhaus, Kräuterbeet bei der Hexe
  { part: 'veg_bed', x: -25.2, z: 6.6, rot: Math.PI / 2, group: 'gardens' },
  { part: 'veg_bed', x: -25.2, z: 10.0, rot: Math.PI / 2, group: 'gardens' },
  { part: 'berry_bush', x: -27.6, z: 4.8, rot: 0.2, group: 'gardens' },
  { part: 'herb_bed', x: 21.6, z: -7.6, rot: 0, group: 'herbs' },
  { part: 'berry_bush', x: 23.6, z: -5.0, rot: 1.1, group: 'herbs' },
  // Hecken entlang der Wege am Dorfrand
  { part: 'hedge', x: -6.5, z: 27.4, rot: 0.05, group: 'south' },
  { part: 'hedge', x: -9.0, z: 27.6, rot: 0.1, group: 'south' },
  { part: 'hedge', x: 9.0, z: 29.0, rot: -0.15, group: 'south' },
];

/** Windmühle: Flügel drehen sich gemächlich (rad/s), Nabe aus dem Mark „sails_hub“ */
export const MILL = { spin: 0.55 };

/**
 * Tiere (Modelle tier_* aus blender/build_animals.py):
 *   herd: Gruppe, die in einer Fläche grast und herumschlendert (area = COUNTRY_AREAS-Schlüssel)
 *   flee: so nah darf die Figur kommen, bevor das Tier ausweicht (0 = bleibt gelassen)
 *   sound: Laut (src/systems/Audio.js) alle every[0]…every[1] s, hörbar bis hear m
 */
export const FARM_ANIMALS = [
  { species: 'kuh', count: 4, area: 'pasture', speed: 0.8, flee: 0, sound: 'moo', every: [9, 22], hear: 26 },
  { species: 'pferd', count: 2, area: 'paddock', speed: 1.1, flee: 0, sound: 'neigh', every: [14, 30], hear: 24, extra: 'snort' },
  { species: 'gans', count: 5, area: [-11, 13.2, -3.5, 15.2], speed: 0.6, flee: 2.2, sound: 'honk', every: [5, 12], hear: 18, flock: true },
  { species: 'gans', count: 3, area: 'orchard', speed: 0.5, flee: 2.2, sound: 'honk', every: [7, 16], hear: 16, flock: true },
];

/** Hofhund: liegt am Lagerhaus, steht auf und läuft ein Stück mit, wenn die Figur vorbeikommt */
export const DOG = { home: { x: 14.8, z: 12.6 }, rot: -0.6, follow: 7, stay: 10, bark: 'bark' };

/** Weitere Katzen (sitzen/liegen an festen Plätzen, putzen sich, schnurren in der Nähe) */
export const CATS = [
  { x: -20.6, y: 0.0, z: 6.2, rot: 1.2, pose: 'sit' },        // vor dem Wohnhaus
  { x: 25.4, y: 0.0, z: 13.8, rot: -2.4, pose: 'lie' },      // am Holzstapel
];

/** Vögel auf Dachfirsten: sitzen, picken, fliegen auf, wenn man nahe kommt, und kommen später zurück */
export const ROOF_BIRDS = { perHouse: 2, flee: 4.5, back: [8, 16] };

/** Schmetterlinge zusätzlich über Gärten, Obstwiese und Weide (Anzahl bei voller Grafikstufe) */
export const MEADOW_BUTTERFLIES = { count: 14, spots: ['gardens', 'herbs', 'orchard', 'pasture', 'mill'] };

/**
 * Tagesabläufe weiterer Bewohner (Aussehen: src/data/npcs.json).
 * plan = Stationen, die der Reihe nach besucht werden: at (Ort), do ('talk' | 'work' | 'idle' | 'shop'),
 * for (Sekunden), face (Blickwinkel oder Ort). Gruppen-Gespräche entstehen, wenn mehrere dieselbe Station
 * `group` haben – sie schauen zur Gruppenmitte und gestikulieren.
 * play = Kinder: fangen spielen um einen Mittelpunkt (radius, speed), mit kurzen Pausen.
 */
export const DAILY = [
  { id: 'marga', speed: 1.2, plan: [
    { at: { x: -2.1, z: -5.6 }, do: 'talk', for: 18, face: { x: -2.7, z: -6.7 }, group: 'marktA' },
    { at: { x: -3.2, z: -4.2 }, do: 'shop', for: 8, face: { x: -2.7, z: -6.7 } },
    { at: { x: -5.6, z: 2.3 }, do: 'talk', for: 14, group: 'bank' },
  ] },
  { id: 'hinrich', speed: 1.3, plan: [
    { at: { x: -1.6, z: -4.6 }, do: 'talk', for: 18, group: 'marktA' },
    { at: { x: 1.9, z: -4.7 }, do: 'shop', for: 10, face: { x: 2.7, z: -6.7 } },
    { at: { x: 26.0, z: 13.3 }, do: 'work', for: 20, face: { x: 26.3, z: 8 } },      // an der Koppel
    { at: { x: 4.4, z: 4.6 }, do: 'talk', for: 12, group: 'brunnen' },
  ] },
  { id: 'erna', speed: 1.0, plan: [
    { at: { x: -6.6, z: 2.6 }, do: 'talk', for: 20, group: 'bank' },
    { at: { x: 2.4, z: -4.5 }, do: 'shop', for: 9, face: { x: 2.7, z: -6.7 } },
    { at: { x: 3.4, z: 5.3 }, do: 'talk', for: 14, group: 'brunnen' },
  ] },
  { id: 'oskar', speed: 0.7, plan: [
    { at: { x: -6.2, z: 1.4 }, do: 'talk', for: 30, group: 'bank' },
    { at: { x: 4.0, z: 5.6 }, do: 'talk', for: 20, group: 'brunnen' },
  ] },
  { id: 'rosa', speed: 1.1, plan: [
    { at: { x: -23.6, z: 7.6 }, do: 'work', for: 26, face: { x: -25.2, z: 7.6 } },     // im Gemüsegarten
    { at: { x: -23.6, z: 9.6 }, do: 'work', for: 18, face: { x: -25.2, z: 9.6 } },
    { at: { x: -1.3, z: -4.3 }, do: 'shop', for: 10, face: { x: -2.7, z: -6.7 } },
  ] },
  { id: 'ole', speed: 1.2, plan: [
    { at: { x: 24.9, z: 8.8 }, do: 'work', for: 24, face: { x: 26.3, z: 6.6 } },       // im Pferdeunterstand
    { at: { x: 22.3, z: 12.6 }, do: 'idle', for: 6, face: { x: 22.2, z: 13.6 } },
    { at: { x: 5.0, z: 4.0 }, do: 'talk', for: 14, group: 'brunnen' },
  ] },
  { id: 'ida', play: { x: -3.6, z: 8.4, radius: 2.6, speed: 2.7, phase: 0 } },
  { id: 'finn', play: { x: -3.6, z: 8.4, radius: 2.6, speed: 2.9, phase: 2.6 } },
];

/** Dorfgeräusche: Marktgemurmel nahe den Ständen, Glocke vom Ältestenhaus (alle bellEvery s), Wind */
export const SOUNDSCAPE = {
  market: { x: 0, z: -5.5, hear: 14, every: [0.9, 1.8] },
  bell: { x: 11, z: -16.5, every: 75, hear: 90 },
  wind: { gain: 0.035, gust: [10, 24] },
};

/**
 * Grün an Kanten: Grasbüschel, Blumen und kleine Büsche entlang von Wegrändern, Hauswänden und Zäunen.
 * Mengen je Meter Kante bei voller Grafikstufe (werden mit der Grasdichte der Stufe skaliert).
 */
export const EDGE_GREEN = {
  path: { tufts: 1.6, flowers: 0.25, offset: 0.25, spread: 0.6 },
  wall: { tufts: 2.2, flowers: 0.45, bushes: 0.12, offset: 0.25, spread: 0.45, doorGap: 1.4 },
  fence: { tufts: 2.6, flowers: 0.35, spread: 0.35 },
  flowerColors: [0xe8a6b4, 0xf1d27a, 0xf2ead8, 0x9a86b0, 0xd88a5a, 0x8aaabc],
};
