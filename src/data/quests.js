/**
 * Aufträge (Quests) in „Abenteuer in Kaladronien“.
 *
 * Felder:
 *   id, giver      Auftraggeber (NPC-id: elder, smith, witch, host, paul, konrad · Glutsand: samira, ruben · Frostzinnen: hedda)
 *   area           Gebiet, zu dem der Auftrag gehört (für Questlog und Weltkarte; fehlt = forest)
 *   main           Hauptgeschichte (steht im Tracker oben, goldener Rahmen)
 *   requires       erst verfügbar, wenn diese Aufträge erledigt sind
 *   type           'reach'   Ort/Wegstein erreichen        (target.waypoint)
 *                  'kill'    Gegner besiegen               (target.enemy, target.minLevel, target.tier)
 *                  'collect' Dinge sammeln                 (target.from: Gegner mit Beute | 'herb' im Wald)
 *                  'find'    Gegenstände finden            (target.spot oder target.spots: [{x, z}] im Gebiet where.area)
 *                  'deliver' etwas zu jemandem bringen     (target.npc)
 *                  'boss'    Gebietsboss besiegen          (target.boss: Gebiet-id, fehlt = forest/Kribbelbein)
 *                  'rescue'  jemanden befreien             (target.rescue: id aus RESCUE_NPCS, npcs.js)
 *                  'deliver' mit target.needs: erst abgeben, wenn quest[needs] gesetzt ist (z. B. Herzsplitter aufgesammelt)
 *   turnIn         statt zurück zum Auftraggeber: Abschluss an einem Ort { area, x, z, label } (das Gebiet ruft Game._questReward)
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
import { npcDef, ENCOUNTERS, encounterPos } from './npcs.js';
import { FROST, frostPathX as fpx, MOUNTAIN_POST, FROST_POST_NPCS, FROST_SPOTS, FROST_RESCUE, ICE_GATE, LAKE } from './frostzinnen.js';

const zoneMid = (id) => { const z = FOREST.zones.find((q) => q.id === id); return (z.from + z.to) / 2; };
const toyZ = -27;

export const QUESTS = [
  // ---------- Hauptgeschichte (Oma Linde) ----------
  {
    id: 'wegstein', giver: 'elder', main: true, type: 'reach', count: 1,
    title: 'Der erste Wegstein', icon: ':waypoint:',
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
    title: 'Königin Kribbelbein', icon: ':spider:',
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
    title: 'Eisen für die Esse', icon: ':chain:',
    thing: { name: 'Eisenbrocken', icon: ':rock:' },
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
    title: 'Leuchtkräuter', icon: ':el_nature:',
    thing: { name: 'Leuchtkraut', icon: ':el_nature:' },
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
    title: 'Ein Päckchen für Konrad', icon: ':crate:',
    thing: { name: 'Kräuterpäckchen', icon: ':crate:' },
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
    title: 'Grummelige Pilze', icon: ':mushroom:',
    thing: { name: 'Grummelpilz', icon: ':mushroom:' },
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
    title: 'Pauls Holzschwert', icon: ':dagger:',
    thing: { name: 'Holzschwert', icon: ':dagger:' },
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
    title: 'Ein starker Gegner', icon: ':crown:',
    thing: { name: 'Elite-Gegner', icon: ':crown:' },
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
    title: 'Ein Brief für den Staubkrug', icon: ':letter:',
    thing: { name: 'Brief von Oma Linde', icon: ':letter:' },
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
    title: 'Spuren am Sonnentempel', icon: ':search:',
    thing: { name: 'Riesenschuppe', icon: ':flag:' },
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
    title: 'Sandtyrann Glutstachel', icon: ':scorpion:',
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
    title: 'Geierfedern', icon: ':feather:',
    thing: { name: 'Geierfeder', icon: ':feather:' },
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
    title: 'Verlorene Wasserflaschen', icon: ':jar:',
    thing: { name: 'Wasserflasche', icon: ':jar:' },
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
    title: 'Der Wächter der Dünen', icon: ':crown:',
    thing: { name: 'Elite-Skorpion', icon: ':scorpion:' },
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
  // ---------- Frostzinnen: Hauptgeschichte (Oma Linde → Kommandantin Hedda → Oma Linde) ----------
  {
    id: 'fz_ruf', giver: 'elder', area: 'frostzinnen', main: true, requires: ['gs_sandtyrann'], type: 'deliver', count: 1,
    title: 'Der Ruf der Berge', icon: ':mountain:',
    thing: { name: 'Oma Lindes Nachricht', icon: ':quest:' },
    target: { npc: 'hedda' },
    where: { area: 'frostzinnen', npc: 'hedda', hint: 'Bergposten an der Passstraße in den Frostzinnen (Weltkarte am Dorfplatz)' },
    goal: 'Reise zum Bergposten und sprich mit Kommandantin Hedda',
    text: {
      offer: 'Schon seit Wochen kommt kein Händler mehr aus dem Norden. Die Pässe in den Frostzinnen sind zugefroren, und nachts leuchtet ein seltsames blaues Licht auf dem Gipfel. Das gefällt mir nicht. Am Bergposten hält Kommandantin Hedda Wache – geh zu ihr und frag, was da oben los ist. Und zieh dich warm an, mein Schatz!',
      active: 'Der Bergposten liegt an der Passstraße, ein gutes Stück hinter der Almwiese. Kommandantin Hedda steht vor dem Wachhaus.',
      done: 'Linde schickt dich? Dann bist du wohl die Heldin aus dem Süden – oder der Held, je nachdem. Gut, dass du da bist. Hier oben ist etwas Großes erwacht.',
    },
    reward: { gold: 100, xp: 1200 },
  },
  {
    id: 'fz_spuren', giver: 'hedda', area: 'frostzinnen', main: true, requires: ['fz_ruf'], type: 'rescue', count: 1,
    title: 'Spuren im Schnee', icon: ':footprints:',
    target: { rescue: 'bergfuehrerin' },
    where: { area: 'frostzinnen', x: FROST_RESCUE.frieda.x, z: FROST_RESCUE.frieda.z, hint: FROST_RESCUE.frieda.where },
    goal: 'Finde die vermisste Bergführerin Frieda',
    text: {
      offer: 'Auf dem Gipfel ist ein uralter Wächter erwacht – ein Golem aus Gletschereis. Seitdem friert alles zu, und die Biester werden wild. Unsere Bergführerin Frieda wollte nachsehen und ist nicht zurückgekommen. Ihre Spuren führen am Rand des Tannenwalds zu einer Felsnische. Bitte finde sie! Ohne sie kennt niemand den Weg zum Tempel.',
      active: 'Friedas Spuren enden an einer Felsnische am Rand des Tannenwalds, östlich vom Weg. Schneebestien treiben sich dort herum – sei vorsichtig!',
      done: 'Frieda lebt! Und sie sagt, du hast sie aus der Lawine gegraben. Danke – das vergesse ich dir nicht. Jetzt haben wir eine Chance.',
    },
    reward: { gold: 140, xp: 2200, skillPoint: 1 },
  },
  {
    id: 'fz_tor', giver: 'hedda', area: 'frostzinnen', main: true, requires: ['fz_spuren'], type: 'find', count: 3,
    title: 'Das Tor im Eis', icon: ':el_frost:',
    thing: { name: 'Runenstein', icon: ':el_frost:' },
    target: { spots: FROST_SPOTS.runen },
    where: { area: 'frostzinnen', x: fpx(-238), z: -238, hint: 'die drei Eishöhlen am Gletscher' },
    turnIn: { area: 'frostzinnen', x: ICE_GATE.x, z: ICE_GATE.z + 3, label: 'Tor im Eis', text: 'Bring die Runensteine zum Tor im Eis' },
    goal: 'Finde die drei Runensteine in den Eishöhlen',
    text: {
      offer: 'Frieda kennt den Weg zum Gletschertempel. Aber das Tempeltor ist mit dickem Eis verschlossen. Nur drei alte Runensteine können es öffnen. Sie liegen vor den drei Eishöhlen am Gletscher. Bring sie zum Tor auf dem Gipfelgrat und setz sie in die Fassungen – dann schmilzt das Eis!',
      active: 'Die Runensteine liegen vor den Eingängen der Eishöhlen: eine im Westen, eine im Osten und eine an der großen Spalte. Danach bring sie zum Tor im Eis auf dem Gipfelgrat.',
      done: 'Das Tor ist offen!',
    },
    reward: { gold: 160, xp: 3000, skillPoint: 1 },
  },
  {
    id: 'fz_herz', giver: 'hedda', area: 'frostzinnen', main: true, requires: ['fz_tor'], type: 'deliver', count: 1,
    title: 'Das Herz des Gletschers', icon: ':el_frost:',
    thing: { name: 'Herzsplitter', icon: ':el_frost:' },
    target: { npc: 'elder', needs: 'heartShard' },
    where: { area: 'frostzinnen', x: fpx(FROST.arena.z), z: FROST.arena.z, hint: 'im Gletschertempel auf dem Gipfel' },
    goal: 'Besiege den Eiswächter und bring den Kristallsplitter zu Oma Linde',
    text: {
      offer: 'Hinter dem Tor liegt der Gletschertempel. Dort wartet der Eiswächter – Gletscherherz. Er ist riesig, aber langsam. Feuer und schwere Schläge setzen ihm zu, Frost macht ihm gar nichts. Wenn seine Faust im Boden stecken bleibt: Schlag auf das leuchtende Herz! Und in seinem Herzen steckt ein Kristall. Linde will ihn sehen, sagt Frieda. Werde stark genug (Level 21 ist gut) und komm heil zurück!',
      active: 'Gletscherherz wartet im Tempel auf dem Gipfel. Achte auf die Bodenmarkierungen, versteck dich hinter Säulen vor seinem Frostatem und wärm dich an den Feuerschalen. Den Splitter bringst du dann zu Oma Linde.',
      done: 'Zeig her … Bei allen Sternen. Dieser Splitter ist warm, obwohl er aus Eis ist – und er summt ganz leise. So einen habe ich schon einmal gesehen, vor sehr langer Zeit. Er ist ein Stück von etwas viel Größerem … Ich muss in meinen alten Büchern nachsehen. Gut gemacht, mein Schatz. Die Frostzinnen sind frei!',
    },
    reward: { gold: 300, xp: 6000, skillPoint: 1, item: { slot: 'weapon', rarity: 'rare' } },
  },

  // ---------- Frostzinnen: Nebenaufträge am Bergposten (Kommandantin Hedda) ----------
  {
    id: 'fz_felle', giver: 'hedda', area: 'frostzinnen', requires: ['fz_ruf'], type: 'collect', count: 8,
    title: 'Warme Felle', icon: ':bear:‍:st_frozen:',
    thing: { name: 'Frostbärenfell', icon: ':flag:' },
    target: { from: 'frostbaer', chance: 0.75 },
    where: { area: 'frostzinnen', x: fpx(-240), z: -240, hint: 'Frostbären leben am Pass, auf dem Gletscher und am See' },
    goal: 'Sammle Frostbärenfelle',
    text: {
      offer: 'Meine Wachen frieren sich nachts die Zehen ab. Frostbären haben das dickste Fell weit und breit. Bring mir acht Felle, dann näht Gunnar dir einen Pelzumhang, der dich im Schneesturm warm hält.',
      active: 'Frostbären findest du am Pass, auf dem Gletscher und am Bergsee. Die meisten lassen ein Fell zurück.',
      done: 'Acht dicke Felle! Meine Wachen werden dich lieben. Und hier – Gunnar hat ihn schon fertig genäht. Damit wird dir im Sturm nicht so schnell kalt.',
    },
    reward: { gold: 150, xp: 2600, item: { slot: 'body', rarity: 'rare', warmth: 25, name: 'Pelzumhang' } },
  },
  {
    id: 'fz_vorraete', giver: 'hedda', area: 'frostzinnen', requires: ['fz_ruf'], type: 'find', count: 4,
    title: 'Verlorene Vorräte', icon: ':crate:',
    thing: { name: 'Vorratskiste', icon: ':crate:' },
    target: { spots: FROST_SPOTS.vorraete },
    where: { area: 'frostzinnen', x: fpx(-118), z: -118, hint: 'in den Schneewehen am Tannenwald und am Windigen Pass' },
    goal: 'Finde die verlorenen Vorratskisten in den Schneewehen',
    text: {
      offer: 'Weißfang hat unseren letzten Vorratsschlitten umgeworfen, und der Sturm hat die Kisten in alle Richtungen geweht. Vier liegen noch irgendwo in den Schneewehen – zwei im Tannenwald, zwei am Pass. Ohne sie wird es ein hungriger Winter.',
      active: 'Die Kisten stecken in Schneewehen abseits vom Weg: zwei im Tannenwald unterhalb von uns, zwei oben am Windigen Pass.',
      done: 'Mehl, Dörrobst und – oh! – Gunnars Teevorrat! Er wird vor Freude tanzen. Hier, nimm das.',
    },
    reward: { gold: 120, xp: 2000, potions: { health: 2, mana: 1 } },
  },
  {
    id: 'fz_geister', giver: 'hedda', area: 'frostzinnen', requires: ['fz_ruf'], type: 'kill', count: 12,
    title: 'Die Geister am Pass', icon: ':ghost:',
    thing: { name: 'Frostgeist', icon: ':ghost:' },
    target: { enemy: 'frostgeist' },
    where: { area: 'frostzinnen', x: fpx(-190), z: -190, hint: 'Frostgeister schweben am Windigen Pass und auf dem Gletscher' },
    goal: 'Besiege Frostgeister',
    text: {
      offer: 'Nachts heulen Frostgeister über den Pass und blasen jedem Reisenden Eis ins Gesicht. Feuer vertreibt sie, normale Hiebe treffen sie nur halb. Besiegst du zwölf von ihnen? Dann können die Händler wieder durch.',
      active: 'Frostgeister schweben am Windigen Pass, auf dem Gletscher und am See. Pass auf ihren Frostatem auf!',
      done: 'Endlich Ruhe am Pass! Ich habe heute Nacht zum ersten Mal seit Wochen durchgeschlafen. Hier, aus der Waffenkammer.',
    },
    reward: { gold: 170, xp: 2800, skillPoint: 1, item: { slots: ['helm', 'gloves', 'boots', 'shield'], rarity: 'rare' } },
  },

  // ---------- Begegnungen unterwegs (typ 'begegnung') ----------
  {
    id: 'kian_geier', giver: 'spaeher', area: 'glutsand', typ: 'begegnung', type: 'kill', count: 6,
    title: 'Freie Sicht für Kian', icon: ':bird:',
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
  {
    id: 'sepp_schneemaenner', giver: 'wanderer_sepp', area: 'frostzinnen', typ: 'begegnung', type: 'find', count: 5,
    title: 'Sepps Schneemänner', icon: ':snowman:',
    thing: { name: 'Schneemann', icon: ':snowman:' },
    target: { spots: FROST_SPOTS.schneemaenner, breakable: 'snowman' },
    where: { area: 'frostzinnen', x: fpx(-60), z: -60, hint: 'entlang des Wegs, vom Almboden bis zum Bergsee' },
    goal: 'Finde Sepps Schneemänner, ohne sie umzuhauen',
    text: {
      offer: 'Grüß dich! Ich bin Sepp und baue Schneemänner – den ganzen Weg hinauf bis zum See, jeder mit einem roten Schal. Gehst du sie besuchen und schaust, ob alle noch stehen? Aber nicht umhauen, ja? Ein umgehauener zählt nicht!',
      active: 'Meine Schneemänner tragen rote Schals. Geh einfach nah heran. Und bitte – nicht draufhauen!',
      done: 'Alle fünf stehen noch? Wunderbar! Du hast ein Herz für Schneemänner. Hier, mein Notgroschen – und ein Glücksbringer.',
    },
    reward: { gold: 90, xp: 1400, potions: { health: 1 } },
  },
  {
    id: 'anton_seil', giver: 'bergsteiger', area: 'frostzinnen', typ: 'begegnung', type: 'find', count: 1,
    title: 'Antons Kletterseil', icon: ':rope:',
    thing: { name: 'Kletterseil', icon: ':rope:' },
    target: { spots: [FROST_SPOTS.seil] },
    where: { area: 'frostzinnen', x: FROST_SPOTS.seil.x, z: FROST_SPOTS.seil.z, hint: 'am Anfang des Gletschers, östlich vom Weg' },
    goal: 'Finde Antons Kletterseil am Gletscher',
    text: {
      offer: 'Ich will auf den Gipfel! Ganz nach oben, zum Tempel! Aber eine Böe hat mir das Kletterseil vom Rucksack gerissen. Es liegt irgendwo am Anfang des Gletschers. Ohne Seil komm ich nicht über die Spalten. Holst du es mir?',
      active: 'Das Seil ist rot-gelb und liegt am Gletscher, östlich vom Weg. Du kannst es nicht übersehen!',
      done: 'Mein Seil! Jetzt steht dem Gipfel nichts mehr im Weg – außer dem Eiswächter vielleicht … Den überlasse ich lieber dir. Danke!',
    },
    reward: { gold: 80, xp: 1300, potions: { mana: 2 } },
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
  elder: { name: 'Oma Linde', icon: ':person:', house: 'elder' },
  smith: { name: 'Schmied Bruno', icon: ':hammer:', house: 'smithy' },
  witch: { name: 'Kräuterhexe Mathilda', icon: ':potion_life:', house: 'witch' },
  host: { name: 'Wirtin Greta', icon: ':mushroom:', house: 'tavern' },
  paul: { name: 'Dorfkind Paul', icon: ':person:' },
  board: { name: 'Auftragstafel', icon: ':board:' },   // Zettel am Dorfplatz (src/systems/Board.js)
  // Begegnungen unterwegs (src/data/npcs.js → ENCOUNTERS)
  ...Object.fromEntries(ENCOUNTERS.map((e) => [e.id, { name: e.name, icon: e.icon, area: e.area,
    at: encounterPos(e, { forest: forestPathX, glutsand: gpx, frostzinnen: fpx }[e.area]) }])),
  konrad: { name: 'Wache Konrad', icon: ':sk_shield:' },
  // Glutsand-Weiten: stehen am Handelsposten (area + at = Ort im Gebiet)
  ...Object.fromEntries(POST_NPCS.map((n) => [n.id, { name: npcDef(n.id).name, icon: n.icon, area: 'glutsand',
    at: { x: TRADING_POST.x + n.dx, z: TRADING_POST.z + n.dz } }])),
  // Frostzinnen: stehen am Bergposten
  ...Object.fromEntries(FROST_POST_NPCS.map((n) => [n.id, { name: npcDef(n.id).name, icon: n.icon, area: 'frostzinnen',
    at: { x: MOUNTAIN_POST.x + n.dx, z: MOUNTAIN_POST.z + n.dz } }])),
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
