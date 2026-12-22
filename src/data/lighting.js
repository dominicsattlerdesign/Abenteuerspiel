/**
 * Lichtstimmungen (siehe ART_STYLE.md → Umgebungsstimmung, Referenz referenzen/umgebung_referenz.webp).
 * Ein Gebiet (oder eine Zone darin) nennt eine Stimmung; beim Laufen wird weich zwischen ihnen überblendet.
 *
 *   sky, ground, hemi   Himmels-/Bodenlicht (Farbe der Schatten!) und seine Stärke
 *   sun, sunPower       Farbe und Stärke der Sonne
 *   fog, fogNear, fogFar  Dunst: Farbe und Entfernung (m von der Kamera) – heller/blasser in der Tiefe = Luftperspektive
 *   skyTop              Himmelsfarbe oben
 *   rim, rimPower       Kantenlicht an Rändern (Figuren, Blätter, Moos)
 *   cookies             Lichtflecken der Blätter auf dem Boden (0 = aus, 1 = kräftig)
 *   mist, mistPower, mistHeight  treibender Bodennebel: Farbe, Stärke, Höhe (m)
 *   rays, rayPower, rayCount     Lichtstrahlen (God Rays): Farbe, Deckkraft, Anzahl um die Figur
 *   motes, moteCount    schwebender Staub/Pollen im Licht: Farbe und Anzahl
 *   grade               Farbkorrektur: saturation (1 = unverändert), warmth, vignette, bloom
 */
export const LIGHT_MOODS = {
  // Kühler, nebliger Morgen: weißlich-grüner Dunst, zartes warm-weißes Gegenlicht
  morgen: {
    sky: 0xb9d2c8, ground: 0x2c3b2a, hemi: 1.05,
    sun: 0xfff0d2, sunPower: 2.4,
    fog: 0xb4c9b2, fogNear: 15, fogFar: 62, skyTop: 0x9fbcb8,
    rim: 0xfff4d6, rimPower: 0.55,
    cookies: 0.55,
    mist: 0xd6e4d2, mistPower: 0.38, mistHeight: 1.8,
    rays: 0xfff2cf, rayPower: 0.32, rayCount: 12,
    motes: 0xfff6dc, moteCount: 70,
    grade: { saturation: 0.86, warmth: 0.03, vignette: 0.5, bloom: 0.5 },
  },
  // Goldener Nachmittag: wärmeres, tieferes Licht, goldener Dunst
  nachmittag: {
    sky: 0xa9c6bc, ground: 0x313a24, hemi: 1.0,
    sun: 0xffdca6, sunPower: 2.6,
    fog: 0xb8bf9a, fogNear: 16, fogFar: 64, skyTop: 0x9cb8b0,
    rim: 0xffe0a8, rimPower: 0.65,
    cookies: 0.7,
    mist: 0xe0dcb8, mistPower: 0.3, mistHeight: 1.6,
    rays: 0xffe2a8, rayPower: 0.36, rayCount: 14,
    motes: 0xffe8b8, moteCount: 80,
    grade: { saturation: 0.88, warmth: 0.07, vignette: 0.5, bloom: 0.55 },
  },
  // Abend: tiefstehende, rötlich-goldene Sonne, kühler lila-blauer Dunst
  abend: {
    sky: 0x9fa8c4, ground: 0x2c2c34, hemi: 0.95,
    sun: 0xffc290, sunPower: 2.2,
    fog: 0x9c9cb2, fogNear: 14, fogFar: 58, skyTop: 0x8a8fb4,
    rim: 0xffcf9e, rimPower: 0.7,
    cookies: 0.5,
    mist: 0xbcb8d0, mistPower: 0.36, mistHeight: 1.7,
    rays: 0xffd3a0, rayPower: 0.28, rayCount: 10,
    motes: 0xffe0c0, moteCount: 60,
    grade: { saturation: 0.86, warmth: 0.05, vignette: 0.52, bloom: 0.55 },
  },
  // Dämmerung am Spinnenweg: blau-violett, gedämpft, Glühwürmchen statt Staub (nicht gruselig: weich und hell genug)
  daemmerung: {
    sky: 0x8f96c0, ground: 0x262838, hemi: 0.92,
    sun: 0xe8d0ff, sunPower: 1.6,
    fog: 0x6e7398, fogNear: 13, fogFar: 54, skyTop: 0x6a6f9c,
    rim: 0xc8d4ff, rimPower: 0.6,
    cookies: 0.25,
    mist: 0x9aa0c8, mistPower: 0.4, mistHeight: 1.9,
    rays: 0xd8dcff, rayPower: 0.16, rayCount: 6,
    motes: 0xfff0a0, moteCount: 50,
    grade: { saturation: 0.82, warmth: 0.0, vignette: 0.55, bloom: 0.6 },
  },
};

/** Ohne Stimmung (Dorf, Wüste, Innenräume): keine Atmosphäre-Effekte – Aussehen wie bisher */
export const NO_ATMOSPHERE = { rimPower: 0, cookies: 0, mistPower: 0, rayPower: 0, rayCount: 0, moteCount: 0 };

/**
 * Richtung zur Sonne (relativ zur Figur) für Gegenlicht: hinter dem Bild (Norden = −z), leicht links.
 * Schatten fallen zur Kamera hin; Oberseiten warm beleuchtet, zur Kamera gewandte Seiten kühl.
 */
export const BACKLIGHT_SUN = { x: -9, y: 17, z: -14 };

/** Lichtstrahlen: Länge (m), Breite unten/oben (m), Lebensdauer (s), Abstand zur Figur (m) */
export const RAYS = { length: 16, width: [2.2, 4.2], life: [9, 16], radius: [4, 26] };

/** Vordergrund-Äste (dunkle Silhouetten am Bildrand, nur Funkelwald): Höhe (m), Abstand entlang z (m) */
export const FOREGROUND = { height: [5.5, 8.5], every: 7, edge: [8, 15] };
