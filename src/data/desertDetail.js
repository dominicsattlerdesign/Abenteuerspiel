/**
 * Lebendige Glutsand-Weiten (großes Update, Teil A6; Schritt 7).
 * Modelle: blender/build_desertlife.py → assets/models/desertlife.glb
 * Aufbau: src/systems/DesertDetail.js (Pflanzen, Gelände, Oase, Spuren von Leben), src/systems/DesertLife.js (Tiere, Wind, Sand, Geräusche)
 * Licht: src/data/lighting.js (wuestenmittag, duenen, canyon, wuestengold) – je Zone in src/data/glutsand.js (mood)
 *
 * Alle Mengen gelten für Grafikstufe „Hoch“; Kleinzeug wird je Stufe ausgedünnt (graphics.js → grass, detailTier, animals, particles).
 */
export const DESERT_DETAIL = {
  /** Pflanzen je 100 m² und Zone: Salbei, Dornstrauch, Cholla, Ocotillo, Agave, Igelkakteen, Blüten, Gestrüpp, tote Bäume, Kiesel */
  cover: {
    steppe:   { sage: 1.6, thorn: 0.5, cholla: 0.35, ocotillo: 0.15, agave: 0.35, hedgehog: 0.5, blooms: 0.9, brush: 0.8, dead: 0.05, pebbles: 0.6 },
    duenen:   { sage: 0.3, thorn: 0.25, cholla: 0.1, ocotillo: 0.05, agave: 0.1, hedgehog: 0.15, blooms: 0.2, brush: 0.6, dead: 0.06, pebbles: 0.3 },
    schlucht: { sage: 0.7, thorn: 0.6, cholla: 0.3, ocotillo: 0.25, agave: 0.4, hedgehog: 0.3, blooms: 0.4, brush: 0.7, dead: 0.08, pebbles: 1.2 },
    tempel:   { sage: 0.8, thorn: 0.4, cholla: 0.25, ocotillo: 0.15, agave: 0.5, hedgehog: 0.4, blooms: 0.7, brush: 0.6, dead: 0.05, pebbles: 0.6 },
  },
  /** Größe (min, max), Hindernis-Radius (0 = begehbar), Wind (Stärke), Bodendecker-Stufe (1 = immer) */
  plants: {
    sage:     { scale: [1.1, 1.9], r: 0, sway: 0.05, tier: 1 },
    thorn:    { scale: [1.0, 1.6], r: 0, sway: 0.07, tier: 1 },
    cholla:   { scale: [0.8, 1.3], r: 0.35, sway: 0, tier: 1 },
    ocotillo: { scale: [0.8, 1.2], r: 0.3, sway: 0.05, tier: 1 },
    agave:    { scale: [0.8, 1.4], r: 0.4, sway: 0, tier: 1 },
    hedgehog: { scale: [0.8, 1.3], r: 0, sway: 0, tier: 2 },
    blooms:   { scale: [0.8, 1.3], r: 0, sway: 0.12, tier: 2 },
    brush:    { scale: [1.0, 1.7], r: 0, sway: 0.04, tier: 2 },
    dead:     { scale: [0.8, 1.3], r: 0.3, sway: 0, tier: 1, part: 'desert_dead_tree' },
    pebbles:  { scale: [0.8, 1.5], r: 0, sway: 0, tier: 3 },
  },
  /** Trockene Grasbüschel (zusätzlich) je 100 m² und Zone; tall = Anteil hoher Büschel */
  grass: { steppe: 60, duenen: 22, schlucht: 35, tempel: 40, tall: 0.3, tallScale: [1.6, 2.6] },

  /** Windriffel im Dünenmeer: Felder je 100 m² (flache, gebogene Sandrippen) */
  ripples: { perArea: 2.2, zone: { from: -75, to: -150 } },

  /** Wagenspuren im Hauptweg (Abstand der Spurrillen zur Wegmitte, m) */
  ruts: { offset: 0.55, width: 0.16, every: 1.6 },

  /**
   * Geierschlucht: geschichtete Canyonwände links und rechts des Wegs (Abstand zur Wegmitte),
   * zwischen den Tafelbergen (die bleiben frei) – bilden eine Schlucht mit Ocker-, Rot- und Beige-Bändern.
   */
  canyon: { from: -152, to: -210, dist: [11.5, 13.5], scale: [1.0, 1.5] },

  /** Ausgetrocknetes Flussbett: führte früher Wasser zur Oase (Mittellinie z = z0 + sin(x·freq)·amp, halbe Breite) */
  riverbed: { z0: -101, amp: 4, freq: 0.08, half: 2.2, fromX: -29, toX: 56 },

  /**
   * Spuren von Leben (ungefähre Orte, der genaue Platz wird frei gesucht):
   *  ranch     Weide mit Zaun, Viehtränke und Windrad beim Handelsposten
   *  tents     verlassenes Zeltlager mit Feuerstelle
   *  fires     einzelne Lagerfeuerstellen
   *  fenceLine alter Weidezaun quer durch die Steppe (mit Lücken)
   *  colony    Präriehund-Kolonie (Baue)
   */
  life: {
    ranch: { dx: 4, dz: -15 },                 // relativ zum Handelsposten
    tents: { z: -26, side: -1, dist: 15 },
    fires: [{ z: -64, side: 1, dist: 7 }, { z: -132, side: -1, dist: 8 }, { z: -196, side: 1, dist: 9 }, { z: -238, side: -1, dist: 8 }],
    fenceLine: { z: -58, side: -1, from: 6, length: 22 },
    wheels: [{ z: -12, side: 1, dist: 5 }, { z: -88, side: -1, dist: 6 }, { z: -228, side: 1, dist: 6 }],
    colony: { z: -68, side: -1, dist: 12, burrows: 7, r: 5 },
    drifts: 3,                                 // Sandverwehungen je Ruine/Zaun/Zelt
  },

  /** Oase: Rohrkolben am Ufer, üppige Blattbüsche und grünes Gras (Ufer-Ellipse wie im Modell) */
  oasis: { rx: 4.2, ry: 3.0, cattails: 18, lush: 12, grass: 70 },

  /** Tiere (nicht angreifbar): Anzahl rund um die Figur; flee = Abstand (m), ab dem sie fliehen */
  animals: {
    lizard: 6, jackrabbit: 4, hawk: 3, beetle: 8, prairieDogs: 7,
    flee: { lizard: 4, jackrabbit: 7, prairieDog: 8 }, fight: 15, respawn: [20, 40],
    hawkHeight: [13, 18], hawkRadius: [8, 16],
    speed: { lizardDart: 3.2, lizardRun: 7, hareHop: 1.8, hareRun: 8 },   // m/s
    hawkScale: 1.3, dogSink: 0.4,   // Falke (Skelett-Modell) im Himmel etwas größer; so tief taucht der Präriehund ab (m)
  },

  /** Bewegung: Sandschleier (flache, ziehende Schleier), Sand von den Kämmen, Steppenläufer, Staubteufel */
  motion: { veils: 9, spray: 140, weeds: 7, devils: 3, gustEvery: [6, 13], gustLength: [2.5, 5], gustStrength: 2.1 },

  /** Geräusche (Lautstärke 0–1, Entfernungen in m) */
  sounds: { wind: 0.16, gust: 0.26, hawk: { every: [9, 20], vol: 0.35 }, creak: { range: 16, vol: 0.3 }, scurry: 0.3, squeak: 0.35, cloth: 0.2 },
};

/** Mittellinie des ausgetrockneten Flussbetts bei x */
export function riverbedZ(x) {
  const R = DESERT_DETAIL.riverbed;
  return R.z0 + Math.sin(x * R.freq) * R.amp;
}
