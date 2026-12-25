import { loadout } from '../systems/Loadout.js';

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
  { id: 'm', label: 'Mann', icon: ':person:' },
  { id: 'w', label: 'Frau', icon: ':person:' },
];

/** Frisuren zur Auswahl (Reihenfolge = Auswahlreihe) */
export const HAIR_STYLES = [
  { id: 'kurz', label: 'Kurz' },
  { id: 'wuschel', label: 'Wuschelig' },
  { id: 'lang', label: 'Lang' },
  { id: 'zopf', label: 'Zopf' },
  { id: 'dutt', label: 'Dutt' },
];

/** Bärte zur Auswahl: Teil beard_<id> (build_heroes.py); „stoppel“ ist nur ein Bartschatten im Shader */
export const BEARDS = [
  { id: 'kein', label: 'Kein' },
  { id: 'stoppel', label: 'Stoppeln' },
  { id: 'kinn', label: 'Kinnbart' },
  { id: 'schnauzer', label: 'Schnauzer' },
  { id: 'voll', label: 'Vollbart' },
];

/** Gesichter zur Auswahl: Gewichte der Formziele (−1..1) aus build_human.py MORPHS */
export const FACE_PRESETS = [
  { id: 'weich', label: 'Weich', shape: {} },
  { id: 'rund', label: 'Rund', shape: { face_round: 0.8, face_long: -0.3 } },
  { id: 'schmal', label: 'Schmal', shape: { face_long: 0.8, face_round: -0.3 } },
  { id: 'kantig', label: 'Kantig', shape: { face_square: 0.9 } },
  { id: 'knollig', label: 'Knubbelnase', shape: { nose_big: 0.9, face_round: 0.3 } },
  { id: 'stupsig', label: 'Stupsnase', shape: { nose_big: -0.6, face_long: -0.4 } },
];

/** Narben zur Auswahl (Lage: src/data/heroDetail.js FACE.scars) */
export const SCARS = [
  { id: null, label: 'Keine' },
  { id: 'auge', label: 'Über dem Auge' },
  { id: 'wange', label: 'Wange' },
  { id: 'kinn', label: 'Kinn' },
];

/** Sommersprossen zur Auswahl (Stärke 0..1) */
export const FRECKLES = [{ value: 0, label: 'Keine' }, { value: 0.5, label: 'Ein paar' }, { value: 1, label: 'Viele' }];

/** Augenfarben zur Auswahl */
export const EYE_COLORS = [0x4f7fb8, 0x5a8a4a, 0x7a5232, 0x4a3426, 0x7a8a96, 0xb08a3a];

/** Klassennamen je Körperform */
export const CLASS_NAMES = {
  knight: { m: 'Ritter', w: 'Ritterin' },
  sorceress: { m: 'Zauberer', w: 'Zauberin' },
  ranger: { m: 'Waldläufer', w: 'Waldläuferin' },
  druid: { m: 'Druide', w: 'Druidin' },
};

/** Standard-Körperform und -Frisur je Klasse (Charaktererstellung) */
export const CLASS_LOOK_DEFAULTS = {
  knight: { body: 'm', hairStyle: 'kurz', beard: 'stoppel' },
  sorceress: { body: 'w', hairStyle: 'lang' },
  ranger: { body: 'm', hairStyle: 'wuschel' },
  druid: { body: 'w', hairStyle: 'dutt' },
};

/**
 * Startausrüstung je Klasse.
 *  hides      Körperzonen unter der Kleidung
 *  hideBase   Grundkleidung, die das Outfit ersetzt
 *  (Haltung und Angriff folgen der Waffe: heroAnims; Köcher und Scheide: heroGear)
 */

export const CLASS_OUTFITS = {
  knight: {
    hides: ['torso', 'upperarm', 'forearm', 'hips'], hideBase: ['belt', 'collar', 'cuffs'],
  },
  sorceress: {
    hides: ['torso', 'upperarm', 'forearm', 'hips', 'thigh', 'shin'], hideBase: ['belt', 'collar', 'cuffs', 'boots'],
  },
  ranger: {
    hides: ['torso', 'hips'], hideBase: ['belt', 'collar'],
  },
  druid: {
    hides: ['torso', 'hips', 'thigh'], hideBase: ['belt', 'collar'],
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
  const beard = `beard_${look.beard || 'kein'}`;
  const beardHidden = hairHidden && helmT >= 2;   // geschlossene Helme
  return (name) => {
    if (name.startsWith('body_')) return !hidden.has(name.slice(5));
    if (name.startsWith('base_')) {
      const b = name.slice(5);
      return (bodyT < 0 ? b === 'boots' : !o.hideBase.includes(b)) && !(b === 'boots' && bootT >= 0);
    }
    if (name.startsWith('armor_')) return show.has(name);
    if (name.startsWith('outfit_')) return false;
    if (name.startsWith('hair_')) return !hairHidden && name === hair;
    if (name.startsWith('beard_')) return !beardHidden && name === beard;
    if (/^(weapon_|quiver_|scabbard_)/.test(name)) return false;   // alte Dateien: Waffen kommen aus Gear.js
    return true;
  };
}

/**
 * Welche Modelle (assets/models/weapons) an welchen Andockpunkt des Helden kommen.
 * Haupthand: Schwert/Axt/Kolben rechts, Stab rechts, Bogen links.
 * Nebenhand: Schild am linken Unterarm, zweite Einhandwaffe in der linken Hand, Köcher auf dem Rücken.
 * Mit Schwert in der Haupthand hängt die passende Scheide am Gürtel.
 * @returns [{ id: modelId, slot, socket?, legendary }]
 */
export function heroGear(classId, equip = {}) {
  const out = [];
  const w = equip.weapon, off = equip.offhand;
  if (w?.modelId) out.push({ id: w.modelId, slot: 'weapon', legendary: w.rarity === 'legendary' });
  if (off?.modelId) {
    const socket = off.slot === 'shield' ? 'shield' : off.slot === 'quiver' ? 'quiver' : 'sword_l';
    out.push({ id: off.modelId, slot: 'offhand', socket, legendary: off.rarity === 'legendary' });
  }
  // Scheide nur zu den normalen Schwertern (Regions- und Boss-Schwerter haben andere Klingenformen)
  if (/^sword_\d$/.test(w?.modelId || '')) out.push({ id: `scabbard_${w.modelId.slice(6)}`, slot: 'extra' });
  return out;
}

/** Angriffs-Animation je Waffenfamilie */
const FAMILY_ATTACK = { sword: 'Attack_Sword', axe: 'Attack_Sword', mace: 'Attack_Sword', bow: 'Attack_Bow',
  staff: 'Attack_Staff', nature: 'Attack_Staff' };

/** Animationen nach Ausrüstung: Spielzustand → Blender-Aktionen (erste vorhandene gewinnt) */
export function heroAnims(classId, equip = {}) {
  const L = loadout(equip);
  const h = L.hold;
  const attack = L.dual ? 'Attack_Dual_R' : FAMILY_ATTACK[L.family] || 'Attack_Sword';
  return {
    idle: [`Idle_${h}`, 'Idle'], walk: [`Run_${h}`, 'Run', 'Walk'], stroll: [`Walk_${h}`, 'Walk'],
    attack: [attack, 'Attack_Sword'], attackL: ['Attack_Dual_L', attack], spin: L.dual ? ['Spin_Dual', attack] : [attack],
    shoot: ['Attack_Bow', attack], cast: ['Cast'], dodgeF: ['Dodge_F'], dodgeB: ['Dodge_B'], dodgeL: ['Dodge_L'], dodgeR: ['Dodge_R'], faint: ['Faint'], block: ['Block', 'Hit'],
    cheer: ['Cheer'], hit: ['Hit'], wave: ['Wave'], work: ['Work'],
  };
}
