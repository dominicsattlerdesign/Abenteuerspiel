"""
Menschlicher Grundkörper für alle Figuren (Spieler, Bewohner, später Rüstungen).

Weg A: Der Körper kommt aus MPFB2 (MakeHuman für Blender, Grundnetz und
Formziele sind CC0). Dieses Skript
  1. erzeugt einen Menschen (Geschlecht, Alter, Muskeln … einstellbar),
  2. stilisiert ihn: größerer Kopf (≈ 6 Kopflängen), kräftigere Hände und Füße,
  3. reduziert ihn auf ein spieltaugliches Low-Poly-Netz (≈ 5 000 Dreiecke),
  4. färbt Zonen ein: Haut, Hemd, Hose, Gürtel, Schuhe, Lippen,
  5. setzt eigene Augen (mit Lid-Formziel „blink“ zum Blinzeln), Brauen und
     Haar aus einzelnen Strähnen-Büscheln auf,
  6. hängt alles an das Mixamo-Skelett (52 Knochen, Namen „mixamorig:…“),
  7. animiert: Idle, Walk, Run, Attack_Sword, Attack_Bow, Attack_Staff, Cast,
     Dodge_F/B/L/R, Hit, Faint, Wave, Work, Cheer,
  8. exportiert eine .glb und rendert auf Wunsch Ansichten zur Kontrolle.

Benötigt die MPFB2-Quellen (nur als Werkzeug, nicht im Spiel enthalten):
    git clone https://github.com/makehumancommunity/mpfb2
    export MPFB_SRC=/pfad/zu/mpfb2/src

Aufruf:
    bl/bin/python blender/build_human.py [--render ordner] [--out datei.glb]
"""
import bpy, bmesh, collections, math, os, sys, random
from mathutils import Vector, Quaternion, Matrix
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'models')
FPS = 25
P = 'mixamorig:'

# ---------------------------------------------------------------------------
#  MPFB ohne Blender-Oberfläche starten
# ---------------------------------------------------------------------------
def boot_mpfb():
    src = os.environ.get('MPFB_SRC')
    if not src or not os.path.isdir(src):
        sys.exit('MPFB_SRC zeigt nicht auf mpfb2/src (siehe Kopf dieser Datei)')
    sys.path.insert(0, src)
    home = os.path.join(os.path.dirname(src), '.mpfb_home')
    os.makedirs(home, exist_ok=True)
    bpy.utils.extension_path_user = lambda *a, **k: home
    import mpfb
    prefs = {'mpfb_shelf_label': 'MPFB', 'mpfb_user_data': '', 'mpfb_second_root': '',
             'mh_user_data': '', 'mh_auto_user_data': False, 'mpfb_codechecks': False,
             'mpfb_show_start_here': False}
    mpfb.get_preference = lambda name: prefs.get(name)
    mpfb.MPFB_CONTEXTUAL_INFORMATION = {'__package__': 'mpfb', '__package_short__': 'mpfb',
                                        '__file__': mpfb.__file__}
    from mpfb.services.humanservice import HumanService
    from mpfb.entities.objectproperties import HumanObjectProperties
    from mpfb.services.targetservice import TargetService
    return HumanService, HumanObjectProperties, TargetService


# ---------------------------------------------------------------------------
#  Farben (Vorschau + Standard im Spiel; „skin“, „hair“, „cloth“ färbt das Spiel um)
# ---------------------------------------------------------------------------
def srgb(h):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255), 1)


COLORS = {
    'skin': 0xf2c09a, 'lips': 0xe0a08a, 'cloth': 0xd9cfb4, 'pants': 0x6b5a45,
    'belt': 0x5a3a22, 'buckle': 0xd0a850, 'shoes': 0x4a3424, 'hair': 0x7a4a26,
    # Gesicht (FEHLERBERICHT.md, Punkt 4): kein reines Schwarz – Pupille, Brauen und Wimpernlinie
    # sind dunkelbraun; Brauen, Lippen und Wangen färbt das Spiel passend zu Haar und Haut nach
    'eye_white': 0xf4efe4, 'iris': 0x4f7fb8, 'pupil': 0x3a2619, 'eye_glint': 0xffffff,
    'brow': 0x5a3c28, 'lash': 0x46301f, 'blush': 0xe8a08c,
}


def mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(COLORS.get(name, 0xff00ff))
    b.inputs['Roughness'].default_value = 0.85
    return m


# Formziele der Spielfiguren (MakeHuman-Ziel: Gewicht). „blink“ haben alle Figuren; die übrigen nur mit
# o['morphs'] (Heldinnen und Helden): Ausdrücke für Dialoge und Kampf, Gesichtsformen für die Charaktererstellung
# (im Spiel auch negativ: −face_long = kürzeres Gesicht)
MORPHS = {
    'blink': {'eye-left-closure': 1.0, 'eye-right-closure': 1.0},
    'smile': {'mouth-corner-puller': 0.9, 'mouth-upward-retraction': 0.25, 'eye-left-slit': 0.25, 'eye-right-slit': 0.25},
    'angry': {'eyebrows-left-down': 1.4, 'eyebrows-right-down': 1.4, 'mouth-compression': 0.5,
              'mouth-depression': 0.3, 'nose-left-elevation': 0.3, 'nose-right-elevation': 0.3},
    'surprised': {'eyebrows-left-up': 1.8, 'eyebrows-right-up': 1.8, 'mouth-open': 0.5,
                  'eye-left-opened-up': 0.4, 'eye-right-opened-up': 0.4},
    'sad': {'eyebrows-left-inner-up': 1.8, 'eyebrows-right-inner-up': 1.8, 'mouth-depression': 1.0},
    'talk': {'mouth-open': 0.55},
    'face_round': {'head-round': 0.9, 'l-cheek-volume-incr': 0.8, 'r-cheek-volume-incr': 0.8, 'chin-width-incr': 0.4},
    'face_long': {'head-oval': 0.9, 'chin-height-incr': 0.8, 'l-cheek-bones-decr': 0.4, 'r-cheek-bones-decr': 0.4},
    'face_square': {'head-square': 1.0, 'chin-width-incr': 0.9, 'chin-prominent-incr': 0.6, 'chin-bones-incr': 0.6},
    'nose_big': {'nose-scale-horiz-incr': 0.7, 'nose-scale-vert-incr': 0.5, 'nose-scale-depth-incr': 0.6,
                 'nose-point-width-incr': 0.5},
}
# Reihenfolge der Formziele an allen Kopfteilen (Augen: Blickrichtung look_*)
MORPH_KEYS = list(MORPHS) + ['look_l', 'look_r', 'look_u', 'look_d']


# ---------------------------------------------------------------------------
#  Körper
# ---------------------------------------------------------------------------
BODY_DEFAULT = dict(
    gender=1.0, age=0.5, muscle=0.68, weight=0.55, height=0.5, proportions=0.6,
    # Gesichtsformziele (MakeHuman-Namen, Wert 0..1)
    face={'l-eye-scale-incr': 1.0, 'r-eye-scale-incr': 1.0,
          'eye-left-opened-up': 1.0, 'eye-right-opened-up': 1.0,
          'l-eye-height2-incr': 0.6, 'r-eye-height2-incr': 0.6,
          'nose-scale-horiz-decr': 0.3, 'nose-scale-vert-decr': 0.35,
          'nose-scale-depth-decr': 0.3, 'nose-point-up': 0.4, 'nose-flaring-decr': 0.6,
          'mouth-scale-horiz-decr': 0.15, 'mouth-lowerlip-volume-decr': 0.8,
          'mouth-upperlip-volume-decr': 0.8, 'mouth-lowerlip-height-decr': 0.4, 'mouth-corner-puller': 0.35,
          'chin-prominent-decr': 0.2, 'head-round': 0.5,
          'torso-vshape-incr': 0.5, 'measure-shoulder-dist-incr': 0.4, 'neck-scale-horiz-incr': 0.3},
    head=1.5, hands=1.12, feet=1.12, legs=0.9, tris=5600,
)


def weights_of(obj):
    """Liste je Vertex: {Gruppenname: Gewicht}"""
    names = {g.index: g.name for g in obj.vertex_groups}
    return [{names[g.group]: g.weight for g in v.groups} for v in obj.data.vertices]


def side_names(side):
    s = 'Left' if side > 0 else 'Right'
    hand = [P + s + 'Hand'] + [P + s + 'Hand' + f + str(i) for f in
                               ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3, 4)]
    foot = [P + s + 'Foot', P + s + 'ToeBase', P + s + 'Toe_End']
    return s, hand, foot


def make_body(HS, HOP, TS, o):
    h = HS.create_human()
    for k in ('gender', 'age', 'muscle', 'weight', 'height', 'proportions'):
        HOP.set_value(k, o[k], entity_reference=h)
    TS.reapply_macro_details(h)
    for name, val in o['face'].items():
        path = TS.target_full_path(name)
        if path:
            TS.load_target(h, path, weight=val, name=name)
        else:
            print('Formziel fehlt:', name)
    TS.bake_targets(h)
    # Formziele als Vertex-Versatz merken (überstehen Stilisieren und Dezimieren als Attribute):
    # immer „blink“ (Lider zu), mit o['morphs'] auch Ausdrücke und Gesichtsformen (MORPHS)
    names = ['blink'] + ([k for k in MORPHS if k != 'blink'] if o.get('morphs') else [])
    keys = None
    for name in names:
        for tname in MORPHS[name]:
            TS.load_target(h, TS.target_full_path(tname), weight=0.0, name=tname)
        keys = h.data.shape_keys
        base = keys.reference_key.data
        delta = [Vector()] * len(base)
        for tname, wt in MORPHS[name].items():
            kd = keys.key_blocks[tname].data
            delta = [d + (kd[i].co - base[i].co) * wt for i, d in enumerate(delta)]
        h.shape_key_clear()
        att = h.data.attributes.new(name, 'FLOAT_VECTOR', 'POINT')
        att.data.foreach_set('vector', [x for d in delta for x in d])
    rig = HS.add_builtin_rig(h, 'mixamo')
    rig.name = 'Mensch'
    h.name = 'body'
    # Ausdrücke und Gesichtsformen nur am Kopf: am Hals auslaufen lassen (keine Naht zum Rumpf)
    if len(names) > 1:
        W = weights_of(h)
        fade = [min(1.0, max(0.0, (w.get(P + 'Head', 0) - 0.25) / 0.5)) for w in W]
        for name in names[1:]:
            d = h.data.attributes[name].data
            for i, f in enumerate(fade):
                d[i].vector = Vector(d[i].vector) * f

    # Augenmitten merken, dann Hilfsgeometrie (Augäpfel, Zähne, Wimpern …) löschen
    W = weights_of(h)
    eyes = []
    for g in ('helper-l-eye', 'helper-r-eye'):
        pts = [h.data.vertices[i].co.copy() for i, w in enumerate(W) if g in w]
        c = sum(pts, Vector()) / len(pts)
        r = max((p - c).length for p in pts)
        eyes.append((c, r))
    eyes.sort(key=lambda e: e[0].x)   # rechts (−X) zuerst
    for m in list(h.modifiers):
        if m.type == 'MASK':
            h.modifiers.remove(m)
    bm = bmesh.new(); bm.from_mesh(h.data)
    dl = bm.verts.layers.deform.active
    gi = h.vertex_groups['body'].index
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if gi not in v[dl]], context='VERTS')
    bm.to_mesh(h.data); bm.free()
    for g in list(h.vertex_groups):
        if not g.name.startswith(P) and g.name not in ('lips', 'scalp', 'fingernails', 'toenails', 'ears'):
            h.vertex_groups.remove(g)
    return h, rig, eyes


def move_bones(rig, fn, with_end=False):
    """Alle Knochen-Enden neu setzen (aus den Originalwerten berechnet, Ketten getrennt,
    damit verbundene Knochen nicht doppelt verschoben werden)."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = rig.data.edit_bones
    new, conn = {}, {}
    for b in eb:
        for end in ('head', 'tail'):
            v = getattr(b, end).copy()
            new[(b.name, end)] = fn(b.name, v, end) if with_end else fn(b.name, v)
        conn[b.name] = b.use_connect
        b.use_connect = False
    for b in eb:
        b.head = new[(b.name, 'head')]
        b.tail = new[(b.name, 'tail')]
    for b in eb:
        if conn[b.name] and b.parent and (b.parent.tail - b.head).length < 1e-4:
            b.use_connect = True
    bpy.ops.object.mode_set(mode='OBJECT')


def stylize(h, rig, eyes, o):
    """Kopf, Hände und Füße vergrößern (weich über die Knochengewichte)."""
    bones = rig.data.bones

    def tf(v, pivot, k):
        return pivot + (v - pivot) * k

    # Beine kürzen: Bein-Vertices zur Hüfte hin stauchen, alles andere absenken
    legs = [P + s_ + b for s_ in ('Left', 'Right') for b in ('UpLeg', 'Leg', 'Foot', 'ToeBase', 'Toe_End')]
    zh = bones[P + 'LeftUpLeg'].head_local.z
    f = o['legs']
    dz = zh * (1 - f)
    W = weights_of(h)
    for v, w in zip(h.data.vertices, W):
        a = min(1.0, sum(w.get(n, 0) for n in legs))
        z = v.co.z
        v.co.z = z + a * ((zh + (z - zh) * f) - z) - dz
    def leg_move(name, p_):
        if name in legs:
            return Vector((p_.x, p_.y, zh + (p_.z - zh) * f - dz))
        return p_ - Vector((0, 0, dz))
    move_bones(rig, leg_move)
    eyes = [(c - Vector((0, 0, dz)), r) for c, r in eyes]
    head_p = bones[P + 'Head'].head_local.copy()
    regions = [([P + 'Head'], head_p, o['head'])]
    for side in (1, -1):
        s, hand, foot = side_names(side)
        regions.append((hand, bones[P + s + 'Hand'].head_local.copy(), o['hands']))
        fp = bones[P + s + 'Foot'].head_local.copy(); fp.z = 0.0
        regions.append((foot, fp, o['feet']))

    W = weights_of(h)
    atts = [h.data.attributes[n].data for n in MORPHS if n in h.data.attributes]
    for v, w in zip(h.data.vertices, W):
        d = Vector()
        sc = 1.0
        for names, pivot, k in regions:
            a = min(1.0, sum(w.get(n, 0) for n in names))
            if a:
                d += (tf(v.co, pivot, k) - v.co) * a
                sc += (k - 1) * a
        v.co += d
        for att in atts:
            att[v.index].vector = Vector(att[v.index].vector) * sc
    # Knochen mitziehen
    owner = {}
    for names, pivot, k in regions:
        for n in names:
            owner[n] = (pivot, k)

    def st_move(name, p_, end):
        if name in owner and not (end == 'head' and name in (P + 'Head', P + 'LeftHand', P + 'RightHand')):
            pivot, k = owner[name]
            return tf(p_, pivot, k)
        return p_
    move_bones(rig, st_move, with_end=True)
    # Füße stehen wieder auf dem Boden
    zmin = min(v.co.z for v in h.data.vertices)
    for v in h.data.vertices:
        v.co.z -= zmin
    move_bones(rig, lambda n, p_: p_ - Vector((0, 0, zmin)))
    return [(tf(c, head_p, o['head']) - Vector((0, 0, zmin)), r * o['head']) for c, r in eyes]


def decimate(h, tris, eyes=(), face_keep=0.85, skull_keep=None, eye_zone=2.3, eye_keep=1.0):
    """Low-Poly: Gesicht und Hände behalten mehr Dreiecke als Rumpf und Beine.
    face_keep schützt das Gesicht (vor den Augen), skull_keep den Hinterkopf."""
    if skull_keep is None:
        skull_keep = face_keep
    eye_y = max((c.y for c, _ in eyes), default=-1e9) + 0.03
    W = weights_of(h)
    # Vertices an Materialgrenzen (Hemd/Hose, Haaransatz, Lippen …) bleiben stehen
    mats = {}
    for p in h.data.polygons:
        for i in p.vertices:
            mats.setdefault(i, set()).add(p.material_index)
    keep = h.vertex_groups.new(name='decimate')
    for i, w in enumerate(W):
        face = w.get(P + 'Head', 0)
        hands = sum(v for k, v in w.items() if 'Hand' in k)
        edge = len(mats.get(i, ())) > 1
        co = h.data.vertices[i].co
        fk = face_keep if co.y < eye_y else skull_keep
        a = 1.0 - min(1, face * fk + hands * 0.5)
        if edge and not face:
            a = min(a, 0.35)
        if any((co - c).length < r * eye_zone for c, r in eyes):   # Augenpartie bleibt fein
            a = min(a, 1.0 - eye_keep)
        keep.add([i], a, 'REPLACE')
    now = sum(len(p.vertices) - 2 for p in h.data.polygons)
    m = h.modifiers.new('dec', 'DECIMATE')
    m.ratio = tris / now
    m.use_symmetry = True; m.symmetry_axis = 'X'
    m.use_collapse_triangulate = True
    m.vertex_group = 'decimate'; m.vertex_group_factor = 1.0
    bpy.context.view_layer.objects.active = h
    bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
    bpy.ops.object.modifier_apply(modifier='dec')
    if h.vertex_groups.get('decimate'):
        h.vertex_groups.remove(h.vertex_groups['decimate'])
    for p in h.data.polygons:
        p.use_smooth = True
    return sum(len(p.vertices) - 2 for p in h.data.polygons)


REGION_TRIS = {'head': 0.36, 'torso': 0.2, 'arm': 0.12, 'hand': 0.12, 'leg': 0.15, 'foot': 0.05}


def region_of(bone):
    b = bone.replace(P, '')
    if b in ('Head', 'Neck', 'HeadTop_End'):
        return 'head'
    if 'Hand' in b:
        return 'hand'
    if 'Foot' in b or 'Toe' in b:
        return 'foot'
    if 'Leg' in b:
        return 'leg'
    if 'Arm' in b or 'Shoulder' in b:
        return 'arm'
    return 'torso'


def decimate_regions(h, tris, eyes=(), share=None):
    """Low-Poly je Körperregion mit festem Anteil am Budget (Kopf, Rumpf, Arme, Hände, Beine).
    Nacheinander wird nur eine Region reduziert, die anderen sind geschützt."""
    share = share or REGION_TRIS
    bpy.context.view_layer.objects.active = h
    eye_y = max((c.y for c, _ in eyes), default=-1e9) + 0.03

    def regions():
        W = weights_of(h)
        reg = [region_of(max(w, key=w.get)) if w else 'torso' for w in W]
        cnt = {k: 0 for k in share}
        for p in h.data.polygons:
            r = collections.Counter(reg[i] for i in p.vertices).most_common(1)[0][0]
            cnt[r] += len(p.vertices) - 2
        return reg, cnt

    for name in sorted(share, key=lambda k: -share[k]):
        reg, cnt = regions()
        now = sum(cnt.values())
        goal = tris * share[name]
        if cnt[name] <= goal:
            continue
        mats = {}
        for p in h.data.polygons:
            for i in p.vertices:
                mats.setdefault(i, set()).add(p.material_index)
        g = h.vertex_groups.new(name='decimate')
        for i, r in enumerate(reg):
            a = 0.0
            if r == name:
                a = 1.0
                co = h.data.vertices[i].co
                if name == 'head' and co.y < eye_y:      # Gesicht feiner als Hinterkopf
                    a = 0.45
                if len(mats.get(i, ())) > 1:
                    a = min(a, 0.25 if name == 'head' else 0.4)
                if any((co - c).length < rr * 1.9 for c, rr in eyes):
                    a = 0.05
            g.add([i], a, 'REPLACE')
        m = h.modifiers.new('dec', 'DECIMATE')
        m.ratio = max(0.05, (now - cnt[name] + goal) / now)
        m.use_symmetry = True; m.symmetry_axis = 'X'
        m.use_collapse_triangulate = True
        m.vertex_group = 'decimate'; m.vertex_group_factor = 1.0
        bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)
        bpy.ops.object.modifier_apply(modifier='dec')
        h.vertex_groups.remove(h.vertex_groups['decimate'])
    for p in h.data.polygons:
        p.use_smooth = True
    reg, cnt = regions()
    print('Regionen:', cnt)
    return sum(cnt.values())


def paint_face(h, eyes):
    """Wangenröte als Flächen des Körpers (Farbe passt das Spiel dem Hautton an)."""
    me = h.data
    names = [m.name for m in me.materials]
    if 'blush' not in names:
        me.materials.append(mat('blush')); names.append('blush')
    i_blush, i_skin = names.index('blush'), names.index('skin')
    bm = bmesh.new(); bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    n_blush = 0
    for c, r in eyes:
        sx = 1 if c.x > 0 else -1
        cp = Vector((c.x + sx * r * 0.45, c.y, c.z - r * 1.9))
        for f in bm.faces:
            if f.material_index != i_skin:
                continue
            p = f.calc_center_median()
            if p.y > c.y + r * 1.2 or f.normal.y > -0.35:     # nur vorne, zur Kamera gewandt
                continue
            dx, dz = (p.x - cp.x) / (r * 1.25), (p.z - cp.z) / (r * 0.85)
            if dx * dx + dz * dz < 1.0:
                f.material_index = i_blush; n_blush += 1
    bm.to_mesh(me); bm.free()
    print('Gesicht: Wangen', n_blush, 'Flächen')


def lid_rims(h, eyes):
    """Je Auge: Höhenwinkel des oberen Lidrands offen und geschlossen (aus dem Formziel-Versatz)."""
    me = h.data
    disp = me.attributes['blink'].data
    out = []
    for c, r in eyes:
        best = None
        for v in me.vertices:
            if (v.co - c).length < r * 1.9 and v.co.y < c.y:
                d = Vector(disp[v.index].vector)
                if best is None or d.length > best[1].length:
                    best = (v.co.copy(), d)
        if best is None or best[1].length < 1e-5:
            out.append((math.radians(28), math.radians(-12)))
            continue
        el = lambda p: math.atan2(p.z - c.z, -(p.y - c.y))
        out.append((el(best[0]), el(best[0] + best[1])))
    return out


def make_lashes(rig, eyes, rims):
    """Feine dunkelbraune Wimpernlinie am oberen Lid, mit eigenem Formziel „blink“:
    sie geht beim Blinzeln mit dem Lid nach unten, es bleibt keine Lücke."""
    bm = bmesh.new()
    keys = []
    for (c, r), (e_open, e_shut) in zip(eyes, rims):
        sx = 1 if c.x > 0 else -1
        out = Vector((0.12 * sx, -1, 0.04)).normalized()
        side = Vector((sx, 0, 0))                                        # zur Außenseite
        side = (side - out * side.dot(out)).normalized()
        up = out.cross(side).normalized()
        if up.z < 0:
            up = -up
        n = 9
        def arc(e0):
            pts, nrm = [], []
            for i in range(n):
                t = i / (n - 1)                              # innen → außen
                az = math.radians(-58 + 118 * t)
                el = e0 * (0.55 + 0.45 * math.cos(math.radians(-58 + 118 * t) * 0.9)) + math.radians(4)
                d = (out * math.cos(az) + side * math.sin(az)) * math.cos(el) + up * math.sin(el)
                rr = r * (1.06 + 0.03 * t)
                p = c + d * rr
                if t > 0.8:                                  # kleiner Schwung nach außen oben
                    p += up * r * 0.25 * (t - 0.8) / 0.2 + side * r * 0.1 * (t - 0.8) / 0.2
                pts.append(p); nrm.append(d)
            return pts, nrm
        po, no = arc(e_open)
        ps, _ = arc(e_shut)
        wid = [r * (0.10 + 0.12 * math.sin(math.pi * min(1, i / (n - 1) * 1.15))) for i in range(n)]
        wid[0] *= 0.5; wid[-1] = 0
        before = len(bm.verts)
        tube(bm, po, wid, no, thick=0.55, ring=4)
        bm.verts.ensure_lookup_table()
        # Formziel: dieselbe Röhre an der geschlossenen Lidlinie (Ringe in gleicher Reihenfolge)
        for vi in range(before, len(bm.verts)):
            v = bm.verts[vi]
            j = min(range(n), key=lambda k: (v.co - po[k]).length)
            keys.append(v.co + (ps[j] - po[j]))
    me = bpy.data.meshes.new('lashes')
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('lashes', me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat('lash'))
    ob.shape_key_add(name='Basis')
    k = ob.shape_key_add(name='blink')
    for i, co in enumerate(keys):
        k.data[i].co = co
    k.value = 0.0
    skin_to(ob, rig, [{P + 'Head': 1.0}] * len(me.vertices))
    return ob


def blink_key(h, strength=1.0):
    """Formziele (Basis, „blink“ = Lider zu, dann Ausdrücke/Gesichtsformen) aus den gemerkten Versätzen."""
    h.shape_key_add(name='Basis')
    for name in MORPHS:
        if name not in h.data.attributes:
            continue
        att = h.data.attributes[name]
        k = h.shape_key_add(name=name)
        st = strength if name == 'blink' else 1.0
        for i, v in enumerate(h.data.vertices):
            k.data[i].co = v.co + Vector(att.data[i].vector) * st
        k.value = 0.0
        h.data.attributes.remove(att)


def pad_keys(ob, deltas=None):
    """Alle Formziele aus MORPH_KEYS in fester Reihenfolge anlegen (fehlende ohne Versatz).
    Teile mit Formzielen fasst das Spiel zu einem Mesh zusammen: dafür müssen Namen und Reihenfolge gleich sein.
    deltas: {Name: [Vector je Vertex]} für Formziele, die hier neu entstehen."""
    deltas = deltas or {}
    if not ob.data.shape_keys:
        ob.shape_key_add(name='Basis')
    have = ob.data.shape_keys.key_blocks
    base = [v.co.copy() for v in ob.data.vertices]
    for name in MORPH_KEYS:
        if name in have:
            continue
        k = ob.shape_key_add(name=name, from_mix=False)
        d = deltas.get(name)
        for i, co in enumerate(base):
            k.data[i].co = co + (d[i] if d else Vector())
        k.value = 0.0
    order = [k.name for k in ob.data.shape_keys.key_blocks][1:]
    assert order == MORPH_KEYS, (ob.name, order)


def follow_keys(ob, body, names, reach=0.05):
    """Formziele des Körpers auf ein anliegendes Teil übertragen (Brauen, Bart, Haar):
    je Vertex der gewichtete Versatz der nächsten Körperpunkte, mit Abstand auslaufend."""
    from mathutils.kdtree import KDTree
    kb = body.data.shape_keys.key_blocks
    bv = body.data.vertices
    kd = KDTree(len(bv))
    for v in bv:
        kd.insert(v.co, v.index)
    kd.balance()
    out = {n: [] for n in names if n in kb}
    for v in ob.data.vertices:
        near = kd.find_n(v.co, 4)
        ws = [(1.0 / max(dist, 1e-4), i) for _, i, dist in near]
        tot = sum(w for w, _ in ws)
        fall = max(0.0, 1.0 - max(0.0, near[0][2] - 0.01) / reach)
        for n in out:
            dd = sum(((kb[n].data[i].co - bv[i].co) * w for w, i in ws), Vector()) / tot
            out[n].append(dd * fall)
    return out


def paint_zones(h, rig):
    """Materialzonen nach Knochen und Höhe: Haut, Hemd, Hose, Gürtel, Schuhe, Lippen."""
    zh = zone_heights(rig)
    waist, boot = zh['waist'], zh['boot']
    names = ['skin', 'cloth', 'pants', 'belt', 'shoes', 'lips', 'hair']
    h.data.materials.clear()
    for n in names:
        h.data.materials.append(mat(n))
    W = weights_of(h)
    vs = h.data.vertices
    for p in h.data.polygons:
        tot = {}
        for i in p.vertices:
            for k, v in W[i].items():
                tot[k] = tot.get(k, 0) + v
        z = p.center.z
        bone_w = {k: v for k, v in tot.items() if k.startswith(P)}
        dom = max(bone_w, key=bone_w.get)[len(P):] if bone_w else 'Hips'
        n = len(p.vertices)
        if tot.get('lips', 0) / n > 0.5:
            z_mat = 'lips'
        elif tot.get('scalp', 0) / n > 0.5:
            z_mat = 'hair'
        elif dom in ('Head', 'Neck') or 'Hand' in dom:
            z_mat = 'skin'
        elif 'Foot' in dom or 'Toe' in dom or z < boot:
            z_mat = 'shoes'
        elif z < waist:
            z_mat = 'pants'
        else:
            z_mat = 'cloth'
        p.material_index = names.index(z_mat)


# ---------------------------------------------------------------------------
#  Kleidungsbänder: Gürtel mit Schnalle und Tasche, Manschetten, Stiefelschäfte,
#  Kragen. Sie verdecken die Zonengrenzen und geben der Silhouette Halt.
# ---------------------------------------------------------------------------
def part_bvh(body, names, W=None):
    W = W or weights_of(body)
    bm = bmesh.new(); bm.from_mesh(body.data)
    keep = {i for i, w in enumerate(W) if sum(w.get(n, 0) for n in names) > 0.5}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.index in keep for v in f.verts)], context='FACES')
    return BVHTree.FromBMesh(bm)


def band(bm, bvh, c, axis, width, offset=0.006, thick=0.012, segs=18, mat_index=0, fallback=0.05):
    """Ring um die Körperoberfläche (Strahlen von außen zur Achse)."""
    axis = axis.normalized()
    u = axis.orthogonal().normalized(); v = axis.cross(u)
    if abs(axis.z) > 0.7:                       # senkrecht: u zeigt nach vorne (−Y)
        u = Vector((0, -1, 0)); u = (u - axis * u.dot(axis)).normalized(); v = axis.cross(u)
    rings = []
    for k in (-0.5, 0.5):
        cc = c + axis * width * k
        inner, outer = [], []
        for j in range(segs):
            a = 2 * math.pi * j / segs
            d = u * math.cos(a) + v * math.sin(a)
            hit = bvh.ray_cast(cc + d * 0.4, -d, 0.45)
            p = hit[0] if hit[0] is not None else cc + d * fallback
            p = p + d * offset
            inner.append(bm.verts.new(p))
            outer.append(bm.verts.new(p + d * thick))
        rings.append((inner, outer))
    (i0, o0), (i1, o1) = rings
    faces = []
    for j in range(segs):
        n = (j + 1) % segs
        faces += [bm.faces.new((o0[j], o0[n], o1[n], o1[j])),       # außen
                  bm.faces.new((i1[j], i1[n], i0[n], i0[j])),       # innen
                  bm.faces.new((i0[j], i0[n], o0[n], o0[j])),       # unten
                  bm.faces.new((o1[j], o1[n], i1[n], i1[j]))]       # oben
    for f in faces:
        f.material_index = mat_index
        f.smooth = True
    return rings


def box(bm, center, size, rot=None, mat_index=0, bevel=0.0):
    r = bmesh.ops.create_cube(bm, size=1.0)
    vs = r['verts']
    for v in vs:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if rot:
            v.co = rot @ v.co
        v.co += center
    faces = list({f for v in vs for f in v.link_faces})
    if bevel:
        edges = list({e for v in vs for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect='EDGES')
        faces = list({f for f in bm.faces if any(v in vs for v in f.verts)})
    for f in bm.faces:
        if f.material_index == 0 and any(v in vs for v in f.verts):
            f.material_index = mat_index
    return vs


def skin_from_body(ob, body, rig, W=None):
    """Gewichte jedes Vertex vom nächsten Körper-Vertex übernehmen."""
    from mathutils.kdtree import KDTree
    W = W or weights_of(body)
    kd = KDTree(len(body.data.vertices))
    for v in body.data.vertices:
        kd.insert(v.co, v.index)
    kd.balance()
    ws = []
    for v in ob.data.vertices:
        _, i, _ = kd.find(v.co)
        w = sorted(((k, a) for k, a in W[i].items() if k.startswith(P)), key=lambda x: -x[1])[:4]
        t = sum(a for _, a in w) or 1
        ws.append({k: a / t for k, a in w})
    skin_to(ob, rig, ws)


def zone_heights(rig):
    b = rig.data.bones
    return dict(waist=b[P + 'Spine'].head_local.z + 0.02,
                boot=b[P + 'LeftFoot'].head_local.z + (b[P + 'LeftLeg'].head_local.z - b[P + 'LeftFoot'].head_local.z) * 0.38)


def make_outfit(body, rig):
    W = weights_of(body)
    b = rig.data.bones
    zh = zone_heights(rig)
    names = ['belt', 'buckle', 'cloth', 'shoes']
    bm = bmesh.new()
    # Gürtel
    hips = [P + 'Hips', P + 'Spine', P + 'LeftUpLeg', P + 'RightUpLeg']
    ys = [v.co.y for v in body.data.vertices if abs(v.co.z - zh['waist']) < 0.02 and abs(v.co.x) < 0.2]
    c = Vector((0, (min(ys) + max(ys)) / 2, zh['waist']))
    band(bm, part_bvh(body, hips, W), c, Vector((0, 0, 1)), 0.05, offset=0.004, thick=0.012, segs=20, mat_index=0)
    front = min(ys) - 0.012
    box(bm, Vector((0, front - 0.006, zh['waist'])), (0.055, 0.012, 0.05), mat_index=1, bevel=0.006)
    box(bm, Vector((0, front - 0.011, zh['waist'])), (0.03, 0.006, 0.026), mat_index=0)
    rot = Matrix.Rotation(D(-30), 3, 'Z')
    box(bm, Vector((-0.15, (min(ys) + max(ys)) / 2 - 0.035, zh['waist'] - 0.06)), (0.075, 0.045, 0.085),
        rot=rot, mat_index=0, bevel=0.012)
    # Manschetten am Handgelenk
    for s_ in ('Left', 'Right'):
        fa = b[P + s_ + 'ForeArm']
        axis = fa.tail_local - fa.head_local
        c = fa.tail_local - axis.normalized() * 0.03
        band(bm, part_bvh(body, [P + s_ + 'ForeArm', P + s_ + 'Hand'], W), c, axis, 0.045,
             offset=0.003, thick=0.01, segs=14, mat_index=2)
    # Stiefelschäfte
    for s_ in ('Left', 'Right'):
        lg = b[P + s_ + 'Leg']
        t = (zh['boot'] - lg.head_local.z) / (lg.tail_local.z - lg.head_local.z)
        c = lg.head_local.lerp(lg.tail_local, t)
        band(bm, part_bvh(body, [P + s_ + 'Leg', P + s_ + 'Foot'], W), c, Vector((0, 0.15, 1)), 0.05,
             offset=0.004, thick=0.012, segs=16, mat_index=3)
    # Kragen
    nk = b[P + 'Neck']
    c = nk.head_local + (nk.tail_local - nk.head_local) * 0.05
    band(bm, part_bvh(body, [P + 'Neck', P + 'Spine2'], W), c, nk.tail_local - nk.head_local, 0.03,
         offset=0.004, thick=0.012, segs=18, mat_index=2)
    me = bpy.data.meshes.new('outfit')
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('outfit', me)
    bpy.context.scene.collection.objects.link(ob)
    for n in names:
        me.materials.append(mat(n))
    skin_from_body(ob, body, rig, W)
    return ob


# ---------------------------------------------------------------------------
#  Gesicht: Augen (mit Lid zum Blinzeln), Brauen
# ---------------------------------------------------------------------------
def skin_to(obj, rig, weights):
    """weights: Liste je Vertex von {Knochen: Gewicht}"""
    extra = {}   # Schlüssel mit „_“ sind keine Knochen, sondern eigene Attribute je Punkt
    for i, w in enumerate(weights):
        for n, a in w.items():
            if n.startswith('_'):
                extra.setdefault(n, [0.0] * len(weights))[i] = a
                continue
            g = obj.vertex_groups.get(n) or obj.vertex_groups.new(name=n)
            g.add([i], a, 'REPLACE')
    # „_sway“: wie stark ein Punkt nachschwingt (Umhang, Robe, Tasche); „_card“/„_cardt“: Haar-Strähnenebene
    # (quer 1..2, längs 0..1) – das Spiel liest sie unter diesen Namen
    for n, vals in extra.items():
        if any(vals) and len(vals) == len(obj.data.vertices):
            at = obj.data.attributes.new(n, 'FLOAT', 'POINT')
            at.data.foreach_set('value', vals)
    obj.parent = rig
    md = obj.modifiers.new('rig', 'ARMATURE'); md.object = rig


def make_eyes(rig, eyes, look):
    """Augapfel als Kugel: Weiß, Iris, Pupille und Glanzpunkt in einem Netz.
    Die Lider gehören zum Körper (Formziel „blink“ am Körper)."""
    bm = bmesh.new()
    fwd = Vector((0, -1, 0))
    iris_a, pupil_a = math.radians(look.get('iris', 31)), math.radians(look.get('pupil', 15))
    for c, r in eyes:
        r *= look.get('eye_r', 0.96)
        out = Vector((0.12 if c.x > 0 else -0.12, -1, 0.04)).normalized()   # leicht nach außen
        q = fwd.rotation_difference(out)
        new = bmesh.ops.create_uvsphere(bm, u_segments=look.get('seg', 16), v_segments=look.get('seg', 16) * 5 // 8, radius=r)['verts']
        for v in new:
            v.co = c + q @ (Quaternion((1, 0, 0), math.pi / 2) @ v.co)     # Pol nach vorne
        for f in {f for v in new for f in v.link_faces}:
            ang = (f.calc_center_median() - c).angle(out)
            f.material_index = 2 if ang < pupil_a else 1 if ang < iris_a else 0
        gl = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r * 0.24)['verts']
        gp = c + q @ (Vector((0.30, -0.92, 0.36)).normalized() * r * 1.03)   # kleiner Glanzpunkt oben
        for v in gl:
            v.co = gp + v.co * Vector((1, 0.35, 1))
        for f in {f for v in gl for f in v.link_faces}:
            f.material_index = 3
    me = bpy.data.meshes.new('eyes')
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new('eyes', me)
    bpy.context.scene.collection.objects.link(ob)
    for n in ('eye_white', 'iris', 'pupil', 'eye_glint'):
        me.materials.append(mat(n))
    skin_to(ob, rig, [{P + 'Head': 1.0}] * len(me.vertices))
    return ob


def surface(obj, names=(P + 'Head', P + 'Neck')):
    """BVH der Kopfoberfläche (für Brauen und Haar)."""
    W = weights_of(obj)
    bm = bmesh.new(); bm.from_mesh(obj.data)
    keep = {i for i, w in enumerate(W) if sum(w.get(n, 0) for n in names) > 0.3}
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
    bm.normal_update()
    return BVHTree.FromBMesh(bm), bm


def tube(bm, pts, widths, normals, thick=0.45, ring=5, mat_index=0):
    """Abgeflachte Röhre entlang pts; Querschnitt flach zur Oberfläche (normals)."""
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = normals[i]
        s = t.cross(n).normalized()
        n = s.cross(t).normalized()
        w = widths[i]
        if w < 1e-5:
            rings.append([bm.verts.new(p)])
            continue
        rings.append([bm.verts.new(p + s * math.cos(a) * w + n * math.sin(a) * w * thick)
                      for a in (2 * math.pi * k / ring for k in range(ring))])
    faces = []
    for a, b in zip(rings, rings[1:]):
        if len(b) == 1:
            for k in range(len(a)):
                faces.append(bm.faces.new((a[k], a[(k + 1) % len(a)], b[0])))
        else:
            for k in range(len(a)):
                faces.append(bm.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k])))
    if len(rings[0]) > 1:
        faces.append(bm.faces.new(list(reversed(rings[0]))))
    for f in faces:
        f.material_index = mat_index
        f.smooth = True
    return faces


def make_brows(bvh, eyes, bm, look):
    for c, r in eyes:
        sx = 1 if c.x > 0 else -1
        pts, nrm, wid = [], [], []
        n = 7
        for i in range(n):
            t = i / (n - 1)                       # innen → außen
            x = c.x + sx * (-0.55 + 1.75 * t) * r
            z = c.z + r * (1.55 + 0.35 * math.sin(t * math.pi) - 0.25 * t) + look.get('brow_lift', 0) * r
            hit = bvh.ray_cast(Vector((x, c.y - 0.3, z)), Vector((0, 1, 0)))
            if hit[0] is None:
                continue
            pts.append(hit[0] + hit[1] * 0.004)
            nrm.append(hit[1])
            wid.append(r * 0.34 * (1.0 - 0.55 * t))
        wid[-1] = 0
        tube(bm, pts, wid, nrm, thick=0.5, ring=4)


# ---------------------------------------------------------------------------
#  Haar aus Strähnen-Büscheln
# ---------------------------------------------------------------------------
HAIR_DENSITY = 1.0   # Strähnen-Anzahl × (Breite ÷ Wurzel daraus)
HAIR_STEPS, HAIR_THICK = 7, 0.5   # Abschnitte je Strähne, Dicke (Anteil der Breite)
LAST_STRANDS = []   # Verlauf der zuletzt gebauten Strähnen (für Strähnenebenen in build_heroes.py)
HAIR_STYLES = {
    # Länge der Büschel (m), Scheitel-Seite, Pony, Länge hinten
    'kurz':   dict(n=30, length=0.12, width=0.046, fringe=0.05, back=0.11, lift=0.012, seed=3),
    'wuschel': dict(n=34, length=0.12, width=0.044, fringe=0.08, back=0.11, lift=0.020, seed=7, curl=0.5),
    'lang':   dict(n=36, length=0.16, width=0.046, fringe=0.06, back=0.30, lift=0.012, seed=5, side=0.03),
    'zopf':   dict(n=38, length=0.14, width=0.034, fringe=0.06, back=0.16, lift=0.010, seed=9, braid=True),
}


def make_hair(rig, bvh, head_bm, style, scalp_index):
    s = dict(HAIR_STYLES[style])
    # Dichte (Spielfiguren in hoher Stufe: mehr, feinere Strähnen)
    s['n'] = int(s['n'] * HAIR_DENSITY)
    s['width'] /= HAIR_DENSITY ** 0.5
    rnd = random.Random(s['seed'])
    bones = rig.data.bones
    hb = bones[P + 'Head']
    top = max((v.co for v in head_bm.verts), key=lambda c: c.z)
    crown = top + Vector((0, 0.05, -0.01))           # Wirbel etwas hinten
    dl = head_bm.verts.layers.deform.active
    # Wurzeln: Punkte der Kopfhaut (MakeHuman-Gruppe „scalp“)
    cand = [v for v in head_bm.verts if v[dl].get(scalp_index, 0) > 0.5]
    roots = []
    rnd.shuffle(cand)
    for v in cand:
        if all((v.co - r).length > s['width'] * 1.15 for r in roots):
            roots.append(v.co.copy())
        if len(roots) >= s['n']:
            break
    bm = bmesh.new()
    LAST_STRANDS.clear()
    for root in roots:
        d = root - crown
        d.z = 0
        if d.length < 1e-4:
            d = Vector((0, 1, 0))
        d.normalize()
        front = root.y < crown.y - 0.06
        L = s['length']
        if front:                                     # Pony: nach vorne, zur Seite gekämmt
            d = (Vector((0.6, -1, 0)) + d * 0.3).normalized()
            L = s['fringe'] + 0.03
        elif root.y > crown.y - 0.01:                 # hinten: länger nach unten
            L = s['back']
        L *= 0.85 + rnd.random() * 0.3
        steps = HAIR_STEPS
        p = root.copy()
        pts, nrm, wid = [], [], []
        for i in range(steps):
            t = i / (steps - 1)
            loc, n, _, _ = bvh.find_nearest(p)
            if loc is None:
                break
            off = s['lift'] * (0.6 + 0.8 * t) + 0.004
            below = p.z < hb.head_local.z + 0.02
            q = loc + n * off if not below else p
            pts.append(q); nrm.append(n if not below else (p - Vector((0, 0.02, p.z))).normalized())
            wid.append(s['width'] * (1 - t) ** 0.6 * (0.85 + rnd.random() * 0.3))
            # weiter: tangential und etwas nach unten (Schwerkraft)
            tang = d - n * d.dot(n)
            grav = Vector((0, 0, -1)) - n * (-n.z)
            d = (tang.normalized() * (1 - 0.35 * t) + grav * (0.25 + 0.6 * t)).normalized()
            if s.get('curl'):
                d = Quaternion(n, (rnd.random() - 0.5) * s['curl']) @ d
            p = q + d * (L / steps)
        if len(pts) > 2:
            LAST_STRANDS.append((list(pts), list(nrm), list(wid)))
            wid[-1] = 0
            tube(bm, pts, wid, nrm, thick=HAIR_THICK, ring=5)
    me = bpy.data.meshes.new('hair')
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('hair', me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat('hair'))
    skin_to(ob, rig, [{P + 'Head': 1.0}] * len(me.vertices))
    return ob


# ---------------------------------------------------------------------------
#  Animationen
#  Drehungen in WELT-Achsen (Figur schaut nach −Y):
#    X+  Gliedmaßen nach hinten / Rumpf nach vorne beugen
#    Y+  linker Arm (bei +X) nach unten,  Y−  rechter Arm nach unten
#    Z+  um die Hochachse nach links drehen
# ---------------------------------------------------------------------------
D = math.radians


def wq(pb, rx=0, ry=0, rz=0):
    inv = pb.bone.matrix_local.to_3x3().inverted()
    q = Quaternion()
    for axis, a in (((1, 0, 0), rx), ((0, 1, 0), ry), ((0, 0, 1), rz)):
        if a:
            q = Quaternion(inv @ Vector(axis), D(a)) @ q
    return q


# Grundhaltung: Arme aus der A-Pose locker nach unten, Ellbogen fast gestreckt
REST = {
    'LeftArm': (0, 30, 0), 'RightArm': (0, -30, 0),
    'LeftForeArm': (35, 0, 0), 'RightForeArm': (35, 0, 0),
    'LeftHand': (0, 0, 0), 'RightHand': (0, 0, 0),
    'curlL': (0.45, 0, 0), 'curlR': (0.45, 0, 0),      # Finger leicht gekrümmt
}

# Haltungen mit Waffe in der Hand (überschreiben Idle/Walk/Run → Idle_Sword …)
HOLDS = {
    'Sword': {'RightArm@': (-0.3, -0.25, -0.92), 'RightForeArm@': (-0.1, -0.85, -0.5), 'curlR': (0.55, 0, 0)},
    'Staff': {'RightArm@': (-0.22, -0.12, -0.97), 'RightForeArm@': (-0.08, -1, 0.0), 'curlR': (0.55, 0, 0)},
    'Bow':   {'LeftArm@': (0.25, -0.1, -0.96), 'LeftForeArm@': (0.12, -1, -0.15), 'curlL': (0.55, 0, 0)},
    # Zwei Einhandwaffen: beide Hände wie beim Schwert, links gespiegelt
    'Dual':  {'RightArm@': (-0.3, -0.25, -0.92), 'RightForeArm@': (-0.1, -0.85, -0.5), 'curlR': (0.55, 0, 0),
              'LeftArm@': (0.3, -0.25, -0.92), 'LeftForeArm@': (0.1, -0.85, -0.5), 'curlL': (0.55, 0, 0)},
}
FINGERS = ('Index', 'Middle', 'Ring', 'Pinky')


def mirror(d):
    """{'Arm': (rx,ry,rz)} → links + gespiegelt rechts"""
    out = {}
    for k, (x, y, z) in d.items():
        out['Left' + k] = (x, y, z)
        out['Right' + k] = (x, -y, -z)
    return out


def add(*ds):
    out = {}
    for d in ds:
        for k, v in d.items():
            if k == 'loc' or k.endswith('@'):
                out[k] = v
                continue
            a = out.get(k, (0, 0, 0))
            out[k] = (a[0] + v[0], a[1] + v[1], a[2] + v[2])
    return out


def mirror_pose(p):
    """Pose links ↔ rechts spiegeln (Figur schaut nach −Y, links = +X)."""
    out = {}
    for k, v in p.items():
        if k == 'loc':
            out[k] = (-v[0], v[1], v[2])
            continue
        at = k.endswith('@')
        n = k[:-1] if at else k
        if n.startswith('curl'):
            out['curl' + ('R' if n[-1] == 'L' else 'L')] = v
            continue
        n2 = 'Right' + n[4:] if n.startswith('Left') else 'Left' + n[5:] if n.startswith('Right') else n
        out[n2 + ('@' if at else '')] = (-v[0], v[1], v[2]) if at else (v[0], -v[1], -v[2])
    return out


def key(rig, frame, pose):
    """pose: {Knochen: (rx, ry, rz)} Drehung relativ zum Elternknochen (Welt-Achsen)
    oder {Knochen@: (x, y, z)} Zielrichtung des Knochens in Weltkoordinaten
    (Figur schaut nach −Y, ihre linke Seite ist +X)."""
    pose = add(REST, pose)
    # Fingerkrümmung: Achse quer über die Knöchel (Zeigefinger → kleiner Finger)
    curl_axis = {}
    for side in ('Left', 'Right'):
        bb = rig.data.bones
        k = (bb[P + side + 'HandPinky1'].head_local - bb[P + side + 'HandIndex1'].head_local).normalized()
        curl_axis[side] = (k, pose.get('curl' + side[0], (0, 0, 0))[0])
    delta = {}                                   # Welt-Drehung je Knochen gegenüber Ruhelage
    bones = sorted(rig.pose.bones, key=lambda b: len(b.parent_recursive))
    for pb in bones:
        n = pb.name[len(P):]
        Dp = delta.get(pb.parent.name, Quaternion()) if pb.parent else Quaternion()
        R = pb.bone.matrix_local.to_quaternion()
        if n + '@' in pose:
            rest_dir = (pb.bone.tail_local - pb.bone.head_local).normalized()
            now = Dp @ rest_dir
            Dq = now.rotation_difference(Vector(pose[n + '@']).normalized()) @ Dp
            A = Dp.inverted() @ Dq
        else:
            A = R @ wq(pb, *pose.get(n, (0, 0, 0))) @ R.inverted()
            side = 'Left' if n.startswith('Left') else 'Right'
            if any(n.startswith(side + 'Hand' + f) for f in FINGERS) and n[-1] in '123':
                ax, amt = curl_axis[side]
                A = Quaternion(ax if side == 'Left' else ax, D(75 * amt) * (1 if side == 'Left' else -1)) @ A
            elif n.startswith(side + 'HandThumb') and n[-1] in '23':
                ax, amt = curl_axis[side]
                A = Quaternion(ax, D(30 * amt) * (1 if side == 'Left' else -1)) @ A
            Dq = Dp @ A
        delta[pb.name] = Dq
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = R.inverted() @ A @ R
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        if n == 'Hips':
            loc = Vector(pose.get('loc', (0, 0, 0)))
            pb.location = pb.bone.matrix_local.to_3x3().inverted() @ loc
            pb.keyframe_insert('location', frame=frame)


def action(rig, name, frames, cyclic=True, holds=False):
    """Aktion aus (Bild, Pose)-Liste. holds=True: zusätzlich Varianten mit Waffe (Name_Sword …)"""
    if holds:
        for w, h in HOLDS.items():
            action(rig, name + '_' + w, [(f, add(p, h)) for f, p in frames], cyclic)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for f, pose in frames:
        key(rig, f, pose)
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, int(frames[0][0]), act)
    rig.animation_data.action = None


def cycle(n, fn, steps=8):
    """Schleife über n Bilder; fn(phase 0..1) → Pose. Letztes Bild = erstes."""
    fr = [(round(n * i / steps), fn(i / steps)) for i in range(steps)]
    fr.append((n, fn(0)))
    return fr


def animate(rig):
    s, c, pi = math.sin, math.cos, math.pi

    def idle(t):
        b = s(t * 2 * pi)
        return {'Spine1': (-1.5 * b, 0, 0), 'Spine2': (-1 * b, 0, 0), 'Neck': (1.5 * b, 0, 0),
                'Head': (0, 0, 2 * s(t * 2 * pi + 1)),
                **mirror({'Arm': (0, -2 * b, 0), 'ForeArm': (-4 - 2 * b, 0, 0)}),
                'loc': (0, 0, -0.004 * (1 - b))}
    action(rig, 'Idle', cycle(50, idle), holds=True)

    # Idle-Varianten (einmal abspielen, dann zurück zu Idle; das Spiel wählt sie zufällig):
    # umschauen, Schultern lockern/strecken, Gewicht verlagern
    def blend(keys):
        """[(Bild, Pose)] → Pose-Liste mit Idle-Grundbewegung darunter"""
        return [(f, add(idle(f / 50 % 1), p)) for f, p in keys]
    action(rig, 'IdleLook', blend([
        (0, {}), (14, {'Head': (0, 0, 28), 'Neck': (0, 0, 8), 'Spine2': (0, 0, 4)}),
        (30, {'Head': (-4, 0, 30), 'Neck': (0, 0, 9), 'Spine2': (0, 0, 4)}),
        (44, {'Head': (2, 0, -24), 'Neck': (0, 0, -8), 'Spine2': (0, 0, -4)}),
        (62, {'Head': (0, 0, -26), 'Neck': (0, 0, -8), 'Spine2': (0, 0, -4)}), (80, {})]), cyclic=False, holds=True)
    action(rig, 'IdleStretch', blend([
        (0, {}), (16, {'Spine1': (-5, 0, 0), 'Spine2': (-7, 0, 0), 'Head': (-14, 0, 0),
                       **mirror({'Shoulder': (0, -6, 0)})}),
        (30, {'Spine1': (-5, 0, 0), 'Spine2': (-8, 0, 0), 'Head': (-16, 8, 0), **mirror({'Shoulder': (0, -7, 0)})}),
        (44, {'Head': (4, -10, 0), 'Neck': (0, -6, 0)}), (58, {'Head': (4, 10, 0), 'Neck': (0, 6, 0)}), (72, {})]),
        cyclic=False, holds=True)
    action(rig, 'IdleShift', blend([
        (0, {}), (18, {'loc': (0.03, 0, -0.008), 'Spine': (0, 4, 0), 'Spine2': (0, -4, 0), 'Head': (0, -3, 0),
                       'RightUpLeg': (-8, 0, 0), 'RightLeg': (16, 0, 0), 'RightFoot': (-8, 0, 0)}),
        (50, {'loc': (0.03, 0, -0.008), 'Spine': (0, 4, 0), 'Spine2': (0, -4, 0), 'Head': (0, -3, 0),
              'RightUpLeg': (-8, 0, 0), 'RightLeg': (16, 0, 0), 'RightFoot': (-8, 0, 0)}), (70, {})]),
        cyclic=False, holds=True)

    # Schultern kreisen (erst rechts, dann links, Kopf neigt sich mit)
    action(rig, 'IdleShoulder', blend([
        (0, {}), (10, {'RightShoulder': (0, -20, -12), 'Head': (0, 10, 0), 'Spine2': (0, 3, 0)}),
        (20, {'RightShoulder': (-14, 10, 10), 'Head': (0, 8, 0)}), (30, {'RightShoulder': (10, 4, 14)}),
        (40, {'LeftShoulder': (0, 20, 12), 'Head': (0, -10, 0), 'Spine2': (0, -3, 0)}),
        (50, {'LeftShoulder': (-14, -10, -10), 'Head': (0, -8, 0)}), (60, {'LeftShoulder': (10, -4, -14)}),
        (72, {})]), cyclic=False, holds=True)

    # Zurechtrücken: ohne Waffe in der Hand die Armschiene/den Handschuh am linken Arm zurechtziehen,
    # mit Waffe die Waffe anheben, ansehen und im Handgelenk drehen (eigene Fassung je Haltung)
    def adjust(h):
        if h is None:
            reach = {'LeftArm@': (0.25, -0.4, -0.88), 'LeftForeArm@': (-0.4, -0.9, 0.12),
                     'RightArm@': (-0.2, -0.45, -0.87), 'RightForeArm@': (0.5, -0.84, 0.2),
                     'Head': (16, 0, 0), 'Spine2': (4, 0, 0)}
            tug = lambda a: add(reach, {'RightHand': (0, a, 0), 'LeftHand': (0, -a * 0.6, 0)})
            return [(0, {}), (14, reach), (22, tug(18)), (30, tug(-14)), (38, tug(14)), (48, reach), (62, {})]
        side = 'Left' if 'LeftArm@' in h and 'RightArm@' not in h else 'Right'
        sx = 1 if side == 'Left' else -1
        lift = {side + 'Arm@': (0.35 * sx, -0.45, -0.82), side + 'ForeArm@': (0.08 * sx, -0.72, 0.45),
                'Head': (14, 0, 12 * sx), 'Spine2': (3, 0, 0)}
        twist = lambda a: add(lift, {side + 'Hand': (0, a, 0)})
        return [(0, h), (14, add(h, lift)), (24, add(h, twist(28))), (34, add(h, twist(-20))), (44, add(h, lift)), (60, h)]
    for w, h in HOLDS.items():
        action(rig, 'IdleAdjust_' + w, blend(adjust(h)), cyclic=False)
    action(rig, 'IdleAdjust', blend(adjust(None)), cyclic=False)

    def walk(t, amp=1.0, run=False):
        a = s(t * 2 * pi)
        kl = max(0, s(t * 2 * pi + pi * 0.5)) ** 1.2
        kr = max(0, s(t * 2 * pi + pi * 1.5)) ** 1.2
        lean = 12 if run else 3
        elbow = -65 if run else -18
        return {
            'Hips': (0, 0, 6 * a * amp), 'Spine': (lean * 0.5, 0, 0), 'Spine1': (lean * 0.5, 0, -8 * a * amp),
            'Spine2': (0, 0, -4 * a * amp), 'Neck': (-lean * 0.6, 0, 3 * a),
            'LeftUpLeg': (-28 * a * amp - (8 if run else 0), 0, 0), 'RightUpLeg': (28 * a * amp - (8 if run else 0), 0, 0),
            'LeftLeg': (55 * kl * amp + (10 if run else 4), 0, 0), 'RightLeg': (55 * kr * amp + (10 if run else 4), 0, 0),
            'LeftFoot': (-12 * a * amp, 0, 0), 'RightFoot': (12 * a * amp, 0, 0),
            'LeftArm': (26 * a * amp, 0, 0), 'RightArm': (-26 * a * amp, 0, 0),
            'LeftForeArm': (elbow - 10 * max(0, -a), 0, 0), 'RightForeArm': (elbow - 10 * max(0, a), 0, 0),
            'loc': (0, 0, (0.035 if run else 0.018) * (abs(c(t * 2 * pi)) - 0.6) - (0.06 if run else 0.0)),
        }
    action(rig, 'Walk', cycle(26, walk), holds=True)
    action(rig, 'Run', cycle(16, lambda t: walk(t, 1.35, True)), holds=True)

    # Schwerthieb: über die rechte Schulter ausholen, schräg nach vorne unten schlagen
    # (rechte Seite = −X; Richtungen in Weltkoordinaten)
    ready = {'RightArm@': (-0.35, -0.35, -0.85), 'RightForeArm@': (-0.05, -1, -0.35), 'Spine1': (0, 0, 6)}
    wind = {'RightArm@': (-0.55, 0.25, 0.8), 'RightForeArm@': (0.25, 0.6, 0.75),
            'Spine1': (-6, 0, 30), 'Spine2': (0, 0, 10), 'LeftArm@': (0.5, -0.7, -0.4), 'LeftForeArm@': (0.1, -1, 0.1),
            'LeftUpLeg': (-10, 0, 0), 'RightUpLeg': (8, 0, 0)}
    hit = {'RightArm@': (0.1, -1, -0.25), 'RightForeArm@': (0.45, -1, -0.55),
           'Spine1': (14, 0, -32), 'Spine2': (6, 0, -12), 'LeftArm@': (0.6, 0.3, -0.8), 'LeftForeArm@': (0.3, -0.3, -1),
           'LeftUpLeg': (-22, 0, 0), 'LeftLeg': (20, 0, 0), 'RightUpLeg': (14, 0, 0), 'loc': (0, 0, -0.04)}
    action(rig, 'Attack_Sword', [(0, ready), (6, wind), (9, hit), (13, hit), (20, ready)], cyclic=False)

    # Zwei Waffen: rechts und links abwechselnd zuschlagen, die andere Klinge bleibt bereit
    left_ready = {k: v for k, v in HOLDS['Dual'].items() if k.startswith(('Left', 'curlL'))}
    hit_r = {k: v for k, v in hit.items() if not k.startswith('Left')}
    wind_r = {k: v for k, v in wind.items() if not k.startswith('Left')}
    dual_r = [(0, add(ready, left_ready)), (5, add(wind_r, left_ready)), (8, add(hit_r, left_ready)),
              (11, add(hit_r, left_ready)), (17, add(ready, left_ready))]
    action(rig, 'Attack_Dual_R', dual_r, cyclic=False)
    action(rig, 'Attack_Dual_L', [(f, mirror_pose(p)) for f, p in dual_r], cyclic=False)

    # Wirbelschlag mit zwei Klingen: beide Arme weit zur Seite, Klingen waagerecht (das Spiel dreht die Figur)
    spread = {'RightArm@': (-1, -0.25, 0.05), 'RightForeArm@': (-0.85, -0.5, 0.05), 'curlR': (0.55, 0, 0),
              'LeftArm@': (1, -0.25, 0.05), 'LeftForeArm@': (0.85, -0.5, 0.05), 'curlL': (0.55, 0, 0),
              'Spine1': (8, 0, 0), 'LeftUpLeg': (-14, 0, 6), 'RightUpLeg': (-14, 0, -6),
              'LeftLeg': (24, 0, 0), 'RightLeg': (24, 0, 0), 'loc': (0, 0, -0.07)}
    action(rig, 'Spin_Dual', [(0, HOLDS['Dual']), (4, spread), (16, spread), (20, HOLDS['Dual'])], cyclic=False)

    # Blocken: Schildarm (links) kurz vor die Brust reißen, Oberkörper weicht leicht zurück
    guard = {'LeftArm@': (0.45, -0.85, 0.05), 'LeftForeArm@': (-0.75, -0.55, 0.25), 'curlL': (0.55, 0, 0),
             'Spine1': (-8, 0, -10), 'Spine2': (-4, 0, 0), 'Head': (-6, 0, 0),
             'LeftUpLeg': (-10, 0, 0), 'RightUpLeg': (10, 0, 0), 'loc': (0, 0.03, -0.03)}
    action(rig, 'Block', [(0, {}), (3, guard), (9, guard), (14, {})], cyclic=False)

    # Bogen: linke Schulter zum Ziel, linker Arm gestreckt, rechte Hand zieht zur Wange
    aim = {'LeftArm@': (0.12, -1, 0.08), 'LeftForeArm@': (0.08, -1, 0.1), 'Spine1': (0, 0, -22),
           'Neck': (0, 0, 14), 'Head': (0, 0, 8), 'LeftUpLeg': (-8, 0, 0), 'RightUpLeg': (8, 0, 0)}
    nock = add(aim, {'RightArm@': (-0.2, -1, 0.0), 'RightForeArm@': (0.3, -1, 0.1)})
    draw = add(aim, {'RightArm@': (-0.85, 0.5, 0.15), 'RightForeArm@': (0.75, -0.65, 0.15)})
    loose = add(aim, {'RightArm@': (-0.75, 0.6, 0.3), 'RightForeArm@': (-0.5, 0.6, 0.5)})
    # Attack_Bow: neu in animate_combat()

    # Stab: mit beiden Händen hochreißen und nach vorne stoßen
    raise_ = {'RightArm@': (-0.25, -0.45, 1), 'RightForeArm@': (0.25, -0.5, 1), 'LeftArm@': (0.3, -0.6, 0.6),
              'LeftForeArm@': (-0.2, -0.6, 0.8), 'Spine1': (-10, 0, 0), 'Spine2': (-5, 0, 0)}
    slam = {'RightArm@': (-0.2, -1, -0.15), 'RightForeArm@': (0.1, -1, -0.3), 'LeftArm@': (0.25, -1, -0.35),
            'LeftForeArm@': (-0.1, -1, -0.15), 'Spine1': (16, 0, 0), 'Spine2': (8, 0, 0),
            'LeftUpLeg': (-25, 0, 0), 'LeftLeg': (22, 0, 0), 'RightUpLeg': (12, 0, 0), 'loc': (0, 0, -0.05)}
    # Attack_Staff: neu in animate_combat()

    # Zauber: Hände vor der Brust sammeln, dann nach vorne öffnen
    def both(arm, fore, extra=None):
        d = {'LeftArm@': arm, 'LeftForeArm@': fore,
             'RightArm@': (-arm[0], arm[1], arm[2]), 'RightForeArm@': (-fore[0], fore[1], fore[2])}
        return {**d, **(extra or {})}
    gather = both((0.35, -0.45, -0.8), (-0.6, -0.75, 0.25), {'Spine1': (-6, 0, 0)})
    push = both((0.28, -1, 0.05), (0.12, -1, 0.12), {'LeftHand': (-40, 0, 0), 'RightHand': (-40, 0, 0),
                                                  'Spine1': (10, 0, 0), 'Spine2': (4, 0, 0), 'loc': (0, 0, -0.02)})
    action(rig, 'Cast', [(0, {}), (7, gather), (11, push), (16, push), (24, {})], cyclic=False)

    # Ausweichen: schneller, kraftvoller Schritt in vier Richtungen (auf der Stelle; das Spiel
    # bewegt die Figur). Ablauf: kurz einsinken → tief in die Richtung lehnen und abstoßen →
    # flach durch die Luft, Beine leicht angewinkelt → abfangen → aufrichten.
    # Bild 0–6 ≈ eigentlicher Ausweichschritt (0,24 s), 6–10 = Abfangen.
    def dodge(launch, air, land, extra_air=None):
        crouch = {**mirror({'UpLeg': (-14, 0, 0), 'Leg': (26, 0, 0)}), 'loc': (0, 0, -0.06)}
        return [(0, {}), (1, crouch), (3, launch), (5, add(air, extra_air or {})), (7, land), (10, {})]

    # vorwärts: Oberkörper weit nach vorn, Arme schwingen nach hinten, vorderes Bein greift aus
    arms_back = {'LeftArm@': (0.35, 0.55, -0.75), 'LeftForeArm@': (0.25, 0.8, -0.5),
                 'RightArm@': (-0.35, 0.55, -0.75), 'RightForeArm@': (-0.25, 0.8, -0.5)}
    f_launch = add(arms_back, {'Hips': (14, 0, 0), 'Spine': (24, 0, 0), 'Spine1': (14, 0, 0), 'Neck': (-24, 0, 0), 'Head': (-10, 0, 0),
                    'LeftUpLeg': (-62, 0, 0), 'LeftLeg': (58, 0, 0), 'RightUpLeg': (32, 0, 0), 'RightLeg': (22, 0, 0),
                    'RightFoot': (30, 0, 0), 'loc': (0, -0.08, -0.16)})
    f_air = add(arms_back, {'Hips': (12, 0, 0), 'Spine': (20, 0, 0), 'Spine1': (10, 0, 0), 'Neck': (-20, 0, 0), 'Head': (-8, 0, 0),
                 'LeftUpLeg': (-48, 0, 0), 'LeftLeg': (62, 0, 0), 'RightUpLeg': (18, 0, 0), 'RightLeg': (55, 0, 0),
                 'loc': (0, -0.05, -0.08)})
    f_land = {'Hips': (6, 0, 0), 'Spine': (16, 0, 0), 'Spine1': (6, 0, 0), 'Neck': (-12, 0, 0),
              'LeftArm@': (0.45, -0.45, -0.75), 'LeftForeArm@': (0.25, -0.8, -0.4),
              'RightArm@': (-0.45, -0.2, -0.85), 'RightForeArm@': (-0.25, -0.6, -0.6),
              'LeftUpLeg': (-50, 0, 0), 'LeftLeg': (70, 0, 0), 'RightUpLeg': (10, 0, 0), 'RightLeg': (48, 0, 0),
              'LeftFoot': (-12, 0, 0), 'loc': (0, -0.03, -0.2)}
    action(rig, 'Dodge_F', dodge(f_launch, f_air, f_land), cyclic=False)

    # rückwärts: kleiner Satz nach hinten, Oberkörper zurück, Arme nach vorn zum Ausgleich
    arms_fwd = {'LeftArm@': (0.4, -0.75, -0.45), 'LeftForeArm@': (0.2, -0.95, -0.05),
                'RightArm@': (-0.4, -0.75, -0.45), 'RightForeArm@': (-0.2, -0.95, -0.05)}
    b_launch = add(arms_fwd, {'Hips': (-10, 0, 0), 'Spine': (-12, 0, 0), 'Spine1': (-6, 0, 0), 'Neck': (14, 0, 0),
                    'LeftUpLeg': (-30, 0, 0), 'LeftLeg': (30, 0, 0), 'RightUpLeg': (-6, 0, 0), 'RightLeg': (44, 0, 0),
                    'loc': (0, 0.06, -0.1)})
    b_air = add(arms_fwd, {'Hips': (-8, 0, 0), 'Spine': (-8, 0, 0), 'Spine1': (-4, 0, 0), 'Neck': (10, 0, 0),
                 'LeftUpLeg': (-34, 0, 0), 'LeftLeg': (48, 0, 0), 'RightUpLeg': (-18, 0, 0), 'RightLeg': (58, 0, 0),
                 'loc': (0, 0.04, -0.02)})
    b_land = {'Spine': (16, 0, 0), 'Spine1': (8, 0, 0), 'Neck': (-10, 0, 0),
              **mirror({'Arm': (-10, -16, 0), 'ForeArm': (-30, 0, 0)}),
              'LeftUpLeg': (-42, 0, 0), 'LeftLeg': (62, 0, 0), 'RightUpLeg': (-20, 0, 0), 'RightLeg': (66, 0, 0),
              'loc': (0, 0.03, -0.2)}
    action(rig, 'Dodge_B', dodge(b_launch, b_air, b_land), cyclic=False)

    # zur Seite (links = +X): tief zur Seite lehnen, äußeres Bein greift weit aus, das andere stößt ab
    l_launch = {'Hips': (6, 12, 0), 'Spine': (10, 16, 0), 'Spine1': (4, 10, 0), 'Neck': (0, -18, 0), 'Head': (0, -8, 0),
                'LeftArm@': (0.85, -0.25, -0.45), 'LeftForeArm@': (0.6, -0.6, -0.2),
                'RightArm@': (-0.55, 0.2, -0.8), 'RightForeArm@': (-0.3, -0.2, -0.9),
                'LeftUpLeg': (-30, -34, 0), 'LeftLeg': (44, 0, 0), 'RightUpLeg': (4, 24, 0), 'RightLeg': (12, 0, 0),
                'RightFoot': (0, 20, 0), 'loc': (0.08, 0, -0.17)}
    l_air = {'Hips': (4, 10, 0), 'Spine': (8, 12, 0), 'Spine1': (2, 6, 0), 'Neck': (0, -14, 0), 'Head': (0, -6, 0),
             'LeftArm@': (0.8, -0.3, -0.5), 'LeftForeArm@': (0.55, -0.6, -0.3),
             'RightArm@': (-0.6, 0.1, -0.8), 'RightForeArm@': (-0.35, -0.3, -0.85),
             'LeftUpLeg': (-34, -20, 0), 'LeftLeg': (56, 0, 0), 'RightUpLeg': (-12, 14, 0), 'RightLeg': (56, 0, 0),
             'loc': (0.05, 0, -0.07)}
    l_land = {'Spine': (12, -6, 0), 'Spine1': (6, -4, 0),
              'LeftArm@': (0.6, -0.4, -0.7), 'LeftForeArm@': (0.3, -0.7, -0.6),
              'RightArm@': (-0.45, -0.35, -0.8), 'RightForeArm@': (-0.25, -0.75, -0.55),
              'LeftUpLeg': (-40, -22, 0), 'LeftLeg': (66, 0, 0), 'RightUpLeg': (-16, 10, 0), 'RightLeg': (46, 0, 0),
              'loc': (0.04, 0, -0.2)}
    side = dodge(l_launch, l_air, l_land)
    action(rig, 'Dodge_L', side, cyclic=False)
    action(rig, 'Dodge_R', [(f, mirror_pose(p)) for f, p in side], cyclic=False)

    hitp = {'Spine1': (-14, 0, 6), 'Spine2': (-8, 0, 0), 'Head': (-12, 0, 0),
            **mirror({'Arm': (-20, -25, 0), 'ForeArm': (-30, 0, 0)}), 'loc': (0, 0.04, -0.02)}
    action(rig, 'Hit', [(0, {}), (3, hitp), (12, {})], cyclic=False)

    # Ohnmacht: in die Knie, nach hinten umkippen, liegen bleiben
    knees = {**mirror({'UpLeg': (-50, 0, 6), 'Leg': (85, 0, 0), 'Arm': (-10, -10, 0)}), 'Spine1': (14, 0, 0),
             'Head': (20, 0, 0), 'loc': (0, 0, -0.32)}
    lie = {'Hips': (-88, 0, 0), **mirror({'UpLeg': (-8, 0, 4), 'Leg': (10, 0, 0), 'Arm': (-10, -50, 0),
                                          'ForeArm': (-20, 0, 0)}),
           'Head': (0, 0, 25), 'loc': (0, 0.5, -0.78)}
    action(rig, 'Faint', [(0, {}), (10, knees), (20, add(lie, {'Hips': (10, 0, 0), 'loc': (0, -0.2, 0.3)})),
                          (26, lie), (40, lie)], cyclic=False)

    def wave(t):
        w = s(t * 2 * pi * 2)
        return {'RightArm@': (-0.9, -0.15, 0.55), 'RightForeArm@': (-0.25 + 0.35 * w, -0.15, 1),
                'Spine1': (0, 0, -4), 'Head': (6, 0, -8 + 3 * w)}
    action(rig, 'Wave', cycle(30, wave))

    def work(t):
        k = (0.5 - 0.5 * c(t * 2 * pi)) ** 1.6       # 0 = unten (Schlag), 1 = oben
        up, dn = Vector((-0.3, -0.35, 0.9)), Vector((-0.3, -0.6, -0.75))
        fu, fd = Vector((0.0, 0.4, 1)), Vector((-0.1, -1, -0.3))
        return {'RightArm@': tuple(dn.lerp(up, k)), 'RightForeArm@': tuple(fd.lerp(fu, k)),
                'Spine1': (14 - 18 * k, 0, 0), 'Spine2': (6 - 6 * k, 0, 0),
                'LeftArm@': (0.3, -0.6, -0.7), 'LeftForeArm@': (-0.2, -1, -0.1)}
    action(rig, 'Work', cycle(28, work))

    def cheer(t):
        j = abs(s(t * 2 * pi))
        return {'LeftArm@': (0.55, -0.1, 1), 'LeftForeArm@': (0.25 + 0.2 * j, -0.1, 1),
                'RightArm@': (-0.55, -0.1, 1), 'RightForeArm@': (-0.25 - 0.2 * j, -0.1, 1),
                'Spine1': (-8, 0, 0), 'Head': (-12, 0, 0), 'loc': (0, 0, 0.06 * j)}
    action(rig, 'Cheer', cycle(24, cheer))

    # Gesten im Gespräch (einmal abspielen, das Spiel blendet danach zurück zu Idle)
    # Nicken: zweimal deutlich mit dem Kopf, Oberkörper leicht mit
    action(rig, 'TalkNod', blend([
        (0, {}), (7, {'Head': (16, 0, 0), 'Neck': (5, 0, 0)}), (13, {'Head': (-5, 0, 0)}),
        (20, {'Head': (13, 0, 0), 'Neck': (4, 0, 0), 'Spine2': (2, 0, 0)}), (27, {'Head': (-3, 0, 0)}), (38, {})]),
        cyclic=False)
    # Lachen: Kopf in den Nacken, Hand auf den Bauch, Schultern hüpfen
    belly = {'LeftArm@': (0.3, -0.55, -0.78), 'LeftForeArm@': (-0.55, -0.82, 0.1), 'curlL': (0.3, 0, 0)}
    laugh = lambda j: add(belly, {'Spine1': (-6 - 3 * j, 0, 0), 'Spine2': (-4, 0, 0), 'Head': (-14 - 5 * j, 0, 0),
                                  **mirror({'Shoulder': (0, -5 * j, 0)}), 'RightArm': (0, -6 * j, 0),
                                  'loc': (0, 0, 0.01 * j)})
    action(rig, 'TalkLaugh', blend([(0, {}), (8, laugh(0)), (12, laugh(1)), (16, laugh(0)), (20, laugh(1)),
                                    (24, laugh(0)), (28, laugh(1)), (32, laugh(0)), (40, add(belly, {'Head': (-6, 0, 0)})),
                                    (52, {})]), cyclic=False)
    # Besorgt: Kopf geneigt und etwas gesenkt, Hände vor dem Bauch ineinander, Schultern hochgezogen
    worry = {'RightArm@': (-0.12, -0.45, -0.88), 'RightForeArm@': (0.75, -0.62, 0.15),
             'LeftArm@': (0.12, -0.45, -0.88), 'LeftForeArm@': (-0.75, -0.62, 0.15), 'curlL': (0.35, 0, 0),
             'curlR': (0.35, 0, 0), 'Head': (9, 9, 0), 'Neck': (4, 0, 0), 'Spine2': (3, 0, 0),
             **mirror({'Shoulder': (0, 5, 0)})}
    action(rig, 'TalkWorry', blend([(0, {}), (12, worry), (26, add(worry, {'Head': (2, -10, 0)})),
                                    (40, add(worry, {'Head': (-2, 4, 0)})), (54, worry), (68, {})]), cyclic=False)
    # Zeigen: rechter Arm weist nach vorne rechts in die Ferne, Kopf und Oberkörper drehen mit
    point = {'RightArm@': (-0.55, -0.82, 0.18), 'RightForeArm@': (-0.5, -0.85, 0.2), 'curlR': (0.0, 0, 0),
             'Spine1': (0, 0, -8), 'Spine2': (0, 0, -6), 'Head': (-3, 0, -18), 'Neck': (0, 0, -6)}
    action(rig, 'TalkPoint', blend([(0, {}), (10, point), (16, add(point, {'RightForeArm@': (-0.52, -0.83, 0.24)})),
                                    (34, point), (46, {})]), cyclic=False)
    animate_combat(rig)


# ---------------------------------------------------------------------------
#  Kampfanimationen mit Wucht (Zeiten aus src/data/attacks.js → ANIM_TIMING)
#  Jeder Schlag: Ausholen (Körper dreht weg, Gewicht nach hinten, Waffe hinter den Körper)
#  → sehr schneller Schlag (Hüfte → Schulter → Arm → Waffe) → Nachschwingen → zurück in die Haltung.
#  Posen bewusst übertrieben (Cartoon). Rumpf-Drehung rz: + = nach links, − = nach rechts.
# ---------------------------------------------------------------------------
def anim_timing():
    import json, re
    src = open(os.path.join(ROOT, 'src', 'data', 'attacks.js'), encoding='utf-8').read()
    block = re.search(r'ANIM_TIMING = (\{.*?\});', src, re.S).group(1)
    return json.loads(block)


def timeline(rig, name, keys, base=None):
    """keys: [(Abschnitt, Anteil, Pose)] mit Abschnitt in antic/strike/follow/recover und Anteil 0..1
    innerhalb des Abschnitts. Die letzte Pose liegt genau auf der Gesamtdauer."""
    T = TIMING[name]
    start = {'antic': 0, 'strike': T['antic'], 'follow': T['antic'] + T['strike'],
             'recover': T['antic'] + T['strike'] + T['follow']}
    total = sum(T[k] for k in ('antic', 'strike', 'follow', 'recover'))
    frames = []
    for sec, k, pose in keys:
        t = start[sec] + T[sec] * k if sec != 'end' else total
        f = round(t * FPS * 4) / 4
        frames.append((f, add(base or {}, pose)))
    frames[-1] = (round(total * FPS), frames[-1][1])
    action(rig, name, frames, cyclic=False)


TIMING = {}


def animate_combat(rig):
    TIMING.update(anim_timing())
    SW = HOLDS['Sword']
    stance = add(SW, {'Spine1': (4, 0, -6), 'LeftUpLeg': (-8, 0, 0), 'RightUpLeg': (6, 0, 0),
                      'LeftLeg': (8, 0, 0), 'RightLeg': (8, 0, 0), 'loc': (0, 0, -0.03)})
    free_l = {'LeftArm@': (0.4, -0.35, -0.85), 'LeftForeArm@': (0.25, -0.75, -0.6)}

    # --- Schlag 1: schräg von rechts oben nach links unten, kleiner Schritt ---
    s1_wind = {'Hips': (0, 0, -10), 'Spine': (-4, 0, -8), 'Spine1': (-8, 0, -24), 'Spine2': (-4, 0, -12), 'Neck': (4, 0, 14),
               'RightArm@': (-0.62, 0.3, 0.72), 'RightForeArm@': (-0.25, 0.55, 0.8), 'curlR': (0.6, 0, 0), 'RightHand': (-55, 0, 0),
               'LeftArm@': (0.5, -0.75, -0.3), 'LeftForeArm@': (0.25, -0.95, 0.15),
               'LeftUpLeg': (-12, 0, 0), 'LeftLeg': (10, 0, 0), 'RightUpLeg': (10, 0, 0), 'RightLeg': (16, 0, 0),
               'loc': (0, 0.04, -0.05)}
    s1_hit = {'Hips': (0, 0, 12), 'Spine': (6, 0, 8), 'Spine1': (14, 0, 26), 'Spine2': (6, 0, 12), 'Neck': (-8, 0, -16),
              'RightArm@': (0.4, -0.85, -0.32), 'RightForeArm@': (0.65, -0.5, -0.58), 'curlR': (0.6, 0, 0), 'RightHand': (60, 0, 0),
              'LeftArm@': (0.55, 0.35, -0.75), 'LeftForeArm@': (0.35, 0.6, -0.7),
              'LeftUpLeg': (-34, 0, 0), 'LeftLeg': (28, 0, 0), 'RightUpLeg': (16, 0, 0), 'RightLeg': (14, 0, 0),
              'loc': (0, -0.06, -0.09)}
    s1_over = add(s1_hit, {'Spine1': (4, 0, 10), 'Spine2': (2, 0, 4), 'loc': (0, -0.07, -0.1),
                           'RightArm@': (0.62, -0.42, -0.62), 'RightForeArm@': (0.78, -0.05, -0.62)})
    s1_settle = add(s1_over, {'Spine1': (-2, 0, -6), 'RightArm@': (0.5, -0.55, -0.6), 'RightForeArm@': (0.6, -0.35, -0.7)})
    sw1 = [('antic', 0, stance), ('antic', 0.55, add(s1_wind, {'Spine1': (0, 0, 6), 'loc': (0, 0.03, -0.04)})),
           ('antic', 1, s1_wind), ('strike', 1, s1_hit), ('follow', 0.5, s1_over), ('follow', 1, s1_settle),
           ('end', 1, stance)]

    # --- Schlag 2: waagerechter Rückhandschlag von links nach rechts, Hüfte dreht mit ---
    s2_wind = {'Hips': (0, 0, 16), 'Spine': (2, 0, 10), 'Spine1': (6, 0, 34), 'Spine2': (2, 0, 14), 'Neck': (-4, 0, -22),
               'RightArm@': (0.65, -0.62, 0.1), 'RightForeArm@': (0.75, 0.45, 0.2), 'curlR': (0.6, 0, 0), 'RightHand': (0, -70, 0),
               'LeftArm@': (0.62, 0.3, -0.7), 'LeftForeArm@': (0.3, 0.7, -0.6),
               'LeftUpLeg': (-20, 0, 0), 'LeftLeg': (22, 0, 0), 'RightUpLeg': (12, 0, 0), 'RightLeg': (14, 0, 0),
               'loc': (0, -0.02, -0.08)}
    s2_hit = {'Hips': (0, 0, -16), 'Spine': (4, 0, -10), 'Spine1': (10, 0, -32), 'Spine2': (4, 0, -14), 'Neck': (-6, 0, 24),
              'RightArm@': (-0.9, -0.42, 0.05), 'RightForeArm@': (-0.85, 0.3, 0.12), 'curlR': (0.6, 0, 0), 'RightHand': (0, -70, 0),
              'LeftArm@': (0.45, -0.8, -0.35), 'LeftForeArm@': (0.15, -0.95, 0.1),
              'LeftUpLeg': (-26, 0, 0), 'LeftLeg': (24, 0, 0), 'RightUpLeg': (18, 0, 0), 'RightLeg': (16, 0, 0),
              'loc': (0, -0.05, -0.1)}
    s2_over = add(s2_hit, {'Spine1': (2, 0, -10), 'Hips': (0, 0, -4),
                           'RightArm@': (-0.75, 0.45, 0.02), 'RightForeArm@': (-0.3, 0.9, 0.05)})
    sw2 = [('antic', 0, s1_settle), ('antic', 1, s2_wind), ('strike', 1, s2_hit), ('follow', 0.6, s2_over),
           ('follow', 1, add(s2_over, {'Spine1': (0, 0, 4)})), ('end', 1, stance)]

    # --- Schlag 3 (Abschluss): Überkopfschlag mit beiden Händen, tiefer Ausfallschritt ---
    up = {'RightArm@': (-0.22, 0.3, 0.93), 'RightForeArm@': (0.1, 0.72, 0.68), 'curlR': (0.6, 0, 0), 'RightHand': (-55, 0, 0), 'LeftHand': (-55, 0, 0),
          'LeftArm@': (0.22, 0.28, 0.93), 'LeftForeArm@': (-0.12, 0.72, 0.68), 'curlL': (0.6, 0, 0)}
    s3_dip = add(stance, {'Spine1': (10, 0, 0), 'loc': (0, 0, -0.1), 'LeftLeg': (18, 0, 0), 'RightLeg': (18, 0, 0)})
    s3_wind = add(up, {'Spine': (-8, 0, 0), 'Spine1': (-16, 0, -4), 'Spine2': (-8, 0, 0), 'Neck': (16, 0, 0),
                       'LeftUpLeg': (-16, 0, 0), 'LeftLeg': (6, 0, 0), 'RightUpLeg': (14, 0, 0), 'loc': (0, 0.05, 0.03)})
    down = {'RightArm@': (-0.12, -0.78, -0.6), 'RightForeArm@': (0.02, -0.5, -0.86), 'curlR': (0.6, 0, 0), 'RightHand': (60, 0, 0), 'LeftHand': (60, 0, 0),
            'LeftArm@': (0.12, -0.78, -0.6), 'LeftForeArm@': (-0.02, -0.5, -0.86), 'curlL': (0.6, 0, 0)}
    s3_hit = add(down, {'Spine': (10, 0, 0), 'Spine1': (30, 0, 2), 'Spine2': (12, 0, 0), 'Neck': (-22, 0, 0),
                        'LeftUpLeg': (-50, 0, 0), 'LeftLeg': (58, 0, 0), 'RightUpLeg': (24, 0, 0), 'RightLeg': (30, 0, 0),
                        'LeftFoot': (-10, 0, 0), 'loc': (0, -0.1, -0.24)})
    s3_over = add(s3_hit, {'Spine1': (6, 0, 0), 'loc': (0, -0.01, -0.04)})
    sw3 = [('antic', 0, stance), ('antic', 0.3, s3_dip), ('antic', 1, s3_wind), ('strike', 1, s3_hit),
           ('follow', 0.4, s3_over), ('follow', 1, s3_over),
           ('recover', 0.45, add(stance, {'Spine1': (12, 0, 0), 'loc': (0, -0.02, -0.12)})), ('end', 1, stance)]

    for n, keys in (('1', sw1), ('2', sw2), ('3', sw3)):
        timeline(rig, 'Combo_Sword_' + n, keys)

    # --- Mit Schild: Schild bleibt vor dem Körper; Abschluss mit Schildstoß ---
    guard = {'LeftArm@': (0.38, -0.8, -0.35), 'LeftForeArm@': (-0.82, -0.5, 0.22), 'curlL': (0.55, 0, 0)}
    sh_stance = add(stance, guard)
    def g(p):
        return add(p, guard)
    sh1 = [(a, b, g(p)) for a, b, p in sw1]
    sh2 = [(a, b, g(p)) for a, b, p in sw2]
    bash_in = add(stance, {'LeftArm@': (0.5, -0.2, -0.6), 'LeftForeArm@': (-0.3, -0.9, 0.3), 'Spine1': (-4, 0, 14),
                           'loc': (0, 0.03, -0.06)})
    bash_out = add(stance, {'LeftArm@': (0.18, -0.97, -0.05), 'LeftForeArm@': (-0.25, -0.95, 0.12),
                            'Spine': (6, 0, 0), 'Spine1': (12, 0, 22), 'Spine2': (4, 0, 10),
                            'RightArm@': (-0.55, 0.35, 0.55), 'RightForeArm@': (-0.2, 0.6, 0.75),
                            'LeftUpLeg': (-30, 0, 0), 'LeftLeg': (22, 0, 0), 'RightUpLeg': (14, 0, 0), 'loc': (0, -0.05, -0.08)})
    chop_wind = g({'Spine': (-4, 0, 0), 'Spine1': (-10, 0, -16), 'Spine2': (-6, 0, -6), 'Neck': (10, 0, 10),
                   'RightArm@': (-0.35, 0.25, 0.9), 'RightForeArm@': (0.05, 0.75, 0.66), 'curlR': (0.6, 0, 0), 'RightHand': (-55, 0, 0),
                   'LeftUpLeg': (-18, 0, 0), 'RightUpLeg': (12, 0, 0), 'loc': (0, 0.03, -0.02)})
    chop_hit = g({'Spine': (8, 0, 0), 'Spine1': (28, 0, 14), 'Spine2': (10, 0, 6), 'Neck': (-20, 0, -8),
                  'RightArm@': (-0.25, -0.82, -0.5), 'RightForeArm@': (-0.05, -0.55, -0.83), 'curlR': (0.6, 0, 0), 'RightHand': (60, 0, 0),
                  'LeftUpLeg': (-48, 0, 0), 'LeftLeg': (55, 0, 0), 'RightUpLeg': (22, 0, 0), 'RightLeg': (28, 0, 0),
                  'loc': (0, -0.09, -0.22)})
    sh3 = [('antic', 0, sh_stance), ('antic', 0.25, bash_in), ('antic', 0.5, bash_out), ('antic', 1, chop_wind),
           ('strike', 1, chop_hit), ('follow', 0.4, add(chop_hit, {'Spine1': (6, 0, 0), 'loc': (0, 0, -0.03)})),
           ('follow', 1, add(chop_hit, {'Spine1': (6, 0, 0), 'loc': (0, 0, -0.03)})),
           ('recover', 0.45, add(sh_stance, {'Spine1': (12, 0, 0), 'loc': (0, -0.02, -0.12)})), ('end', 1, sh_stance)]
    for n, keys in (('1', sh1), ('2', sh2), ('3', sh3)):
        timeline(rig, 'Combo_Shield_' + n, keys)

    # --- Zwei Waffen: R, L, R schnell, dann Kreuzschlag mit beiden Klingen ---
    DU = HOLDS['Dual']
    d_stance = add(stance, DU)
    left_ready = {k: v for k, v in DU.items() if k.startswith(('Left', 'curlL'))}
    right_only = lambda p: {k: v for k, v in p.items() if not k.startswith(('Left', 'curlL')) or k.startswith('LeftUpLeg')
                            or k.startswith('LeftLeg') or k.startswith('LeftFoot')}
    du1 = [('antic', 0, d_stance), ('antic', 1, add(right_only(s1_wind), left_ready)),
           ('strike', 1, add(right_only(s1_hit), left_ready)), ('follow', 1, add(right_only(s1_over), left_ready)),
           ('end', 1, d_stance)]
    du2 = [(a, b, mirror_pose(p)) for a, b, p in du1]
    du2[0] = ('antic', 0, add(right_only(s1_over), left_ready))
    du3 = [('antic', 0, mirror_pose(add(right_only(s1_over), left_ready))), ('antic', 1, add(right_only(s2_wind), left_ready)),
           ('strike', 1, add(right_only(s2_hit), left_ready)), ('follow', 1, add(right_only(s2_over), left_ready)),
           ('end', 1, d_stance)]
    x_wind = {'RightArm@': (-0.72, 0.15, 0.68), 'RightForeArm@': (-0.35, 0.45, 0.82), 'curlR': (0.6, 0, 0), 'RightHand': (-50, 0, 0), 'LeftHand': (-50, 0, 0),
              'LeftArm@': (0.72, 0.15, 0.68), 'LeftForeArm@': (0.35, 0.45, 0.82), 'curlL': (0.6, 0, 0),
              'Spine': (-6, 0, 0), 'Spine1': (-14, 0, 0), 'Spine2': (-6, 0, 0), 'Neck': (14, 0, 0),
              'LeftUpLeg': (-14, 0, 0), 'RightUpLeg': (10, 0, 0), 'loc': (0, 0.05, -0.02)}
    x_hit = {'RightArm@': (0.38, -0.85, -0.38), 'RightForeArm@': (0.7, -0.42, -0.58), 'curlR': (0.6, 0, 0), 'RightHand': (60, 0, 0), 'LeftHand': (60, 0, 0),
             'LeftArm@': (-0.38, -0.85, -0.38), 'LeftForeArm@': (-0.7, -0.42, -0.58), 'curlL': (0.6, 0, 0),
             'Spine': (8, 0, 0), 'Spine1': (24, 0, 0), 'Spine2': (10, 0, 0), 'Neck': (-18, 0, 0),
             'LeftUpLeg': (-46, 0, 0), 'LeftLeg': (52, 0, 0), 'RightUpLeg': (22, 0, 0), 'RightLeg': (26, 0, 0),
             'loc': (0, -0.09, -0.2)}
    du4 = [('antic', 0, d_stance), ('antic', 0.35, add(d_stance, {'loc': (0, 0, -0.09), 'Spine1': (8, 0, 0)})),
           ('antic', 1, x_wind), ('strike', 1, x_hit), ('follow', 0.5, add(x_hit, {'Spine1': (4, 0, 0)})),
           ('follow', 1, add(x_hit, {'Spine1': (4, 0, 0)})), ('end', 1, d_stance)]
    for n, keys in (('1', du1), ('2', du2), ('3', du3), ('4', du4)):
        timeline(rig, 'Combo_Dual_' + n, keys)

    # --- Wirbelschlag: einrollen, dann Oberkörper vorgeneigt, Arme weit (das Spiel dreht die Figur) ---
    coil = {'Hips': (0, 0, -12), 'Spine1': (6, 0, -36), 'Spine2': (2, 0, -14), 'Neck': (0, 0, 30),
            'RightArm@': (-0.55, 0.65, -0.3), 'RightForeArm@': (-0.2, 0.9, -0.2), 'curlR': (0.6, 0, 0),
            'LeftArm@': (0.6, -0.7, -0.3), 'LeftForeArm@': (0.3, -0.9, 0.1),
            'LeftUpLeg': (-18, 0, 0), 'LeftLeg': (30, 0, 0), 'RightUpLeg': (-6, 0, 0), 'RightLeg': (30, 0, 0), 'loc': (0, 0, -0.12)}
    spin = {'Spine': (10, 0, 0), 'Spine1': (18, 0, 6), 'Spine2': (6, 0, 0), 'Neck': (-12, 0, 0),
            'RightArm@': (-0.98, -0.18, -0.05), 'RightForeArm@': (-0.92, -0.38, 0.05), 'curlR': (0.6, 0, 0), 'RightHand': (0, -35, 0), 'LeftHand': (0, 35, 0),
            'LeftArm@': (0.97, 0.2, 0.02), 'LeftForeArm@': (0.9, 0.4, 0.05),
            'LeftUpLeg': (-20, 0, 6), 'RightUpLeg': (-20, 0, -6), 'LeftLeg': (32, 0, 0), 'RightLeg': (32, 0, 0),
            'loc': (0, 0, -0.12)}
    wh = [('antic', 0, stance), ('antic', 1, coil), ('strike', 0.1, spin), ('strike', 1, spin),
          ('follow', 1, add(spin, {'Spine1': (-6, 0, 0)})), ('end', 1, stance)]
    timeline(rig, 'Whirl', wh)
    timeline(rig, 'Whirl_Dual', [(a, b, add(p, {'curlL': (0.6, 0, 0)}) if b or a != 'antic' else d_stance)
                                for a, b, p in wh][:-1] + [('end', 1, d_stance)])

    # --- Bodenstampfen: Ausholen (tief in die Knie, Waffe beidhändig hoch), Sprung (strecken),
    #     Absturz, Waffe in den Boden, tiefe Hocke, Waffe herausziehen ---
    st_crouch = add(up, {'Spine': (6, 0, 0), 'Spine1': (8, 0, 0), 'Neck': (-6, 0, 0),
                         'LeftUpLeg': (-58, 0, 6), 'RightUpLeg': (-58, 0, -6), 'LeftLeg': (100, 0, 0), 'RightLeg': (100, 0, 0),
                         'LeftFoot': (-30, 0, 0), 'RightFoot': (-30, 0, 0), 'loc': (0, 0.06, -0.38)})
    st_stretch = add({'RightArm@': (-0.15, 0.15, 0.98), 'RightForeArm@': (0.05, 0.35, 0.94), 'curlR': (0.6, 0, 0), 'RightHand': (-30, 0, 0), 'LeftHand': (-30, 0, 0),
                      'LeftArm@': (0.15, 0.13, 0.98), 'LeftForeArm@': (-0.07, 0.35, 0.94), 'curlL': (0.6, 0, 0)},
                     {'Spine': (-8, 0, 0), 'Spine1': (-12, 0, 0), 'Spine2': (-4, 0, 0), 'Neck': (8, 0, 0),
                      'LeftUpLeg': (8, 0, 0), 'RightUpLeg': (14, 0, 0), 'LeftLeg': (12, 0, 0), 'RightLeg': (22, 0, 0),
                      'LeftFoot': (30, 0, 0), 'RightFoot': (30, 0, 0), 'loc': (0, 0, 0.02)})
    st_apex = add(up, {'RightArm@': (-0.22, 0.55, 0.8), 'RightForeArm@': (0.1, 0.92, 0.35),
                       'LeftArm@': (0.22, 0.53, 0.8), 'LeftForeArm@': (-0.12, 0.92, 0.35),
                       'Spine': (-10, 0, 0), 'Spine1': (-18, 0, 0), 'Spine2': (-8, 0, 0), 'Neck': (14, 0, 0),
                       'LeftUpLeg': (-50, 0, 0), 'RightUpLeg': (-30, 0, 0), 'LeftLeg': (80, 0, 0), 'RightLeg': (70, 0, 0),
                       'loc': (0, 0, 0)})
    st_slam = {'RightArm@': (-0.1, -0.62, -0.78), 'RightForeArm@': (0.0, -0.3, -0.95), 'curlR': (0.6, 0, 0), 'RightHand': (75, 0, 0), 'LeftHand': (75, 0, 0),
               'LeftArm@': (0.1, -0.62, -0.78), 'LeftForeArm@': (0.0, -0.3, -0.95), 'curlL': (0.6, 0, 0),
               'Spine': (14, 0, 0), 'Spine1': (34, 0, 0), 'Spine2': (12, 0, 0), 'Neck': (-26, 0, 0),
               'LeftUpLeg': (-72, 0, 8), 'LeftLeg': (104, 0, 0), 'RightUpLeg': (-8, 0, -8), 'RightLeg': (118, 0, 0),
               'LeftFoot': (-22, 0, 0), 'RightFoot': (30, 0, 0), 'loc': (0, -0.04, -0.46)}
    st_pull = add(st_slam, {'Spine1': (-12, 0, 0), 'RightArm@': (-0.15, -0.55, -0.4), 'RightForeArm@': (0.0, -0.75, 0.2),
                            'LeftArm@': (0.15, -0.55, -0.4), 'LeftForeArm@': (0.0, -0.75, 0.2), 'loc': (0, -0.02, -0.3)})
    S = TIMING['Stomp']
    air = S['strike']
    # Flugphasen wie im Spiel (STOMP: rise 0.3, apex 0.07, fall 0.12)
    stp = [('antic', 0, stance), ('antic', 0.35, add(stance, {'loc': (0, 0, -0.06)})), ('antic', 1, st_crouch),
           ('strike', 0.18 / air, st_stretch), ('strike', 0.3 / air, st_apex), ('strike', 0.37 / air, st_apex),
           ('strike', 1, st_slam), ('follow', 1, add(st_slam, {'loc': (0, 0, -0.02)})),
           ('recover', 0.45, st_pull), ('end', 1, stance)]
    timeline(rig, 'Stomp', stp)

    # --- Bogen: Pfeil aus dem Köcher, auflegen, Sehne sichtbar ziehen (zurücklehnen), Schnappen + Rückstoß ---
    BW = HOLDS['Bow']
    aim = {'LeftArm@': (0.12, -1, 0.08), 'LeftForeArm@': (0.08, -1, 0.1), 'curlL': (0.6, 0, 0), 'Spine1': (0, 0, -24),
           'Neck': (0, 0, 16), 'Head': (0, 0, 8), 'LeftUpLeg': (-10, 0, 0), 'RightUpLeg': (10, 0, 0)}
    quiver = add(BW, {'RightArm@': (-0.4, 0.15, 0.9), 'RightForeArm@': (0.15, 0.75, 0.62), 'curlR': (0.8, 0, 0),
                      'Spine1': (0, 0, 8), 'Head': (0, 0, -14)})
    nock = add(aim, {'RightArm@': (-0.15, -0.98, 0.05), 'RightForeArm@': (0.35, -0.94, 0.05), 'curlR': (0.7, 0, 0)})
    drawn = add(aim, {'RightArm@': (-0.88, 0.45, 0.15), 'RightForeArm@': (0.72, -0.68, 0.15), 'curlR': (0.7, 0, 0),
                      'Spine': (-4, 0, 0), 'Spine1': (-10, 0, -30), 'Neck': (6, 0, 20), 'loc': (0, 0.03, -0.02)})
    loose = add(aim, {'LeftArm@': (0.14, -0.94, 0.3), 'LeftForeArm@': (0.1, -0.9, 0.42),
                      'RightArm@': (-0.78, 0.55, 0.3), 'RightForeArm@': (-0.55, 0.62, 0.55), 'curlR': (0.0, 0, 0),
                      'Spine': (-6, 0, 0), 'Spine1': (-14, 0, -30), 'Neck': (10, 0, 20), 'loc': (0, 0.05, -0.01)})
    settle = add(aim, {'RightArm@': (-0.6, 0.15, -0.6), 'RightForeArm@': (-0.2, -0.4, -0.85), 'curlR': (0.3, 0, 0)})
    timeline(rig, 'Attack_Bow', [('antic', 0, BW), ('antic', 0.3, quiver), ('antic', 0.55, nock), ('antic', 1, drawn),
                                 ('strike', 1, loose), ('follow', 1, add(loose, {'Spine1': (4, 0, 0)})),
                                 ('recover', 0.5, settle), ('end', 1, BW)])
    timeline(rig, 'Attack_Bow_Fast', [('antic', 0, add(aim, settle)), ('antic', 0.4, nock), ('antic', 1, drawn),
                                      ('strike', 1, loose), ('follow', 1, loose), ('end', 1, settle)])

    # --- Zauberstab: ausholen, freie Hand formt den Zauber, Licht an der Spitze, Rückstoß beim Abfeuern ---
    STF = HOLDS['Staff']
    s_back = add(STF, {'RightArm@': (-0.55, 0.3, 0.55), 'RightForeArm@': (-0.25, 0.25, 0.93), 'Spine1': (-6, 0, -22),
                       'Spine2': (-2, 0, -8), 'LeftArm@': (0.45, -0.55, -0.6), 'LeftForeArm@': (-0.35, -0.85, 0.35),
                       'LeftHand': (-30, 0, 0), 'curlL': (0.0, 0, 0), 'loc': (0, 0.03, -0.04)})
    s_charge = add(STF, {'RightArm@': (-0.3, -0.55, 0.78), 'RightForeArm@': (-0.1, -0.55, 0.83), 'Spine1': (-10, 0, -8),
                         'LeftArm@': (0.35, -0.75, 0.2), 'LeftForeArm@': (-0.35, -0.6, 0.72), 'LeftHand': (-50, 0, 0),
                         'curlL': (0.05, 0, 0), 'Neck': (8, 0, 0), 'loc': (0, 0.02, -0.02)})
    s_fire = add(STF, {'RightArm@': (-0.18, -0.98, 0.1), 'RightForeArm@': (-0.04, -0.97, 0.22), 'Spine': (6, 0, 0),
                       'Spine1': (14, 0, 6), 'LeftArm@': (0.25, -0.97, 0.05), 'LeftForeArm@': (0.1, -0.98, 0.12),
                       'LeftHand': (-55, 0, 0), 'curlL': (0.0, 0, 0), 'LeftUpLeg': (-24, 0, 0), 'LeftLeg': (18, 0, 0),
                       'RightUpLeg': (12, 0, 0), 'loc': (0, -0.05, -0.08)})
    s_recoil = add(s_fire, {'RightArm@': (-0.25, -0.78, 0.4), 'RightForeArm@': (-0.1, -0.7, 0.68), 'Spine1': (-16, 0, 0),
                            'Spine': (-4, 0, 0), 'loc': (0, 0.03, -0.06)})
    timeline(rig, 'Attack_Staff', [('antic', 0, STF), ('antic', 0.45, s_back), ('antic', 1, s_charge), ('strike', 1, s_fire),
                                   ('follow', 0.6, s_recoil), ('follow', 1, s_recoil), ('end', 1, STF)])

    # --- Naturstab: Stab mit beiden Händen hoch, dann kräftig in den Boden stoßen ---
    n_up = add(STF, {'RightArm@': (-0.25, -0.42, 0.87), 'RightForeArm@': (-0.02, -0.25, 0.97),
                     'LeftArm@': (0.22, -0.5, 0.83), 'LeftForeArm@': (-0.12, -0.3, 0.95), 'curlL': (0.6, 0, 0),
                     'Spine1': (-12, 0, 0), 'Spine2': (-6, 0, 0), 'Neck': (10, 0, 0), 'loc': (0, 0.02, 0.03)})
    n_down = add(STF, {'RightArm@': (-0.2, -0.78, -0.58), 'RightForeArm@': (-0.04, -0.35, -0.93),
                       'LeftArm@': (0.18, -0.8, -0.55), 'LeftForeArm@': (-0.08, -0.38, -0.92), 'curlL': (0.6, 0, 0),
                       'Spine': (8, 0, 0), 'Spine1': (24, 0, 0), 'Spine2': (8, 0, 0), 'Neck': (-16, 0, 0),
                       'LeftUpLeg': (-38, 0, 0), 'LeftLeg': (48, 0, 0), 'RightUpLeg': (12, 0, 0), 'RightLeg': (40, 0, 0),
                       'loc': (0, -0.06, -0.18)})
    timeline(rig, 'Attack_Nature', [('antic', 0, STF), ('antic', 0.3, add(STF, {'loc': (0, 0, -0.05), 'Spine1': (6, 0, 0)})),
                                    ('antic', 1, n_up), ('strike', 1, n_down), ('follow', 1, add(n_down, {'loc': (0, 0, -0.02)})),
                                    ('recover', 0.5, add(n_down, {'Spine1': (-12, 0, 0), 'loc': (0, 0, 0.1)})), ('end', 1, STF)])


    # =====================================================================
    #  Klassen-Angriffe (Mega-Update Teil A): Combos für Stab, Naturstab, Bogen
    # =====================================================================
    # --- Zauberstab-Combo ---
    # 1: Stab nach vorn stoßen, Bolzen aus der Spitze (wie Attack_Staff, knackiger)
    timeline(rig, 'Combo_Staff_1', [('antic', 0, STF), ('antic', 0.5, s_back), ('antic', 1, s_charge), ('strike', 1, s_fire),
                                    ('follow', 0.6, s_recoil), ('follow', 1, s_recoil), ('end', 1, STF)])
    # 2: Oberkörper dreht ein, die freie Hand schießt den zweiten Bolzen
    c2_wind = add(STF, {'Hips': (0, 0, -12), 'Spine1': (-4, 0, -30), 'Spine2': (-2, 0, -12), 'Neck': (2, 0, 26),
                        'LeftArm@': (0.35, 0.35, -0.55), 'LeftForeArm@': (-0.75, -0.45, 0.35), 'LeftHand': (-40, 0, 0), 'curlL': (0.1, 0, 0),
                        'RightArm@': (-0.35, -0.5, -0.75), 'RightForeArm@': (-0.1, -0.85, 0.4),
                        'LeftUpLeg': (-10, 0, 0), 'RightUpLeg': (8, 0, 0), 'loc': (0, 0.03, -0.05)})
    c2_hit = add(STF, {'Hips': (0, 0, 14), 'Spine': (4, 0, 0), 'Spine1': (10, 0, 30), 'Spine2': (4, 0, 12), 'Neck': (-6, 0, -26),
                       'LeftArm@': (0.05, -1, 0.12), 'LeftForeArm@': (-0.02, -1, 0.1), 'LeftHand': (-70, 0, 0), 'curlL': (0.0, 0, 0),
                       'RightArm@': (-0.45, 0.35, -0.8), 'RightForeArm@': (-0.25, 0.1, -0.95),
                       'LeftUpLeg': (-28, 0, 0), 'LeftLeg': (22, 0, 0), 'RightUpLeg': (14, 0, 0), 'loc': (0, -0.05, -0.09)})
    c2_over = add(c2_hit, {'Spine1': (-6, 0, 4), 'LeftArm@': (0.12, -0.9, 0.4), 'LeftForeArm@': (0.05, -0.85, 0.5), 'loc': (0, 0.02, -0.08)})
    timeline(rig, 'Combo_Staff_2', [('antic', 0, s_recoil), ('antic', 1, c2_wind), ('strike', 1, c2_hit),
                                    ('follow', 1, c2_over), ('end', 1, STF)])
    # 3: Stab über den Kopf schwingen, große Kugel nach vorn schleudern (tiefer Ausfallschritt)
    c3_up = add(STF, {'RightArm@': (-0.15, 0.35, 0.92), 'RightForeArm@': (0.05, 0.55, 0.83),
                      'LeftArm@': (0.2, 0.3, 0.93), 'LeftForeArm@': (-0.1, 0.5, 0.86), 'curlL': (0.6, 0, 0),
                      'Spine': (-8, 0, 0), 'Spine1': (-18, 0, -6), 'Spine2': (-8, 0, 0), 'Neck': (14, 0, 0),
                      'LeftUpLeg': (-12, 0, 0), 'RightUpLeg': (14, 0, 0), 'loc': (0, 0.06, 0.03)})
    c3_hit = add(STF, {'RightArm@': (-0.15, -0.97, 0.15), 'RightForeArm@': (-0.05, -0.95, 0.3),
                       'LeftArm@': (0.2, -0.95, 0.1), 'LeftForeArm@': (0.05, -0.97, 0.2), 'LeftHand': (-50, 0, 0), 'curlL': (0.0, 0, 0),
                       'Spine': (10, 0, 0), 'Spine1': (26, 0, 4), 'Spine2': (10, 0, 0), 'Neck': (-18, 0, 0),
                       'LeftUpLeg': (-46, 0, 0), 'LeftLeg': (52, 0, 0), 'RightUpLeg': (20, 0, 0), 'RightLeg': (26, 0, 0),
                       'loc': (0, -0.1, -0.2)})
    timeline(rig, 'Combo_Staff_3', [('antic', 0, STF), ('antic', 0.3, add(STF, {'loc': (0, 0, -0.08), 'Spine1': (8, 0, 0)})),
                                    ('antic', 1, c3_up), ('strike', 1, c3_hit), ('follow', 0.5, add(c3_hit, {'Spine1': (-8, 0, 0), 'loc': (0, 0.02, -0.16)})),
                                    ('follow', 1, add(c3_hit, {'Spine1': (-8, 0, 0), 'loc': (0, 0.02, -0.16)})),
                                    ('recover', 0.5, add(STF, {'Spine1': (8, 0, 0), 'loc': (0, 0, -0.08)})), ('end', 1, STF)])

    # --- Naturstab-Combo: Rankenpeitsche rechts → links, Rückhand links → rechts, Stab in den Boden ---
    nw1 = add(STF, {'Hips': (0, 0, -12), 'Spine1': (-6, 0, -30), 'Spine2': (-2, 0, -12), 'Neck': (4, 0, 24),
                    'RightArm@': (-0.75, 0.45, 0.35), 'RightForeArm@': (-0.55, 0.55, 0.62), 'RightHand': (0, -50, 0),
                    'LeftArm@': (0.55, -0.6, -0.5), 'LeftForeArm@': (0.3, -0.9, 0.2), 'curlL': (0.2, 0, 0),
                    'LeftUpLeg': (-10, 0, 0), 'RightUpLeg': (10, 0, 0), 'loc': (0, 0.03, -0.05)})
    nh1 = add(STF, {'Hips': (0, 0, 12), 'Spine': (6, 0, 0), 'Spine1': (12, 0, 28), 'Spine2': (4, 0, 12), 'Neck': (-8, 0, -24),
                    'RightArm@': (0.45, -0.88, 0.05), 'RightForeArm@': (0.75, -0.62, 0.12), 'RightHand': (0, -50, 0),
                    'LeftArm@': (0.5, 0.4, -0.75), 'LeftForeArm@': (0.3, 0.65, -0.68), 'curlL': (0.2, 0, 0),
                    'LeftUpLeg': (-30, 0, 0), 'LeftLeg': (26, 0, 0), 'RightUpLeg': (14, 0, 0), 'loc': (0, -0.05, -0.09)})
    timeline(rig, 'Combo_Nature_1', [('antic', 0, STF), ('antic', 1, nw1), ('strike', 1, nh1),
                                     ('follow', 1, add(nh1, {'Spine1': (2, 0, 8)})), ('end', 1, STF)])
    nw2 = add(STF, {'Hips': (0, 0, 14), 'Spine1': (6, 0, 34), 'Spine2': (2, 0, 14), 'Neck': (-4, 0, -24),
                    'RightArm@': (0.62, -0.55, 0.3), 'RightForeArm@': (0.75, 0.3, 0.55), 'RightHand': (0, 60, 0),
                    'LeftArm@': (0.55, 0.3, -0.75), 'LeftForeArm@': (0.3, 0.7, -0.6), 'curlL': (0.2, 0, 0),
                    'LeftUpLeg': (-18, 0, 0), 'RightUpLeg': (12, 0, 0), 'loc': (0, -0.02, -0.08)})
    nh2 = add(STF, {'Hips': (0, 0, -14), 'Spine': (4, 0, 0), 'Spine1': (10, 0, -32), 'Spine2': (4, 0, -14), 'Neck': (-6, 0, 24),
                    'RightArm@': (-0.88, -0.45, 0.12), 'RightForeArm@': (-0.85, 0.2, 0.25), 'RightHand': (0, 60, 0),
                    'LeftArm@': (0.45, -0.8, -0.35), 'LeftForeArm@': (0.15, -0.95, 0.1), 'curlL': (0.2, 0, 0),
                    'LeftUpLeg': (-26, 0, 0), 'LeftLeg': (24, 0, 0), 'RightUpLeg': (18, 0, 0), 'loc': (0, -0.05, -0.1)})
    timeline(rig, 'Combo_Nature_2', [('antic', 0, add(nh1, {'Spine1': (2, 0, 8)})), ('antic', 1, nw2), ('strike', 1, nh2),
                                     ('follow', 1, add(nh2, {'Spine1': (0, 0, -6)})), ('end', 1, STF)])
    timeline(rig, 'Combo_Nature_3', [('antic', 0, STF), ('antic', 0.3, add(STF, {'loc': (0, 0, -0.07), 'Spine1': (8, 0, 0)})),
                                     ('antic', 1, add(n_up, {'Spine': (-4, 0, 0), 'loc': (0, 0.03, 0.05)})), ('strike', 1, add(n_down, {'loc': (0, -0.08, -0.24), 'LeftLeg': (60, 0, 0)})),
                                     ('follow', 1, add(n_down, {'loc': (0, -0.08, -0.26), 'LeftLeg': (60, 0, 0)})),
                                     ('recover', 0.5, add(n_down, {'Spine1': (-12, 0, 0), 'loc': (0, 0, 0.06)})), ('end', 1, STF)])

    # --- Bogen-Combo: 1 (Pfeil aus dem Köcher) und 2 schnell, 3 voll gespannt, weit zurückgelehnt ---
    timeline(rig, 'Combo_Bow_1', [('antic', 0, BW), ('antic', 0.3, quiver), ('antic', 0.6, nock), ('antic', 1, drawn),
                                  ('strike', 1, loose), ('follow', 1, add(loose, {'Spine1': (4, 0, 0)})), ('end', 1, settle)])
    timeline(rig, 'Combo_Bow_2', [('antic', 0, settle), ('antic', 0.25, quiver), ('antic', 0.6, nock), ('antic', 1, drawn),
                                  ('strike', 1, loose), ('follow', 1, loose), ('end', 1, settle)])
    full = add(drawn, {'Spine': (-10, 0, 0), 'Spine1': (-10, 0, -6), 'Neck': (8, 0, 4), 'RightArm@': (-0.95, 0.3, 0.08),
                       'LeftUpLeg': (-20, 0, 0), 'LeftLeg': (12, 0, 0), 'RightUpLeg': (16, 0, 0), 'RightLeg': (22, 0, 0), 'loc': (0, 0.09, -0.08)})
    loose3 = add(loose, {'Spine': (-14, 0, 0), 'Spine1': (-12, 0, -6), 'Neck': (12, 0, 0), 'LeftArm@': (0.12, -0.85, 0.5),
                         'LeftUpLeg': (-16, 0, 0), 'RightUpLeg': (22, 0, 0), 'loc': (0, 0.14, -0.06)})
    timeline(rig, 'Combo_Bow_3', [('antic', 0, settle), ('antic', 0.25, quiver), ('antic', 0.5, nock), ('antic', 0.8, drawn), ('antic', 1, full),
                                  ('strike', 1, loose3), ('follow', 1, add(loose3, {'Spine1': (4, 0, 0)})),
                                  ('recover', 0.5, settle), ('end', 1, BW)])

    # =====================================================================
    #  Fähigkeiten
    # =====================================================================
    # Feuerball: Licht an der Spitze sammeln (lange Ausholphase), Stoß, starker Rückstoß
    fb_gather = add(s_charge, {'Spine': (-4, 0, 0), 'Spine1': (-14, 0, -12), 'loc': (0, 0.04, -0.06), 'LeftUpLeg': (-14, 0, 0), 'RightUpLeg': (14, 0, 0)})
    fb_recoil = add(s_fire, {'Spine': (-10, 0, 0), 'Spine1': (-22, 0, 0), 'Neck': (10, 0, 0), 'loc': (0, 0.08, -0.07),
                             'RightArm@': (-0.25, -0.75, 0.6), 'RightForeArm@': (-0.1, -0.6, 0.8)})
    timeline(rig, 'Cast_Fireball', [('antic', 0, STF), ('antic', 0.25, s_back), ('antic', 0.6, fb_gather), ('antic', 1, add(fb_gather, {'Spine1': (-4, 0, 0)})),
                                    ('strike', 1, s_fire), ('follow', 0.5, fb_recoil), ('follow', 1, fb_recoil), ('end', 1, STF)])
    # Frostnova und Stab-in-den-Boden-Zauber
    timeline(rig, 'Cast_Slam', [('antic', 0, STF), ('antic', 0.3, add(STF, {'loc': (0, 0, -0.06)})), ('antic', 1, n_up),
                                ('strike', 1, add(n_down, {'loc': (0, -0.06, -0.24)})), ('follow', 1, add(n_down, {'loc': (0, -0.06, -0.25)})),
                                ('recover', 0.5, add(n_down, {'Spine1': (-12, 0, 0), 'loc': (0, 0, 0.04)})), ('end', 1, STF)])
    # Kettenblitz: Hand nach vorn, gespreizte Finger, Stab zur Seite
    timeline(rig, 'Cast_Hand', [('antic', 0, STF), ('antic', 1, c2_wind), ('strike', 1, c2_hit),
                                ('follow', 1, add(c2_hit, {'Spine1': (-2, 0, 0)})), ('end', 1, STF)])
    # Stab hoch erheben (Regen, Tierfreund, Heilkreis …)
    raise_hi = add(STF, {'RightArm@': (-0.12, -0.2, 0.97), 'RightForeArm@': (0.0, -0.1, 0.99),
                         'LeftArm@': (0.55, -0.4, 0.55), 'LeftForeArm@': (0.4, -0.5, 0.75), 'LeftHand': (-40, 0, 0), 'curlL': (0.0, 0, 0),
                         'Spine': (-8, 0, 0), 'Spine1': (-12, 0, 0), 'Neck': (18, 0, 0), 'loc': (0, 0, 0.04)})
    timeline(rig, 'Cast_Raise', [('antic', 0, STF), ('antic', 0.4, add(STF, {'loc': (0, 0, -0.08), 'Spine1': (10, 0, 0)})),
                                 ('antic', 1, add(raise_hi, {'loc': (0, 0, 0.0)})), ('strike', 1, add(raise_hi, {'loc': (0, 0, 0.06), 'Neck': (6, 0, 0)})),
                                 ('follow', 1, raise_hi), ('end', 1, STF)])
    # Dornenhaut: zusammenkauern (Arme gekreuzt), dann aufrichten und öffnen
    bark_in = add(STF, {'LeftArm@': (-0.3, -0.75, -0.2), 'LeftForeArm@': (-0.8, -0.2, 0.55), 'Spine': (8, 0, 0), 'Spine1': (16, 0, 0),
                        'Neck': (-8, 0, 0), 'LeftUpLeg': (-30, 0, 0), 'RightUpLeg': (-30, 0, 0), 'LeftLeg': (52, 0, 0), 'RightLeg': (52, 0, 0),
                        'loc': (0, 0, -0.2)})
    bark_out = add(STF, {'LeftArm@': (0.85, -0.3, 0.4), 'LeftForeArm@': (0.75, -0.35, 0.55), 'curlL': (0.0, 0, 0),
                         'RightArm@': (-0.5, -0.4, 0.75), 'RightForeArm@': (-0.3, -0.4, 0.86),
                         'Spine': (-8, 0, 0), 'Spine1': (-14, 0, 0), 'Neck': (10, 0, 0), 'loc': (0, 0, 0.03)})
    timeline(rig, 'Cast_Bark', [('antic', 0, STF), ('antic', 1, bark_in), ('strike', 1, bark_out),
                                ('follow', 1, add(bark_out, {'Spine1': (4, 0, 0)})), ('end', 1, STF)])

    # Bogen: aufgeladener Schuss (lange gespannt halten; das Spiel hält die Pose, solange die Taste gedrückt ist)
    timeline(rig, 'Bow_Charge', [('antic', 0, BW), ('antic', 0.25, quiver), ('antic', 0.5, nock), ('antic', 0.8, drawn), ('antic', 1, full),
                                 ('strike', 1, add(loose3, {'loc': (0, 0.2, -0.06)})), ('follow', 1, add(loose3, {'loc': (0, 0.2, -0.06)})),
                                 ('end', 1, BW)])
    # Pfeilregen: steil nach oben
    sky = {'LeftArm@': (0.1, -0.55, 0.83), 'LeftForeArm@': (0.05, -0.5, 0.86), 'Spine': (-14, 0, 0), 'Spine1': (-16, 0, -20), 'Neck': (20, 0, 14)}
    sky_drawn = add(drawn, sky, {'RightArm@': (-0.8, 0.5, 0.35), 'RightForeArm@': (0.6, -0.45, 0.66)})
    sky_loose = add(loose, sky, {'RightArm@': (-0.7, 0.62, 0.35), 'loc': (0, 0.05, -0.02)})
    timeline(rig, 'Bow_Sky', [('antic', 0, BW), ('antic', 0.3, quiver), ('antic', 0.6, add(nock, sky)), ('antic', 1, sky_drawn),
                              ('strike', 1, sky_loose), ('follow', 1, sky_loose), ('end', 1, BW)])
    # Salve: gespannt, beim Loslassen schwenkt der Oberkörper (Fächer)
    timeline(rig, 'Bow_Volley', [('antic', 0, BW), ('antic', 0.35, quiver), ('antic', 0.7, nock), ('antic', 1, add(drawn, {'Spine1': (0, 0, 14)})),
                                 ('strike', 1, add(loose, {'Spine1': (0, 0, 4)})), ('follow', 1, add(loose, {'Spine1': (0, 0, -16)})),
                                 ('end', 1, BW)])
    # Rückwärtssprung-Schuss: abducken, rückwärts springen (Beine angezogen), dabei schießen
    leap_air = add(drawn, {'Spine': (-12, 0, 0), 'LeftUpLeg': (-60, 0, 0), 'RightUpLeg': (-40, 0, 0), 'LeftLeg': (90, 0, 0), 'RightLeg': (80, 0, 0)})
    leap_shot = add(loose, {'Spine': (-12, 0, 0), 'LeftUpLeg': (-50, 0, 0), 'RightUpLeg': (-30, 0, 0), 'LeftLeg': (80, 0, 0), 'RightLeg': (70, 0, 0)})
    land = add(settle, {'LeftUpLeg': (-30, 0, 0), 'RightUpLeg': (-30, 0, 0), 'LeftLeg': (55, 0, 0), 'RightLeg': (55, 0, 0), 'loc': (0, 0, -0.2)})
    timeline(rig, 'Bow_Leap', [('antic', 0, BW), ('antic', 1, add(nock, {'LeftUpLeg': (-30, 0, 0), 'RightUpLeg': (-30, 0, 0), 'LeftLeg': (50, 0, 0), 'RightLeg': (50, 0, 0), 'loc': (0, 0, -0.18)})),
                               ('strike', 0.4, leap_air), ('strike', 0.6, leap_shot), ('strike', 1, leap_shot), ('follow', 1, land), ('end', 1, BW)])

    # =====================================================================
    #  Kampfhaltung je Klasse (Ready_<Klasse>_<Haltung>), Schleife
    # =====================================================================
    s_, pi_ = math.sin, math.pi
    READY = {
        'Knight':    {'Spine1': (6, 0, -10), 'Neck': (-4, 0, 6), 'LeftUpLeg': (-14, 0, 4), 'RightUpLeg': (10, 0, -4),
                      'LeftLeg': (16, 0, 0), 'RightLeg': (14, 0, 0), 'loc': (0, 0, -0.06)},
        'Sorceress': {'Spine': (-2, 0, 0), 'Spine1': (-2, 0, -8), 'Neck': (2, 0, 6), 'LeftUpLeg': (-6, 0, 2), 'RightUpLeg': (6, 0, -2),
                      'LeftLeg': (6, 0, 0), 'RightLeg': (6, 0, 0), 'loc': (0, 0, -0.02),
                      'free': {'LeftArm@': (0.5, -0.6, -0.3), 'LeftForeArm@': (0.1, -0.95, 0.3), 'LeftHand': (-40, 0, 0), 'curlL': (0.1, 0, 0)}},
        'Ranger':    {'Spine': (8, 0, 0), 'Spine1': (8, 0, -18), 'Neck': (-8, 0, 14), 'LeftUpLeg': (-22, 0, 6), 'RightUpLeg': (4, 0, -6),
                      'LeftLeg': (30, 0, 0), 'RightLeg': (26, 0, 0), 'loc': (0, 0, -0.1)},
        'Druid':     {'Spine': (2, 0, 0), 'Spine1': (4, 0, -6), 'LeftUpLeg': (-10, 0, 10), 'RightUpLeg': (8, 0, -10),
                      'LeftLeg': (14, 0, 0), 'RightLeg': (14, 0, 0), 'loc': (0, 0, -0.06),
                      'free': {'LeftArm@': (0.65, -0.3, -0.45), 'LeftForeArm@': (0.45, -0.75, 0.2), 'LeftHand': (-20, 0, 0), 'curlL': (0.2, 0, 0)}},
    }
    for cls, base in READY.items():
        free = base.get('free', {})
        body = {k: v for k, v in base.items() if k != 'free'}
        for w, h in HOLDS.items():
            def ready(t, body=body, h=h, free=free, w=w):
                b = s_(t * 2 * pi_)
                p = add(body, {'Spine1': (-1.5 * b, 0, 0), 'Spine2': (-1 * b, 0, 0), 'Head': (0, 0, 2 * s_(t * 2 * pi_ + 1))}, h)
                if free and w in ('Staff', 'Sword'):
                    p = add(p, free, {'LeftHand': (0, 0, 6 * b)})
                lo = p.get('loc', (0, 0, 0))
                p['loc'] = (lo[0], lo[1], lo[2] - 0.006 * (1 - b))
                return p
            action(rig, f'Ready_{cls}_{w}', cycle(44, ready))


# ---------------------------------------------------------------------------
#  Zusammenbau, Export, Vorschau
# ---------------------------------------------------------------------------
def build(o=None, hair='kurz', look=None):
    o = {**BODY_DEFAULT, **(o or {})}
    look = look or {}
    HS, HOP, TS = boot_mpfb()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    body, rig, eyes = make_body(HS, HOP, TS, o)
    eyes = stylize(body, rig, eyes, o)
    paint_zones(body, rig)
    tris = decimate(body, o['tris'], eyes)
    paint_face(body, eyes)
    rims = lid_rims(body, eyes)
    blink_key(body, o.get('blink', 1.0))
    bvh, head_bm = surface(body)
    bm = bmesh.new()
    make_brows(bvh, eyes, bm, look)
    me = bpy.data.meshes.new('brows'); bm.to_mesh(me); bm.free()
    brows = bpy.data.objects.new('brows', me); bpy.context.scene.collection.objects.link(brows)
    me.materials.append(mat('brow'))
    skin_to(brows, rig, [{P + 'Head': 1.0}] * len(me.vertices))
    eye_ob = make_eyes(rig, eyes, look)
    lashes = make_lashes(rig, eyes, rims)
    outfit = make_outfit(body, rig)
    hair_ob = make_hair(rig, bvh, head_bm, hair, body.vertex_groups['scalp'].index) if hair else None
    animate(rig)
    parts = [body, outfit, eye_ob, brows, lashes] + ([hair_ob] if hair_ob else [])
    counts = {p.name: sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts}
    print('Dreiecke:', counts, 'gesamt', sum(counts.values()))
    return rig, parts


def export(rig, path):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [rig, *rig.children_recursive]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_force_sampling=True, export_def_bones=False, export_skins=True,
                              export_morph=True, export_morph_normal=False, export_apply=False,
                              export_attributes=True)


def toon_preview():
    """Materialien für die Vorschau wie im Spiel: 3 Helligkeitsstufen + schwarze Kontur."""
    for m in bpy.data.materials:
        if not m.use_nodes or m.name == 'outline':
            continue
        nt = m.node_tree
        if 'Principled BSDF' not in nt.nodes:
            continue
        base = nt.nodes['Principled BSDF'].inputs['Base Color'].default_value[:]
        nt.nodes.clear()
        dif = nt.nodes.new('ShaderNodeBsdfDiffuse')
        s2r = nt.nodes.new('ShaderNodeShaderToRGB')
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.interpolation = 'CONSTANT'
        e = ramp.color_ramp.elements
        e[0].position, e[0].color = 0.0, (0.55, 0.52, 0.6, 1)
        e[1].position, e[1].color = 0.12, (0.82, 0.8, 0.82, 1)
        e.new(0.42).color = (1.05, 1.02, 0.98, 1)
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1
        mix.inputs['A'].default_value = base
        em = nt.nodes.new('ShaderNodeEmission')
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(dif.outputs[0], s2r.inputs[0])
        nt.links.new(s2r.outputs['Color'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], mix.inputs['B'])
        nt.links.new(mix.outputs['Result'], em.inputs[0])
        nt.links.new(em.outputs[0], out.inputs[0])
    if bpy.data.materials.get('outline'):
        return
    ol = bpy.data.materials.new('outline'); ol.use_nodes = True
    ol.use_backface_culling = True
    nt = ol.node_tree; nt.nodes.clear()
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (0.04, 0.03, 0.05, 1)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], out.inputs[0])
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.name.split('_')[0] in ('body', 'hair', 'outfit', 'base', 'weapon', 'quiver', 'scabbard'):
            ob.data.materials.append(ol)
            sol = ob.modifiers.new('outline', 'SOLIDIFY')
            sol.thickness = -0.005; sol.use_flip_normals = True; sol.use_rim = False
            sol.material_offset = len(ob.data.materials) - 1


def render_views(rig, folder, shots):
    """shots: [(Dateiname, Aktion, Bild, Blickwinkel°, Zoom)]"""
    scene = bpy.context.scene
    if not bpy.data.materials.get('outline'):
        toon_preview()
    if bpy.data.objects.get('cam'):
        return _shoot(rig, folder, shots)
    world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.32, 0.36, 0.42, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.5
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = (D(50), 0, D(-35))
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=1.2, fill_type='TRIFAN')
    floor = bpy.context.active_object
    fm = bpy.data.materials.new('floor'); fm.use_nodes = True
    fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.2, 0.25, 0.18, 1)
    floor.data.materials.append(fm)
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 700, 1000
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'Standard'
    return _shoot(rig, folder, shots)


def _shoot(rig, folder, shots):
    scene = bpy.context.scene
    co = bpy.data.objects['cam']; cam = co.data
    tracks = rig.animation_data.nla_tracks
    files = []
    for name, act, frame, ang, z in shots:
        for tr in tracks:
            tr.mute = tr.name != act
        if act == 'REST':
            for pb in rig.pose.bones:
                pb.rotation_quaternion = Quaternion(); pb.location = Vector()
        scene.frame_set(frame)
        a = D(ang)
        hb = rig.data.bones[P + 'Head']
        tgt = Vector((0, 0, 0.95)) if z > 1.5 else (hb.head_local + hb.tail_local) / 2 + Vector((0, 0, 0.02))
        cam.ortho_scale = z
        co.location = tgt + Vector((math.sin(a) * 6, -math.cos(a) * 6, 0.4))
        co.rotation_euler = (tgt - co.location).to_track_quat('-Z', 'Y').to_euler()
        path = os.path.join(folder, name + '.png')
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        files.append(path)
    return files


if __name__ == '__main__':
    args = sys.argv[1:]
    # Testfigur: nicht nach assets/models (sonst würde sie ins Spiel gepackt)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mensch_basis.glb')
    if '--out' in args:
        out = args[args.index('--out') + 1]
    rig, parts = build()
    export(rig, out)
    print('exportiert:', out)
    if '--render' in args:
        folder = args[args.index('--render') + 1]
        os.makedirs(folder, exist_ok=True)
        render_views(rig, folder, [
            ('vorne', 'Idle', 0, 0, 2.2), ('seite', 'Idle', 0, 90, 2.2), ('dreiviertel', 'Idle', 0, 35, 2.2),
            ('gesicht', 'Idle', 0, 20, 0.62),
        ])
