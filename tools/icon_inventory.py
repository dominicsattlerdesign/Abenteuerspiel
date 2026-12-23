#!/usr/bin/env python3
"""
Bestandsaufnahme aller Emoji-/Unicode-Symbole im Spielcode (src/, index.html).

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
SYMBOL = re.compile('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF]')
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


def write_md(hits):
    by_group = collections.defaultdict(lambda: collections.defaultdict(list))
    for rel, n, ch, text in hits:
        by_group[group_of(rel)][ch].append((rel, n, text))
    total = collections.Counter(ch for _, _, ch, _ in hits)
    out = ['# Icons – Bestandsaufnahme',
           '',
           'Automatisch erzeugt mit `python3 tools/icon_inventory.py` (neu erzeugen nach Änderungen).',
           '`--check` meldet, ob noch Emoji-/Unicode-Symbole im Code stehen (Ziel: 0).',
           '',
           f'**Stand:** {len(total)} verschiedene Symbole an {len(hits)} Stellen in '
           f'{len({h[0] for h in hits})} Dateien.',
           '',
           'Ersatz: einheitlicher, handgemalt wirkender Icon-Satz in einem Atlas (`public/icons/ui/`), '
           'eingebunden über `src/ui/Icons.js` (`icon(id)`); Tasten-Glyphen je Eingabegerät '
           '(Tastatur, Xbox, PlayStation, Touch).',
           '',
           '## Übersicht (häufigste zuerst)',
           '',
           '| Symbol | Name | Stellen |',
           '|---|---|---|']
    for ch, c in total.most_common():
        out.append(f'| {ch} | {name_of(ch)} | {c} |')
    for name, _ in GROUPS:
        g = by_group.get(name)
        if not g:
            continue
        out += ['', f'## {name}', '', '| Symbol | Stellen | Beispiel |', '|---|---|---|']
        for ch, rows in sorted(g.items(), key=lambda kv: -len(kv[1])):
            rel, n, text = rows[0]
            sample = text.replace('|', '\\|')
            if len(sample) > 90:
                i = max(0, sample.find(ch) - 40)
                sample = ('…' if i else '') + sample[i:i + 90] + '…'
            files = sorted({f'{r}:{k}' for r, k, _ in rows})
            where = ', '.join(f'`{f}`' for f in files[:4]) + (f' (+{len(files) - 4})' if len(files) > 4 else '')
            out.append(f'| {ch} | {len(rows)} – {where} | `{sample}` |')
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
    print(f'ICONS.md geschrieben: {len(set(h[2] for h in found))} Symbole, {len(found)} Stellen')
