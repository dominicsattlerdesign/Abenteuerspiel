/**
 * Die feste Farbpalette des Spiels (siehe ART_STYLE.md).
 * Alle Materialien – im Spiel wie in den Blender-Modellen – nehmen ihre Farben von hier.
 * Regeln: gedämpft und erdig (Oliv, Moos, Braun, Ziegel, Schiefer), warm, kein reines Grau, kein reines Schwarz.
 * Klar und kräftig bleiben nur Dinge, die man lesen muss: Leben/Mana, Seltenheiten, Questsymbole, Boss-Warnungen.
 * Schatten sind nie grau, sondern kühles Blau-Lila (kommt vom Himmelslicht).
 */
export const PALETTE = {
  // --- Himmel & Licht ---
  skyTop:      0x84a8c2, // Himmel oben
  skyHorizon:  0xd9d8c4, // Horizont / Nebel
  sunlight:    0xf4d2a0, // späte Nachmittagssonne (warmes Gelb-Orange)
  skyFill:     0xa9b6c8, // bläuliches Himmelslicht (Fill-Light)

  // --- Natur ---
  grassLight:  0x98ae5e, // sonniges Gras
  grass:       0x6b8b46, // Gras
  grassDark:   0x4b663c, // schattiges Gras, Moos
  leaf:        0x5b7a42, // Laub
  leafWarm:    0xc08a46, // Herbstlaub, Akzente
  dirt:        0xa8845c, // Erdweg
  dirtDark:    0x7a5a3a, // feuchte Erde, Ränder
  water:       0x5f9a9c, // Bach
  waterDeep:   0x3d6e7a, // tiefes Wasser

  // --- Baustoffe ---
  stone:       0xbdb098, // warmer Sandstein, Pflaster
  stoneDark:   0x7f746a, // Steinfugen, Felsen (warmes Graubraun, kein Grau)
  wood:        0x8f6c4c, // Holz
  woodDark:    0x5b4334, // Balken, Fachwerk
  plaster:     0xe4d9c0, // Putz (Creme)
  plasterPink: 0xd8bfad, // Putz (Rosé)

  // --- Dächer ---
  roofRed:     0xa25a46,
  roofBlue:    0x58677a,
  roofPurple:  0x6d5b70,
  roofGreen:   0x5d7358,
  roofOrange:  0xb5763f,

  // --- Akzente ---
  gold:        0xd6af58, // Gold, Laternen, Funkeln
  glow:        0xffc86e, // leuchtende Fenster und Laternen
  ember:       0xff7a3a, // Glut in Esse und Feuerstellen
  pink:        0xc4868e, // Blüten, Stoffe
  cream:       0xf0e8d6, // „Weiß“ (nie reines Weiß)
  ink:         0x2b1d36, // „Schwarz“: Konturen, Augen (dunkles Lila)

  // --- Tierfreund Waldwolf (Druidin): hell, edel, klar als Verbündeter erkennbar ---
  wolfFur:     0xddd5c4, // helles Fell
  wolfShade:   0xb3a894, // Rücken, Ohren, Schweifspitze
  wolfMuzzle:  0xf0ead8, // Schnauze, Brust
  wolfNose:    0x3a302a,
  leafAlly:    0xa8d870, // leuchtende Blätter-Markierung (Material glowLeafAlly)

  // --- Leuchtfarben der Gegner (Material „glowX“ → Farbe „x“; blender/build_enemies.py, build_shadowwolf.py) ---
  shadowEye:   0xc9a8ff, // Schattenwolf: blassviolette Augen ohne Pupille
  ember:       0xff5a2a, // Rudelführer: glutrote Augen und Risse
  spore:       0xffa83a, // Grummelpilz: glimmende Sporen
  shroomEye:   0xffd050, // Grummelpilz: Augen
  spiderEye:   0xff5320, // Spinnchen: Bernstein-rote Augen (wie die Königin)
  spiderMark:  0xe0602a, // Spinnchen (Elite): leuchtendes Muster
  seed:        0xd8ff7a, // Dornpuste: Samenspitzen
  plantEye:    0xeaff6a, // Dornpuste: Augen
  snailEye:    0xd8f070, // Panzerschnecke: Augen
  crystal:     0x6ad8ff, // Panzerschnecke (Elite): Kristalle und Ader

  // --- Glutsand-Weiten (blender/build_glutsand.py): warme, sonnengebleichte Wüstentöne ---
  sand:        0xe2c594, // heller Sand
  sandDark:    0xc59f6c, // Sand im Schatten, Dünenkämme
  sandstone:   0xd2a06c, // Sandstein (Ruinen, Obelisken)
  sandstoneLight: 0xe8c896,
  sandstoneDark:  0xa8744c,
  mesaRed:     0xb8664a, // Tafelberge: rote Schichten
  mesaBand:    0xd88f5e, // Tafelberge: helle Bänder
  mesaDark:    0x8a4e3c,
  cactus:      0x6f8f4c,
  cactusDark:  0x4f6c3e,
  cactusLight: 0x93ac62,
  cactusFlower: 0xe0708a,
  palmTrunk:   0x8f6e4a,
  palmLeaf:    0x6c9a4a,
  dryGrass:    0xc8b072,
  dryBush:     0x9a8456,
  adobe:       0xd9b88c, // Lehmwände des Handelspostens
  adobeDark:   0xb08c62,
  clothRed:    0xc0563e,
  clothTeal:   0x3f8a88,
  clothSun:    0xe0b04a,
  oasis:       0x4ea4ae, // Wasser der Oase
  turquoise:   0x46b4a8, // Einlagen im Sonnentempel
  sunDisc:     0xf0c060, // leuchtende Sonnenscheibe (Material glowSunDisc)
  // --- Lebendige Glutsand-Weiten (blender/build_desertlife.py): gedämpft, sonnengebleicht ---
  sage:        0x8e9878, // Salbeibusch, silbrig-grün
  sageDark:    0x6a7558,
  agave:       0x7c9478, // Agave, blaugrün
  bloomYellow: 0xc9a85c, // Wüstenblüten (gedämpftes Gelb)
  bloomViolet: 0x9a7d98, // Wüstenblüten (gedämpftes Violett)
  bloomCoral:  0xc07c62, // Ocotillo-Spitzen, Blüten
  deadWood:    0xb8a68e, // gebleichtes Totholz
  mudCrack:    0xb48a64, // ausgetrocknetes Flussbett
  canyonOchre: 0xc8884e, // Canyon-Schichten
  canyonBeige: 0xdcb88c,
  canyonRed:   0x9e5440,
  charcoal:    0x3a3430, // verkohltes Holz
  canvas:      0xd6c8a8, // Zeltstoff
  lizard:      0x9c8a5c,
  hawk:        0x7a5a40,
  oasisGreen:  0x5f8f4a, // üppiges Grün an der Oase
  // --- Dorf Sonnental, Details (blender/kit.py: Sockelsteine, Fachwerk-Maserung, Moos, Efeu, Ruß) ---
  stoneMid:    0x9e9280, // Sockelsteine (zwischen stone und stoneDark)
  timberB:     0x4e3a2d, // Fachwerkbalken, dunkler
  timberC:     0x684f3b, // Fachwerkbalken, heller/verwittert
  grain:       0x3f2f25, // Holzmaserung (Rillen)
  moss:        0x6a7a44, // Moos auf Dächern und Steinen
  mossDark:    0x56653a,
  ivy:         0x4f6b3a, // Efeu
  ivyLight:    0x6b8748,
  soot:        0x51463e, // Ruß über Esse und Schornstein
  plasterShade: 0xd2c4a8, // verwitterter Putz, Feuchtigkeit am Sockel
  roofPatch:   0x8a6a50, // geflickte Dachstellen (Holzschindeln)
  gutter:      0x7a6650, // Regenrinne (Holz/Kupfer gealtert)
  // --- Frostzinnen (blender/build_frostzinnen.py, build_frostlife.py): kühl, gedämpft, warme Akzente nur an Feuer/Fenstern ---
  snow:        0xeef1f4, // frischer Schnee (leicht bläulich, nie reinweiß)
  snowShade:   0xc6d2de, // Schnee im Schatten, Wehen-Unterseiten
  ice:         0x9cc6dc, // Gletschereis
  iceDeep:     0x5f8fb0, // tiefes Eis, Spalten
  iceLight:    0xd2e6f0, // Reif, Eiszapfen-Spitzen
  pine:        0x3c5a4a, // Tannengrün (kühl, gedämpft)
  pineDark:    0x2c4438,
  pineLight:   0x506e5a,
  rockCold:    0x6e6c74, // Fels (kühles Grau)
  rockColdDark: 0x4c4b54,
  rockColdLight: 0x8e8c94,
  woodAlpine:  0x5e4636, // dunkles Bergholz (Hütten)
  woodAlpineDark: 0x3e2e24,
  shingle:     0x4c3e36, // Holzschindeln
  hay:         0xc2aa6c, // Heu
  window:      0xffbe6a, // warmes Fensterlicht (Material glowWindow)
  ember:       0xff8a3a, // Glut im Feuer (Material glowEmber)
  furWhite:    0xe6e3dc, // Winterfell (Schneehase, Schneehuhn)
  foxRed:      0xb4683e, // Fuchs (gedämpft)
  eagle:       0x5a4636, // Steinadler
  ibex:        0x8c806e, // Steinbock
  marmot:      0x8a6e52, // Murmeltier
  runeFrost:   0x8fd0f0, // Runen der Frostzinnen-Wegpunkte (kühl leuchtend)
  templeStone: 0x4c5060, // dunkler Stein des Gletschertempels (blaugrau)
  templeDark:  0x33363f,
  crystalIce:  0x9fd8ff, // Eiskristalle in Höhlen (Material glowCrystalIce leuchtet)
  crystalDeep: 0x7a8ae0, // violett-blaue Kristalle der Kristallhöhle
  holeWater:   0x1c3044, // offenes Wasser in Eislöchern und Spalten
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
  // --- Köcher: Federn je Pfeiltyp (gedämpft) ---
  featherFire:     0xb8643a, // Brandpfeile: rostrote Federn
  featherFrost:    0xa9c3cc, // Frostpfeile: reifblaue Federn
  featherSpark:    0xcdb25a, // Blitzpfeile: strohgelbe Federn
  // --- Regionswaffen (blender/build_region_weapons.py) ---
  bark:            0x5e4a38, // Rinde (Funkelwald)
  barkLight:       0x8a7158, // helle Rinde / Wurzelholz
  vine:            0x5d6e3e, // Ranken
  silk:            0xe4e0d4, // Spinnenseide
  shroomCap:       0x9a4a3a, // Pilzhut, gedämpftes Rot
  copper:          0xa5663e, // Kupfer (Glutsand)
  sandCloth:       0xc9b48a, // Stoffwicklung, sandfarben
  sunCloth:        0x9a4632, // Wüstenstoff, Rostrot
  chitin:          0x3e2a26, // Skorpionpanzer
  frostSteel:      0x4c5864, // dunkler Stahl (Frostzinnen)
  ironBlade:       0x8a847c, // Eisenklinge (heller geschliffen, einfache Regionsklingen)
  frostBlade:      0x748392, // Froststahl-Klinge (geschliffen)
  glacier:         0x8fc6ea, // Gletschereis (durchscheinend wirkend)
  glacierDeep:     0x4d8dc8, // tiefes Eis
  horn:            0xcbbd9e, // Horn
  furPale:         0xe2ddd2, // heller Pelz
  glowSun:         0xf0b04a, // Sonnenstein (leuchtet)
  glowSpore:       0xb6d07a, // Sporen/Blattlicht (leuchtet)
  glowVenom:       0x9cc84a, // Gift (leuchtet)
  glowFrost:       0x8fd2f2, // Frostkristall (leuchtet)
};
