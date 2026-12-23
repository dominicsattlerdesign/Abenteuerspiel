/**
 * Boss der Frostzinnen: „Gletscherherz, der Eiswächter“ – ein riesiger Eisgolem aus Gletschereis und dunklem Fels
 * (etwa sechsmal so groß wie die Figur), mit leuchtendem Herzkristall hinter vier Eisplatten.
 * Modell: blender/build_ice_golem.py, Verhalten: src/entities/IceBoss.js (Kampf-Rahmen aus Boss.js),
 * Arena (Säulen, Feuerschalen): src/systems/IceArena.js.
 * Spannend, aber nicht gruselig: jeder Angriff wird vorher angekündigt (rote Bodenmarkierung, Ausholen, Herz glüht).
 *
 * Angriffe:
 *   slam      Faustschlag: rote Kreisfläche vor ihm, die Faust kracht herab, eine Schockwelle rollt nach außen
 *             (über die Welle springen = ausweichen). Danach steckt die Faust manchmal im Boden fest (Schwachstelle).
 *   spikes    Eisspitzen-Linie: roter Streifen zur Figur, dann brechen Eisspitzen der Reihe nach aus dem Boden
 *   throw     Eisblockwurf: Zielkreis unter der Figur, ein Eisblock fliegt im Bogen und zerspringt
 *   summon    ruft Splitterlinge (ab Phase 2)
 *   breath    Frostatem: großer roter Fächer, dann eisiger Atem (Kälte, langsamer). Hinter einer Säule ist man sicher –
 *             die Säule bekommt Risse und zerbricht irgendwann
 *   storm     Schneesturm über der Arena (ab Phase 2): Kälte steigt, Feuerschalen wärmen; Eisboden wird glatt
 *   double    Doppelfaust: beide Fäuste, zwei Kreise links und rechts, zwei Wellen (Phase 3)
 *   avalanche Lawinenzonen: mehrere Kreise, Schneebrocken stürzen herab (Phase 3, zerbrechen Säulen)
 *   nova      Kristallnova: das Herz gleißt, ein roter Ring um ihn herum – ganz nah ran oder weit weg (Phase 3)
 *
 * Schwachstelle: Steckt die Faust fest (stuck), füllt sich die Betäubungsleiste dreimal so schnell. Voll →
 * die Eisplatten brechen ab, er sinkt auf ein Knie (broken) – das Herz liegt frei.
 * Eisplatten: je Platte −9 % Schaden (alle 4: −36 %). Ab Phase 2 wachsen abgebrochene Platten langsam nach.
 *
 * Boss-Level 24 (AREA_LEVELS.frostzinnen.boss in areas.js), Figuren erreichen ihn mit etwa Level 21–22.
 * Leben und Schaden aus dem Sandtyrann (L16) hochgerechnet (scaling.js: Leben ×2,0, Schaden ×1,75), Kampf länger
 * (3–4 Minuten statt 2) → Leben ×1,5; Platten und Panzerbruch gleichen sich etwa aus.
 */
export const ICEBOSS = {
  id: 'gletscherherz',
  model: 'gletscherherz',
  weak: 'fire', resist: 'frost',        // dazu Wucht (schwere Treffer) gegen die Eisplatten, siehe brittle
  name: 'Gletscherherz, der Eiswächter',
  short: 'Gletscherherz',
  title: 'Hüter des Gletschertempels',
  icon: ':ice_block:',
  level: 24,
  recommended: 21,
  health: 80000,             // Bot-Test (FORTSCHRITT.md Schritt 6, magische Ausrüstung): Ritter L21 ≈ 2,5 min, Zauberin L22 ≈ 3,5 min (knapp)
  planPower: 24,             // geplante Angriffskraft (Level 21–22, magische/seltene Ausrüstung)
  healthPerLevel: 0.15,
  damagePerLevel: 0.08,
  radius: 3.2,
  camZoom: 1.95, camLook: 0.55,
  floorY: 0.06,
  keep: [5.5, 8.5],          // Abstand zur Figur beim Umkreisen (min, max)
  colors: {},
  // Schaden: etwa wie ein starker Frostgegner auf Level 21–24 (Frostbär 13–18 × 8–10), Wucht-Angriffe deutlich darüber
  damage: { slam: [170, 215], wave: [90, 120], spikes: [145, 185], throw: [155, 205], breath: [50, 65],
    double: [180, 235], avalanche: [150, 200], nova: [200, 255], shockwave: [80, 100] },
  windup: { slam: 1.05, spikes: 0.95, throw: 1.0, summon: 1.1, breath: 1.2, storm: 1.0, double: 1.25, avalanche: 1.3, nova: 1.7 },
  slam: { reach: 5.2, radius: 3.0, strike: 0.32, wave: 9.5, waveTime: 1.0, waveWidth: 0.9, stuck: 3.6, stuckChance: [0.6, 0.35, 0.3] },
  spikes: { width: 2.0, length: 17, speed: 15, hold: 0.9 },
  throw: { radius: 2.3, flight: 1.05, min: 5, max: 15 },
  breath: { range: 14, arc: 1.05, time: 2.0, tick: 0.35, cold: 9, slow: 1.4 },
  storm: { time: 9, every: [16, 22], patches: 4, patchR: [2.2, 3.4], patchLife: 16 },
  double: { reach: 4.6, side: 3.2, radius: 2.8 },
  avalanche: { radius: 3.0, fall: 0.9 },
  nova: { inner: 3.6, outer: 10.5 },
  plates: { reduce: 0.09, regrow: 22 },   // je Platte −9 % Schaden; Phase 2+: alle 22 s wächst eine nach
  brittle: { feels: ['heavy', 'finisher', 'slam'], damage: 1.25 },   // Wucht gegen das Eis
  stuckStun: 3.0,                          // Betäubungsleiste füllt sich so viel schneller, solange die Faust feststeckt
  // Rahmenwerte aus Boss.js (sweep/lunge/leap/web/spit/rain/arena werden für die Grundaufbauten gebraucht)
  sweep: { range: 6, arc: 2, strike: 0.25 },
  lunge: { dist: 6, time: 0.3, width: 2.5 },
  leap: { radius: 3.0, time: 0.7, height: 4 },
  web: { speed: 13, range: 18, radius: 0.5, slow: 0 },
  spit: { radius: 1.5, flight: 0.8, puddleTime: 4, tick: 0.5 },
  rain: { radius: 3.0 },
  arena: { radius: 14.5, shrinkTo: 14.5, shrinkTime: 1 },
  intro: { full: 8.2, short: 2.6 },
  introCam: { dist: 24, height: 5.5, lookY: 5.5 },   // Kamera im Intro: weit weg und hoch (der Golem ist ~9 m groß)
  phases: [
    { from: 1.0, speed: 1.7, windup: 1.0, pause: 1.35, attacks: { slam: 4, spikes: 3, throw: 2.5 }, summon: 0, maxMinions: 0, avalanche: 0 },
    { from: 0.66, speed: 1.9, windup: 0.92, pause: 1.15, attacks: { slam: 3, spikes: 2.5, throw: 2, breath: 3, summon: 1.4, storm: 1.2 },
      summon: 3, maxMinions: 4, avalanche: 0 },
    { from: 0.33, speed: 2.1, windup: 0.85, pause: 0.95, attacks: { slam: 1.5, double: 3, spikes: 2, throw: 1.5, breath: 2, summon: 1, avalanche: 2.5, nova: 2 },
      summon: 3, maxMinions: 4, avalanche: 6 },
  ],
  roarTime: 2.2,
  minion: 'splitterling',
  /** Texte im Spiel */
  text: {
    phase: { 2: ['Phase 2!', 'Splitterlinge erwachen – ein Schneesturm zieht auf! Hinter den Säulen bist du vor dem Frostatem sicher.'],
      3: ['Phase 3!', 'Das Herz gleißt – Lawinen und Kristallnova!'] },
    summon: 'Das Eis knackt – Splitterlinge! :ice_block:',
    stuck: 'Die Faust steckt fest – jetzt das Herz treffen!',
    plates: ':impact: Eisplatten gebrochen – das Herz liegt frei!',
    regrow: 'Eine Eisplatte wächst nach …',
    storm: ':el_fire: Die Feuerschalen in der Arena wärmen dich!',
    win: 'Gletscherherz ist zu Eis und Fels zerfallen. Der Sturm legt sich – die Frostzinnen sind frei!',
    rematch: 'Revanche gewonnen! Wieder tolle Beute!',
    recovered: 'Gletscherherz hat sich erholt – versuch’s nochmal!',
    approach: 'Das Eis im Tempelportal knackt … Hier wacht der Eiswächter.',
    shard: 'Herzsplitter des Gletscherherz',
  },
  reward: { gold: 900 },
  drop: { items: [2, 3], minRare: 1 },
  shardKey: 'heartShard',               // Quest-Gegenstand im Spielstand (game.quest.heartShard)   // 2–3 Gegenstände, mindestens einer selten
};
