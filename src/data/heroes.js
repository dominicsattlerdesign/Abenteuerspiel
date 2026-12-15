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
 *  hidesHair  Kapuze verdeckt die Haare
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
    hides: ['torso', 'hips'], hideBase: ['belt', 'collar'], hidesHair: true,
    gear: ['weapon_bow_0', 'quiver_0'], hold: 'Bow', attack: 'Attack_Bow',
  },
  druid: {
    hides: ['torso', 'hips', 'thigh'], hideBase: ['belt', 'collar'],
    gear: ['weapon_staff_0'], hold: 'Staff', attack: 'Attack_Staff',
  },
};

/** Welche Teile der Datei sichtbar sind (Name → true/false) */
export function heroPartFilter(classId, look = {}) {
  const o = CLASS_OUTFITS[classId] || CLASS_OUTFITS.knight;
  const hair = `hair_${look.hairStyle || 'kurz'}`;
  return (name) => {
    if (name.startsWith('body_')) return !o.hides.includes(name.slice(5));
    if (name.startsWith('base_')) return !o.hideBase.includes(name.slice(5));
    if (name.startsWith('outfit_')) return name === `outfit_${classId}`;
    if (name.startsWith('hair_')) return !o.hidesHair && name === hair;
    if (/^(weapon_|quiver_|scabbard_)/.test(name)) return o.gear.includes(name);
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
