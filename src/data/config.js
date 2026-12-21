/**
 * Zentrale Spielwerte (Bewegung, Kampf, Kamera, Welt).
 * Hier kann man Werte bequem anpassen, ohne die Spiellogik zu ändern.
 */
/**
 * Allgemeine Werte der Spielfigur. Klassenwerte (Leben, Mana, Tempo, Schaden,
 * Fähigkeiten) stehen in src/data/classes.js.
 */
export const PLAYER = {
  turnSpeed: 14,         // wie schnell sich die Figur dreht
  // Ausweichen: schneller Schritt in Stick-Richtung (ohne Richtung: kurz nach hinten, weg vom Gegner)
  dodge: {
    distance: 3.6,       // Meter
    backDistance: 2.4,   // Meter beim Schritt nach hinten ohne Stick-Richtung
    time: 0.22,          // Sekunden für den Schritt
    recover: 0.12,       // kurzes Abfangen danach (Laufen und Angreifen gehen schon wieder)
    safe: 0.2,           // Sekunden unverwundbar
    charges: 2,          // Ladungen
    recharge: 1.5,       // Sekunden je Ladung (eine nach der anderen)
  },
  hurtInvulnerable: 0.5, // kurze Schonzeit nach einem Treffer
  critChance: 0.1,       // Standard-Krit-Chance (Klassen können sie überschreiben)
  critMultiplier: 1.6,
  potions: { health: 3, mana: 3 }, // Startvorräte
};

export const POTIONS = {
  health: { name: 'Lebenstrank', restore: 45 },
  mana: { name: 'Manatrank', restore: 40 },
};

export const CAMERA = {
  // Leicht schräge Top-Down-Ansicht
  offset: { x: 0, y: 15, z: 12 },
  fov: 45,
  followLerp: 6,         // Weichheit der Kamera-Verfolgung
};

export { INPUT } from './input.js'; // Eingabe-Werte: src/data/input.js

/** Was passiert, wenn die Figur ohnmächtig wird */
export const FAINT = {
  duration: 3.6,         // Sekunden bis zum Aufwachen (Sterne, langsam dunkel)
};
