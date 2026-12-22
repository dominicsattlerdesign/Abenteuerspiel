/**
 * Gegner-Werte. Alle Zahlen gelten für Gegnerstufe 1 und die Stufe „normal“.
 * Höhere Gegnerlevel (Formel in scaling.js) und die Stufen „stark“/„Elite“ (TIERS unten) werden draufgerechnet.
 *
 * weak / resist = Element-Schwäche und -Widerstand (fire, frost, lightning, nature, physical)
 *
 * ai = Verhalten:
 *   'melee'   hinlaufen, Warnring vorne, schubsen
 *   'ranged'  Abstand halten, aufpusten, Pusteball schießen (ausweichbar)
 *   'charge'  Warnstreifen am Boden, dann losrollen; danach kurz schwindelig
 *   'leap'    Zielkreis am Boden, dann draufspringen
 *   'prowl'   Schattenwolf: taucht aus einer Schattenpfütze auf, umkreist geduckt die Figur,
 *             springt dann (immer nur einer aus dem Rudel zugleich) mit Zielkreis an
 *
 * Wüstengegner (Gebiet 2, Verhalten in src/entities/desertAI.js):
 *   'cactus'  Lebender Kaktus: getarnt, Stachel-Fächer; Elite rollt (Warnstreifen)
 *   'burrow'  Skorpion: zwickt; gräbt sich ein, Sandhügel + Zielkreis, bricht heraus; Elite packt zu
 *   'snake'   Schlange: Wellenlinie unter dem Sand, taucht auf, spuckt Gift; Elite: Giftpfützen
 *   'vulture' Geier: kreist, Schatten + Zielkreis kündigen den Sturzflug an, danach kurz am Boden
 *
 * Frostgegner (Gebiet 3, Verhalten in src/entities/frostAI.js):
 *   'yeti'    Schneebestie: brüllt und trommelt, Prankenhieb, wirft Schneebrocken/Eisklumpen,
 *             Sprung mit Bodenstampfen (Zielkreis); Elite ruft andere Schneebestien
 *   'wraith'  Frostgeist: liegt in einer Schneeverwehung, gleitet lautlos, verschwindet und
 *             taucht hinter der Figur auf; Frostatem (Kegel) verlangsamt und füllt die Kälte;
 *             Elite ruft einen kleinen Schneesturm
 *   'bear'    Frostbär: Prankenhieb, Ansturm (Warnstreifen), richtet sich auf und schlägt auf den
 *             Boden (Eisspitzen im Ring); Elite trägt einen Eispanzer (erst Betäubungsleiste füllen)
 *   'shard'   Splitterling: kommt in Gruppen, rollt sich zur Eiskugel und rollt los (Warnstreifen);
 *             Elite zerspringt beim Besiegen in einen Eisring
 */
export const ENEMIES = {
  grummelpilz: {
    name: 'Grummelpilz', model: 'mushroom', ai: 'melee',
    weak: 'fire', resist: 'nature',   // Schwäche / Widerstand (src/data/elements.js)
    health: 34, speed: 2.6, radius: 0.55, damage: [6, 9],
    aggroRange: 9,       // ab hier läuft er auf die Figur zu
    attackRange: 1.3,
    windup: 0.65,        // Ankündigungszeit vor dem Schubser (Warnring am Boden)
    recover: 0.8,
    colors: { cap: 0xb4513f, dots: 0xeee2cc, stem: 0xe0d2b6 },
    puff: [0xd07a6a, 0xeee2cc, 0xd8b85a],
  },
  schnecke: {
    name: 'Panzerschnecke', model: 'snail', ai: 'melee',
    weak: 'lightning', resist: 'physical',   // Schwäche / Widerstand (src/data/elements.js)
    health: 30, speed: 2.3, radius: 0.5, damage: [5, 8],
    aggroRange: 9, attackRange: 1.15, windup: 0.6, recover: 1.1,
    // Nach jedem Angriff und manchmal nach einem Treffer zieht sie sich ins Haus zurück:
    // dann nimmt sie viel weniger Schaden. Blitze zucken trotzdem durchs Haus!
    shell: { guard: 0.65, afterHitChance: 0.3, time: 1.4, pierce: 'lightning' },
    colors: { shell: 0x5a4636, body: 0x3a3c52, eyes: 0xd8f070 },
    puff: [0x6ad8ff, 0x9a7a52, 0xf0ecdf],
  },
  pusteblume: {
    name: 'Pusteblume', model: 'dandelion', ai: 'ranged',
    weak: 'fire', resist: 'frost',   // Schwäche / Widerstand (src/data/elements.js)
    health: 26, speed: 1.6, radius: 0.5, damage: [7, 10],
    aggroRange: 11, attackRange: 9, keepDistance: 6.5, windup: 0.9, recover: 1.3,
    shot: { speed: 7, range: 12, radius: 0.35 },
    colors: { stem: 0x5e7d44, head: 0xf0ecdc, face: 0xe2c878 },
    puff: [0xf0ecdf, 0xf0ecdc, 0xe8d898],
  },
  schattenwolf: {
    name: 'Schattenwolf', model: 'wolf', ai: 'prowl',
    weak: 'fire', resist: 'frost',   // Schwäche / Widerstand (src/data/elements.js)
    eliteName: 'Rudelführer Silberzahn',   // Elite-Wolf heißt so (statt „Elite Schattenwolf“; Graumähne ist das Kopfgeld)
    health: 42, speed: 5.4, radius: 0.55, damage: [9, 13],
    aggroRange: 13, attackRange: 5.2, windup: 0.55, recover: 0.8,
    // Lauern: im Kreis um die Figur schleichen (Abstand circle), dann nacheinander anspringen
    prowl: { circle: 4.6, lurk: [1.2, 2.6] },
    leap: { time: 0.42, radius: 1.15, height: 1.1 },
    // Rudelführer Silberzahn stärkt Wölfe in der Nähe
    pack: { radius: 9, damage: 0.25, speed: 0.15 },
    colors: { fur: 0x1e1924, eyes: 0xc9a8ff, ember: 0xff5a2a },
    puff: [0x4a3f5e, 0x2c2536, 0xc9a8ff],
    dissolve: true,   // löst sich beim Besiegen in Schattenrauch auf, die Augen erlöschen zuletzt
  },
  spinnchen: {
    name: 'Spinnchen', model: 'spider', ai: 'leap',
    weak: 'fire', resist: 'nature',   // Schwäche / Widerstand (src/data/elements.js)
    health: 40, speed: 3.4, radius: 0.55, damage: [9, 13],
    aggroRange: 11, attackRange: 6, windup: 0.75, recover: 1.0,
    leap: { time: 0.55, radius: 1.5, height: 2.2 },
    colors: { body: 0x423a54, belly: 0x7c6c9a, eyes: 0xffffff },
    puff: [0x8a7cae, 0xd2c8e0, 0xf0ecdf],
  },

  // ------------------------------------------------------------------ Glutsand-Weiten (Gebiet 2)
  kaktus: {
    name: 'Lebender Kaktus', model: 'cactus', ai: 'cactus',
    weak: 'fire', resist: 'nature',
    eliteName: 'Blühender Stachelkönig',
    health: 40, speed: 1.4, radius: 0.5, damage: [8, 11],
    aggroRange: 8,        // getarnt: wacht erst auf, wenn man nah vorbeigeht
    attackRange: 9, keepDistance: 6, windup: 0.85, recover: 1.4,
    // Stachel-Fächer: count Stacheln (stark +1, Elite eliteCount), jeder macht damage × Grundschaden
    volley: { count: 3, eliteCount: 5, spread: 0.26, speed: 8.5, range: 11, radius: 0.3, damage: 0.8 },
    // Elite: jeder 3. Angriff ist ein Rollangriff mit Warnstreifen
    roll: { every: 3, windup: 0.8, speed: 9, time: 0.85 },
    colors: { body: 0x4a6e46 },
    puff: [0x6a9a5a, 0xe8dcb4, 0xd8607a],
  },
  skorpion: {
    name: 'Skorpion', model: 'scorpion', ai: 'burrow',
    weak: 'frost', resist: 'fire',
    eliteName: 'Zangenfürst',
    health: 48, speed: 3.0, radius: 0.6, damage: [9, 13],
    aggroRange: 11, attackRange: 1.4, windup: 0.6, recover: 0.9,
    // Eingraben: ab minDist Abstand; als Sandhügel unterwegs (speed, höchstens maxTime s),
    // dann Zielkreis (windup s) und Herausbrechen (radius, damage × Grundschaden)
    burrow: { minDist: 3.5, dig: 0.45, speed: 5.5, maxTime: 2.2, windup: 0.85, radius: 1.4, damage: 1.2, cooldown: [3.5, 6] },
    grab: { time: 0.9, damage: 0.6 },   // Elite: hält die Figur fest und zwickt nach
    ring: true,
    colors: { shell: 0x6a3e22 },
    puff: [0xc08a4a, 0xd8bc88, 0xff9a3a],
  },
  schlange: {
    name: 'Sandschlange', model: 'snake', ai: 'snake',
    weak: 'frost', resist: 'nature',
    eliteName: 'Giftzunge',
    health: 34, speed: 4.5, radius: 0.5, damage: [9, 12],
    aggroRange: 12, attackRange: 9, keepDistance: 5.5, windup: 0.75, recover: 0.9,
    swim: { maxTime: 3 },                                   // so lange höchstens unter dem Sand
    spit: { speed: 9, range: 11, radius: 0.32 },
    puddle: { radius: 1.3, time: 4.5, damage: 0.25 },      // Elite: Giftpfütze, Schaden alle 0,6 s
    colors: { scale: 0xc29a5c },
    puff: [0xc29a5c, 0x9aff5a, 0xe6cf9e],
  },
  geier: {
    name: 'Geier', model: 'vulture', ai: 'vulture',
    weak: 'lightning', resist: 'fire',
    eliteName: 'Aasfürst Schattenschwinge',
    health: 36, speed: 5.0, radius: 0.55, damage: [11, 15],
    aggroRange: 13, attackRange: 99, windup: 1.1, recover: 1.7,
    // Flug: Kreis (Radius circle) in Höhe height; nach circleTime Sturzflug (dive s) auf den Zielkreis
    fly: { height: 3.6, circle: 4.8, circleTime: [1.8, 3.2], takeoff: 0.7, dive: 0.42, radius: 1.35 },
    ring: true,
    colors: { feather: 0x3c2c28 },
    puff: [0x3c2c28, 0xd8c8b0, 0xffe14d],
  },

  // ------------------------------------------------------------------ Frostzinnen (Gebiet 3)
  schneebestie: {
    name: 'Schneebestie', model: 'yeti', ai: 'yeti',
    weak: 'fire', resist: 'frost',
    eliteName: 'Weißfang-Sippenältester',
    health: 62, speed: 2.9, radius: 0.75, damage: [11, 15],
    aggroRange: 12, attackRange: 1.8, windup: 0.7, recover: 0.9,
    roar: 0.95,                                                // Brüllen + Brusttrommeln beim Bemerken
    // Wurf: Schneebrocken (stark/Elite: Eisklumpen, mehr Schaden), ab minDist Abstand
    throw: { minDist: 4.5, maxDist: 11, windup: 0.8, speed: 10, range: 13, radius: 0.42, damage: 0.8, chunk: 1.15, cooldown: [3.5, 6] },
    // Sprung mit Bodenstampfen (Zielkreis)
    leap: { minDist: 3.2, maxDist: 8, windup: 0.85, time: 0.6, radius: 1.9, height: 2.4, damage: 1.2, cooldown: [5, 8] },
    // Elite: ruft andere Schneebestien (weckt alle in radius; holt bis zu max neue dazu)
    call: { every: [9, 13], radius: 22, max: 2, windup: 1.1 },
    ring: true,
    colors: { fur: 0xe6ddc8 },
    puff: [0xf4f6fa, 0xdfe8f0, 0xc8d6e2],
  },
  frostgeist: {
    name: 'Frostgeist', model: 'wraith', ai: 'wraith',
    weak: 'fire', resist: 'physical',                          // normaler Schaden nur halb
    eliteName: 'Eiskrone der Verwehung',
    health: 40, speed: 3.6, radius: 0.55, damage: [10, 14],
    aggroRange: 11, attackRange: 4.2, keepDistance: 3.8, windup: 0.85, recover: 1.0,
    // Frostatem: Kegel vor dem Geist (range m, arc = halber Winkel); verlangsamt und füllt die Kälte
    breath: { range: 4.6, arc: 0.55, time: 0.7, slow: 1.6, cold: 18, eliteCold: 26, damage: 0.7, cooldown: [2.5, 4] },
    // Verschwinden und hinter der Figur auftauchen, dann Klauenhieb
    blink: { fade: 0.45, behind: 2.2, claw: 0.55, reach: 1.7, cooldown: [5, 8] },
    // Elite: kleiner Schneesturm um den Geist (Kälte steigt, Sicht schlechter)
    storm: { every: [10, 14], time: 6, radius: 9 },
    colors: { mist: 0xc6e2f2 },
    puff: [0xdbeef8, 0xa8cce4, 0xffffff],
    dissolve: true, dissolveColors: [0xe4f2fa, 0xa8cce4],     // löst sich in Eisnebel auf, die Augen erlöschen zuletzt
  },
  frostbaer: {
    name: 'Frostbär', model: 'bear', ai: 'bear',
    weak: 'lightning', resist: 'frost',
    eliteName: 'Gletscherpranke',
    health: 78, speed: 3.2, radius: 0.85, damage: [13, 18],
    aggroRange: 12, attackRange: 2.0, windup: 0.65, recover: 1.0,
    // Ansturm mit Warnstreifen (heißt „roll“, damit Enemy.js den Streifen anlegt)
    roll: { minDist: 4.5, maxDist: 11, windup: 0.85, speed: 11, time: 0.75, damage: 1.1, cooldown: [5, 8] },
    // Aufrichten und Bodenschlag: Eisspitzen brechen im Ring hervor
    slam: { windup: 1.05, radius: 2.8, damage: 1.3, cooldown: [6, 9] },
    // Elite: Eispanzer – nimmt nur guard-Anteil Schaden, bis die Betäubungsleiste voll ist; dann bricht er
    iceShell: { guard: 0.75, stunFill: 1.5 },
    ring: true,
    colors: { fur: 0x6e7078 },
    puff: [0xe8eef4, 0xa9c8dc, 0x8a8e96],
  },
  splitterling: {
    name: 'Splitterling', model: 'shard', ai: 'shard',
    weak: 'fire', resist: 'frost',
    eliteName: 'Splitterkönig',
    health: 30, speed: 3.0, radius: 0.45, damage: [8, 11],
    aggroRange: 10, attackRange: 1.2, windup: 0.55, recover: 0.8,
    // Wucht: schwere Treffer (Axt, Kolben, Finisher, Stampfen) zerschlagen ihn schneller
    brittle: { feels: ['heavy', 'finisher', 'slam'], damage: 1.5, stun: 1.6 },
    roll: { minDist: 3.5, maxDist: 10, windup: 0.75, speed: 9.5, time: 0.8, damage: 1.0, cooldown: [3.5, 6] },
    // Elite: zerspringt beim Besiegen in einen Eisring (Warnring, dann Schaden)
    burst: { radius: 2.4, delay: 0.75, damage: 1.0 },
    colors: { ice: 0xbfe0ee },
    puff: [0xd8f0fa, 0x9cc8e0, 0x4a4e58],
  },
};

/**
 * Gegnerstufen:
 *   normal  – ganz normal
 *   strong  – blau umrandet, mehr Leben/Schaden, bessere Beute
 *   elite   – gelb umrandet mit Krone, viel stärker, garantiert gute Beute
 */
export const TIERS = {
  normal: { name: '', health: 1, damage: 1, speed: 1, scale: 1, outline: null },
  strong: { name: 'Starker', health: 2.2, damage: 1.3, speed: 1.05, scale: 1.15, outline: 0x3d8bff },
  elite:  { name: 'Elite', health: 4.5, damage: 1.6, speed: 1.12, scale: 1.4, outline: 0xffd23a },
};


/** Gegner weiter weg als das „schlafen“ (sparen Rechenzeit) */
export const ACTIVE_RANGE = 38;

// Weißfang: Kopfgeld am Bergposten (board.js) – Schneebestie mit eigenem Modell (Narben, abgebrochenes Horn, Eiskeule).
// Gleiches Verhalten wie die Schneebestie; erscheint nur als Kopfgeld (bountyOnly: nicht in Lagern, nicht in der Galerie-Liste der Arten).
ENEMIES.weissfang = { ...ENEMIES.schneebestie, name: 'Weißfang', eliteName: 'Weißfang', bountyOnly: true, damage: [13, 18],
  throw: { ...ENEMIES.schneebestie.throw, chunk: 1.4 }, leap: { ...ENEMIES.schneebestie.leap, radius: 2.3, damage: 1.35 } };

// Jeder Gegner kennt seinen eigenen Schlüssel (z. B. für das passende Blender-Modell in models.js)
for (const [id, def] of Object.entries(ENEMIES)) def.id = id;
