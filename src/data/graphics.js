/**
 * Grafikstufen – im Pausenmenü unter „:settings: Optionen → :graphics: Grafik“ umstellbar.
 * Beim allerersten Start wählt das Spiel selbst (Geräte-Schätzung + kurzer Leistungstest, siehe BENCHMARK).
 *
 * Ziel: mindestens 30 FPS auf einem durchschnittlichen Handy (Niedrig), 60 FPS auf Tablet/PC (Mittel/Hoch).
 *
 * Pro Stufe:
 *   pixelRatio      höchste Renderauflösung (Bildschirm-Pixel je CSS-Pixel, Retina); auf Handys zusätzlich MOBILE.maxPixelRatio
 *   shadows         Schattenauflösung der Sonne (0 = keine Schatten)   softShadows  weicher Schattenrand (PCFSoft)
 *   post            Nachbearbeitung an (Farbkorrektur, Vignette)    bloom  Leuchten   ao  Kontaktschatten ('full'|'half'|false)
 *   distortion      Hitzeflimmern u. ä. Verzerrungen               msaa / aa  Kantenglättung
 *   sharpen         Nachschärfen am Ende (0 = aus; nur Stufen mit Nachbearbeitung), gleicht Weichzeichnen der Kantenglättung aus
 *   anisotropy      Texturfilter für schräg gesehene Flächen (Boden): höher = Boden in der Ferne schärfer
 *   grass           Menge Gras/Blumen/Bodendecker (1 = volle Dichte)
 *   grassDistance   bis zu dieser Entfernung (m) von der Figur werden Gras-Abschnitte gezeichnet
 *   viewDistance    Sichtweite (m): weiter entfernte Abschnitte (Bäume, Deko) werden nicht gezeichnet
 *   impostorDistance  ab hier (m) werden Bäume als flache Bild-Tafeln gezeichnet (Infinity = nie)
 *   lights          höchstens so viele Punktlichter gleichzeitig (die nächsten zur Figur)
 *   particles       Anteil der Partikel (Staub, Funken, Pollen …)
 *   animals         Anteil der Umgebungstiere
 *   fog             Nebelqualität: 'simple' (nur Entfernung) | 'height' (Höhen- und Bodennebel, Schritt 5)
 *   godRays         Lichtstrahlen durch die Baumkronen (Schritt 5)
 *   water           Wasser: 'simple' (ohne Glanz/Schaum) | 'full'
 *   rim             Kantenlicht an Rändern   cookies  wandernde Lichtflecken auf dem Boden
 *   foreground      dunkle Äste in der vordersten Ebene (Bildrand)
 *   snow            Schneeflocken um die Kamera (Frostzinnen; im Schneesturm bis zu doppelt so viele sichtbar)
 *   trails          Fußspuren im Schnee: 'decal' (einzelne Abdrücke, wenige) | 'map' (Spur-Textur, Render-Texture)
 *   trailRes        Auflösung der Spur-Textur (Pixel für 28 × 28 m um die Figur)
 *   ice             Eis: 'simple' (deckend) | 'full' (durchscheinend mit Tiefe und Glanz)
 *   aurora          Polarlicht über dem Gipfel
 *   detailTier      Bodendecker-Stufe (lebendiger Wald): 1 = nur Farne/Gras/Unterholz, 2 = + Klee, Moos, hohes Gras, 3 = + Laub, Zweige
 *   shadowMinSize   nur Teile ab diesem Radius (m) werfen echte Schatten (kleine Teile wie Hühner-Füße, Laternen,
 *                   Tassen nicht) – spart viele Schatten-Zeichenaufrufe (src/systems/DetailBudget.js)
 *   outlineMinSize  Kontur (dunkler Rand) nur um Teile ab diesem Radius (m); ganz kleine Teile ohne Kontur
 *   detailDistance  Dorf-Tiere und Bewohner weiter weg als so viele Meter (vom Helden) werden nicht gezeichnet und nicht
 *                   animiert (Bildrand oben liegt etwa 28 m (PC) bis 33 m (Handy quer) entfernt)
 *   shadowSpan      halbe Kantenlänge (m) des Bereichs um die Figur, in dem die Sonne Schatten wirft (kleiner = weniger
 *                   Schattenwerfer, schärfere Schatten); liegt SHADOW_AHEAD m in Blickrichtung vor der Figur
 *   outlineDistance Figuren, Tiere und kleine Teile weiter weg vom Helden (m) ohne Kontur (spart je Teil einen Aufruf)
 *   eyeGlints       kleine Lichtpunkte in den Augen von Tieren und Figuren zeichnen
 */
export const GRAPHICS = {
  veryLow: {
    name: ':slow: Sehr niedrig', pixelRatio: 1, shadows: 0, softShadows: false,
    post: false, bloom: false, ao: false, distortion: false, msaa: 0, aa: null,
    grass: 0.25, grassDistance: 18, viewDistance: 42, impostorDistance: 22, lights: 0,
    particles: 0.35, animals: 0.4, fog: 'simple', godRays: false, water: 'simple',
    rim: false, cookies: false, foreground: false, detailTier: 1,
    snow: 350, trails: 'decal', trailRes: 0, ice: 'simple', aurora: false,
    shadowMinSize: 0.6, outlineMinSize: 0.45, detailDistance: 36, shadowSpan: 18, outlineDistance: 12, eyeGlints: false, sharpen: 0, anisotropy: 4,
  },
  low: {
    name: ':slow: Niedrig', pixelRatio: 1.25, shadows: 1024, softShadows: false,
    post: false, bloom: false, ao: false, distortion: false, msaa: 0, aa: null,
    grass: 0.5, grassDistance: 24, viewDistance: 55, impostorDistance: 28, lights: 2,
    particles: 0.6, animals: 0.7, fog: 'simple', godRays: false, water: 'simple',
    rim: true, cookies: false, foreground: true, detailTier: 1,
    snow: 800, trails: 'map', trailRes: 384, ice: 'simple', aurora: false,
    shadowMinSize: 0.6, outlineMinSize: 0.3, detailDistance: 36, shadowSpan: 18, outlineDistance: 16, eyeGlints: false, sharpen: 0, anisotropy: 4,
  },
  medium: {
    name: ':face: Mittel', pixelRatio: 1.25, shadows: 2048, softShadows: true,
    post: true, bloom: true, ao: false, distortion: true, msaa: 0, aa: 'smaa',
    grass: 0.8, grassDistance: 32, viewDistance: 75, impostorDistance: 36, lights: 4,
    particles: 0.85, animals: 1, fog: 'height', godRays: false, water: 'full',
    rim: true, cookies: true, foreground: true, detailTier: 2,
    snow: 1600, trails: 'map', trailRes: 512, ice: 'full', aurora: true,
    shadowMinSize: 0.3, outlineMinSize: 0, detailDistance: 50, shadowSpan: 19, outlineDistance: Infinity, eyeGlints: true, sharpen: 0.35, anisotropy: 8,
  },
  high: {
    name: ':sparkle: Hoch', pixelRatio: 1.5, shadows: 2048, softShadows: true,
    post: true, bloom: true, ao: 'half', distortion: true, msaa: 4, aa: null,
    grass: 1, grassDistance: 42, viewDistance: 100, impostorDistance: 48, lights: 8,
    particles: 1, animals: 1, fog: 'height', godRays: true, water: 'full',
    rim: true, cookies: true, foreground: true, detailTier: 3,
    snow: 2600, trails: 'map', trailRes: 768, ice: 'full', aurora: true,
    shadowMinSize: 0.15, outlineMinSize: 0, detailDistance: 80, shadowSpan: 19, outlineDistance: Infinity, eyeGlints: true, sharpen: 0.3, anisotropy: 8,
  },
  ultra: {
    name: ':el_frost: Ultra', pixelRatio: 2, shadows: 4096, softShadows: true,
    post: true, bloom: true, ao: 'full', distortion: true, msaa: 4, aa: null,
    grass: 1.3, grassDistance: 60, viewDistance: 140, impostorDistance: Infinity, lights: 16,
    particles: 1.25, animals: 1.2, fog: 'height', godRays: true, water: 'full',
    rim: true, cookies: true, foreground: true, detailTier: 3,
    snow: 4000, trails: 'map', trailRes: 1024, ice: 'full', aurora: true,
    shadowMinSize: 0, outlineMinSize: 0, detailDistance: Infinity, shadowSpan: 19, outlineDistance: Infinity, eyeGlints: true, sharpen: 0.25, anisotropy: 16,
  },
};
/** Der Schattenbereich liegt so viele Meter in Blickrichtung vor der Figur: Die Kamera sieht hinter der Figur nur
 *  ~13 m, vor ihr bis ~28 m – so fällt der Schatten dorthin, wo man ihn sieht. */
export const SHADOW_AHEAD = 3;
export const GRAPHICS_ORDER = ['veryLow', 'low', 'medium', 'high', 'ultra'];

/** Abstand (m) um die Grenzen herum, in dem nicht umgeschaltet wird – verhindert Flackern beim Hin- und Herlaufen */
export const LOD_BUFFER = 4;

/**
 * Ausdünnen pro Einzelstück (src/systems/InstanceCuller.js): gezeichnet wird nur, was im Bild liegt oder Schatten ins
 * Bild wirft – der Rest bleibt im Speicher und kommt zurück, sobald man hinschaut.
 *   interval     spätestens so oft (s) neu sortieren
 *   move         sofort neu sortieren, wenn Figur oder Kamera so weit (m) gerückt sind
 *   margin       Rand (m) um das Kamerabild: so weit „voraus“ ist schon alles da (kein Aufploppen am Bildrand)
 *   shadowReach  Schattenwerfer bis shadowSpan × shadowReach um den Schattenmittelpunkt bleiben (Schatten fallen ins Bild)
 */
export const CULLING = { interval: 0.3, move: 2, margin: 5, shadowReach: 1.1 };
/** Ungefähre Baumhöhe (m) bei Größe 1 – für die Bildausschnitt-Prüfung der Bäume (Krone ragt ins Bild) */
export const TREE_HEIGHT = 7;

/**
 * Automatische Anpassung (abschaltbar in den Optionen):
 *   target          Ziel-FPS: darunter wird die Renderauflösung schrittweise bis minScale gesenkt (dynamische Auflösung)
 *   fps, seconds    reicht das nicht – länger als `seconds` unter `fps` → eine Grafikstufe tiefer
 *   battery         Ziel-FPS bei „Akku sparen“ (Bildrate wird dort auch begrenzt)
 *   dropFps, dropSeconds  deutlich zu langsam (unter dropFps, länger als dropSeconds) → sofort eine Stufe tiefer,
 *                   ohne erst die Auflösung ganz herunterzuregeln (vorher ruckelte es so bis zu ~20 s)
 *   cooldown        so lange (s) nach einem Stufenwechsel nicht werten (Shader werden neu gebaut, das ruckelt kurz)
 *   hintSeconds     selbst gewählte Stufe (Auto aus) und so lange zu langsam → einmal ein Hinweis, die Stufe zu senken
 *   maxDt           längster Spielschritt je Bild (s); längere Pausen (Tab-Wechsel) werden gekappt. Nicht zu klein:
 *                   bei 50 ms (früher) verlor das Spiel unter ~25 FPS Zeit und lief ruckartig
 */
export const AUTO_GRAPHICS = { target: 60, fps: 42, seconds: 5, minScale: 0.85, battery: 30,
  dropFps: 36, dropSeconds: 3, cooldown: 3, hintSeconds: 8, maxDt: 0.075 };

/**
 * Erster Start: zuerst eine Schätzung nach Gerät, dann misst ein kurzer Leistungstest die echte Bildrate
 * im Spiel und schaltet höchstens drei Stufen hoch oder runter (von „Hoch“ bis „Sehr niedrig“).
 *   guess     Startstufe je Gerät: Handy | Tablet | PC
 *   warmup    so lange (s) nach dem Betreten der Welt wird noch nicht gemessen (Shader kompilieren …)
 *   measure   so lange (s) wird gemessen
 *   up / down über `up` FPS → eine Stufe höher; unter `down` → eine Stufe tiefer
 *   maxAuto   höher stellt der Test nie (Ultra nur von Hand)
 */
export const BENCHMARK = {
  guess: { phone: 'low', tablet: 'medium', desktop: 'high' },
  warmup: 3, measure: 4, up: 58, down: 34, maxAuto: 'high', rounds: 3,
};

/**
 * Runde Schatten unter Figuren, nur auf Stufen ohne echte Schatten (src/systems/BlobShadows.js):
 * max Figuren, range m um den Helden, scale Durchmesser je m Figurenradius, squash Tiefe/Breite, lift m über dem Boden
 */
export const BLOB_SHADOWS = { max: 48, range: 30, scale: 3.2, squash: 0.85, lift: 0.12, color: 0x1c1218, opacity: 0.5 };

/** Vignette (dunkler Bildrand) auf Stufen ohne Nachbearbeitung, als Bild-Ebene (src/systems/PostFX.js) */
export const CSS_VIGNETTE = { color: 'rgba(38,28,58,0.34)' };

/** Boden in Kacheln dieser Größe (m): nur sichtbare Kacheln werden gezeichnet (src/systems/Terrain.js) */
export const GROUND_TILE = 16;
/**
 * Wegrand im Boden (src/systems/Terrain.js): center = Abstand (m) zur Wegkante, an dem Gras in Erde übergeht;
 * ramp = über so viele Meter läuft der Weg-Anteil zwischen den Bodenpunkten; width = Weichheit des Rands im Shader
 * (Anteil um 0,5; 0.12 bei ramp 1.6 ≈ 0,4 m Übergang statt früher ~1,5 m)
 */
export const GROUND_PATH_EDGE = { center: 0.2, ramp: 1.6, width: 0.12 };
/** Dorf-Deko wird je Feld dieser Größe (m) zusammengefügt – genug Felder fürs Wegfallen außerhalb des Bildes,
 *  aber nicht so viele, dass die Zahl der Zeichenaufrufe stark steigt (src/systems/VillageLife.js, VillageCountry.js) */
export const DECOR_CELL = 24;

/** Handys/Tablets: Pixelverhältnis begrenzen (Retina-Displays mit 3× kosten sonst sehr viel) */
export const GFX_MOBILE = { maxPixelRatio: 1.5, tabletMaxPixelRatio: 2 };
