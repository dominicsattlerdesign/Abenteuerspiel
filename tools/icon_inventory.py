#!/usr/bin/env python3
"""
Bestandsaufnahme der Emoji-/Unicode-Symbole im Spielcode (src/, index.html) und Liste des gemalten Icon-Satzes.

  python3 tools/icon_inventory.py            → schreibt ICONS.md neu
  python3 tools/icon_inventory.py --check    → nur zählen; Rückgabewert 1, wenn noch Symbole übrig sind

Gezählt werden Bildzeichen (Emojis, Dingbats, Pfeile, geometrische Formen), keine normalen Satzzeichen.
Ausnahmen (gewollt, weil Schrift statt Symbol) stehen in ALLOWED.
"""
import collections
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYMBOL = re.compile('[\u2139\u29c9\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF]')
# typografische Zeichen, die bleiben dürfen (Teil der Schrift, keine Bildsymbole)
ALLOWED = set('→←↑↓×·…')

# Bereiche, nach denen ICONS.md gegliedert ist (erster passender Pfad gewinnt)
GROUPS = [
    ('HUD & Kampf', ['src/ui/Hud.js', 'src/ui/TouchControls.js', 'src/data/touch.js', 'src/data/combat.js', 'src/data/attacks.js', 'src/entities/', 'src/systems/EnemyManager.js', 'src/systems/Loot.js']),
    ('Karte & Minikarte', ['src/ui/MapScreen.js', 'src/ui/WorldMapScreen.js', 'src/ui/Minimap.js', 'src/data/areas.js']),
    ('Klassen & Fertigkeiten', ['src/data/classes.js', 'src/data/skilltree.js', 'src/ui/SkillTreeScreen.js']),
    ('Menüs & Bildschirme', ['src/ui/', 'src/data/settings.js', 'src/data/graphics.js', 'src/systems/PostFX.js', 'src/main.js', 'src/systems/Mobile.js']),
    ('Quests, Tafel & Dorf', ['src/data/quests.js', 'src/systems/Quests.js', 'src/data/board.js', 'src/systems/Board.js', 'src/systems/Rescue.js', 'src/systems/Settlement.js', 'src/systems/Services.js', 'src/data/npcs.js', 'src/systems/Encounters.js', 'src/data/interiors.js', 'src/systems/VillageBuilder.js']),
    ('Gegenstände, Elemente & Zustände', ['src/data/items.js', 'src/data/elements.js', 'src/data/models.js']),
    ('Gebiete', ['src/areas/', 'src/data/glutsand.js', 'src/data/frostzinnen.js']),
    ('Spielablauf (Game.js)', ['src/core/']),
    ('Sonstiges', ['']),
]


def scan():
    hits = []  # (pfad, zeile, zeichen, zeilentext)
    for base in ('src', 'index.html'):
        full = os.path.join(ROOT, base)
        paths = [full] if os.path.isfile(full) else [os.path.join(r, f) for r, _, fs in os.walk(full) for f in fs]
        for p in sorted(paths):
            if not p.endswith(('.js', '.css', '.html')):
                continue
            rel = os.path.relpath(p, ROOT)
            for n, line in enumerate(open(p, encoding='utf8'), 1):
                for m in SYMBOL.finditer(line):
                    if m.group() not in ALLOWED:
                        hits.append((rel, n, m.group(), line.strip()))
    return hits


def group_of(path):
    for name, prefixes in GROUPS:
        if any(path.startswith(pre) for pre in prefixes if pre) or prefixes == ['']:
            return name
    return 'Sonstiges'


def name_of(ch):
    try:
        return unicodedata.name(ch).title()
    except ValueError:
        return f'U+{ord(ch):04X}'


STYLE = """## Stil

- **Ein Satz für alles:** HUD, Menüs, Karte, Quests, Elemente/Zustände, Fertigkeiten, Tasten (Tastatur, Xbox, PlayStation, Touch).
- **Vektor-Atlas** `public/icons/ui/icons.svg` (ein `<symbol id="i-…">` je Icon) plus Einzeldateien `public/icons/ui/single/<id>.svg`
  (für Canvas-Karten und CSS), erzeugt von `node tools/build_icons.mjs` – dadurch auf jedem Bildschirm scharf.
- **Raster** 64 × 64, ca. 4 px Rand. **Umriss** dunkle Tinte `#2e1d14`, runde Ecken und Enden.
- **Gemalt:** jede Fläche mit Verlauf hell (Licht oben links) → Grundfarbe → dunkel (unten rechts);
  cremefarbene Lichtkante oben links; leicht unregelmäßige Pinselkante und feine Farbkörnung (SVG-Filter `paint`).
  Auf Grafikstufen ohne Nachbearbeitung wird der Filter abgeschaltet (glatte Icons, weniger Rechenlast).
- **Weicher Schlagschatten** nach unten rechts: lesbar auf dunklem Leder und auf Pergament.
- **Farben** nur aus gedämpften Rampen (Rot, Blau, Gold, Eisen, Holz, Leder, Grün, Feuer, Frost, Lila, Pergament …),
  passend zu `ART_STYLE.md` – keine Neon- oder Signalfarben.
- **Tasten:** Controller-Tasten (Xbox, PlayStation) und Touch als Icon, Tastatur als Tastenkappe mit Text (`src/ui/Hud.js` → `BUTTON_LABELS`).

## Verwendung im Code

- Im Text steht statt eines Emojis ein Kürzel `:id:`, z. B. `':coin: 25 Gold'` oder `icon: ':mushroom:'`.
- `src/ui/UiIcons.js`: `uiText(str)` → HTML mit Icons, `icon(id)` → ein Icon, `uiStrip(str)` → Text ohne Kürzel,
  `setIconText(el, str)` → Text sicher in ein Element schreiben, `drawUiIcon(ctx, id, x, y, size)` → Icon auf ein Canvas.
- Sicherheitsnetz: `watchUiIcons()` wandelt Kürzel, die als reiner Text im Bildschirm landen, automatisch um
  (Attribute wie `title` bekommen den Text ohne Kürzel).
- **Neues Icon:** Eintrag in `tools/build_icons.mjs` (Musterbogen) oder `tools/icons_more.mjs` ergänzen und
  `node tools/build_icons.mjs` laufen lassen. Emojis gehören nicht mehr in den Code: `python3 tools/icon_inventory.py --check` muss 0 melden.
"""


def write_md(hits):
    import json
    icons = json.load(open(os.path.join(ROOT, 'src/data/iconList.json'), encoding='utf8'))
    code = ''
    for r, _, fs in os.walk(os.path.join(ROOT, 'src')):
        for f in fs:
            if f.endswith('.js'):
                code += open(os.path.join(r, f), encoding='utf8').read()
    used = collections.Counter(re.findall(r':([a-z][a-z0-9_]*):', code))
    out = ['# Icons',
           '',
           'Automatisch erzeugt mit `python3 tools/icon_inventory.py` (neu erzeugen nach Änderungen).',
           '`--check` meldet, ob noch Emoji-/Unicode-Symbole im Code stehen (Ziel: 0).',
           '',
           f'**Stand:** {len(icons)} gemalte Icons. Emoji-/Unicode-Symbole im Code: **{len(hits)}**.',
           '',
           STYLE,
           '## Icon-Liste',
           '',
           'Vorschau aller Icons: `node tools/build_icons.mjs <ordner>` schreibt zusätzlich `<ordner>/icons_preview.html`.']
    groups = collections.OrderedDict()
    for k, v in icons.items():
        groups.setdefault(v['group'], []).append((k, v['name']))
    for g, rows in groups.items():
        out += ['', f'### {g}', '', '| Kürzel | Name | Stellen im Code |', '|---|---|---|']
        out += [f'| `:{k}:` | {n} | {used.get(k, 0)} |' for k, n in rows]
    if hits:
        by_group = collections.defaultdict(lambda: collections.defaultdict(list))
        for rel, n, ch, text in hits:
            by_group[group_of(rel)][ch].append((rel, n, text))
        out += ['', '## Noch zu ersetzen', '']
        for name, _ in GROUPS:
            g = by_group.get(name)
            if not g:
                continue
            out += ['', f'### {name}', '', '| Symbol | Stellen |', '|---|---|']
            for ch, rows in sorted(g.items(), key=lambda kv: -len(kv[1])):
                files = sorted({f'{r}:{k}' for r, k, _ in rows})
                out.append(f'| {ch} | ' + ', '.join(f'`{f}`' for f in files[:6]) + ' |')
    with open(os.path.join(ROOT, 'ICONS.md'), 'w', encoding='utf8') as f:
        f.write('\n'.join(out) + '\n')


if __name__ == '__main__':
    found = scan()
    if '--check' in sys.argv:
        print(f'{len(found)} Symbole übrig in {len({h[0] for h in found})} Dateien')
        for rel, n, ch, _ in found[:20]:
            print(f'  {rel}:{n}  {ch}')
        sys.exit(1 if found else 0)
    write_md(found)
    print(f'ICONS.md geschrieben: noch {len(found)} Symbole im Code')
