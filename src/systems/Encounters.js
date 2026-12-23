import * as THREE from 'three';
import { Models } from './Models.js';
import { Stats } from './Stats.js';
import { scanMarks } from './VillageBuilder.js';
import { ENCOUNTERS, MERCHANT_EVENT as ME, encounterPos } from '../data/npcs.js';
import { forestPathX, zoneAt } from '../data/forest.js';
import { glutsandPathX, glutsandZoneAt } from '../data/glutsand.js';
import { frostPathX, frostZoneAt } from '../data/frostzinnen.js';
import { generateItem } from './Items.js';
import { INVENTORY } from '../data/items.js';

const PATH_X = { forest: forestPathX, glutsand: glutsandPathX, frostzinnen: frostPathX };
const ZONE_AT = { forest: zoneAt, glutsand: glutsandZoneAt, frostzinnen: frostZoneAt };

/**
 * Begegnungen in den Gebieten (Teil E2): Wanderer, Schatzsucherin, Späher (Tipps, Tausch, kleine Aufträge)
 * und das Zufallsereignis „Händlerwagen in Not“.
 */
export class Encounters {
  constructor(game) {
    this.game = game;
    this.cart = null;
  }

  build(world, areaId) {
    this.cart = null;
    const pathX = PATH_X[areaId];
    if (!pathX) return;
    const g = this.game;
    for (const e of ENCOUNTERS) {
      if (e.area !== areaId) continue;
      const { x, z } = encounterPos(e, pathX);
      const n = g.spawnAreaNpc(e.look, e.icon, x, z, e.face);
      n.name = e.name; n.id = e.id;
      const it = g.interactables[g.interactables.length - 1];
      it.label = `Sprechen: ${e.name}`;
      it.action = () => g._talkTo(e.id);
    }
    if (Math.random() < ME.chance) this._cart(world, areaId);
  }

  isEncounter(id) { return ENCOUNTERS.some((e) => e.id === id) || id === 'merchant'; }

  /** Ansprechen (nach den Aufträgen): Tipp und ggf. Tausch */
  talk(id) {
    if (id === 'merchant') { this._talkCart(); return true; }
    const e = ENCOUNTERS.find((q) => q.id === id);
    if (!e) return false;
    const g = this.game, p = g.player;
    const tip = e.tipps[Math.floor(Math.random() * e.tipps.length)];
    const options = [];
    if (e.tausch) {
      const T = e.tausch;
      options.push({ label: `:refresh: ${T.text}`, action: () => {
        if (p.inventory.gold < T.nimmt.gold) { g.hud.toast('Nicht genug Gold! :coin:'); g.audio.play('error'); return; }
        if (T.gibt.potions?.health && p.potions.health >= INVENTORY.maxPotions) { g.hud.toast('Mehr Tränke passen nicht in deine Tasche!'); g.audio.play('error'); return; }
        p.inventory.gold -= T.nimmt.gold;
        for (const k of ['health', 'mana']) p.potions[k] = Math.min(INVENTORY.maxPotions, p.potions[k] + (T.gibt.potions?.[k] || 0));
        g.audio.play('coin');
        g.hud.setPlayer(p);
        g.hud.toast('Getauscht! :merchant:');
        g.menu.close();
      } });
    }
    options.push({ label: ':talk: Mach’s gut!', action: () => g.menu.close() });
    g._showMenu({ icon: e.icon, title: e.name, text: `„${tip}“`, options });
    return true;
  }

  // ---------------------------------------------------------------- Händlerwagen
  _cart(world, areaId) {
    const g = this.game, spot = ME.spots[areaId][Math.floor(Math.random() * ME.spots[areaId].length)];
    const x = PATH_X[areaId](spot.path) + spot.dx, z = spot.path;
    const holder = new THREE.Group();
    holder.position.set(x, world.heightAt(x, z), z);
    holder.rotation.y = spot.dx > 0 ? -0.6 : 0.6;
    const obj = Models.has('settlement') ? Models.part('settlement', 'merchant_cart') : null;
    if (obj) { holder.add(obj); world.root.add(holder); scanMarks(world, holder); }
    const nx = x - Math.sign(spot.dx) * 1.8, nz = z + 1.2;
    const n = g.spawnAreaNpc(ME.look, ME.icon, nx, nz, holder.rotation.y);
    n.name = ME.name; n.id = 'merchant';
    const it = g.interactables[g.interactables.length - 1];
    it.label = `Sprechen: ${ME.name}`;
    it.action = () => g._talkTo('merchant');
    const zone = ZONE_AT[areaId](z);
    const grp = { zone: { mix: zone.mix, level: zone.level, cap: zone.cap }, cfg: { strong: 0.25 }, x: x + Math.sign(spot.dx) * -3.5, z: z + 2.5, count: ME.guards };
    g.enemies._spawnGroup(grp);
    this.cart = { x, z, n, grp, level: Math.round((zone.level[0] + zone.level[1]) / 2), state: 'danger', seen: false };
  }

  update(dt, player) {
    const c = this.cart, g = this.game;
    if (!c) return;
    const d = Math.hypot(player.position.x - c.x, player.position.z - c.z);
    if (!c.seen && d < 18) {
      c.seen = true;
      g.hud.showBanner(`${ME.icon} ${ME.name} in Not!`, 'Gegner umzingeln seinen Wagen – hilf ihm!', 2.8);
      g.hud.toast(`${ME.icon} „${ME.text.help}“`);
      g.audio.play('questNew');
    }
    if (c.state === 'danger' && !c.grp.alive.some((e) => !e.dead)) {
      c.state = 'safe';
      if (c.seen) g.hud.toast(`${ME.icon} ${ME.name}: „Sie sind weg! Komm her, ich will dir danken!“`);
      g._refreshLabels();
    }
  }

  isWaiting(id) { return id === 'merchant' && this.cart?.state === 'safe'; }

  _talkCart() {
    const g = this.game, c = this.cart, p = g.player;
    if (!c) return;
    if (c.state === 'danger') { g._say(ME.icon, ME.name, `„${ME.text.help}“`); return; }
    if (c.state === 'done') { g._say(ME.icon, ME.name, `„${ME.text.after}“`); return; }
    c.state = 'done';
    const R = ME.reward, gold = R.goldBase + R.goldPerLevel * c.level;
    p.inventory.gold += gold;
    p.potions.health = Math.min(INVENTORY.maxPotions, p.potions.health + R.potions);
    const lines = [`+${gold} :coin:`, `+${R.potions} :potion_life:`];
    if (Math.random() < R.itemChance) {
      const it = generateItem({ level: Math.max(c.level, p.level), rarity: 'magic', classId: p.classId });
      Stats.item('händlerwagen', it.rarity);
      if (!p.inventory.add(it)) g.loot.dropItem(it, p.position);
      lines.push(`<span class="r-${it.rarity}">${it.name}</span>`);
    }
    g.audio.play('questDone');
    g.hud.setPlayer(p);
    g._refreshLabels();
    g._showMenu({ icon: ME.icon, title: ME.name, text: `„${ME.text.thanks}“<br><small>${lines.join(' · ')}</small>`,
      options: [{ label: ':celebrate: Danke!', action: () => g.menu.close() }] });
    g._save(false);
  }

  mapSymbols(areaId) {
    const c = this.cart;
    if (!c || !c.seen || c.state === 'done' || this.game.world.areaId !== areaId) return [];
    return [{ x: c.x, z: c.z, icon: ME.icon, label: `${ME.name} in Not`, ring: 'rgba(255,170,120,.95)' }];
  }
}
