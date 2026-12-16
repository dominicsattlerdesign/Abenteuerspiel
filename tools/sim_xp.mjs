// Simuliert Durchgänge durch die Gebiete und zeigt, welches Level man am Ende eines Gebiets erreicht.
//   node tools/sim_xp.mjs [durchgänge=1000]
// Gebiet 1 nutzt die echten Lager (spawns.js) und Aufträge; Gebiet 2 ist eine Hochrechnung
// (gleich viele Gegner wie Gebiet 1 × `area2Camps`, Gegnerlevel aus AREA_LEVELS), bis das Gebiet gebaut ist.
import { SPAWNS, forestCamps } from '../src/data/spawns.js';
import { LEVELS, xpToNext, enemyXp } from '../src/data/progression.js';
import { AREA_LEVELS } from '../src/data/areas.js';
import { QUESTS } from '../src/data/quests.js';

const RUNS = +(process.argv[2] || 1000);
const area2Camps = 1.3, area2QuestXp = 1500;
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function levelOf(total) {
  let l = 1;
  while (l < LEVELS.maxLevel && total >= xpToNext(l)) { total -= xpToNext(l); l++; }
  return { level: l, rest: total };
}
const questXp = QUESTS.filter((q) => q.id !== 'kribbelbein').reduce((s, q) => s + (q.reward?.xp || 0), 0);
const camps = forestCamps();
const f = AREA_LEVELS.forest, g = AREA_LEVELS.glutsand;
const res = { a1: [], a1boss: [], a2: [], a2boss: [], kills1: 0, kills2: 0 };
for (let r = 0; r < RUNS; r++) {
  let xp = 0;
  const kill = (tier, lvl) => { xp += enemyXp(tier, lvl, levelOf(xp).level); };
  // Gebiet 1: Lager von Süd nach Nord
  for (const c of camps) {
    const cfg = SPAWNS.zones[c.zone.id];
    const elite = c.guardian || Math.random() < cfg.elite;
    for (let i = 0; i < c.size; i++) {
      kill(elite && i === 0 ? 'elite' : Math.random() < cfg.strong ? 'strong' : 'normal', Math.min(c.zone.cap ?? Infinity, randInt(...c.zone.level) + (c.guardian ? 1 : 0)));
      res.kills1++;
    }
  }
  xp += questXp;
  res.a1.push(xp);
  kill('boss', f.boss);
  res.a1boss.push(xp);
  // Gebiet 2 (Hochrechnung): gleiche Lagerfolge, Level von g.enemies[0] bis g.enemies[1] gestreckt
  const n = Math.round(camps.length * area2Camps);
  for (let k = 0; k < n; k++) {
    const c = camps[Math.floor(k / area2Camps)], cfg = SPAWNS.zones[c.zone.id];
    const t = k / (n - 1), base = g.enemies[0] + Math.round(t * (g.enemies[1] - g.enemies[0] - 1));
    const elite = c.guardian || Math.random() < cfg.elite;
    for (let i = 0; i < c.size; i++) {
      kill(elite && i === 0 ? 'elite' : Math.random() < cfg.strong ? 'strong' : 'normal', Math.min(g.enemies[1], base + randInt(0, 1) + (c.guardian ? 1 : 0)));
      res.kills2++;
    }
  }
  xp += area2QuestXp;
  res.a2.push(xp);
  kill('boss', g.boss);
  res.a2boss.push(xp);
}
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const show = (label, a) => {
  const l = levelOf(avg(a)), lo = levelOf(Math.min(...a)).level, hi = levelOf(Math.max(...a)).level;
  console.log(`${label.padEnd(30)} Level ${l.level} (${Math.round(l.rest)} / ${xpToNext(l.level)} XP, Spanne ${lo}–${hi}), XP gesamt ${Math.round(avg(a))}`);
};
console.log(`Gegner Gebiet 1: ${(res.kills1 / RUNS).toFixed(0)}  ·  Gebiet 2 (Hochrechnung): ${(res.kills2 / RUNS).toFixed(0)}  ·  Auftrags-XP Gebiet 1: ${questXp}`);
show('Gebiet 1 vor dem Boss', res.a1);
show(`Gebiet 1 nach dem Boss (L${f.boss})`, res.a1boss);
show('Gebiet 2 vor dem Boss', res.a2);
show(`Gebiet 2 nach dem Boss (L${g.boss})`, res.a2boss);
console.log('XP pro Gegner (normal/stark/Elite):', [1, 3, 6, 8, 11, 14].map((l) => `L${l} ${enemyXp('normal', l, l)}/${enemyXp('strong', l, l)}/${enemyXp('elite', l, l)}`).join('  '));
console.log('Boss-XP:', `L${f.boss} ${enemyXp('boss', f.boss, f.boss)}  L${g.boss} ${enemyXp('boss', g.boss, g.boss)}`);
console.log('XP bis zum nächsten Level:', [1, 2, 3, 5, 7, 10, 14, 20, 29].map((l) => `${l}→${xpToNext(l)}`).join('  '));
