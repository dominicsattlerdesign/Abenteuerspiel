import { ensureNextId } from './Items.js';
import { STORAGE_KEYS } from './Storage.js';

/**
 * Spielstand im Browser speichern (localStorage).
 * Automatisch beim Betreten des Dorfs, manuell im Pausenmenü.
 */
const KEY = STORAGE_KEYS.save;
export const SAVE_VERSION = 3;

export const SaveGame = {
  has() {
    try { return !!localStorage.getItem(KEY); } catch { return false; }
  },

  /** Kurzinfo für den Titelbildschirm */
  peek() {
    const d = this.load();
    return d ? { name: d.player.name, classId: d.player.classId, body: d.player.colors?.body, level: d.player.level, savedAt: d.savedAt } : null;
  },

  save(game) {
    const data = {
      // 2: großer gemeinsamer Fertigkeitsbaum, Nebenhand statt Schild-Platz
      // 3: Frostzinnen – Kälte/Tee, Bergviertel (Frieda, Olaf, Linus), Element-Kristalle (player.crystals,
      //    item.crystal), Friedas Karten (quest.maps), aufgetaute Truhen (quest.thawedChests)
      version: SAVE_VERSION,
      savedAt: Date.now(),
      player: game.player.serialize(),
      stash: game.stash,
      shopStock: game.shopStock,
      postStock: game.postStock,           // Ware der Händlerin am Handelsposten (Glutsand)
      mountStock: game.mountStock,         // Pelzware von Händler Gunnar (Frostzinnen)
      settlement: game.settlement?.toSave(),   // gerettete Bewohner + Baustufen
      services: game.services?.toSave(),       // Ware der Bewohner-Läden
      quest: game.quest,
      waypoints: game.waypoints,
      lastWaypoint: game.lastWaypoint,
      areas: { unlocked: [...(game.areasUnlocked || [])], seen: [...(game.areasSeen || [])] },   // freigeschaltet / auf der Karte gesehen
      mapReveal: game.mapData?.serialize(),
      lootState: game.lootState,          // Glücksbonus-Zähler (Gegenstände seit dem letzten Legendären)
      defeated: game.enemies.defeated,
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn('Speichern fehlgeschlagen', e);
      return false;
    }
  },

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      migrate(d);
      const inv = d.player.inventory;
      ensureNextId([...inv.bag, ...Object.values(inv.equipment), ...(d.stash || []), ...(d.shopStock || []), ...(d.postStock || []), ...(d.mountStock || [])]);
      return d;
    } catch (e) {
      console.warn('Spielstand beschädigt', e);
      return null;
    }
  },

  remove() { try { localStorage.removeItem(KEY); } catch { /* egal */ } },
};

/** Ältere Spielstände auf den neuesten Stand bringen (fehlende Felder mit Startwerten) */
function migrate(d) {
  if ((d.version || 1) < 3) {
    d.player.crystals ||= { fire: 0, frost: 0, lightning: 0, nature: 0 };
    d.quest ||= {};
    d.quest.maps ||= {};
    d.quest.thawedChests ||= [];
    d.mountStock ||= [];
  }
  d.version = SAVE_VERSION;
}
