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

/**
 * Gedämpfte, erdige Farben für Waffen, Rüstungen und Gegenstände (siehe ART_STYLE.md, „Gegenstände“).
 * Etwa 30–40 % weniger gesättigt als die Welt-Palette: natürliche Materialien statt Signalfarben.
 * Die Blender-Skripte (build_weapons.py, build_armor.py) benutzen dieselben Namen und Werte.
 */
export const ITEM_PALETTE = {
  // --- Leder ---
  leatherSaddle:   0x8a5a36, // Sattelbraun
  leatherNut:      0x6b4630, // Nussbraun
  leatherChestnut: 0x4a2f22, // dunkles Kastanienbraun
  // --- Holz ---
  woodOak:         0xa27a4e, // Eiche
  woodWalnut:      0x5e4030, // Walnuss
  woodWeathered:   0x7d7064, // verwittertes Graubraun
  // --- Stoff ---
  linen:           0xd8ccb0, // Leinen-Beige
  wool:            0x8c877e, // Wollgrau
  moss:            0x66784a, // Moosgrün, gedämpft
  wine:            0x7e3a3a, // Weinrot, gedämpft
  dove:            0x5f7690, // Taubenblau, gedämpft
  // --- Metall ---
  iron:            0x5f5a55, // Eisen (warmes Dunkelgrau)
  steel:           0xa9aeb2, // Stahl (helles Grau)
  bronze:          0x9a6a3c, // Bronze
  brass:           0xb39350, // Messing
  oldGold:         0xb8933e, // altes Gold
  // --- Akzente (sparsam) ---
  gemBlue:         0x5c7fa3, // Edelstein / Kristall, gedämpftes Blau
  amber:           0xc28a3a, // Bernstein
  runeGlow:        0xe0a85a, // warm leuchtende Runen
  furLight:        0xcbbca3, // heller Pelz
  furDark:         0x6e5a48, // dunkler Pelz
  hemp:            0xb7a27a, // Hanfsehne, Kordel
  feather:         0xd9cfbd, // Federn in Naturfarben
  mossDark:        0x4c5a38, // dunkles Moos, Blätter im Schatten
  blossom:         0xc08a90, // gedämpftes Rosenrot (Blüten)
  night:           0x3c4459, // Nachtblau (Sternenrobe)
  plum:            0x5a3e55, // Pflaumen-Samt
};
