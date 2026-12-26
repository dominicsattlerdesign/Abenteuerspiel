"""
Umgebungstiere, organisch statt kantig (Schritt 6 des Updates „Abenteuer in Kaladronien“).

Jedes Tier ist EIN weicher Körper mit Skelett und Animationen:
  • Körper aus einem Gerüst (Rumpf, Hals, Kopf, Beine, Schwanz) mit Radien je Punkt → Skin-Modifier
    → Unterteilung → auf ein Dreiecksbudget verringert. So entstehen glatte Übergänge (Schulter, Keule,
    Bauch) statt Kugeln und Zylindern.
  • Farben nach Körperregion: heller Bauch, Spiegel am Hinterteil, dunkle Nase, Hufe.
  • Ohren, Augen mit Glanzpunkt, Geweih (verzweigt, mit helleren Spitzen), Fell-Karten an Hals und Schwanz.
  • Skelett mit echten Gelenken (Schulterblatt, Ellbogen, Vorderfußwurzel, Fessel; Knie, Sprunggelenk);
    Gewichte automatisch (Bone Heat).
  • Animationen: Idle (atmen, Ohren, Schwanz), IdleLook/IdleShift (Varianten), Graze, Alert (erschrecken),
    Walk, Trot, Run (Galopp), Jump.

Aufruf:  python blender/build_animals.py [reh,hirsch] [--render ordner]
         HERO_LOD=1 … → schlanke Fassung tier_<name>_lod.glb (Handys)
Vorne = −Y, oben = +Z, Boden z = 0.
"""
import sys, os, math, random
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion, Euler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'models')
LOD = os.environ.get('HERO_LOD') == '1'
FPS = 25
D = math.radians


# ---------------------------------------------------------------------------
#  Farben (gedämpft, ART_STYLE.md); Materialname → Farbe. Namen mit „fur…“ = Fell im Spiel-Shader
# ---------------------------------------------------------------------------
COLORS = {
    # Reh
    'furDoe': 0x9b6440, 'furDoeBack': 0x7f5034, 'furDoeLight': 0xd8c4a2, 'furDoeRump': 0xece2cf, 'furDoeInner': 0xb48a64,
    # Hirsch
    'furStag': 0x80593b, 'furStagBack': 0x664530, 'furStagLight': 0xc9b392, 'furStagRump': 0xe2d3b6, 'furStagInner': 0x9c7c5c,
    'furStagMane': 0x4d3828,
    'antler': 0xb59a74, 'antlerTip': 0xece2cc, 'antlerBase': 0x5e4632,
    # Fell mit weich verlaufenden Zonen (Vertex-Farben × weißes Material; Spiel: AnimalDetail.js)
    'furPaint': 0xffffff, 'earRim': 0x3a2a20, 'earInnerDeer': 0x9a735e, 'muzzleDark': 0x3c2c24,
    # gemeinsam
    'nose': 0x2a2220, 'hoof': 0x34291f, 'earInner': 0xc79a84, 'pupil': 0x17110e, 'eye_glint': 0xffffff,
}


def srgb(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(COLORS.get(name, 0xff00ff))
    m.diffuse_color = srgb(COLORS.get(name, 0xff00ff))
    b.inputs['Roughness'].default_value = 0.85
    if name == 'eye_glint':
        b.inputs['Emission Color'].default_value = (1, 1, 1, 1)
        b.inputs['Emission Strength'].default_value = 1.0
    return m


# ---------------------------------------------------------------------------
#  Bauplan je Tier
#  Gerüst: Punkte (Name → (x, y, z, rx, rz)) und Kanten. rx = halbe Breite, rz = halbe Höhe.
#  Für Beine wird die linke Seite (+X) angegeben, die rechte gespiegelt.
# ---------------------------------------------------------------------------
def deer_spec(stag=False):
    """Gelenke (Seitenansicht y, z; Beine bei x = ±leg_x) und Körperformen. Hirsch: größer, kräftiger Hals"""
    t = 1.22 if stag else 1.0
    J = {
        'hip': (0.36, 0.84), 'stifle': (0.27, 0.56), 'hock': (0.43, 0.35), 'hfet': (0.41, 0.09), 'htoe': (0.385, 0.0),
        'shoulder': (-0.36, 0.76), 'elbow': (-0.30, 0.56), 'carpus': (-0.335, 0.31), 'ffet': (-0.345, 0.09), 'ftoe': (-0.37, 0.0),
        'withers': (-0.28, 1.0), 'neck0': (-0.40, 0.93), 'neck1': (-0.50, 1.08), 'head': (-0.585, 1.24),
        'skull': (-0.635, 1.30), 'snout': (-0.81, 1.215), 'tail0': (0.5, 0.93), 'tail1': (0.56, 0.86), 'tail2': (0.6, 0.78),
    }
    lx = 0.095
    return dict(name='hirsch' if stag else 'reh', J=J, leg_x=lx, t=t, scale=1.16 if stag else 1.0, stag=stag,
                fur='furStag' if stag else 'furDoe', tris=7500 if not LOD else 2800)


SPECS = {'reh': lambda: deer_spec(False), 'hirsch': lambda: deer_spec(True)}


# ---------------------------------------------------------------------------
#  Körper aus Metaballs (weich verschmolzen) → Mesh → Dreiecksbudget
# ---------------------------------------------------------------------------
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


MB_K = 0.574          # Oberfläche liegt bei Radius × 0,574 (Stärke 2, Schwelle 0,6)


def V3(J, n, x=0.0):
    y, z = J[n]
    return Vector((x, y, z))


def deer_shapes(S):
    """Körperformen in echten Maßen: ('ell', Mitte, Halbachsen, Drehung) / ('cap', p0, p1, Radius)"""
    J, t, lx = S['J'], S['t'], S['leg_x']
    E = []
    ell = lambda c, a, rot=(0, 0, 0): E.append(('ell', Vector(c), a, rot))
    cap = lambda p0, p1, r: E.append(('cap', Vector(p0), Vector(p1), r))
    # Rumpf: Brust tief, Bauch, Keule; Widerrist; Vorbrust
    ell((0, -0.22, 0.80), (0.145, 0.22, 0.2))
    ell((0, 0.04, 0.80), (0.15, 0.2, 0.18))
    ell((0, 0.32, 0.84), (0.135, 0.17, 0.165))
    ell((0, -0.28, 0.93), (0.07, 0.15, 0.075))
    ell((0, -0.40, 0.82), (0.09 * t, 0.08, 0.13 * t))
    for sx in (1, -1):
        ell((sx * 0.085, -0.34, 0.80), (0.065, 0.1, 0.15), (0.25, 0, 0))      # Schulter
        ell((sx * 0.075, 0.34, 0.76), (0.075, 0.15, 0.17), (-0.2, 0, 0))     # Keule
    # Hals (Hirsch dicker) und Kopf
    n0, n1, hd = V3(J, 'neck0'), V3(J, 'neck1'), V3(J, 'head')
    cap(n0 + Vector((0, 0.02, -0.03)), n1, 0.09 * t)
    cap(n1, hd, 0.068 * t ** 0.7)
    sk = V3(J, 'skull')
    ell(sk, (0.068, 0.088, 0.074), (0.35, 0, 0))                                 # Schädel, runder
    ell(sk + Vector((0, -0.035, 0.035)), (0.056, 0.06, 0.04), (0.3, 0, 0))       # Stirn über den Augen
    ell(sk + Vector((0, -0.075, -0.055)), (0.054, 0.075, 0.055), (0.35, 0, 0))   # Wangen/Kiefer, tiefer
    cap(sk + Vector((0, -0.09, -0.06)), V3(J, 'snout'), 0.04)
    ell(V3(J, 'snout') + Vector((0, 0.012, 0.004)), (0.031, 0.024, 0.03))        # Nase
    ell(V3(J, 'snout') + Vector((0, 0.05, -0.036)), (0.025, 0.032, 0.018))       # Kinn
    # Schwanz
    cap(V3(J, 'tail0'), V3(J, 'tail1'), 0.04)
    cap(V3(J, 'tail1'), V3(J, 'tail2'), 0.032)
    # Beine
    for sx in (1, -1):
        x = sx * lx
        P = lambda n, dx=0.0: V3(J, n, x + sx * dx)
        cap(P('shoulder'), P('elbow'), 0.055)                     # Oberarm
        cap(P('elbow'), P('carpus') + Vector((0, 0, 0.06)), 0.038)  # Unterarm (Muskel oben)
        cap(P('carpus') + Vector((0, 0, 0.06)), P('carpus'), 0.03)
        ell(P('carpus'), (0.028, 0.03, 0.03))                     # Vorderfußwurzel
        cap(P('carpus'), P('ffet'), 0.019)                        # Röhrbein
        ell(P('ffet'), (0.022, 0.024, 0.022))                     # Fessel
        cap(P('ffet'), P('ftoe') + Vector((0, 0.005, 0.03)), 0.02)
        ell(P('ftoe') + Vector((0, 0.0, 0.025)), (0.024, 0.034, 0.026), (-0.3, 0, 0))   # Huf
        cap(P('hip'), P('stifle'), 0.075)                          # Oberschenkel
        cap(P('stifle'), P('hock') + Vector((0, -0.03, 0.05)), 0.045)  # Unterschenkel
        cap(P('hock') + Vector((0, -0.03, 0.05)), P('hock'), 0.03)
        ell(P('hock') + Vector((0, 0.015, 0)), (0.026, 0.034, 0.03))   # Sprunggelenk mit Fersenhöcker
        cap(P('hock'), P('hfet'), 0.019)
        ell(P('hfet'), (0.022, 0.024, 0.022))
        cap(P('hfet'), P('htoe') + Vector((0, 0.005, 0.03)), 0.02)
        ell(P('htoe') + Vector((0, 0.0, 0.025)), (0.024, 0.034, 0.026), (-0.3, 0, 0))
    return E


def body_mesh(S):
    mb = bpy.data.metaballs.new(S['name'] + '_mb')
    mb.resolution = 0.011
    mb.threshold = 0.6
    ob = bpy.data.objects.new('mb_' + S['name'], mb)
    bpy.context.scene.collection.objects.link(ob)
    for e in deer_shapes(S):
        el = mb.elements.new()
        el.stiffness = 2.0
        if e[0] == 'ell':
            _, c, a, rot = e
            r = max(a) / MB_K
            el.type = 'ELLIPSOID'
            el.radius = r
            el.co = c
            el.size_x, el.size_y, el.size_z = (a[0] / (r * MB_K), a[1] / (r * MB_K), a[2] / (r * MB_K))
            el.rotation = Euler(rot).to_quaternion()
        else:
            _, p0, p1, R = e
            d = p1 - p0
            el.type = 'CAPSULE'
            el.radius = R / MB_K
            el.co = (p0 + p1) / 2
            el.size_x = d.length / 2
            el.rotation = Vector((1, 0, 0)).rotation_difference(d.normalized())
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    body = bpy.data.objects.new('body_' + S['name'], me)
    bpy.context.scene.collection.objects.link(body)
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bm.to_mesh(me); bm.free()
    tri = sum(len(p.vertices) - 2 for p in me.polygons)
    if tri > S['tris']:
        dec = body.modifiers.new('dec', 'DECIMATE')
        dec.ratio = S['tris'] / tri
        bpy.ops.object.modifier_apply(modifier='dec')
    sm = body.modifiers.new('sm', 'SMOOTH')
    sm.factor, sm.iterations = 0.4, 2
    bpy.ops.object.modifier_apply(modifier='sm')
    bpy.ops.object.shade_smooth()
    paint_body(body, S)
    return body


def _ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))) if b != a else float(x >= a)
    return t * t * (3 - 2 * t)


def paint_body(ob, S):
    """Fellfarben als weich verlaufende Vertex-Farben (statt harter Materialgrenzen je Fläche):
    Grundfell, dunkler Rücken, heller Bauch/Kehle/Kinn, weißer Spiegel, dunkle Schnauze, dunkler Augenring,
    Beine unten etwas grauer. Material: weiß (furPaint) × Vertex-Farbe; Hufe eigenes Material."""
    f0 = S['fur']
    for n in ('furPaint', 'hoof'):
        ob.data.materials.append(mat(n))
    me = ob.data
    J = S['J']
    sy, sz = J['snout']
    eyes_c = [Vector((sd * 0.056, J['skull'][0] - 0.045, J['skull'][1] + 0.012)) for sd in (1, -1)]
    C = {k: Vector(srgb(COLORS[k])[:3]) for k in (f0, f0 + 'Back', f0 + 'Light', f0 + 'Rump', f0 + 'Inner',
                                                       'muzzleDark', 'hoof')}
    cols = []
    for v in me.vertices:
        c, n = v.co, v.normal
        col = C[f0].copy()
        mix = lambda k, w: col.__setitem__(slice(0, 3), col.lerp(C[k], max(0.0, min(1.0, w))))
        # dunkler Rückenstreifen
        mix(f0 + 'Back', _ss(0.55, 0.92, n.z) * _ss(0.86, 0.95, c.z) * _ss(-0.45, -0.3, c.y) * (1 - _ss(0.45, 0.55, c.y)))
        # Beine innen und unten
        mix(f0 + 'Inner', (1 - _ss(0.4, 0.6, c.z)) * 0.6)
        # heller Bauch
        mix(f0 + 'Light', _ss(-0.3, -0.75, n.z) * (1 - _ss(0.3, 0.42, abs(c.y))) * (1 - _ss(0.7, 0.8, c.z)))
        # Kehle und Kinn hell
        mix(f0 + 'Light', _ss(-0.15, -0.6, n.z) * _ss(-0.62, -0.7, c.y) * _ss(1.06, 1.14, c.z) * 0.9)
        # Spiegel am Hinterteil, Schwanzunterseite
        mix(f0 + 'Rump', _ss(0.15, 0.5, n.y) * _ss(0.38, 0.46, c.y) * _ss(0.6, 0.7, c.z))
        # dunkle Schnauze vor den Augen (zur Nase hin) und Augenring
        mix('muzzleDark', _ss(sy + 0.1, sy + 0.02, c.y) * _ss(1.12, 1.17, c.z) * 0.55)
        for e in eyes_c:
            mix('muzzleDark', (1 - _ss(0.018, 0.036, (c - e).length)) * 0.75)
        cols.append(col)
    att = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, col in enumerate(cols):
        att.data[i].color = (col.x, col.y, col.z, 1.0)
    me.color_attributes.active_color = att
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    for f in me.polygons:
        f.material_index = 1 if f.center.z < 0.052 else 0


# ---------------------------------------------------------------------------
#  Anbauteile (je ein eigenes Objekt; Gewicht 100 % auf einem Knochen)
# ---------------------------------------------------------------------------
def new_obj(name, bm, mats):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for m in mats:
        me.materials.append(mat(m))
    for p in me.polygons:
        p.use_smooth = True
    return ob


def ellipsoid(bm, c, r, rot=Matrix.Identity(3), seg=(10, 7), mi=0):
    res = bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
    vs = res['verts']
    for v in vs:
        v.co = c + rot @ Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
    for f in {f for v in vs for f in v.link_faces}:
        f.material_index = mi
    return vs


def ear_base(S, side):
    sk = V3(S['J'], 'skull')
    return sk + Vector((side * 0.042, 0.035, 0.05))


def ear(S, side):
    """Löffelförmiges Ohr: außen Fell, innen heller; Drehpunkt an der Ohrwurzel"""
    bm = bmesh.new()
    L = 0.185 if not S['stag'] else 0.16
    rows, cols = (9, 9) if not LOD else (6, 6)
    grid = []
    for i in range(rows + 1):
        t = i / rows
        w = 0.07 * math.sin(min(1, t * 1.08) * math.pi) ** 0.62 + 0.01
        row = []
        for j in range(cols + 1):
            u = j / cols * 2 - 1
            x = u * w
            cup = 0.036 * (1 - u * u) * math.sin(min(1.0, t * 1.15) * math.pi) ** 0.8   # tiefe Schale nach vorne
            row.append(bm.verts.new((x, -cup, t * L)))
        grid.append(row)
    rim = set()
    for i in range(rows):
        for j in range(cols):
            f = bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
            if i == rows - 1:
                rim.add(f)                                    # nur die Ohrspitze dunkel
    # Dicke (Rückseite)
    edge_c = [f.calc_center_median() for f in rim]
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    for f in bm.faces:
        c = f.calc_center_median()
        near_rim = any((c - e).length < 0.012 for e in edge_c)
        f.material_index = 2 if near_rim else (1 if f.normal.y < -0.3 else 0)
    base = ear_base(S, side)
    rot = Euler((D(-5), D(side * 62), D(side * -30))).to_matrix()   # schräg nach außen, Schale nach vorne
    for v in bm.verts:
        v.co = base + rot @ v.co
    return new_obj(f'ear_{"L" if side > 0 else "R"}', bm, [S['fur'], 'earInnerDeer', 'earRim']), base


def eyes(S):
    """Große dunkle Augen mit Glanzpunkt und Oberlid (Fell), dazu der glänzende Nasenspiegel"""
    bm = bmesh.new()
    for side in (1, -1):
        c = V3(S['J'], 'skull') + Vector((side * 0.056, -0.045, 0.012))
        rot = Euler((0, 0, D(side * -25))).to_matrix()
        es = (12, 8) if not LOD else (8, 6)
        ellipsoid(bm, c, (0.016, 0.024, 0.021), rot, seg=es, mi=0)
        ellipsoid(bm, c + Vector((side * 0.0135, -0.011, 0.009)), (0.0035, 0.0035, 0.0035), seg=(6, 4), mi=1)
        # Oberlid: obere Hälfte einer etwas größeren Schale, leicht über das Auge gezogen
        vs = ellipsoid(bm, c + Vector((side * 0.002, 0.0, 0.004)), (0.0182, 0.027, 0.0185), rot, seg=es, mi=2)
        bmesh.ops.delete(bm, geom=[v for v in vs if v.co.z < c.z + 0.011], context='VERTS')
    sn = V3(S['J'], 'snout')
    vs = ellipsoid(bm, sn + Vector((0, -0.021, 0.008)), (0.028, 0.017, 0.023), seg=(10, 6), mi=3)   # Nasenspiegel
    for sd in (1, -1):                                                                          # Nasenlöcher
        ellipsoid(bm, sn + Vector((sd * 0.013, -0.036, 0.003)), (0.006, 0.004, 0.009), seg=(6, 4), mi=0)
    return new_obj('eyes', bm, ['pupil', 'eye_glint', S['fur'], 'nose'])


def tube(bm, pts, radii, mi=0, ring=6):
    """Röhre entlang Punkten (Geweih, Fell-Strähnen)"""
    prev = None
    for i, (p, r) in enumerate(zip(pts, radii)):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized()
        b = d.cross(a)
        cur = [bm.verts.new(p + (a * math.cos(k * 2 * math.pi / ring) + b * math.sin(k * 2 * math.pi / ring)) * r) for k in range(ring)]
        if prev:
            for k in range(ring):
                f = bm.faces.new((prev[k], prev[(k + 1) % ring], cur[(k + 1) % ring], cur[k]))
                f.material_index = mi
        prev = cur
    tip = bm.verts.new(pts[-1] + (pts[-1] - pts[-2]).normalized() * radii[-1] * 1.5)
    for k in range(ring):
        f = bm.faces.new((prev[k], prev[(k + 1) % ring], tip))
        f.material_index = mi


def curve(p0, p1, bend, n=6):
    """Gebogene Linie p0→p1, in der Mitte um `bend` verschoben"""
    return [p0.lerp(p1, i / (n - 1)) + bend * math.sin(math.pi * i / (n - 1)) for i in range(n)]


def antlers(S):
    """Rothirsch-Geweih: Stange nach hinten-oben-außen, Augsprosse, Mittelsprosse, Krone mit 3 Enden"""
    bm = bmesh.new()
    ring = 8 if not LOD else 5
    for s in (1, -1):
        base = V3(S['J'], 'skull') + Vector((s * 0.035, 0.01, 0.06))
        beam = [base, base + Vector((s * 0.09, 0.04, 0.08)), base + Vector((s * 0.2, 0.1, 0.17)),
                base + Vector((s * 0.29, 0.15, 0.28)), base + Vector((s * 0.33, 0.14, 0.4)),
                base + Vector((s * 0.31, 0.1, 0.5))]
        r = [0.03, 0.026, 0.023, 0.02, 0.018, 0.016]
        tube(bm, beam, r, 0, ring)
        # Rose: knotiger Kranz am Ansatz
        for k in range(9):
            a = 2 * math.pi * k / 9
            ellipsoid(bm, base + Vector((math.cos(a) * 0.03, math.sin(a) * 0.03, 0.014)), (0.011, 0.011, 0.009),
                      seg=(6, 4), mi=2)
        # Augsprosse (nach vorne), Mittelsprosse, Kronenenden
        for root, tip, rr in ((beam[1], beam[1] + Vector((s * 0.02, -0.17, 0.06)), 0.018),
                              (beam[2], beam[2] + Vector((s * 0.03, -0.14, 0.07)), 0.016),
                              (beam[4], beam[4] + Vector((s * -0.03, -0.1, 0.12)), 0.014),
                              (beam[5], beam[5] + Vector((s * 0.07, 0.05, 0.11)), 0.013),
                              (beam[5], beam[5] + Vector((s * -0.06, -0.02, 0.12)), 0.013)):
            pts = curve(root, tip, Vector((0, 0, 0.03)), 5)
            tube(bm, pts, [rr * (1 - 0.6 * i / 4) for i in range(5)], 0, ring)
    # Helle Spitzen: Flächen oberhalb/außen der Enden
    ob = new_obj('antlers', bm, ['antler', 'antlerTip', 'antlerBase'])
    tips = []
    for v in ob.data.vertices:
        pass
    # Spitzen erkennen: Abstand zur Stange groß → hell (einfach: oberes Drittel jeder Sprosse über Höhe/Front)
    for p in ob.data.polygons:
        c = p.center
        if p.material_index == 2:
            continue
        if c.z > 1.98 or c.y < -0.84 or (c.y < -0.78 and c.z > 1.62) or abs(c.x) > 0.43:
            p.material_index = 1
        elif c.z < 1.5:
            p.material_index = 2                             # Stange unten dunkler (Perlung)
    return ob


def fur_cards(S, region='mane'):
    """Fell-Karten: schmale, leicht gebogene Strähnen (Mähne am Hals des Hirschs, Schwanz, Brust)"""
    rnd = random.Random(7)
    bm = bmesh.new()
    n = (90 if region == 'mane' else 26) // (2 if LOD else 1)
    for i in range(n):
        if region == 'mane':
            t = rnd.random() * 0.85
            J = S['J']
            a0, a1 = V3(J, 'neck0') + Vector((0, 0.02, -0.03)), V3(J, 'head')
            ax = a0.lerp(a1, t)
            ang = rnd.uniform(-2.4, 2.4)                     # rund um den Hals, oben weniger
            if abs(ang) < 0.7:
                continue
            r = (0.09 * S['t'] * (1 - t) + 0.068 * t) * 0.95
            nrm = (a1 - a0).normalized()
            up = nrm.cross(Vector((1, 0, 0))).normalized()
            if up.z < 0:
                up = -up
            root = ax + Vector((math.sin(ang) * r, 0, 0)) + up * math.cos(ang) * r
            L = rnd.uniform(0.07, 0.13) * (1.3 if abs(ang) > 2 else 1)
            dirv = Vector((math.sin(ang) * 0.3, rnd.uniform(-0.1, 0.2), -1)).normalized()
        else:
            root = V3(S['J'], 'tail1') + Vector((rnd.uniform(-0.025, 0.025), rnd.uniform(0, 0.04), rnd.uniform(-0.02, 0.03)))
            L = rnd.uniform(0.05, 0.09)
            dirv = Vector((rnd.uniform(-0.3, 0.3), 0.4, -1)).normalized()
        side = dirv.cross(Vector((0, 1, 0))).normalized() if abs(dirv.y) < 0.9 else Vector((1, 0, 0))
        w = rnd.uniform(0.012, 0.02)
        a = bm.verts.new(root - side * w)
        b = bm.verts.new(root + side * w)
        mid = root + dirv * L * 0.55 + Vector((0, 0.01, 0))
        c = bm.verts.new(mid + side * w * 0.6)
        d = bm.verts.new(mid - side * w * 0.6)
        e = bm.verts.new(root + dirv * L)
        bm.faces.new((a, b, c, d))
        bm.faces.new((d, c, e))
    mats = [S['fur'] + 'Mane' if region == 'mane' else S['fur'] + 'Rump']
    if region == 'mane':
        COLORS.setdefault(mats[0], COLORS.get('furStagMane'))
    ob = new_obj('fur_' + region, bm, mats)
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


# ---------------------------------------------------------------------------
#  Skelett
# ---------------------------------------------------------------------------
def bone_table(S):
    """Knochen: Name → (Kopf, Ende, Eltern). Lokale X-Achse = Welt-X (Nicken)."""
    J, lx = S['J'], S['leg_x']
    P = lambda n, x=0.0: V3(J, n, x)
    sk = P('skull')
    B = {
        'root':   (Vector((0, 0.05, 0.0)), Vector((0, -0.25, 0.0)), None),
        'pelvis': (Vector((0, 0.44, 0.94)), Vector((0, 0.16, 0.96)), 'root'),
        'spine':  (Vector((0, 0.16, 0.96)), Vector((0, -0.14, 0.97)), 'pelvis'),
        'chest':  (Vector((0, -0.14, 0.97)), Vector((0, -0.38, 0.93)), 'spine'),
        'neck1':  (Vector((0, -0.38, 0.93)), P('neck1'), 'chest'),
        'neck2':  (P('neck1'), P('head'), 'neck1'),
        'head':   (P('head'), P('snout'), 'neck2'),
        'ear.L':  (ear_base(S, 1), ear_base(S, 1) + Vector((0.07, 0.02, 0.09)), 'head'),
        'ear.R':  (ear_base(S, -1), ear_base(S, -1) + Vector((-0.07, 0.02, 0.09)), 'head'),
        'tail1':  (P('tail0'), P('tail1'), 'pelvis'),
        'tail2':  (P('tail1'), P('tail2'), 'tail1'),
    }
    for s_, sx in (('L', 1), ('R', -1)):
        x = sx * lx
        B[f'scap.{s_}'] = (Vector((0.06 * sx, -0.26, 0.98)), P('shoulder', x), 'chest')
        B[f'arm.{s_}'] = (P('shoulder', x), P('elbow', x), f'scap.{s_}')
        B[f'farm.{s_}'] = (P('elbow', x), P('carpus', x), f'arm.{s_}')
        B[f'fcan.{s_}'] = (P('carpus', x), P('ffet', x), f'farm.{s_}')
        B[f'fhoof.{s_}'] = (P('ffet', x), P('ftoe', x), f'fcan.{s_}')
        B[f'thigh.{s_}'] = (P('hip', x), P('stifle', x), 'pelvis')
        B[f'shin.{s_}'] = (P('stifle', x), P('hock', x), f'thigh.{s_}')
        B[f'hcan.{s_}'] = (P('hock', x), P('hfet', x), f'shin.{s_}')
        B[f'hhoof.{s_}'] = (P('hfet', x), P('htoe', x), f'hcan.{s_}')
    return B


def make_rig(S):
    arm = bpy.data.armatures.new(S['name'] + '_rig')
    rig = bpy.data.objects.new('rig_' + S['name'], arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    B = bone_table(S)
    for n, (h, t, par) in B.items():
        eb = arm.edit_bones.new(n)
        eb.head, eb.tail = h, t
        y = (t - h).normalized()
        eb.align_roll(Vector((1, 0, 0)).cross(y) if abs(y.x) < 0.9 else Vector((0, 0, 1)))   # lokale X = Welt-X (Nicken)
        if par:
            eb.parent = arm.edit_bones[par]
            eb.use_connect = (arm.edit_bones[par].tail - h).length < 1e-4
        if n == 'root':
            eb.use_deform = False
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in rig.pose.bones:
        pb.rotation_mode = 'XYZ'
    return rig


def bind(rig, body, rigid):
    """Körper: automatische Gewichte; Anbauteile: 100 % auf ihrem Knochen"""
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    # Hufe fest am Huf-Knochen (sonst ziehen Nachbarknochen)
    unweighted = [v.index for v in body.data.vertices if not v.groups]
    if unweighted:
        print('ohne Gewicht:', len(unweighted))
    for ob, bone in rigid:
        vg = ob.vertex_groups.new(name=bone)
        vg.add([v.index for v in ob.data.vertices], 1.0, 'REPLACE')
        ob.parent = rig
        mod = ob.modifiers.new('arm', 'ARMATURE')
        mod.object = rig


# ---------------------------------------------------------------------------
#  Animation
# ---------------------------------------------------------------------------
REST_IDLE = {}


def key(rig, frame, pose):
    """pose: {Knochen: (rx, ry, rz) in Grad} (rx = Nicken um die Querachse), 'loc': Körperversatz (x, y, z)"""
    for pb in rig.pose.bones:
        r = pose.get(pb.name, (0, 0, 0))
        pb.rotation_euler = (D(r[0]), D(r[1]), D(r[2]))
        pb.keyframe_insert('rotation_euler', frame=frame)
    root = rig.pose.bones['root']
    l = pose.get('loc', (0, 0, 0))
    # root zeigt nach −Y: lokale Achsen (x = Welt-X, y = −Welt-Y, z = Welt-Z)
    root.location = (l[0], -l[1], l[2]) if False else Vector(l) @ rig.data.bones['root'].matrix_local.to_3x3()
    root.keyframe_insert('location', frame=frame)


def action(rig, name, frames, cyclic=True):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for f, pose in frames:
        key(rig, f, pose)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, int(frames[0][0]), act)
    rig.animation_data.action = None


def add(*ps):
    out = {}
    for p in ps:
        for k, v in p.items():
            o = out.get(k, (0, 0, 0))
            out[k] = tuple(a + b for a, b in zip(o, v))
    return out


def cycle(n, fn, steps=12):
    fr = [(round(n * i / steps), fn(i / steps)) for i in range(steps)]
    fr.append((n, fn(0)))
    return fr


def leg(phase, duty, swing, lift, front):
    """Ein Bein im Gangzyklus. phase 0..1, duty = Anteil am Boden. Gibt Knochenwinkel zurück.
    Positive x-Drehung schwingt ein senkrechtes Bein nach hinten."""
    p = phase % 1.0
    if p < duty:                      # Standphase: von vorne nach hinten
        u = -swing + 2 * swing * (p / duty)
        fl = 0.0
    else:                             # Schwungphase: Bein angehoben nach vorne
        q = (p - duty) / (1 - duty)
        u = swing - 2 * swing * (0.5 - 0.5 * math.cos(q * math.pi))
        fl = math.sin(q * math.pi) * lift
    if front:
        return {'arm': (u * 0.5 - fl * 0.35, 0, 0), 'farm': (u * 0.5 - fl * 0.25, 0, 0),
                'fcan': (fl * 1.6, 0, 0), 'fhoof': (fl * 0.6 + max(0, u) * 0.4, 0, 0)}
    return {'thigh': (u * 0.8 - fl * 0.3, 0, 0), 'shin': (u * 0.2 + fl * 0.55, 0, 0),
            'hcan': (-fl * 0.9 - u * 0.2, 0, 0), 'hhoof': (fl * 0.7 + max(0, u) * 0.4, 0, 0)}


def legs(offs, duty, swing, lift, t):
    """offs: Phasenversatz je Bein {'fL': .., 'fR': .., 'hL': .., 'hR': ..}"""
    out = {}
    for k, o in offs.items():
        front = k[0] == 'f'
        for b, r in leg(t + o, duty, swing, lift, front).items():
            out[f'{b}.{k[1]}'] = r
    return out


def ears(l, r, rz=0):
    return {'ear.L': (l, 0, rz), 'ear.R': (r, 0, -rz)}


def animate(rig, S):
    s, c, pi = math.sin, math.cos, math.pi

    def breathe(t, amt=1.0):
        b = s(t * 2 * pi)
        return {'spine': (0.6 * b * amt, 0, 0), 'chest': (-0.6 * b * amt, 0, 0), 'neck1': (0.8 * b * amt, 0, 0),
                'loc': (0, 0, 0.003 * b * amt)}

    # --- Idle: atmen, Ohren spielen, Schwanz zuckt -----------------------------------
    def idle(t):
        e = 18 * max(0, s(t * 2 * pi * 2 + 1)) ** 8
        return add(breathe(t), ears(-5 + e, -5, 10), {'tail1': (-8 * max(0, s(t * 2 * pi * 3)) ** 6, 0, 0),
                                                       'head': (-3, 0, 2 * s(t * 2 * pi))})
    action(rig, 'Idle', cycle(75, idle, 15))

    # --- Umschauen (Idle-Variante) -----------------------------------------------------
    look = [(0, {}), (12, {'neck1': (-6, 0, 10), 'neck2': (-4, 0, 14), 'head': (-6, 0, 8), **ears(-20, 10, 20)}),
            (30, {'neck1': (-6, 0, 12), 'neck2': (-4, 0, 16), 'head': (-4, 0, 10), **ears(-25, 15, 25)}),
            (42, {'neck1': (-6, 0, -10), 'neck2': (-4, 0, -14), 'head': (-6, 0, -8), **ears(10, -20, 20)}),
            (60, {'neck1': (-6, 0, -12), 'neck2': (-4, 0, -16), 'head': (-4, 0, -10), **ears(15, -25, 25)}), (75, {})]
    action(rig, 'IdleLook', [(f, add(idle(f / 75 % 1), p)) for f, p in look], cyclic=False)
    # --- Ohren drehen, Schwanz wedeln, Gewicht verlagern (Idle-Variante) ---------------
    shift = [(0, {}), (8, {**ears(25, -15, 35), 'tail1': (-25, 0, 15), 'tail2': (-20, 0, 15)}),
             (14, {**ears(-10, 20, 35), 'tail1': (-25, 0, -15), 'tail2': (-20, 0, -15)}),
             (20, {**ears(25, -15, 35), 'tail1': (-25, 0, 15)}),
             (34, {'loc': (0.02, 0, 0), 'pelvis': (0, 0, 2), 'arm.R': (-8, 0, 0), 'fcan.R': (30, 0, 0)}),
             (44, {'loc': (0.02, 0, 0), 'pelvis': (0, 0, 2)}), (60, {})]
    action(rig, 'IdleShift', [(f, add(idle(f / 75 % 1), p)) for f, p in shift], cyclic=False)

    # --- Grasen: Kopf zum Boden, kauen, ab und zu ein Ohr -------------------------------
    def graze(t):
        chew = s(t * 2 * pi * 6)
        return add(breathe(t, 0.6), {'chest': (6, 0, 0), 'neck1': (52, 0, 4), 'neck2': (30, 0, 3), 'head': (18 + 2 * chew, 0, 2),
                                    'arm.L': (-6, 0, 0), 'arm.R': (4, 0, 0), 'farm.L': (-4, 0, 0)},
                   ears(10 + 15 * max(0, s(t * 2 * pi * 2)) ** 6, 10, 15), {'tail1': (-6 * max(0, s(t * 2 * pi * 3 + 2)) ** 6, 0, 0)})
    action(rig, 'Graze', cycle(75, graze, 15))

    # --- Erschrecken: Kopf hoch, Ohren nach vorne, Schwanz hoch, mit dem Vorderhuf stampfen
    alert = [(0, {}), (5, {'neck1': (-14, 0, 0), 'neck2': (-14, 0, 0), 'head': (-10, 0, 0), **ears(-35, -35, -10),
                           'tail1': (-45, 0, 0), 'tail2': (-30, 0, 0), 'loc': (0, 0.02, 0.01)}),
             (12, {'neck1': (-16, 0, 4), 'neck2': (-14, 0, 2), 'head': (-10, 0, 0), **ears(-40, -40, -10),
                   'tail1': (-50, 0, 0), 'tail2': (-30, 0, 0), 'arm.L': (-30, 0, 0), 'fcan.L': (60, 0, 0), 'loc': (0, 0.02, 0.01)}),
             (16, {'neck1': (-16, 0, 4), 'neck2': (-14, 0, 2), 'head': (-10, 0, 0), **ears(-40, -40, -10),
                   'tail1': (-50, 0, 0), 'tail2': (-30, 0, 0), 'loc': (0, 0.02, 0.0)}),
             (30, {'neck1': (-16, 0, -4), 'neck2': (-14, 0, -2), 'head': (-10, 0, 0), **ears(-40, -40, -10),
                   'tail1': (-50, 0, 0), 'tail2': (-30, 0, 0), 'loc': (0, 0.02, 0.01)})]
    action(rig, 'Alert', alert, cyclic=False)

    # --- Gehen (Viertakt), Traben (diagonal), Galopp, Sprung -----------------------------
    def gait(offs, duty, swing, lift, bob, pitch, neck, spine_flex=0, tail=0):
        def f(t):
            p = legs(offs, duty, swing, lift, t)
            b = s(t * 2 * pi * 2)
            g = s(t * 2 * pi)
            p.update(add(p, {'loc': (0, 0, bob * b), 'pelvis': (pitch * g + spine_flex * g, 0, 0),
                             'spine': (-spine_flex * g, 0, 0), 'chest': (-spine_flex * 0.5 * g, 0, 0),
                             'neck1': (neck[0] + neck[1] * b, 0, 0), 'head': (neck[2] - neck[1] * 0.5 * b, 0, 0),
                             'tail1': (tail, 0, 0)}, ears(-10, -10, 10)))
            return p
        return f
    action(rig, 'Walk', cycle(30, gait({'hL': 0, 'fL': 0.25, 'hR': 0.5, 'fR': 0.75}, 0.65, 18, 40, 0.012, 1.2, (8, 3, -4)), 16))
    action(rig, 'Trot', cycle(18, gait({'fL': 0, 'hR': 0, 'fR': 0.5, 'hL': 0.5}, 0.45, 24, 55, 0.03, 1.5, (2, 4, -2)), 12))

    def gallop(t):
        p = legs({'hL': 0.0, 'hR': 0.08, 'fL': 0.42, 'fR': 0.52}, 0.32, 38, 70, t)
        g = s(t * 2 * pi)
        p.update(add(p, {'loc': (0, 0, 0.09 * max(0, s(t * 2 * pi + 0.6)) - 0.02),
                         'pelvis': (-9 * g, 0, 0), 'spine': (8 * g, 0, 0), 'chest': (4 * g, 0, 0),
                         'neck1': (-8 + 8 * g, 0, 0), 'head': (2 - 5 * g, 0, 0), 'tail1': (-55, 0, 0), 'tail2': (-20, 0, 0)},
                     ears(-30, -30, 0)))
        return p
    action(rig, 'Run', cycle(13, gallop, 13))

    jump = [(0, {}),
            (6, {'loc': (0, 0, -0.08), 'thigh.L': (-20, 0, 0), 'thigh.R': (-20, 0, 0), 'shin.L': (25, 0, 0), 'shin.R': (25, 0, 0),
                 'hcan.L': (-25, 0, 0), 'hcan.R': (-25, 0, 0), 'pelvis': (8, 0, 0), 'neck1': (10, 0, 0)}),
            (12, {'loc': (0, -0.1, 0.45), 'pelvis': (-10, 0, 0), 'thigh.L': (40, 0, 0), 'thigh.R': (40, 0, 0),
                  'hcan.L': (20, 0, 0), 'hcan.R': (20, 0, 0), 'arm.L': (-45, 0, 0), 'arm.R': (-45, 0, 0),
                  'fcan.L': (110, 0, 0), 'fcan.R': (110, 0, 0), 'farm.L': (-20, 0, 0), 'farm.R': (-20, 0, 0),
                  'neck1': (-4, 0, 0), 'tail1': (-50, 0, 0), **ears(-35, -35, 0)}),
            (18, {'loc': (0, -0.2, 0.42), 'pelvis': (6, 0, 0), 'thigh.L': (30, 0, 0), 'thigh.R': (30, 0, 0),
                  'shin.L': (30, 0, 0), 'shin.R': (30, 0, 0), 'hcan.L': (-40, 0, 0), 'hcan.R': (-40, 0, 0),
                  'arm.L': (-20, 0, 0), 'arm.R': (-20, 0, 0), 'fcan.L': (40, 0, 0), 'fcan.R': (40, 0, 0), 'tail1': (-40, 0, 0)}),
            (24, {'loc': (0, -0.25, -0.05), 'arm.L': (10, 0, 0), 'arm.R': (10, 0, 0), 'neck1': (10, 0, 0), 'pelvis': (6, 0, 0),
                  'thigh.L': (-10, 0, 0), 'thigh.R': (-10, 0, 0), 'shin.L': (25, 0, 0), 'shin.R': (25, 0, 0)}),
            (30, {})]
    action(rig, 'Jump', jump, cyclic=False)


# ---------------------------------------------------------------------------
def build(name):
    S = SPECS[name]()
    body = body_mesh(S)
    rigid = []
    for side in (1, -1):
        e, _ = ear(S, side)
        rigid.append((e, 'ear.L' if side > 0 else 'ear.R'))
    rigid.append((eyes(S), 'head'))
    if S['stag']:
        rigid.append((antlers(S), 'head'))
        rigid.append((fur_cards(S, 'mane'), 'neck1'))
    rigid.append((fur_cards(S, 'tail'), 'tail1'))
    # Größe (Hirsch): alles skalieren, bevor das Skelett gebaut wird
    k = S['scale']
    if k != 1:
        for ob in [body] + [r[0] for r in rigid]:
            for v in ob.data.vertices:
                v.co *= k
        S['J'] = {n: (v[0] * k, v[1] * k) for n, v in S['J'].items()}
        S['leg_x'] *= k
    rig = make_rig(S)
    bind(rig, body, rigid)
    animate(rig, S)
    parts = [body] + [r[0] for r in rigid]
    tri = {p.name: sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts}
    print('Dreiecke:', tri, 'gesamt', sum(tri.values()))
    return rig


def export(rig, path):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in [rig, *rig.children_recursive]:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_force_sampling=True, export_def_bones=False, export_skins=True,
                              export_morph=False, export_apply=False, export_vertex_color='ACTIVE')


def render_preview(rig, folder, name):
    """Kontrollbilder: Seite, 3/4 vorne, Kopf; je Animation ein Bild"""
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_shadows = True
    scene.render.resolution_x, scene.render.resolution_y = 900, 700
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.lens = 50
    os.makedirs(folder, exist_ok=True)
    shots = [('seite', Vector((4.2, -0.2, 1.1)), Vector((0, 0, 0.9))),
             ('vorne34', Vector((2.2, -3.2, 1.6)), Vector((0, -0.1, 0.95))),
             ('kopf', Vector((0.8, -1.5, 1.5)), Vector((0, -0.66, 1.3)))]
    tracks = {t.name: t for t in rig.animation_data.nla_tracks}
    for an, fr in (('Idle', 0), ('Graze', 20), ('Alert', 14), ('Walk', 8), ('Trot', 5), ('Run', 3), ('Run', 9), ('Jump', 12)):
        for t in tracks.values():
            t.mute = t.name != an
        scene.frame_set(fr)
        for sn, pos, look in shots:
            if an != 'Idle' and sn != 'seite':
                continue
            cam.location = pos * S_SCALE.get(name, 1)
            cam.rotation_euler = (look * S_SCALE.get(name, 1) - cam.location).to_track_quat('-Z', 'Y').to_euler()
            scene.render.filepath = os.path.join(folder, f'{name}_{an}{fr}_{sn}.png')
            bpy.ops.render.render(write_still=True)


S_SCALE = {'hirsch': 1.16}

if __name__ == '__main__':
    args = [a for a in sys.argv[1:]]
    names = args[0].split(',') if args and not args[0].startswith('--') else list(SPECS)
    folder = args[args.index('--render') + 1] if '--render' in args else None
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    for n in names:
        clear()
        if n in SPECS:
            rig = build(n)
        else:
            import animal_kit as K        # alle anderen Tiere (Baukasten)
            rig = K.build(n)
        out = os.path.join(OUT, f'tier_{n}{"_lod" if LOD else ""}.glb')
        export(rig, out)
        print('exportiert:', out)
        if folder:
            if n in SPECS:
                render_preview(rig, folder, n)
            else:
                sa = [(x.split(':')[0], int(x.split(':')[1])) for x in shots.split(',')] if shots else None
                K.render_preview(rig, folder, n, sa)
