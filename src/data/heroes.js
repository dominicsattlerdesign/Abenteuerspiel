/**
 * Spielfiguren aus Blender (blender/build_heroes.py → held_m.glb / held_w.glb).
 *
 * Jede Datei enthält alle Teile; hier steht, was eine Klasse davon zeigt:
 *   body_<zone>     Körperzonen – Kleidung blendet verdeckte Zonen aus (spart Dreiecke,
 *                   nichts schaut durch die Kleidung)
 *   hair_<frisur>   Frisur (unter Kapuze/Helm ausgeblendet)
 *   base_<teil>     Grundkleidung: belt, collar, cuffs, boots
 *   outfit_<klasse> Startkleidung der Klasse
 *   socket_<name>   Andockpunkte für Waffe, Schild, Köcher, Scheide (Modelle: src/systems/Gear.js)
 */
export const BODY_ZONES = ['head', 'torso', 'upperarm', 'forearm', 'hand', 'hips', 'thigh', 'shin', 'foot'];
export const BASE_PARTS = ['belt', 'collar', 'cuffs', 'boots'];

/** Körperformen zur Auswahl */
export const BODIES = [
  { id: 'm', label: 'Mann', icon: '🧔' },
  { id: 'w', label: 'Frau', icon: '👩' },
];

/** Frisuren zur Auswahl (Reihenfolge = Auswahlreihe) */
export const HAIR_STYLES = [
  { id: 'kurz', label: 'Kurz' },
  { id: 'wuschel', label: 'Wuschelig' },
  { id: 'lang', label: 'Lang' },
  { id: 'zopf', label: 'Zopf' },
  { id: 'dutt', label: 'Dutt' },
];

/** Klassennamen je Körperform */
export const CLASS_NAMES = {
  knight: { m: 'Ritter', w: 'Ritterin' },
  sorceress: { m: 'Zauberer', w: 'Zauberin' },
  ranger: { m: 'Waldläufer', w: 'Waldläuferin' },
  druid: { m: 'Druide', w: 'Druidin' },
};

/** Standard-Körperform und -Frisur je Klasse (Charaktererstellung) */
export const CLASS_LOOK_DEFAULTS = {
  knight: { body: 'm', hairStyle: 'kurz' },
  sorceress: { body: 'w', hairStyle: 'lang' },
  ranger: { body: 'm', hairStyle: 'wuschel' },
  druid: { body: 'w', hairStyle: 'dutt' },
};

/**
 * Startausrüstung je Klasse.
 *  hides      Körperzonen unter der Kleidung
 *  hideBase   Grundkleidung, die das Outfit ersetzt
 *  extras     Zubehör ohne Gegenstand: quiver (Köcher), scabbard (Scheide, passend zum Schwert)
 *  hold       Haltung beim Stehen/Laufen (Idle_<hold>, Run_<hold>)
 *  attack     Angriffs-Animation des Standardangriffs
 */
export const CLASS_OUTFITS = {
  knight: {
    hides: ['torso', 'upperarm', 'forearm', 'hips'], hideBase: ['belt', 'collar', 'cuffs'],
    extras: ['scabbard'], hold: 'Sword', attack: 'Attack_Sword',
  },
  sorceress: {
    hides: ['torso', 'upperarm', 'forearm', 'hips', 'thigh', 'shin'], hideBase: ['belt', 'collar', 'cuffs', 'boots'],
    extras: [], hold: 'Staff', attack: 'Attack_Staff',
  },
  ranger: {
    hides: ['torso', 'hips'], hideBase: ['belt', 'collar'],
    extras: ['quiver'], hold: 'Bow', attack: 'Attack_Bow',
  },
  druid: {
    hides: ['torso', 'hips', 'thigh'], hideBase: ['belt', 'collar'],
    extras: [], hold: 'Staff', attack: 'Attack_Staff',
  },
};

/**
 * Rüstungen am Helden (build_armor.py): das Aussehen folgt der Seltenheit des Gegenstands
 * (0 gewöhnlich, 1 magisch, 2 selten, 3 legendär).
 *  defaultHelm   Kopfbedeckung ohne Helm-Gegenstand (Startkleidung), -1 = keine
 *  helmHidesHair je Stufe: verdeckt der Kopfschutz die Haare?
 *  family        Handschuhe/Stiefel: plate (Metall) oder soft (Leder)
 */
export const ARMOR = {
  knight:    { defaultHelm: -1, helmHidesHair: [true, true, true, true], family: 'plate' },
  sorceress: { defaultHelm: -1, helmHidesHair: [false, false, true, false], family: 'soft' },
  ranger:    { defaultHelm: 0, helmHidesHair: [true, true, true, true], family: 'soft' },
  druid:     { defaultHelm: 0, helmHidesHair: [false, false, true, false], family: 'soft' },
};
const RARITY_TIER = { common: 0, magic: 1, rare: 2, legendary: 3 };
export const armorTier = (item) => (item ? RARITY_TIER[item.rarity] ?? 0 : -1);

/** Welche Teile der Datei sichtbar sind (Name → true/false) */
export function heroPartFilter(classId, look = {}, equip = {}) {
  const o = CLASS_OUTFITS[classId] || CLASS_OUTFITS.knight;
  const a = ARMOR[classId] || ARMOR.knight;
  const hair = `hair_${look.hairStyle || 'kurz'}`;
  const bodyT = armorTier(equip.body);
  const helmT = equip.helm ? armorTier(equip.helm) : a.defaultHelm;
  const gloveT = armorTier(equip.gloves);
  const bootT = armorTier(equip.boots);
  // Ohne Körperrüstung: Leinen-Grundkleidung (deckt Rumpf, Arme, Hüfte)
  const hidden = new Set(bodyT >= 0 ? o.hides : ['torso', 'upperarm', 'forearm', 'hips']);
  if (gloveT >= 0) hidden.add('hand');
  if (bootT >= 0) hidden.add('foot');
  if (bootT >= 1) hidden.add('shin');
  const show = new Set([
    bodyT >= 0 ? `armor_body_${classId}_${bodyT}` : 'armor_body_linen',
    helmT >= 0 && `armor_helm_${classId}_${helmT}`,
    gloveT >= 0 && `armor_gloves_${classId}_${gloveT}`,
    bootT >= 0 && `armor_boots_${classId}_${bootT}`,
  ].filter(Boolean));
  const hairHidden = helmT >= 0 && a.helmHidesHair[helmT];
  return (name) => {
    if (name.startsWith('body_')) return !hidden.has(name.slice(5));
    if (name.startsWith('base_')) {
      const b = name.slice(5);
      return (bodyT < 0 ? b === 'boots' : !o.hideBase.includes(b)) && !(b === 'boots' && bootT >= 0);
    }
    if (name.startsWith('armor_')) return show.has(name);
    if (name.startsWith('outfit_')) return false;
    if (name.startsWith('hair_')) return !hairHidden && name === hair;
    if (/^(weapon_|quiver_|scabbard_)/.test(name)) return false;   // alte Dateien: Waffen kommen aus Gear.js
    return true;
  };
}

/**
 * Welche Modelle (assets/models/weapons) an welchen Andockpunkt des Helden kommen.
 * @returns [{ id: modelId, socket, legendary }]
 */
export function heroGear(classId, equip = {}) {
  const o = CLASS_OUTFITS[classId] || CLASS_OUTFITS.knight;
  const out = [];
  const w = equip.weapon, sh = equip.shield;
  if (w?.modelId) out.push({ id: w.modelId, slot: 'weapon', legendary: w.rarity === 'legendary' });
  if (sh?.modelId) out.push({ id: sh.modelId, slot: 'shield', legendary: sh.rarity === 'legendary' });
  if (o.extras.includes('quiver')) out.push({ id: 'quiver', slot: 'extra' });
  if (o.extras.includes('scabbard')) {
    const t = w?.modelId?.startsWith('sword_') ? w.modelId.slice(6) : '0';
    out.push({ id: `scabbard_${t}`, slot: 'extra' });
  }
  return out;
}

/** Animationen je Klasse: Spielzustand → Blender-Aktionen (erste vorhandene gewinnt) */
export function heroAnims(classId) {
  const o = CLASS_OUTFITS[classId] || CLASS_OUTFITS.knight;
  const h = o.hold;
  return {
    idle: [`Idle_${h}`, 'Idle'], walk: [`Run_${h}`, 'Run', 'Walk'], stroll: [`Walk_${h}`, 'Walk'],
    attack: [o.attack, 'Attack_Sword'], shoot: ['Attack_Bow', o.attack], cast: ['Cast'], dodge: ['Roll'], faint: ['Faint'],
    cheer: ['Cheer'], hit: ['Hit'], wave: ['Wave'], work: ['Work'],
  };
}
