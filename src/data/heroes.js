/**
 * Spielfiguren aus Blender (blender/build_heroes.py → held_m.glb / held_w.glb).
 *
 * Jede Datei enthält alle Teile; hier steht, was eine Klasse davon zeigt:
 *   body_<zone>     Körperzonen – Kleidung blendet verdeckte Zonen aus (spart Dreiecke,
 *                   nichts schaut durch die Kleidung)
 *   hair_<frisur>   Frisur (unter Kapuze/Helm ausgeblendet)
 *   base_<teil>     Grundkleidung: belt, collar, cuffs, boots
 *   outfit_<klasse> Startkleidung der Klasse
 *   weapon_…, quiver_0, scabbard_0   Startwaffen (hängen an den Hand-/Rückenknochen)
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
 *  gear       Waffen und Zubehör
 *  hold       Haltung beim Stehen/Laufen (Idle_<hold>, Run_<hold>)
 *  attack     Angriffs-Animation des Standardangriffs
 */
export const CLASS_OUTFITS = {
  knight: {
    hides: ['torso', 'upperarm', 'forearm', 'hips'], hideBase: ['belt', 'collar', 'cuffs'],
    gear: ['weapon_sword_0', 'weapon_shield_0', 'scabbard_0'], hold: 'Sword', attack: 'Attack_Sword',
  },
  sorceress: {
    hides: ['torso', 'upperarm', 'forearm', 'hips', 'thigh', 'shin'], hideBase: ['belt', 'collar', 'cuffs', 'boots'],
    gear: ['weapon_staff_0'], hold: 'Staff', attack: 'Attack_Staff',
  },
  ranger: {
    hides: ['torso', 'hips'], hideBase: ['belt', 'collar'],
    gear: ['weapon_bow_0', 'quiver_0'], hold: 'Bow', attack: 'Attack_Bow',
  },
  druid: {
    hides: ['torso', 'hips', 'thigh'], hideBase: ['belt', 'collar'],
    gear: ['weapon_staff_0'], hold: 'Staff', attack: 'Attack_Staff',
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
  const bodyT = Math.max(0, armorTier(equip.body));
  const helmT = equip.helm ? armorTier(equip.helm) : a.defaultHelm;
  const gloveT = armorTier(equip.gloves);
  const bootT = armorTier(equip.boots);
  const hidden = new Set(o.hides);
  if (gloveT >= 0) hidden.add('hand');
  if (bootT >= 0) hidden.add('foot');
  if (bootT >= 1) hidden.add('shin');
  const show = new Set([
    `armor_body_${classId}_${bodyT}`,
    helmT >= 0 && `armor_helm_${classId}_${helmT}`,
    gloveT >= 0 && `armor_gloves_${a.family}_${gloveT}`,
    bootT >= 0 && `armor_boots_${a.family}_${bootT}`,
  ].filter(Boolean));
  const hairHidden = helmT >= 0 && a.helmHidesHair[helmT];
  // Waffen (und der Schild des Ritters) folgen der Seltenheit der angelegten Waffe
  const weaponT = Math.max(0, armorTier(equip.weapon));
  const shieldT = armorTier(equip.shield);
  const gear = new Set(o.gear.filter((g) => g.startsWith('weapon_')).map((g) => g.startsWith('weapon_shield')
    ? (shieldT >= 0 ? `weapon_shield_${shieldT}` : '') : g.replace(/_\d+$/, `_${weaponT}`)));
  return (name) => {
    if (name.startsWith('body_')) return !hidden.has(name.slice(5));
    if (name.startsWith('base_')) {
      const b = name.slice(5);
      return !o.hideBase.includes(b) && !(b === 'boots' && bootT >= 0);
    }
    if (name.startsWith('armor_')) return show.has(name);
    if (name.startsWith('outfit_')) return false;
    if (name.startsWith('hair_')) return !hairHidden && name === hair;
    if (name.startsWith('weapon_')) return gear.has(name);
    if (/^(quiver_|scabbard_)/.test(name)) return o.gear.includes(name);
    return true;
  };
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
