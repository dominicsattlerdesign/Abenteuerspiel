/**
 * Truhen: wie viele es pro Gebiet gibt, wo sie stehen und welche Regeln beim Aufstellen gelten.
 * Inhalt der Truhen (Gold, Gegenstände, Seltenheit): src/data/loot.js → CHEST_LOOT / RARITY_CHANCE.
 *
 * Truhen stehen NUR an festen, sinnvollen Orten (keine Zufallsverteilung):
 * an Stimmungsorten (Hütte, Mühle, Turm, Ruine, Steinkreis), an Lagerplätzen der Gegner,
 * am Ende von Nebenwegen und hinter versteckten Durchgängen.
 *
 * Jede Truhe hat eine feste id. Geöffnete Truhen werden im Spielstand gemerkt (quest.openedChests)
 * und bleiben offen – auch nach dem Neuladen des Gebiets.
 */

/** Soll-Anzahl je Gebiet (wird beim Laden geprüft; Abweichungen landen in der Konsole) */
export const CHEST_COUNT = {
  forest: { wood: [5, 6], silver: [2, 2], gold: [1, 1] },
};

/** Regeln der Platzierungsprüfung (Loot.placeChests) */
export const CHEST_RULES = {
  minSpacing: 15,       // Meter zwischen zwei Truhen
  clearance: 0.55,      // so viel Platz braucht eine Truhe zu Hindernissen (Kisten, Felsen, Wänden, Büschen)
  maxGroundGap: 0.3,    // weiter weg vom Boden (Raycast) = schwebend oder versunken → Fehler
};

/**
 * Funkelwald. x/z in Metern (Weg siehe forestPathX in forest.js).
 *   at: 'landmark:lm_turm' = Truhe kommt aus der Markierung fx_chest im Stimmungsort (Wachturm-Absatz)
 *   level: Gegenstandslevel (= Gegnerlevel der Gegend, forest.js; Goldtruhe +1)
 *   passage: Punkte eines schmalen, versteckten Durchgangs zur Truhe (dort wachsen keine Bäume)
 */
export const FOREST_CHESTS = [
  { id: 'f_huette',     type: 'wood',   x: 6.2,   z: -12.2, level: 2, where: 'Holzfällerhütte' },
  { id: 'f_muehle',     type: 'wood',   x: 11.2,  z: -55.5, level: 3, where: 'Alte Wassermühle' },
  { id: 'f_lager_pilz', type: 'wood',   x: -11.6, z: -74.5, level: 3, where: 'Lagerplatz im Pilzhain' },
  { id: 'f_turm',       type: 'silver', at: 'landmark:lm_turm',          level: 4, where: 'Wachturm (oben auf dem Absatz)' },
  { id: 'f_versteck',   type: 'gold',   x: -19.5, z: -101,  level: 4, where: 'Hinter dem Dornengestrüpp (versteckter Durchgang)',
    passage: [[7, -104.2], [2.5, -104], [-4, -103.5], [-10, -102.5], [-15, -101.5]] },
  { id: 'f_lager_dorn', type: 'wood',   x: 19,    z: -113,  level: 4, where: 'Lagerplatz im Dornendickicht' },
  { id: 'f_ruine',      type: 'silver', at: 'landmark:lm_ruine',         level: 5, where: 'Kapellenruine (vor dem Altar)' },
  { id: 'f_nebenweg',   type: 'wood',   x: -19,   z: -158,  level: 5, where: 'Ende des Nebenwegs am Spinnenweg',
    passage: [[-13.5, -157], [-16, -157.5]] },
  { id: 'f_steinkreis', type: 'wood',   x: 3,     z: -179.5, level: 6, where: 'Alter Steinkreis' },
];

/** Freiflächen um die Truhen und entlang der Durchgänge (keine Bäume/Büsche) – für forestClearings() */
export function chestClearings(list = FOREST_CHESTS) {
  const out = [];
  for (const c of list) {
    if (c.x === undefined) continue;
    out.push({ x: c.x, z: c.z, r: 2.4 });
    for (const [x, z] of c.passage || []) out.push({ x, z, r: 1.7 });
  }
  return out;
}
