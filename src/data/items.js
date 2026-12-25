/**
 * Alle Werte rund um Gegenstände, Beute und Truhen.
 * Hier lassen sich Seltenheiten, Bonuswerte, Namen und Preise anpassen.
 */

/** Die 4 Seltenheitsstufen */
/** Die 4 Seltenheitsstufen. color = auf dunklem Grund, ink = auf Pergament (beides gedämpft) */
export const RARITIES = {
  common:    { name: 'Gewöhnlich', color: '#bdb8ae', ink: '#5a554e', hex: 0xa8a39a, affixes: [0, 0], power: 1.0,  price: 1,  },
  magic:     { name: 'Magisch',    color: '#86a9d4', ink: '#365a86', hex: 0x6f93c0, affixes: [1, 1], power: 1.06, price: 2.5 },
  rare:      { name: 'Selten',     color: '#d9b766', ink: '#7d5f17', hex: 0xc9a54e, affixes: [2, 3], power: 1.14, price: 5 },
  legendary: { name: 'Legendär',   color: '#e0925a', ink: '#9a4818', hex: 0xd27a3e, affixes: [3, 3], power: 1.3,  price: 12 },
};
export const RARITY_ORDER = ['common', 'magic', 'rare', 'legendary'];

/**
 * Gegenstandsarten (slot eines Gegenstands; de = Name im Datenmodell).
 * Schild und Köcher (und Einhandwaffen) kommen in die Nebenhand – siehe EQUIP_SLOTS.
 */
export const SLOTS = {
  weapon: { name: 'Waffe',         de: 'waffe',      icon: ':swords:' },
  shield: { name: 'Schild',        de: 'schild',     icon: ':sk_shield:' },
  quiver: { name: 'Köcher',        de: 'koecher',    icon: ':target:' },
  helm:   { name: 'Helm',          de: 'helm',       icon: ':helmet:' },
  body:   { name: 'Körper',        de: 'koerper',    icon: ':coat:' },
  gloves: { name: 'Handschuhe',    de: 'handschuhe', icon: ':gloves:' },
  boots:  { name: 'Schuhe',        de: 'schuhe',     icon: ':boots:' },
};
export const SLOT_ORDER = ['weapon', 'shield', 'quiver', 'helm', 'body', 'gloves', 'boots'];

/**
 * Plätze am Körper. Haupthand: jede Waffe. Nebenhand: Schild, Einhandwaffe (beidhändig) oder Köcher (nur zum Bogen).
 * Zweihandwaffen (Bogen, Stäbe) belegen beide Hände.
 */
export const EQUIP_SLOTS = {
  weapon:  { name: 'Haupthand', icon: ':swords:' },
  offhand: { name: 'Nebenhand', icon: ':hand:' },
  helm:    { name: 'Helm',       icon: ':helmet:' },
  body:    { name: 'Körper',     icon: ':coat:' },
  gloves:  { name: 'Handschuhe', icon: ':gloves:' },
  boots:   { name: 'Schuhe',     icon: ':boots:' },
};
export const EQUIP_ORDER = ['weapon', 'offhand', 'helm', 'body', 'gloves', 'boots'];
/** Waffen, Schilde und Köcher darf jede Klasse benutzen (Vertrautheit: src/data/combat.js) */
export const FREE_SLOTS = ['weapon', 'shield', 'quiver'];

/** Stufe im Datenmodell (Deutsch) je Seltenheit */
export const STUFEN = { common: 'gewoehnlich', magic: 'magisch', rare: 'selten', legendary: 'legendaer' };

/** Waffenart je Klasse (Ersatz-Symbol, solange kein gerendertes Icon da ist) */
export const WEAPON_KIND = {
  knight:    { icon: ':dagger:' },
  sorceress: { icon: ':wand:' },
  ranger:    { icon: ':cls_ranger:' },
  druid:     { icon: ':el_nature:' },
};

/**
 * Katalog aller Gegenstandstypen. Jeder Eintrag hat sein EIGENES 3D-Modell und Icon –
 * unterschiedliche Typen und Stufen sehen also immer verschieden aus.
 *
 *   typ      Bauart (z. B. kurzschwert, kettenhemd)
 *   name     Grundname im Spiel, art = Anzeige „Typ“ im Tooltip
 *   slot     Platz (siehe SLOTS)
 *   klasse   Klassen, die ihn tragen können (Waffen/Schilde/Köcher: Heimatklasse – benutzen darf sie jeder)
 *   stufe    Seltenheit, zu der dieses Modell gehört (common … legendary; deutsch: STUFEN)
 *   modelId  Modell: Waffen → assets/models/weapons/<modelId>.glb,
 *            Rüstungen → Teil „armor_<modelId>“ in assets/models/armor/<körper>_<klasse>.glb
 *   iconId   Icon im Atlas (assets/icons/), aus demselben Modell gerendert
 *   armor    Rüstungswert [min, max] bei Stufe 1 (Waffenschaden: siehe WEAPON)
 *
 * Gibt es für Platz + Klasse + Stufe mehrere Typen (z. B. Kurzschwert und Axt), wird gewürfelt.
 */
const T = (typ, name, art, slot, klasse, stufe, modelId, extra = {}) =>
  ({ typ, name, art, slot, klasse: [].concat(klasse), stufe, modelId, iconId: modelId, ...extra });
const R4 = ['common', 'magic', 'rare', 'legendary'];
const ARMOR_VALUES = { helm: [3, 5], body: [6, 10], gloves: [2, 4], boots: [2, 4], shield: [4, 7] };
const ART = { helm: 'Kopfschutz', body: 'Körperrüstung', gloves: 'Handschuhe', boots: 'Schuhe' };
/** Rüstungs-Reihe einer Klasse: je Stufe [typ, name] */
const armorRow = (cls, slot, list) =>
  list.map(([typ, name], i) => T(typ, name, ART[slot], slot, cls, R4[i], `${cls}_${slot}_${i}`, { armor: ARMOR_VALUES[slot] }));
const shield = (typ, name, i) => T(typ, name, 'Schild', 'shield', 'knight', R4[i], `shield_${i}`, { armor: ARMOR_VALUES.shield });
/** Köcher: gewöhnlich ohne Pfeiltyp, sonst je Stufe Brand-, Frost- oder Blitzpfeile (Werte: combat.js → QUIVER/ARROWS) */
const QUIVER_NAMES = { fire: 'Glutköcher', frost: 'Reifköcher', spark: 'Funkenköcher' };
const quivers = () => [T('lederkoecher', 'Lederköcher', 'Köcher', 'quiver', 'ranger', 'common', 'quiver_0')].concat(
  ...[1, 2, 3].map((i) => ['fire', 'frost', 'spark'].map((k) =>
    T(`koecher_${k}`, QUIVER_NAMES[k], 'Köcher', 'quiver', 'ranger', R4[i], `quiver_${i}_${k}`, { arrow: k }))));

/**
 * Regionen (Kaladronien Schritt 8): Regionswaffen tragen ihr Element eingebaut, fallen nur in ihrer Region
 * und werden von den Händlern der Region verkauft. Modelle: blender/build_region_weapons.py → <region>_<typ>_<stufe>.glb
 *   area     Gebiet (areas.js → GEBIETE.id), in dem sie fallen
 *   element  eingebautes Element (elements.js)
 * Platz für Regionsrüstung später: einfach Einträge mit region + slot 'helm' … in ITEM_TYPES ergänzen.
 */
export const REGIONS = {
  wald:   { name: 'Funkelwald',      area: 'forest',      element: 'nature', boss: 'kribbelbein' },
  wueste: { name: 'Glutsand-Weiten', area: 'glutsand',    element: 'fire',   boss: 'glutstachel' },
  frost:  { name: 'Frostzinnen',     area: 'frostzinnen', element: 'frost',  boss: 'gletscherherz' },
};
export const regionOfArea = (areaId) => Object.keys(REGIONS).find((r) => REGIONS[r].area === areaId) || null;
/**
 * Eingebautes Element je Stufe (gewöhnlich … legendär):
 *   add     % des Treffers als Zusatzschaden des Elements (wie die Element-Knoten im Fertigkeitsbaum)
 *   chance  % Chance, die Element-Wirkung auszulösen (Ranken/Gift, Brand, Verlangsamen)
 */
export const REGION_ELEMENT = { add: [6, 9, 14, 20], chance: [4, 7, 12, 20] };
/**
 * Wie oft Regionsware vorkommt (Prozent):
 *   loot  Waffe/Schild/Köcher als Beute in der Region ist eine Regionswaffe
 *   shop  Waffe/Schild/Köcher beim Händler der Region ist eine Regionswaffe
 */
export const REGION_SHARE = { loot: 40, shop: 55, shopMin: 1 };   // shopMin: so viele Regionswaffen hat ein Regionshändler mindestens
/**
 * Legendäre Boss-Waffen: nur vom jeweiligen Boss. Beim ersten Sieg fällt sicher eine,
 * danach mit chance % (bevorzugt eine, die zur eigenen Klasse passt: ownClass %).
 */
export const BOSS_WEAPONS = { first: 100, chance: 30, ownClass: 70 };

const REGION_TYPES = {
  sword:  ['knight',    'weapon', 'Schwert',      'schwert'],
  shield: ['knight',    'shield', 'Schild',       'schild'],
  bow:    ['ranger',    'weapon', 'Bogen',        'bogen'],
  quiver: ['ranger',    'quiver', 'Köcher',       'koecher'],
  staff:  ['sorceress', 'weapon', 'Zauberstab',   'zauberstab'],
  nature: ['druid',     'weapon', 'Naturstab',    'naturstab'],
  mace:   ['knight',    'weapon', 'Streitkolben', 'kolben'],
  axe:    ['knight',    'weapon', 'Axt',          'axt'],
};
/** Namen je Region, Typ und Stufe */
const REGION_NAMES = {
  wald: {
    sword: ['Wurzelschwert', 'Rankenschwert', 'Bernsteinklinge', 'Klinge des Funkelwalds'],
    shield: ['Rindenschild', 'Rankenschild', 'Bernsteinschild', 'Mooshüter'],
    bow: ['Rankenbogen', 'Seidenbogen', 'Bernsteinbogen', 'Sporenbogen'],
    quiver: ['Rindenköcher', 'Moosköcher', 'Bernsteinköcher', 'Blütenköcher'],
    staff: ['Pilzstab', 'Hexenpilzstab', 'Leuchtpilzstab', 'Sporenkrone'],
    nature: ['Wurzelstab', 'Moosstab', 'Bernsteinwurzel', 'Samenhüter'],
    mace: ['Wurzelkeule', 'Dornkeule', 'Bernsteinkeule', 'Waldkeule'],
    axe: ['Steinbeil', 'Rankenbeil', 'Bernsteinbeil', 'Austriebsbeil'],
  },
  wueste: {
    sword: ['Krummsäbel', 'Bronzesäbel', 'Sonnensäbel', 'Säbel der Glutsonne'],
    shield: ['Kupferschild', 'Sonnenschild', 'Sonnensteinschild', 'Skorpionsonne'],
    bow: ['Stachelbogen', 'Wüstenbogen', 'Skorpionbogen', 'Giftstachelbogen'],
    quiver: ['Sandköcher', 'Sonnenköcher', 'Rotstoffköcher', 'Quastenköcher'],
    staff: ['Sonnenstab', 'Bronzesonnenstab', 'Sonnensteinstab', 'Stab der Mittagssonne'],
    nature: ['Agavenstab', 'Kaktusblütenstab', 'Palmenstab', 'Wüstenblüte'],
    mace: ['Sonnenkolben', 'Kupferkolben', 'Bronzesonne', 'Sonnenhammer'],
    axe: ['Sichelaxt', 'Mondsichel', 'Sonnensichel', 'Goldene Sichel'],
  },
  frost: {
    sword: ['Froststahlschwert', 'Eisschwert', 'Runen-Eisschwert', 'Eisschwert der Zinnen'],
    shield: ['Pelzschild', 'Runenschild', 'Kristallschild', 'Gletscherwacht'],
    bow: ['Hornbogen', 'Reifbogen', 'Kristallbogen', 'Polarlichtbogen'],
    quiver: ['Pelzköcher', 'Fellköcher', 'Kristallköcher', 'Splitterköcher'],
    staff: ['Froststab', 'Eiskristallstab', 'Runen-Froststab', 'Schwebender Kristall'],
    nature: ['Tannenstab', 'Raureifstab', 'Gletscherzweig', 'Winterkrone'],
    mace: ['Eisdornkolben', 'Frostkolben', 'Kristallkolben', 'Gletscherfaust'],
    axe: ['Froststahl-Doppelaxt', 'Eis-Doppelaxt', 'Runen-Doppelaxt', 'Gletscherspalter'],
  },
};
/** Pfeiltyp der Regionsköcher (ab Stufe magisch; Werte: combat.js → QUIVER/ARROWS) */
const REGION_ARROW = { wald: 'vine', wueste: 'fire', frost: 'frost' };
const regionTypes = () => Object.entries(REGION_NAMES).flatMap(([region, byType]) =>
  Object.entries(byType).flatMap(([ty, names]) => names.map((name, i) => {
    const [cls, slot, art, typ] = REGION_TYPES[ty];
    const extra = { region };
    if (slot === 'shield') extra.armor = ARMOR_VALUES.shield;
    if (slot === 'quiver' && i > 0) extra.arrow = REGION_ARROW[region];
    return T(`${region}_${typ}`, name, art, slot, cls, R4[i], `${region}_${ty}_${i}`, extra);
  })));

/**
 * Legendäre Boss-Waffen (je Boss zwei, eigener Name und Spezialeffekt aus LEGENDARY_EFFECTS)
 *   boss     wer sie fallen lässt (REGIONS[…].boss)
 *   special  fester Spezialeffekt
 */
const BOSS_ITEMS = [
  T('fangzahn',    'Kribbelbeins Fangzahn',          'Schwert',    'weapon', 'knight',    'legendary', 'boss_kribbel_sword',   { region: 'wald',   boss: 'kribbelbein',   special: 'webBite' }),
  T('netzweberin', 'Netzweberin',                    'Bogen',      'weapon', 'ranger',    'legendary', 'boss_kribbel_bow',     { region: 'wald',   boss: 'kribbelbein',   special: 'webBite' }),
  T('glutstachel', 'Glutstachel',                    'Schwert',    'weapon', 'knight',    'legendary', 'boss_glut_sword',      { region: 'wueste', boss: 'glutstachel',   special: 'venomBurst' }),
  T('tyrannpanzer', 'Panzer des Sandtyrannen',       'Schild',     'shield', 'knight',    'legendary', 'boss_glut_shield',     { region: 'wueste', boss: 'glutstachel',   special: 'venomGuard', armor: [6, 9] }),
  T('gletschersplitter', 'Splitter des Gletscherherzens', 'Schwert', 'weapon', 'knight',  'legendary', 'boss_gletscher_sword', { region: 'frost',  boss: 'gletscherherz', special: 'crystalNova' }),
  T('winterherz',  'Herz des ewigen Winters',        'Zauberstab', 'weapon', 'sorceress', 'legendary', 'boss_gletscher_staff', { region: 'frost',  boss: 'gletscherherz', special: 'crystalNova' }),
];

export const ITEM_TYPES = [
  // --- Ritter: Schwerter, dazu Axt und Streitkolben ---
  T('kurzschwert',    'Kurzschwert',    'Schwert',      'weapon', 'knight', 'common',    'sword_0'),
  T('einhandschwert', 'Einhandschwert', 'Schwert',      'weapon', 'knight', 'magic',     'sword_1'),
  T('langschwert',    'Langschwert',    'Schwert',      'weapon', 'knight', 'rare',      'sword_2'),
  T('runenschwert',   'Runenschwert',   'Schwert',      'weapon', 'knight', 'legendary', 'sword_3'),
  T('axt',            'Bartaxt',        'Axt',          'weapon', 'knight', 'common',    'axe_0'),
  T('streitkolben',   'Streitkolben',   'Streitkolben', 'weapon', 'knight', 'magic',     'mace_1'),
  // --- Ritter: Schilde ---
  shield('rundschild',   'Brett-Rundschild', 0),
  shield('rundschild',   'Leder-Rundschild', 1),
  shield('heaterschild', 'Wappenschild', 2),
  shield('heaterschild', 'Beschlagener Wappenschild', 3),
  // --- Waldläufer: Bögen (der Köcher gehört dazu) ---
  T('holzbogen',     'Holzbogen',      'Bogen', 'weapon', 'ranger', 'common',    'bow_0'),
  T('langbogen',     'Eibenlangbogen', 'Bogen', 'weapon', 'ranger', 'magic',     'bow_1'),
  T('reflexbogen',   'Reflexbogen',    'Bogen', 'weapon', 'ranger', 'rare',      'bow_2'),
  T('elfenbogen',    'Elfenbogen',     'Bogen', 'weapon', 'ranger', 'legendary', 'bow_3'),
  ...quivers(),
  // --- Zauberin: Stäbe ---
  T('holzstab',      'Knorriger Stab',    'Zauberstab', 'weapon', 'sorceress', 'common',    'staff_0'),
  T('beschlagstab',  'Beschlagener Stab', 'Zauberstab', 'weapon', 'sorceress', 'magic',     'staff_1'),
  T('kristallstab',  'Kristallstab',      'Zauberstab', 'weapon', 'sorceress', 'rare',      'staff_2'),
  T('sternenstab',   'Walnussstab',       'Zauberstab', 'weapon', 'sorceress', 'legendary', 'staff_3'),
  // --- Druidin: Naturwaffen ---
  T('wanderstab',    'Moosiger Wanderstab', 'Naturstab', 'weapon', 'druid', 'common',    'nature_0'),
  T('zweigstab',     'Zweigstab',           'Naturstab', 'weapon', 'druid', 'magic',     'nature_1'),
  T('bernsteinstab', 'Bernsteinstab',       'Naturstab', 'weapon', 'druid', 'rare',      'nature_2'),
  T('lebensstab',    'Blätterstab',         'Naturstab', 'weapon', 'druid', 'legendary', 'nature_3'),

  // --- Rüstungen: je Klasse, Platz und Stufe ein eigenes Teil ---
  ...armorRow('knight', 'body',   [['gambeson', 'Gambeson'], ['kettenhemd', 'Kettenhemd mit Waffenrock'], ['brustplatte', 'Brustplatte'], ['vollplatte', 'Vollplatte']]),
  ...armorRow('knight', 'helm',   [['lederkappe', 'Lederkappe'], ['nasalhelm', 'Nasalhelm'], ['beckenhaube', 'Beckenhaube'], ['topfhelm', 'Topfhelm']]),
  ...armorRow('knight', 'gloves', [['lederhandschuhe', 'Lederhandschuhe'], ['kettenfaeustlinge', 'Kettenfäustlinge'], ['plattenhandschuhe', 'Plattenhandschuhe'], ['panzerhandschuhe', 'Verzierte Panzerhandschuhe']]),
  ...armorRow('knight', 'boots',  [['lederstiefel', 'Lederstiefel'], ['beinschienen', 'Stiefel mit Beinschienen'], ['sabatons', 'Eisensabatons'], ['prunksabatons', 'Verzierte Sabatons']]),

  ...armorRow('sorceress', 'body',   [['leinenkleid', 'Leinenkleid mit Wollumhang'], ['robe', 'Taubenblaue Robe'], ['sternenrobe', 'Sternenrobe'], ['samtrobe', 'Samtrobe']]),
  ...armorRow('sorceress', 'helm',   [['stoffkapuze', 'Spitzhut aus Stoff'], ['filzhut', 'Spitzer Filzhut'], ['reifkapuze', 'Kapuze mit Reif'], ['diadem', 'Kristalldiadem']]),
  ...armorRow('sorceress', 'gloves', [['fingerlinge', 'Fingerlose Handschuhe'], ['lederhandschuhe', 'Lederhandschuhe'], ['stickhandschuhe', 'Bestickte Handschuhe'], ['zierhandschuhe', 'Verzierte Handschuhe']]),
  ...armorRow('sorceress', 'boots',  [['stoffschuhe', 'Stoffschuhe'], ['lederstiefel', 'Weiche Lederstiefel'], ['schnallenstiefel', 'Stiefel mit Messingschnallen'], ['zierstiefel', 'Verzierte Stiefel']]),

  ...armorRow('ranger', 'body',   [['lederweste', 'Lederweste'], ['lederwams', 'Nietenwams'], ['hartleder', 'Gehärtetes Leder'], ['praegeleder', 'Geprägtes Leder']]),
  ...armorRow('ranger', 'helm',   [['stoffkapuze', 'Moosgrüne Kapuze'], ['lederkapuze', 'Lederkapuze'], ['fellkapuze', 'Fellkapuze'], ['broschenkapuze', 'Kapuze mit Blattbrosche']]),
  ...armorRow('ranger', 'gloves', [['lederhandschuhe', 'Lederhandschuhe'], ['armschutz', 'Armschutz'], ['armschutz_verstaerkt', 'Verstärkter Armschutz'], ['praegehandschuhe', 'Geprägte Handschuhe']]),
  ...armorRow('ranger', 'boots',  [['lederstiefel', 'Lederstiefel'], ['wickelstiefel', 'Wickelstiefel'], ['schnallenstiefel', 'Stiefel mit Bronzeschnallen'], ['praegestiefel', 'Geprägte Stiefel']]),

  ...armorRow('druid', 'body',   [['wollgewand', 'Wollgewand'], ['fellgewand', 'Gewand mit Fellumhang'], ['rindengewand', 'Rindengewand'], ['naturgewand', 'Gewand der Blätter']]),
  ...armorRow('druid', 'helm',   [['zweigband', 'Zweigband'], ['blaetterkranz', 'Blätterkranz'], ['geweihreif', 'Geweihreif'], ['astkrone', 'Astkrone']]),
  ...armorRow('druid', 'gloves', [['wollhandschuhe', 'Wollhandschuhe'], ['baenderhandschuhe', 'Bänderhandschuhe'], ['perlenhandschuhe', 'Perlenhandschuhe'], ['zierhandschuhe', 'Verzierte Handschuhe']]),
  ...armorRow('druid', 'boots',  [['filzschuhe', 'Filzschuhe'], ['fellstiefel', 'Fellstiefel'], ['rindenstiefel', 'Rindenstiefel'], ['zierstiefel', 'Verzierte Stiefel']]),

  // --- Regionswaffen (je Region alle Waffentypen in 4 Stufen) und Boss-Waffen ---
  ...regionTypes(),
  ...BOSS_ITEMS,
];
export const bossItemsOf = (boss) => ITEM_TYPES.filter((t) => t.boss === boss);

/**
 * Alle Typen für Platz + Klasse + Seltenheit (common … legendary). Ohne region nur die normalen Typen,
 * mit region die Regionsware (gibt es dort keine für den Platz, z. B. Rüstung, wieder die normalen). Boss-Waffen nie.
 */
export function itemTypesFor(slot, classId, rarity, region = null) {
  const of = (r) => ITEM_TYPES.filter((t) => t.slot === slot && t.klasse.includes(classId) && t.stufe === rarity
    && !t.boss && (t.region || null) === r);
  const list = of(region);
  return list.length || !region ? list : of(null);
}
/** Gibt es für diese Klasse eigene Typen auf diesem Platz? (Schild: Ritter, Köcher: Waldläufer) */
export const slotUsable = (slot, classId) => ITEM_TYPES.some((t) => t.slot === slot && t.klasse.includes(classId));
/** Waffenfamilie aus einer modelId (sword_2 → sword, quiver_1_fire → quiver, wald_bow_1 → bow, boss_glut_shield → shield) */
export function familyOfModel(id) {
  if (!id) return null;
  const p = id.split('_');
  if (p[0] === 'boss') return p[2];
  return REGIONS[p[0]] ? p[1] : p[0];
}
export const familyOf = (item) => familyOfModel(item?.modelId);

/** Farbe je Seltenheitsstufe (Beute am Boden, Platzhalter-Figur) */
export const TIER_TINTS = [0x9a6b45, 0xa3adb8, 0x6f8fe0, 0xc9a8ff];

/** Waffenschaden: Grundwert bei Gegenstandslevel 1 (wie Waffen und Rüstung mit dem Level wachsen: scaling.js) */
export const WEAPON = { baseDamage: [8, 12], referenceAvg: 10 };

/**
 * Bonuswerte (Affixe). min/max gelten für Stufe 1, perLevel kommt pro Stufe dazu.
 * suffix: Namenszusatz bei magischen Gegenständen.
 */
export const AFFIXES = [
  { id: 'damage',      text: (v) => `+${v} % Schaden`,          min: 5, max: 12, perLevel: 2,   slots: ['weapon', 'gloves', 'helm', 'quiver'], suffix: 'der Stärke' },
  { id: 'attackSpeed', text: (v) => `+${v} % Angriffstempo`,    min: 5, max: 10, perLevel: 1,   slots: ['weapon', 'gloves', 'quiver'], suffix: 'der Flinkheit' },
  { id: 'health',      text: (v) => `+${v} Leben`,              min: 8, max: 18, perLevel: 4,   slots: ['helm', 'body', 'gloves', 'boots', 'weapon', 'shield'], suffix: 'des Lebens' },
  { id: 'mana',        text: (v) => `+${v} Mana`,               min: 6, max: 14, perLevel: 3,   slots: ['helm', 'body', 'gloves', 'weapon'], suffix: 'der Magie' },
  { id: 'crit',        text: (v) => `+${v} % Kritische Treffer`, min: 2, max: 5, perLevel: 0.5, slots: ['weapon', 'gloves', 'helm', 'quiver'], suffix: 'des Glücks' },
  { id: 'moveSpeed',   text: (v) => `+${v} % Lauftempo`,        min: 4, max: 9,  perLevel: 0.5, slots: ['boots'],                    suffix: 'des Windes' },
  { id: 'manaRegen',   text: (v) => `+${v} Mana pro Sekunde`,   min: 1, max: 2,  perLevel: 0.3, slots: ['helm', 'body', 'weapon'],   suffix: 'der Quelle' },
  // Wärme: nur Pelzware vom Bergposten (Händler Gunnar) und Belohnungen der Frostzinnen – nie zufällig (only)
  { id: 'warmth',      text: (v) => `+${v} % Wärme <small>(weniger Kälte)</small>`, min: 12, max: 20, perLevel: 0, slots: ['helm', 'body', 'gloves', 'boots'], suffix: 'der Wärme', only: true },
  { id: 'armor',       text: (v) => `+${v} Rüstung`,            min: 3, max: 7,  perLevel: 1.5, slots: ['helm', 'body', 'gloves', 'boots', 'shield'], suffix: 'des Schutzes' },
];

/** Spezialeffekte legendärer Gegenstände (umgesetzt in EnemyManager/Player/Loot) */
export const LEGENDARY_EFFECTS = [
  { id: 'rainbow',  prefix: 'Regenbogen', slots: ['weapon', 'quiver'],
    text: 'Treffer lassen Regenbogen-Funken fliegen, die extra Schaden machen' },
  { id: 'heartLeech', prefix: 'Herzchen', slots: ['weapon', 'gloves'],
    text: 'Jeder Treffer heilt dich um 2 Leben' },
  { id: 'manaSaver', prefix: 'Sternen', slots: ['helm', 'body', 'shield'],
    text: 'Fähigkeiten kosten 25 % weniger Mana' },
  { id: 'goldMagnet', prefix: 'Glücks', slots: ['gloves', 'body', 'boots'],
    text: 'Mehr Gold und Gold fliegt dir von weiter weg zu' },
  { id: 'sparkStep', prefix: 'Funkel', slots: ['boots', 'helm'],
    text: 'Nach dem Ausweichen bist du 2 Sekunden lang viel schneller' },
  // Boss-Waffen (nie zufällig: boss: true; Werte in BOSS_EFFECTS, umgesetzt in EnemyManager/Player)
  { id: 'webBite', boss: true, slots: ['weapon'],
    text: 'Treffer spinnen Netze: der Gegner wird vergiftet und verlangsamt' },
  { id: 'venomBurst', boss: true, slots: ['weapon'],
    text: 'Treffer lösen manchmal kleine Gift-Explosionen aus' },
  { id: 'venomGuard', boss: true, slots: ['shield'],
    text: 'Geblockte Treffer verspritzen Gift auf Gegner in der Nähe' },
  { id: 'crystalNova', boss: true, slots: ['weapon'],
    text: 'Kritische Treffer lösen eine Kristall-Nova aus, die Gegner einfriert' },
];
/**
 * Werte der Boss-Effekte:
 *   webBite     slow (Anteil, Sekunden), poison = Stärke der Natur-Wirkung (Gift/Ranken)
 *   venomBurst  chance %, radius m, damage = Anteil des Treffers als Naturschaden um das Ziel
 *   venomGuard  radius m, damage = Anteil des geblockten Treffers (mind. min)
 *   crystalNova radius m, damage = Anteil des Treffers als Frostschaden, cooldown s
 */
export const BOSS_EFFECTS = {
  webBite:     { slow: { amount: 0.45, time: 2.2 }, poison: 0.8 },
  venomBurst:  { chance: 30, radius: 2.6, damage: 0.45 },
  venomGuard:  { radius: 3, damage: 1.5, min: 8 },
  crystalNova: { radius: 3.4, damage: 0.6, cooldown: 1.2 },
};

/** Namensvorsilben für seltene Gegenstände (z. B. „Sturm-Eisenhelm“) */
export const RARE_PREFIXES = ['Sonnen', 'Mond', 'Sturm', 'Honig', 'Wolken', 'Feen', 'Bären', 'Drachen', 'Blitz', 'Eulen'];

/** Verkaufswert: (base + Stufe * perLevel) * Seltenheits-Preisfaktor */
export const PRICES = { base: 5, perLevel: 4 };

/** Truhen: Aussehen (wie viele und wo: src/data/chests.js; Inhalt: src/data/loot.js) */
export const CHEST_TYPES = {
  wood:   { name: 'Holztruhe',   color: 0x8a6240, trim: 0x5e4230 },
  silver: { name: 'Silbertruhe', color: 0xa8b0b8, trim: 0x6e767e },
  gold:   { name: 'Goldtruhe',   color: 0xc9a24e, trim: 0x9a7228 },
};

export const INVENTORY = { columns: 8, rows: 5, maxPotions: 9 };

/** Läden im Dorf */
export const SHOP = {
  buyFactor: 3.5,                    // Kaufpreis = Wert × buyFactor (Verkauf bringt den Wert)
  stockSize: 10,
  potionPrice: { health: 15, mana: 15 },
  stashSize: 40,                     // Felder in der Lagertruhe
};
