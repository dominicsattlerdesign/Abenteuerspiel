/**
 * Umgebungstiere (nicht angreifbar), organisch modelliert in blender/build_animals.py.
 * Jedes Tier: Modell (models.js „tier_<id>“, mit schlanker Fassung für Handys), Gebiet, Animationen.
 * Die Tier-Galerie (?galerie=tiere) zeigt alle Einträge nebeneinander mit der Spielfigur.
 */

/**
 * Blender-Aktion je Zustand (Animator in Models.js). Mehrere Namen = Ersatz, falls ein Tier die erste nicht hat
 * (z. B. „graze“ ist beim Vogel „Peck“, „walk“ beim Hasen ein langsames Hoppeln).
 */
export const ANIMAL_ANIMS = {
  idle: ['Idle'], look: ['IdleLook'], shift: ['IdleShift'], graze: ['Graze', 'Peck'], alert: ['Alert'],
  walk: ['Walk', 'Hop'], trot: ['Trot', 'Run'], run: ['Run'], jump: ['Jump', 'Hop'],
  sit: ['Sit'], sleep: ['Sleep'], lie: ['Lie'], hop: ['Hop', 'Walk'], climb: ['Climb'], call: ['Call'],
  pounce: ['Pounce'], bite: ['Bite'], howl: ['Howl'],
  peck: ['Peck'], fly: ['Fly'], glide: ['Glide', 'Fly'], takeoff: ['TakeOff', 'Fly'], flap: ['Flap', 'Fly'],
};

/** Kontur (m, wie bei den Figuren, etwas dünner wegen der schlanken Beine) */
export const ANIMAL_LOOK = { outline: 0.03 };

/**
 * Fell-Detail der Tiere im Spiel (src/systems/AnimalDetail.js), nur für Modelle mit `fur: true` in models.js.
 * Fellstriche laufen vom Kopf zum Schwanz und an den Flanken nach unten (Richtung flow im Modellraum).
 *  across/along  Strichdichte quer/längs (je Meter), tone  Helligkeitsschwankung der Striche,
 *  bump  wie stark die Striche das Licht brechen, patch  großflächige Farbschwankung (Fellwirbel),
 *  occ  Bauch und Beine innen dunkler (Umgebungsverdeckung), sheen  weicher Glanz quer zum Strich,
 *  rim  helle Fellkante im Gegenlicht, nose  Glanz der feuchten Nase, antler  Rillen/Perlung des Geweihs
 *  levels  Grafikstufen mit Fellstrichen (sonst nur Farben); bumpLevels  zusätzlich mit Lichtbrechung
 */
export const FUR = {
  flow: [0, -0.55, -1], across: 520, along: 70, tone: 0.07, bump: 0.22, patch: 0.06,
  occ: 0.28, sheen: 0.1, rim: 0.32, rimColor: 0xf4e6cc, nose: 0.55, antler: 0.5,
  levels: ['low', 'medium', 'high', 'ultra'], bumpLevels: ['medium', 'high', 'ultra'],
};
/** Materialart je Teil (Materialname aus Blender): 0 Fell, 1 Geweih/Horn, 2 feuchte Nase, 3 Huf/Kralle, 4 sonst */
export const FUR_TYPES = [
  [/^(fur|feather|mane|earInner|earRim|muzzle)/, 0], [/^(antler|horn)/, 1], [/^(nose|cowNose)/, 2],
  [/^(hoof|claw|talon|beak|cere)/, 3], [/.*/, 4],   // Haut der Eidechse (skin…): nur weiche Farben, keine Fellstriche
];

const Q = ['idle', 'look', 'shift', 'graze', 'alert', 'walk', 'trot', 'run', 'jump'];
const HARE = ['idle', 'look', 'shift', 'graze', 'alert', 'sit', 'hop', 'walk', 'run', 'jump'];
const RODENT = ['idle', 'look', 'shift', 'graze', 'alert', 'sit', 'call', 'walk', 'run', 'climb'];
const BIRD = ['idle', 'look', 'shift', 'peck', 'hop', 'alert', 'takeoff', 'fly', 'glide', 'flap'];

/**
 * Alle Tiere. model = Eintrag in models.js (dort auch der Maßstab), area = wo es lebt.
 * idles = Ruhe-Abwechslung [Zustand, Gewicht]; stride = Tempo (m/s) bei normaler Abspielgeschwindigkeit
 * je Gangart (danach richtet sich, wie schnell die Animation zum tatsächlichen Tempo läuft).
 */
export const ANIMALS = {
  reh:     { name: 'Reh',    model: 'tier_reh',    area: 'forest', anims: Q, idles: [['idle', 2], ['look', 1], ['graze', 3]], stride: { walk: 1.15, run: 6.8 } },
  hirsch:  { name: 'Hirsch', model: 'tier_hirsch', area: 'forest', anims: Q, idles: [['idle', 2], ['look', 1], ['graze', 3]], stride: { walk: 1.3, run: 7.5 } },
  fuchs:   { name: 'Fuchs',  model: 'tier_fuchs',  area: 'forest', anims: [...Q, 'sit', 'sleep', 'lie', 'pounce', 'bite'],
    idles: [['idle', 2], ['look', 1], ['shift', 1], ['sit', 2], ['lie', 1]], stride: { walk: 0.7, trot: 2.2, run: 4.5 } },
  kaninchen:     { name: 'Kaninchen',     model: 'tier_kaninchen',     area: 'forest', anims: HARE,
    idles: [['idle', 2], ['look', 1], ['shift', 1], ['graze', 3], ['sit', 1]], stride: { walk: 0.9, run: 4.5 } },
  eichhoernchen: { name: 'Eichhörnchen',  model: 'tier_eichhoernchen', area: 'forest', anims: RODENT,
    idles: [['idle', 2], ['look', 1], ['shift', 1], ['graze', 2], ['sit', 2]], stride: { walk: 0.8, run: 3 } },
  vogel:   { name: 'Singvogel', model: 'tier_vogel', area: 'forest', anims: BIRD, idles: [['idle', 2], ['look', 1], ['shift', 1], ['peck', 3], ['hop', 1]] },
  eule:    { name: 'Eule',      model: 'tier_eule',  area: 'forest', anims: BIRD, idles: [['idle', 3], ['look', 2], ['shift', 1]] },

  praeriehase: { name: 'Präriehase', model: 'tier_praeriehase', area: 'desert', anims: HARE,
    idles: [['idle', 2], ['look', 1], ['shift', 1], ['graze', 2], ['sit', 2]], stride: { walk: 1.1, run: 6 } },
  eidechse:    { name: 'Eidechse',   model: 'tier_eidechse',    area: 'desert', anims: ['idle', 'look', 'shift', 'alert', 'walk', 'run'],
    idles: [['idle', 3], ['look', 1], ['shift', 1]], stride: { walk: 0.6, run: 3 } },
  falke:       { name: 'Falke',      model: 'tier_falke',       area: 'desert', anims: BIRD, idles: [['idle', 3], ['look', 2], ['shift', 1]] },
  praeriehund: { name: 'Präriehund', model: 'tier_praeriehund', area: 'desert', anims: RODENT,
    idles: [['sit', 3], ['look', 1], ['call', 1], ['graze', 1], ['idle', 1]], stride: { walk: 0.8, run: 3 } },

  steinbock:  { name: 'Steinbock',  model: 'tier_steinbock',  area: 'frost', anims: Q, idles: [['idle', 2], ['look', 2], ['shift', 1], ['graze', 2]], stride: { walk: 1.1, run: 6 } },
  schneehase: { name: 'Schneehase', model: 'tier_schneehase', area: 'frost', anims: HARE,
    idles: [['idle', 2], ['look', 1], ['shift', 1], ['graze', 2], ['sit', 2]], stride: { walk: 1.0, run: 5 } },
  schneehuhn: { name: 'Schneehuhn', model: 'tier_schneehuhn', area: 'frost', anims: [...BIRD, 'walk', 'run'], idles: [['idle', 2], ['look', 1], ['shift', 1], ['peck', 3]], stride: { walk: 0.5, run: 2 } },
  murmeltier: { name: 'Murmeltier', model: 'tier_murmeltier', area: 'frost', anims: RODENT,
    idles: [['sit', 3], ['look', 1], ['call', 1], ['graze', 2], ['idle', 1]], stride: { walk: 0.8, run: 3 } },
  adler:      { name: 'Adler',      model: 'tier_adler',      area: 'frost', anims: BIRD, idles: [['idle', 3], ['look', 2], ['shift', 1]] },

  huhn:  { name: 'Huhn',  model: 'tier_huhn',  area: 'village', anims: [...BIRD, 'walk', 'run'], idles: [['idle', 2], ['look', 1], ['shift', 1], ['peck', 4]], stride: { walk: 0.45, run: 2.2 } },
  kuh:   { name: 'Kuh',   model: 'tier_kuh',   area: 'village', anims: Q, idles: [['idle', 2], ['look', 1], ['shift', 1], ['graze', 5]], stride: { walk: 0.9, run: 4 } },
  pferd: { name: 'Pferd', model: 'tier_pferd', area: 'village', anims: Q, idles: [['idle', 3], ['look', 2], ['shift', 2], ['graze', 3]], stride: { walk: 1.3, trot: 3, run: 7 } },
  hund:  { name: 'Hofhund', model: 'tier_hund', area: 'village', anims: [...Q, 'sit', 'sleep', 'lie', 'bite'],
           idles: [['idle', 2], ['look', 2], ['sit', 3], ['lie', 2]], stride: { walk: 0.9, trot: 2.2, run: 5 } },
  gans:  { name: 'Gans',  model: 'tier_gans',  area: 'village', anims: [...BIRD, 'walk', 'run'], idles: [['idle', 2], ['look', 1], ['shift', 1], ['peck', 4]], stride: { walk: 0.5, run: 2.2 } },
  katze: { name: 'Katze', model: 'tier_katze', area: 'village', anims: [...Q, 'sit', 'sleep', 'lie', 'pounce'],
    idles: [['idle', 1], ['look', 1], ['sit', 2], ['lie', 2], ['sleep', 3]], stride: { walk: 0.6, trot: 1.8, run: 4 } },
  wolf:  { name: 'Tierfreund-Wolf', model: 'tier_wolf', area: 'companion', anims: [...Q, 'sit', 'sleep', 'lie', 'pounce', 'bite', 'howl'],
    idles: [['idle', 2], ['look', 1], ['shift', 1], ['sit', 2]], stride: { walk: 1.4, trot: 3.6, run: 7.5 } },
};

/** Wie lange eine Ruhe-Variante läuft (s), bevor die nächste gewählt wird; Spielraum der Animationsgeschwindigkeit */
export const ANIMAL_DRIVE = { idleTime: [2.5, 6], speedMin: 0.55, speedMax: 2.2 };

/**
 * Rehe und Hirsche im Funkelwald (ForestLife): Anteil Hirsche, Tempo (m/s) je Gangart und wie schnell
 * die Animation dazu läuft (1 = wie in Blender), Schreckzeit vor der Flucht (s).
 */
export const DEER = {
  stagShare: 0.34,
  speed: { walk: 1.1, run: 7.5 },
  animSpeed: { walk: 0.95, run: 1.1 },
  alertTime: 0.45,
  grazeShare: 0.6,       // Anteil der Ruhezeit mit gesenktem Kopf (grasen)
};
