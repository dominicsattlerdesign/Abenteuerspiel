/**
 * Namen der Browser-Speicher (localStorage) und Übernahme alter Daten.
 *
 * Bis Dezember 2026 hieß das Spiel „Funkelwald-Abenteuer“ und speicherte unter „funkelwald-…“.
 * Seit der Umbenennung in „Abenteuer in Kaladronien“ heißen die Schlüssel „kaladronien-…“.
 * Beim ersten Start mit dem neuen Namen werden Spielstand, Optionen und Debug-Statistik
 * einmal kopiert. Die alten Einträge bleiben als Sicherung liegen (werden nicht mehr gelesen);
 * nur die alten Kartenbilder (reiner Zwischenspeicher, werden neu gemalt) werden gelöscht.
 *
 * Diese Datei wird vor allen anderen geladen (SaveGame, Settings, Stats und MapData holen
 * ihre Schlüssel von hier), deshalb läuft die Übernahme garantiert vor dem ersten Lesen.
 */
export const STORAGE_KEYS = {
  save: 'kaladronien-save-v1',
  settings: 'kaladronien-settings-v1',
  stats: 'kaladronien-debug-stats-v1',
  mapImage: 'kaladronien-karte-',   // + Gebiets-ID
};

/** alter Schlüssel → neuer Schlüssel */
export const LEGACY_KEYS = {
  'funkelwald-abenteuer-save-v1': STORAGE_KEYS.save,
  'funkelwald-abenteuer-settings-v1': STORAGE_KEYS.settings,
  'funkelwald-debug-stats-v1': STORAGE_KEYS.stats,
};
const LEGACY_MAP_IMAGE = 'funkelwald-karte-';

/** Kopiert alte Einträge, falls es unter dem neuen Namen noch nichts gibt. Gibt die Zahl der übernommenen Einträge zurück. */
export function migrateLegacyStorage(ls = globalThis.localStorage) {
  let moved = 0;
  try {
    if (!ls) return 0;
    for (const [oldKey, newKey] of Object.entries(LEGACY_KEYS)) {
      const old = ls.getItem(oldKey);
      if (old != null && ls.getItem(newKey) == null) { ls.setItem(newKey, old); moved++; }
    }
    for (let i = ls.length - 1; i >= 0; i--) {
      const k = ls.key(i);
      if (k?.startsWith(LEGACY_MAP_IMAGE)) ls.removeItem(k);
    }
  } catch { /* privat-Modus, Speicher voll o. ä.: dann eben ohne Übernahme */ }
  if (moved) console.info(`Kaladronien: ${moved} alte Speicherdaten aus „Funkelwald-Abenteuer“ übernommen`);
  return moved;
}

migrateLegacyStorage();
