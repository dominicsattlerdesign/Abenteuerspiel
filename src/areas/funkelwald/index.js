import { AREAS } from '../../data/areas.js';
import { buildForest } from '../../systems/ForestBuilder.js';
import { FOREST_CHESTS } from '../../data/chests.js';
import { Models } from '../../systems/Models.js';
import { placeLandmarks } from '../../systems/Landmarks.js';

/**
 * Szenen-Modul des Funkelwalds: wird erst beim Betreten geladen.
 * Größe, Licht und Startpunkte stehen in src/data/areas.js (AREAS.forest), Zonen,
 * Wegsteine und Arena in src/data/forest.js, Gegner-Lager in src/data/spawns.js.
 */
export default function funkelwald() {
  return {
    scene: AREAS.forest,
    waypoints: [],        // stehen schon in src/data/waypoints.js (aus forest.js)
    // Stimmungsorte (Hütte, Mühle, Turm, Ruine, Steinkreis) erst beim Betreten laden
    prepare: () => Models.load('landmarks'),
    build(game, world) {
      const landmarks = placeLandmarks(world);   // zuerst: hält ihren Platz von Deko und Truhen frei
      game.forest = buildForest(world);
      game.enemies.spawnForest(world, game.quest.clearedCamps || {});
      // Truhen an festen Orten (src/data/chests.js); Turm-Truhe sitzt auf der Markierung im Modell
      const spots = FOREST_CHESTS.map((c) => {
        const lm = c.at?.startsWith('landmark:') && landmarks.chestSpots[c.at.slice(9)];
        return lm ? { ...c, ...lm } : c;
      });
      game.loot.placeForestChests(world, spots);
      game.loot.checkChestCount('forest');
      game._addPortal(AREAS.forest.portal, 0x6fe0ff, '🏡 Dorf', 'Reisen: Dorf Sonnental',
        () => game.travel('village', AREAS.village.arrive));
      if (game.townPortalPos) game._addTownPortalInForest();
      // Spinnennetz-Tor zur Boss-Arena
      const gate = game.forest.gate;
      game.gateIt = { pos: gate.pos, range: 3.5, label: '🕸️ Spinnennetz-Tor', gate: true, action: () => game._gateMenu() };
      game.interactables.push(game.gateIt);
      game.bossFight = { state: 'closed', boss: null };
    },
  };
}
