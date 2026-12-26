/**
 * Dorfbewohner aus dem gemeinsamen Grundkörper (blender/build_villagers.py).
 * Die Beschreibung steht in npcs.json – dieselbe Datei liest auch das Blender-Skript.
 *
 * Je Körperform gibt es eine Datei npc_<körper>.glb (Schlüssel `npc_<körper>` in models.js).
 * Ein Bewohner zeigt davon nur seine Teile: Körperzonen (ohne die von Kleidern verdeckten),
 * Frisur, Bart, Kleidungsstücke und Werkzeug.
 */
import SPEC from './npcs.json';
import { FROST_SPOTS, FROST_RESCUE } from './frostzinnen.js';

export const NPC_SPEC = SPEC;
const ZONES = ['head', 'torso', 'upperarm', 'forearm', 'hand', 'hips', 'thigh', 'shin', 'foot'];
const hex = (s) => parseInt(String(s).slice(1), 16);

/** Beschreibung eines Bewohners (oder null) */
export function npcDef(id) { return SPEC.npcs[id] || null; }

/** Modell-Schlüssel (models.js) des Bewohners */
export function npcModelKey(id) { return `npc_${SPEC.npcs[id].body}`; }

/** Farben als Zahlen: skin, hair, cloth, cloth2, pants */
export function npcColors(id) {
  const out = {};
  for (const [k, v] of Object.entries(SPEC.npcs[id]?.colors || {})) out[k] = hex(v);
  return out;
}

/** Gesichtsdetails (HeroDetail.setFace): aus npcs.json „face“, sonst nach Körperform (alte Leute mit Falten) */
export function npcFace(id) {
  const n = SPEC.npcs[id];
  if (!n) return {};
  const old = SPEC.bodies[n.body]?.old;
  return { ...(old ? { age: 0.9, spots: 0.5 } : {}), ...(n.face || {}), hair: hex(n.colors?.hair || '#5a4030'),
    stubble: n.beard ? 0.3 : 0 };
}

/** Herkunft (Stickmuster der Saumbänder, heroDetail.js TRIM_PATTERN): npcs.json „region“, sonst Waldviertel */
export function npcRegion(id) { return SPEC.npcs[id]?.region || 'wald'; }

/** Welche Teile der Datei der Bewohner zeigt */
export function npcPartFilter(id) {
  const n = SPEC.npcs[id];
  const hidden = new Set();
  for (const p of n.pieces || []) for (const z of SPEC.pieces[p]?.hides || []) hidden.add(z);
  const keep = new Set(ZONES.filter((z) => !hidden.has(z)).map((z) => `body_${z}`));
  for (const p of n.pieces || []) keep.add(`outfit_${p}`);
  if (n.hair) keep.add(`hair_${n.hair}`);
  if (n.beard) keep.add(`beard_${n.beard}`);
  if (n.tool) keep.add(`tool_${n.tool}`);
  // Blender hängt bei doppelten Namen „.001“ an, GLTFLoader macht daraus „_1“
  return (name) => keep.has(name.replace(/([._]\d+)+$/, ''));
}

/** Eigene Animationen (z. B. Gehstock-Haltung, Fegen statt Hämmern) – ergänzt VILLAGER_ANIMS */
export function npcAnims(id, base) {
  const own = SPEC.npcs[id]?.anims || {};
  const out = { ...base };
  for (const [state, clip] of Object.entries(own)) out[state] = [clip, ...(base[state] || [])];
  return out;
}

/** Körperformen (für models.js) */
export const NPC_BODIES = Object.keys(SPEC.bodies);

// ===========================================================================
//  Gefangene Bewohner, die man in den Gebieten rettet (Teil E3)
// ===========================================================================
/**
 * Jeder Eintrag beschreibt eine Person, die gerettet werden kann und dann nach Sonnental zieht.
 *
 *   id, name, icon    Name (Aussehen der Blender-Figur: gleicher Eintrag in npcs.json)
 *   herkunft          Gebiet, in dem sie gefangen ist (areas.js → GEBIETE)
 *   aussehen          Kurzbeschreibung (für Doku und Questlog)
 *   ort               { x, z, art } – wo und wie gefangen:
 *                     art 'kokon' (Spinnenkokon) · 'baum' (hohler Baum, Felsbrocken davor) · 'wagen' (umgestürzter Wagen, gefesselt)
 *                         'tuer' (verschüttete Tempeltür) · 'felsnadel' (Felsnadel, Seil hinunterlassen)
 *                     ort.x/z dürfen Funktionen der Weg-Mitte sein (siehe unten)
 *   wachen            Gegner, die zuerst besiegt werden müssen: { mix: { gegnerId: Gewicht }, anzahl, level: [von, bis] }
 *   befreien          { text: Hinweis beim Halten von A, dauer: Sekunden }
 *   gebaeude          Bauplatz in Sonnental (src/data/village.js → PLOTS)
 *   dienste           was die Person im fertigen Haus anbietet (Game._settlementService)
 *   dialoge           gefunden (Wachen noch da), dank (nach dem Befreien), geruest, fertig, tipps (zufällig)
 */
export const RESCUE_NPCS = [
  {
    id: 'jorin', name: 'Förster Jorin', icon: ':cls_ranger:', herkunft: 'forest',
    aussehen: 'grünes Hemd, brauner Wollumhang mit Kapuze, Ledergürtel, Vollbart – Waldkleidung aus Leder und Wolle',
    ort: { art: 'kokon', path: -165, dx: -8 },
    wachen: { mix: { spinnchen: 1 }, anzahl: 4, level: [5, 6] },
    befreien: { text: 'Netz durchschneiden', dauer: 2.2 },
    gebaeude: 'bp_jorin', dienste: ['bogenhandel', 'kopfgeld_wolf'],
    dialoge: {
      gefunden: 'Mmmpf! Hilfe! Die Spinnchen haben mich eingesponnen! Vorsicht – sie lauern noch hier herum!',
      dank: 'Frei! Danke, tausend Dank! Ich bin Jorin, der Förster. Nach Kribbelbeins Netzen ist mir der Wald zu unheimlich geworden … Darf ich nach Sonnental ziehen? Dort baue ich mir ein Försterhaus!',
      geruest: 'Siehst du? Das Gerüst steht schon! Ein bisschen Moos noch aufs Dach, dann ist mein Försterhaus fertig. Komm nach deinem nächsten Ausflug wieder!',
      fertig: 'Willkommen in meinem Försterhaus! Ich habe Bögen und Köcher – und ich weiß, wo sich besonders gefährliche Wölfe herumtreiben.',
      tipps: ['Schattenwölfe greifen abwechselnd an. Halte Abstand und zähl mit!', 'Ein guter Köcher macht deine Pfeile stärker – schau mal in meine Auslage.'],
    },
  },
  {
    id: 'wilma', name: 'Pilzkundlerin Wilma', icon: ':mushroom:', herkunft: 'forest',
    aussehen: 'langes Kleid, roter Wollumhang, Haube – Waldkleidung aus Wolle',
    ort: { art: 'baum', path: -72, dx: 9 },
    wachen: { mix: { grummelpilz: 1 }, anzahl: 4, level: [3, 4] },
    befreien: { text: 'Felsbrocken wegschieben', dauer: 2.6 },
    gebaeude: 'bp_wilma', dienste: ['elementtraenke'],
    dialoge: {
      gefunden: 'Hallo? Ist da jemand? Die Grummelpilze haben mich in diesen hohlen Baum gedrängt und einen Felsbrocken davorgerollt!',
      dank: 'Ach, wie schön, wieder Sonne! Ich bin Wilma und kenne jeden Pilz im Wald. Aber hier draußen ist es mir zu wild geworden. Ich ziehe nach Sonnental und lege dort einen Kräutergarten an!',
      geruest: 'Die Pilzbeete sind schon angelegt, und das Glasdach kommt bald. Besuch mich nach deinem nächsten Ausflug!',
      fertig: 'Mein Kräutergarten ist fertig! Ich braue Elementtränke: Ein Schluck, und eine Weile lang trifft dein Element viel stärker.',
      tipps: ['Grummelpilze sind langsam, aber zäh. Feuer mögen sie gar nicht!', 'Rote Kappen mit Punkten nie essen – nur anschauen!'],
    },
  },
  {
    id: 'tarek', name: 'Karawanenhändler Tarek', icon: ':camel:', herkunft: 'glutsand',
    aussehen: 'heller Leinenumhang, blaues Kopftuch, Vollbart – Wüstenkleidung',
    ort: { art: 'wagen', path: -122, dx: 11 },
    wachen: { mix: { skorpion: 1 }, anzahl: 4, level: [10, 11] },
    befreien: { text: 'Seile losbinden', dauer: 2.2 },
    gebaeude: 'bp_tarek', dienste: ['wuestenwaren'],
    dialoge: {
      gefunden: 'He, du da! Mein Wagen ist umgekippt, und die Skorpione haben mich hier festgehalten! Erledige sie, dann binde mich los!',
      dank: 'Bei allen Dünen, danke! Ich bin Tarek, Karawanenhändler. Meine Kamele sind weg, aber meine Waren hab ich noch. In Sonnental gibt es bestimmt Kunden – ich baue mir dort einen Basarstand!',
      geruest: 'Die Stangen für mein Sonnensegel stehen schon! Bald kann ich dir meine Schätze zeigen. Schau nach deinem nächsten Ausflug wieder vorbei!',
      fertig: 'Willkommen an meinem Basar! Seltene Wüstenware – und jeden Tag etwas anderes. Schau dich um!',
      tipps: ['Skorpione heben den Stachel, bevor sie zustechen. Dann: zur Seite!', 'Meine Waren wechseln oft. Schau öfter mal vorbei!'],
    },
  },
  {
    id: 'selma', name: 'Sternkundlerin Selma', icon: ':telescope:', herkunft: 'glutsand',
    aussehen: 'dunkelblaues Kleid, goldener Leinenumhang, breiter Hut – Wüstenkleidung',
    ort: { art: 'tuer', path: -244, dx: -12 },
    wachen: { mix: { schlange: 2, skorpion: 1 }, anzahl: 4, level: [13, 14] },
    befreien: { text: 'Verschüttete Tür freiräumen', dauer: 3.0 },
    gebaeude: 'bp_selma', dienste: ['skill_reset', 'truhen_karte'],
    dialoge: {
      gefunden: 'Hörst du mich? Ich stecke hinter dieser Tempeltür fest – der Sand hat sie verschüttet! Draußen schleichen Schlangen herum, sei vorsichtig!',
      dank: 'Licht! Und Sterne bald auch wieder! Ich bin Selma, ich lese in den Sternen. Im Tempel wollte ich alte Sternkarten finden … In Sonnental ist der Himmel klar. Dort baue ich eine kleine Sternwarte!',
      geruest: 'Die Kuppel fehlt noch, aber die Mauern stehen! Komm nach deinem nächsten Ausflug wieder.',
      fertig: 'Meine Sternwarte ist fertig! Die Sterne verraten mir, wo noch Truhen versteckt sind – und ich kann deine Fertigkeiten günstiger neu ordnen als Oma Linde.',
      tipps: ['Die Sterne sagen: Wer ausweicht, gewinnt.', 'In jedem Gebiet sind noch Truhen versteckt. Frag mich, ich zeige sie dir auf der Karte!'],
    },
  },
  {
    id: 'ayla', name: 'Schmiedin Ayla', icon: ':hammer:', herkunft: 'glutsand',
    aussehen: 'Lederschürze, Kopftuch, Gürtel, Hammer – Wüstenkleidung',
    ort: { art: 'felsnadel', path: -186, dx: 12 },
    wachen: { mix: { geier: 1 }, anzahl: 4, level: [12, 13] },
    befreien: { text: 'Seil hinunterlassen', dauer: 2.4 },
    gebaeude: 'bp_ayla', dienste: ['verbessern'],
    dialoge: {
      gefunden: 'Hier oben! Ich bin auf die Felsnadel geklettert, um Erz zu suchen, und jetzt kreisen diese Geier um mich herum! Verscheuch sie, dann lass mir ein Seil runter!',
      dank: 'Puh, wieder festen Boden unter den Füßen! Ich bin Ayla, Schmiedin. Bruno in Sonnental ist ein alter Freund – ich baue mir neben dem Dorf eine Wüstenschmiede!',
      geruest: 'Die Lehmwände trocknen noch in der Sonne. Nach deinem nächsten Ausflug brennt meine Esse!',
      fertig: 'Meine Wüstenschmiede ist fertig! Gib mir einen Gegenstand und etwas Gold, dann mache ich ihn ein bisschen stärker.',
      tipps: ['Geier stoßen von oben herab. Wenn ihr Schatten wächst – ausweichen!', 'Gute Ausrüstung wird mit jedem Hammerschlag besser.'],
    },
  },
  // --- Frostzinnen (Schritt 8): ort.at = fester Ort statt path/dx ---
  {
    id: 'bergfuehrerin', name: 'Bergführerin Frieda', icon: ':compass:', herkunft: 'frostzinnen',
    aussehen: 'grüner Wollumhang mit Kapuze, Fellkragen, Ledergürtel, Wanderstock – Bergkleidung',
    ort: { art: 'lawine', at: FROST_RESCUE.frieda },
    wachen: { mix: { schneebestie: 1 }, anzahl: 3, level: [18, 19] },
    befreien: { text: 'Schnee wegschaufeln', dauer: 2.8 },
    gebaeude: 'bp_frieda', dienste: ['karten'],
    dialoge: {
      gefunden: 'Hallo?! Hier drin! Eine Lawine hat mich in der Felsnische eingeschlossen – und draußen schnüffeln Schneebestien herum!',
      dank: 'Endlich Luft! Danke dir! Ich bin Frieda, Bergführerin. Ich kenne jeden Pfad hier oben … aber die Berge sind zu wild geworden. In Sonnental baue ich mir eine Berghütte – dort zeichne ich Karten für dich!',
      geruest: 'Der Steinsockel steht, die ersten Balken liegen! Nach deinem nächsten Ausflug kommen die Schindeln aufs Dach.',
      fertig: 'Willkommen in meiner Berghütte! Ich zeichne Karten: Darauf siehst du Wegsteine, die du noch nicht gefunden hast, und versteckte Orte.',
      tipps: ['Wer oben am Grat steht, sieht weit. Wer unten bleibt, lebt länger!', 'Schneebestien sind stark, aber langsam. Ausweichen, dann zuschlagen!', 'Ein Wegstein wärmt dich – merk dir, wo sie stehen.'],
    },
  },
  {
    id: 'olaf', name: 'Eisfischer Olaf', icon: ':fishing:', herkunft: 'frostzinnen',
    aussehen: 'blauer Wollponcho, Pelzmütze, Vollbart, Ledergürtel – Fischerkleidung',
    ort: { art: 'scholle', at: FROST_RESCUE.olaf },
    wachen: { mix: { frostgeist: 1 }, anzahl: 4, level: [20, 21] },
    befreien: { text: 'Brett zur Scholle legen', dauer: 2.4 },
    gebaeude: 'bp_olaf', dienste: ['mahlzeiten'],
    dialoge: {
      gefunden: 'Ahoi! Hier draußen! Meine Scholle ist abgebrochen und die Frostgeister kreisen um mich herum. Jag sie weg, dann leg mir ein Brett rüber!',
      dank: 'Festes Eis unter den Stiefeln – herrlich! Ich bin Olaf. Fischen kann ich, kochen noch besser! In Sonnental baue ich mir eine Fischerhütte mit Räucherofen.',
      geruest: 'Das Netz hängt schon, nur das Dach fehlt noch. Komm nach deinem nächsten Ausflug zum Essen!',
      fertig: 'Hunger? In meiner Fischerhütte koche ich dir etwas Warmes. Jedes Gericht hilft dir eine Weile – aber immer nur eins auf einmal!',
      tipps: ['Frostgeister mögen kein Feuer. Fische übrigens auch nicht.', 'Eine Fischsuppe vor dem Kampf, und du bist schneller wieder fit.', 'Die hellen Stellen im Eis knacken. Nicht stehen bleiben!'],
    },
  },
  {
    id: 'linus', name: 'Kristallschleifer Linus', icon: ':el_frost:', herkunft: 'frostzinnen',
    aussehen: 'violette Jacke, Lederschürze, Fellkragen, weißes Wuschelhaar – Werkstattkleidung',
    ort: { art: 'eisblock', at: FROST_RESCUE.linus, face: FROST_RESCUE.linus.face },
    wachen: { mix: { splitterling: 1 }, anzahl: 4, level: [20, 21] },
    befreien: { text: 'Eisblock zerschlagen', dauer: 0 },
    gebaeude: 'bp_linus', dienste: ['kristalle'],
    dialoge: {
      gefunden: 'Mmmf … mmmf! (Jemand ist in dem Eisblock eingefroren! Schlag das Eis kaputt – mit Feuer geht es schneller.)',
      dank: 'Brrr … aaah, Wärme! Danke! Ich bin Linus und schleife Kristalle. Die Splitterlinge mochten das gar nicht. In Sonnental baue ich mir eine Werkstatt mit Glasdach!',
      geruest: 'Die Glasscheiben sind bestellt, das Schleifrad steht schon! Nach deinem nächsten Ausflug geht es los.',
      fertig: 'Meine Kristallwerkstatt ist fertig! Bring mir Element-Kristalle, dann setze ich sie in deine Waffe – das gibt Elementschaden obendrauf.',
      tipps: ['Element-Kristalle findest du überall – aber selten. Gegner und Truhen haben manchmal einen.', 'Ein Feuerkristall in der Waffe, und Frostgegner schmelzen nur so!', 'Ein Kristall pro Waffe. Ein neuer ersetzt den alten.'],
    },
  },
];

export const rescueById = (id) => RESCUE_NPCS.find((r) => r.id === id) || null;

/**
 * Begegnungen: Wanderer, Schatzsucher und Späher an festen Orten in den Gebieten.
 * Sie geben Tipps, kleine Aufträge (quests.js, typ 'begegnung') oder tauschen etwas.
 *   look = Eintrag in npcs.json (gleicher Grundkörper wie die Dorfbewohner)
 */
export const ENCOUNTERS = [
  { id: 'wanderer_wald', look: 'jakob', name: 'Wanderer Emil', icon: ':boots:', area: 'forest', path: -118, dx: 6.5, face: -0.6,
    tipps: ['Hinter der Kapellenruine wachsen Dornen. Pass auf deine Füße auf!', 'Ich wandere seit Tagen. Die Wegsteine sind Gold wert!'],
    tausch: { gibt: { potions: { health: 1 } }, nimmt: { gold: 15 }, text: 'Ein Heiltrank gegen 15 Gold?' } },
  { id: 'schatzsucherin', look: 'guest2', name: 'Schatzsucherin Ida', icon: ':map:', area: 'glutsand', path: -98, dx: -8, face: 0.7,
    tipps: ['Im Osten hinter den Dünen soll eine Goldtruhe liegen …', 'Ich suche den Schatz des Sandtyrannen. Bisher nur Sand gefunden.'],
    tausch: null },
  { id: 'spaeher', look: 'guest1', name: 'Späher Kian', icon: ':telescope:', area: 'glutsand', path: -208, dx: 7, face: -0.4,
    tipps: ['Vom Tempel her schleichen Schlangen. Ihr Gift brennt – trink rechtzeitig!', 'Auf der Felsnadel in der Schlucht hab ich jemanden winken sehen!'],
    tausch: null },
  // Frostzinnen (Schritt 7). at = fester Ort im Gebiet statt path/dx
  { id: 'wanderer_sepp', look: 'sepp', name: 'Wanderer Sepp', icon: ':snowman:', area: 'frostzinnen', path: -12, dx: -7, face: 0.6,
    tipps: ['Schneemänner bauen ist die beste Arbeit der Welt! Man muss nur aufpassen, dass niemand sie umhaut …', 'Auf der Almwiese ist der Schnee am besten: schön pappig!'],
    tausch: null },
  { id: 'bergsteiger', look: 'anton', name: 'Bergsteiger Anton', icon: ':mountain:', area: 'frostzinnen', path: -206, dx: 7, face: -0.5,
    tipps: ['Im Schneesturm wird dir schnell kalt. Wegsteine, Feuer und Gunnars Tee wärmen dich wieder auf.', 'Auf dem Gletscher sind tiefe Spalten. Bleib auf dem Weg oder geh über die Hängebrücken!', 'Der See sieht fest aus – aber die hellen Stellen knacken. Nicht stehen bleiben!'],
    tausch: null },
  { id: 'eisfischerin', look: 'ylva', name: 'Eisfischerin Ylva', icon: ':fishing:', area: 'frostzinnen',
    at: { x: FROST_SPOTS.eisfischer.x - 1.2, z: FROST_SPOTS.eisfischer.z + 3.4 }, face: 0.3,
    tipps: ['Frostgeister mögen kein Feuer. Und Fische mögen keinen Lärm – also leise kämpfen!', 'Draußen auf der Scholle sitzt seit Tagen Olaf fest. Die Frostgeister lassen ihn nicht weg …'],
    tausch: { gibt: { potions: { health: 1 } }, nimmt: { gold: 40 }, text: 'Eine heiße Fischsuppe (Lebenstrank) gegen 40 Gold?' } },
];
/** Ort einer Begegnung im Gebiet (pathX = Weg-Mitte des Gebiets) */
export const encounterPos = (e, pathX) => (e.at ? { x: e.at.x, z: e.at.z } : { x: pathX(e.path) + e.dx, z: e.path });

/**
 * Zufallsereignis: ein Händlerwagen, umringt von Gegnern. Wer hilft, bekommt eine Belohnung.
 * Erscheint mit `chance` beim Betreten eines Gebiets an einer der Stellen (path = z auf dem Hauptweg).
 */
export const MERCHANT_EVENT = {
  chance: 0.5,
  look: 'jakob', name: 'Händler Bertram', icon: ':merchant:',
  spots: { forest: [{ path: -60, dx: -7 }, { path: -110, dx: 8 }, { path: -150, dx: -8 }],
           glutsand: [{ path: -40, dx: 9 }, { path: -100, dx: -9 }, { path: -180, dx: 8 }],
           frostzinnen: [{ path: -60, dx: 9 }, { path: -132, dx: -9 }, { path: -276, dx: 8 }] },
  guards: 4,
  reward: { goldBase: 30, goldPerLevel: 4, potions: 1, itemChance: 0.6 },
  text: {
    help: 'Hilfe! Die Biester haben meinen Wagen umzingelt! Bitte vertreib sie!',
    thanks: 'Puh, gerettet! Hier – nimm das als Dankeschön. Und wenn du mal in Sonnental bist: Ich erzähle allen von dir!',
    after: 'Ich packe nur noch schnell meine Kisten zusammen. Gute Reise!',
  },
};
