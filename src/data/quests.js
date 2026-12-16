/**
 * Aufträge (Quests) im Funkelwald-Abenteuer.
 *
 * Felder:
 *   id, giver      Auftraggeber (NPC-id: elder, smith, witch, host, paul, konrad)
 *   main           Hauptgeschichte (steht im Tracker oben, goldener Rahmen)
 *   requires       erst verfügbar, wenn diese Aufträge erledigt sind
 *   type           'reach'   Ort/Wegstein erreichen        (target.waypoint)
 *                  'kill'    Gegner besiegen               (target.enemy, target.minLevel, target.tier)
 *                  'collect' Dinge sammeln                 (target.from: Gegner mit Beute | 'herb' im Wald)
 *                  'find'    einen Gegenstand finden       (target.spot im Wald)
 *                  'deliver' etwas zu jemandem bringen     (target.npc)
 *                  'boss'    Königin Kribbelbein besiegen
 *   count          wie viele
 *   thing          Name + Symbol des Sammelguts (für Fortschritt und Meldungen)
 *   where          Hinweis + Markierung auf der Karte: { area, zone } oder { area, x, z } oder { npc }
 *   text           offer (Angebot), active (wenn man nochmal fragt), done (Abgabe)
 *   reward         gold, xp, potions: { health, mana }, item: { slot | slots, rarity }, luck (Glücksstein)
 */
import { FOREST, forestPathX } from './forest.js';

const zoneMid = (id) => { const z = FOREST.zones.find((q) => q.id === id); return (z.from + z.to) / 2; };
const toyZ = -27;

export const QUESTS = [
  // ---------- Hauptgeschichte (Oma Linde) ----------
  {
    id: 'wegstein', giver: 'elder', main: true, type: 'reach', count: 1,
    title: 'Der erste Wegstein', icon: '🗿',
    target: { waypoint: 'lichtung' },
    where: { area: 'forest', waypoint: 'lichtung', hint: 'gleich hinter dem Portal im Funkelwald' },
    goal: 'Erreiche den Wegstein auf der Sonnenlichtung',
    text: {
      offer: 'Hör gut zu, mein Schatz: Im Funkelwald stehen alte Wegsteine. Wenn du an einem vorbeigehst, leuchtet er auf – und du kannst später jederzeit dorthin zurückreisen. Geh durch das große Portal und finde den ersten Wegstein auf der Sonnenlichtung!',
      active: 'Der erste Wegstein steht gleich hinter dem Portal, auf der Sonnenlichtung. Lauf einfach daran vorbei!',
      done: 'Du hast ihn gefunden! Siehst du – jetzt kannst du mit der Karte reisen. Wenn dir mal die Puste ausgeht, wachst du am letzten Wegstein wieder auf.',
    },
    reward: { gold: 25, xp: 50, potions: { health: 2 } },
  },
  {
    id: 'kribbelbein', giver: 'elder', main: true, requires: ['wegstein'], type: 'boss', count: 1,
    title: 'Königin Kribbelbein', icon: '🕷️',
    where: { area: 'forest', x: forestPathX(FOREST.arena.z), z: FOREST.arena.z, hint: 'ganz am Ende des Funkelwalds' },
    goal: 'Besiege Königin Kribbelbein am Ende des Funkelwalds',
    text: {
      offer: 'Am Ende des Funkelwalds hat sich Königin Kribbelbein eingenistet und erschreckt alle Tiere. Bitte vertreibe sie! Aber werde erst stark genug – hilf ruhig den anderen im Dorf, die belohnen dich gut.',
      active: 'Kribbelbein wartet hinter dem Spinnennetz-Tor am Ende des Waldes. Nimm genug Tränke mit!',
      done: 'Du hast es geschafft!',
    },
    reward: {},   // Belohnung gibt es im großen Siegesgespräch mit Oma Linde
  },

  // ---------- Nebenaufträge ----------
  {
    id: 'eisen', giver: 'smith', requires: ['wegstein'], type: 'collect', count: 5,
    title: 'Eisen für die Esse', icon: '⛓️',
    thing: { name: 'Eisenbrocken', icon: '🪨' },
    target: { from: 'schnecke', chance: 0.5 },
    where: { area: 'forest', zone: 'lichtung', hint: 'Panzerschnecken auf der Sonnenlichtung und im Pilzhain' },
    goal: 'Sammle Eisenbrocken von Panzerschnecken',
    text: {
      offer: 'Hoho, du da! Mir geht das Eisen aus. Die Panzerschnecken im Funkelwald verstecken Eisenbrocken in ihren Häusern – frag nicht, warum. Bring mir 5 Stück, dann schmiede ich dir eine schöne Waffe!',
      active: 'Panzerschnecken kriechen auf der Sonnenlichtung und im Pilzhain herum. Jede zweite hat einen Eisenbrocken dabei! Tipp: Blitze zucken durch ihr Haus.',
      done: 'Prachtvolles Eisen! Warte kurz … *klong klong klong* … Bitte sehr, frisch aus der Esse!',
    },
    reward: { gold: 40, xp: 150, skillPoint: 1, item: { slot: 'weapon', rarity: 'magic' } },
  },
  {
    id: 'kraeuter', giver: 'witch', type: 'collect', count: 6,
    title: 'Leuchtkräuter', icon: '🌿',
    thing: { name: 'Leuchtkraut', icon: '🌿' },
    target: { from: 'herb', zone: 'pilzhain', spawn: 9 },
    where: { area: 'forest', zone: 'pilzhain', hint: 'leuchtende Kräuter im Pilzhain' },
    goal: 'Pflücke Leuchtkräuter im Pilzhain',
    text: {
      offer: 'Hihi, für meinen Glitzertrank brauche ich Leuchtkräuter! Die wachsen im Pilzhain und leuchten bläulich. Pflück mir 6 Stück, dann bekommst du Tränke!',
      active: 'Leuchtkräuter glimmen bläulich zwischen den Pilzen im Pilzhain. Lauf einfach drüber, dann pflückst du sie!',
      done: 'Oh, wie die funkeln! Hier, drei Lebenstränke und drei Manatränke – frisch aus dem Kessel!',
    },
    reward: { xp: 75, potions: { health: 3, mana: 3 } },
  },
  {
    id: 'paeckchen', giver: 'witch', requires: ['kraeuter'], type: 'deliver', count: 1,
    title: 'Ein Päckchen für Konrad', icon: '📦',
    thing: { name: 'Kräuterpäckchen', icon: '📦' },
    target: { npc: 'konrad' },
    where: { area: 'village', npc: 'konrad', hint: 'Wache Konrad am Portal' },
    goal: 'Bring Wache Konrad das Kräuterpäckchen',
    text: {
      offer: 'Wache Konrad hat schon wieder Halskratzen vom vielen Rufen. Bringst du ihm mein Kräuterpäckchen? Er steht am großen Portal.',
      active: 'Konrad steht am großen Portal zum Funkelwald. Gib ihm das Päckchen!',
      done: 'Ein Päckchen von Mathilda? Hrm-hrm … ahh, schon viel besser! Danke dir, hier ist ein kleines Dankeschön.',
    },
    reward: { gold: 30, xp: 50 },
  },
  {
    id: 'pilze', giver: 'host', type: 'kill', count: 10,
    title: 'Grummelige Pilze', icon: '🍄',
    thing: { name: 'Grummelpilz', icon: '🍄' },
    target: { enemy: 'grummelpilz' },
    where: { area: 'forest', zone: 'lichtung', hint: 'Grummelpilze auf der Sonnenlichtung' },
    goal: 'Besiege grummelige Pilze',
    text: {
      offer: 'Die grummeligen Pilze vertreiben mir alle Gäste vom Waldweg! Kannst du 10 von ihnen ein bisschen ärgern, bis sie verpuffen? Ich zahle gut!',
      active: 'Grummelpilze gibt es auf der Sonnenlichtung und im Pilzhain. Viel Glück!',
      done: 'Endlich wieder Ruhe auf dem Waldweg! Hier, dein Lohn – und ein Stück Ausrüstung, das ein Gast liegen ließ.',
    },
    reward: { gold: 60, xp: 100, skillPoint: 1, item: { slots: ['helm', 'body', 'gloves', 'boots'], rarity: 'magic' } },
  },
  {
    id: 'spielzeug', giver: 'paul', type: 'find', count: 1,
    title: 'Pauls Holzschwert', icon: '🗡️',
    thing: { name: 'Holzschwert', icon: '🗡️' },
    target: { spot: { x: forestPathX(toyZ) + 8.5, z: toyZ } },
    where: { area: 'forest', x: forestPathX(toyZ) + 8.5, z: toyZ, hint: 'auf der Sonnenlichtung, neben dem Weg' },
    goal: 'Finde Pauls Holzschwert im Wald',
    text: {
      offer: 'Ich hab mit meinem Holzschwert Ritter gespielt und bin bis in den Wald gerannt … und dann kam ein Grummelpilz und ich hab es fallen lassen! Es liegt auf der Sonnenlichtung. Holst du es mir?',
      active: 'Es liegt auf der Sonnenlichtung, ein Stück rechts vom Weg. Es glitzert ein bisschen!',
      done: 'MEIN SCHWERT! Danke, danke, danke! Hier, das ist mein Glücksstein. Wer den hat, findet mehr Schätze!',
    },
    reward: { xp: 60, luck: true },
  },
  {
    id: 'elite', giver: 'konrad', type: 'kill', count: 1,
    title: 'Ein starker Gegner', icon: '👑',
    thing: { name: 'Elite-Gegner', icon: '👑' },
    target: { tier: 'elite', minLevel: 3 },
    where: { area: 'forest', zone: 'pilzhain', hint: 'Elite-Gegner (goldener Rand) ab dem Pilzhain' },
    goal: 'Besiege einen Elite-Gegner (ab Stufe 3)',
    text: {
      offer: 'Halt! Ach, du bist es. Ich halte hier Wache, aber im Wald treiben sich Elite-Monster herum – die mit dem goldenen Leuchten. Besiege eins ab Stufe 3, dann bekommst du ein Stück aus der Waffenkammer!',
      active: 'Elite-Monster erkennst du am goldenen Rand. Ab dem Pilzhain sind sie stark genug.',
      done: 'Ein Elite-Monster! Alle Achtung. Hier, aus der Waffenkammer – das schützt dich gut.',
    },
    reward: { gold: 50, xp: 190, skillPoint: 1, item: { slots: ['shield', 'helm'], rarity: 'rare' } },
  },
];

export const questById = (id) => QUESTS.find((q) => q.id === id);

/** Mitte einer Waldzone (für Kartenmarkierungen) */
export function zoneCenter(id) {
  const z = zoneMid(id);
  return { x: forestPathX(z), z };
}

/** Auftraggeber: Name, Symbol und wo man sie findet (Haus = draußen an der Tür markieren) */
export const QUEST_GIVERS = {
  elder: { name: 'Oma Linde', icon: '👵', house: 'elder' },
  smith: { name: 'Schmied Bruno', icon: '⚒️', house: 'smithy' },
  witch: { name: 'Kräuterhexe Mathilda', icon: '🧪', house: 'witch' },
  host: { name: 'Wirtin Greta', icon: '🍄', house: 'tavern' },
  paul: { name: 'Dorfkind Paul', icon: '🧒' },
  konrad: { name: 'Wache Konrad', icon: '🛡️' },
};
