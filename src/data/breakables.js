/**
 * Zerbrechliche Dinge in den Gebieten (Schritt 10, B5): Fässer, Kisten, Tontöpfe, Zaunstücke,
 * kleine Statuen. Ein Treffer (Nahkampf, Geschoss, Flächenzauber) zerlegt sie in ihre Einzelteile.
 * Gebaut und verwaltet in src/systems/Breakables.js.
 */
export const BREAKABLES = {
  types: {
    //          Treffer bis kaputt, Kollisionsradius, Beute-Chancen (0…1), Gold-Menge × Gebietslevel, Geräusch
    barrel: { name: 'Fass',      hp: 1, radius: 0.48, gold: 0.14, potion: 0.05, goldAmount: [3, 7], sound: 'breakWood' },
    crate:  { name: 'Kiste',     hp: 1, radius: 0.52, gold: 0.14, potion: 0.05, goldAmount: [3, 7], sound: 'breakWood' },
    pot:    { name: 'Tontopf',   hp: 1, radius: 0.34, gold: 0.18, potion: 0.04, goldAmount: [2, 5], sound: 'breakPot' },
    fence:  { name: 'Zaunstück', hp: 1, radius: 0.32, gold: 0,    potion: 0,    goldAmount: [0, 0], sound: 'breakWood' },
    statue: { name: 'Statue',    hp: 2, radius: 0.46, gold: 0.35, potion: 0.08, goldAmount: [5, 10], sound: 'breakStone' },
    // Frostzinnen: zerfallen in Schnee und Eissplitter (dust = Farbe von Staub und Splittern)
    snowman:  { name: 'Schneemann', hp: 1, radius: 0.45, gold: 0.12, potion: 0.05, goldAmount: [3, 6], sound: 'flump', hitSound: 'flump', dust: 0xf2f6fa },
    iceblock: { name: 'Eisblock',   hp: 2, radius: 0.5,  gold: 0.2,  potion: 0.06, goldAmount: [4, 8], sound: 'iceCrack', hitSound: 'iceCrack', dust: 0xcfe8f6 },
    icicles:  { name: 'Eiszapfen',  hp: 1, radius: 0.5,  gold: 0.08, potion: 0.03, goldAmount: [2, 5], sound: 'iceCrack', hitSound: 'iceCrack', dust: 0xdcecf6 },
  },
  /** Teile fliegen so lange herum und schrumpfen dann weg (Sekunden) */
  pieceLife: [1.6, 2.4],
  /** Wucht der Teile: seitlich (in Schlagrichtung) und nach oben */
  burst: { side: 3.2, up: 4.2, spin: 9 },
  /** Kurzes Wackeln bei einem Treffer, der noch nicht zerbricht (Statue) */
  wobble: 0.35,
  /** Wie viele pro Gebiet höchstens (Leistung) */
  max: 46,
  /** Weiter weg (Meter) werden sie nicht gezeichnet */
  viewDistance: 38,
  /**
   * Platzierung pro Gebiet:
   *  camp: an jedem Gegnerlager [min, max] Stück am Rand der Lichtung
   *  path: alle `every` Meter am Weg eine kleine Gruppe [min, max], `offset` Meter seitlich vom Weg
   *  mix:  welche Arten (Gewichte)
   */
  areas: {
    forest: {
      camp: [1, 3], path: { every: 24, size: [1, 3], offset: [3.4, 5.2] },
      mix: { barrel: 3, crate: 3, pot: 3, fence: 2, statue: 1 },
      colors: { wood: 0x8a6440, woodDark: 0x5e4129, metal: 0x5a5a62, clay: 0xb86d45, clayDark: 0x8a4a2e, stone: 0x8d8f86, moss: 0x5f7a3a },
    },
    glutsand: {
      camp: [1, 3], path: { every: 26, size: [1, 3], offset: [3.6, 6] },
      mix: { barrel: 2, crate: 3, pot: 4, fence: 2, statue: 1 },
      colors: { wood: 0x9a7448, woodDark: 0x6b4d2d, metal: 0x6a5e52, clay: 0xc98a55, clayDark: 0x9a5f36, stone: 0xc9a878, moss: 0xa88a5a },
    },
    frostzinnen: {
      camp: [1, 2], path: { every: 22, size: [1, 3], offset: [3.4, 6] },
      mix: { barrel: 2, crate: 3, snowman: 3, iceblock: 2, icicles: 2 },
      colors: { wood: 0x6e5440, woodDark: 0x463428, metal: 0x5a5a62, clay: 0xa8805a, clayDark: 0x7a5a40, stone: 0x6e6c74, moss: 0xe8eef2,
        snow: 0xeef1f4, ice: 0x9cc6dc, iceLight: 0xd2e6f0, iceDeep: 0x6f9cc0, carrot: 0xc87a3a, coal: 0x2a2a2e, cloth: 0x8a3a34 },
    },
  },
};
