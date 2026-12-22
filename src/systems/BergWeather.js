import * as THREE from 'three';
import { Snowfall, Puffs } from './Snow.js';
import { Flames } from './FrostFx.js';
import { snowAmount } from '../data/village.js';
import { FROST_DETAIL } from '../data/frostDetail.js';

/**
 * Kleine Wetterzone im Bergviertel von Sonnental (Frostzinnen, Schritt 8):
 *  - es schneit leicht, sobald die Figur im Viertel ist (Stärke nach snowAmount, weicher Rand)
 *  - Atemwolken vor dem Mund
 *  - Feuerschale auf dem Platz mit Flammen, Funken und warmem Licht
 * Der Boden ist über areas.js → village.groundTint verschneit (immer, auch wenn es gerade nicht schneit).
 */
export const BERG_WEATHER = { snow: 0.32, breathFrom: 0.55 };

export class BergWeather {
  constructor(game, world, fires = []) {
    this.game = game;
    this.world = world;
    this.snow = new Snowfall(world.root);
    this.puffs = new Puffs(world.root, 60);
    this.flames = fires.length ? new Flames(world.root, fires.map((p) => ({ x: p.x, y: p.y, z: p.z, s: 1.2, ground: true, warm: true })), world.heightAt.bind(world)) : null;
    this.breathT = 1;
    this.t = 0;
  }

  update(dt, player) {
    this.t += dt;
    const p = player.position, k = snowAmount(p.x, p.z);
    this.snow.set(k * BERG_WEATHER.snow, 0.25, 0.1);
    this.snow.update(dt, this.game.rig.camera, p);
    this.breathT -= dt;
    if (this.breathT <= 0) {
      const B = FROST_DETAIL.breath;
      this.breathT = B.every[0] + Math.random() * (B.every[1] - B.every[0]);
      if (k > BERG_WEATHER.breathFrom) this.puffs.breath(p.x, p.y + 1.45, p.z, player.facing ?? 0, B.size * 0.85);
    }
    this.puffs.update(dt);
    this.flames?.update(dt, this.t, null);
  }

  dispose() {
    this.snow.dispose();
    this.puffs.dispose();
    this.flames?.dispose();
  }
}
