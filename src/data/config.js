/**
 * Zentrale Spielwerte für Phase 1 (Bewegung, Kamera, Welt).
 * Hier kann man Werte bequem anpassen, ohne Code zu ändern.
 */
export const PLAYER = {
  moveSpeed: 6,          // Einheiten pro Sekunde
  turnSpeed: 12,         // wie schnell sich die Figur zur Laufrichtung dreht
  dodgeSpeed: 16,        // Geschwindigkeit der Ausweichrolle
  dodgeDuration: 0.28,   // Sekunden
  dodgeCooldown: 0.6,    // Sekunden
};

export const CAMERA = {
  // Leicht schräge Top-Down-Ansicht (wie in klassischen Action-RPGs)
  offset: { x: 0, y: 16, z: 13 },
  fov: 45,
  followLerp: 6,         // Weichheit der Kamera-Verfolgung
};

export const WORLD = {
  size: 80,              // Kantenlänge der Testwiese
  trees: 60,
  flowers: 220,
  rocks: 25,
};

export const INPUT = {
  stickDeadzone: 0.2,
};
