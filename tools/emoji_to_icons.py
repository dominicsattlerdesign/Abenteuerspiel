#!/usr/bin/env python3
"""
Einmal-Umstellung: ersetzt Emojis/Unicode-Symbole im Spielcode durch Icon-Kürzel `:id:` (src/ui/UiIcons.js).
  python3 tools/emoji_to_icons.py          → Dateien umschreiben
  python3 tools/emoji_to_icons.py --dry    → nur zählen
Zeichen ohne Eintrag bleiben stehen und tauchen bei `icon_inventory.py --check` auf.
"""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAP = {
 'coin': '🪙', 'gold_bag': '💰', 'swords': '⚔', 'sparkle': '✨🌠', 'map': '🗺', 'quest_done': '✅', 'confirm': '✔✓👍',
 'quest': '📜', 'home': '🏡🏠', 'ice_block': '🧊', 'sk_shield': '🛡', 'back': '↩', 'potion_life': '🧪', 'mushroom': '🍄',
 'mana': '💧', 'el_fire': '🔥', 'skillpoint': '🌟', 'st_frozen': '❄', 'heart': '❤💛💗', 'heart_broken': '💔', 'spider': '🕷',
 'target': '🎯', 'hammer': '⚒🔨🧰', 'el_frost': '💎🔷🔹💠', 'backpack': '🎒', 'waypoint': '🗿', 'crate': '📦', 'talk': '👋💬',
 'touch_tap': '👆☝', 'hand': '✋🤚', 'lock': '🔒', 'scorpion': '🦂', 'cls_ranger': '🏹', 'portal': '🌀', 'arr_up': '▲⬆',
 'arr_down': '▼⬇', 'arr_right': '▶➶', 'arr_left': '◀', 'fishing': '🎣', 'board': '📋', 'el_lightning': '⚡', 'el_nature': '🌿🍃🌱',
 'person': '👵🧒🧔👩👴🤠🧍', 'face': '🙂😕🤔🥶🤧', 'trophy': '🏆', 'quest_new': '❗', 'quest_done_q': '', 'gamepad': '🎮',
 'bird': '🦅', 'pad_dpad': '✚', 'crown': '👑', 'celebrate': '🎉', 'jar': '🫙🫗🥛', 'basket': '🧺', 'hint': '💡', 'settings': '⚙',
 'touch_stick': '🕹', 'dagger': '🗡', 'impact': '💥', 'close': '✕✖', 'web': '🕸', 'telescope': '🔭', 'compass': '🧭', 'sun': '☀',
 'tree_fir': '🌲', 'tree': '🌳', 'pin': '📍', 'scarf': '🧣', 'mountain': '🏔', 'cactus': '🌵', 'st_stun': '💫',
 'flower': '🌼🌸🌹🪷', 'pinch': '🤏', 'rock': '🪨', 'camel': '🐪', 'merchant': '🛒🏪', 'tea': '🍵', 'pause': '⏸',
 'dot_empty': '○□△', 'dot_full': '●', 'graphics': '🖼📺', 'mobile': '📱📳', 'desert': '🏜', 'wolf': '🐺', 'ghost': '👻',
 'badge': '🔰', 'cls_mage': '🔮', 'boots': '👟👢🥾', 'snowman': '⛄', 'wind': '💨🌬🌫', 'build': '🏗🚧', 'no': '🚫',
 'temple': '⛩🏛', 'palm': '🌴', 'door': '🚪', 'warning': '⚠', 'gift': '🎁', 'clover': '🍀', 'save': '💾', 'sound': '🔊🎵',
 'shell': '🐚', 'slow': '🐢🐌', 'bear': '🐻🦣', 'axe': '🪓', 'wand': '🪄', 'keyboard': '⌨🔢🔠', 'helmet': '🪖', 'coat': '🧥',
 'gloves': '🧤', 'meal': '🍲🍳', 'letter': '✉', 'feather': '🪶', 'rope': '🪢', 'cave': '🕳', 'time': '🕰🕐⏳', 'book': '📖',
 'sk_dodge': '🏃', 'camera': '📷', 'settings_auto': '', 'battery': '🔋', 'cloud': '☁🌧🌩🌨', 'horn': '📯',
 'footprints': '🦶👣', 'flag': '🚩🟠🟫', 'tower': '🗼', 'trap': '🪤', 'jump': '🦘', 'castle': '🏰', 'log': '🪵', 'mountain_c': '',
 'chain': '⛓', 'search': '🔍', 'refresh': '🔄↻↺', 'stats': '📊', 'dice': '🎲', 'erase': '⌫', 'menu': '☰', 'trash': '🗑',
 'key_item': '🔑', 'fish': '🐟', 'info': 'ℹ', 'pad_view': '⧉', 'puzzle': '🧩', 'xp': '⭐', 'question': '', 'quest_q': '❔',
 'confirm_deal': '', 'gamepad_auto': '🤖', 'climb': '🧗', 'water': '💦', 'deal': '🤝', 'shift': '⇧',
}
# Sonderfälle: id, die anders heißt als der Schlüssel oben
ALIAS = {'quest_q': 'quest_done', 'gamepad_auto': 'settings', 'climb': 'mountain', 'water': 'mana', 'deal': 'merchant', 'shift': 'arr_up', 'shift': 'arr_up'}
CH = {}
for k, chars in MAP.items():
    for ch in chars:
        CH[ch] = ALIAS.get(k, k)
VS = '\ufe0f\ufe0e'
PAT = re.compile('(' + '|'.join(sorted(map(re.escape, CH), key=len, reverse=True)) + ')[\ufe0f\ufe0e]?(\u20e3)?')

def run(dry):
    total = 0
    for r, _, fs in os.walk(os.path.join(ROOT, 'src')):
        for f in fs:
            if not f.endswith('.js'): continue
            p = os.path.join(r, f); s = open(p, encoding='utf8').read()
            n = [0]
            def rep(m):
                n[0] += 1
                return f':{CH[m.group(1)]}:'
            t = PAT.sub(rep, s)
            # zwei Kürzel direkt hintereinander mit Leerzeichen trennen, Kürzel direkt vor Buchstaben auch
            ids = '|'.join(sorted(set(CH.values())))
            t = re.sub(rf'(:(?:{ids}):)(?=[A-Za-zÄÖÜäöüß0-9])', r'\1 ', t) if n[0] else t
            if n[0]:
                total += n[0]
                print(f'{n[0]:4}  {os.path.relpath(p, ROOT)}')
                if not dry: open(p, 'w', encoding='utf8').write(t)
    print('gesamt', total)

if __name__ == '__main__':
    run('--dry' in sys.argv)
