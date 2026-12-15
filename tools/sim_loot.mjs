// Würfelt 10.000 Drops pro Quelle mit der echten Spiel-Logik (src/systems/LootTable.js)
// und zeigt die tatsächlichen Prozentwerte neben den Sollwerten aus src/data/loot.js.
//   node tools/sim_loot.mjs [anzahl=10000]
import { LootRoller, RARITY_ORDER } from '../src/systems/LootTable.js';
import { DROP_CHANCE, RARITY_CHANCE, PITY } from '../src/data/loot.js';

const N = +(process.argv[2] || 10000);
const f = (x) => `${x.toFixed(1).padStart(5)} %`;
const NAMES = { common: 'Gewöhnlich', magic: 'Magisch', rare: 'Selten', legendary: 'Legendär' };

console.log(`\n=== Wie oft fällt etwas? (${N.toLocaleString('de')} besiegte Gegner je Stufe, ohne Glücksbonus) ===`);
console.log('Gegner        Gegenstand        Gold              Trank');
for (const tier of ['normal', 'strong', 'elite']) {
  const R = new LootRoller({ sinceLegendary: -1e9 });
  let it = 0, go = 0, po = 0, gold = 0;
  for (let i = 0; i < N; i++) { const d = R.enemy(tier, 1); if (d.items.length) it++; if (d.gold) { go++; gold += d.gold; } if (d.potions) po++; }
  const S = DROP_CHANCE[tier];
  const name = { normal: 'Stufe 1', strong: 'Stufe 2', elite: 'Elite' }[tier].padEnd(12);
  console.log(`${name}  ${f(it / N * 100)} (${S.item} %)   ${f(go / N * 100)} (${S.gold} %)   ${f(po / N * 100)} (${S.potion} %)   Ø ${(gold / Math.max(1, go)).toFixed(1)} Gold`);
}

console.log(`\n=== Welche Seltenheit? (${N.toLocaleString('de')} Gegenstände je Quelle, ohne Glücksbonus) ===`);
console.log('Quelle        ' + RARITY_ORDER.map((r) => NAMES[r].padEnd(18)).join(''));
const SRC = { enemy: 'Normale Gegner', elite: 'Elite-Gegner', wood: 'Holztruhe', silver: 'Silbertruhe', gold: 'Goldtruhe', boss: 'Endboss' };
for (const src of Object.keys(SRC)) {
  const R = new LootRoller({ sinceLegendary: -1e9 });
  const count = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0]));
  let total = 0;
  if (src === 'boss') {
    for (let i = 0; total < N; i++) for (const r of R.boss().items) { count[r]++; total++; }
  } else {
    for (let i = 0; i < N; i++) { count[R.rarity(src)]++; total++; }
  }
  console.log(SRC[src].padEnd(14) + RARITY_ORDER.map((r) => `${f(count[r] / total * 100)} (${RARITY_CHANCE[src][r]} %)`.padEnd(18)).join(''));
}

// Boss: mindestens 1× Selten?
{
  const R = new LootRoller({ sinceLegendary: -1e9 });
  let ok = 0, n = 0;
  for (let i = 0; i < N; i++) { const b = R.boss(); n += b.items.length; if (b.items.some((r) => r === 'rare' || r === 'legendary')) ok++; }
  console.log(`\nEndboss: Ø ${(n / N).toFixed(2)} Gegenstände, mindestens einer selten oder besser in ${f(ok / N * 100)} der Kämpfe`);
}

// Glücksbonus: echtes Spiel – Mischung aus Gegnern, Elite und Truhen
{
  const R = new LootRoller({ sinceLegendary: 0 });
  let longest = 0, pity = 0, items = 0, legend = 0, kills = 0;
  for (let i = 0; i < N * 10; i++) {
    const before = R.state.sinceLegendary;
    const roll = Math.random();
    const d = roll < 0.85 ? R.enemy('normal') : roll < 0.95 ? R.enemy('strong') : roll < 0.99 ? R.enemy('elite') : R.chest('wood');
    kills++;
    for (const r of d.items) { items++; if (r === 'legendary') { legend++; if (before >= PITY.after) pity++; } }
    longest = Math.max(longest, R.state.sinceLegendary);
  }
  console.log(`Glücksbonus (${(N * 10).toLocaleString('de')} Gegner/Truhen gemischt): ${items} Gegenstände, ${legend} legendär `
    + `(${f(legend / items * 100)}), davon ${pity} durch den Glücksbonus; längste Pechsträhne ${longest} Gegenstände`);
  console.log(`Im Schnitt ein Gegenstand alle ${(kills / items).toFixed(1)} besiegten Gegner`);
}
