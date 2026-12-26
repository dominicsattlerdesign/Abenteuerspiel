import { PALETTE as P } from './palette.js';

/**
 * Deko und Leben im Dorf Sonnental (Positionen in Metern, Dorfplatz-Mitte = 0/0).
 * rot = Drehung in Rad (0 = Vorderseite zur Kamera/Süden). 'center' = zur Platzmitte drehen.
 */
const ring = (deg, r) => ({ x: Math.cos(deg * Math.PI / 180) * r, z: Math.sin(deg * Math.PI / 180) * r });

export const DECOR = [
  // Marktstände am Nordrand des Platzes (Vorderseite zur Platzmitte)
  { part: 'stall_a', ...ring(-112, 7.2), rot: 'center' },
  { part: 'stall_b', ...ring(-68, 7.2), rot: 'center' },
  { part: 'stall_c', ...ring(-28, 7.3), rot: 'center' },                 // Bäcker und Käse
  { part: 'market_sacks', ...ring(-130, 7.9), rot: 'center' },           // Warenlager neben dem Obststand
  { part: 'handcart', x: -3.8, z: 10.2, rot: 0.5 },
  { part: 'planter', ...ring(58, 8.1), rot: 'center' },
  { part: 'planter', ...ring(-88, 9.2), rot: 'center' },
  { part: 'planter', ...ring(-176, 8.3), rot: 'center' },
  // Laternenpfähle rund um den Platz (tragen die Wimpelketten)
  { part: 'lantern_post', ...ring(-152, 9.3), rot: 'center', id: 'L0' },
  { part: 'lantern_post', ...ring(-24, 9.3), rot: 'center', id: 'L1' },
  { part: 'lantern_post', ...ring(60, 9.3), rot: 'center', id: 'L2' },
  { part: 'lantern_post', ...ring(120, 9.3), rot: 'center', id: 'L3' },
  { part: 'bench', ...ring(167, 7.6), rot: 'center' },
  { part: 'bench', ...ring(47, 7.6), rot: 'center' },
  { part: 'flower_tub', ...ring(177, 7.7), rot: 0 },
  { part: 'flower_tub', ...ring(37, 7.7), rot: 0 },
  { part: 'flower_tub', ...ring(-58, 7.9), rot: 0 },
  // Dorflinde mit Rundbank am Nordwestrand des Platzes (trägt eine Wimpelkette)
  { part: 'linde', ...ring(-152, 6.7), rot: 0.3, id: 'LINDE' },
  { part: 'flower_bed', x: -2.9, z: -11.5, rot: 0 },
  { part: 'flower_bed', x: 2.9, z: -11.5, rot: 0 },
  { part: 'signpost', x: 1.9, z: 10.8, rot: 0.2 },
  { part: 'wheelbarrow', x: 3.3, z: 21, rot: 0.6 },
  { part: 'crate_stack', x: -12.2, z: -8.4, rot: 0.2 },
  { part: 'barrel_group', x: 13.2, z: 4.2, rot: -0.4 },
  { part: 'laundry_post', x: -22.6, z: 3.4, rot: 0, id: 'W0' },
  { part: 'laundry_post', x: -18.0, z: 3.4, rot: 0, id: 'W1' },
  // Zaun um das Feld
  ...[-18, -16, -14, -12, -10, -8].map((x) => ({ part: 'fence', x, z: 19.6, rot: 0 })),
  ...[21, 23, 25].map((z) => ({ part: 'fence', x: -19.6, z, rot: Math.PI / 2 })),
];

/** Wimpelketten zwischen Laternenpfählen (ids aus DECOR) */
export const BUNTING = [['LINDE', 'L1'], ['L1', 'L2'], ['L3', 'L0']];   // hängen ab ~4.4 m (Masten), nie vor der Figur
export const BUNTING_COLORS = [P.roofRed, P.gold, P.roofBlue, P.pink, P.grassLight, P.roofPurple, P.roofOrange];

/** Wäscheleine: zwei Pfähle + bunte Wäschestücke */
export const LAUNDRY = { from: 'W0', to: 'W1', clothes: [P.roofBlue, P.cream, P.pink, P.gold, P.roofGreen] };

/**
 * Dorfbewohner, die herumlaufen (nicht ansprechbar, winken aber).
 * id = Eintrag in npcs.json (Aussehen der Blender-Figur); look/colors/scale nur für die Platzhalter-Figur.
 * route = Wegpunkte (laufen im Kreis), work = steht an einem Ort und arbeitet.
 */
export const VILLAGERS = [
  { id: 'benno', name: 'Bäcker Benno', look: { hat: null, weapon: null }, colors: { skin: 0xf2c29b, hair: 0x6e4126, cloth: P.cream }, speed: 1.4,
    route: Array.from({ length: 10 }, (_, i) => ring(i * 36 + 10, 4.4)) },
  { id: 'mia', name: 'Mia', scale: 0.8, look: { hat: null, weapon: null, longHair: true }, colors: { skin: 0xe8b48a, hair: 0xe7a33c, cloth: P.pink }, speed: 2.0,
    route: [{ x: 1, z: 5 }, { x: 0.6, z: 12 }, { x: 0.5, z: 20.5 }, { x: -4, z: 19.2 }, { x: 0.5, z: 20.5 }, { x: 0.6, z: 12 }] },
  { id: 'tim', name: 'Tim', scale: 0.8, look: { hat: null, weapon: null }, colors: { skin: 0x8d5a3c, hair: 0x1e1410, cloth: P.cream }, speed: 2.0,
    route: [{ x: 0.6, z: 12 }, { x: 0.5, z: 20.5 }, { x: -4, z: 19.2 }, { x: 0.5, z: 20.5 }, { x: 0.6, z: 12 }, { x: 1, z: 5 }] },
  { id: 'jakob', name: 'Jakob', look: { hat: 'hood', weapon: null }, colors: { skin: 0xc98d62, hair: 0x2b1d36, cloth: P.roofGreen }, speed: 1.5,
    route: [{ x: -3.5, z: -2.8 }, { x: -4.0, z: -5.0 }, { x: -6.3, z: -7.2 }, { x: -9.6, z: -11 }, { x: -6.3, z: -7.2 }, { x: -4.0, z: -5.0 }] },   // um die Linde herum
  { id: 'frieda', name: 'Frieda', look: { hat: 'wreath', weapon: null, longHair: true }, colors: { skin: 0xf5c49c, hair: 0x9b6a3e, cloth: P.roofBlue }, speed: 1.3,
    route: [{ x: 3.5, z: -3 }, { x: 8.6, z: -9.6 }, { x: 3.5, z: -3 }, { x: 7.5, z: 3.6 }, { x: 12.4, z: 7.2 }, { x: 7.5, z: 3.6 }] },
  { id: 'lotte', name: 'Lotte', look: { hat: null, weapon: null, longHair: true }, colors: { skin: 0xe0a47a, hair: 0xd4553f, cloth: P.roofOrange },
    work: 'sweep', at: { x: -8.4, z: -10.6 } },
  // Händler hinter den Marktständen: stehen, schauen zum Platz und rufen ab und zu (winken)
  { id: 'guest1', name: 'Obsthändlerin', look: { hat: null, weapon: null }, colors: { skin: 0xe8b48a, hair: 0x5a3a24, cloth: P.cream }, work: 'sell', at: ring(-112, 8.35) },
  { id: 'guest2', name: 'Tuchhändler', look: { hat: null, weapon: null }, colors: { skin: 0xe8b48a, hair: 0x5a3a24, cloth: P.cream }, work: 'sell', at: ring(-68, 8.35) },
  { id: 'guest3', name: 'Bäckerin', look: { hat: null, weapon: null }, colors: { skin: 0xe8b48a, hair: 0x5a3a24, cloth: P.cream }, work: 'sell', at: ring(-28, 8.45) },
];

/** Tiere */
export const ANIMALS = {
  chickens: { count: 5, area: { x0: 8.5, x1: 12.5, z0: 11.5, z1: 15 } },
  birds: [{ x: -9, z: 12.5 }, { x: -4, z: -13.5 }, { x: 5.6, z: 5.2 }, { x: -4.6, z: -2.2 }],   // kleine Vogelschwärme (zwei picken auf dem Platz), fliegen weg, wenn man kommt
  butterflies: 10,
  cat: { x: 10.0, y: 0.52, z: -12.75, rot: 0.3 },     // schläft auf Oma Lindes Bank
};

/** Brunnen: Wasserspeier (Strahlen je Sekunde und Speier), Überlauf-Tropfen und Spritzer im Becken */
/** Händler: Abstand zwischen zwei Rufen (Sekunden) */
export const SELLER_CALL = [5, 11];

export const FOUNTAIN_FX = { spoutRate: 22, spoutSpeed: [1.25, 1.45], dripRate: 14, splashRate: 10 };
