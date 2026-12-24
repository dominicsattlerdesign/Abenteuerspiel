import { PALETTE as P } from './palette.js';
import * as THREE from 'three';
import { toon } from '../systems/Materials.js';
import { attachTool } from '../entities/PlayerModel.js';

/** Licht in den Häusern: warm und gemütlich, etwas dunkler als draußen (Lampen & Kamin leuchten) */
export const INTERIOR_LIGHT = {
  sky: 0xffe2b8, ground: 0x5e3822, hemi: 0.62,
  sun: P.sunlight, sunPower: 0.95,     // Licht, das durch die offene Vorderseite fällt
  fog: 0x2e2233,                       // Hintergrund rund um das „Puppenhaus“
  maxPoints: 6,                        // höchstens so viele Lampen/Feuer als echtes Licht (Lichtbudget der Stufe regelt den Rest)
  lamp: { color: 0xffc27a, power: 2.5, range: 5.5 },
  fire: { color: 0xff8a3c, power: 4.2, range: 7.5 },
  // Abendsonne durchs Fenster: Strahl (schräg nach vorne unten), Lichtfleck am Boden, Staub im Licht
  shaft: { color: 0xffc98a, power: 0.17, reach: 2.4, floor: 0.75, dust: 18 },
  // weicher Schein um Lampen und Kerzen (Größe in m)
  halo: { lamp: 0.9, fire: 1.6, color: 0xffb562, opacity: 0.5 },
};

/** Hand mit Gegenstand an den Arm hängen (statt der festen Hand) */
/**
 * Bewohner in den Häusern (Schlüssel = Name der Markierung „spot_<schlüssel>“ im Blender-Raum).
 * talk = was beim Ansprechen passiert (siehe Game._talkInside)
 */
export const INTERIOR_NPCS = {
  smith: { id: 'smith', name: 'Schmied Bruno', icon: ':hammer:', model: { npc: 'smith' }, talk: 'smith',
    look: { hat: null, weapon: null }, colors: { skin: 0xd9a273, hair: 0x3b2516, cloth: 0x8a5a32 },
    extra: (p) => {
      if (p.custom) return;   // Blender-Figur hat Schürze, Bart und Hammer (npcs.json)
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.1), toon(0x5a3a22));
      apron.position.set(0, 0.75, 0.36); p.body.add(apron);
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), toon(0x3b2516));
      beard.position.set(0, 1.3, 0.25); beard.scale.set(1.2, 1, 0.7); p.body.add(beard);
    } },
  witch: { id: 'witch', name: 'Kräuterhexe Mathilda', icon: ':potion_life:', model: { npc: 'witch' }, talk: 'witch',
    look: { hat: 'wizard', weapon: 'staff', orb: 0x7dff6a, longHair: true }, colors: { skin: 0xc8e8b0, hair: 0xff7ab8, cloth: 0x6a4bd8 } },
  elder: { id: 'elder', name: 'Oma Linde', icon: ':person:', model: { npc: 'elder' }, talk: 'elder',
    look: { hat: 'wreath', weapon: 'staff', orb: 0xffe58a, longHair: true }, colors: { skin: 0xf5c49c, hair: 0xf4f4f8, cloth: 0x3f8f5a } },
  host: { id: 'host', name: 'Wirtin Greta', icon: ':mushroom:', model: { npc: 'host' }, talk: 'host',
    look: { hat: null, weapon: null, longHair: true }, colors: { skin: 0xf2c29b, hair: 0xd4553f, cloth: P.roofOrange },
    extra: (p) => !p.custom && attachTool(p, (g) => {
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 8), toon(P.cream));
      mug.position.set(0, 0.02, 0.1);
      const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8), toon(0xffffff));
      foam.position.set(0, 0.14, 0.1);
      g.add(mug, foam);
    }) },
  guest1: { id: 'guest1', model: { npc: 'guest1' }, name: 'Holzfäller Hannes', icon: ':axe:', talk: 'guest',
    look: { hat: 'hood', weapon: null }, colors: { skin: 0xc98d62, hair: 0x6e4126, cloth: P.roofRed } },
  guest2: { id: 'guest2', model: { npc: 'guest2' }, name: 'Fischerin Frida', icon: ':fishing:', talk: 'guest',
    look: { hat: null, weapon: null, longHair: true }, colors: { skin: 0xe8b48a, hair: 0x2b1d36, cloth: P.roofBlue } },
  guest3: { id: 'guest3', model: { npc: 'guest3' }, name: 'Opa Gustav', icon: ':person:', talk: 'guest',
    look: { hat: 'wreath', weapon: 'staff', orb: P.gold }, colors: { skin: 0xf5c49c, hair: 0xf4f4f8, cloth: P.roofGreen } },
};

/** Tipps, die man in der Taverne hört (zufällig) */
export const TAVERN_TIPS = [
  '„Grummelpilze sind langsam. Lauf einfach drumherum und hau zu!“',
  '„Wenn ein Gegner gelb leuchtet und eine Krone trägt, ist er besonders stark – aber er lässt tolle Beute fallen!“',
  '„Ein schneller Schritt zur Seite, und das Monster haut daneben! Zweimal hintereinander geht auch.“',
  '„Die Wegsteine im Wald merken sich, wo du warst. Vom Dorf-Portal kannst du direkt hinreisen.“',
  '„Orange Gegenstände sind legendär! Die findest du vor allem in Goldtruhen.“',
  '„Spinnchen schießen Netze. Wenn du klebst, weich mit einem Satz aus!“',
  '„Mathilda verkauft Tränke. Nimm immer ein paar mit in den Wald!“',
  '„Ich hab gehört, in einem der Wohnhäuser steht eine versteckte Truhe … hinter einem Vorhang!“',
  '„Bruno kauft dir alte Ausrüstung ab. Gold kann man immer brauchen!“',
];
