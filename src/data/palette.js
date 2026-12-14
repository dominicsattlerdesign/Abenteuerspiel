/**
 * Die feste Farbpalette des Spiels (siehe ART_STYLE.md).
 * Alle Materialien – im Spiel wie in den Blender-Modellen – nehmen ihre Farben von hier.
 * Regeln: warm und gesättigt, kein reines Grau, kein reines Schwarz.
 * Schatten sind nie grau, sondern kühles Blau-Lila (kommt vom Himmelslicht).
 */
export const PALETTE = {
  // --- Himmel & Licht ---
  skyTop:      0x4f9fe0, // Himmel oben
  skyHorizon:  0xbfe6f0, // Horizont / Nebel
  sunlight:    0xffd49a, // späte Nachmittagssonne (warmes Gelb-Orange)
  skyFill:     0x9cc4ff, // bläuliches Himmelslicht (Fill-Light)

  // --- Natur ---
  grassLight:  0x9bd255, // sonniges Gras
  grass:       0x62b043, // Gras
  grassDark:   0x3d8a45, // schattiges Gras, Moos
  leaf:        0x47a64a, // Laub
  leafWarm:    0xe7a33c, // Herbstlaub, Akzente
  dirt:        0xd0a062, // Erdweg
  dirtDark:    0x9b6a3e, // feuchte Erde, Ränder
  water:       0x4ec6e6, // Bach
  waterDeep:   0x2a86c2, // tiefes Wasser

  // --- Baustoffe ---
  stone:       0xd3c2a6, // warmer Sandstein, Pflaster
  stoneDark:   0x95817a, // Steinfugen, Felsen (warmes Graubraun, kein Grau)
  wood:        0xb5733e, // Holz
  woodDark:    0x6e4126, // Balken, Fachwerk
  plaster:     0xf8e7c4, // Putz (Creme)
  plasterPink: 0xf3c6b2, // Putz (Rosé)

  // --- Dächer ---
  roofRed:     0xd4553f,
  roofBlue:    0x4b7fcb,
  roofPurple:  0x8b5cc6,
  roofGreen:   0x4f9d5a,
  roofOrange:  0xe8903a,

  // --- Akzente ---
  gold:        0xf7c548, // Gold, Laternen, Funkeln
  glow:        0xffc86e, // leuchtende Fenster und Laternen
  ember:       0xff7a3a, // Glut in Esse und Feuerstellen
  pink:        0xff7fae, // Blüten, Stoffe
  cream:       0xfff6e6, // „Weiß“ (nie reines Weiß)
  ink:         0x2b1d36, // „Schwarz“: Konturen, Augen (dunkles Lila)
};

/** Kontur-Farbe und -Breite (Meter) für Figuren und wichtige Objekte */
export const OUTLINE = { color: PALETTE.ink, width: 0.035 };
