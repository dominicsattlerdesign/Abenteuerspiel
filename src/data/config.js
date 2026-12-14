/**
 * Zentrale Spielwerte (Bewegung, Kampf, Kamera, Welt).
 * Hier kann man Werte bequem anpassen, ohne die Spiellogik zu ändern.
 */
export const PLAYER = {
  // Bewegung
  moveSpeed: 6,          // Einheiten pro Sekunde
  turnSpeed: 14,         // wie schnell sich die Figur dreht
  dodgeSpeed: 16,        // Geschwindigkeit der Ausweichrolle
  dodgeDuration: 0.28,   // Sekunden (währenddessen unverwundbar)
  dodgeCooldown: 0.6,

  // Werte
  maxHealth: 100,
  maxMana: 60,
  manaRegen: 3,          // Mana pro Sekunde
  healthRegen: 0.5,      // Leben pro Sekunde (ganz langsam)
  hurtInvulnerable: 0.5, // kurze Schonzeit nach einem Treffer

  // Standardangriff
  attackDamage: [8, 12], // Schaden von–bis
  attackRange: 2.1,
  attackArc: 1.4,        // halber Winkel des Schlags (Radiant) vor der Figur
  attackDuration: 0.32,  // Dauer der Animation
  critChance: 0.1,
  critMultiplier: 1.6,

  // Auto-Zielerkennung: Figur dreht sich zum nächsten Gegner in diesem Radius
  autoTargetRange: 7,

  // Startvorräte Tränke
  potions: { health: 3, mana: 3 },
};

/** Fähigkeiten (in Phase 3 bekommt jede Klasse eigene) */
export const SKILLS = {
  whirl: { name: 'Wirbelschlag', manaCost: 20, damage: [14, 20], range: 2.8, duration: 0.45 },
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
