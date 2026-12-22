/**
 * Kälte, Rutscheis und dünnes Seeeis in den Frostzinnen (System: src/systems/Cold.js).
 *
 * Kälteanzeige (0–100, blau über der Lebensleiste):
 *   - steigt im Schneesturm (STORMS in frostzinnen.js), sonst taut sie langsam ab
 *   - sinkt schnell an Wärmequellen: Feuer und Feuerschalen, Wegpunkte (Runensäulen), Bergposten, Hütten
 *   - Stufen bremsen die Figur; ganz durchgefroren kostet sie langsam Leben (nie unter `minHealth`)
 *   - wer ins Seeeis einbricht, ist danach auf einen Schlag stark durchgefroren
 *
 * Rutscheis: glatte Flächen (Bergsee und gefrorene Pfützen am Weg); die Figur nimmt Schwung auf und gleitet nach.
 * Dünnes Eis: helle Stellen im Bergsee knacken, wenn man darauf stehen bleibt, und brechen dann ein.
 */
export const COLD = {
  max: 100,
  stormRate: 3.2,       // pro Sekunde bei vollem Sturm (ca. 30 s von 0 bis voll)
  calmRate: 0,          // außerhalb des Sturms (0 = keine Kälte)
  thaw: 2.5,            // sinkt pro Sekunde außerhalb des Sturms von selbst
  warmRate: 28,         // sinkt pro Sekunde an einer Wärmequelle
  fireSkill: 12,        // Feuer-Fähigkeit gewirkt: so viel wärmer

  /** Reichweite der Wärmequellen (m) */
  warmth: { fire: 4.5, waypoint: 4, hut: 5 },   // der Bergposten wärmt im ganzen Hof (MOUNTAIN_POST.r)

  /** Stufen: ab `at` gilt `speed` (Lauftempo-Faktor); `hurt` = Anteil der max. Lebenspunkte alle `every` Sekunden */
  stages: [
    { at: 0,   name: '',               speed: 1 },
    { at: 45,  name: 'Fröstelnd',      speed: 0.93 },
    { at: 75,  name: 'Unterkühlt',     speed: 0.85 },
    { at: 100, name: 'Durchgefroren',  speed: 0.75, hurt: 0.03, every: 2 },
  ],
  /** Heißer Kräutertee von Händler Gunnar (Bergposten): wärmt sofort durch, danach steigt die Kälte langsamer */
  tea: { price: 30, time: 120, mult: 0.4 },
  minHealth: 0.3,       // Kälte allein lässt nie unter 30 % Leben fallen
  frostScreen: 0.75,    // stärkste Deckkraft des Raureifs am Bildrand (bei voller Kälte)

  /** Rutscheis: Beschleunigung (je Sekunde) auf normalem Boden und auf Eis; Schwung nach dem Ausweichen */
  slip: { ground: 30, ice: 2.4, dodgeCarry: 6.5 },
  /** Gefrorene Pfützen am Weg: z, dx = Abstand zum Weg (m), rx/rz Halbachsen, rot Drehung */
  patches: [
    { z: -122, dx: -1.5, rx: 3.2, rz: 2.2, rot: 0.3 },
    { z: -143, dx: 2,    rx: 2.6, rz: 1.8, rot: -0.5 },
    { z: -210, dx: 0,    rx: 3.6, rz: 2.4, rot: 0.1 },
    { z: -224, dx: 2.5,  rx: 2.8, rz: 2.2, rot: 0.8 },
    { z: -238, dx: 1.5,  rx: 4.0, rz: 2.6, rot: -0.2 },
    { z: -254, dx: -1,   rx: 3.4, rz: 2.4, rot: 0.5 },
    { z: -272, dx: 2,    rx: 3.0, rz: 2.0, rot: -0.7 },
    { z: -346, dx: -1.5, rx: 3.2, rz: 2.2, rot: 0.2 },
    { z: -368, dx: 1.5,  rx: 2.8, rz: 2.0, rot: -0.4 },
  ],

  /** Dünnes Eis im Bergsee: Lage relativ zur Seemitte (m), Radius */
  thin: [
    { dx: -7,  dz: -5, r: 3.4 },
    { dx: 3,   dz: 5,  r: 3.0 },
    { dx: -13, dz: 5,  r: 2.8 },
    { dx: -2,  dz: -11, r: 2.6 },
  ],
  crackTime: 1.6,       // Sekunden auf dünnem Eis, bis es bricht (beim Laufen halb so schnell)
  crackHeal: 0.5,       // so schnell erholt sich das Eis, wenn man herunter geht
  breakCold: 55,        // Einbrechen: so viel kälter
  refreeze: 25,         // Sekunden, bis das Loch wieder zufriert
};
