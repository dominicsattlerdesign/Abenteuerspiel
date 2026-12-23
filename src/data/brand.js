/**
 * Name und Logo des Spiels. Kaladronien ist das ganze Reich; Sonnental ist ein Dorf darin,
 * Funkelwald, Glutsand-Weiten und Frostzinnen sind Regionen von Kaladronien.
 * Logo und Wappen werden in Blender gebaut: blender/build_logo.py → public/logo/
 */
const BASE = import.meta.env?.BASE_URL ?? '/';

export const BRAND = {
  name: 'Abenteuer in Kaladronien',
  short: 'Kaladronien',
  realm: 'Kaladronien',
  logo: `${BASE}logo/logo.webp`,      // ganzes Logo (Wappen + Schriftzug), durchsichtig
  crest: `${BASE}logo/wappen.webp`,   // nur das Wappen
};

/** Titelbildschirm: Kamerafahrt über Sonnental (Punkte in Weltkoordinaten des Dorfs) */
export const TITLE_SCREEN = {
  logoDelay: 1.2,       // Sekunden bis das Logo einblendet
  logoFade: 2.4,        // Dauer der Einblendung
  menuDelay: 2.6,       // dann erscheint das Menü
  flightSeconds: 46,    // eine Runde der Kamerafahrt (danach beginnt sie sanft von vorn)
  // Kamera kreist hoch über dem Dorf und blickt dabei abwechselnd zum Dorfplatz und zum Waldrand
  orbit: { center: [0, 0, -4], radius: 38, height: 19, lookHeight: 2, sway: 9 },
};
