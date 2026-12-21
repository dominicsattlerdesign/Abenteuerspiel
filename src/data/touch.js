/**
 * Touch-Steuerung: Größen und Standard-Plätze der Bildschirm-Tasten (CSS-Pixel, wie auf dem Gerät gemessen).
 * Plätze zählen von der unteren rechten Ecke (r = Abstand der Tastenmitte vom rechten Rand, b = vom unteren Rand).
 * Bei „Linkshänder“ wird alles gespiegelt. Der Layout-Editor speichert Abweichungen in den Optionen.
 */

export const TOUCH = {
  minSize: 48,           // kleinste Taste (Richtwert 48–56 px)
  bigScreen: { minSide: 600, scale: 1.3 }, // Tablet: alle Tasten und Abstände etwas größer
  maxScale: 1.8,         // größte Vergrößerung im Editor
  stick: {
    radius: 62,          // Ring
    knob: 30,            // Knopf
    deadzone: 0.14,      // Anteil des Radius ohne Wirkung
    rest: { l: 130, b: 120 }, // wo der Stick in Ruhe angedeutet wird
    topLimit: 0.22,      // oberer Bildschirmteil startet keinen Stick (dort liegen Menütasten)
  },
  aim: {
    dragStart: 22,       // ab so vielen Pixeln Ziehen wird gezielt statt automatisch
    cancelRadius: 0.75,  // zurück auf die Taste (× Tastengröße) = abbrechen
    lineLength: 6,       // Länge der Zielanzeige am Boden (Meter)
  },
  opacitySteps: [0.45, 0.6, 0.75, 0.85, 1],
  /** Spielaktionen mit Bildschirm-Taste. kind: hold = halten möglich, skill = tippen oder ziehen zum Zielen */
  buttons: {
    attack:       { r: 92,  b: 84,  size: 100, kind: 'hold' },
    skill1:       { r: 222, b: 80,  size: 62,  kind: 'skill' },
    skill2:       { r: 205, b: 148, size: 62,  kind: 'skill' },
    skill3:       { r: 156, b: 198, size: 62,  kind: 'skill' },
    dodge:        { r: 90,  b: 216, size: 60,  kind: 'hold', icon: '💨' },
    potionHealth: { r: 302, b: 40,  size: 50,  kind: 'hold', icon: '🧪' },
    potionMana:   { r: 360, b: 40,  size: 50,  kind: 'hold', icon: '🫙' },
    interact:     { r: 300, b: 124, size: 66,  kind: 'hold' },
  },
  /** kleine Tasten oben (von rechts nach links) */
  top: {
    size: 48, gap: 8, top: 10, right: 10,
    items: [
      { action: 'pause', icon: '⏸️', label: 'Pause' },
      { action: 'map', icon: '🗺️', label: 'Karte' },
      { action: 'questlog', icon: '📜', label: 'Aufträge' },
      { action: 'skilltree', icon: '🌟', label: 'Fertigkeiten' },
      { action: 'inventory', icon: '🎒', label: 'Rucksack' },
    ],
  },
  /** Symbol der Kontext-Taste nach dem Hinweistext (erster Treffer gilt) */
  interactIcons: [
    [/halten/, '✋'], [/Sprechen/, '💬'], [/Betreten|Hinausgehen/, '🚪'], [/Öffnen/, '🧰'],
    [/Aufheben/, '✋'], [/Wegstein|Weltkarte|Reisen/, '🗺️'], [/Auftragstafel/, '📋'], [/./, '👆'],
  ],
  lootTapRadius: 56,     // Beute direkt antippen: so nah (px) am Gegenstand auf dem Bildschirm
};
