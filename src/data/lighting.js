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
 *   grade               Farbkorrektur: saturation (1 = unverändert), warmth, vignette, bloom, glow (Gegenlicht-Schein, 1 = normal)
 */

/**
 * Klarheit: dämpft alle Stimmungen gemeinsam, damit das Bild klar statt verschwommen wirkt (Rückmeldung „verschwommen“).
 *   fog   Dunst beginnt und endet so viele Meter später
 *   mist  Bodennebel ×   rays  Lichtstrahlen ×   glow  Gegenlicht-Schein ×
 */
export const CLARITY = { fog: 10, mist: 0.6, rays: 0.6, glow: 0.55 };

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

  // --- Dorf Sonnental (Kaladronien Schritt 7) -----------------------------------------
  // Goldene Stunde: tiefe, warme Sonne, lange Schatten, goldener Dunst über den Ebenen, Staub im Licht
  dorf: {
    sky: 0xb4c2c6, ground: 0x3a3424, hemi: 0.92,
    sun: 0xffd29c, sunPower: 2.7,
    fog: 0xcfc6a8, fogNear: 30, fogFar: 92, skyTop: 0x88a6bc,
    rim: 0xffd49a, rimPower: 0.62,
    cookies: 0.12,
    mist: 0xeadab2, mistPower: 0.1, mistHeight: 1.0,
    rays: 0xffdcaa, rayPower: 0.26, rayCount: 9,
    motes: 0xffe2a8, moteCount: 55,
    grade: { saturation: 0.9, warmth: 0.05, vignette: 0.42, bloom: 0.48, glow: 0.5 },
  },
  // Waldviertel: Lichtflecken unter den Bäumen, etwas grüner und dunstiger
  dorfwald: {
    sky: 0xadc2b6, ground: 0x2f3a26, hemi: 0.95,
    sun: 0xffd8a0, sunPower: 2.55,
    fog: 0xbcc29e, fogNear: 22, fogFar: 74, skyTop: 0x90b0aa,
    rim: 0xffe0a8, rimPower: 0.66,
    cookies: 0.7,
    mist: 0xdcdcb8, mistPower: 0.26, mistHeight: 1.5,
    rays: 0xffe2a8, rayPower: 0.36, rayCount: 13,
    motes: 0xffe8b8, moteCount: 75,
    grade: { saturation: 0.88, warmth: 0.07, vignette: 0.48, bloom: 0.55 },
  },
  // Wüstenviertel: heller und wärmer, harte Schatten, Staub statt Nebel
  dorfwueste: {
    sky: 0xeadcc0, ground: 0x5a4028, hemi: 0.88,
    sun: 0xffe2b0, sunPower: 3.2,
    fog: 0xe4cfa4, fogNear: 28, fogFar: 88, skyTop: 0x8eb0c8,
    rim: 0xfff0d0, rimPower: 0.4,
    cookies: 0,
    mist: 0xe8d4a8, mistPower: 0.06, mistHeight: 0.7,
    rays: 0xffe8c0, rayPower: 0.16, rayCount: 6,
    motes: 0xf0dcb0, moteCount: 50,
    grade: { saturation: 0.96, warmth: 0.08, vignette: 0.4, bloom: 0.4, glow: 0.4 },
  },
  // Bergviertel: kühler, bläulicher Himmel, etwas Schnee in der Luft
  dorfberg: {
    sky: 0xb8cad8, ground: 0x343a44, hemi: 1.0,
    sun: 0xffe6c8, sunPower: 2.5,
    fog: 0xc4cfd8, fogNear: 26, fogFar: 84, skyTop: 0x88a8c8,
    rim: 0xe8f0ff, rimPower: 0.55,
    cookies: 0,
    mist: 0xdce6ee, mistPower: 0.2, mistHeight: 1.2,
    rays: 0xfff0dc, rayPower: 0.2, rayCount: 7,
    motes: 0xf4f8ff, moteCount: 45,
    grade: { saturation: 0.84, warmth: 0.0, vignette: 0.45, bloom: 0.5, glow: 0.5 },
  },

  // --- Glutsand-Weiten (Teil A6) ---------------------------------------------------
  // Grelles Mittagslicht: harte, dunkle Schatten (wenig Himmelslicht), heller Hitzedunst, Staub statt Nebel
  wuestenmittag: {
    sky: 0xf2e2c6, ground: 0x5e4028, hemi: 0.85,
    sun: 0xfff0d2, sunPower: 3.6,
    fog: 0xe6d2a8, fogNear: 22, fogFar: 82, skyTop: 0x8fb2cf,
    rim: 0xfff0d0, rimPower: 0.35,
    cookies: 0,
    mist: 0xe8d4a8, mistPower: 0.08, mistHeight: 0.7,
    rays: 0xffe8c0, rayPower: 0.12, rayCount: 5,
    motes: 0xf0dcb0, moteCount: 55,
    grade: { saturation: 0.98, warmth: 0.05, vignette: 0.4, bloom: 0.35, glow: 0.3 },
  },
  // Dünenmeer: noch heller und blasser, flirrend
  duenen: {
    sky: 0xf4e6cc, ground: 0x6a4a30, hemi: 0.9,
    sun: 0xfff2d8, sunPower: 3.6,
    fog: 0xecd9b2, fogNear: 20, fogFar: 76, skyTop: 0x9ab8d0,
    rim: 0xfff2d8, rimPower: 0.3,
    cookies: 0,
    mist: 0xf0dcb4, mistPower: 0.12, mistHeight: 0.7,
    rays: 0xfff0d0, rayPower: 0.1, rayCount: 4,
    motes: 0xf6e4bc, moteCount: 70,
    grade: { saturation: 0.94, warmth: 0.06, vignette: 0.4, bloom: 0.4, glow: 0.35 },
  },
  // Geierschlucht: tiefe, rötliche Schatten zwischen den Felswänden, Staub im Gegenlicht
  canyon: {
    sky: 0xe8c8a8, ground: 0x5e3628, hemi: 0.95,
    sun: 0xffd8a8, sunPower: 3.0,
    fog: 0xd6aa88, fogNear: 15, fogFar: 62, skyTop: 0x8aa8c4,
    rim: 0xffd0a0, rimPower: 0.5,
    cookies: 0,
    mist: 0xd8a888, mistPower: 0.2, mistHeight: 1.2,
    rays: 0xffd0a0, rayPower: 0.26, rayCount: 10,
    motes: 0xf0c8a0, moteCount: 75,
    grade: { saturation: 1.0, warmth: 0.08, vignette: 0.48, bloom: 0.42, glow: 0.6 },
  },
  // Sonnentempel: goldenes Abendlicht in Richtung Bossarena
  wuestengold: {
    sky: 0xf0c8a0, ground: 0x543a3e, hemi: 0.92,
    sun: 0xffb070, sunPower: 2.7,
    fog: 0xe0a878, fogNear: 15, fogFar: 64, skyTop: 0x7c8cb8,
    rim: 0xffc080, rimPower: 0.75,
    cookies: 0,
    mist: 0xe8b088, mistPower: 0.22, mistHeight: 1.2,
    rays: 0xffc080, rayPower: 0.34, rayCount: 12,
    motes: 0xffd0a0, moteCount: 80,
    grade: { saturation: 1.0, warmth: 0.11, vignette: 0.5, bloom: 0.55, glow: 0.9 },
  },

  // --- Frostzinnen (Gebiet 3) -------------------------------------------------------
  // Tiefe Wintersonne: warmes, flaches Licht auf den Oberseiten, lange blaue Schatten (kühles Himmelslicht),
  // warm nur an Feuern, Laternen und Fenstern. „motes“ = glitzernder Diamantstaub in der Luft.
  // Bergwiesen: klarer, heller Wintermorgen
  bergwiese: {
    sky: 0xc4d4e8, ground: 0x4a5a78, hemi: 1.05,
    sun: 0xffe2bc, sunPower: 2.8,
    fog: 0xc6d2e0, fogNear: 24, fogFar: 84, skyTop: 0x7c9cc4,
    rim: 0xfff0dc, rimPower: 0.45,
    cookies: 0,
    mist: 0xdce6f0, mistPower: 0.18, mistHeight: 1.0,
    rays: 0xffe8c8, rayPower: 0.14, rayCount: 5,
    motes: 0xf4f8ff, moteCount: 60,
    grade: { saturation: 0.9, warmth: -0.02, vignette: 0.42, bloom: 0.45, glow: 0.45 },
  },
  // Verschneiter Tannenwald: gedämpfter, blauer, Sonnenstrahlen zwischen den Tannen
  schneewald: {
    sky: 0xb4c6dc, ground: 0x3e4c6c, hemi: 1.0,
    sun: 0xffdcb4, sunPower: 2.5,
    fog: 0xb0c0d4, fogNear: 18, fogFar: 70, skyTop: 0x7090b8,
    rim: 0xffe8cc, rimPower: 0.55,
    cookies: 0,
    mist: 0xd0dcec, mistPower: 0.3, mistHeight: 1.4,
    rays: 0xffe6c4, rayPower: 0.3, rayCount: 11,
    motes: 0xf0f6ff, moteCount: 80,
    grade: { saturation: 0.86, warmth: -0.03, vignette: 0.5, bloom: 0.5, glow: 0.5 },
  },
  // Passstraße: kälter und grauer, Wind, Wolken ziehen tief
  pass: {
    sky: 0xb0bccc, ground: 0x464e64, hemi: 1.0,
    sun: 0xf4e0c8, sunPower: 2.2,
    fog: 0xb4bcc8, fogNear: 16, fogFar: 62, skyTop: 0x74869e,
    rim: 0xe8eef8, rimPower: 0.4,
    cookies: 0,
    mist: 0xd4dbe4, mistPower: 0.42, mistHeight: 1.8,
    rays: 0xf0e4d0, rayPower: 0.08, rayCount: 3,
    motes: 0xffffff, moteCount: 30,
    grade: { saturation: 0.8, warmth: -0.05, vignette: 0.5, bloom: 0.4, glow: 0.3 },
  },
  // Gletscher und Eishöhlen: tiefes Blau, Eis leuchtet von innen
  gletscher: {
    sky: 0xa8c4e0, ground: 0x34507a, hemi: 1.1,
    sun: 0xf0f0ff, sunPower: 2.3,
    fog: 0xa4bcd6, fogNear: 18, fogFar: 66, skyTop: 0x5e82b0,
    rim: 0xc8e8ff, rimPower: 0.7,
    cookies: 0,
    mist: 0xc0d8f0, mistPower: 0.32, mistHeight: 1.2,
    rays: 0xd8ecff, rayPower: 0.12, rayCount: 4,
    motes: 0xd8f0ff, moteCount: 90,
    grade: { saturation: 0.92, warmth: -0.08, vignette: 0.48, bloom: 0.6, glow: 0.4 },
  },
  // Zugefrorener Bergsee: still, klar, weiter Blick, Spiegelglanz auf dem Eis
  bergsee: {
    sky: 0xc0d0e4, ground: 0x445878, hemi: 1.05,
    sun: 0xffe6c8, sunPower: 2.6,
    fog: 0xbccadc, fogNear: 22, fogFar: 80, skyTop: 0x6c8cb8,
    rim: 0xfff0e0, rimPower: 0.5,
    cookies: 0,
    mist: 0xd8e4f0, mistPower: 0.36, mistHeight: 0.8,
    rays: 0xffead0, rayPower: 0.1, rayCount: 4,
    motes: 0xf4f8ff, moteCount: 70,
    grade: { saturation: 0.88, warmth: -0.03, vignette: 0.44, bloom: 0.5, glow: 0.5 },
  },
  // Schneesturm (Sturm-Abschnitte): weiß-grau, kurze Sicht, kaum Sonne, Nebel überall
  schneesturm: {
    sky: 0xc8d0dc, ground: 0x5a6478, hemi: 1.25,
    sun: 0xe4e8f0, sunPower: 1.4,
    fog: 0xd0d6e0, fogNear: 6, fogFar: 40, skyTop: 0xa8b4c4,
    rim: 0xffffff, rimPower: 0.25,
    cookies: 0,
    mist: 0xe4e8f0, mistPower: 0.6, mistHeight: 2.4,
    rays: 0xffffff, rayPower: 0, rayCount: 0,
    motes: 0xffffff, moteCount: 0,
    grade: { saturation: 0.7, warmth: -0.06, vignette: 0.6, bloom: 0.35, glow: 0.1 },
  },
  // Gipfel: Alpenglühen – rosa-goldenes Licht auf dem Schnee, violette Schatten, Wolkenmeer unten
  alpengluehen: {
    sky: 0xe0c4d0, ground: 0x4a3e68, hemi: 1.0,
    sun: 0xffb88c, sunPower: 2.6,
    fog: 0xd0b8c8, fogNear: 18, fogFar: 72, skyTop: 0x6a6ca4,
    rim: 0xffc8a0, rimPower: 0.75,
    cookies: 0,
    mist: 0xe0ccd8, mistPower: 0.3, mistHeight: 1.2,
    rays: 0xffc8a0, rayPower: 0.24, rayCount: 8,
    motes: 0xffe8e0, moteCount: 70,
    grade: { saturation: 0.95, warmth: 0.06, vignette: 0.5, bloom: 0.6, glow: 0.85 },
  },
};

/** Ohne Stimmung (Dorf, Innenräume): keine Atmosphäre-Effekte – Aussehen wie bisher */
export const NO_ATMOSPHERE = { rimPower: 0, cookies: 0, mistPower: 0, rayPower: 0, rayCount: 0, moteCount: 0 };

/**
 * Richtung zur Sonne (relativ zur Figur) für Gegenlicht: hinter dem Bild (Norden = −z), leicht links.
 * Schatten fallen zur Kamera hin; Oberseiten warm beleuchtet, zur Kamera gewandte Seiten kühl.
 */
export const BACKLIGHT_SUN = { x: -9, y: 17, z: -14 };
/** Frostzinnen: tiefe Wintersonne (flacher → lange Schatten zur Kamera hin) */
export const WINTER_SUN = { x: -11, y: 10.5, z: -16 };

/** Lichtstrahlen: Länge (m), Breite unten/oben (m), Lebensdauer (s), Abstand zur Figur (m) */
export const RAYS = { length: 16, width: [2.2, 4.2], life: [9, 16], radius: [4, 26] };

/** Vordergrund-Äste (dunkle Silhouetten am Bildrand, nur Funkelwald): Höhe (m), Abstand entlang z (m) */
export const FOREGROUND = { height: [5.5, 8.5], every: 7, edge: [8, 15] };
