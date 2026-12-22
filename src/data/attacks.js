/**
 * Angriffe: Zeiten, Combos und Treffergefühl an einer Stelle.
 *
 * Jeder Schlag hat vier Abschnitte (Sekunden, bei Angriffstempo 100 %):
 *   antic   Ausholen   – Körper dreht weg, Gewicht nach hinten, Waffe hinter den Körper
 *   strike  Schlag     – sehr schnell (2–4 Bilder), Hüfte → Schulter → Arm → Waffe
 *   follow  Nachschwingen – Waffe und Körper schwingen über den Treffpunkt hinaus
 *   recover Zurück     – zurück in die Kampfhaltung
 * Der Treffer zählt in der Mitte von `strike`. Ein Combo-Schlag kann schon nach `follow`
 * weitergehen (die Rückkehr in die Haltung entfällt dann).
 *
 * WICHTIG: Die Blender-Animationen lesen dieselben Zeiten (Block ANIM_TIMING unten,
 * blender/build_human.py). Nach einer Änderung dort: Figuren neu bauen (blender/build_heroes.py).
 */

// ---------------------------------------------------------------------------
//  Treffergefühl je Schlagstärke
// ---------------------------------------------------------------------------
/**
 * hitStop  Angreifer und Gegner frieren kurz ein (Sekunden)
 * shake    Kamerawackeln (0…1, wird in den Optionen noch verringert/abgeschaltet)
 * rumble   Controller-Vibration [Stärke 0…1, Millisekunden]
 * knock    Rückstoß des Gegners (1 = wie bisher)
 * stagger  Gegner taumelt so lange (Sekunden, 0 = nein)
 * launch   Gegner wird hochgeschleudert (Meter/s nach oben)
 * spark    Anzahl Funken · stars = Sternchen · flash = Größe des Metallglanz-Blitzes
 * umpf     zusätzliches tiefes „Umpf“ im Treffergeräusch
 */
export const FEEL = {
  light:    { hitStop: 0.055, shake: 0.10, rumble: [0.30, 70],  knock: 1.0, stagger: 0,    spark: 8,  stars: 1, flash: 0.7 },
  medium:   { hitStop: 0.07,  shake: 0.16, rumble: [0.45, 100], knock: 1.3, stagger: 0.15, spark: 10, stars: 2, flash: 0.85 },
  heavy:    { hitStop: 0.09,  shake: 0.26, rumble: [0.65, 140], knock: 1.8, stagger: 0.3,  spark: 12, stars: 3, flash: 1.0, umpf: true },
  finisher: { hitStop: 0.11,  shake: 0.38, rumble: [0.85, 190], knock: 2.3, stagger: 0.45, spark: 16, stars: 4, flash: 1.2, umpf: true },
  slam:     { hitStop: 0.12,  shake: 0.75, rumble: [1.0, 330],  knock: 2.8, stagger: 0.5,  spark: 10, stars: 4, flash: 1.3, umpf: true, launch: 6 },
  skill:    { hitStop: 0.06,  shake: 0.12, rumble: [0.4, 90],   knock: 1.2, stagger: 0.1,  spark: 10, stars: 1, flash: 0.8 },
  ranged:   { hitStop: 0,     shake: 0.05, rumble: [0.25, 60],  knock: 0.7, stagger: 0,    spark: 7,  stars: 0, flash: 0.5 },
};
/** Treffen mehrere Gegner gleichzeitig, friert das Bild nicht länger als das */
export const HIT_STOP_MAX = 0.13;

/** Kamerawackeln-Stufen in den Optionen (Faktor auf `shake`) */
export const SHAKE_LEVELS = [
  { name: 'aus', k: 0 },
  { name: 'wenig', k: 0.45 },
  { name: 'normal', k: 1 },
];

/** Debug: Zeitlupe 25 % (Taste F7 im Debug-Modus ?debug, Adresse mit ?zeitlupe, oder Schalter im Render-Debug F8) */
export const DEBUG_SLOWMO = 0.25;

/** Waffenspur: halbtransparenter Bogen, gedämpftes Weiß-Gold (legendär: Farbe der Seltenheit) */
export const TRAIL = { color: 0xf4e6c0, legendary: 0xffb347, opacity: 0.55, life: 0.16, lifeWhirl: 0.32 };

// ---------------------------------------------------------------------------
//  Zeiten der Animationen (auch für Blender: muss gültiges JSON bleiben!)
// ---------------------------------------------------------------------------
/* ANIM_TIMING-START */
export const ANIM_TIMING = {
  "Combo_Sword_1":  { "antic": 0.14, "strike": 0.08, "follow": 0.12, "recover": 0.18 },
  "Combo_Sword_2":  { "antic": 0.11, "strike": 0.08, "follow": 0.12, "recover": 0.18 },
  "Combo_Sword_3":  { "antic": 0.24, "strike": 0.08, "follow": 0.20, "recover": 0.30 },
  "Combo_Shield_1": { "antic": 0.14, "strike": 0.08, "follow": 0.12, "recover": 0.18 },
  "Combo_Shield_2": { "antic": 0.11, "strike": 0.08, "follow": 0.12, "recover": 0.18 },
  "Combo_Shield_3": { "antic": 0.22, "strike": 0.08, "follow": 0.22, "recover": 0.30 },
  "Combo_Dual_1":   { "antic": 0.09, "strike": 0.06, "follow": 0.09, "recover": 0.14 },
  "Combo_Dual_2":   { "antic": 0.09, "strike": 0.06, "follow": 0.09, "recover": 0.14 },
  "Combo_Dual_3":   { "antic": 0.09, "strike": 0.06, "follow": 0.09, "recover": 0.14 },
  "Combo_Dual_4":   { "antic": 0.20, "strike": 0.08, "follow": 0.18, "recover": 0.26 },
  "Whirl":          { "antic": 0.14, "strike": 0.60, "follow": 0.10, "recover": 0.16 },
  "Whirl_Dual":     { "antic": 0.14, "strike": 0.60, "follow": 0.10, "recover": 0.16 },
  "Stomp":          { "antic": 0.25, "strike": 0.49, "follow": 0.12, "recover": 0.30 },
  "Attack_Bow":     { "antic": 0.30, "strike": 0.06, "follow": 0.10, "recover": 0.14 },
  "Attack_Bow_Fast":{ "antic": 0.14, "strike": 0.05, "follow": 0.07, "recover": 0.10 },
  "Attack_Staff":   { "antic": 0.20, "strike": 0.07, "follow": 0.11, "recover": 0.16 },
  "Attack_Nature":  { "antic": 0.20, "strike": 0.07, "follow": 0.13, "recover": 0.16 },
  "Combo_Staff_1":  { "antic": 0.13, "strike": 0.06, "follow": 0.10, "recover": 0.14 },
  "Combo_Staff_2":  { "antic": 0.12, "strike": 0.06, "follow": 0.10, "recover": 0.14 },
  "Combo_Staff_3":  { "antic": 0.30, "strike": 0.08, "follow": 0.18, "recover": 0.26 },
  "Combo_Nature_1": { "antic": 0.14, "strike": 0.07, "follow": 0.11, "recover": 0.14 },
  "Combo_Nature_2": { "antic": 0.12, "strike": 0.07, "follow": 0.11, "recover": 0.14 },
  "Combo_Nature_3": { "antic": 0.26, "strike": 0.08, "follow": 0.18, "recover": 0.26 },
  "Combo_Bow_1":    { "antic": 0.20, "strike": 0.05, "follow": 0.08, "recover": 0.10 },
  "Combo_Bow_2":    { "antic": 0.14, "strike": 0.05, "follow": 0.08, "recover": 0.10 },
  "Combo_Bow_3":    { "antic": 0.36, "strike": 0.06, "follow": 0.16, "recover": 0.22 },
  "Cast_Fireball":  { "antic": 0.40, "strike": 0.07, "follow": 0.16, "recover": 0.20 },
  "Cast_Slam":      { "antic": 0.24, "strike": 0.08, "follow": 0.18, "recover": 0.22 },
  "Cast_Hand":      { "antic": 0.18, "strike": 0.06, "follow": 0.22, "recover": 0.16 },
  "Cast_Raise":     { "antic": 0.22, "strike": 0.08, "follow": 0.20, "recover": 0.20 },
  "Cast_Bark":      { "antic": 0.22, "strike": 0.08, "follow": 0.16, "recover": 0.20 },
  "Bow_Charge":     { "antic": 0.30, "strike": 0.06, "follow": 0.16, "recover": 0.20 },
  "Bow_Sky":        { "antic": 0.26, "strike": 0.06, "follow": 0.16, "recover": 0.20 },
  "Bow_Volley":     { "antic": 0.24, "strike": 0.06, "follow": 0.18, "recover": 0.18 },
  "Bow_Leap":       { "antic": 0.12, "strike": 0.30, "follow": 0.10, "recover": 0.16 }
};
/* ANIM_TIMING-END */

/** Gesamtdauer und Trefferzeitpunkt (0…1) einer Animation */
export function timingOf(clip) {
  const t = ANIM_TIMING[clip];
  const total = t.antic + t.strike + t.follow + t.recover;
  return { ...t, total, hitAt: (t.antic + t.strike * 0.5) / total, chainAt: (t.antic + t.strike + t.follow) / total };
}

// ---------------------------------------------------------------------------
//  Nahkampf-Combos
// ---------------------------------------------------------------------------
/**
 * window   so lange nach einem Schlag darf der nächste kommen (großzügig; danach beginnt die Combo neu)
 * tempo    1 = Zeiten wie oben, < 1 = langsamer (schwere Waffen)
 * mobile   Angriff im Laufen: Oberkörper greift an, Beine laufen weiter (Tempo-Faktor beim Laufen; fehlt = fast stehen)
 * steps    die Schläge der Reihe nach:
 *   clip     Animation (Sword/Shield/Dual wird je nach Ausrüstung eingesetzt, siehe `set`)
 *   dmg      Schadensfaktor auf den Standardangriff · range/arc Reichweite und Breite (Bogenmaß, halber Winkel)
 *   step     Ausfallschritt nach vorn (Meter, während des Schlags)
 *   feel     Schlagstärke (FEEL oben) · hand R/L/X (beidhändig: X = beide)
 *   ring     Staubring am Boden · bash = zusätzlicher Schildstoß
 *   Fernkampf/Zauber: from (tip = Stabspitze, handL = freie Hand), type/range/arc/explode/pierce/speed/size
 *            überschreiben den Standardangriff; element/effectChance siehe elements.js; fx = eigener Effekt (ClassFx.js)
 */
export const COMBOS = {
  sword: {
    window: 0.6, tempo: 1,
    steps: [
      { clip: 1, dmg: 1.0, range: 2.1, arc: 1.25, step: 0.35, feel: 'light' },   // schräg von rechts oben nach links unten
      { clip: 2, dmg: 1.0, range: 2.2, arc: 1.45, step: 0.3, feel: 'medium' },   // waagerechter Rückhandschlag
      { clip: 3, dmg: 1.8, range: 2.7, arc: 1.9, step: 0.55, feel: 'finisher', ring: true, bash: true }, // Überkopf mit beiden Händen
    ],
  },
  // Axt und Streitkolben: schwerer, langsamer, mehr Wucht
  heavy: {
    window: 0.7, tempo: 0.78,
    steps: [
      { clip: 1, dmg: 1.3, range: 2.2, arc: 1.3, step: 0.4, feel: 'medium' },
      { clip: 2, dmg: 1.3, range: 2.3, arc: 1.5, step: 0.35, feel: 'heavy' },
      { clip: 3, dmg: 2.3, range: 2.9, arc: 2.0, step: 0.6, feel: 'finisher', ring: true, bash: true },
    ],
  },
  // Zwei Waffen: vier schnelle Schläge abwechselnd, zum Schluss Kreuzschlag
  dual: {
    window: 0.55, tempo: 1,
    steps: [
      { clip: 1, dmg: 0.85, range: 2.0, arc: 1.2, step: 0.25, feel: 'light', hand: 'R' },
      { clip: 2, dmg: 0.85, range: 2.0, arc: 1.2, step: 0.25, feel: 'light', hand: 'L' },
      { clip: 3, dmg: 0.85, range: 2.0, arc: 1.2, step: 0.25, feel: 'light', hand: 'R' },
      { clip: 4, dmg: 1.7, range: 2.5, arc: 1.7, step: 0.45, feel: 'finisher', hand: 'X', ring: true },
    ],
  },
  // Bogen: 1 und 2 schnelle Schüsse (Pfeil aus dem Köcher, spannen, loslassen),
  // 3 voll gespannt und zurückgelehnt: starker Durchschuss durch mehrere Gegner
  bow: {
    mobile: 0.7, window: 0.55, tempo: 1,
    steps: [
      { clip: 'Combo_Bow_1', dmg: 1.0, feel: 'ranged' },
      { clip: 'Combo_Bow_2', dmg: 1.0, feel: 'ranged' },
      { clip: 'Combo_Bow_3', dmg: 2.0, feel: 'heavy', pierce: true, speed: 34, size: 0.24, fx: 'powerShot' },
    ],
  },
  // Zauberstab: Bolzen aus der Stabspitze, zweiter Bolzen aus der freien Hand,
  // Abschluss: große Magiekugel, die beim Aufprall im Ring explodiert
  staff: {
    mobile: 0.7, window: 0.6, tempo: 1,
    steps: [
      { clip: 'Combo_Staff_1', dmg: 1.0, feel: 'light', from: 'tip' },
      { clip: 'Combo_Staff_2', dmg: 1.0, feel: 'light', from: 'handL' },
      { clip: 'Combo_Staff_3', dmg: 2.0, feel: 'finisher', from: 'tip', size: 0.55, speed: 11, explode: 2.4, fx: 'orb' },
    ],
  },
  // Naturstab: Rankenpeitsche rechts, Rankenhieb links, Abschluss: Dornen brechen im Halbkreis aus dem Boden
  nature: {
    mobile: 0.7, window: 0.6, tempo: 1,
    steps: [
      { clip: 'Combo_Nature_1', dmg: 1.1, feel: 'medium', type: 'melee', range: 4.3, arc: 0.85, fx: 'whipR', element: 'nature', effectChance: 15 },
      { clip: 'Combo_Nature_2', dmg: 1.1, feel: 'medium', type: 'melee', range: 4.3, arc: 0.85, fx: 'whipL', element: 'nature', effectChance: 15 },
      { clip: 'Combo_Nature_3', dmg: 2.0, feel: 'finisher', type: 'melee', range: 4.2, arc: 1.65, fx: 'thorns', element: 'nature', effectChance: 60 },
    ],
  },
};

// ---------------------------------------------------------------------------
//  Besondere Fähigkeiten
// ---------------------------------------------------------------------------
/**
 * Wirbelschlag: mehrere schnelle Drehungen, Oberkörper nach vorn geneigt.
 *   spins   Anzahl Drehungen (je Drehung ein Treffer mit dmgPerSpin des Schadens)
 *   push    Gegner werden leicht weggeschoben
 */
export const WHIRL = { clip: 'Whirl', spins: 3, dmgPerSpin: 0.45, push: 1.4, feel: 'skill', moveSpeed: 0.55 };

/**
 * Bodenstampfen als Sprungangriff.
 *   Ausholen (antic) → Sprung (rise, mit kurzer Zeitlupe am höchsten Punkt) → Absturz (fall)
 *   → Aufprall (Pose bleibt `impactHold`) → Zurück (recover). Zeiten in Sekunden.
 *   height    Sprunghöhe (Meter) · reach  maximale Sprungweite zum Ziel · hop  Sprungweite ohne Ziel
 *   apexSlow  Zeitlupe am höchsten Punkt: Tempo und Dauer (Spielzeit)
 *   chunks    Erdbrocken · cracks  Bodenrisse (Sekunden sichtbar)
 */
export const STOMP = {
  clip: 'Stomp',
  antic: 0.25, rise: 0.3, apex: 0.07, fall: 0.12, impactHold: 0.12, recover: 0.3,
  height: 2.5, reach: 5.5, hop: 3, landBefore: 0.7,
  apexSlow: { scale: 0.3 },
  chunks: 14, cracks: 2.6, feel: 'slam',
};
