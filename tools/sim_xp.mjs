// Simuliert Durchgänge durch den Funkelwald und zeigt, welches Level man vor dem Endboss erreicht.
//   node tools/sim_xp.mjs [durchgänge=1000]
import { FOREST } from '../src/data/forest.js';
import { SPAWNS, forestCamps } from '../src/data/spawns.js';
import { LEVELS, xpToNext, enemyXp } from '../src/data/progression.js';
import { QUESTS } from '../src/data/quests.js';

const RUNS = +(process.argv[2] || 1000);
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function levelOf(total) {
  let l = 1;
  while (l < LEVELS.maxLevel && total >= xpToNext(l)) { total -= xpToNext(l); l++; }
  return { level: l, rest: total };
}
const questXp = QUESTS.filter((q) => q.id !== 'kribbelbein').reduce((s, q) => s + (q.reward?.xp || 0), 0);
const results = [];
let firstLevelKills = 0;
for (let r = 0; r < RUNS; r++) {
  let xp = 0, kills = 0, first = 0;
  for (const c of forestCamps()) {
    const cfg = SPAWNS.zones[c.zone.id];
    const elite = c.guardian || Math.random() < cfg.elite;
    for (let i = 0; i < c.size; i++) {
      const tier = elite && i === 0 ? 'elite' : Math.random() < cfg.strong ? 'strong' : 'normal';
      const lvl = randInt(...c.zone.level) + (c.guardian ? 1 : 0);
      xp += enemyXp(tier, lvl, levelOf(xp).level); kills++;
      if (!first && xp >= xpToNext(1)) first = kills;
    }
  }
  firstLevelKills += first;
  results.push({ kills, xp, withQuests: xp + questXp });
}
const avg = (k) => results.reduce((s, x) => s + x[k], 0) / RUNS;
const lv = levelOf(avg('withQuests'));
console.log(`Gegner pro Durchgang: ${avg('kills').toFixed(0)},  XP aus Gegnern: ${avg('xp').toFixed(0)},  XP aus Aufträgen: ${questXp}`);
console.log(`Erster Level-Aufstieg nach ~${(firstLevelKills / RUNS).toFixed(1)} Gegnern (ohne Auftrags-XP)`);
console.log(`Nach 1 Durchgang + Aufträgen: Level ${lv.level} (${Math.round(lv.rest)} / ${xpToNext(lv.level)} XP)`);
for (const n of [2, 3]) {
  const l = levelOf(avg('xp') * n + questXp);
  console.log(`Nach ${n} Durchgängen + Aufträgen: Level ${l.level}`);
}
console.log('XP bis zum nächsten Level:', [1, 2, 3, 5, 10, 20, 29].map((l) => `${l}→${xpToNext(l)}`).join('  '));
