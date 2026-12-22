/**
 * Gegnergruppen (Schritt 10, B6): Gruppen verteilen sich und umzingeln die Figur,
 * Fernkämpfer halten Abstand und weichen seitlich aus, Nahkämpfer drängen nach vorne,
 * Elite-Gegner stärken ihre Gruppe mit einer sichtbaren Aura.
 * Die Menge der Gegner bleibt gleich (Lager & Größen: src/data/spawns.js, src/data/glutsand.js;
 * höchstens SPAWNS.maxAttackers greifen gleichzeitig an).
 */
export const GROUPS = {
  /** Wer mitmacht (KI-Art aus enemies.js). Schattenwölfe (Rudel-Kreis), Schlange und Geier haben eigene Taktik. */
  kinds: { melee: ['melee', 'leap', 'burrow', 'yeti', 'bear', 'shard'], ranged: ['ranged', 'cactus'] },
  /** Umzingeln: Nahkämpfer laufen nicht alle direkt auf die Figur zu, sondern auf freie Plätze rundherum */
  surround: {
    /** nur in dieser Entfernung zur Figur (Meter) – weiter weg wird einfach herangelaufen */
    range: 10,
    /** Abstand des Platzes zur Figur (× Angriffsreichweite) */
    ring: 0.9,
    /** wie stark zum Platz gelenkt wird (0 = gar nicht, 1 = nur zum Platz) */
    steer: 0.85,
  },
  /** Nahkämpfer drängen nach vorne: etwas schneller, wenn sie in der Gruppe angreifen (Faktor) */
  press: 1.12,
  /** Fernkämpfer: im Wunschabstand seitlich wandern (× Tempo) und sich auf diesen Winkel verteilen (Bogenmaß) */
  ranged: { strafe: 0.38, spread: 0.85, switchEvery: [2.2, 4] },
  /** Elite-Aura: Gruppenmitglieder in diesem Radius werden stärker und schneller */
  aura: { radius: 8, damage: 0.2, speed: 0.12, color: 0xffc04a,
    /** Deckkraft: großer Ring (Reichweite der Aura, ganz dezent) und kleiner heller Ring direkt um den Elite-Gegner */
    ring: 0.1, halo: 0.75 },
};
