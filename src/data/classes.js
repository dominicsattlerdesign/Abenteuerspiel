/**
 * Die 4 Klassen mit Werten, Standardangriff und je 3 Fähigkeiten.
 *
 * Fähigkeits-Typen (werden in src/systems/Skills.js ausgeführt):
 *   melee      – Schlag im Bogen vor der Figur (range, arc)
 *   nova       – trifft alles rundherum (range), optional slow/root
 *                anim 'whirl' = Wirbelschlag (mehrere Drehungen), anim 'stomp' = Sprung-Stampfer
 *                (Abläufe und Zeiten: src/data/attacks.js → WHIRL, STOMP)
 *   projectile – Geschoss(e) zum Ziel (speed, count, spread, explode = Explosionsradius)
 *   rain       – Flächenangriff am Ziel nach kurzer Ankündigung (radius, delay)
 *   dash       – Sprung nach vorn, danach "impact"-Angriff
 *   blink      – Teleport nach vorn
 *   buff       – Stärkung für ein paar Sekunden (armor = weniger Schaden, speed, regen = Leben/s)
 *   summon     – ruft einen Tierfreund, der mitkämpft (animal: wolf | fox | falcon | bear)
 *   charge     – Bogen: Taste halten zum Spannen, Loslassen schießt
 *   leapShot   – Rückwärtssprung mit Schüssen
 *   chain      – Blitz springt von Gegner zu Gegner (jumps, jumpRange)
 *   orbit      – Kugeln/Blätter kreisen um die Figur und treffen Gegner (count, time)
 *   totem      – Gegenstand am Boden: banner (heilt), turret (schießt), trap (explodiert), healCircle (Heilkreis)
 *   cloud      – Wolke am Ziel, die eine Weile Schaden macht und verlangsamt
 *
 * element = Element des Treffers (fire, frost, lightning, nature; src/data/elements.js), sonst normal.
 *   effectChance = Chance (%) auf die Element-Wirkung, Standard 100.
 * Zusätzliche Werte: stun = Sekunden betäubt, pierce = Geschoss fliegt durch Gegner,
 * root = { time } festgehalten, slow = { amount, time } verlangsamt,
 * waves = Anzahl Einschläge beim Regen, heal = Heilung für die Figur.
 * needs = Waffe, die die Fähigkeit braucht ('melee' | 'bow' | 'staff', Texte: src/data/combat.js → WEAPON_GROUPS).
 *
 * skills[0] ist die Startfähigkeit. Alle weiteren werden im Skilltree freigeschaltet.
 * upgrades: Verbesserungen aus großen Skilltree-Knoten. mods multiplizieren Werte
 * (damage, range, radius, cooldown, manaCost, time, distance, stun),
 * countAdd erhöht die Anzahl (Geschosse, Kugeln, Sprünge).
 *
 * clip = Blender-Animation (Zeiten in attacks.js → ANIM_TIMING); dann gelten Dauer und Zeitpunkt der Wirkung aus dem Clip.
 * fx = eigener Effekt (src/systems/ClassFx.js) · from = 'handL': Zauber kommt aus der freien Hand
 * charge = aufgeladener Schuss (max Sekunden, mult Schaden bei voller Ladung, pierceAt ab dieser Ladung Durchschuss)
 * leapShot = Rückwärtssprung (distance) mit count Pfeilen · buff.thorns = Dornenschaden an Angreifer
 * damage: [von, bis] · manaCost · cooldown in Sekunden · duration = Animationsdauer
 * castAt = Zeitpunkt (0..1) in der Animation, an dem die Wirkung eintritt
 */
export const CLASSES = {
  knight: {
    name: 'Ritter',
    icon: ':cls_knight:',
    description: 'Mutiger Nahkämpfer mit Schwert und Schild. Hält viel aus!',
    weapon: 'Holzschwert & Schild',
    look: { hat: 'helmet', weapon: 'sword', shield: true, longHair: false },
    defaultColors: { skin: 1, hair: 1, cloth: 0 },
    stats: { maxHealth: 140, maxMana: 50, manaRegen: 2.5, healthRegen: 0.8, moveSpeed: 5.6, autoTargetRange: 6 },
    basic: { type: 'melee', damage: [10, 14], range: 2.1, arc: 1.3, duration: 0.32, castAt: 0.45, anim: 'swing' },
    skills: [
      { id: 'whirl', needs: 'melee', name: 'Wirbelschlag', icon: ':sk_whirl:', manaCost: 14, cooldown: 1.5,
        text: 'Drehung mit dem Schwert, trifft alle Gegner rundherum.',
        type: 'nova', damage: [14, 20], range: 2.8, duration: 1.0, castAt: 0.5, anim: 'whirl', color: 0xffffff },
      { id: 'shieldLeap', needs: 'melee', name: 'Schildsprung', icon: ':jump:', manaCost: 14, cooldown: 4,
        text: 'Springt zum Gegner und stößt alle in der Nähe weg.',
        type: 'dash', distance: 6, dashTime: 0.28, duration: 0.1, castAt: 0, anim: 'dash',
        impact: { type: 'nova', damage: [16, 24], range: 2.2, color: 0xffe08a } },
      { id: 'courage', name: 'Mutiger Ruf', icon: ':horn:', manaCost: 22, cooldown: 14,
        text: 'Für 8 Sekunden nur halber Schaden.',
        type: 'buff', buff: { armor: 0.5, time: 8 }, duration: 0.5, castAt: 0.4, anim: 'cheer', color: 0xffd04a },
      { id: 'stomp', name: 'Erdbebenstampfer', icon: ':sk_stomp:', manaCost: 20, cooldown: 6,
        text: 'Springt hoch und rammt die Waffe in den Boden – Gegner rundherum fliegen weg und sind kurz betäubt.',
        type: 'nova', damage: [14, 19], range: 3.4, stun: 1.6, duration: 1.36, castAt: 0.5, anim: 'stomp', color: 0xc8a070 },
      { id: 'swordThrow', needs: 'melee', name: 'Schwertwurf', icon: ':dagger:', manaCost: 12, cooldown: 2,
        text: 'Wirft ein leuchtendes Schwert, das durch alle Gegner fliegt.',
        type: 'projectile', damage: [14, 20], speed: 16, range: 11, size: 0.3, color: 0xdfe8ff, arrow: true, pierce: true,
        duration: 0.35, castAt: 0.5, anim: 'swing' },
      { id: 'thunderStrike', element: 'lightning', needs: 'melee', name: 'Donnerhieb', icon: ':el_lightning:', manaCost: 18, cooldown: 4,
        text: 'Mächtiger Schlag nach vorn, der Gegner betäubt.',
        type: 'melee', damage: [24, 32], range: 2.8, arc: 1.0, stun: 1.2, duration: 0.5, castAt: 0.6, anim: 'swing', color: 0xffe14d, feel: 'heavy' },
      { id: 'shieldWall', name: 'Heldenschild', icon: ':badge:', manaCost: 20, cooldown: 12,
        text: 'Ein Schutzschild fängt 50 Schaden ab.',
        type: 'buff', buff: { shield: 50, time: 10 }, duration: 0.4, castAt: 0.4, anim: 'cheer', color: 0x7fd0ff },
      { id: 'banner', name: 'Freundschaftsbanner', icon: ':flag:', manaCost: 25, cooldown: 18,
        text: 'Stellt ein Banner auf, das dich in der Nähe heilt.',
        type: 'totem', totem: 'banner', heal: 8, radius: 4.5, time: 10, duration: 0.4, castAt: 0.5, anim: 'cheer', color: 0xff6b6b },
    ],
    upgrades: [
      { skill: 'whirl', name: 'Mega-Wirbel', text: 'Wirbelschlag: +40 % Schaden und größer', mods: { damage: 1.4, range: 1.25 } },
      { skill: 'shieldLeap', name: 'Weiter Sprung', text: 'Schildsprung: weiter und kürzere Abklingzeit', mods: { distance: 1.4, cooldown: 0.6 } },
      { skill: 'stomp', name: 'Großes Beben', text: 'Erdbebenstampfer: größer, längere Betäubung und glühende Risse', mods: { range: 1.3, stun: 1.6 }, add: { fireCracks: true } },
      { skill: 'swordThrow', name: 'Drei Schwerter', text: 'Schwertwurf: wirft 3 Schwerter auf einmal', countAdd: 2, mods: { spread: 1 } },
      { skill: 'banner', name: 'Großes Banner', text: 'Banner: heilt mehr und steht länger', mods: { heal: 1.6, time: 1.5 } },
    ],
  },

  sorceress: {
    name: 'Zauberin',
    icon: ':cls_mage:',
    description: 'Schleudert funkelnde Zauber aus der Ferne. Hat viel Mana.',
    weapon: 'Sternen-Zauberstab',
    look: { hat: 'wizard', weapon: 'staff', orb: 0x9b7bff, longHair: true },
    dodge: 'teleport',   // Ausweichen als Teleport-Schritt: kurz in Funken verschwinden (PLAYER.dodge gilt weiter)
    defaultColors: { skin: 0, hair: 4, cloth: 5 },
    stats: { maxHealth: 85, maxMana: 110, manaRegen: 5, healthRegen: 0.4, moveSpeed: 5.8, autoTargetRange: 11 },
    basic: { type: 'projectile', damage: [8, 12], speed: 15, range: 12, size: 0.28, color: 0xb48cff,
      duration: 0.38, castAt: 0.5, anim: 'cast' },
    skills: [
      { id: 'fireball', element: 'fire', name: 'Feuerball', icon: ':el_fire:', manaCost: 16, cooldown: 1.2,
        text: 'Ein Feuerball, der beim Aufprall explodiert.',
        type: 'projectile', damage: [18, 26], speed: 12, range: 13, size: 0.45, color: 0xff8a2a,
        explode: 2.4, duration: 0.45, castAt: 0.5, anim: 'cast', clip: 'Cast_Fireball', fx: 'fireball' },
      { id: 'frostRing', element: 'frost', name: 'Frostnova', icon: ':st_frozen:', manaCost: 22, cooldown: 5,
        text: 'Stab in den Boden: ein Eisring breitet sich aus, Gegner bekommen Reif und werden langsam.',
        type: 'nova', damage: [10, 14], range: 4, slow: { amount: 0.6, time: 3 }, color: 0x8fe3ff, noRing: true,
        duration: 0.4, castAt: 0.5, anim: 'cheer', clip: 'Cast_Slam', fx: 'frostNova' },
      { id: 'blink', name: 'Sternensprung', icon: ':sparkle:', manaCost: 12, cooldown: 4,
        text: 'Teleportiert dich ein Stück in Laufrichtung.',
        type: 'blink', distance: 7, duration: 0.15, castAt: 0.5, anim: 'cast', color: 0xd6b8ff },
      { id: 'chainLightning', element: 'lightning', effectChance: 30, name: 'Kettenblitz', icon: ':el_lightning:', manaCost: 18, cooldown: 2.5,
        text: 'Ein Blitz, der von Gegner zu Gegner springt.',
        type: 'chain', damage: [14, 20], jumps: 4, jumpRange: 5, range: 11, color: 0xbfe6ff,
        duration: 0.35, castAt: 0.5, anim: 'cast', clip: 'Cast_Hand', from: 'handL' },
      { id: 'iceLance', element: 'frost', name: 'Eisspeer', icon: ':ice_block:', manaCost: 14, cooldown: 2,
        text: 'Ein Eisspeer fliegt durch alle Gegner und macht sie langsam.',
        type: 'projectile', damage: [16, 22], speed: 18, range: 13, size: 0.3, color: 0x9fe8ff, arrow: true,
        pierce: true, slow: { amount: 0.5, time: 2.5 }, duration: 0.4, castAt: 0.5, anim: 'cast', clip: 'Combo_Staff_1' },
      { id: 'starfall', name: 'Sternenregen', icon: ':sparkle:', manaCost: 26, cooldown: 7,
        text: 'Drei Wellen funkelnder Sterne fallen auf die Gegner.',
        type: 'rain', damage: [14, 20], radius: 3.6, delay: 0.7, waves: 3, color: 0xfff27a,
        duration: 0.45, castAt: 0.5, anim: 'cheer', clip: 'Cast_Raise' },
      { id: 'arcaneOrbs', name: 'Zauberkugeln', icon: ':cls_mage:', manaCost: 24, cooldown: 12,
        text: 'Leuchtende Kugeln kreisen um dich und treffen Gegner.',
        type: 'orbit', damage: [8, 12], count: 3, orbitRadius: 1.8, time: 8, color: 0xc89bff,
        duration: 0.4, castAt: 0.5, anim: 'cheer', clip: 'Cast_Raise' },
      { id: 'magicTower', name: 'Zauberturm', icon: ':tower:', manaCost: 28, cooldown: 16,
        text: 'Ein kleiner Kristallturm, der auf Gegner schießt.',
        type: 'totem', totem: 'turret', damage: [8, 12], range: 9, fireRate: 0.6, time: 10, color: 0xb48cff,
        duration: 0.4, castAt: 0.5, anim: 'cast', clip: 'Cast_Slam' },
    ],
    upgrades: [
      { skill: 'fireball', name: 'Riesenfeuerball', text: 'Feuerball: +40 % Schaden, größere Explosion', mods: { damage: 1.4, explode: 1.35 } },
      { skill: 'frostRing', name: 'Eiszeit', text: 'Frostnova: größer und hält Gegner kurz fest', mods: { range: 1.3 }, add: { root: { time: 1.2 } } },
      { skill: 'chainLightning', name: 'Gewitter', text: 'Kettenblitz: springt 3-mal öfter', countAdd: 3 },
      { skill: 'starfall', name: 'Sternenflut', text: 'Sternenregen: 5 Wellen statt 3', countAdd: 2 },
      { skill: 'arcaneOrbs', name: 'Kugelreigen', text: 'Zauberkugeln: 2 Kugeln mehr und länger', countAdd: 2, mods: { time: 1.4 } },
    ],
  },

  ranger: {
    name: 'Waldläufer',
    icon: ':cls_ranger:',
    description: 'Flinker Bogenschütze. Schnell auf den Beinen und treffsicher.',
    weapon: 'Jagdbogen',
    look: { hat: 'hood', weapon: 'bow', longHair: false },
    defaultColors: { skin: 2, hair: 2, cloth: 2 },
    stats: { maxHealth: 100, maxMana: 70, manaRegen: 3.5, healthRegen: 0.5, moveSpeed: 6.8, autoTargetRange: 12,
      critChance: 0.18 },
    basic: { type: 'projectile', damage: [7, 11], speed: 24, range: 13, size: 0.2, color: 0xfff1c0, arrow: true,
      duration: 0.28, castAt: 0.55, anim: 'shoot' },
    skills: [
      { id: 'fan', needs: 'bow', name: 'Fächerschuss', icon: ':target:', manaCost: 12, cooldown: 2,
        text: 'Salve: 3 Pfeile auf einmal im Fächer.',
        type: 'projectile', damage: [8, 12], speed: 22, range: 11, size: 0.2, color: 0xfff1c0, arrow: true,
        count: 3, spread: 0.2, duration: 0.35, castAt: 0.55, anim: 'shoot', clip: 'Bow_Volley' },
      { id: 'arrowRain', needs: 'bow', name: 'Pfeilregen', icon: ':cloud:', manaCost: 20, cooldown: 5,
        text: 'Ein Pfeil steil nach oben – kurz danach regnen viele Pfeile auf die markierte Stelle.',
        type: 'rain', damage: [16, 22], radius: 3, delay: 0.9, color: 0xffe9a0, arrows: true,
        duration: 0.4, castAt: 0.5, anim: 'cheer', clip: 'Bow_Sky', fx: 'skyArrow' },
      { id: 'swiftFeet', name: 'Flinke Füße', icon: ':boots:', manaCost: 15, cooldown: 12,
        text: 'Für 6 Sekunden viel schneller laufen.',
        type: 'buff', buff: { speed: 1.5, time: 6 }, duration: 0.3, castAt: 0.3, anim: 'cheer', color: 0x9dff7a },
      { id: 'netArrow', needs: 'bow', name: 'Netzpfeil', icon: ':web:', manaCost: 12, cooldown: 4,
        text: 'Ein Pfeil mit Netz, der Gegner festhält.',
        type: 'projectile', damage: [8, 12], speed: 20, range: 12, size: 0.25, color: 0xe8f0ff, arrow: true,
        root: { time: 2.5 }, explode: 1.6, duration: 0.3, castAt: 0.55, anim: 'shoot', clip: 'Combo_Bow_2' },
      { id: 'pierceShot', needs: 'bow', name: 'Durchschuss', icon: ':arr_right:', manaCost: 14, cooldown: 2.5,
        text: 'Ein starker Pfeil, der durch alle Gegner fliegt.',
        type: 'projectile', damage: [20, 28], speed: 30, range: 15, size: 0.25, color: 0xffd36b, arrow: true,
        pierce: true, duration: 0.45, castAt: 0.65, anim: 'shoot', clip: 'Combo_Bow_3', fx: 'powerShot' },
      { id: 'falcon', name: 'Falkenfreund', icon: ':bird:', manaCost: 24, cooldown: 18,
        text: 'Ein Falke fliegt mit dir und stürzt sich auf Gegner.',
        type: 'summon', animal: 'falcon', damage: [6, 9], time: 20, duration: 0.4, castAt: 0.5, anim: 'cheer', color: 0xd9a066 },
      { id: 'sparkTrap', element: 'lightning', name: 'Funkenfalle', icon: ':trap:', manaCost: 16, cooldown: 6,
        text: 'Legt eine Falle, die explodiert und Gegner betäubt.',
        type: 'totem', totem: 'trap', damage: [22, 30], radius: 2.6, stun: 1.5, time: 15, color: 0xffb03a,
        duration: 0.3, castAt: 0.5, anim: 'cheer' },
      { id: 'arrowNova', needs: 'bow', name: 'Pfeilwirbel', icon: ':st_stun:', manaCost: 22, cooldown: 6,
        text: 'Schießt Pfeile in alle Richtungen.',
        type: 'projectile', damage: [9, 13], speed: 20, range: 9, size: 0.2, color: 0xfff1c0, arrow: true,
        count: 12, spread: Math.PI * 2 / 12, duration: 0.4, castAt: 0.5, anim: 'spin' },
      { id: 'chargedShot', needs: 'bow', name: 'Aufgeladener Schuss', icon: ':target:', manaCost: 14, cooldown: 3,
        text: 'Taste halten: die Sehne spannt sich weiter, die Spitze leuchtet. Loslassen für einen starken Schuss.',
        type: 'charge', damage: [14, 20], speed: 30, range: 15, size: 0.24, color: 0xffe08a, arrow: true,
        charge: { max: 1.1, mult: 2.6, pierceAt: 0.6 }, duration: 0.8, anim: 'shoot', clip: 'Bow_Charge', feel: 'heavy' },
      { id: 'leapShot', needs: 'bow', name: 'Rückwärtssprung', icon: ':jump:', manaCost: 12, cooldown: 5,
        text: 'Springt nach hinten und schießt dabei 3 Pfeile.',
        type: 'leapShot', damage: [9, 13], speed: 24, range: 12, size: 0.2, color: 0xfff1c0, arrow: true,
        count: 3, spread: 0.14, distance: 4.5, duration: 0.68, anim: 'shoot', clip: 'Bow_Leap' },
    ],
    upgrades: [
      { skill: 'fan', name: 'Großer Fächer', text: 'Fächerschuss: 5 Pfeile statt 3', countAdd: 2 },
      { skill: 'arrowRain', name: 'Wolkenbruch', text: 'Pfeilregen: 3 Wellen und größer', countAdd: 2, mods: { radius: 1.25 } },
      { skill: 'netArrow', name: 'Riesennetz', text: 'Netzpfeil: großes Netz und länger festhalten', mods: { explode: 1.8 }, add: { root: { time: 4 } } },
      { skill: 'falcon', name: 'Adlerauge', text: 'Falkenfreund: doppelter Schaden, bleibt länger', mods: { damage: 2, time: 1.5 } },
      { skill: 'sparkTrap', name: 'Feuerwerk', text: 'Funkenfalle: +50 % Schaden und größer', mods: { damage: 1.5, radius: 1.3 } },
    ],
  },

  druid: {
    name: 'Druidin',
    icon: ':cls_druid:',
    description: 'Freundin der Natur. Heilt sich selbst und ruft Tierfreunde.',
    weapon: 'Blätterstab',
    look: { hat: 'wreath', weapon: 'staff', orb: 0x6fe07a, longHair: true },
    defaultColors: { skin: 3, hair: 3, cloth: 9 },
    stats: { maxHealth: 110, maxMana: 90, manaRegen: 4, healthRegen: 0.6, moveSpeed: 5.8, autoTargetRange: 10 },
    basic: { type: 'projectile', element: 'nature', effectChance: 25, damage: [8, 12], speed: 14, range: 10, size: 0.26, color: 0x7dff8a,
      duration: 0.36, castAt: 0.5, anim: 'cast' },
    skills: [
      { id: 'vines', element: 'nature', name: 'Wurzelfalle', icon: ':el_nature:', manaCost: 16, cooldown: 4,
        text: 'Wurzeln brechen aus dem Boden und halten Gegner kurz fest.',
        type: 'rain', damage: [12, 18], radius: 2.8, delay: 0.5, root: { time: 2.5 }, color: 0x5fd35f, fx: 'roots',
        duration: 0.4, castAt: 0.5, anim: 'cast', clip: 'Cast_Slam' },
      { id: 'bloom', name: 'Heilender Kreis', icon: ':flower:', manaCost: 22, cooldown: 10,
        text: 'Ein grün-goldener Kreis aus Blättern und Licht. Wer darin steht, wird geheilt.',
        type: 'totem', totem: 'healCircle', heal: 10, radius: 3.2, time: 6, duration: 0.5, anim: 'cheer', clip: 'Cast_Raise', color: 0xd8e88a },
      { id: 'animalFriend', name: 'Tierfreund', icon: ':wolf:', manaCost: 26, cooldown: 18,
        text: 'Ein heller Waldwolf springt aus einem Blätterwirbel und kämpft eine Weile mit dir.',
        type: 'summon', animal: 'wolf', damage: [8, 12], time: 20,
        duration: 0.5, anim: 'cheer', clip: 'Cast_Raise', color: 0xd8e88a },
      { id: 'sneezeCloud', element: 'nature', name: 'Niespulver-Wolke', icon: ':face:', manaCost: 18, cooldown: 6,
        text: 'Eine Pollenwolke: Gegner niesen, werden langsam und verlieren Leben.',
        type: 'cloud', damage: [4, 6], radius: 3, time: 5, slow: { amount: 0.4, time: 1 }, color: 0xd8f070,
        duration: 0.4, castAt: 0.5, anim: 'cast', clip: 'Combo_Nature_1' },
      { id: 'leafStorm', element: 'nature', name: 'Blätterwirbel', icon: ':el_nature:', manaCost: 22, cooldown: 10,
        text: 'Wirbelnde Blätter umkreisen dich und schneiden Gegner.',
        type: 'orbit', damage: [7, 10], count: 5, orbitRadius: 2.2, time: 7, color: 0x8ae05a,
        duration: 0.4, castAt: 0.5, anim: 'spin' },
      { id: 'sleepRing', name: 'Pilzring', icon: ':mushroom:', manaCost: 20, cooldown: 9,
        text: 'Ein Kreis aus Zauberpilzen – Gegner schlafen kurz ein.',
        type: 'nova', damage: [6, 9], range: 4, stun: 2.8, duration: 0.45, castAt: 0.5, anim: 'cheer', clip: 'Cast_Slam', color: 0xff8ad8 },
      { id: 'sunbeam', element: 'fire', name: 'Sonnenstrahl', icon: ':sun:', manaCost: 22, cooldown: 5,
        text: 'Ein Sonnenstrahl trifft Gegner und heilt dich ein wenig.',
        type: 'rain', damage: [20, 28], radius: 2.4, delay: 0.6, heal: 15, color: 0xfff08a,
        duration: 0.4, castAt: 0.5, anim: 'cast', clip: 'Cast_Raise' },
      { id: 'bear', name: 'Bärenfreund', icon: ':bear:', manaCost: 32, cooldown: 24,
        text: 'Ein starker Bär kämpft für dich.',
        type: 'summon', animal: 'bear', damage: [14, 20], time: 18, duration: 0.5, castAt: 0.5, anim: 'cheer', clip: 'Cast_Raise', color: 0xb07a4a },
      { id: 'thornSkin', element: 'nature', name: 'Dornenhaut', icon: ':cactus:', manaCost: 18, cooldown: 14,
        text: 'Rinde und Blätter umhüllen dich: weniger Schaden, und wer dich trifft, bekommt Dornen ab.',
        type: 'buff', buff: { armor: 0.7, thorns: 8, time: 7 }, duration: 0.5, anim: 'cheer', clip: 'Cast_Bark', color: 0x8a6a3a },
    ],
    upgrades: [
      { skill: 'vines', name: 'Dornenwald', text: 'Dornenranken: größer und +40 % Schaden', mods: { radius: 1.3, damage: 1.4 } },
      { skill: 'bloom', name: 'Blütenmeer', text: 'Heilender Kreis: heilt doppelt so viel', mods: { heal: 2 } },
      { skill: 'animalFriend', name: 'Rudelfreund', text: 'Tierfreund: stärker und bleibt länger', mods: { damage: 1.6, time: 1.5 } },
      { skill: 'sneezeCloud', name: 'Hatschi!', text: 'Niespulver-Wolke: größer und hält länger', mods: { radius: 1.35, time: 1.5 } },
      { skill: 'bear', name: 'Riesenbär', text: 'Bärenfreund: doppelt so stark', mods: { damage: 2 } },
    ],
  },
};

export const CLASS_ORDER = ['knight', 'sorceress', 'ranger', 'druid'];

/** Farbauswahl in der Charaktererstellung */
export const PALETTES = {
  skin: [0xffe0c4, 0xf5c49c, 0xd9a273, 0xa86d45, 0x7a4b2e, 0x5a3520],
  hair: [0xd8bc72, 0x7a4a24, 0x3b2516, 0xb8603a, 0xbcb6d6, 0x4a7a5a, 0xc8869a, 0x2e2a32],
  cloth: [0x4d6c96, 0xa04840, 0x5a7d4a, 0x725c86, 0xc08a44, 0x5c4c86, 0x4a8a88, 0xc07890, 0x7a5a3a, 0x6f8445],
};

/** Zufallsnamen für Kinder, die nicht tippen möchten */
export const RANDOM_NAMES = ['Funkel', 'Mira', 'Tilo', 'Kiki', 'Bodo', 'Lotta', 'Pip', 'Emil', 'Nala', 'Fritzi', 'Juri', 'Wanda'];
