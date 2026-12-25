import { generateItem, shopStock } from './Items.js';
import { RESCUE_NPCS, rescueById } from '../data/npcs.js';
import { SERVICES, upgradeCost } from '../data/services.js';
import { ELEMENTS, ELEMENT_ORDER } from '../data/elements.js';
import { TREE_RULES } from '../data/skilltree.js';
import { AREA_LEVELS } from '../data/areas.js';
import { SLOTS, REGION_SHARE } from '../data/items.js';
import { FOREST_CHESTS } from '../data/chests.js';
import { FROST_CHESTS } from '../data/frostzinnen.js';
import { GLUTSAND_CHESTS } from '../data/glutsand.js';
import { GEBIETE } from '../data/areas.js';
import { WAYPOINT_LIST } from '../data/waypoints.js';
import { ENCOUNTERS, encounterPos } from '../data/npcs.js';
import { forestPathX } from '../data/forest.js';
import { glutsandPathX } from '../data/glutsand.js';
import { frostPathX } from '../data/frostzinnen.js';
import { MEALS, MEAL_ORDER, mealPrice } from '../data/meals.js';
import { CRYSTALS, CRYSTAL_ORDER, crystalAdd, crystalCost } from '../data/crystals.js';
import { cagePos } from './Rescue.js';

const PATH_X = { forest: forestPathX, glutsand: glutsandPathX, frostzinnen: frostPathX };
/** Friedas Karten: Preis je Gebiet (Gebietsstufe der Gegner) */
const MAP_PRICE = { base: 40, perLevel: 6 };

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
    opts.push({ label: ':hint: Hast du einen Tipp?', action: () => { g._leaveMenu(); g._say(r.icon, r.name, `„${tip}“`); } });
    opts.push({ label: ':talk: Bis bald!', action: () => g.menu.close() });
    g._showMenu({ icon: r.icon, title: r.name, text: `„${r.dialoge.fertig}“`, options: opts });
    return true;
  }

  options(id) {
    const g = this.game;
    const back = () => this.talk(id);
    switch (id) {
      case 'jorin': {
        const o = [{ label: ':cls_ranger: Bögen und Köcher ansehen', action: () => { g._leaveMenu(); this._shop('jorin'); } }];
        if (g.board) o.push(...g.board.bountyOptions('jorin'));
        return o;
      }
      case 'wilma': return [{ label: ':potion_life: Elementtrank kaufen', action: () => { g._leaveMenu(); this._potions(); } }];
      case 'tarek': return [{ label: ':camel: Wüstenwaren ansehen', action: () => { g._leaveMenu(); this._shop('tarek'); } }];
      case 'selma': return [
        { label: ':portal: Fertigkeitsbaum zurücksetzen (günstiger)', action: () => { g._leaveMenu(); this._respec(); } },
        { label: g.quest.chestMap ? ':map: Truhenkarte (hast du schon)' : `:map: Truhenkarte kaufen (${SERVICES.truhen_karte.price} :coin:)`,
          disabled: !!g.quest.chestMap, action: () => this._chestMap(back) },
      ];
      case 'ayla': return [{ label: ':hammer: Ausrüstung verbessern', action: () => { g._leaveMenu(); this._upgrade(); } }];
      case 'bergfuehrerin': return [{ label: ':map: Gebietskarten ansehen', action: () => { g._leaveMenu(); this._maps(); } }];
      case 'olaf': return [{ label: ':meal: Etwas zu essen bestellen', action: () => { g._leaveMenu(); this._meals(); } }];
      case 'linus': return [{ label: ':el_frost: Kristall in eine Waffe setzen', action: () => { g._leaveMenu(); this._crystals(); } }];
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
          // Jorin aus dem Funkelwald: gut die Hälfte als Regionsware des Waldes (Rankenbogen, Rindenköcher …)
          list.push(generateItem({ level: itemLevel(p), rarity: pickRarity(S.rarity),
            slot: i < S.bows ? 'weapon' : 'quiver', classId: 'ranger', region: Math.random() * 100 < REGION_SHARE.shop ? 'wald' : null }));
        }
        this.stock[id] = list;
      } else {
        const S = SERVICES.wuestenwaren;
        this.stock[id] = shopStock(p.level, p.classId, S.count, AREA_LEVELS.glutsand, 'tradingPost', 'wueste');
        // ein bisschen seltener als bei Samira
        for (let i = 0; i < 2; i++) this.stock[id].push(generateItem({ level: itemLevel(p) + 1, rarity: pickRarity(S.rarity), classId: p.classId, slot: 'weapon', region: 'wueste' }));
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
      icon: ':mushroom:', title: 'Elementtränke',
      text: `Ein Schluck, und <b>${E.time} Sekunden</b> lang macht dein Element <b>+${E.bonus} %</b> Schaden.<br>Preis: <b>${price} :coin:</b>`
        + (cur ? `<br><small>Gerade aktiv: ${ELEMENTS[cur.el].icon} ${ELEMENTS[cur.el].name} (${Math.ceil(cur.time)} s)</small>` : ''),
      onBack: () => this.talk('wilma'),
      options: [
        ...ELEMENT_ORDER.map((el) => ({ label: `${ELEMENTS[el].icon} ${ELEMENTS[el].name}-Trank`, action: () => {
          if (p.inventory.gold < price) { g.hud.toast('Nicht genug Gold! :coin:'); g.audio.play('error'); return; }
          p.inventory.gold -= price;
          p.buffs.elemPotion = { value: E.bonus, time: E.time, el, color: null };
          g.audio.play('drink');
          g.effects.sparkleUp(p.position, ELEMENTS[el].color);
          g.hud.toast(`${ELEMENTS[el].icon} ${ELEMENTS[el].name}-Trank: +${E.bonus} % ${ELEMENTS[el].name}schaden für ${E.time} s!`);
          g.hud.setPlayer(p);
          g.menu.close();
        } })),
        { label: ':back: Zurück', action: () => this.talk('wilma') },
      ],
    });
  }

  // ---------------------------------------------------------------- Selma
  _respec() {
    const g = this.game, p = g.player;
    const spent = p.allocated.size - 1;
    const cost = Math.round(spent * TREE_RULES.resetGoldPerPoint * SERVICES.skill_reset.factor);
    if (!spent) { g._say(':telescope:', 'Sternguckerin Selma', '„Dein Fertigkeitsbaum ist noch ganz leer – da gibt es nichts zu vergessen!“'); return; }
    g._confirmRespec(cost, () => this.talk('selma'));
  }

  _chestMap(back) {
    const g = this.game, p = g.player, price = SERVICES.truhen_karte.price;
    if (p.inventory.gold < price) { g.hud.toast('Nicht genug Gold! :coin:'); g.audio.play('error'); return; }
    p.inventory.gold -= price;
    g.quest.chestMap = true;
    g.audio.play('paper');
    g.hud.toast(':map: Versteckte Truhen sind jetzt auf deiner Karte eingezeichnet!');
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
      .map((c) => {
        const ice = c.frozen && !(g.quest.thawedChests || []).includes(c.id);
        return { x: c.x, z: c.z, icon: ice ? ':ice_block:' : ':gold_bag:', label: `${ice ? 'Eingefrorene Truhe' : 'Truhe'}: ${c.where}`, ring: ice ? 'rgba(150,210,240,.9)' : 'rgba(240,200,90,.8)' };
      });
  }

  // ---------------------------------------------------------------- Ayla
  _upgrade(focus = 0) {
    const g = this.game, p = g.player, V = SERVICES.verbessern;
    const eq = p.inventory.equipment;
    const items = Object.entries(eq).filter(([, it]) => it && (it.damage || it.armor));
    if (!items.length) { g._say(':hammer:', 'Schmiedin Ayla', '„Du hast ja gar nichts an, was ich verbessern könnte!“'); return; }
    g._showMenu({
      icon: ':hammer:', title: 'Ausrüstung verbessern', focus,
      text: `Jede Stufe: <b>+${V.percent} %</b> Schaden bzw. Rüstung (höchstens ${V.maxSteps}×).<br>Du hast <b>${p.inventory.gold} :coin:</b>.`,
      onBack: () => this.talk('ayla'),
      options: [
        ...items.map(([slot, it], i) => {
          const step = it.upg || 0, maxed = step >= V.maxSteps, cost = upgradeCost(it);
          const what = it.damage ? `${it.damage[0]}–${it.damage[1]} Schaden` : `${it.armor} Rüstung`;
          return { label: `${SLOTS[it.slot]?.icon || ':sk_shield:'} ${it.name} <small>(${what}${maxed ? ', ganz verbessert' : `, ${cost} :coin:`})</small>`,
            disabled: maxed, action: () => this._doUpgrade(slot, i) };
        }),
        { label: ':back: Zurück', action: () => this.talk('ayla') },
      ],
    });
  }

  _doUpgrade(slot, focus) {
    const g = this.game, p = g.player, V = SERVICES.verbessern;
    const it = p.inventory.equipment[slot];
    const cost = upgradeCost(it);
    if (p.inventory.gold < cost) { g.hud.toast('Nicht genug Gold! :coin:'); g.audio.play('error'); return; }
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
    g.hud.toast(`:hammer: ${it.name} ist jetzt stärker!`);
    this._upgrade(focus);
  }

  // ---------------------------------------------------------------- Frieda (Bergführerin)
  mapPrice(areaId) {
    const G = GEBIETE.find((x) => x.id === areaId);
    return MAP_PRICE.base + MAP_PRICE.perLevel * (G?.stufe?.gegner?.[0] || 1);
  }

  _maps(focus = 0) {
    const g = this.game, p = g.player, maps = (g.quest.maps ||= {});
    const list = GEBIETE.filter((G) => PATH_X[G.id] && (G.status === 'offen' || g.areasUnlocked?.has(G.id)));
    g._showMenu({
      icon: ':compass:', title: 'Friedas Gebietskarten', focus,
      text: 'Auf meinen Karten stehen alle <b>Wegsteine</b>, die du noch nicht gefunden hast, und die <b>versteckten Orte</b> – '
        + `wer dort wartet oder gefangen ist.<br>Du hast <b>${p.inventory.gold} :coin:</b>.`,
      onBack: () => this.talk('bergfuehrerin'),
      options: [
        ...list.map((G, i) => {
          const has = !!maps[G.id], price = this.mapPrice(G.id);
          return { label: has ? `:confirm: ${G.name} <small>(hast du schon)</small>` : `:map: ${G.name} <small>(${price} :coin:)</small>`,
            disabled: has, action: () => this._buyMap(G, price, i) };
        }),
        { label: ':back: Zurück', action: () => this.talk('bergfuehrerin') },
      ],
    });
  }

  _buyMap(G, price, focus) {
    const g = this.game, p = g.player;
    if (p.inventory.gold < price) { g.hud.toast('Nicht genug Gold! :coin:'); g.audio.play('error'); return; }
    p.inventory.gold -= price;
    (g.quest.maps ||= {})[G.id] = true;
    g.audio.play('paper');
    g.hud.toast(`:map: Karte der ${G.name}: Wegsteine und versteckte Orte sind jetzt eingezeichnet!`);
    g.hud.setPlayer(p);
    this._maps(focus);
  }

  /** Friedas Karte auf der Gebietskarte: unentdeckte Wegsteine (leuchtend) + versteckte Orte */
  mapSymbols(areaId) {
    const g = this.game;
    if (!g.quest.maps?.[areaId]) return [];
    const out = [], pathX = PATH_X[areaId];
    for (const w of WAYPOINT_LIST) {
      if (w.area === areaId && !g.waypoints.includes(w.id)) out.push({ x: w.x, z: w.z, icon: ':waypoint:', wpId: w.id, ring: 'rgba(140,210,255,.95)', label: `${w.name} (noch nicht gefunden)` });
    }
    for (const e of ENCOUNTERS) {
      if (e.area !== areaId || !pathX) continue;
      const { x, z } = encounterPos(e, pathX);
      out.push({ x, z, icon: e.icon, label: e.name, ring: 'rgba(200,230,170,.85)' });
    }
    for (const r of RESCUE_NPCS) {
      if (r.herkunft !== areaId || !pathX || g.settlement.rescued(r.id) || g.settlement.npc[r.id]?.found) continue;
      const { x, z } = cagePos(r, pathX);
      out.push({ x, z, icon: r.icon, label: `Gefangen: ${r.name}`, ring: 'rgba(255,214,90,.95)' });
    }
    return out;
  }

  // ---------------------------------------------------------------- Olaf (Eisfischer)
  _meals() {
    const g = this.game, p = g.player, cur = p.buffs.meal;
    g._showMenu({
      icon: ':fishing:', title: 'Olafs Fischerküche',
      text: 'Frisch aus dem Bergsee! Eine Mahlzeit wirkt eine Weile – <b>immer nur eine</b>, eine neue ersetzt die alte.'
        + (cur ? `<br><small>Gerade im Bauch: ${MEALS[cur.id].icon} ${MEALS[cur.id].name} (${Math.ceil(cur.time)} s)</small>` : '')
        + `<br>Du hast <b>${p.inventory.gold} :coin:</b>.`,
      onBack: () => this.talk('olaf'),
      options: [
        ...MEAL_ORDER.map((id) => {
          const M = MEALS[id], price = mealPrice(id, p.level);
          return { label: `${M.icon} ${M.name} <small>(${M.text}, ${M.time} s, ${price} :coin:)</small>`, action: () => this._eat(id, price) };
        }),
        { label: ':back: Zurück', action: () => this.talk('olaf') },
      ],
    });
  }

  _eat(id, price) {
    const g = this.game, p = g.player, M = MEALS[id];
    if (p.inventory.gold < price) { g.hud.toast('Nicht genug Gold! :coin:'); g.audio.play('error'); return; }
    p.inventory.gold -= price;
    p.buffs.meal = { id, time: M.time, value: 1, regen: M.regen || 0, elem: M.elem || 0, warm: M.warm || 0, color: null };
    g.audio.play('drink');
    g.effects.sparkleUp(p.position, M.color);
    g.hud.toast(`${M.icon} ${M.name}: ${M.text} (${M.time} s). Mmmh!`);
    g.hud.setPlayer(p);
    g.menu.close();
  }

  // ---------------------------------------------------------------- Linus (Kristallschleifer)
  _crystals(focus = 0) {
    const g = this.game, p = g.player, eq = p.inventory.equipment;
    const weapons = ['weapon', 'offhand'].map((s) => [s, eq[s]]).filter(([, it]) => it?.damage);
    const have = CRYSTAL_ORDER.map((el) => `${CRYSTALS[el].icon} ${p.crystals[el] || 0}`).join(' · ');
    if (!weapons.length) { g._say(':el_frost:', 'Kristallschleifer Linus', '„Ohne Waffe kann ich nichts fassen. Leg erst eine an!“'); return; }
    const opts = [];
    for (const [slot, it] of weapons) {
      const cur = it.crystal ? ` – hat ${CRYSTALS[it.crystal.el].icon} +${it.crystal.add} %` : '';
      for (const el of CRYSTAL_ORDER) {
        const n = p.crystals[el] || 0, cost = crystalCost(it.level), add = crystalAdd(it.level), idx = opts.length;
        opts.push({ label: `${CRYSTALS[el].icon} → ${it.name}${cur} <small>(+${add} % ${ELEMENTS[el].name}, ${cost} :coin:)</small>`,
          disabled: n <= 0, action: () => this._socket(slot, el, idx) });
      }
    }
    opts.push({ label: ':back: Zurück', action: () => this.talk('linus') });
    g._showMenu({
      icon: ':el_frost:', title: 'Kristalle einsetzen', focus,
      text: 'Ich schleife dir einen Kristall in die Waffe: Jeder Treffer macht dann <b>zusätzlich Elementschaden</b>.<br>'
        + `Ein neuer Kristall ersetzt den alten.<br>Deine Kristalle: <b>${have}</b> · <b>${p.inventory.gold} :coin:</b>`
        + '<br><small>Kristalle findest du selten bei Gegnern und in Truhen – in allen Gebieten.</small>',
      onBack: () => this.talk('linus'),
      options: opts,
    });
  }

  _socket(slot, el, focus) {
    const g = this.game, p = g.player, it = p.inventory.equipment[slot];
    if (!it || !(p.crystals[el] > 0)) return;
    const cost = crystalCost(it.level);
    if (p.inventory.gold < cost) { g.hud.toast('Nicht genug Gold! :coin:'); g.audio.play('error'); return; }
    p.inventory.gold -= cost;
    p.crystals[el]--;
    it.crystal = { el, add: crystalAdd(it.level) };
    g.audio.play('clank');
    g.effects.sparkleUp(p.position, CRYSTALS[el].color);
    g._equipmentChanged();
    g.hud.toast(`:el_frost: ${CRYSTALS[el].name} sitzt in ${it.name}: +${it.crystal.add} % ${ELEMENTS[el].name}schaden!`);
    this._crystals(focus);
  }
}
