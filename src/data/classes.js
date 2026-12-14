/**
 * Die 4 Klassen mit Werten, Standardangriff und je 3 Fähigkeiten.
 *
 * Fähigkeits-Typen (werden in src/systems/Skills.js ausgeführt):
 *   melee      – Schlag im Bogen vor der Figur (range, arc)
 *   nova       – trifft alles rundherum (range), optional slow/root
 *   projectile – Geschoss(e) zum Ziel (speed, count, spread, explode = Explosionsradius)
 *   rain       – Flächenangriff am Ziel nach kurzer Ankündigung (radius, delay)
 *   dash       – Sprung nach vorn, danach "impact"-Angriff
 *   blink      – Teleport nach vorn
 *   buff       – Stärkung für ein paar Sekunden (armor = weniger Schaden, speed, regen = Leben/s)
 *   summon     – ruft einen Tierfreund, der mitkämpft
 *
 * damage: [von, bis] · manaCost · cooldown in Sekunden · duration = Animationsdauer
 * castAt = Zeitpunkt (0..1) in der Animation, an dem die Wirkung eintritt
 */
export const CLASSES = {
  knight: {
    name: 'Ritter',
    icon: '🛡️',
    description: 'Mutiger Nahkämpfer mit Schwert und Schild. Hält viel aus!',
    weapon: 'Holzschwert & Schild',
    look: { hat: 'helmet', weapon: 'sword', shield: true, longHair: false },
    defaultColors: { skin: 1, hair: 1, cloth: 0 },
    stats: { maxHealth: 140, maxMana: 50, manaRegen: 2.5, healthRegen: 0.8, moveSpeed: 5.6, autoTargetRange: 6 },
    basic: { type: 'melee', damage: [10, 14], range: 2.1, arc: 1.3, duration: 0.32, castAt: 0.45, anim: 'swing' },
    skills: [
      { id: 'whirl', name: 'Wirbelschlag', icon: '🌀', manaCost: 16, cooldown: 1.5,
        type: 'nova', damage: [14, 20], range: 2.8, duration: 0.45, castAt: 0.5, anim: 'spin', color: 0xffffff },
      { id: 'shieldLeap', name: 'Schildsprung', icon: '🛡️', manaCost: 14, cooldown: 4,
        type: 'dash', distance: 6, dashTime: 0.28, duration: 0.1, castAt: 0, anim: 'dash',
        impact: { type: 'nova', damage: [16, 24], range: 2.2, color: 0xffe08a } },
      { id: 'courage', name: 'Mutiger Ruf', icon: '📯', manaCost: 22, cooldown: 14,
        type: 'buff', buff: { armor: 0.5, time: 8 }, duration: 0.5, castAt: 0.4, anim: 'cheer', color: 0xffd04a },
    ],
  },

  sorceress: {
    name: 'Zauberin',
    icon: '🔮',
    description: 'Schleudert funkelnde Zauber aus der Ferne. Hat viel Mana.',
    weapon: 'Sternen-Zauberstab',
    look: { hat: 'wizard', weapon: 'staff', orb: 0x9b7bff, longHair: true },
    defaultColors: { skin: 0, hair: 4, cloth: 5 },
    stats: { maxHealth: 85, maxMana: 110, manaRegen: 5, healthRegen: 0.4, moveSpeed: 5.8, autoTargetRange: 11 },
    basic: { type: 'projectile', damage: [8, 12], speed: 15, range: 12, size: 0.28, color: 0xb48cff,
      duration: 0.38, castAt: 0.5, anim: 'cast' },
    skills: [
      { id: 'fireball', name: 'Feuerball', icon: '🔥', manaCost: 18, cooldown: 1.2,
        type: 'projectile', damage: [18, 26], speed: 12, range: 13, size: 0.45, color: 0xff8a2a,
        explode: 2.4, duration: 0.45, castAt: 0.5, anim: 'cast' },
      { id: 'frostRing', name: 'Frostring', icon: '❄️', manaCost: 22, cooldown: 5,
        type: 'nova', damage: [10, 14], range: 4, slow: { amount: 0.6, time: 3 }, color: 0x8fe3ff,
        duration: 0.4, castAt: 0.5, anim: 'cheer' },
      { id: 'blink', name: 'Sternensprung', icon: '✨', manaCost: 12, cooldown: 4,
        type: 'blink', distance: 7, duration: 0.15, castAt: 0.5, anim: 'cast', color: 0xd6b8ff },
    ],
  },

  ranger: {
    name: 'Waldläufer',
    icon: '🏹',
    description: 'Flinker Bogenschütze. Schnell auf den Beinen und treffsicher.',
    weapon: 'Jagdbogen',
    look: { hat: 'hood', weapon: 'bow', longHair: false },
    defaultColors: { skin: 2, hair: 2, cloth: 2 },
    stats: { maxHealth: 100, maxMana: 70, manaRegen: 3.5, healthRegen: 0.5, moveSpeed: 6.8, autoTargetRange: 12,
      critChance: 0.18 },
    basic: { type: 'projectile', damage: [7, 11], speed: 24, range: 13, size: 0.2, color: 0xfff1c0, arrow: true,
      duration: 0.28, castAt: 0.55, anim: 'shoot' },
    skills: [
      { id: 'fan', name: 'Fächerschuss', icon: '🎯', manaCost: 14, cooldown: 2,
        type: 'projectile', damage: [7, 11], speed: 22, range: 11, size: 0.2, color: 0xfff1c0, arrow: true,
        count: 5, spread: 0.22, duration: 0.35, castAt: 0.55, anim: 'shoot' },
      { id: 'arrowRain', name: 'Pfeilregen', icon: '🌧️', manaCost: 20, cooldown: 5,
        type: 'rain', damage: [16, 22], radius: 3, delay: 0.9, color: 0xffe9a0,
        duration: 0.4, castAt: 0.5, anim: 'cheer' },
      { id: 'swiftFeet', name: 'Flinke Füße', icon: '👟', manaCost: 15, cooldown: 12,
        type: 'buff', buff: { speed: 1.5, time: 6 }, duration: 0.3, castAt: 0.3, anim: 'cheer', color: 0x9dff7a },
    ],
  },

  druid: {
    name: 'Druidin',
    icon: '🌿',
    description: 'Freundin der Natur. Heilt sich selbst und ruft Tierfreunde.',
    weapon: 'Blätterstab',
    look: { hat: 'wreath', weapon: 'staff', orb: 0x6fe07a, longHair: true },
    defaultColors: { skin: 3, hair: 5, cloth: 3 },
    stats: { maxHealth: 110, maxMana: 90, manaRegen: 4, healthRegen: 0.6, moveSpeed: 5.8, autoTargetRange: 10 },
    basic: { type: 'projectile', damage: [8, 12], speed: 14, range: 10, size: 0.26, color: 0x7dff8a,
      duration: 0.36, castAt: 0.5, anim: 'cast' },
    skills: [
      { id: 'bloom', name: 'Heilblüte', icon: '🌸', manaCost: 24, cooldown: 8,
        type: 'buff', buff: { regen: 12, time: 4 }, duration: 0.5, castAt: 0.4, anim: 'cheer', color: 0xff9ad0 },
      { id: 'vines', name: 'Dornenranken', icon: '🌱', manaCost: 18, cooldown: 4,
        type: 'rain', damage: [12, 18], radius: 2.8, delay: 0.5, root: { time: 2.5 }, color: 0x5fd35f,
        duration: 0.4, castAt: 0.5, anim: 'cast' },
      { id: 'animalFriend', name: 'Tierfreund', icon: '🦊', manaCost: 30, cooldown: 20,
        type: 'summon', animal: 'fox', health: 60, damage: [6, 9], time: 20,
        duration: 0.5, castAt: 0.5, anim: 'cheer', color: 0xffb04a },
    ],
  },
};

export const CLASS_ORDER = ['knight', 'sorceress', 'ranger', 'druid'];

/** Farbauswahl in der Charaktererstellung */
export const PALETTES = {
  skin: [0xffe0c4, 0xf5c49c, 0xd9a273, 0xa86d45, 0x7a4b2e, 0x5a3520],
  hair: [0xf2d16b, 0x7a4a24, 0x3b2516, 0xd8642a, 0xc7c2ff, 0x2a8f5a, 0xff7ab8, 0x2b2b36],
  cloth: [0x3f7fe0, 0xe04a4a, 0x3fae5a, 0x8a5fd6, 0xf0a030, 0x6a4bd8, 0x2fb5b5, 0xff7ab8],
};

/** Zufallsnamen für Kinder, die nicht tippen möchten */
export const RANDOM_NAMES = ['Funkel', 'Mira', 'Tilo', 'Kiki', 'Bodo', 'Lotta', 'Pip', 'Emil', 'Nala', 'Fritzi', 'Juri', 'Wanda'];
