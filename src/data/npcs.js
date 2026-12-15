/**
 * Dorfbewohner aus dem gemeinsamen Grundkörper (blender/build_villagers.py).
 * Die Beschreibung steht in npcs.json – dieselbe Datei liest auch das Blender-Skript.
 *
 * Je Körperform gibt es eine Datei npc_<körper>.glb (Schlüssel `npc_<körper>` in models.js).
 * Ein Bewohner zeigt davon nur seine Teile: Körperzonen (ohne die von Kleidern verdeckten),
 * Frisur, Bart, Kleidungsstücke und Werkzeug.
 */
import SPEC from './npcs.json';

export const NPC_SPEC = SPEC;
const ZONES = ['head', 'torso', 'upperarm', 'forearm', 'hand', 'hips', 'thigh', 'shin', 'foot'];
const hex = (s) => parseInt(String(s).slice(1), 16);

/** Beschreibung eines Bewohners (oder null) */
export function npcDef(id) { return SPEC.npcs[id] || null; }

/** Modell-Schlüssel (models.js) des Bewohners */
export function npcModelKey(id) { return `npc_${SPEC.npcs[id].body}`; }

/** Farben als Zahlen: skin, hair, cloth, cloth2, pants */
export function npcColors(id) {
  const out = {};
  for (const [k, v] of Object.entries(SPEC.npcs[id]?.colors || {})) out[k] = hex(v);
  return out;
}

/** Welche Teile der Datei der Bewohner zeigt */
export function npcPartFilter(id) {
  const n = SPEC.npcs[id];
  const hidden = new Set();
  for (const p of n.pieces || []) for (const z of SPEC.pieces[p]?.hides || []) hidden.add(z);
  const keep = new Set(ZONES.filter((z) => !hidden.has(z)).map((z) => `body_${z}`));
  for (const p of n.pieces || []) keep.add(`outfit_${p}`);
  if (n.hair) keep.add(`hair_${n.hair}`);
  if (n.beard) keep.add(`beard_${n.beard}`);
  if (n.tool) keep.add(`tool_${n.tool}`);
  // Blender hängt bei doppelten Namen „.001“ an, GLTFLoader macht daraus „_1“
  return (name) => keep.has(name.replace(/([._]\d+)+$/, ''));
}

/** Eigene Animationen (z. B. Gehstock-Haltung, Fegen statt Hämmern) – ergänzt VILLAGER_ANIMS */
export function npcAnims(id, base) {
  const own = SPEC.npcs[id]?.anims || {};
  const out = { ...base };
  for (const [state, clip] of Object.entries(own)) out[state] = [clip, ...(base[state] || [])];
  return out;
}

/** Körperformen (für models.js) */
export const NPC_BODIES = Object.keys(SPEC.bodies);
