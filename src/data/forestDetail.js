/**
 * Lebendiger Funkelwald (großes Update, Teil A3–A5; Schritt 6 = Testbereich).
 * Modelle: blender/build_forestlife.py → assets/models/forestlife.glb
 * Aufbau: src/systems/ForestDetail.js (Pflanzen, Wegränder, Schlucht), src/systems/ForestLife.js (Tiere, Wind, Geräusche)
 *
 * Alle Mengen gelten für Grafikstufe „Hoch“; Kleinzeug wird je Stufe ausgedünnt (graphics.js → grass, animals, particles).
 */
export const FOREST_DETAIL = {
  /** Bereich mit dem lebendigen Wald (z, Norden = kleiner): ganzer Funkelwald bis vor das Tor der Boss-Arena */
  region: { zFrom: 14, zTo: -184 },

  /** Bodendecker und Unterholz: Anzahl je 100 m² (abseits des Wegs) */
  cover: {
    fern: 7, moss_pad: 3, clover: 4, leaf_litter: 2.5, twigs: 2,
    berry_shrub: 0.35, stump: 0.12, log_moss: 0.1, rock_moss: 0.16,
  },
  /** zusätzliche Bäume je 100 m²: alte knorrige, junge, tote; Urwaldriesen nur am Rand */
  trees: { tree_old: 0.18, tree_young: 0.3, dead_tree: 0.06, tree_giant: 0.05 },
  /** Gras: zusätzliche Büschel je 100 m² (normal + hohes Gras), Grashöhe-Spanne */
  grass: { extra: 90, tall: 25, tallScale: [1.5, 2.3] },

  /** Wegränder: Gras wächst bis `into` m in den Weg hinein; Steine und Wurzeln am/über dem Weg */
  pathEdge: { into: 0.9, tufts: 26, clover: 4, stones: 1.6, rootEvery: [11, 17] },   // tufts/clover/stones je 10 m Weg

  /** Gras weicht Figuren aus: Radius (m) und Stärke */
  push: { radius: 1.1, strength: 0.55, max: 8 },

  /**
   * Schlucht mit Bach (quer durch den Wald): Mittellinie siehe ravineZ() unten (geschwungen).
   * water = halbe Bachbreite, floor = halbe Breite des Grunds, top = Abstand der Kante zur Mitte, depth = Tiefe (m).
   * Der Weg überquert sie auf einem umgestürzten Baum (bridge: halbe Breite der Lauffläche, Höhe).
   */
  ravine: { z: -25, amp: 2.0, freq: 0.09, water: 1.0, floor: 1.7, top: 3.3, depth: 2.3, bridge: { half: 0.62, height: 0.52 } },

  /** Tiere (nicht angreifbar): Anzahl rund um die Figur (wandern mit ihr mit, außer Sicht); flee = Abstand (m), ab dem sie fliehen; fight = Kampf in der Nähe */
  animals: {
    deer: 3, rabbit: 6, squirrel: 4, birdFlocks: 3, birdsPerFlock: [4, 7], butterflies: 10, dragonflies: 5, fish: 6,
    fox: 1, owl: 1,
    flee: { deer: 10, rabbit: 5, squirrel: 4.5, bird: 6.5, fox: 8, owl: 7 }, fight: 15, respawn: [25, 45],
    speed: { rabbitHop: 1.6, rabbitRun: 5.5, squirrelRun: 3, foxWalk: 0.8, foxRun: 6.5 },   // m/s
    flap: 11, glide: 0.35,   // Vögel: Flügelschläge je Sekunde (×2π), Anteil Gleiten
  },

  /** Wind mit Böen: gemeinsam für Gras, Blätter, Moos und Partikel */
  wind: { gustEvery: [7, 15], gustLength: [2.5, 4.5], gustStrength: 1.9, leaves: 34, seeds: 16 },

  /** Geräusche (Lautstärke 0–1, Entfernungen in m) */
  sounds: {
    stream: { vol: 0.32, near: 4, far: 26 },
    birds: { every: [1.6, 4.5], range: 22 },
    gust: 0.22, twig: 0.35, rustle: 0.25, splash: 0.4,
  },
};

/** Mittellinie der Schlucht bei x (zwei überlagerte Bögen → natürlich geschwungen) */
export function ravineZ(R, x) {
  // tilt: schräg durchs Gebiet (Bergbach der Frostzinnen fällt von links oben nach rechts unten)
  return R.z + (R.tilt || 0) * x + Math.sin(x * R.freq) * R.amp + Math.sin(x * R.freq * 2.7 + 1.3) * R.amp * 0.35;
}
