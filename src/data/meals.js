/**
 * Mahlzeiten von Eisfischer Olaf (Fischerhütte im Bergviertel, Frostzinnen Schritt 8).
 * Jede Mahlzeit wirkt eine Weile; es wirkt immer nur EINE – eine neue ersetzt die alte.
 *   regen   Leben pro Sekunde in Prozent des Höchstlebens (zusätzlich zur normalen Erholung)
 *   elem    + % Schaden für alle Treffer mit Element (Feuer, Frost, Blitz, Natur)
 *   warm    Kälte steigt um so viel Prozent langsamer (src/systems/Cold.js)
 * Preis = price + perLevel × Level der Figur.
 * Wirkung im Spiel: Player.update (regen), EnemyManager.damage (elem), Cold.update (warm).
 */
export const MEALS = {
  fischsuppe: { name: 'Fischsuppe', icon: ':meal:', text: 'Leben kommt viel schneller zurück', regen: 1.2, time: 150, price: 25, perLevel: 3, color: 0xffb070 },
  pilzpfanne: { name: 'Pilzpfanne', icon: ':meal:', text: 'Mehr Schaden mit allen Elementen', elem: 20, time: 150, price: 30, perLevel: 4, color: 0xd8a060 },
  raeucherfisch: { name: 'Räucherforelle', icon: ':fish:', text: 'Die Kälte kriecht langsamer heran', warm: 35, time: 240, price: 20, perLevel: 2, color: 0xe0c090 },
};
export const MEAL_ORDER = ['fischsuppe', 'pilzpfanne', 'raeucherfisch'];

export const mealPrice = (id, level) => MEALS[id].price + MEALS[id].perLevel * level;
