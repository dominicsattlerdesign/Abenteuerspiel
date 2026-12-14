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
  dodgeSpeed: 16,        // Geschwindigkeit der Ausweichrolle
  dodgeDuration: 0.28,   // Sekunden (währenddessen unverwundbar)
  dodgeCooldown: 0.6,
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

export const WORLD = {
  size: 80,              // Kantenlänge der Testwiese
  trees: 70,
  pines: 35,
  bushes: 45,
  flowers: 260,
  grass: 1800,
  rocks: 25,
  fireflies: 120,
};

export const INPUT = {
  stickDeadzone: 0.2,
};

/** Was passiert, wenn die Figur ohnmächtig wird */
export const FAINT = {
  duration: 2.8,         // Sekunden bis zum Aufwachen
};
