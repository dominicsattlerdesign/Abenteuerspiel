/**
 * Dienste der geretteten Bewohner von Sonnental (Teil E3) – alle Zahlen an einem Ort.
 * Freigeschaltet, sobald das Haus der Person fertig ist (Baustufe 'fertig', src/systems/Settlement.js).
 */
export const SERVICES = {
  // Rettung: kleine Belohnung beim Befreien
  rescue: { gold: 25, xpPerLevel: 6, walkTime: 6, beamTime: 1.4, foundRange: 16, freeRange: 2.8 },

  // Jorin: Bögen und Köcher (Stufe wie beim Schmied, aber nur Bogen/Köcher, etwas bessere Seltenheit)
  bogenhandel: { count: 6, bows: 3, rarity: { common: 45, magic: 38, rare: 15, legendary: 2 } },

  // Wilma: Elementtrank – eine Weile mehr Schaden mit einem Element
  elementtraenke: { price: 40, pricePerLevel: 3, bonus: 35, time: 90 },

  // Tarek: seltene Wüstenware, neu bei jeder Rückkehr ins Dorf
  wuestenwaren: { count: 7, rarity: { common: 20, magic: 45, rare: 30, legendary: 5 } },

  // Selma: Fertigkeitsbaum günstiger zurücksetzen (Anteil vom Preis bei Oma Linde), Truhenkarte
  skill_reset: { factor: 0.5 },
  truhen_karte: { price: 60 },

  // Ayla: Gegenstand verbessern (+% Schaden/Rüstung, höchstens maxSteps-mal)
  verbessern: { percent: 8, maxSteps: 3, baseCost: 30, perLevel: 6, stepMult: 1.6 },
};

/** Preis für Aylas Verbesserung: teurer je Level und je Stufe */
export function upgradeCost(item) {
  const V = SERVICES.verbessern, step = item.upg || 0;
  return Math.round((V.baseCost + V.perLevel * (item.level || 1)) * Math.pow(V.stepMult, step));
}
