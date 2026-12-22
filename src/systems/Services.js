import { generateItem, shopStock } from './Items.js';
import { RESCUE_NPCS, rescueById } from '../data/npcs.js';
import { SERVICES, upgradeCost } from '../data/services.js';
import { ELEMENTS, ELEMENT_ORDER } from '../data/elements.js';
import { TREE_RULES } from '../data/skilltree.js';
import { AREA_LEVELS } from '../data/areas.js';
import { SLOTS } from '../data/items.js';
import { FOREST_CHESTS } from '../data/chests.js';
import { FROST_CHESTS } from '../data/frostzinnen.js';
import { GLUTSAND_CHESTS } from '../data/glutsand.js';

const pickRarity = (chances) => {
  let r = Math.random() * 100;
  for (const k of ['common', 'magic', 'rare', 'legendary']) { if (r < chances[k]) return k; r -= chances[k]; }
  return 'common';
};
const itemLevel = (p) => Math.max(1, p.level + Math.floor(Math.random() * 3) - 1);

/**
 * Dienste der geretteten Bewohner (Teil E3). Gespräch je nach Baustufe:
 *  'leer' (noch nicht da) · 'geruest' (baut noch: kurzer Gruß) · 'fertig' (Dienste)
 */
export class Services {
  constructor(game) {
    this.game = game;
    this.stock = {};     // { jorin: [...], tarek: [...] } – neu nach jeder Rückkehr ins Dorf
  }

  isSettler(id) { return RESCUE_NPCS.some((r) => r.id === id); }
  restock() { this.stock = {}; }
  toSave() { return { stock: this.stock }; }
  fromSave(d) { this.stock = d?.stock || {}; }

  /** Ansprechen: true, wenn es ein Bewohner war */
  talk(id) {
    if (!this.isSettler(id)) return false;
    const g = this.game, r = rescueById(id), st = g.settlement.stage(id);
    if (st !== 'fertig') { g._say(r.icon, r.name, `„${r.dialoge.geruest}“`); return true; }
    const tip = r.dialoge.tipps[Math.floor(Math.random() * r.dialoge.tipps.length)];
    const opts = this.options(id);
    opts.push({ label: '💡 Hast du einen Tipp?', action: () => { g._leaveMenu(); g._say(r.icon, r.name, `„${tip}“`); } });
    opts.push({ label: '👋 Bis bald!', action: () => g.menu.close() });
    g._showMenu({ icon: r.icon, title: r.name, text: `„${r.dialoge.fertig}“`, options: opts });
    return true;
  }

  options(id) {
    const g = this.game;
    const back = () => this.talk(id);
    switch (id) {
      case 'jorin': {
        const o = [{ label: '🏹 Bögen und Köcher ansehen', action: () => { g._leaveMenu(); this._shop('jorin'); } }];
        if (g.board) o.push(...g.board.bountyOptions('jorin'));
        return o;
      }
      case 'wilma': return [{ label: '🧪 Elementtrank kaufen', action: () => { g._leaveMenu(); this._potions(); } }];
      case 'tarek': return [{ label: '🐪 Wüstenwaren ansehen', action: () => { g._leaveMenu(); this._shop('tarek'); } }];
      case 'selma': return [
        { label: '🌀 Fertigkeitsbaum zurücksetzen (günstiger)', action: () => { g._leaveMenu(); this._respec(); } },
        { label: g.quest.chestMap ? '🗺️ Truhenkarte (hast du schon)' : `🗺️ Truhenkarte kaufen (${SERVICES.truhen_karte.price} 🪙)`,
          disabled: !!g.quest.chestMap, action: () => this._chestMap(back) },
      ];
      case 'ayla': return [{ label: '⚒️ Ausrüstung verbessern', action: () => { g._leaveMenu(); this._upgrade(); } }];
      default: return [];
    }
  }

  // ---------------------------------------------------------------- Läden
  _shop(id) {
    const g = this.game, p = g.player;
    if (!this.stock[id]?.length) {
      if (id === 'jorin') {
        const S = SERVICES.bogenhandel, list = [];
        for (let i = 0; i < S.count; i++) {
          list.push(generateItem({ level: itemLevel(p), rarity: pickRarity(S.rarity),
            slot: i < S.bows ? 'weapon' : 'quiver', classId: 'ranger' }));
        }
        this.stock[id] = list;
      } else {
        const S = SERVICES.wuestenwaren;
        this.stock[id] = shopStock(p.level, p.classId, S.count, AREA_LEVELS.glutsand, 'tradingPost');
        // ein bisschen seltener als bei Samira
        for (let i = 0; i < 2; i++) this.stock[id].push(generateItem({ level: itemLevel(p) + 1, rarity: pickRarity(S.rarity), classId: p.classId }));
      }
    }
    const r = rescueById(id);
    g.state = 'shop';
    g.hud.root.classList.add('hidden-hud');
    g.hud.setPrompt(null);
    g.shopScreen.open('smith', p, this.stock[id], id === 'jorin'
      ? { title: `${r.icon} ${r.name}`, sub: 'Bögen und Köcher aus dem Funkelwald – neue Ware nach jedem Ausflug!' }
      : { title: `${r.icon} ${r.name}`, sub: 'Seltene Wüstenware – jedes Mal etwas anderes!' });
  }

  // ---------------------------------------------------------------- Wilma
  potionPrice() { const E = SERVICES.elementtraenke; return E.price + E.pricePerLevel * this.game.player.level; }

  _potions() {
    const g = this.game, p = g.player, E = SERVICES.elementtraenke, price = this.potionPrice();
    const cur = p.buffs.elemPotion;
    g._showMenu({
      icon: '🍄', title: 'Elementtränke',
      text: `Ein Schluck, und <b>${E.time} Sekunden</b> lang macht dein Element <b>+${E.bonus} %</b> Schaden.<br>Preis: <b>${price} 🪙</b>`
        + (cur ? `<br><small>Gerade aktiv: ${ELEMENTS[cur.el].icon} ${ELEMENTS[cur.el].name} (${Math.ceil(cur.time)} s)</small>` : ''),
      onBack: () => this.talk('wilma'),
      options: [
        ...ELEMENT_ORDER.map((el) => ({ label: `${ELEMENTS[el].icon} ${ELEMENTS[el].name}-Trank`, action: () => {
          if (p.inventory.gold < price) { g.hud.toast('Nicht genug Gold! 🪙'); g.audio.play('error'); return; }
          p.inventory.gold -= price;
          p.buffs.elemPotion = { value: E.bonus, time: E.time, el, color: null };
          g.audio.play('drink');
          g.effects.sparkleUp(p.position, ELEMENTS[el].color);
          g.hud.toast(`${ELEMENTS[el].icon} ${ELEMENTS[el].name}-Trank: +${E.bonus} % ${ELEMENTS[el].name}schaden für ${E.time} s!`);
          g.hud.setPlayer(p);
          g.menu.close();
        } })),
        { label: '↩️ Zurück', action: () => this.talk('wilma') },
      ],
    });
  }

  // ---------------------------------------------------------------- Selma
  _respec() {
    const g = this.game, p = g.player;
    const spent = p.allocated.size - 1;
    const cost = Math.round(spent * TREE_RULES.resetGoldPerPoint * SERVICES.skill_reset.factor);
    if (!spent) { g._say('🔭', 'Sternguckerin Selma', '„Dein Fertigkeitsbaum ist noch ganz leer – da gibt es nichts zu vergessen!“'); return; }
    g._confirmRespec(cost, () => this.talk('selma'));
  }

  _chestMap(back) {
    const g = this.game, p = g.player, price = SERVICES.truhen_karte.price;
    if (p.inventory.gold < price) { g.hud.toast('Nicht genug Gold! 🪙'); g.audio.play('error'); return; }
    p.inventory.gold -= price;
    g.quest.chestMap = true;
    g.audio.play('paper');
    g.hud.toast('🗺️ Versteckte Truhen sind jetzt auf deiner Karte eingezeichnet!');
    g.hud.setPlayer(p);
    back();
  }

  /** Truhen auf der Karte (Selmas Truhenkarte): ungeöffnete Truhen des Gebiets */
  chestSymbols(areaId) {
    const g = this.game;
    if (!g.quest.chestMap) return [];
    const list = { forest: FOREST_CHESTS, glutsand: GLUTSAND_CHESTS, frostzinnen: FROST_CHESTS }[areaId] || [];
    const opened = new Set(g.quest.openedChests || []);
    return list.filter((c) => !opened.has(c.id) && c.x !== undefined)
      .map((c) => ({ x: c.x, z: c.z, icon: '💰', label: `Truhe: ${c.where}`, ring: 'rgba(240,200,90,.8)' }));
  }

  // ---------------------------------------------------------------- Ayla
  _upgrade(focus = 0) {
    const g = this.game, p = g.player, V = SERVICES.verbessern;
    const eq = p.inventory.equipment;
    const items = Object.entries(eq).filter(([, it]) => it && (it.damage || it.armor));
    if (!items.length) { g._say('⚒️', 'Schmiedin Ayla', '„Du hast ja gar nichts an, was ich verbessern könnte!“'); return; }
    g._showMenu({
      icon: '⚒️', title: 'Ausrüstung verbessern', focus,
      text: `Jede Stufe: <b>+${V.percent} %</b> Schaden bzw. Rüstung (höchstens ${V.maxSteps}×).<br>Du hast <b>${p.inventory.gold} 🪙</b>.`,
      onBack: () => this.talk('ayla'),
      options: [
        ...items.map(([slot, it], i) => {
          const step = it.upg || 0, maxed = step >= V.maxSteps, cost = upgradeCost(it);
          const what = it.damage ? `${it.damage[0]}–${it.damage[1]} Schaden` : `${it.armor} Rüstung`;
          return { label: `${SLOTS[it.slot]?.icon || '🛡️'} ${it.name} <small>(${what}${maxed ? ', ganz verbessert' : `, ${cost} 🪙`})</small>`,
            disabled: maxed, action: () => this._doUpgrade(slot, i) };
        }),
        { label: '↩️ Zurück', action: () => this.talk('ayla') },
      ],
    });
  }

  _doUpgrade(slot, focus) {
    const g = this.game, p = g.player, V = SERVICES.verbessern;
    const it = p.inventory.equipment[slot];
    const cost = upgradeCost(it);
    if (p.inventory.gold < cost) { g.hud.toast('Nicht genug Gold! 🪙'); g.audio.play('error'); return; }
    p.inventory.gold -= cost;
    const k = 1 + V.percent / 100;
    if (it.damage) it.damage = [Math.round(it.damage[0] * k) + 1, Math.round(it.damage[1] * k) + 1];
    if (it.armor) it.armor = Math.round(it.armor * k) + 1;
    it.upg = (it.upg || 0) + 1;
    it.name = it.name.replace(/ \+\d$/, '') + ` +${it.upg}`;
    it.value = Math.round(it.value * 1.15);
    g.audio.play('clank');
    g.effects.sparkleUp(p.position, 0xffb050);
    g._equipmentChanged();
    g.hud.toast(`⚒️ ${it.name} ist jetzt stärker!`);
    this._upgrade(focus);
  }
}
