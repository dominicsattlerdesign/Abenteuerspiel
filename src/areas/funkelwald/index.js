import { AREAS } from '../../data/areas.js';
import { buildForest, forestChestSpots } from '../../systems/ForestBuilder.js';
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
      game.enemies.spawnForest(world);
      game.loot.placeForestChests(world, [...forestChestSpots(world), ...landmarks.chests]);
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
