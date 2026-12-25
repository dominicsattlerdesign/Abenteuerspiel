"""
Icons für alle Gegenstände in Blender rendern (npm run icons).

  Waffen/Schilde:  assets/models/weapons/<modelId>.glb   – diagonal, Griff unten links; Schilde gerade
  Rüstungen:       Teile armor_<platz>_<klasse>_<stufe> aus assets/models/held_m.glb (Ruhehaltung)
                   Helme in Dreiviertelansicht, Körper frontal leicht gedreht,
                   Handschuhe und Schuhe als Paar (rechtes Teil wird neben das linke gerückt)

Licht wie in itemkit.stage: warmes Hauptlicht, kühles Fülllicht, Kantenlicht; Hintergrund durchsichtig;
dunkle Kontur wie im Spiel. Ergebnis:

  assets/icons/items_256.png, items_128.png   Sprite-Atlanten (10 Spalten), dazu .webp fürs Spiel
  assets/icons/items.json                     { iconId: [spalte, zeile] }, Größe, Spalten
  assets/icons/uebersicht.png                 Übersicht mit Namen (zum Anschauen)

Aufruf:  <python mit bpy> blender/render_icons.py [ids …]
"""
import bpy, os, re, sys, json, math, shutil, tempfile
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K  # noqa: E402

D = math.radians
ROOT = K.ROOT
OUT = os.path.join(ROOT, 'assets', 'icons')
WEAPONS = os.path.join(ROOT, 'assets', 'models', 'weapons')
HERO = os.path.join(ROOT, 'assets', 'models', 'held_m.glb')
SIZE, COLS = 256, 10
CLASSES = ['knight', 'sorceress', 'ranger', 'druid']
SLOTS = ['helm', 'body', 'gloves', 'boots']


# ---------------------------------------------------------------------------
#  Namen aus src/data/items.js (für die Übersicht)
# ---------------------------------------------------------------------------
def item_names():
    src = open(os.path.join(ROOT, 'src', 'data', 'items.js'), encoding='utf-8').read()
    names = {}
    for m in re.finditer(r"T\('[^']*',\s*'([^']*)',.*?'(\w+)'\)", src):
        names[m.group(2)] = m.group(1)
    for m in re.finditer(r"shield\('[^']*',\s*'([^']*)',\s*(\d)\)", src):
        names[f'shield_{m.group(2)}'] = m.group(1)
    for m in re.finditer(r"armorRow\('(\w+)',\s*'(\w+)',\s*\[(.*?)\]\),\n", src):
        for i, n in enumerate(re.findall(r"\['[^']*',\s*'([^']*)'\]", m.group(3))):
            names[f'{m.group(1)}_{m.group(2)}_{i}'] = n
    # Boss-Waffen: T('id', 'Name', …, 'boss_…', { … })
    for m in re.finditer(r"T\('[^']*',\s*'([^']*)',[^\n]*?'(boss_\w+)'", src):
        names[m.group(2)] = m.group(1)
    # Regionswaffen: REGION_NAMES = { wald: { sword: ['…', …], … }, … }
    block = src[src.find('const REGION_NAMES'):]
    block = block[:block.find('\n};')]
    for rm in re.finditer(r"\n  (\w+): \{(.*?)\n  \}", block, re.S):
        for tm in re.finditer(r"(\w+): \[(.*?)\]", rm.group(2)):
            for i, n in enumerate(re.findall(r"'([^']*)'", tm.group(2))):
                names[f'{rm.group(1)}_{tm.group(1)}_{i}'] = n
    return names


# ---------------------------------------------------------------------------
#  Szene
# ---------------------------------------------------------------------------
def reset():
    _hero.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def shot(objs, path, direction, margin=1.12):
    co = K.stage(res=(SIZE, SIZE), transparent=True)
    bpy.context.view_layer.update()
    K.frame_camera(co, objs, direction=direction, margin=margin)
    size = co.data.ortho_scale
    for o in objs:
        if o.type == 'MESH':
            K.add_outline(o, size * 0.011)
    K.render(path)


def weapon_icon(wid, path):
    reset()
    objs = import_glb(os.path.join(WEAPONS, wid + '.glb'))
    root = [o for o in objs if o.parent is None][0]
    meshes = [o for o in objs if o.type == 'MESH']
    # glTF: Klinge (+Y) → Blender +Z. Diagonal: Griff unten links, Spitze oben rechts
    # Lage aus dem Import beibehalten und nur zusätzlich drehen
    bpy.context.view_layer.update()
    base = root.matrix_world.copy()
    # Klinge (+Y im Modell) zeigt nach dem Import in diese Richtung:
    up = (base.to_3x3() @ Vector((0, 1, 0))).normalized()
    to_z = up.rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4()
    if fam(wid) in ('shield', 'quiver'):
        # Köcher: schräg wie auf dem Rücken, Abzeichen (+Z) zur Kamera
        rot = Matrix.Rotation(D(-14 if fam(wid) == 'shield' else -32), 4, 'Y' if fam(wid) == 'quiver' else 'Z') @ to_z
        # Vorderseite (+Z im Modell) zur Kamera (−Y)
        front = (rot.to_3x3() @ base.to_3x3() @ Vector((0, 0, 1)))
        if front.y > 0:
            rot = Matrix.Rotation(D(180), 4, 'Z') @ rot
        direction = Vector((0.22, 1, -0.12))
    else:
        rot = Matrix.Rotation(D(45), 4, 'Y') @ to_z
        side = (rot.to_3x3() @ base.to_3x3() @ Vector((0, 0, 1)))   # flache Klingenseite / Bogenebene
        want = Vector((0, -1, 0)) if fam(wid) != 'bow' else Vector((0, 0, 0))
        if want.length and abs(side.dot(want)) < 0.9:
            # um die Klingenachse drehen, bis die flache Seite zur Kamera zeigt
            axis = (rot.to_3x3() @ up).normalized()
            for k in range(36):
                r2 = Matrix.Rotation(D(10 * k), 4, axis) @ rot
                if (r2.to_3x3() @ base.to_3x3() @ Vector((0, 0, 1))).dot(want) > 0.95:
                    rot = r2
                    break
        if fam(wid) == 'bow':
            # Bogenebene (Modell XY) zur Kamera: Normale +Z → −Y
            axis = (rot.to_3x3() @ up).normalized()
            for k in range(36):
                r2 = Matrix.Rotation(D(10 * k), 4, axis) @ rot
                if abs((r2.to_3x3() @ base.to_3x3() @ Vector((0, 0, 1))).y) > 0.95:
                    rot = r2
                    break
        direction = Vector((0.0, 1, -0.06))
    root.matrix_world = rot @ base
    shot(meshes, path, direction)


_hero = {}


def armor_icon(aid, path):
    cls, slot, t = aid.split('_')
    if 'objs' not in _hero:          # Heldendatei nur einmal laden, alles versteckt
        reset()
        _hero['objs'] = import_glb(HERO)
        for o in _hero['objs']:
            o.hide_render = True
            if o.type == 'ARMATURE':
                o.data.pose_position = 'REST'
    objs = _hero['objs']
    for o in [o for o in bpy.data.objects if o.name.startswith(('knight_', 'sorceress_', 'ranger_', 'druid_'))]:
        bpy.data.objects.remove(o, do_unlink=True)
    name = f'armor_{slot}_{cls}_{t}'
    src = next((o for o in objs if o.type == 'MESH' and o.name.startswith(name)), None)
    if src is None:
        return False
    # Kopie ohne Skelett (Ruhehaltung = Netz wie gespeichert), alles andere weg
    me = src.data.copy()
    ob = bpy.data.objects.new(aid, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world = src.matrix_world
    if slot in ('gloves', 'boots'):
        # Paar: das rechte Teil dicht neben das linke rücken (Figur schaut nach −Y, links = +X)
        vs = me.vertices
        left = [v for v in vs if v.co.x > 0]
        right = [v for v in vs if v.co.x <= 0]
        if left and right:
            lmin = min(v.co.x for v in left)
            rmax = max(v.co.x for v in right)
            gap = 0.03
            for v in right:
                v.co.x += (lmin - rmax) - gap
            if slot == 'gloves':      # Hände hängen schräg: beide Teile senkrecht stellen
                pass
    direction = {'helm': Vector((0.62, 1, -0.12)), 'body': Vector((0.28, 1, -0.06)),
                 'gloves': Vector((0.18, 1, -0.2)), 'boots': Vector((0.35, 1, -0.32))}[slot]
    shot([ob], path, direction, margin=1.1)
    return True


# ---------------------------------------------------------------------------
#  Atlas + Übersicht (Pillow)
# ---------------------------------------------------------------------------
def build_atlas(files, names):
    from PIL import Image, ImageDraw, ImageFont
    ids = list(files)
    rows = (len(ids) + COLS - 1) // COLS
    os.makedirs(OUT, exist_ok=True)
    for size in (256, 128):
        atlas = Image.new('RGBA', (COLS * size, rows * size), (0, 0, 0, 0))
        for i, iid in enumerate(ids):
            im = Image.open(files[iid]).convert('RGBA')
            if size != SIZE:
                im = im.resize((size, size), Image.LANCZOS)
            atlas.paste(im, ((i % COLS) * size, (i // COLS) * size))
        atlas.save(os.path.join(OUT, f'items_{size}.png'), optimize=True)
        atlas.save(os.path.join(OUT, f'items_{size}.webp'), quality=88, method=6)   # klein, fürs Spiel
    meta = {'cols': COLS, 'rows': rows, 'sizes': [256, 128],
            'icons': {iid: [i % COLS, i // COLS] for i, iid in enumerate(ids)}}
    json.dump(meta, open(os.path.join(OUT, 'items.json'), 'w'), indent=1)
    # Übersicht: Pergamentkarten mit Namen
    cw, ch = 200, 236
    ov = Image.new('RGB', (COLS * cw, rows * ch), (58, 46, 36))
    dr = ImageDraw.Draw(ov)
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
    small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 11)
    for i, iid in enumerate(ids):
        x, y = (i % COLS) * cw, (i // COLS) * ch
        dr.rounded_rectangle((x + 6, y + 6, x + cw - 6, y + ch - 6), 10, fill=(222, 205, 168), outline=(110, 78, 46), width=3)
        im = Image.open(files[iid]).convert('RGBA').resize((176, 176), Image.LANCZOS)
        ov.paste(im, (x + 12, y + 10), im)
        n = names.get(iid, iid)
        tw = dr.textlength(n, font=font)
        if tw > cw - 16:
            font_n = small
            tw = dr.textlength(n, font=small)
        else:
            font_n = font
        dr.text((x + (cw - tw) / 2, y + 190), n, fill=(60, 38, 20), font=font_n)
        tw2 = dr.textlength(iid, font=small)
        dr.text((x + (cw - tw2) / 2, y + 210), iid, fill=(120, 96, 70), font=small)
    ov.save(os.path.join(OUT, 'uebersicht.png'), optimize=True)


def fam(wid):
    """Waffenfamilie: sword_2 → sword, wald_bow_1 → bow, boss_glut_shield → shield"""
    p = wid.split('_')
    if p[0] == 'boss':
        return p[2]
    return p[1] if p[0] in ('wald', 'wueste', 'frost') else p[0]


def all_ids():
    weapons = sorted(f[:-4] for f in os.listdir(WEAPONS) if f.endswith('.glb')
                     and not f.startswith('scabbard') and f != 'quiver.glb')
    order = ['sword', 'axe', 'mace', 'shield', 'bow', 'quiver', 'staff', 'nature']
    weapons.sort(key=lambda w: (order.index(fam(w)) if fam(w) in order else 99, w))
    armor = [f'{c}_{s}_{t}' for c in CLASSES for s in SLOTS for t in range(4)]
    return weapons + armor


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ids = all_ids()
    only = [a for a in argv if not a.startswith('-')]
    tmp = os.path.join(tempfile.gettempdir(), 'funkelwald_icons')
    os.makedirs(tmp, exist_ok=True)
    files = {}
    for iid in ids:
        path = os.path.join(tmp, iid + '.png')
        if only and iid not in only and os.path.exists(path):
            files[iid] = path
            continue
        ok = armor_icon(iid, path) if re.match(r'^(knight|sorceress|ranger|druid)_', iid) else (weapon_icon(iid, path) or True)
        if ok:
            files[iid] = path
            print('Icon:', iid)
        else:
            print('fehlt:', iid)
    build_atlas(files, item_names())
    print(f'{len(files)} Icons → {OUT}')
