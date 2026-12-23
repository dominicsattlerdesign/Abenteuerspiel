import { AREAS } from '../../data/areas.js';
import { buildForest } from '../../systems/ForestBuilder.js';
import { FOREST_CHESTS } from '../../data/chests.js';
import { Models } from '../../systems/Models.js';
import { placeLandmarks } from '../../systems/Landmarks.js';
import { ForestDetail } from '../../systems/ForestDetail.js';
import { ForestLife } from '../../systems/ForestLife.js';
import { chunkInstances } from '../../systems/Chunks.js';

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
    prepare: () => Promise.all([Models.load('landmarks'), Models.load('forestlife'), ...['tier_reh', 'tier_hirsch', 'tier_fuchs', 'tier_kaninchen', 'tier_eichhoernchen', 'tier_vogel', 'tier_eule'].map((m) => Models.load(m))]),
    build(game, world) {
      const landmarks = placeLandmarks(world);   // zuerst: hält ihren Platz von Deko und Truhen frei
      game.forest = buildForest(world);
      // Lebendiger Wald: Pflanzen, Wegränder, Schlucht mit Brücke (ForestDetail), Tiere, Wind, Geräusche (ForestLife)
      const detail = new ForestDetail(world);
      chunkInstances(detail.root, 56);   // größere Abschnitte: weniger Draw Calls bei vielen kleinen Pflanzen
      world._collectCullables(); world.applyQuality();
      const life = game.forestLife = new ForestLife(game, world, detail);
      world.tickers.push((dt) => life.update(dt));
      world.disposers.push(() => { life.dispose(); if (game.forestLife === life) game.forestLife = null; });
      game.enemies.spawnForest(world, game.quest.clearedCamps || {});
      // Truhen an festen Orten (src/data/chests.js); Turm-Truhe sitzt auf der Markierung im Modell
      const spots = FOREST_CHESTS.map((c) => {
        const lm = c.at?.startsWith('landmark:') && landmarks.chestSpots[c.at.slice(9)];
        return lm ? { ...c, ...lm } : c;
      });
      game.loot.placeForestChests(world, spots);
      game.loot.checkChestCount('forest');
      game._addPortal(AREAS.forest.portal, 0x6fe0ff, ':home: Dorf', 'Reisen: Dorf Sonnental',
        () => game.travel('village', AREAS.village.arrive));
      if (game.townPortalPos) game._addTownPortalInForest();
      // Spinnennetz-Tor zur Boss-Arena
      const gate = game.forest.gate;
      game.gateIt = { pos: gate.pos, range: 3.5, label: ':web: Spinnennetz-Tor', gate: true, action: () => game._gateMenu() };
      game.interactables.push(game.gateIt);
      game.bossFight = { state: 'closed', boss: null };
    },
  };
}
