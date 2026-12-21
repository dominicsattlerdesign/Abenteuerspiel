/**
 * Aufträge (Quests) im Funkelwald-Abenteuer.
 *
 * Felder:
 *   id, giver      Auftraggeber (NPC-id: elder, smith, witch, host, paul, konrad · Glutsand: samira, ruben)
 *   area           Gebiet, zu dem der Auftrag gehört (für Questlog und Weltkarte; fehlt = forest)
 *   main           Hauptgeschichte (steht im Tracker oben, goldener Rahmen)
 *   requires       erst verfügbar, wenn diese Aufträge erledigt sind
 *   type           'reach'   Ort/Wegstein erreichen        (target.waypoint)
 *                  'kill'    Gegner besiegen               (target.enemy, target.minLevel, target.tier)
 *                  'collect' Dinge sammeln                 (target.from: Gegner mit Beute | 'herb' im Wald)
 *                  'find'    Gegenstände finden            (target.spot oder target.spots: [{x, z}] im Gebiet where.area)
 *                  'deliver' etwas zu jemandem bringen     (target.npc)
 *                  'boss'    Gebietsboss besiegen          (target.boss: Gebiet-id, fehlt = forest/Kribbelbein)
 *   count          wie viele
 *   thing          Name + Symbol des Sammelguts (für Fortschritt und Meldungen)
 *   where          Hinweis + Markierung auf der Karte: { area, zone } oder { area, x, z } oder { npc }
 *   text           offer (Angebot), active (wenn man nochmal fragt), done (Abgabe)
 *   reward         gold, xp, potions: { health, mana }, item: { slot | slots, rarity }, luck (Glücksstein)
 *
 * Deutsche Felder (Teil E4) – werden für jeden Auftrag automatisch ergänzt (deutscheFelder):
 *   gebiet           = area (fehlt = 'forest')
 *   typ              'haupt' | 'neben' | 'auftragstafel' | 'kopfgeld' | 'rettung' | 'begegnung'
 *   questgeber       = giver
 *   voraussetzungen  = requires
 *   ziele            [{ art: type, ziel: target, anzahl: count, text: goal }]
 *   belohnung        = reward
 *   folgequest       Aufträge, die erst nach diesem kommen
 * Dynamische Aufträge (Auftragstafel, Kopfgelder) erzeugt src/systems/Board.js zur Laufzeit.
 */
import { FOREST, forestPathX } from './forest.js';
import { GLUTSAND, glutsandPathX as gpx, TRADING_POST, POST_NPCS, GLUTSAND_SPOTS } from './glutsand.js';
import { npcDef, ENCOUNTERS } from './npcs.js';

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

  // ---------- Glutsand-Weiten: Hauptgeschichte (Oma Linde → Kundschafter Ruben) ----------
  {
    id: 'gs_brief', giver: 'elder', area: 'glutsand', main: true, requires: ['kribbelbein'], type: 'deliver', count: 1,
    title: 'Ein Brief für den Staubkrug', icon: '✉️',
    thing: { name: 'Brief von Oma Linde', icon: '✉️' },
    target: { npc: 'ruben' },
    where: { area: 'glutsand', npc: 'ruben', hint: 'Handelsposten „Staubkrug“ in den Glutsand-Weiten (Weltkarte am Dorfplatz)' },
    goal: 'Bring Kundschafter Ruben am Handelsposten Oma Lindes Brief',
    text: {
      offer: 'Seit Kribbelbein weg ist, kommen wieder Reisende aus dem Südosten. Sie erzählen von einem riesigen Skorpion, der in den Glutsand-Weiten die Karawanen erschreckt. Mein alter Freund Ruben ist dort Kundschafter. Bringst du ihm diesen Brief? Reise über die Weltkarte am Dorfplatz.',
      active: 'Ruben wartet am Handelsposten „Staubkrug“, ein Stück hinter dem Glutsand-Tor. Die Weltkarte am Dorfplatz bringt dich hin.',
      done: 'Ein Brief von Linde? Lass sehen … Hm, sie schreibt, du hättest Königin Kribbelbein besiegt! Dann bist du genau die Hilfe, die wir hier brauchen. Willkommen im Staubkrug!',
    },
    reward: { gold: 60, xp: 400 },
  },
  {
    id: 'gs_spur', giver: 'ruben', area: 'glutsand', main: true, requires: ['gs_brief'], type: 'find', count: 3,
    title: 'Spuren am Sonnentempel', icon: '🔍',
    thing: { name: 'Riesenschuppe', icon: '🟠' },
    target: { spots: GLUTSAND_SPOTS.spuren },
    where: { area: 'glutsand', x: gpx(-244), z: -244, hint: 'vor dem Sonnentempel, ganz am Ende der Glutsand-Weiten' },
    goal: 'Finde Spuren des Riesenskorpions vor dem Sonnentempel',
    text: {
      offer: 'Die Händler sagen, das Ungeheuer haust im alten Sonnentempel im Norden. Bevor wir etwas unternehmen, muss ich sicher sein. Geh bis vor den Tempel und such nach Spuren – wenn es wirklich so groß ist, verliert es Panzerschuppen so groß wie Wagenräder. Bring mir drei!',
      active: 'Die Schuppen liegen vor dem Sonnentempel, ganz im Norden. Folge dem Weg durch das Dünenmeer und die Geierschlucht. Sie glimmen orange.',
      done: 'Bei allen Kakteen … die sind ja riesig und noch warm! Es ist also wahr: Der Sandtyrann Glutstachel ist erwacht. Gut gemacht – das hier hilft dir für das, was kommt.',
    },
    reward: { gold: 80, xp: 900, skillPoint: 1 },
  },
  {
    id: 'gs_sandtyrann', giver: 'ruben', area: 'glutsand', main: true, requires: ['gs_spur'], type: 'boss', count: 1,
    title: 'Sandtyrann Glutstachel', icon: '🦂',
    target: { boss: 'glutsand' },
    where: { area: 'glutsand', x: gpx(GLUTSAND.arena.z), z: GLUTSAND.arena.z, hint: 'im Hof des Sonnentempels' },
    goal: 'Besiege den Sandtyrannen Glutstachel im Sonnentempel',
    text: {
      offer: 'Glutstachel gräbt sich unter dem Tempelhof ein und bricht heraus, sobald jemand den Hof betritt. Seine Scheren und der Stachel sind gefährlich, aber Kälte macht ihn langsam – Frost trifft ihn hart, Feuer kitzelt ihn nur. Werde stark genug (Level 14 ist gut), nimm Tränke mit und befreie die Glutsand-Weiten!',
      active: 'Der Sandtyrann wartet im Hof des Sonnentempels. Achte auf die Markierungen am Boden – und auf Sandhügel, die dich verfolgen!',
      done: 'Du hast es wirklich geschafft! Die Karawanen können wieder ziehen, und alle im Staubkrug erzählen von dir. Nimm das – und grüß Oma Linde von mir!',
    },
    reward: { xp: 1500, skillPoint: 1, item: { slot: 'weapon', rarity: 'rare' } },
  },

  // ---------- Glutsand-Weiten: Nebenaufträge am Handelsposten ----------
  {
    id: 'gs_federn', giver: 'samira', area: 'glutsand', requires: ['gs_brief'], type: 'collect', count: 6,
    title: 'Geierfedern', icon: '🪶',
    thing: { name: 'Geierfeder', icon: '🪶' },
    target: { from: 'geier', chance: 0.55 },
    where: { area: 'glutsand', x: gpx(-180), z: -180, hint: 'Geier kreisen über dem Dünenmeer und der Geierschlucht' },
    goal: 'Sammle Geierfedern von Aasgeiern',
    text: {
      offer: 'Psst, Federn von Geiern sind in der Stadt sehr begehrt – als Schreibfedern und für schicke Hüte! Die Geier über der Schlucht verlieren gern welche, wenn man sie verscheucht. Bringst du mir sechs Stück?',
      active: 'Geier gibt es im Dünenmeer und vor allem in der Geierschlucht. Ungefähr jeder zweite lässt eine Feder fallen.',
      done: 'Wunderschön, sogar mit glänzenden Spitzen! Hier, dein Anteil – und zwei Tränke, die kann man hier draußen immer brauchen.',
    },
    reward: { gold: 90, xp: 500, potions: { health: 2 } },
  },
  {
    id: 'gs_flaschen', giver: 'samira', area: 'glutsand', requires: ['gs_brief'], type: 'find', count: 4,
    title: 'Verlorene Wasserflaschen', icon: '🫗',
    thing: { name: 'Wasserflasche', icon: '🫗' },
    target: { spots: GLUTSAND_SPOTS.flaschen },
    where: { area: 'glutsand', x: gpx(-112), z: -112, hint: 'im Dünenmeer, abseits des Wegs' },
    goal: 'Finde die verlorenen Wasserflaschen im Dünenmeer',
    text: {
      offer: 'Ach herrje! Bei der letzten Sandböe ist mein Kamel durchgegangen, und dabei sind vier Wasserflaschen vom Sattel gefallen. Sie liegen irgendwo im Dünenmeer. Ohne Wasser kann ich keine Karawane ausrüsten. Findest du sie?',
      active: 'Die Flaschen liegen im Dünenmeer verstreut, links und rechts vom Weg. Halt nach etwas Glitzerndem im Sand Ausschau!',
      done: 'Alle vier! Und kein Tropfen verschüttet. Du bist ein Schatz. Hier, das hat ein Reisender bei mir gelassen – dir passt es bestimmt.',
    },
    reward: { gold: 70, xp: 450, item: { slots: ['helm', 'body', 'gloves', 'boots'], rarity: 'magic' } },
  },
  {
    id: 'gs_elite', giver: 'ruben', area: 'glutsand', requires: ['gs_brief'], type: 'kill', count: 1,
    title: 'Der Wächter der Dünen', icon: '👑',
    thing: { name: 'Elite-Skorpion', icon: '🦂' },
    target: { enemy: 'skorpion', tier: 'elite' },
    where: { area: 'glutsand', x: gpx(-142), z: -142, hint: 'Wächterlager am Ende des Dünenmeers' },
    goal: 'Besiege den Elite-Skorpion am Ende des Dünenmeers',
    text: {
      offer: 'Am Ende des Dünenmeers bewacht ein großer Skorpion mit goldenem Schimmer den Weg zur Geierschlucht. Die Karawanen trauen sich nicht vorbei. Besiegst du ihn? Tipp: Wenn er den Stachel hebt, weich zur Seite aus!',
      active: 'Der Elite-Skorpion lauert im Wächterlager am Ende des Dünenmeers, kurz vor der Geierschlucht.',
      done: 'Der Weg ist frei! Die Karawanenführer werden sich freuen. Hier, aus meiner Truhe – das ist etwas Besonderes.',
    },
    reward: { gold: 120, xp: 700, skillPoint: 1, item: { slots: ['shield', 'helm', 'body'], rarity: 'rare' } },
  },
  // ---------- Begegnungen unterwegs (typ 'begegnung') ----------
  {
    id: 'kian_geier', giver: 'spaeher', area: 'glutsand', typ: 'begegnung', type: 'kill', count: 6,
    title: 'Freie Sicht für Kian', icon: '🦅',
    target: { enemy: 'geier' },
    where: { area: 'glutsand', hint: 'Geierschlucht' },
    goal: 'Besiege Geier in der Geierschlucht',
    text: {
      offer: 'Psst! Ich beobachte die Schlucht, aber die Geier kreisen dauernd über mir und kreischen. Verscheuchst du sechs von ihnen? Dann kann ich endlich in Ruhe spähen.',
      active: 'Noch ein paar Geier – sie kreisen über der Schlucht. Pass auf ihre Sturzflüge auf!',
      done: 'Herrlich still! Jetzt sehe ich alles. Hier, nimm das – und halt die Augen offen nach der Felsnadel!',
    },
    reward: { gold: 70, xp: 420, potions: { health: 2 } },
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
  board: { name: 'Auftragstafel', icon: '📋' },   // Zettel am Dorfplatz (src/systems/Board.js)
  // Begegnungen unterwegs (src/data/npcs.js → ENCOUNTERS)
  ...Object.fromEntries(ENCOUNTERS.map((e) => [e.id, { name: e.name, icon: e.icon, area: e.area,
    at: { x: (e.area === 'forest' ? forestPathX : gpx)(e.path) + e.dx, z: e.path } }])),
  konrad: { name: 'Wache Konrad', icon: '🛡️' },
  // Glutsand-Weiten: stehen am Handelsposten (area + at = Ort im Gebiet)
  ...Object.fromEntries(POST_NPCS.map((n) => [n.id, { name: npcDef(n.id).name, icon: n.icon, area: 'glutsand',
    at: { x: TRADING_POST.x + n.dx, z: TRADING_POST.z + n.dz } }])),
};

/** Deutsche Felder ergänzen (siehe Kopf der Datei); auch für Aufträge der Auftragstafel */
export function deutscheFelder(q) {
  q.gebiet ||= q.area || q.where?.area || 'forest';
  q.typ ||= q.main ? 'haupt' : 'neben';
  q.questgeber = q.giver;
  q.voraussetzungen = q.requires || [];
  q.ziele = [{ art: q.type, ziel: q.target || null, anzahl: q.count, text: q.goal }];
  q.belohnung = q.reward;
  q.folgequest = QUESTS.filter((x) => (x.requires || []).includes(q.id)).map((x) => x.id);
  return q;
}
for (const q of QUESTS) deutscheFelder(q);
