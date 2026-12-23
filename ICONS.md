# Icons – Bestandsaufnahme

Automatisch erzeugt mit `python3 tools/icon_inventory.py` (neu erzeugen nach Änderungen).
`--check` meldet, ob noch Emoji-/Unicode-Symbole im Code stehen (Ziel: 0).

**Stand:** 207 verschiedene Symbole an 891 Stellen in 57 Dateien.

Ersatz: einheitlicher, handgemalt wirkender Icon-Satz in einem Atlas (`public/icons/ui/`), eingebunden über `src/ui/Icons.js` (`icon(id)`); Tasten-Glyphen je Eingabegerät (Tastatur, Xbox, PlayStation, Touch).

## Stil

- **Ein Satz für alles:** HUD, Menüs, Karte, Quests, Elemente/Zustände, Fertigkeiten, Tasten (Tastatur, Xbox, PlayStation, Touch).
- **Vektor-Atlas** `public/icons/ui/icons.svg` (ein `<symbol id="i-…">` je Icon), erzeugt von `node tools/build_icons.mjs` –
  dadurch auf jedem Bildschirm scharf (16 px im HUD bis 128 px in Menüs), eine einzige Datei für alle Icons.
- **Raster** 64 × 64, ca. 4 px Rand. **Umriss** dunkle Tinte `#2e1d14`, runde Ecken und Enden.
- **Gemalt:** jede Fläche mit Verlauf hell (Licht oben links) → Grundfarbe → dunkel (unten rechts);
  cremefarbene Lichtkante oben links; leicht unregelmäßige Pinselkante und feine Farbkörnung (SVG-Filter `paint`).
- **Weicher Schlagschatten** nach unten rechts: lesbar auf dunklem Leder und auf Pergament.
- **Farben** nur aus gedämpften Rampen (Rot, Blau, Gold, Eisen, Holz, Leder, Grün, Feuer, Frost, Lila, Pergament …),
  passend zu `ART_STYLE.md` – keine Neon- oder Signalfarben.
- **Tasten** zeichnen ihre Beschriftung selbst (Buchstaben als Striche, keine Schriftart nötig);
  die neutrale Taste (`key`) bekommt ihre Beschriftung als Text darüber.
- **Neue Icons:** Eintrag in `tools/build_icons.mjs` → `ICONS` ergänzen und das Skript laufen lassen.

## Übersicht (häufigste zuerst)

| Symbol | Name | Stellen |
|---|---|---|
| 🪙 | Coin | 51 |
| ⚔ | Crossed Swords | 26 |
| ✨ | Sparkles | 23 |
| 🗺 | World Map | 23 |
| ✅ | White Heavy Check Mark | 21 |
| 📜 | Scroll | 19 |
| 🏡 | House With Garden | 16 |
| 🧊 | Ice Cube | 16 |
| 🛡 | Shield | 16 |
| ↩ | Leftwards Arrow With Hook | 16 |
| 🧪 | Test Tube | 14 |
| 🍄 | Mushroom | 14 |
| 💧 | Droplet | 13 |
| 🔥 | Fire | 13 |
| 🌟 | Glowing Star | 12 |
| ❄ | Snowflake | 12 |
| ❤ | Heavy Black Heart | 12 |
| 🕷 | Spider | 12 |
| 🎯 | Direct Hit | 12 |
| ⚒ | Hammer And Pick | 11 |
| 💎 | Gem Stone | 11 |
| 🎒 | School Satchel | 11 |
| 🗿 | Moyai | 10 |
| 📦 | Package | 10 |
| 👋 | Waving Hand Sign | 10 |
| 👆 | White Up Pointing Backhand Index | 10 |
| ✋ | Raised Hand | 10 |
| 🔒 | Lock | 9 |
| 🦂 | Scorpion | 9 |
| 🏹 | Bow And Arrow | 9 |
| 🌀 | Cyclone | 9 |
| ▲ | Black Up-Pointing Triangle | 9 |
| 🎣 | Fishing Pole And Fish | 8 |
| 📋 | Clipboard | 8 |
| ⚡ | High Voltage Sign | 8 |
| 🌿 | Herb | 8 |
| 👵 | Older Woman | 7 |
| ⭐ | White Medium Star | 7 |
| 🏆 | Trophy | 7 |
| ▼ | Black Down-Pointing Triangle | 7 |
| ❗ | Heavy Exclamation Mark Symbol | 6 |
| 🎮 | Video Game | 6 |
| 🦅 | Eagle | 6 |
| ✚ | Heavy Greek Cross | 6 |
| 👑 | Crown | 5 |
| 🎉 | Party Popper | 5 |
| 🫙 | Jar | 5 |
| 🧺 | Basket | 5 |
| 💡 | Electric Light Bulb | 5 |
| ▶ | Black Right-Pointing Triangle | 5 |
| ⚙ | Gear | 5 |
| 🕹 | Joystick | 5 |
| 🗡 | Dagger Knife | 5 |
| 🍃 | Leaf Fluttering In Wind | 5 |
| 💥 | Collision Symbol | 5 |
| ✕ | Multiplication X | 5 |
| 🕸 | Spider Web | 4 |
| 🔭 | Telescope | 4 |
| 🧭 | Compass | 4 |
| ☀ | Black Sun With Rays | 4 |
| 🌲 | Evergreen Tree | 4 |
| 🏠 | House Building | 4 |
| 📍 | Round Pushpin | 4 |
| 🧣 | Scarf | 4 |
| 🔨 | Hammer | 4 |
| 🌳 | Deciduous Tree | 4 |
| 🏔 | Snow Capped Mountain | 4 |
| 💰 | Money Bag | 4 |
| 🌵 | Cactus | 4 |
| 💫 | Dizzy Symbol | 4 |
| 🌼 | Blossom | 4 |
| 🔷 | Large Blue Diamond | 4 |
| 🤏 | Pinching Hand | 4 |
| 🪨 | Rock | 3 |
| 🐪 | Dromedary Camel | 3 |
| ❔ | White Question Mark Ornament | 3 |
| ✔ | Heavy Check Mark | 3 |
| 🧒 | Child | 3 |
| 🙂 | Slightly Smiling Face | 3 |
| 🛒 | Shopping Trolley | 3 |
| 🍵 | Teacup Without Handle | 3 |
| ⏸ | Double Vertical Bar | 3 |
| ○ | White Circle | 3 |
| 🖼 | Frame With Picture | 3 |
| 📱 | Mobile Phone | 3 |
| 🏜 | Desert | 3 |
| 🐺 | Wolf Face | 3 |
| 👻 | Ghost | 3 |
| 🔰 | Japanese Symbol For Beginner | 3 |
| 🔮 | Crystal Ball | 3 |
| 👟 | Athletic Shoe | 3 |
| ⛄ | Snowman Without Snow | 3 |
| 💨 | Dash Symbol | 3 |
| 🏗 | Building Construction | 3 |
| 🚫 | No Entry Sign | 3 |
| ⛩ | Shinto Shrine | 2 |
| 🏪 | Convenience Store | 2 |
| 🌴 | Palm Tree | 2 |
| 🚪 | Door | 2 |
| ⚠ | Warning Sign | 2 |
| 🎁 | Wrapped Present | 2 |
| 🍀 | Four Leaf Clover | 2 |
| 🤠 | Face With Cowboy Hat | 2 |
| ◀ | Black Left-Pointing Triangle | 2 |
| 💾 | Floppy Disk | 2 |
| 🔊 | Speaker With Three Sound Waves | 2 |
| 🐚 | Spiral Shell | 2 |
| 🐢 | Turtle | 2 |
| 🌸 | Cherry Blossom | 2 |
| 🐻 | Bear Face | 2 |
| 🪓 | Axe | 2 |
| 🪄 | Magic Wand | 2 |
| ⌨ | Keyboard | 2 |
| 🪖 | Military Helmet | 2 |
| 🧥 | Coat | 2 |
| 🧤 | Gloves | 2 |
| 👢 | Womans Boots | 2 |
| 🍲 | Pot Of Food | 2 |
| ✉ | Envelope | 2 |
| 🪶 | Feather | 2 |
| 🫗 | Pouring Liquid | 2 |
| 🪢 | Knot | 2 |
| ⇧ | Upwards White Arrow | 2 |
| △ | White Up-Pointing Triangle | 2 |
| ☝ | White Up Pointing Index | 2 |
| ✖ | Heavy Multiplication X | 2 |
| 🌫 | Fog | 2 |
| 🕳 | Hole | 1 |
| 🏛 | Classical Building | 1 |
| 🕰 | Mantelpiece Clock | 1 |
| 🕐 | Clock Face One Oclock | 1 |
| 👍 | Thumbs Up Sign | 1 |
| 💛 | Yellow Heart | 1 |
| 🥛 | Glass Of Milk | 1 |
| 📖 | Open Book | 1 |
| 🏃 | Runner | 1 |
| ● | Black Circle | 1 |
| 🎵 | Musical Note | 1 |
| 📳 | Vibration Mode | 1 |
| 📷 | Camera | 1 |
| 🔢 | Input Symbol For Numbers | 1 |
| 🤖 | Robot Face | 1 |
| 🔋 | Battery | 1 |
| 🔠 | Input Symbol For Latin Capital Letters | 1 |
| 📺 | Television | 1 |
| 😕 | Confused Face | 1 |
| ☁ | Cloud | 1 |
| 🪷 | Lotus | 1 |
| 🦣 | Mammoth | 1 |
| 📯 | Postal Horn | 1 |
| 🦶 | Foot | 1 |
| 🚩 | Triangular Flag On Post | 1 |
| 🌩 | Cloud With Lightning | 1 |
| 🌠 | Shooting Star | 1 |
| 🗼 | Tokyo Tower | 1 |
| 🌧 | Cloud With Rain | 1 |
| ➶ | Black-Feathered North East Arrow | 1 |
| 🪤 | Mouse Trap | 1 |
| 🦘 | Kangaroo | 1 |
| 🌱 | Seedling | 1 |
| 🤧 | Sneezing Face | 1 |
| 🌹 | Rose | 1 |
| 🐌 | Snail | 1 |
| 🧔 | Bearded Person | 1 |
| 👩 | Woman | 1 |
| 👴 | Older Man | 1 |
| 🍳 | Cooking | 1 |
| 🐟 | Fish | 1 |
| 🥾 | Hiking Boot | 1 |
| 🧗 | Person Climbing | 1 |
| ⛓ | Chains | 1 |
| 🔍 | Left-Pointing Magnifying Glass | 1 |
| 🟠 | Large Orange Circle | 1 |
| 👣 | Footprints | 1 |
| 🟫 | Large Brown Square | 1 |
| 🏰 | European Castle | 1 |
| 🪵 | Wood | 1 |
| 🌬 | Wind Blowing Face | 1 |
| 🔹 | Small Blue Diamond | 1 |
| 💗 | Growing Heart | 1 |
| 💠 | Diamond Shape With A Dot Inside | 1 |
| ⬆ | Upwards Black Arrow | 1 |
| 💬 | Speech Balloon | 1 |
| 🧰 | Toolbox | 1 |
| 🧩 | Jigsaw Puzzle Piece | 1 |
| ⏳ | Hourglass With Flowing Sand | 1 |
| 🌨 | Cloud With Snow | 1 |
| 🥶 | Freezing Face | 1 |
| 💦 | Splashing Sweat Symbol | 1 |
| 🔄 | Anticlockwise Downwards And Upwards Open Circle Arrows | 1 |
| 🤝 | Handshake | 1 |
| 💔 | Broken Heart | 1 |
| 🚧 | Construction Sign | 1 |
| 📊 | Bar Chart | 1 |
| 🎲 | Game Die | 1 |
| ⌫ | Erase To The Left | 1 |
| ✓ | Check Mark | 1 |
| ☰ | Trigram For Heaven | 1 |
| □ | White Square | 1 |
| ↻ | Clockwise Open Circle Arrow | 1 |
| 🤚 | Raised Back Of Hand | 1 |
| 🗑 | Wastebasket | 1 |
| ⬇ | Downwards Black Arrow | 1 |
| 🤔 | Thinking Face | 1 |
| 🧍 | Standing Person | 1 |
| ↺ | Anticlockwise Open Circle Arrow | 1 |
| 🔑 | Key | 1 |

## HUD & Kampf

| Symbol | Stellen | Beispiel |
|---|---|---|
| ✚ | 6 – `src/ui/Hud.js:25`, `src/ui/Hud.js:30` | `…0b000'], back: ['B', '#e6353b'], nav: ['✚', '#4a4a5a'], townPortal: ['✚▼', '#4a4a5a'], map…` |
| 🔥 | 4 – `src/data/combat.js:78`, `src/systems/EnemyManager.js:353`, `src/systems/Loot.js:132`, `src/ui/Hud.js:295` | `fire:  { name: 'Brandpfeile', short: 'Brand', icon: '🔥', color: 0xe8783a },` |
| ❄ | 4 – `src/data/combat.js:79`, `src/systems/EnemyManager.js:409`, `src/ui/Hud.js:295`, `src/ui/Hud.js:79` | `frost: { name: 'Frostpfeile', short: 'Frost', icon: '❄️', color: 0x9fd4e8 },` |
| 🗺 | 4 – `src/data/touch.js:40`, `src/data/touch.js:49`, `src/ui/Hud.js:216`, `src/ui/Hud.js:43` | `{ action: 'map', icon: '🗺️', label: 'Karte' },` |
| 🎒 | 4 – `src/data/touch.js:43`, `src/systems/Loot.js:501`, `src/ui/Hud.js:131`, `src/ui/Hud.js:42` | `{ action: 'inventory', icon: '🎒', label: 'Rucksack' },` |
| ✋ | 4 – `src/data/touch.js:48`, `src/data/touch.js:49`, `src/ui/Hud.js:42`, `src/ui/TouchControls.js:304` | `[/halten/, '✋'], [/Sprechen/, '💬'], [/Betreten\|Hinausgehen/, '🚪'], [/Öffnen/, '🧰'],` |
| 👆 | 4 – `src/data/touch.js:49`, `src/ui/Hud.js:42`, `src/ui/Hud.js:43`, `src/ui/Hud.js:52` | `…, '🗺️'], [/Auftragstafel/, '📋'], [/./, '👆'],…` |
| 🧊 | 4 – `src/systems/EnemyManager.js:236`, `src/systems/Loot.js:132`, `src/systems/Loot.js:142`, `src/systems/Loot.js:498` | `…= now; this.effects.number(e.position, '🧊 Eispanzer!', 'resist'); }…` |
| ✕ | 4 – `src/ui/Hud.js:28`, `src/ui/Hud.js:30`, `src/ui/Hud.js:43`, `src/ui/TouchControls.js:34` | `attack: ['✕', '#5b8cff'], skill1: ['□', '#e86fc4'], skill2: ['△', '#2fbf8f'], skill3: ['○'…` |
| ⚔ | 4 – `src/ui/Hud.js:135`, `src/ui/Hud.js:41`, `src/ui/TouchControls.js:239` | `attack: '⚔', skill1: '1', skill2: '2', skill3: '3', dodge: '💨', potionHealth: '❤', potionM…` |
| 💧 | 4 – `src/ui/Hud.js:145`, `src/ui/Hud.js:41`, `src/ui/Hud.js:86`, `src/ui/TouchControls.js:249` | `…e: '💨', potionHealth: '❤', potionMana: '💧',…` |
| 🏹 | 3 – `src/data/combat.js:16`, `src/ui/Hud.js:135`, `src/ui/TouchControls.js:239` | `…sic: 'ranger',    hold: 'Bow',   icon: '🏹' },…` |
| 🌟 | 3 – `src/data/touch.js:42`, `src/ui/Hud.js:346`, `src/ui/Hud.js:43` | `{ action: 'skilltree', icon: '🌟', label: 'Fertigkeiten' },` |
| 💫 | 3 – `src/systems/EnemyManager.js:257`, `src/ui/Hud.js:91` | `this.effects.number(e.position, e.heavy ? '💫 Am Boden!' : '💫 Betäubt!', 'info');` |
| ✨ | 3 – `src/systems/Loot.js:499`, `src/ui/Hud.js:135`, `src/ui/TouchControls.js:239` | `if (f.type === 'chest') return { msg: `${this.openChest(f.chest)} geöffnet! ✨` };` |
| 🎮 | 3 – `src/ui/Hud.js:51`, `src/ui/Hud.js:52` | `keyboard: '⌨️ Maus & Tastatur', xbox: '🎮 Xbox-Controller',` |
| 🔨 | 2 – `src/data/combat.js:15`, `src/systems/EnemyManager.js:242` | `…sic: 'knight',    hold: 'Sword', icon: '🔨' },…` |
| 🛡 | 2 – `src/data/combat.js:19`, `src/systems/EnemyManager.js:204` | `shield: { name: 'Schilde',      one: 'Schild',       icon: '🛡️' },` |
| 💨 | 2 – `src/data/touch.js:30`, `src/ui/Hud.js:41` | `dodge:        { r: 90,  b: 216, size: 60,  kind: 'hold', icon: '💨' },` |
| 🧪 | 2 – `src/data/touch.js:31`, `src/ui/Hud.js:150` | `potionHealth: { r: 302, b: 40,  size: 50,  kind: 'hold', icon: '🧪' },` |
| 🫙 | 2 – `src/data/touch.js:32`, `src/ui/Hud.js:151` | `potionMana:   { r: 360, b: 40,  size: 50,  kind: 'hold', icon: '🫙' },` |
| ⏸ | 2 – `src/data/touch.js:39`, `src/ui/Hud.js:42` | `{ action: 'pause', icon: '⏸️', label: 'Pause' },` |
| 📜 | 2 – `src/data/touch.js:41`, `src/ui/Hud.js:43` | `{ action: 'questlog', icon: '📜', label: 'Aufträge' },` |
| 🪙 | 2 – `src/systems/Loot.js:411`, `src/ui/Hud.js:72` | `this.game.effects.number(p.position, `+${d.amount} 🪙`, 'gold');` |
| ▼ | 2 – `src/ui/Hud.js:25`, `src/ui/Hud.js:30` | `…, nav: ['✚', '#4a4a5a'], townPortal: ['✚▼', '#4a4a5a'], map: ['✚▲', '#4a4a5a'],…` |
| ▲ | 2 – `src/ui/Hud.js:25`, `src/ui/Hud.js:30` | `… townPortal: ['✚▼', '#4a4a5a'], map: ['✚▲', '#4a4a5a'],…` |
| △ | 2 – `src/ui/Hud.js:28`, `src/ui/Hud.js:30` | `…'], skill1: ['□', '#e86fc4'], skill2: ['△', '#2fbf8f'], skill3: ['○', '#ff5a5a'],…` |
| ○ | 2 – `src/ui/Hud.js:28`, `src/ui/Hud.js:30` | `…'], skill2: ['△', '#2fbf8f'], skill3: ['○', '#ff5a5a'],…` |
| ❤ | 2 – `src/ui/Hud.js:41`, `src/ui/Hud.js:80` | `…skill3: '3', dodge: '💨', potionHealth: '❤', potionMana: '💧',…` |
| 🍃 | 2 – `src/ui/Hud.js:135`, `src/ui/TouchControls.js:239` | `…', sorceress: '✨', ranger: '🏹', druid: '🍃' }[this.player.loadout?.basicClass \|\| this.pla…` |
| 🔒 | 2 – `src/ui/Hud.js:141`, `src/ui/TouchControls.js:244` | `if (!id) return slot(`skill${i + 1}`, '🔒', 'frei', '<div class="slot-cd"></div><div class=…` |
| 🕷 | 2 – `src/ui/Hud.js:174`, `src/ui/Hud.js:195` | `…, start: 4, end: FOREST.arena.z, boss: '🕷️' };…` |
| 🗡 | 1 – `src/data/combat.js:13` | `…sic: 'knight',    hold: 'Sword', icon: '🗡️' },…` |
| 🪓 | 1 – `src/data/combat.js:14` | `…sic: 'knight',    hold: 'Sword', icon: '🪓' },…` |
| 🪄 | 1 – `src/data/combat.js:17` | `…sic: 'sorceress', hold: 'Staff', icon: '🪄' },…` |
| 🌿 | 1 – `src/data/combat.js:18` | `…sic: 'druid',     hold: 'Staff', icon: '🌿' },…` |
| 🎯 | 1 – `src/data/combat.js:20` | `quiver: { name: 'Köcher',       one: 'Köcher',       icon: '🎯' },` |
| ⚡ | 1 – `src/data/combat.js:80` | `spark: { name: 'Blitzpfeile', short: 'Blitz', icon: '⚡', color: 0xf0d860 },` |
| 💬 | 1 – `src/data/touch.js:48` | `[/halten/, '✋'], [/Sprechen/, '💬'], [/Betreten\|Hinausgehen/, '🚪'], [/Öffnen/, '🧰'],` |
| 🚪 | 1 – `src/data/touch.js:48` | `[/halten/, '✋'], [/Sprechen/, '💬'], [/Betreten\|Hinausgehen/, '🚪'], [/Öffnen/, '🧰'],` |
| 🧰 | 1 – `src/data/touch.js:48` | `[/halten/, '✋'], [/Sprechen/, '💬'], [/Betreten\|Hinausgehen/, '🚪'], [/Öffnen/, '🧰'],` |
| 📋 | 1 – `src/data/touch.js:49` | `…rte\|Reisen/, '🗺️'], [/Auftragstafel/, '📋'], [/./, '👆'],…` |
| 🐚 | 1 – `src/systems/EnemyManager.js:227` | `…= now; this.effects.number(e.position, '🐚 Im Haus!', 'resist'); }…` |
| 💥 | 1 – `src/systems/EnemyManager.js:313` | `this.effects.number(e.position, '💥 Panzer gebrochen!', 'weak');` |
| ☰ | 1 – `src/ui/Hud.js:25` | `move: ['L', '#4a4a5a'], pause: ['☰', '#4a4a5a'], tabL: ['LB', '#4a4a5a'], tabR: ['RB', '#4…` |
| □ | 1 – `src/ui/Hud.js:28` | `attack: ['✕', '#5b8cff'], skill1: ['□', '#e86fc4'], skill2: ['△', '#2fbf8f'], skill3: ['○'…` |
| ⇧ | 1 – `src/ui/Hud.js:34` | `dodge: ['⇧', '#4a4a5a'], potionHealth: ['Q', '#4a4a5a'], potionMana: ['E', '#4a4a5a'],` |
| 🕹 | 1 – `src/ui/Hud.js:42` | `move: '🕹', pause: '⏸', tabL: '◀', tabR: '▶', confirm: '👆', interact: '✋', inventory: '🎒', …` |
| ◀ | 1 – `src/ui/Hud.js:42` | `move: '🕹', pause: '⏸', tabL: '◀', tabR: '▶', confirm: '👆', interact: '✋', inventory: '🎒', …` |
| ▶ | 1 – `src/ui/Hud.js:42` | `…ove: '🕹', pause: '⏸', tabL: '◀', tabR: '▶', confirm: '👆', interact: '✋', inventory: '🎒', y…` |
| 🌀 | 1 – `src/ui/Hud.js:43` | `back: '✕', nav: '👆', townPortal: '🌀', map: '🗺', legend: 'ℹ', zoom: '🤏', skilltree: '🌟', qu…` |
| 🤏 | 1 – `src/ui/Hud.js:43` | `…tal: '🌀', map: '🗺', legend: 'ℹ', zoom: '🤏', skilltree: '🌟', questlog: '📜',…` |
| ⌨ | 1 – `src/ui/Hud.js:51` | `keyboard: '⌨️ Maus & Tastatur', xbox: '🎮 Xbox-Controller',` |
| 🧭 | 1 – `src/ui/Hud.js:70` | `<div class="hud-progress"><div class="pr-track"></div><div class="pr-dot">🧭</div></div>` |
| 🍄 | 1 – `src/ui/Hud.js:71` | `<div class="hud-counter">🍄 <span class="defeated">0</span> besiegt</div>` |
| 📍 | 1 – `src/ui/Hud.js:163` | `setArea(name) { this.el.area.textContent = name ? `📍 ${name}` : ''; }` |
| 💡 | 1 – `src/ui/Hud.js:219` | `c.querySelector('.tc-tip').innerHTML = tip ? `💡 ${tip}` : '';` |
| 📱 | 1 – `src/ui/TouchControls.js:301` | `…v class="te-row"><span class="te-title">📱 Anpassen:</span> <b>${names[E.sel]}</b>…` |
| ↺ | 1 – `src/ui/TouchControls.js:305` | `<button data-te="reset">↺ Standard</button><button data-te="done" class="te-done">✔ Fertig…` |
| ✔ | 1 – `src/ui/TouchControls.js:305` | `…><button data-te="done" class="te-done">✔ Fertig</button></div>…` |

## Karte & Minikarte

| Symbol | Stellen | Beispiel |
|---|---|---|
| 🗺 | 4 – `src/ui/MapScreen.js:121`, `src/ui/MapScreen.js:16`, `src/ui/WorldMapScreen.js:180`, `src/ui/WorldMapScreen.js:222` | `['🗺️', 'Reisestation (Weltkarte)'],` |
| ✅ | 3 – `src/ui/MapScreen.js:18`, `src/ui/WorldMapScreen.js:215`, `src/ui/WorldMapScreen.js:217` | `['✅', 'Auftrag abgeben'],` |
| 🔒 | 3 – `src/ui/WorldMapScreen.js:195`, `src/ui/WorldMapScreen.js:221`, `src/ui/WorldMapScreen.js:401` | `this.q('.wm-symbol').textContent = a.open ? a.symbol : '🔒';` |
| ⚔ | 3 – `src/ui/WorldMapScreen.js:205`, `src/ui/WorldMapScreen.js:211`, `src/ui/WorldMapScreen.js:449` | `<div class="wm-row"><span>⚔️ Empfohlenes Level</span><b>${a.empfohlenesLevel[0]}–${a.empfo…` |
| 🗿 | 2 – `src/ui/MapScreen.js:14`, `src/ui/WorldMapScreen.js:212` | `['🗿', 'Wegstein (leuchtend = aktiv)'],` |
| 🌀 | 2 – `src/ui/MapScreen.js:15`, `src/ui/MapScreen.js:177` | `['🌀', 'Portal'],` |
| 📜 | 2 – `src/ui/MapScreen.js:17`, `src/ui/WorldMapScreen.js:213` | `['📜', 'Neuer Auftrag'],` |
| ▲ | 2 – `src/ui/MapScreen.js:187`, `src/ui/MapScreen.js:34` | `<div class="bm-canvas-wrap"><canvas></canvas><div class="bm-compass">N<br>▲</div></div>` |
| 👆 | 2 – `src/ui/MapScreen.js:180`, `src/ui/WorldMapScreen.js:230` | `…small">${this.input.mode === 'touch' ? '👆 antippen · nochmal tippen: reisen' : `${btn('nav…` |
| 🤏 | 2 – `src/ui/MapScreen.js:189`, `src/ui/WorldMapScreen.js:230` | `? `☝️ Wischen: verschieben · 🤏 Zwei Finger: Zoom · <span class="bm-tapbtn" data-act="legen…` |
| ✖ | 2 – `src/ui/MapScreen.js:189`, `src/ui/WorldMapScreen.js:230` | `…span class="bm-tapbtn" data-act="close">✖ schließen</span>`…` |
| 🌫 | 2 – `src/ui/WorldMapScreen.js:179`, `src/ui/WorldMapScreen.js:197` | `…st('Dieses Gebiet ist noch unerforscht. 🌫️'); return; }…` |
| 📍 | 2 – `src/ui/WorldMapScreen.js:197`, `src/ui/WorldMapScreen.js:223` | `…a.open ? (a.id === this.opts.current ? '📍 Hier bist du' : fresh ? '✨ Neu entdeckt!' : '✨ O…` |
| ✨ | 2 – `src/ui/WorldMapScreen.js:197` | `…s.current ? '📍 Hier bist du' : fresh ? '✨ Neu entdeckt!' : '✨ Offen') : '🌫️ Unerforscht';…` |
| 🏡 | 2 – `src/ui/WorldMapScreen.js:215`, `src/ui/WorldMapScreen.js:375` | `(inf.rescue ? row('🏡', 'Bewohner zu retten', inf.rescue.length ? inf.rescue.length : 'alle…` |
| 🌲 | 1 – `src/data/areas.js:144` | `vorschaubild: 'funkelwald', symbol: '🌲', landschaft: 'wald', umriss: 120,` |
| 🏔 | 1 – `src/data/areas.js:152` | `vorschaubild: 'frostzinnen', symbol: '🏔️', landschaft: 'berge', umriss: 125,` |
| ☁ | 1 – `src/data/areas.js:160` | `vorschaubild: null, symbol: '☁️', landschaft: 'himmel', umriss: 80,` |
| 🏜 | 1 – `src/data/areas.js:167` | `vorschaubild: null, symbol: '🏜️', landschaft: 'wueste', umriss: 120,` |
| 🪷 | 1 – `src/data/areas.js:175` | `vorschaubild: null, symbol: '🪷', landschaft: 'sumpf', umriss: 115,` |
| 🐚 | 1 – `src/data/areas.js:182` | `vorschaubild: null, symbol: '🐚', landschaft: 'kueste', umriss: 105,` |
| 🐢 | 1 – `src/data/areas.js:189` | `vorschaubild: null, symbol: '🐢', landschaft: 'insel', umriss: 70,` |
| 🧍 | 1 – `src/ui/MapScreen.js:13` | `['🧍', 'Du', 'player'],` |
| 🏠 | 1 – `src/ui/MapScreen.js:19` | `['🏠', 'Haus / Laden'],` |
| 🕷 | 1 – `src/ui/MapScreen.js:20` | `['🕷️', 'Kribbelbeins Reich'],` |
| 🎯 | 1 – `src/ui/MapScreen.js:21` | `['🎯', 'Auftragsziel'],` |
| ☝ | 1 – `src/ui/MapScreen.js:189` | `? `☝️ Wischen: verschieben · 🤏 Zwei Finger: Zoom · <span class="bm-tapbtn" data-act="legen…` |
| 🔑 | 1 – `src/ui/WorldMapScreen.js:206` | `${inf.unlock ? `<p class="wm-hint">🔑 ${inf.unlock}</p>` : ''}`;` |
| 👑 | 1 – `src/ui/WorldMapScreen.js:217` | `row('👑', 'Boss', inf.boss === null ? '–' : inf.boss ? `${inf.bossName \|\| ''} besiegt ✅` …` |

## Klassen & Fertigkeiten

| Symbol | Stellen | Beispiel |
|---|---|---|
| ⚡ | 4 – `src/data/classes.js:69`, `src/data/skilltree.js:152`, `src/data/skilltree.js:8`, `src/ui/SkillTreeScreen.js:18` | `…ds: 'melee', name: 'Donnerhieb', icon: '⚡', manaCost: 18, cooldown: 4,…` |
| 🎯 | 4 – `src/data/classes.js:153`, `src/data/classes.js:183`, `src/data/skilltree.js:151`, `src/data/skilltree.js:98` | `{ id: 'fan', needs: 'bow', name: 'Fächerschuss', icon: '🎯', manaCost: 12, cooldown: 2,` |
| ⚔ | 4 – `src/data/skilltree.js:152`, `src/data/skilltree.js:84`, `src/ui/SkillTreeScreen.js:315`, `src/ui/SkillTreeScreen.js:350` | `{ name: 'Klingentanz', icon: '⚔️', stats: { dualSpeed: 12, damage: 10 }, text: 'Beidhändig…` |
| 🛡 | 3 – `src/data/classes.js:44`, `src/data/classes.js:55`, `src/data/skilltree.js:151` | `icon: '🛡️',` |
| 🔮 | 3 – `src/data/classes.js:123`, `src/data/classes.js:90`, `src/data/skilltree.js:88` | `icon: '🔮',` |
| 🔥 | 3 – `src/data/classes.js:100`, `src/data/skilltree.js:8`, `src/ui/SkillTreeScreen.js:16` | `…ment: 'fire', name: 'Feuerball', icon: '🔥', manaCost: 16, cooldown: 1.2,…` |
| ❄ | 3 – `src/data/classes.js:104`, `src/data/skilltree.js:10`, `src/ui/SkillTreeScreen.js:17` | `…ent: 'frost', name: 'Frostnova', icon: '❄️', manaCost: 22, cooldown: 5,…` |
| ✨ | 3 – `src/data/classes.js:108`, `src/data/skilltree.js:89`, `src/ui/SkillTreeScreen.js:12` | `{ id: 'blink', name: 'Sternensprung', icon: '✨', manaCost: 12, cooldown: 4,` |
| 🌿 | 3 – `src/data/classes.js:203`, `src/data/skilltree.js:10`, `src/ui/SkillTreeScreen.js:19` | `icon: '🌿',` |
| ❤ | 3 – `src/data/skilltree.js:151`, `src/data/skilltree.js:83`, `src/ui/SkillTreeScreen.js:13` | `{ name: 'Heldenherz', icon: '❤️', stats: { health: 60, healthRegen: 1 }, text: 'Viel mehr …` |
| 🌟 | 3 – `src/data/skilltree.js:87`, `src/ui/SkillTreeScreen.js:227`, `src/ui/SkillTreeScreen.js:405` | `{ name: 'Sternenquelle', icon: '🌟', stats: { mana: 60, manaRegen: 3 }, text: 'Viel mehr Ma…` |
| 🌳 | 3 – `src/data/skilltree.js:92`, `src/ui/SkillTreeScreen.js:11`, `src/ui/SkillTreeScreen.js:42` | `{ name: 'Waldherz', icon: '🌳', stats: { health: 50, healthRegen: 2 }, text: 'Viel mehr Leb…` |
| 🪙 | 3 – `src/ui/SkillTreeScreen.js:333`, `src/ui/SkillTreeScreen.js:360`, `src/ui/SkillTreeScreen.js:401` | `… Punkt zurück (${TREE_RULES.refundGold} 🪙)</span>`;…` |
| ↩ | 3 – `src/ui/SkillTreeScreen.js:360`, `src/ui/SkillTreeScreen.js:392`, `src/ui/SkillTreeScreen.js:421` | `…(p.canRefund(id)) opts.push(['refund', `↩️ Punkt zurück (${TREE_RULES.refundGold} 🪙)`]);…` |
| 🔰 | 2 – `src/data/classes.js:72`, `src/data/skilltree.js:152` | `{ id: 'shieldWall', name: 'Heldenschild', icon: '🔰', manaCost: 20, cooldown: 12,` |
| 🏹 | 2 – `src/data/classes.js:143`, `src/data/skilltree.js:152` | `icon: '🏹',` |
| 👟 | 2 – `src/data/classes.js:161`, `src/data/skilltree.js:151` | `{ id: 'swiftFeet', name: 'Flinke Füße', icon: '👟', manaCost: 15, cooldown: 12,` |
| 🦅 | 2 – `src/data/classes.js:172`, `src/data/skilltree.js:97` | `{ id: 'falcon', name: 'Falkenfreund', icon: '🦅', manaCost: 24, cooldown: 18,` |
| 🍃 | 2 – `src/data/classes.js:227`, `src/data/skilltree.js:93` | `…'nature', name: 'Blätterwirbel', icon: '🍃', manaCost: 22, cooldown: 10,…` |
| 💥 | 2 – `src/data/skilltree.js:151`, `src/ui/SkillTreeScreen.js:14` | `const STAT_ICON = { damage: '💥', crit: '🎯', health: '❤️', armor: '🛡️', mana: '💧', manaRege…` |
| 💧 | 2 – `src/data/skilltree.js:151`, `src/ui/SkillTreeScreen.js:15` | `… '🎯', health: '❤️', armor: '🛡️', mana: '💧', manaRegen: '🔹', moveSpeed: '👟',…` |
| 🌀 | 1 – `src/data/classes.js:52` | `…: 'melee', name: 'Wirbelschlag', icon: '🌀', manaCost: 14, cooldown: 1.5,…` |
| 📯 | 1 – `src/data/classes.js:59` | `{ id: 'courage', name: 'Mutiger Ruf', icon: '📯', manaCost: 22, cooldown: 14,` |
| 🦶 | 1 – `src/data/classes.js:62` | `{ id: 'stomp', name: 'Erdbebenstampfer', icon: '🦶', manaCost: 20, cooldown: 6,` |
| 🗡 | 1 – `src/data/classes.js:65` | `…s: 'melee', name: 'Schwertwurf', icon: '🗡️', manaCost: 12, cooldown: 2,…` |
| 🚩 | 1 – `src/data/classes.js:75` | `{ id: 'banner', name: 'Freundschaftsbanner', icon: '🚩', manaCost: 25, cooldown: 18,` |
| 🌩 | 1 – `src/data/classes.js:111` | `…Chance: 30, name: 'Kettenblitz', icon: '🌩️', manaCost: 18, cooldown: 2.5,…` |
| 🧊 | 1 – `src/data/classes.js:115` | `…ment: 'frost', name: 'Eisspeer', icon: '🧊', manaCost: 14, cooldown: 2,…` |
| 🌠 | 1 – `src/data/classes.js:119` | `{ id: 'starfall', name: 'Sternenregen', icon: '🌠', manaCost: 26, cooldown: 7,` |
| 🗼 | 1 – `src/data/classes.js:127` | `{ id: 'magicTower', name: 'Zauberturm', icon: '🗼', manaCost: 28, cooldown: 16,` |
| 🌧 | 1 – `src/data/classes.js:157` | `…eeds: 'bow', name: 'Pfeilregen', icon: '🌧️', manaCost: 20, cooldown: 5,…` |
| 🕸 | 1 – `src/data/classes.js:164` | `{ id: 'netArrow', needs: 'bow', name: 'Netzpfeil', icon: '🕸️', manaCost: 12, cooldown: 4,` |
| ➶ | 1 – `src/data/classes.js:168` | `…eds: 'bow', name: 'Durchschuss', icon: '➶', manaCost: 14, cooldown: 2.5,…` |
| 🪤 | 1 – `src/data/classes.js:175` | `…lightning', name: 'Funkenfalle', icon: '🪤', manaCost: 16, cooldown: 6,…` |
| 💫 | 1 – `src/data/classes.js:179` | `…eds: 'bow', name: 'Pfeilwirbel', icon: '💫', manaCost: 22, cooldown: 6,…` |
| 🦘 | 1 – `src/data/classes.js:187` | `… 'bow', name: 'Rückwärtssprung', icon: '🦘', manaCost: 12, cooldown: 5,…` |
| 🌱 | 1 – `src/data/classes.js:212` | `…: 'nature', name: 'Wurzelfalle', icon: '🌱', manaCost: 16, cooldown: 4,…` |
| 🌸 | 1 – `src/data/classes.js:216` | `{ id: 'bloom', name: 'Heilender Kreis', icon: '🌸', manaCost: 22, cooldown: 10,` |
| 🐺 | 1 – `src/data/classes.js:219` | `{ id: 'animalFriend', name: 'Tierfreund', icon: '🐺', manaCost: 26, cooldown: 18,` |
| 🤧 | 1 – `src/data/classes.js:223` | `…ture', name: 'Niespulver-Wolke', icon: '🤧', manaCost: 18, cooldown: 6,…` |
| 🍄 | 1 – `src/data/classes.js:231` | `{ id: 'sleepRing', name: 'Pilzring', icon: '🍄', manaCost: 20, cooldown: 9,` |
| ☀ | 1 – `src/data/classes.js:234` | `…t: 'fire', name: 'Sonnenstrahl', icon: '☀️', manaCost: 22, cooldown: 5,…` |
| 🐻 | 1 – `src/data/classes.js:238` | `{ id: 'bear', name: 'Bärenfreund', icon: '🐻', manaCost: 32, cooldown: 24,` |
| 🌵 | 1 – `src/data/classes.js:241` | `…t: 'nature', name: 'Dornenhaut', icon: '🌵', manaCost: 18, cooldown: 14,…` |
| 🏰 | 1 – `src/data/skilltree.js:82` | `{ name: 'Bollwerk', icon: '🏰', stats: { block: 10, armor: 20 }, text: 'Mit Schild: viel öf…` |
| 🪵 | 1 – `src/data/skilltree.js:94` | `{ name: 'Rindenhaut', icon: '🪵', stats: { armor: 25, health: 30 }, text: 'Harte Rinde: Rüs…` |
| 🌬 | 1 – `src/data/skilltree.js:99` | `{ name: 'Windläufer', icon: '🌬️', stats: { moveSpeed: 10, attackSpeed: 10, dodgeRecharge: …` |
| 🔹 | 1 – `src/data/skilltree.js:151` | `…️', armor: '🛡️', mana: '💧', manaRegen: '🔹', moveSpeed: '👟',…` |
| 💗 | 1 – `src/data/skilltree.js:152` | `…ce: '🏹', dualSpeed: '⚔️', healthRegen: '💗', dodgeRecharge: '💨' };…` |
| 💨 | 1 – `src/data/skilltree.js:152` | `…'⚔️', healthRegen: '💗', dodgeRecharge: '💨' };…` |
| ⭐ | 1 – `src/data/skilltree.js:153` | `…Root\|Freeze\|Burn)$/, '')]?.icon \|\| '⭐';…` |
| 💠 | 1 – `src/data/skilltree.js:184` | `…0, y: 0, name: 'Elementar-Herz', icon: '💠',…` |
| ⬆ | 1 – `src/data/skilltree.js:281` | `…}, name: it.u.name, icon: s?.icon \|\| '⬆️', text: it.u.text });…` |
| 🎒 | 1 – `src/ui/SkillTreeScreen.js:41` | `… ? 'active' : ''}" data-tab="inventory">🎒 Inventar</span>…` |
| ☝ | 1 – `src/ui/SkillTreeScreen.js:181` | `<span>☝️ Wischen: verschieben</span><span>🤏 Zwei Finger: Zoom</span><span>👆 Antippen: anse…` |
| 🤏 | 1 – `src/ui/SkillTreeScreen.js:181` | `…pan>☝️ Wischen: verschieben</span><span>🤏 Zwei Finger: Zoom</span><span>👆 Antippen: ansehe…` |
| 👆 | 1 – `src/ui/SkillTreeScreen.js:181` | `…n><span>🤏 Zwei Finger: Zoom</span><span>👆 Antippen: ansehen · nochmal: lernen</span>…` |
| 🕹 | 1 – `src/ui/SkillTreeScreen.js:183` | `<span>${this.hud.btn('nav')} Knoten</span><span>🕹️ rechts: verschieben</span>` |
| ✔ | 1 – `src/ui/SkillTreeScreen.js:332` | `state = '<span class="ok">✔ gelernt</span>';` |

## Menüs & Bildschirme

| Symbol | Stellen | Beispiel |
|---|---|---|
| 🪙 | 12 – `src/ui/InventoryScreen.js:134`, `src/ui/InventoryScreen.js:235`, `src/ui/InventoryScreen.js:282`, `src/ui/InventoryScreen.js:342` (+8) | `<h2>🎒 Rucksack <span class="inv-gold">🪙 ${inv.gold}</span></h2>` |
| ⚔ | 6 – `src/data/settings.js:16`, `src/ui/InventoryScreen.js:121`, `src/ui/InventoryScreen.js:127`, `src/ui/InventoryScreen.js:215` (+1) | `name: '⚔️ Abenteuer', note: 'So ist das Spiel gedacht.',` |
| ▲ | 5 – `src/ui/InventoryScreen.js:20`, `src/ui/InventoryScreen.js:330`, `src/ui/InventoryScreen.js:332`, `src/ui/InventoryScreen.js:93` (+1) | `…en Vergleich zur angelegten Ausrüstung (▲ grün besser, ▼ rot schlechter).…` |
| ▼ | 5 – `src/ui/InventoryScreen.js:20`, `src/ui/InventoryScreen.js:330`, `src/ui/InventoryScreen.js:333`, `src/ui/InventoryScreen.js:94` (+1) | `…r angelegten Ausrüstung (▲ grün besser, ▼ rot schlechter).…` |
| 🎒 | 5 – `src/ui/InventoryScreen.js:134`, `src/ui/InventoryScreen.js:277`, `src/ui/ShopScreen.js:131`, `src/ui/ShopScreen.js:164` (+1) | `<h2>🎒 Rucksack <span class="inv-gold">🪙 ${inv.gold}</span></h2>` |
| ✨ | 4 – `src/data/graphics.js:57`, `src/ui/CharacterCreation.js:56`, `src/ui/InventoryScreen.js:317` | `name: '✨ Hoch', pixelRatio: 1.5, shadows: 2048, softShadows: true,` |
| ✋ | 4 – `src/ui/InventoryScreen.js:323`, `src/ui/InventoryScreen.js:361` | `cmp = `<div class="tt-cmp"><div class="tt-no">✋ ${p.inventory.problem(item)}</div></div>`;` |
| 🚫 | 3 – `src/ui/InventoryScreen.js:321`, `src/ui/InventoryScreen.js:88`, `src/ui/ShopScreen.js:69` | `if (!p.inventory.canEquip(item, p.classId)) arrow = '<span class="arrow no">🚫</span>';` |
| 🔒 | 3 – `src/ui/InventoryScreen.js:350`, `src/ui/InventoryScreen.js:89`, `src/ui/ShopScreen.js:70` | `else if (requiredLevel(item) > p.level) arrow = '<span class="arrow no">🔒</span>';` |
| ↩ | 3 – `src/ui/InventoryScreen.js:238`, `src/ui/ShopScreen.js:145`, `src/ui/ShopScreen.js:146` | `opts.push(['cancel', '↩️ Zurück']);` |
| ⚙ | 2 – `src/data/graphics.js:2`, `src/data/settings.js:2` | `* Grafikstufen – im Pausenmenü unter „⚙️ Optionen → 🖼️ Grafik“ umstellbar.` |
| 🙂 | 2 – `src/data/graphics.js:49`, `src/ui/QuestDialog.js:39` | `name: '🙂 Mittel', pixelRatio: 1.25, shadows: 2048, softShadows: true,` |
| 👆 | 2 – `src/systems/Mobile.js:39` | `<div class="ts-go">${touch ? '👆 Zum Starten tippen' : '👆 Zum Starten klicken oder eine Tas…` |
| ❤ | 2 – `src/ui/CharacterCreation.js:43`, `src/ui/InventoryScreen.js:119` | `<div class="cc-stats">❤️ ${c.stats.maxHealth} &nbsp; 💧 ${c.stats.maxMana}</div>` |
| 💧 | 2 – `src/ui/CharacterCreation.js:43`, `src/ui/InventoryScreen.js:120` | `<div class="cc-stats">❤️ ${c.stats.maxHealth} &nbsp; 💧 ${c.stats.maxMana}</div>` |
| ✅ | 2 – `src/ui/InventoryScreen.js:232` | `opts.push(['equip', item.slot === 'weapon' ? '✅ In Haupthand' : '✅ Ausrüsten']);` |
| 📦 | 2 – `src/ui/ShopScreen.js:135`, `src/ui/ShopScreen.js:89` | `<h2>${this.look?.title \|\| (smith ? '⚒️ Schmied Bruno' : '📦 Lagertruhe')}</h2>` |
| 🖼 | 1 – `src/data/graphics.js:2` | `* Grafikstufen – im Pausenmenü unter „⚙️ Optionen → 🖼️ Grafik“ umstellbar.` |
| 🐌 | 1 – `src/data/graphics.js:33` | `name: '🐌 Sehr niedrig', pixelRatio: 0.75, shadows: 0, softShadows: false,` |
| 🐢 | 1 – `src/data/graphics.js:41` | `name: '🐢 Niedrig', pixelRatio: 1, shadows: 1024, softShadows: false,` |
| 💎 | 1 – `src/data/graphics.js:65` | `name: '💎 Ultra', pixelRatio: 2, shadows: 4096, softShadows: true,` |
| 🌼 | 1 – `src/data/settings.js:12` | `name: '🌼 Gemütlich', note: 'Für kleine Abenteurer: Monster hauen sanft, Tränke heilen mehr…` |
| 🔥 | 1 – `src/data/settings.js:20` | `name: '🔥 Mutig', note: 'Für Profis: stärkere Monster, dafür mehr Beute.',` |
| 🧩 | 1 – `src/main.js:29` | `if (n) console.info(`🧩 ${n} Blender-Modell(e) geladen: ${Models.list().join(', ')}`);` |
| 🔊 | 1 – `src/systems/Mobile.js:40` | `<div class="ts-small">🔊 Mit Ton spielen macht mehr Spaß</div></div>`;` |
| 📱 | 1 – `src/systems/Mobile.js:93` | `hint.innerHTML = `<div class="rh-phone">📱</div><div class="rh-title">Bitte Gerät drehen</d…` |
| 🎲 | 1 – `src/ui/CharacterCreation.js:60` | `<button class="small-btn" data-nav data-act="random" title="Zufallsname">🎲</button>` |
| ▶ | 1 – `src/ui/CharacterCreation.js:74` | `<button class="start-btn" data-nav data-act="start">Los geht's! ▶</button>` |
| ⇧ | 1 – `src/ui/CharacterCreation.js:84` | `<button class="osk-key wide" data-nav data-key="shift">⇧ Groß/klein</button>` |
| ⌫ | 1 – `src/ui/CharacterCreation.js:87` | `<button class="osk-key wide" data-nav data-key="del">⌫ Löschen</button>` |
| ✓ | 1 – `src/ui/CharacterCreation.js:88` | `<button class="osk-key wide ok" data-nav data-key="ok">✓ Fertig</button>` |
| ↻ | 1 – `src/ui/InventoryScreen.js:117` | `…ss="eq-preview"><span class="prev-hint">↻ ${{ keyboard: 'Maus ziehen', touch: 'Finger zieh…` |
| 💥 | 1 – `src/ui/InventoryScreen.js:122` | `<div>💥 Schadensstärke <b>${pct(st.damageMult)} %</b></div>` |
| ⚡ | 1 – `src/ui/InventoryScreen.js:123` | `<div>⚡ Angriffstempo <b>${pct(st.attackSpeed)} %</b></div>` |
| 🎯 | 1 – `src/ui/InventoryScreen.js:124` | `<div>🎯 Krit. Treffer <b>${pct(st.critChance)} %</b></div>` |
| 🛡 | 1 – `src/ui/InventoryScreen.js:125` | `<div>🛡️ Rüstung <b>${st.armor}</b> <small>(−${pct(p.armorReduction)} % Schaden)</small></d…` |
| 🔰 | 1 – `src/ui/InventoryScreen.js:126` | `<div>🔰 Blocken <b>${st.block} %</b> <small>${st.block ? '(mit Schild)' : st.dual ? '(beidh…` |
| ⚠ | 1 – `src/ui/InventoryScreen.js:129` | `…Main ? '' : '<div class="tt-unfamiliar">⚠️ Waffe nicht vertraut <small>(kein +20 % Schaden…` |
| 👟 | 1 – `src/ui/InventoryScreen.js:130` | `<div>👟 Lauftempo <b>${st.moveSpeed.toFixed(1)}</b></div>` |
| 🤚 | 1 – `src/ui/InventoryScreen.js:233` | `….canDual(item)) opts.push(['equipOff', '🤚 In Nebenhand']);   // zweite Einhandwaffe…` |
| 🗑 | 1 – `src/ui/InventoryScreen.js:236` | `opts.push(['drop', '🗑️ Wegwerfen']);` |
| ⬇ | 1 – `src/ui/InventoryScreen.js:237` | `} else if (target.slot !== 'weapon') opts.push(['unequip', '⬇️ Ablegen']);` |
| 🤔 | 1 – `src/ui/InventoryScreen.js:275` | `} else this.hud.toast(`${inv.lastProblem} 🤔`);` |
| 🧪 | 1 – `src/ui/MenuScreen.js:10` | `*     icon: '🧪', title: 'Kräuterhexe Mathilda', text: 'Hallo!',      // text darf HTML ent…` |
| 📜 | 1 – `src/ui/QuestDialog.js:41` | `this.q('.qd-quest').innerHTML = opts.questTitle ? `📜 ${opts.questTitle}` : '';` |
| 🧺 | 1 – `src/ui/ShopScreen.js:46` | `…ntertitel eines Ladens, z. B. { title: '🧺 Händlerin Samira', sub: '…' }…` |
| ⚒ | 1 – `src/ui/ShopScreen.js:89` | `<h2>${this.look?.title \|\| (smith ? '⚒️ Schmied Bruno' : '📦 Lagertruhe')}</h2>` |
| ✕ | 1 – `src/ui/style.css:736` | `.tc-btn.cancel::after { content: '✕'; position: absolute; z-index: 4; font-size: 60%; colo…` |

## Quests, Tafel & Dorf

| Symbol | Stellen | Beispiel |
|---|---|---|
| 🪙 | 19 – `src/systems/Encounters.js:119`, `src/systems/Encounters.js:55`, `src/systems/Rescue.js:235`, `src/systems/Services.js:119` (+15) | `….gold) { g.hud.toast('Nicht genug Gold! 🪙'); g.audio.play('error'); return; }…` |
| ✅ | 10 – `src/systems/Board.js:125`, `src/systems/Board.js:146`, `src/systems/Quests.js:290`, `src/systems/Quests.js:296` (+5) | `const tag = st === 'ready' ? '✅ abgeben' : st === 'active' ? `⏳ ${Q.n(q.id)}/${q.count}` :…` |
| 🍄 | 7 – `src/data/board.js:32`, `src/data/interiors.js:32`, `src/data/npcs.js:90`, `src/data/quests.js:115` (+3) | `title: 'Grummelige Pilze', icon: '🍄', goal: 'Besiege Grummelpilze', hint: 'Pilzhain' },` |
| ⚒ | 7 – `src/data/interiors.js:19`, `src/data/npcs.js:135`, `src/data/quests.js:399`, `src/systems/Services.js:176` (+3) | `… 'smith', name: 'Schmied Bruno', icon: '⚒️', model: { npc: 'smith' }, talk: 'smith',…` |
| 💎 | 7 – `src/data/npcs.js:181`, `src/data/quests.js:287`, `src/data/quests.js:288`, `src/systems/Services.js:305` (+3) | `id: 'linus', name: 'Kristallschleifer Linus', icon: '💎', herkunft: 'frostzinnen',` |
| 🗺 | 7 – `src/data/npcs.js:208`, `src/systems/Services.js:153`, `src/systems/Services.js:229`, `src/systems/Services.js:243` (+2) | `…t2', name: 'Schatzsucherin Ida', icon: '🗺️', area: 'glutsand', path: -98, dx: -8, face: 0.…` |
| 📜 | 5 – `src/data/quests.js:246`, `src/systems/Board.js:125`, `src/systems/Quests.js:290`, `src/systems/Quests.js:51` (+1) | `thing: { name: 'Oma Lindes Nachricht', icon: '📜' },` |
| ↩ | 5 – `src/systems/Services.js:133`, `src/systems/Services.js:188`, `src/systems/Services.js:232`, `src/systems/Services.js:283` (+1) | `{ label: '↩️ Zurück', action: () => this.talk('wilma') },` |
| 💰 | 4 – `src/data/board.js:34`, `src/data/board.js:44`, `src/data/board.js:54`, `src/systems/Services.js:167` | `title: 'Schatzsuche im Wald', icon: '💰', goal: 'Öffne Truhen im Funkelwald', hint: 'überal…` |
| 🦂 | 4 – `src/data/board.js:40`, `src/data/board.js:67`, `src/data/quests.js:187`, `src/data/quests.js:231` | `title: 'Scherenschreck', icon: '🦂', goal: 'Besiege Skorpione', hint: 'Dünenmeer' },` |
| 🧪 | 4 – `src/data/interiors.js:28`, `src/data/quests.js:400`, `src/systems/Encounters.js:119`, `src/systems/Services.js:69` | `…', name: 'Kräuterhexe Mathilda', icon: '🧪', model: { npc: 'witch' }, talk: 'witch',…` |
| 🎣 | 4 – `src/data/interiors.js:43`, `src/data/npcs.js:166`, `src/data/npcs.js:221`, `src/systems/Services.js:273` | `…st2' }, name: 'Fischerin Frida', icon: '🎣', talk: 'guest',…` |
| 📦 | 4 – `src/data/quests.js:101`, `src/data/quests.js:102`, `src/data/quests.js:317`, `src/data/quests.js:318` | `title: 'Ein Päckchen für Konrad', icon: '📦',` |
| 👻 | 3 – `src/data/board.js:50`, `src/data/quests.js:331`, `src/data/quests.js:332` | `title: 'Geisterstunde im Eis', icon: '👻', goal: 'Besiege Frostgeister', hint: 'Bergsee und…` |
| 🧊 | 3 – `src/data/board.js:52`, `src/systems/Rescue.js:159`, `src/systems/Services.js:167` | `title: 'Eiskalte Schätze', icon: '🧊', goal: 'Taue eingefrorene Truhen auf', hint: 'Wasserf…` |
| 🔭 | 3 – `src/data/npcs.js:120`, `src/data/npcs.js:211`, `src/systems/Services.js:143` | `id: 'selma', name: 'Sternkundlerin Selma', icon: '🔭', herkunft: 'glutsand',` |
| ⛄ | 3 – `src/data/npcs.js:215`, `src/data/quests.js:360`, `src/data/quests.js:361` | `…: 'sepp', name: 'Wanderer Sepp', icon: '⛄', area: 'frostzinnen', path: -12, dx: -7, face: …` |
| 👑 | 3 – `src/data/quests.js:143`, `src/data/quests.js:144`, `src/data/quests.js:230` | `title: 'Ein starker Gegner', icon: '👑',` |
| 📋 | 3 – `src/data/quests.js:403`, `src/systems/Board.js:134`, `src/systems/Settlement.js:331` | `board: { name: 'Auftragstafel', icon: '📋' },   // Zettel am Dorfplatz (src/systems/Board.j…` |
| 🛡 | 3 – `src/data/quests.js:407`, `src/systems/Services.js:185`, `src/systems/VillageBuilder.js:140` | `konrad: { name: 'Wache Konrad', icon: '🛡️' },` |
| 👋 | 3 – `src/systems/Board.js:137`, `src/systems/Encounters.js:65`, `src/systems/Services.js:55` | `…line), ...bounties.map(line), { label: '👋 Weggehen', action: () => g.menu.close() }],…` |
| 🎉 | 3 – `src/systems/Encounters.js:130`, `src/systems/Settlement.js:297` | `options: [{ label: '🎉 Danke!', action: () => g.menu.close() }] });` |
| 🏗 | 3 – `src/systems/Settlement.js:281`, `src/systems/Settlement.js:285`, `src/systems/Settlement.js:337` | `setTimeout(() => g.hud.showBanner(`🏗️ ${built.length} Baustellen in Sonnental!`, built.map…` |
| 🐺 | 2 – `src/data/board.js:28`, `src/data/board.js:59` | `title: 'Wolfsplage', icon: '🐺', goal: 'Besiege Schattenwölfe', hint: 'Dornendickicht und S…` |
| 🕷 | 2 – `src/data/board.js:30`, `src/data/quests.js:59` | `title: 'Krabbelalarm', icon: '🕷️', goal: 'Besiege Spinnchen', hint: 'Spinnenweg' },` |
| 🦅 | 2 – `src/data/board.js:42`, `src/data/quests.js:347` | `title: 'Ärger von oben', icon: '🦅', goal: 'Besiege Geier', hint: 'Geierschlucht' },` |
| ❄ | 2 – `src/data/board.js:48`, `src/data/quests.js:303` | `title: 'Zottelalarm', icon: '❄️', goal: 'Besiege Schneebestien', hint: 'Tannenwald und Win…` |
| 👵 | 2 – `src/data/interiors.js:30`, `src/data/quests.js:398` | `… id: 'elder', name: 'Oma Linde', icon: '👵', model: { npc: 'elder' }, talk: 'elder',…` |
| 🏹 | 2 – `src/data/npcs.js:75`, `src/systems/Services.js:65` | `id: 'jorin', name: 'Förster Jorin', icon: '🏹', herkunft: 'forest',` |
| 🐪 | 2 – `src/data/npcs.js:105`, `src/systems/Services.js:70` | `id: 'tarek', name: 'Karawanenhändler Tarek', icon: '🐪', herkunft: 'glutsand',` |
| 🧭 | 2 – `src/data/npcs.js:151`, `src/systems/Services.js:222` | `id: 'bergfuehrerin', name: 'Bergführerin Frieda', icon: '🧭', herkunft: 'frostzinnen',` |
| 🗿 | 2 – `src/data/quests.js:46`, `src/systems/Services.js:254` | `title: 'Der erste Wegstein', icon: '🗿',` |
| 🌿 | 2 – `src/data/quests.js:87`, `src/data/quests.js:88` | `title: 'Leuchtkräuter', icon: '🌿',` |
| 🗡 | 2 – `src/data/quests.js:129`, `src/data/quests.js:130` | `title: 'Pauls Holzschwert', icon: '🗡️',` |
| ✉ | 2 – `src/data/quests.js:159`, `src/data/quests.js:160` | `title: 'Ein Brief für den Staubkrug', icon: '✉️',` |
| 🪶 | 2 – `src/data/quests.js:202`, `src/data/quests.js:203` | `title: 'Geierfedern', icon: '🪶',` |
| 🫗 | 2 – `src/data/quests.js:216`, `src/data/quests.js:217` | `title: 'Verlorene Wasserflaschen', icon: '🫗',` |
| 🔷 | 2 – `src/data/quests.js:272`, `src/data/quests.js:273` | `title: 'Das Tor im Eis', icon: '🔷',` |
| 🪢 | 2 – `src/data/quests.js:374`, `src/data/quests.js:375` | `title: 'Antons Kletterseil', icon: '🪢',` |
| 🧒 | 2 – `src/data/quests.js:402`, `src/systems/VillageBuilder.js:138` | `paul: { name: 'Dorfkind Paul', icon: '🧒' },` |
| 🎯 | 2 – `src/systems/Quests.js:290`, `src/systems/Quests.js:302` | `/** Kartensymbole: Auftraggeber (📜/✅) und Ziele laufender Aufträge (🎯) */` |
| 🔥 | 2 – `src/systems/Rescue.js:132`, `src/systems/Rescue.js:159` | `… && !this.guardsLeft(R)) { g.hud.toast('🔥 Schlag auf den Eisblock – mit Feuer schmilzt er …` |
| ⚔ | 2 – `src/systems/Rescue.js:134`, `src/systems/Rescue.js:144` | `g.hud.toast(`⚔️ Besiege zuerst die Wachen! (${this.guardsLeft(R)} übrig)`);` |
| 🌸 | 1 – `src/data/board.js:37` | `thing: { name: 'Kaktusblüte', icon: '🌸' },` |
| 🌵 | 1 – `src/data/board.js:38` | `title: 'Kaktusblüten', icon: '🌵', goal: 'Sammle Kaktusblüten von Stachelkakteen', hint: 'K…` |
| 🦣 | 1 – `src/data/board.js:74` | `id: 'weissfang', name: 'Weißfang', gebiet: 'frostzinnen', enemy: 'weissfang', icon: '🦣',` |
| 🪓 | 1 – `src/data/interiors.js:41` | `…1' }, name: 'Holzfäller Hannes', icon: '🪓', talk: 'guest',…` |
| 👴 | 1 – `src/data/interiors.js:45` | `… 'guest3' }, name: 'Opa Gustav', icon: '👴', talk: 'guest',…` |
| 🥾 | 1 – `src/data/npcs.js:205` | `… 'jakob', name: 'Wanderer Emil', icon: '🥾', area: 'forest', path: -118, dx: 6.5, face: -0.…` |
| 🧗 | 1 – `src/data/npcs.js:218` | `…ton', name: 'Bergsteiger Anton', icon: '🧗', area: 'frostzinnen', path: -206, dx: 7, face: …` |
| 🛒 | 1 – `src/data/npcs.js:235` | `look: 'jakob', name: 'Händler Bertram', icon: '🛒',` |
| ⛓ | 1 – `src/data/quests.js:73` | `title: 'Eisen für die Esse', icon: '⛓️',` |
| 🪨 | 1 – `src/data/quests.js:74` | `thing: { name: 'Eisenbrocken', icon: '🪨' },` |
| 🔍 | 1 – `src/data/quests.js:173` | `title: 'Spuren am Sonnentempel', icon: '🔍',` |
| 🟠 | 1 – `src/data/quests.js:174` | `thing: { name: 'Riesenschuppe', icon: '🟠' },` |
| 🏔 | 1 – `src/data/quests.js:245` | `title: 'Der Ruf der Berge', icon: '🏔️',` |
| 👣 | 1 – `src/data/quests.js:259` | `title: 'Spuren im Schnee', icon: '👣',` |
| 🐻 | 1 – `src/data/quests.js:303` | `title: 'Warme Felle', icon: '🐻‍❄️',` |
| 🟫 | 1 – `src/data/quests.js:304` | `thing: { name: 'Frostbärenfell', icon: '🟫' },` |
| ⏳ | 1 – `src/systems/Board.js:125` | `…ady' ? '✅ abgeben' : st === 'active' ? `⏳ ${Q.n(q.id)}/${q.count}` : '📜 neu';…` |
| 🔄 | 1 – `src/systems/Encounters.js:54` | `options.push({ label: `🔄 ${T.text}`, action: () => {` |
| 🤝 | 1 – `src/systems/Encounters.js:61` | `g.hud.toast('Getauscht! 🤝');` |
| 💔 | 1 – `src/systems/Quests.js:228` | `…pk.quest.id) === 'active') g.hud.toast(`💔 Oh nein, ${pk.quest.thing.name} umgefallen! Sepp…` |
| ❗ | 1 – `src/systems/Rescue.js:37` | `*  1. finden (Meldung, ❗ über dem Kopf, Symbol auf Karte/Minikarte)` |
| ✨ | 1 – `src/systems/Rescue.js:179` | `…tlement.npc[R.r.id].found) g.hud.toast(`✨ Die Wachen sind besiegt! Jetzt befreien: ${R.r.b…` |
| ✋ | 1 – `src/systems/Rescue.js:200` | `…;justify-content:center;font-size:28px">✋</div>';…` |
| 🏡 | 1 – `src/systems/Rescue.js:236` | `options: [{ label: '🏡 Gute Reise nach Sonnental!', action: () => { g.menu.close(); this._l…` |
| ❔ | 1 – `src/systems/Rescue.js:293` | `else if (!mini) out.push({ x, z, icon: '❔', dim: true, label: 'Hier ruft jemand um Hilfe ……` |
| 💡 | 1 – `src/systems/Services.js:54` | `opts.push({ label: '💡 Hast du einen Tipp?', action: () => { g._leaveMenu(); g._say(r.icon,…` |
| 🌀 | 1 – `src/systems/Services.js:72` | `{ label: '🌀 Fertigkeitsbaum zurücksetzen (günstiger)', action: () => { g._leaveMenu(); thi…` |
| 🍲 | 1 – `src/systems/Services.js:78` | `case 'olaf': return [{ label: '🍲 Etwas zu essen bestellen', action: () => { g._leaveMenu()…` |
| 🚧 | 1 – `src/systems/Settlement.js:338` | `…out.push({ x: plot.x, z: plot.z, icon: '🚧', dim: true, label: 'Bauplatz' });…` |
| 🔨 | 1 – `src/systems/VillageBuilder.js:122` | `npc('apprentice', 'Geselle Kurt', '🔨', { hat: null, weapon: null, shield: false, model: { …` |

## Gegenstände, Elemente & Zustände

| Symbol | Stellen | Beispiel |
|---|---|---|
| ⚔ | 3 – `src/data/elements.js:18`, `src/data/items.js:21`, `src/data/items.js:36` | `physical: { name: 'Normal', icon: '⚔️', color: 0xf0ecdf, css: '#fff6b0' },` |
| 🪖 | 2 – `src/data/items.js:24`, `src/data/items.js:38` | `helm:   { name: 'Helm',          de: 'helm',       icon: '🪖' },` |
| 🧥 | 2 – `src/data/items.js:25`, `src/data/items.js:39` | `body:   { name: 'Körper',        de: 'koerper',    icon: '🧥' },` |
| 🧤 | 2 – `src/data/items.js:26`, `src/data/items.js:40` | `gloves: { name: 'Handschuhe',    de: 'handschuhe', icon: '🧤' },` |
| 👢 | 2 – `src/data/items.js:27`, `src/data/items.js:41` | `boots:  { name: 'Schuhe',        de: 'schuhe',     icon: '👢' },` |
| 🔥 | 1 – `src/data/elements.js:20` | `name: 'Feuer', icon: '🔥', color: 0xd9783a, css: '#f0965a',` |
| ❄ | 1 – `src/data/elements.js:24` | `name: 'Frost', icon: '❄️', color: 0x8fc8dc, css: '#9fd8ec',` |
| ⚡ | 1 – `src/data/elements.js:28` | `name: 'Blitz', icon: '⚡', color: 0xe8d060, css: '#f2dc6a',` |
| 🍃 | 1 – `src/data/elements.js:32` | `name: 'Natur', icon: '🍃', color: 0x7fb85a, css: '#94cc6a',` |
| 🛡 | 1 – `src/data/items.js:22` | `shield: { name: 'Schild',        de: 'schild',     icon: '🛡️' },` |
| 🎯 | 1 – `src/data/items.js:23` | `quiver: { name: 'Köcher',        de: 'koecher',    icon: '🎯' },` |
| ✋ | 1 – `src/data/items.js:37` | `offhand: { name: 'Nebenhand', icon: '✋' },` |
| 🗡 | 1 – `src/data/items.js:52` | `knight:    { icon: '🗡️' },` |
| 🪄 | 1 – `src/data/items.js:53` | `sorceress: { icon: '🪄' },` |
| 🏹 | 1 – `src/data/items.js:54` | `ranger:    { icon: '🏹' },` |
| 🌿 | 1 – `src/data/items.js:55` | `druid:     { icon: '🌿' },` |

## Gebiete

| Symbol | Stellen | Beispiel |
|---|---|---|
| 🏡 | 4 – `src/areas/_vorlage/index.js:99`, `src/areas/frostzinnen/index.js:242`, `src/areas/funkelwald/index.js:39`, `src/areas/glutsand/index.js:185` | `game._addPortal(scene.portal, 0x6fe0ff, '🏡 Dorf', 'Reisen: Dorf Sonnental',` |
| 🧊 | 4 – `src/areas/frostzinnen/index.js:299`, `src/areas/frostzinnen/index.js:42`, `src/data/frostzinnen.js:28`, `src/data/frostzinnen.js:62` | `…T.zones, start: 4, end: ARENA.z, boss: '🧊' };…` |
| 🛡 | 3 – `src/areas/frostzinnen/index.js:295`, `src/data/frostzinnen.js:61`, `src/data/frostzinnen.js:76` | `{ x: MOUNTAIN_POST.x, z: MOUNTAIN_POST.z, icon: '🛡️', label: 'Bergposten' },` |
| 🎣 | 3 – `src/areas/frostzinnen/index.js:298`, `src/data/frostzinnen.js:32`, `src/data/frostzinnen.js:63` | `{ x: LAKE.x, z: LAKE.z, icon: '🎣', label: 'Zugefrorener Bergsee' },` |
| 🗿 | 2 – `src/areas/_vorlage/index.js:56`, `src/areas/_vorlage/index.js:57` | `wp('start', `${gebiet.name} – Ankunft`, gebiet.symbol \|\| '🗿', 1),` |
| 🦂 | 2 – `src/areas/glutsand/index.js:234`, `src/areas/glutsand/index.js:38` | `…D.zones, start: 4, end: ARENA.z, boss: '🦂' };…` |
| 🏪 | 2 – `src/areas/glutsand/index.js:232`, `src/data/glutsand.js:58` | `{ x: TRADING_POST.x, z: TRADING_POST.z, icon: '🏪', label: 'Handelsposten „Staubkrug“' },` |
| 🌴 | 2 – `src/areas/glutsand/index.js:233`, `src/data/glutsand.js:59` | `{ x: OASIS.x, z: OASIS.z, icon: '🌴', label: 'Oase Palmenquell' },` |
| 🪨 | 2 – `src/areas/glutsand/index.js:237`, `src/data/frostzinnen.js:24` | `out.push({ x: pathX(-168), z: -168, icon: '🪨', label: 'Felsbogen' });` |
| 🌼 | 2 – `src/data/frostzinnen.js:17`, `src/data/frostzinnen.js:60` | `…'#a8b88099', name: 'Bergwiesen', icon: '🌼', from: 12, to: -62, level: [16, 17], cap: 22,…` |
| 🏔 | 2 – `src/data/frostzinnen.js:36`, `src/data/frostzinnen.js:64` | `…ame: 'Gipfel & Gletschertempel', icon: '🏔️', from: -335, to: -425, level: [21, 22], cap: 2…` |
| 🌵 | 2 – `src/data/glutsand.js:21`, `src/data/glutsand.js:57` | `…b8c06a99', name: 'Kaktussteppe', icon: '🌵', from: 12, to: -75, level: [8, 9], cap: 14,…` |
| 🏜 | 2 – `src/data/glutsand.js:25`, `src/data/glutsand.js:60` | `… '#e8c07899', name: 'Dünenmeer', icon: '🏜️', from: -75, to: -150, level: [10, 11], cap: 14…` |
| 🦅 | 2 – `src/data/glutsand.js:30`, `src/data/glutsand.js:61` | `…0705099', name: 'Geierschlucht', icon: '🦅', from: -150, to: -215, level: [12, 13], cap: 14…` |
| ☀ | 2 – `src/data/glutsand.js:34`, `src/data/glutsand.js:62` | `…e8a040cc', name: 'Sonnentempel', icon: '☀️', from: -215, to: -300, level: [13, 14], cap: 1…` |
| ⛩ | 1 – `src/areas/frostzinnen/index.js:296` | `…z: ICE_GATE.z, icon: this.gate?.open ? '⛩️' : '🔒', label: this.gate?.open ? 'Tor im Eis (o…` |
| 🔒 | 1 – `src/areas/frostzinnen/index.js:296` | `…GATE.z, icon: this.gate?.open ? '⛩️' : '🔒', label: this.gate?.open ? 'Tor im Eis (offen)' …` |
| 🕳 | 1 – `src/areas/frostzinnen/index.js:297` | `...ICE_CAVES.map((c) => ({ x: c.x, z: c.z, icon: '🕳️', label: c.name })),` |
| 🕸 | 1 – `src/areas/funkelwald/index.js:44` | `… = { pos: gate.pos, range: 3.5, label: '🕸️ Spinnennetz-Tor', gate: true, action: () => gam…` |
| 🏛 | 1 – `src/areas/glutsand/index.js:240` | `out.push({ x: l.x, z: l.z, icon: '🏛️', label: 'Alte Ruine' });` |
| 🌲 | 1 – `src/data/frostzinnen.js:20` | `…name: 'Verschneiter Tannenwald', icon: '🌲', from: -62, to: -132, level: [17, 18], cap: 22,…` |
| 🧣 | 1 – `src/data/frostzinnen.js:77` | `{ id: 'gunnar', icon: '🧣', dx: 0.8, dz: 5.5, face: 0 },` |
| 🧺 | 1 – `src/data/glutsand.js:76` | `{ id: 'samira', icon: '🧺', dx: -2.1, dz: 3.5, face: 0.3 },` |
| 🤠 | 1 – `src/data/glutsand.js:77` | `{ id: 'ruben', icon: '🤠', dx: 1.6, dz: 3.6, face: -0.5 },` |

## Spielablauf (Game.js)

| Symbol | Stellen | Beispiel |
|---|---|---|
| 🪙 | 15 – `src/core/Game.js:1742`, `src/core/Game.js:1757`, `src/core/Game.js:1767`, `src/core/Game.js:1834` (+11) | `const goldTxt = lost > 0 ? ` Leider sind ${lost} 🪙 aus der Tasche gefallen.` : '';` |
| 📜 | 9 – `src/core/Game.js:1128`, `src/core/Game.js:1139`, `src/core/Game.js:1144`, `src/core/Game.js:1847` (+4) | `/** Symbol über Auftraggebern: ❗ (Oma Linde am Anfang), 📜 neuer Auftrag, ✅ abgeben */` |
| ✨ | 8 – `src/core/Game.js:1025`, `src/core/Game.js:1066`, `src/core/Game.js:1089`, `src/core/Game.js:2352` (+4) | `…anner(`Willkommen, ${this.player.name}! ✨`, '🏡 Dorf Sonnental – sprich zuerst mit Oma Lind…` |
| 🏡 | 8 – `src/core/Game.js:1072`, `src/core/Game.js:1704`, `src/core/Game.js:1744`, `src/core/Game.js:1944` (+4) | `…(`Willkommen, ${this.player.name}! ✨`, '🏡 Dorf Sonnental – sprich zuerst mit Oma Linde ❗',…` |
| 🗺 | 8 – `src/core/Game.js:1017`, `src/core/Game.js:1368`, `src/core/Game.js:1955`, `src/core/Game.js:2389` (+3) | `this.hud.showBanner('🗺️ Ein neuer Weg hat sich geöffnet!', `${g.symbol} ${g.name} – reise …` |
| 🧪 | 7 – `src/core/Game.js:1837`, `src/core/Game.js:1882`, `src/core/Game.js:2324`, `src/core/Game.js:2328` (+2) | `smithy: '⚒️ Schmiede', witch: '🧪 Hexenhütte', tavern: '🍄 Taverne',` |
| 🏆 | 7 – `src/core/Game.js:1141`, `src/core/Game.js:1142`, `src/core/Game.js:1707`, `src/core/Game.js:1747` (+1) | `…d && !list.length) { this.hud.setQuest('🏆 <b>Geschafft!</b> Der Funkelwald ist gerettet!')…` |
| 👋 | 7 – `src/core/Game.js:2027`, `src/core/Game.js:2049`, `src/core/Game.js:2076`, `src/core/Game.js:2105` (+3) | `{ label: '👋 Tschüss!', action: () => this.menu.close() },` |
| ⭐ | 6 – `src/core/Game.js:1835`, `src/core/Game.js:1880`, `src/core/Game.js:1936`, `src/core/Game.js:2707` (+1) | `this.hud.showBanner(`⭐ Level ${p.level}! ⭐`,` |
| 🌟 | 6 – `src/core/Game.js:1836`, `src/core/Game.js:1881`, `src/core/Game.js:2301`, `src/core/Game.js:2419` (+2) | `…y === 'legendary') { h.toast('Legendär! 🌟'); this.input.rumble(0.6, 300); }…` |
| 🕷 | 6 – `src/core/Game.js:1111`, `src/core/Game.js:1379`, `src/core/Game.js:1413`, `src/core/Game.js:1541` (+2) | `else if (it.gate) list.push({ pos: it.pos, height: 5.6, html: '🕷️ Kribbelbeins Reich' });` |
| ✅ | 6 – `src/core/Game.js:1128`, `src/core/Game.js:1132`, `src/core/Game.js:1134`, `src/core/Game.js:1816` (+2) | `/** Symbol über Auftraggebern: ❗ (Oma Linde am Anfang), 📜 neuer Auftrag, ✅ abgeben */` |
| 👵 | 5 – `src/core/Game.js:1142`, `src/core/Game.js:1755`, `src/core/Game.js:2366`, `src/core/Game.js:2384` (+1) | `elder: '👵 Oma Linde', barn: '📦 Lagerhaus',` |
| ❗ | 5 – `src/core/Game.js:1128`, `src/core/Game.js:1130`, `src/core/Game.js:1131`, `src/core/Game.js:1956` (+1) | `…Sonnental – sprich zuerst mit Oma Linde ❗', 3.5);…` |
| 💧 | 5 – `src/core/Game.js:2326`, `src/core/Game.js:2386`, `src/core/Game.js:2387`, `src/core/Game.js:713` (+1) | `} else if (ev.type === 'noMana') this.hud.toast('Nicht genug Mana! 💧');` |
| ↩ | 5 – `src/core/Game.js:1421`, `src/core/Game.js:1966`, `src/core/Game.js:2354`, `src/core/Game.js:2480` (+1) | `{ label: '↩️ Noch nicht', action: () => this.menu.close() },` |
| 🍄 | 4 – `src/core/Game.js:2020`, `src/core/Game.js:2026`, `src/core/Game.js:73`, `src/core/Game.js:75` | `smithy: '⚒️ Schmiede', witch: '🧪 Hexenhütte', tavern: '🍄 Taverne',` |
| 📦 | 4 – `src/core/Game.js:1123`, `src/core/Game.js:2232`, `src/core/Game.js:2388`, `src/core/Game.js:74` | `elder: '👵 Oma Linde', barn: '📦 Lagerhaus',` |
| ❤ | 4 – `src/core/Game.js:2025`, `src/core/Game.js:2326`, `src/core/Game.js:2387`, `src/core/Game.js:728` | `…nd === 'health' ? 'Leben ist schon voll ❤️' : 'Mana ist schon voll 💧');…` |
| 📋 | 4 – `src/core/Game.js:1112`, `src/core/Game.js:1937`, `src/core/Game.js:1959`, `src/core/Game.js:997` | `range: 2.2, label: 'Auftragstafel lesen 📋', board: true, action: () => this.board.open() }…` |
| 🗿 | 4 – `src/core/Game.js:1110`, `src/core/Game.js:1266`, `src/core/Game.js:1358` | `…pos, height: 3.6, html: it.wp.active ? `🗿 ${it.wp.icon} ${it.wp.name}` : '🗿 Wegstein' });…` |
| 🌀 | 4 – `src/core/Game.js:1362`, `src/core/Game.js:1364`, `src/core/Game.js:2338`, `src/core/Game.js:2422` | `…pt.position.x, z: pt.position.z, icon: '🌀', label: (pt.label \|\| '').replace(/^\S+\s/, ''…` |
| ⚒ | 3 – `src/core/Game.js:2388`, `src/core/Game.js:73`, `src/core/Game.js:75` | `smithy: '⚒️ Schmiede', witch: '🧪 Hexenhütte', tavern: '🍄 Taverne',` |
| 💎 | 3 – `src/core/Game.js:1730`, `src/core/Game.js:2388`, `src/core/Game.js:76` | `berghuette: '🧭 Berghütte', kristall: '💎 Kristallwerkstatt', fischer: '🎣 Fischerhütte',` |
| 🛡 | 3 – `src/core/Game.js:2014`, `src/core/Game.js:2073`, `src/core/Game.js:720` | `this.effects.number(p.position, '🛡️ Geblockt!', 'block');` |
| 🏠 | 3 – `src/core/Game.js:1374`, `src/core/Game.js:2250`, `src/core/Game.js:2426` | `…b.z, icon: sign ? sign.split(' ')[0] : '🏠', label: b.name.replace(/„.*“/, '').trim() });…` |
| 🫙 | 3 – `src/core/Game.js:1838`, `src/core/Game.js:1883`, `src/core/Game.js:2329` | `if (r.potions?.mana) out.push(`🫙 ${r.potions.mana}× Mana`);` |
| 🧣 | 3 – `src/core/Game.js:1992`, `src/core/Game.js:2090`, `src/core/Game.js:2104` | `{ title: '🧣 Händler Gunnar', sub: 'Pelzware mit Wärme für die Berge – neue Ware nach jedem…` |
| 🧺 | 3 – `src/core/Game.js:1997`, `src/core/Game.js:2044`, `src/core/Game.js:2048` | `{ title: '🧺 Händlerin Samira', sub: 'Seltene Ware aus der Wüste – neue Kisten nach jedem B…` |
| 💡 | 3 – `src/core/Game.js:2026`, `src/core/Game.js:2048`, `src/core/Game.js:2104` | `{ label: '💡 Hast du einen Tipp?', action: () => { this._leaveMenu(); this._say('🍄', 'Wirti…` |
| 🍵 | 3 – `src/core/Game.js:2094`, `src/core/Game.js:2101`, `src/core/Game.js:2374` | `{ label: `🍵 Heißer Kräutertee <small>(${T.price} 🪙 · ${Math.round(T.time / 60)} min wenige…` |
| ▶ | 3 – `src/core/Game.js:2404`, `src/core/Game.js:2416`, `src/core/Game.js:2657` | `} } : { label: 'Weiter ▶', action: () => this._tutorial(page + 1) },` |
| 🕹 | 3 – `src/core/Game.js:2471`, `src/core/Game.js:2659`, `src/core/Game.js:2702` | `{ label: '🕹️ Steuerung mit', note: this._inputModeName(), action: () => {` |
| 🌲 | 2 – `src/core/Game.js:1020`, `src/core/Game.js:949` | `this.hud.showBanner(to === 'village' ? `🏡 ${A.name}` : `${g?.symbol \|\| '🌲'} ${A.name}`,` |
| ❔ | 2 – `src/core/Game.js:1315`, `src/core/Game.js:1957` | `.map((r) => (this.settlement.npc[r.id].found ? `${r.icon} ${r.name}` : '❔')) : null,` |
| ⚔ | 2 – `src/core/Game.js:1420`, `src/core/Game.js:2398` | `{ label: '⚔️ Netz zerreißen – los geht’s!', action: () => { this.menu.close(); this._openG…` |
| 🎉 | 2 – `src/core/Game.js:1758`, `src/core/Game.js:1889` | `options: [{ label: '🎉 Danke, Oma Linde!', action: () => {` |
| 🎁 | 2 – `src/core/Game.js:1767`, `src/core/Game.js:1825` | `this.hud.showBanner('🎁 Belohnung!', `+${R.gold} 🪙 · ${helm.name}`, 3);` |
| 🍀 | 2 – `src/core/Game.js:1840`, `src/core/Game.js:1885` | `if (r.luck) out.push('🍀 Glücksstein');` |
| 🎯 | 2 – `src/core/Game.js:1937`, `src/core/Game.js:2467` | `…all>' : q.typ === 'kopfgeld' ? ' <small>🎯 Kopfgeld</small>' : ''}<br><small>${Q.progressTe…` |
| 🛒 | 2 – `src/core/Game.js:2047`, `src/core/Game.js:2093` | `{ label: '🛒 Waren ansehen', action: () => { this._leaveMenu(); this._openShop('trader'); }…` |
| 💾 | 2 – `src/core/Game.js:2421`, `src/core/Game.js:2791` | `{ label: '💾 Speichern', action: () => { this._save(true); this._openPause(5); } },` |
| ⚙ | 2 – `src/core/Game.js:2424`, `src/core/Game.js:2440` | `{ label: '⚙️ Optionen', note: DIFFICULTY[Settings.get('difficulty')].name, action: () => t…` |
| 🎮 | 2 – `src/core/Game.js:2425`, `src/core/Game.js:2632` | `{ label: '🎮 Steuerung', action: () => this._showControls() },` |
| 🖼 | 2 – `src/core/Game.js:2456`, `src/core/Game.js:2587` | `{ label: '🖼️ Grafik', note: S.get('autoGraphics') ? `🤖 Auto: ${Quality.g.name}` : Quality.…` |
| 🏹 | 1 – `src/core/Game.js:75` | `forester: '🏹 Försterhaus', herbal: '🍄 Kräuterhütte', bazaar: '🐪 Basar', observatory: '🔭 St…` |
| 🐪 | 1 – `src/core/Game.js:75` | `…us', herbal: '🍄 Kräuterhütte', bazaar: '🐪 Basar', observatory: '🔭 Sternwarte', desertforge…` |
| 🔭 | 1 – `src/core/Game.js:75` | `…ütte', bazaar: '🐪 Basar', observatory: '🔭 Sternwarte', desertforge: '⚒️ Wüstenschmiede',…` |
| 🧭 | 1 – `src/core/Game.js:76` | `berghuette: '🧭 Berghütte', kristall: '💎 Kristallwerkstatt', fischer: '🎣 Fischerhütte',` |
| 🎣 | 1 – `src/core/Game.js:76` | `berghuette: '🧭 Berghütte', kristall: '💎 Kristallwerkstatt', fischer: '🎣 Fischerhütte',` |
| 👑 | 1 – `src/core/Game.js:586` | `this.hud.toast(`👑 ${e.name} besiegt!`);` |
| 🧊 | 1 – `src/core/Game.js:639` | `…=== 'chest') h.setPrompt(f.chest.ice ? `🧊 Eingefroren: ${f.chest.def.name} (Eis zerschlage…` |
| ❄ | 1 – `src/core/Game.js:726` | `…mber(p.position, ev.kind === 'frost' ? '❄️ Steifgefroren!' : '🕸️ Klebrig!', 'info');…` |
| 🕸 | 1 – `src/core/Game.js:726` | `…nd === 'frost' ? '❄️ Steifgefroren!' : '🕸️ Klebrig!', 'info');…` |
| 🦂 | 1 – `src/core/Game.js:727` | `else if (ev.type === 'held') this.effects.number(p.position, '🦂 Gepackt!', 'info');` |
| ☀ | 1 – `src/core/Game.js:777` | `this.hud.showBanner('☀️ Ausgeschlafen!', `${w.icon} ${w.name}`, 2.4);` |
| 🚪 | 1 – `src/core/Game.js:1121` | `} else if (it.exit) list.push({ pos: it.pos, height: 1.4, html: '🚪 Ausgang' });` |
| 🕰 | 1 – `src/core/Game.js:1139` | `…suche Oma Linde im Haus mit dem Uhrturm 🕰️'); return; }…` |
| ⚠ | 1 – `src/core/Game.js:1586` | `this.hud.showBanner(`⚠️ ${txt[0]}`, txt[1], 2.6);` |
| 🕐 | 1 – `src/core/Game.js:1817` | `{ label: '🕐 Später', action: later },` |
| 👍 | 1 – `src/core/Game.js:1822` | `buttons = [{ label: '👍 Mach ich!', primary: true, action: close }];` |
| 💛 | 1 – `src/core/Game.js:1888` | `…nes.join('') \|\| '<div class="rw-line">💛 Ein dickes Dankeschön!</div>'}</div>`,…` |
| 📍 | 1 – `src/core/Game.js:1938` | `Q.st(q.id) === 'active' && q.where?.hint ? ` · 📍 ${q.where.hint}` : ''}</small></div>`;` |
| ✔ | 1 – `src/core/Game.js:1961` | `…ne.length) html += `<div class="ql-sub">✔️ Erledigt: ${done.map((q) => q.title).join(' · '…` |
| 🧒 | 1 – `src/core/Game.js:2013` | `if (id === 'paul') { this._say('🧒', 'Dorfkind Paul', '„Peng! Zack! Ich bin ein Ritter! … N…` |
| 🔨 | 1 – `src/core/Game.js:2018` | `…lse if (id === 'apprentice') this._say('🔨', 'Geselle Kurt', '„Ich übe hier draußen am Ambo…` |
| 🥛 | 1 – `src/core/Game.js:2023` | `{ label: '🥛 Einen Pilzkakao, bitte! <small>(+Leben)</small>', action: () => {` |
| 🙂 | 1 – `src/core/Game.js:2031` | `this._say(n?.icon \|\| '🙂', n?.name \|\| 'Gast', this._tip());` |
| 🤠 | 1 – `src/core/Game.js:2061` | `this._say('🤠', 'Kundschafter Ruben', text);` |
| 📖 | 1 – `src/core/Game.js:2373` | `{ label: '📖 Erklär mir alles nochmal', action: () => this._tutorial(0) },` |
| 🏃 | 1 – `src/core/Game.js:2385` | `['🏃', 'Laufen & Kämpfen', `${b('move')} Laufen<br>${b('attack')} Angreifen – du zielst aut…` |
| ◀ | 1 – `src/core/Game.js:2405` | `...(page > 0 ? [{ label: '◀ Zurück', action: () => this._tutorial(page - 1) }] : []),` |
| ⏸ | 1 – `src/core/Game.js:2414` | `icon: '⏸️', title: 'Pause', focus, closeOn: ['pause'],` |
| 🎒 | 1 – `src/core/Game.js:2418` | `{ label: '🎒 Rucksack', action: () => { this._leaveMenu(); this._openMenu('inventory'); } }…` |
| ● | 1 – `src/core/Game.js:2436` | `const S = Settings, bars = (v) => '●'.repeat(Math.round(v * 5)) + '○'.repeat(5 - Math.roun…` |
| ○ | 1 – `src/core/Game.js:2436` | `…(v) => '●'.repeat(Math.round(v * 5)) + '○'.repeat(5 - Math.round(v * 5));…` |
| 🎵 | 1 – `src/core/Game.js:2444` | `{ label: '🎵 Musik', note: bars(S.get('music')), action: () => { stepVol('music'); this._sh…` |
| 🔊 | 1 – `src/core/Game.js:2445` | `{ label: '🔊 Geräusche', note: bars(S.get('sfx')), action: () => { stepVol('sfx'); this.aud…` |
| 📳 | 1 – `src/core/Game.js:2446` | `{ label: '📳 Vibration', note: S.get('rumble') ? 'an' : 'aus', action: () => {` |
| 📷 | 1 – `src/core/Game.js:2448` | `{ label: '📷 Kamerawackeln', note: SHAKE_LEVELS[S.get('shake') ?? 2].name, action: () => {` |
| 🔢 | 1 – `src/core/Game.js:2453` | `{ label: '🔢 Schadenszahlen', note: S.get('numbers') === false ? 'aus' : 'an', action: () =…` |
| 🤖 | 1 – `src/core/Game.js:2456` | `…Grafik', note: S.get('autoGraphics') ? `🤖 Auto: ${Quality.g.name}` : Quality.g.name, actio…` |
| 🔋 | 1 – `src/core/Game.js:2465` | `{ label: '🔋 Akku sparen', note: S.get('batterySaver') ? 'an (30 FPS)' : 'aus', action: () …` |
| 📱 | 1 – `src/core/Game.js:2473` | `{ label: '📱 Touch-Tasten anpassen', note: 'verschieben, Größe, Linkshänder', action: () =>…` |
| 🔠 | 1 – `src/core/Game.js:2474` | `{ label: '🔠 Schrift & Anzeige', note: this._uiScaleName(), action: () => {` |
| 📺 | 1 – `src/core/Game.js:2478` | `{ label: '📺 Vollbild', note: Mobile.isFullscreen ? 'an' : 'aus', disabled: !document.fulls…` |
| 🌳 | 1 – `src/core/Game.js:2767` | `setTimeout(() => this.hud.showBanner('🌳 Neuer verwobener Fertigkeitsbaum – mit Elementen!'…` |
| 😕 | 1 – `src/core/Game.js:2791` | `if (loud) this.hud.toast(ok ? 'Spiel gespeichert 💾' : 'Speichern hat nicht geklappt 😕');` |

## Sonstiges

| Symbol | Stellen | Beispiel |
|---|---|---|
| 🧊 | 3 – `src/data/iceboss.js:36`, `src/data/iceboss.js:86`, `src/systems/IceGate.js:71` | `icon: '🧊',` |
| 🔥 | 2 – `src/data/crystals.js:12`, `src/data/iceboss.js:90` | `fire: { name: 'Feuerkristall', icon: '🔥', color: 0xff8a3c },` |
| 🦂 | 2 – `src/data/sandboss.js:31`, `src/data/sandboss.js:70` | `icon: '🦂',` |
| ✨ | 2 – `src/data/vfx.js:14`, `src/debug/Gallery.js:276` | `* Effektstärke (Optionen → „✨ Effekte“). Wirkt zusätzlich zur Grafikstufe.` |
| ⚔ | 2 – `src/debug/Gallery.js:276`, `src/systems/Items.js:30` | `❤️ ${s.leben} · ⚔️ ${s.schaden} · ✨ ${s.xp} XP<br>` |
| 🔷 | 2 – `src/systems/IceGate.js:70`, `src/systems/IceGate.js:82` | `? `🔷 Das Tor ist zugefroren. Bring die drei Runensteine aus den Eishöhlen her! (${g.quests…` |
| ❄ | 1 – `src/data/crystals.js:13` | `frost: { name: 'Frostkristall', icon: '❄️', color: 0x8fd8ff },` |
| ⚡ | 1 – `src/data/crystals.js:14` | `lightning: { name: 'Blitzkristall', icon: '⚡', color: 0xffe46a },` |
| 🌿 | 1 – `src/data/crystals.js:15` | `nature: { name: 'Naturkristall', icon: '🌿', color: 0x8ee07a },` |
| 🌼 | 1 – `src/data/forest.js:21` | `…chtung', name: 'Sonnenlichtung', icon: '🌼', from: 12, to: -42, level: [1, 2], cap: 6,…` |
| 🍄 | 1 – `src/data/forest.js:24` | `{ id: 'pilzhain', name: 'Pilzhain', icon: '🍄', from: -42, to: -94, level: [3, 4], cap: 6,` |
| 🌹 | 1 – `src/data/forest.js:27` | `…dornen', name: 'Dornendickicht', icon: '🌹', from: -94, to: -144, level: [4, 5], cap: 6,…` |
| 🕸 | 1 – `src/data/forest.js:30` | `…spinnenweg', name: 'Spinnenweg', icon: '🕸️', from: -144, to: -184, level: [5, 6], cap: 6,…` |
| 🕷 | 1 – `src/data/forest.js:64` | `… name: 'Vor Kribbelbeins Reich', icon: '🕷️', x: forestPathX(z) + 4.2, z };…` |
| 🧔 | 1 – `src/data/heroes.js:19` | `{ id: 'm', label: 'Mann', icon: '🧔' },` |
| 👩 | 1 – `src/data/heroes.js:20` | `{ id: 'w', label: 'Frau', icon: '👩' },` |
| 💥 | 1 – `src/data/iceboss.js:88` | `plates: '💥 Eisplatten gebrochen – das Herz liegt frei!',` |
| 🎮 | 1 – `src/data/input.js:12` | `controller: { icon: '🎮', name: 'Controller', note: 'Xbox, PlayStation oder ähnlich' },` |
| ⌨ | 1 – `src/data/input.js:13` | `keyboard:   { icon: '⌨️', name: 'Maus & Tastatur', note: 'WASD laufen, Leertaste angreifen…` |
| 👆 | 1 – `src/data/input.js:14` | `touch:      { icon: '👆', name: 'Touch (Bildschirm)', note: 'Handy oder Tablet' },` |
| 🍲 | 1 – `src/data/meals.js:11` | `…ischsuppe: { name: 'Fischsuppe', icon: '🍲', text: 'Leben kommt viel schneller zurück', reg…` |
| 🍳 | 1 – `src/data/meals.js:12` | `…ilzpfanne: { name: 'Pilzpfanne', icon: '🍳', text: 'Mehr Schaden mit allen Elementen', elem…` |
| 🐟 | 1 – `src/data/meals.js:13` | `…fisch: { name: 'Räucherforelle', icon: '🐟', text: 'Die Kälte kriecht langsamer heran', war…` |
| ⚙ | 1 – `src/data/music.js:17` | `* Lautstärken: Musik und Geräusche getrennt im Pausenmenü (⚙️ Optionen).` |
| 🏡 | 1 – `src/data/waypoints.js:12` | `{ id: 'dorf', area: 'village', name: 'Dorf Sonnental', icon: '🏡', x: -6.5, z: 9.5 },` |
| ❤ | 1 – `src/debug/Gallery.js:276` | `❤️ ${s.leben} · ⚔️ ${s.schaden} · ✨ ${s.xp} XP<br>` |
| 🌨 | 1 – `src/systems/Cold.js:225` | `G.hud.toast('🌨️ Schneesturm! Dir wird kalt – wärme dich an Feuern, Wegsteinen und im Bergp…` |
| 🥶 | 1 – `src/systems/Cold.js:227` | `…{ this._fullWarned = true; G.hud.toast('🥶 Durchgefroren! Schnell zu einem Feuer.'); }…` |
| 💦 | 1 – `src/systems/Cold.js:258` | `G.hud.toast('💦 Eingebrochen! Brrr – schnell zum Feuer, bevor du durchfrierst.');` |
| ⛩ | 1 – `src/systems/IceGate.js:117` | `g.hud.showBanner('⛩️ Das Tor im Eis ist offen!', 'Der Weg zum Gletschertempel ist frei', 3…` |
| 📊 | 1 – `src/systems/Stats.js:76` | `let h = `<b>📊 Debug-Statistik</b> <button data-a="reset" style="float:right">Zurücksetzen<…` |
