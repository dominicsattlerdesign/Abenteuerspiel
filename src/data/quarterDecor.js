/**
 * Deko je Viertel (Teile aus viertel.glb, blender/build_viertel.py). Plätze werden pro Viertel mit festem
 * Zufallsstartwert verteilt (immer gleich), mit Abstand zu Bauplätzen, Wegen, Türen und anderen Hindernissen.
 *
 * part   = Teil in viertel.glb
 * count  = Anzahl (wird je Grafikstufe über Quality.count(…, 'grass') verringert, „min“ bleibt immer)
 * r      = Platzbedarf (Radius in m)
 * tree   = hoch: kommt in eine Baum-Sammlung (Ausblenden vor der Figur, Bild-Tafeln in der Ferne)
 * colors = Laubfarben (nur Bäume)
 * s      = Größe [min, max]
 */
export const QUARTER_DECOR = {
  waldviertel: [
    { part: 'vt_birch', count: 16, min: 8, r: 1.4, tree: true, s: [0.85, 1.25], colors: [0x9bb05a, 0x8aa04e, 0xa6b864, 0x7f9a4c] },
    { part: 'vt_stump', count: 6, min: 3, r: 0.9 },
    { part: 'vt_ferns', count: 18, min: 8, r: 0.9 },
    { part: 'vt_log_bench', count: 2, min: 1, r: 1.3 },
    { part: 'vt_woodpile', count: 2, min: 1, r: 1.6 },
    { part: 'vt_mushrooms', count: 4, min: 2, r: 0.9 },
    { part: 'vt_birdhouse', count: 3, min: 1, r: 0.5 },
    { part: 'vt_rock_moss', count: 5, min: 2, r: 1.0 },
  ],
  wuestenviertel: [
    { part: 'vt_palm', count: 10, min: 5, r: 1.2, tree: true, s: [0.9, 1.3], colors: [0xffffff] },
    { part: 'vt_sunsail', count: 2, min: 1, r: 2.2 },
    { part: 'vt_jars', count: 6, min: 3, r: 0.9 },
    { part: 'vt_rug_rack', count: 2, min: 1, r: 1.4 },
    { part: 'vt_agave', count: 12, min: 6, r: 0.7 },
    { part: 'vt_sandstones', count: 5, min: 2, r: 1.0 },
    { part: 'vt_lantern_desert', count: 4, min: 2, r: 0.5, nearPath: true },
  ],
  bergviertel: [
    { part: 'vt_pine_snow', count: 16, min: 8, r: 1.3, tree: true, s: [0.85, 1.35], colors: [0xffffff] },
    { part: 'vt_rock_snow', count: 8, min: 4, r: 1.1 },
    { part: 'vt_sled', count: 2, min: 1, r: 1.0 },
    { part: 'vt_cairn', count: 4, min: 2, r: 0.5 },
    { part: 'vt_ski_rack', count: 2, min: 1, r: 1.0 },
  ],
  // Freie Bauplätze: nur etwas Wiese mit Steinen, Stümpfen und Pilzen
  suedviertel: [
    { part: 'vt_rock_moss', count: 3, min: 1, r: 1.0 },
    { part: 'vt_stump', count: 2, min: 1, r: 0.9 },
    { part: 'vt_mushrooms', count: 1, min: 1, r: 0.9 },
  ],
  westviertel: [
    { part: 'vt_rock_moss', count: 3, min: 1, r: 1.0 },
    { part: 'vt_stump', count: 2, min: 1, r: 0.9 },
    { part: 'vt_log_bench', count: 1, min: 1, r: 1.3 },
  ],
};

/** Abstände beim Verteilen (m) */
export const QUARTER_DECOR_GAP = { plot: 1.4, path: 1.1, edge: 1.5, stand: 1.8, tries: 60, seed: 7 };
