/**
 * Detail der Spielfiguren (src/systems/HeroDetail.js): Oberflächen-Texturen mit Normalen,
 * Abnutzung, Gesichtsdetails, Staub/Schnee an den Stiefeln, Ausdrücke, Blick und Federn.
 * Alle Zahlen zum Feintunen stehen hier.
 */

/** Materialart je Blender-Materialname (erster Treffer gilt). Nummern = Kachel im Textur-Atlas */
export const MAT_TYPES = [
  [/^(lips)/, 5],
  [/^(eye_white)/, 6], [/^(iris)/, 7], [/^(pupil|eye_glint)/, 8],   // Augen: nur für refineEyes (HeroDetail.js)
  [/^(skin|blush|body)/, 0],
  [/^(steel|iron|bronze|brass|oldgold|metal|buckle|trim|chain|plate|rivet|silver|gold)/i, 3],
  [/^(leather|belt|shoes|boot|strap|rope|hemp|wood)/i, 2],
  [/^(hair|fur|feather|brow|lash|beard)/i, 4],
  [/.*/, 1],   // alles andere: Stoff (cloth, pants, linen, wool, Farbnamen …)
];

/** Atlas-Kachel je Materialart (0 Haut, 1 Stoff, 2 Leder, 3 Metall); Haar nutzt Stoff gestreckt, Lippen Haut */
export const TYPE_TILE = [0, 1, 2, 3, 1, 0];
/** Kachelgröße in Metern (Modellmaßstab) je Materialart */
export const TYPE_SCALE = [0.09, 0.075, 0.16, 0.22, 0.05, 0.09];
/** Stärke: [Helligkeits-Muster, Normalen] je Materialart */
export const TYPE_STRENGTH = [[0.06, 0.25], [0.22, 0.75], [0.2, 0.7], [0.16, 0.6], [0.2, 0.5], [0.05, 0.2]];

/** Texturgröße des Atlas je Grafikstufe (0 = keine Detail-Texturen, nur Farben) */
export const DETAIL_TEX = { veryLow: 0, low: 512, medium: 1024, high: 2048, ultra: 2048 };
/** Waffen, Schilde, Köcher: Muster so viel feiner als an der Figur (kleinere Teile) */
export const GEAR_DETAIL_SCALE = 1.4;
/** Schlanke Figur (held_<g>_lod.glb, ~5k Dreiecke) auf diesen Stufen */
export const HERO_LOD_LEVELS = ['veryLow', 'low'];

/** Materialwirkung nach dem Licht (Toon-Stil, gedämpft):
 *  metalSpec  harter Glanzpunkt auf Metall, metalEnv  Metall spiegelt Himmel/Boden leicht (0..1),
 *  leatherRim  Glanzkante an Leder (Streiflicht), skinWarm  warmes Durchscheinen der Haut am Rand / im Gegenlicht */
export const MATERIAL_LOOK = {
  metalSpec: 0.45, metalShine: 24, metalEnv: 1.0,
  leatherRim: 0.5, skinWarm: 0.35,
  sky: 0xd2e2ee, ground: 0x5a4a36, skinGlow: 0xff8a6a,
};

/** Abnutzung: Kanten (Wölbung) hellen Metall und Leder auf, Stoffsäume werden unten schmutziger */
export const WEAR = {
  edgeFrom: 0.04, edgeTo: 0.3,        // Wölbung → Kantenmaske
  metal: 0.55, leather: 0.35,          // Aufhellung an Kanten
  scratches: 0.35,                     // Kratzer auf Metall
  hemHeight: 0.38, hemDirt: 0.22,      // Stoff: bis zu dieser Höhe (m) unten dunkler
};

/** Stiefel: Staub, Sand oder Schnee je Gebiet (Farbe, Menge, Höhe in m) */
export const BOOT_DUST = {   // Schlüssel = Gebiets-ID (areas.js)
  village: { color: 0x8a7458, amount: 0.25, height: 0.22 },
  forest: { color: 0x5a4632, amount: 0.4, height: 0.25 },
  glutsand: { color: 0xd8b878, amount: 0.65, height: 0.3 },
  frostzinnen: { color: 0xf4f8ff, amount: 0.8, height: 0.32 },
};

/** Gesicht: Wangen, Sommersprossen, Narben, Bartschatten (Maße relativ zum Augenabstand) */
export const FACE = {
  blush: 0.32, blushColor: 0xe07a70,
  freckleColor: 0xa0603a,
  stubbleColor: 0x3a2a20,
  // Narben: [x0, y0, x1, y1] im Gesichtsraster (x nach außen, y nach oben, 0 = Augenmitte)
  scars: {
    auge: [0.62, 0.75, 0.92, -0.75],
    wange: [-0.35, -0.55, -1.05, -1.1],
    kinn: [0.12, -2.05, 0.42, -2.45],
  },
  scarColor: 0xf2c8b4,
  // Natürlicheres Gesicht (Haut-Shader): Schatten in Augenhöhlen, Lidfalte, unter Brauen/Nase/Lippen/Kinn (wie
  // Umgebungsverdeckung), rötere Nase und Wangen, leichter Glanz, warmer Übergang Licht–Schatten, weiche Lippen
  real: { socket: 0.3, crease: 0.3, under: 0.4, side: 0.14, redden: 0.18, sheen: 0.07, sheenPow: 22, terminator: 0.22,
    soft: 0.16, lipSkin: 0.12, lipLine: 0.5 },
  // Augen: Lidschatten oben auf dem Augapfel, dunkler Irisrand, heller Ring um die Pupille, Iris-Fasern
  eye: { lid: 0.45, corner: 0.25, limbal: 0.55, inner: 0.28, fibers: 0.18, white: 0xeee6dc },
  wrinkleDark: 0.3,        // Falten (NPCs mit „age“): so viel dunkler in der Faltenmitte
  sootColor: 0x2b2420,     // Ruß (Schmied)
};

/** Idle-Varianten (Blender-Aktionen IdleLook/IdleStretch/IdleShift/IdleShoulder/IdleAdjust): Wartezeit (s) und Überblendung (s) */
export const IDLE_VARIANTS = { names: ['IdleLook', 'IdleStretch', 'IdleShift', 'IdleShoulder', 'IdleAdjust'], wait: [5, 11], fade: 0.45 };

/** Gesichtsausdruck bei Spielereignissen: [Ausdruck, Stärke, Dauer s] */
export const FACE_EVENTS = {
  attack: ['angry', 0.7, 0.7], hurt: ['sad', 0.8, 0.6], levelUp: ['smile', 1, 2.5], loot: ['surprised', 0.8, 1.2],
  dialog: ['smile', 0.45, 0], heal: ['smile', 0.6, 1],
  strain: ['angry', 1, 0.9],   // Fähigkeit/starker Angriff: angestrengt
};
/** Grundausdruck, solange kein Ereignis-Ausdruck läuft: konzentriert, wenn ein Gegner nah ist */
export const FACE_COMBAT = { expr: 'angry', amount: 0.32 };

/** Kopf und Augen drehen sich zu nahen Gegnern (Ziel) oder Bewohnern.
 *  maxYaw/maxPitch: so weit dreht der Kopf (Bogenmaß), darüber hinaus nur die Augen; ignore: Ziel weiter hinten → geradeaus;
 *  neck: Anteil des Halses; speed: Nachführen (1/s); npcRange: Bewohner in dieser Nähe (m); eyeYaw: Kopfwinkel für vollen Augenausschlag */
export const HEAD_LOOK = { maxYaw: 0.85, maxPitch: 0.35, ignore: 2.1, neck: 0.4, speed: 7, npcRange: 4.5, eyeYaw: 0.9 };

/** Ausdrücke: Überblendzeit (s) und Stärke; Blick: Zeit zwischen Blickwechseln (s) */
export const EXPRESSIONS = { fade: 0.25, talkRate: 9, idleLook: [1.5, 4.5], lookAmount: 0.85 };

/** Bewohner im Gespräch: so lange bewegt sich der Mund (s), Lächeln, Blick zur Figur */
export const NPC_TALK = { time: 2.6, smile: 0.5, range: 4 };

/** Stimmung im Gespräch: Gesichtsausdruck (Formziel, Stärke) – auch im Dialogporträt.
 *  Auftrags-Dialoge wählen nach Lage (QUEST_MOOD), ein Auftrag kann mit `mood` eine eigene festlegen. */
export const DIALOG_MOODS = {
  friendly:  { face: 'smile', amount: 0.5 },
  happy:     { face: 'smile', amount: 1.0 },
  worried:   { face: 'sad', amount: 0.75 },
  hopeful:   { face: 'smile', amount: 0.3 },
  surprised: { face: 'surprised', amount: 0.7 },
};
export const QUEST_MOOD = { offer: 'worried', active: 'hopeful', done: 'happy', deliver: 'happy' };

/** Federn für Haar, Zopf und Umhang: Steifigkeit, Dämpfung, größte Auslenkung (m) */
export const SPRING = { stiffness: 38, damping: 7, max: 0.09, wind: 0.012 };
/** Köcher am Rücken und Schwertscheide pendeln der Bewegung nach (GearManager): Feder wie beim Haar,
 *  inertia = Antwort auf Beschleunigung, drag = Nachhängen beim Laufen (je m/s), len = gedachte Pendellänge (m),
 *  max = größter Ausschlag (Bogenmaß) */
/** Haar-Strähnenebenen (Hair Cards, HeroDetail.js): strands = feine Strähnen je Band, width = Breite je Strähne
 *  (Anteil), gloss = Stärke des Glanzbands, shift = Verschiebung des Glanzbands Richtung Ansatz/Spitze */
export const HAIR_CARDS = { strands: 4, width: 0.7, gloss: 0.3, shift: 0.15 };

// Saumbänder der Bewohner (Weste, Poncho, Schultertuch) mit Stickmuster ihrer Herkunft (build_villagers.py trim):
// pattern 1 Ranke (Waldviertel), 2 Zickzack mit Rauten (Glutsand), 3 Kreuzstich (Frostzinnen).
// base = Farbe des Bandes, thread/thread2 = Garn, freq = Wiederholungen je Meter Band
export const TRIM_PATTERN = {
  wald:  { pattern: 1, base: 0x4a3324, thread: 0xd9c48e, thread2: 0x8fa65c, freq: 34, strength: 0.9 },
  sand:  { pattern: 2, base: 0x7c3224, thread: 0xe2aa4a, thread2: 0xf0e2c4, freq: 30, strength: 0.95 },
  frost: { pattern: 3, base: 0x2f4a66, thread: 0xf2f5f8, thread2: 0x9cc4e2, freq: 36, strength: 0.95 },
};

export const GEAR_SWING = { kinds: ['quiver', 'scabbard'], stiffness: 30, damping: 5, inertia: 0.15, drag: 1.1, len: 0.35, max: 0.22 };
/** Umhang und Robe (Blender-Attribut „_sway“) schwingen stärker als Haar: Faktor auf die Auslenkung */
export const CLOTH_SWAY = 1.6;
