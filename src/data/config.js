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

/**
 * Durchsicht (src/systems/SeeThrough.js): was zwischen Kamera und Figur steht, wird rund um die Figur
 * weich ausgeblendet (feines Raster).
 */
export const SEE_THROUGH = {
  radius: 1.5,          // Radius des Durchsicht-Kreises um die Figur (Meter, wird mit der Entfernung kleiner)
  minRadiusPx: 70,      // mindestens so groß (Pixel bei 720 px Bildhöhe)
  aspect: 1.35,         // Ellipse: so viel höher als breit (Figur ist hoch)
  centerHeight: 0.95,   // Mitte des Kreises über den Füßen (Meter)
  margin: 0.9,          // nur ausblenden, was mindestens so viel näher an der Kamera ist als die Figur (Meter)
  minHeight: 0.4,       // nur oberhalb Füße + so viel (Boden, Gras und Blumen davor bleiben)
  maxFade: 0.96,        // höchstens so viel ausblenden (Rest bleibt als zarter Umriss sichtbar)
};

/**
 * Charaktererstellung als Porträt: Kamera auf Augenhöhe, Figur groß und ganz im Bild (rechts neben dem Menü),
 * eigenes Licht (warmes Hauptlicht vorne seitlich, kühles Kantenlicht von hinten), Hintergrund unscharf.
 */
export const CREATION_PORTRAIT = {
  camera: { x: 0.6, y: 1.5, z: 4.5 },     // Kamera relativ zur Figur (z = nach vorn)
  look: { x: 0, y: 1.1, z: 0 },           // Blickpunkt relativ zur Figur (etwa Hüfthöhe der 2,3 m großen Figur)
  screenX: 0.62,                          // Figur steht bei 60 % der Bildbreite (links ist das Menü)
  fov: 40,
  key: { color: 0xffe2b8, intensity: 9, x: -1.6, y: 2.2, z: 2.0, distance: 9 },    // Hauptlicht
  rim: { color: 0xa9c4ff, intensity: 7, x: 1.2, y: 2.3, z: -1.8, distance: 8 },    // Kantenlicht
  blur: { aperture: 0.006, maxblur: 0.009 },   // Tiefenunschärfe (nur Stufen mit Nachbearbeitung)
  turn: { amount: 0.55, speed: 0.45 },    // leichtes Hin- und Herdrehen der Figur (Bogenmaß, Tempo)
  // Nahansicht aufs Gesicht (zoom = 1): Kamera und Blickpunkt relativ zur Figur, engeres Bildfeld
  face: { camera: { x: 0.2, y: 2.04, z: 1.7 }, look: { x: 0, y: 2.0, z: 0 }, fov: 30, turn: 0.25, near: 0.1 },
};

/** Charaktererstellung: Drehen und Zoomen der Vorschau */
export const CREATION_VIEW = {
  dragSpeed: 0.009,     // Bogenmaß pro Pixel Ziehen
  stickSpeed: 2.6,      // Bogenmaß pro Sekunde mit dem rechten Stick
  zoomSpeed: 4,         // wie schnell die Kamera zur Nahansicht fährt
  idleTurnPause: 3,     // nach eigenem Drehen so lange (s) kein automatisches Hin- und Herdrehen
};
