/**
 * Auftragstafel am Dorfplatz und Kopfgelder (Teil E1).
 *
 * Auftragstafel: immer 3 Aufträge. Nach jeder Rückkehr ins Dorf werden erledigte/nicht angenommene
 * Aufträge durch neue ersetzt – nur aus Gebieten, die schon offen sind.
 *   typ 'kill'    Gegner besiegen (target.enemy)
 *   typ 'collect' von Gegnern sammeln (target.from, target.chance)
 *   typ 'chests'  Truhen in einem Gebiet öffnen (target.area)
 * Belohnung: Gold je Gebietslevel, etwas XP (mit dem normalen XP-Abzug, wenn man zu stark ist),
 * manchmal ein Gegenstand (itemChance).
 *
 * Kopfgelder: benannte Elitegegner mit eigenem Namensbalken und sicherer Beute.
 * Sie erscheinen nur, solange das Kopfgeld angenommen ist.
 */
export const BOARD = {
  slots: 3,
  goldBase: 20, goldPerLevel: 5,      // Gold = (goldBase + goldPerLevel × Gebietslevel) × Auftrag.gold
  xpPerLevel: 14,                     // XP = xpPerLevel × Gebietslevel × Auftrag.xp × XP-Abzug
  itemChance: 0.35,
};

export const JOB_TEMPLATES = [
  // Funkelwald
  { id: 'wolf15', gebiet: 'forest', typ: 'kill', target: { enemy: 'schattenwolf' }, count: 15, gold: 1.6, xp: 1.4,
    title: 'Wolfsplage', icon: '🐺', goal: 'Besiege Schattenwölfe', hint: 'Dornendickicht und Spinnenweg' },
  { id: 'spinne12', gebiet: 'forest', typ: 'kill', target: { enemy: 'spinnchen' }, count: 12, gold: 1.2, xp: 1.1,
    title: 'Krabbelalarm', icon: '🕷️', goal: 'Besiege Spinnchen', hint: 'Spinnenweg' },
  { id: 'pilz10', gebiet: 'forest', typ: 'kill', target: { enemy: 'grummelpilz' }, count: 10, gold: 1.0, xp: 1.0,
    title: 'Grummelige Pilze', icon: '🍄', goal: 'Besiege Grummelpilze', hint: 'Pilzhain' },
  { id: 'truhen_wald', gebiet: 'forest', typ: 'chests', target: { area: 'forest' }, count: 2, gold: 1.0, xp: 0.8,
    title: 'Schatzsuche im Wald', icon: '💰', goal: 'Öffne Truhen im Funkelwald', hint: 'überall im Funkelwald' },
  // Glutsand-Weiten
  { id: 'kaktusbluete8', gebiet: 'glutsand', typ: 'collect', target: { from: 'kaktus', chance: 0.55 }, count: 8, gold: 1.3, xp: 1.2,
    thing: { name: 'Kaktusblüte', icon: '🌸' },
    title: 'Kaktusblüten', icon: '🌵', goal: 'Sammle Kaktusblüten von Stachelkakteen', hint: 'Kaktussteppe' },
  { id: 'skorpion12', gebiet: 'glutsand', typ: 'kill', target: { enemy: 'skorpion' }, count: 12, gold: 1.3, xp: 1.2,
    title: 'Scherenschreck', icon: '🦂', goal: 'Besiege Skorpione', hint: 'Dünenmeer' },
  { id: 'geier8', gebiet: 'glutsand', typ: 'kill', target: { enemy: 'geier' }, count: 8, gold: 1.4, xp: 1.3,
    title: 'Ärger von oben', icon: '🦅', goal: 'Besiege Geier', hint: 'Geierschlucht' },
  { id: 'truhen_wueste', gebiet: 'glutsand', typ: 'chests', target: { area: 'glutsand' }, count: 2, gold: 1.2, xp: 0.9,
    title: 'Schätze im Sand', icon: '💰', goal: 'Öffne Truhen in den Glutsand-Weiten', hint: 'überall in den Glutsand-Weiten' },
];

export const BOUNTIES = [
  {
    id: 'graumaehne', name: 'Graumähne', gebiet: 'forest', enemy: 'schattenwolf', icon: '🐺',
    at: { path: -132, dx: 10 },                 // Dornendickicht, etwas abseits vom Weg
    level: 7, hpMult: 3.2, scale: 1.25, tint: 0x9aa6bc, tintMix: 0.12, escorts: 2,
    gold: 120, xp: 1.6, loot: { rarity: 'rare', count: 2 },
    text: 'Ein riesiger grauer Wolf mit silberner Mähne jagt im Dornendickicht. Er ist schlau und schnell – nimm Tränke mit!',
    giver: 'jorin',                              // auch an der Auftragstafel
  },
  {
    id: 'stachelmutter', name: 'Stachelmutter', gebiet: 'glutsand', enemy: 'skorpion', icon: '🦂',
    at: { path: -138, dx: -14 },                 // Dünenmeer, Westseite
    level: 14, hpMult: 3.5, scale: 1.3, tint: 0xd87a4a, escorts: 3,
    gold: 220, xp: 1.6, loot: { rarity: 'rare', count: 2 },
    text: 'Im Dünenmeer haust eine uralte Skorpionmutter mit kupferrotem Panzer. Ihre Jungen sind nie weit weg!',
  },
];

export const bountyById = (id) => BOUNTIES.find((b) => b.id === id) || null;
export const jobTemplate = (id) => JOB_TEMPLATES.find((t) => t.id === id) || null;
