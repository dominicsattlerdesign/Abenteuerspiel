"""
Werkzeugkasten für Gegenstände (Waffen, Schilde, Rüstungsteile, Wegpunkte):

  - Farben aus ITEM_PALETTE in src/data/palette.js (dieselben Namen wie im Spiel)
  - Materialien: Metall glänzt (metallic, wenig rau), Leder matt mit leichtem Glanz, Stoff ganz matt
  - Netz-Bausteine: Drehkörper (lathe), Querschnitt-Schläuche (sweep), Kästen mit Fase, Nieten
  - Export eines Objekts als .glb und Vorschau-/Icon-Renderszene (warmes Hauptlicht, Fülllicht,
    Kantenlicht, Kontur wie im Spiel)

Alle Gegenstände: 1 Einheit = 1 Meter, Ursprung am Griffpunkt.
"""
import bpy, bmesh, math, os, re
from mathutils import Vector, Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = math.radians


# ---------------------------------------------------------------------------
#  Farben & Materialien
# ---------------------------------------------------------------------------
def _read_palette():
    src = open(os.path.join(ROOT, 'src', 'data', 'palette.js'), encoding='utf-8').read()
    out = {}
    for block in ('PALETTE', 'ITEM_PALETTE'):
        m = re.search(r'export const ' + block + r' = \{(.*?)\n\};', src, re.S)
        for k, v in re.findall(r'(\w+):\s*0x([0-9a-fA-F]{6})', m.group(1)):
            out[k] = int(v, 16)
    return out


COLORS = _read_palette()
# Leuchtende Teile: Name beginnt mit „glow“ → leuchten im Spiel (Bloom)
COLORS.update({'glowRune': 0xe0a85a, 'glowGem': 0x9fc2e0, 'glowAmber': 0xe8a64a, 'glowSeed': 0xf0c060,
               'glowEmber': 0xe8783a, 'glowIce': 0x9fd4e8, 'glowSpark': 0xf0d860,
               'orb': 0x8fa8d0})
METALS = {'iron', 'steel', 'bronze', 'brass', 'oldGold', 'copper', 'frostSteel', 'ironBlade', 'frostBlade'}
ICE = {'glacier', 'glacierDeep'}   # Gletschereis: glatt, leicht selbstleuchtend (wirkt durchscheinend)
LEATHER = {'leatherSaddle', 'leatherNut', 'leatherChestnut'}
CLOTH = {'linen', 'wool', 'moss', 'wine', 'dove', 'hemp', 'furLight', 'furDark', 'feather'}


def srgb(h):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255), 1)


def mat(name):
    """Material nach Palettenname. Metall glänzt, Stoff ist matt, glow… leuchtet."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    col = srgb(COLORS.get(name, 0xff00ff))
    b.inputs['Base Color'].default_value = col
    base = name.rstrip('0123456789')
    if base in METALS:
        b.inputs['Metallic'].default_value = 0.75
        b.inputs['Roughness'].default_value = 0.36
    elif base in LEATHER:
        b.inputs['Roughness'].default_value = 0.62
    elif base in CLOTH:
        b.inputs['Roughness'].default_value = 1.0
    elif base in ICE:
        b.inputs['Roughness'].default_value = 0.12
        b.inputs['Emission Color'].default_value = col
        b.inputs['Emission Strength'].default_value = 0.22
    else:
        b.inputs['Roughness'].default_value = 0.78
    if name.startswith('glow'):
        b.inputs['Emission Color'].default_value = col
        b.inputs['Emission Strength'].default_value = 0.9
    return m


class Mats:
    """Materialliste eines Teils: M('iron') → Index (wird bei Bedarf angehängt)."""
    def __init__(self, *names):
        self.names = []
        for n in names:
            self(n)

    def __call__(self, n):
        if n not in self.names:
            self.names.append(n)
        return self.names.index(n)


def new_obj(name, bm, mats, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for m in mats:
        me.materials.append(mat(m))
    return ob


# ---------------------------------------------------------------------------
#  Netz-Bausteine
# ---------------------------------------------------------------------------
def set_mat(faces, mi):
    for f in faces:
        f.material_index = mi


def faces_of(verts):
    return list({f for v in verts for f in v.link_faces})


def lathe(bm, profile, axis_y=True, segs=8, mi=0, center=Vector(), rot=None, phase=0.0, sx=1.0, sz=1.0):
    """Drehkörper um die Y-Achse: profile = [(y, radius), …] von unten nach oben.
    radius 0 an einem Ende → Spitze statt Deckel. sx/sz: Querschnitt stauchen (oval)."""
    rings = []
    for y, r in profile:
        if r < 1e-6:
            rings.append([Vector((0, y, 0))])
        else:
            rings.append([Vector((math.cos(phase + 2 * math.pi * k / segs) * r * sx, y,
                                  math.sin(phase + 2 * math.pi * k / segs) * r * sz)) for k in range(segs)])
    vr = []
    for ring in rings:
        vs = []
        for p in ring:
            q = rot @ p if rot else p
            vs.append(bm.verts.new(q + center))
        vr.append(vs)
    fs = []
    for a, b in zip(vr, vr[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            for k in range(len(b)):
                fs.append(bm.faces.new((a[0], b[(k + 1) % len(b)], b[k])))
        elif len(b) == 1:
            for k in range(len(a)):
                fs.append(bm.faces.new((a[k], a[(k + 1) % len(a)], b[0])))
        else:
            for k in range(len(a)):
                fs.append(bm.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k])))
    if len(vr[0]) > 1:
        fs.append(bm.faces.new(list(reversed(vr[0]))))
    if len(vr[-1]) > 1:
        fs.append(bm.faces.new(vr[-1]))
    set_mat(fs, mi)
    return fs


def sweep(bm, pts, section, up=None, mi=0, cap=True, twist=0.0, scale=None):
    """Querschnitt (Liste 2D-Punkte (x, z) im Rahmen quer zur Bahn) entlang pts ziehen.
    up: bevorzugte Richtung für die z-Achse des Querschnitts. scale[i]: Größe je Punkt."""
    up = up or Vector((0, 0, 1))
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        z = (up - t * up.dot(t))
        if z.length < 1e-6:
            z = Vector((1, 0, 0)) - t * t.x
        z.normalize()
        x = t.cross(z).normalized()
        a = twist * i / max(1, n - 1)
        ca, sa = math.cos(a), math.sin(a)
        s = scale[i] if scale else 1.0
        if s < 1e-6:
            rings.append([bm.verts.new(p)])
            continue
        rings.append([bm.verts.new(p + (x * (u * ca - v * sa) + z * (u * sa + v * ca)) * s) for u, v in section])
    fs = []
    for a, b in zip(rings, rings[1:]):
        if len(b) == 1:
            for k in range(len(a)):
                fs.append(bm.faces.new((a[k], a[(k + 1) % len(a)], b[0])))
        elif len(a) == 1:
            for k in range(len(b)):
                fs.append(bm.faces.new((a[0], b[(k + 1) % len(b)], b[k])))
        else:
            for k in range(len(a)):
                fs.append(bm.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k])))
    if cap:
        if len(rings[0]) > 2:
            fs.append(bm.faces.new(list(reversed(rings[0]))))
        if len(rings[-1]) > 2:
            fs.append(bm.faces.new(rings[-1]))
    set_mat(fs, mi)
    return fs


def circle(r, n=8, sx=1.0, sz=1.0, phase=0.0):
    return [(math.cos(phase + 2 * math.pi * k / n) * r * sx, math.sin(phase + 2 * math.pi * k / n) * r * sz)
            for k in range(n)]


def box(bm, center, size, rot=None, mi=0, bevel=0.0):
    """Kasten (size = halbe Kantenlängen) mit optionaler Fase."""
    before = set(bm.faces)
    vs = bmesh.ops.create_cube(bm, size=2.0)['verts']
    for v in vs:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel:
        bmesh.ops.bevel(bm, geom=list({e for v in vs for e in v.link_edges}), offset=bevel, segments=1,
                        affect='EDGES', profile=0.5)
    fs = [f for f in bm.faces if f not in before]
    for v in {v for f in fs for v in f.verts}:
        if rot:
            v.co = rot @ v.co
        v.co += center
    set_mat(fs, mi)
    return fs


def plate(bm, poly, u, v, origin=Vector(), thick=0.01, mi=0, thick_fn=None, bevel=0.0):
    """Flache Platte: 2D-Umriss poly [(a, b), …] (gegen den Uhrzeigersinn) in der Ebene
    origin + a·u + b·v, Dicke entlang u×v. thick_fn(a, b) → halbe Dicke je Punkt (z. B. Schneide)."""
    n = u.cross(v).normalized()
    top, bot = [], []
    for a, b in poly:
        t = thick_fn(a, b) if thick_fn else thick
        p = origin + u * a + v * b
        top.append(bm.verts.new(p + n * t))
        bot.append(bm.verts.new(p - n * t))
    fs = [bm.faces.new(top), bm.faces.new(list(reversed(bot)))]
    k = len(poly)
    for i in range(k):
        j = (i + 1) % k
        fs.append(bm.faces.new((top[j], top[i], bot[i], bot[j])))
    if bevel:
        edges = [e for f in fs[2:] for e in f.edges if len(e.link_faces) == 2 and
                 (fs[0] in e.link_faces or fs[1] in e.link_faces)]
        res = bmesh.ops.bevel(bm, geom=list(set(edges)), offset=bevel, segments=1, affect='EDGES', profile=0.5)
        fs = list(set(fs) | set(res['faces']))
        fs = [f for f in fs if f.is_valid]
    set_mat(fs, mi)
    return fs


def rivet(bm, p, n, r=0.008, mi=0):
    """Halbrunde Niete an Punkt p, Normale n."""
    rot = Vector((0, 1, 0)).rotation_difference(n).to_matrix()
    return lathe(bm, [(0, r), (r * 0.5, r * 0.75), (r * 0.8, 0)], segs=6, mi=mi, center=p, rot=rot)


def ico(bm, c, r, mi=0, sub=1, scale=(1, 1, 1)):
    vs = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)['verts']
    for v in vs:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + c
    fs = faces_of(vs)
    set_mat(fs, mi)
    return fs


def gem(bm, c, r, h, mi, n=6, up=Vector((0, 1, 0))):
    """Geschliffener Stein / Kristall (Doppelpyramide)."""
    rot = Vector((0, 1, 0)).rotation_difference(up).to_matrix()
    ring = [bm.verts.new(c + rot @ Vector((math.cos(a) * r, 0, math.sin(a) * r)))
            for a in (2 * math.pi * k / n for k in range(n))]
    top, bot = bm.verts.new(c + rot @ Vector((0, h * 0.6, 0))), bm.verts.new(c - rot @ Vector((0, h * 0.4, 0)))
    fs = []
    for k in range(n):
        j = (k + 1) % n
        fs.append(bm.faces.new((ring[k], ring[j], top)))
        fs.append(bm.faces.new((ring[j], ring[k], bot)))
    set_mat(fs, mi)
    return fs


def leaf(bm, p, normal, up, size, mi, fold=0.012):
    """Blatt (flache Raute mit Mittelknick)."""
    side = up.cross(normal).normalized()
    a = bm.verts.new(p - up * size * 0.1)
    b = bm.verts.new(p + up * size)
    l = bm.verts.new(p + up * size * 0.4 + side * size * 0.3)
    r = bm.verts.new(p + up * size * 0.4 - side * size * 0.3)
    m = bm.verts.new(p + up * size * 0.4 + normal * fold)
    fs = [bm.faces.new(q) for q in ((a, l, m), (l, b, m), (b, r, m), (r, a, m))]
    # Rückseite, damit das Blatt von beiden Seiten sichtbar ist
    m2 = bm.verts.new(p + up * size * 0.4 - normal * fold * 0.3)
    fs += [bm.faces.new(q) for q in ((l, a, m2), (b, l, m2), (r, b, m2), (a, r, m2))]
    set_mat(fs, mi)
    return fs


def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


# ---------------------------------------------------------------------------
#  Export & Render
# ---------------------------------------------------------------------------
def export_glb(objs, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_animations=False, export_apply=False)


def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for me in list(bpy.data.meshes):
        bpy.data.meshes.remove(me)


def add_outline(ob, width=0.004):
    """Dunkle Kontur wie im Spiel (umgedrehte Hülle)."""
    ol = bpy.data.materials.get('outline')
    if not ol:
        ol = bpy.data.materials.new('outline'); ol.use_nodes = True
        ol.use_backface_culling = True
        nt = ol.node_tree; nt.nodes.clear()
        em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = srgb(0x2b1d36)
        out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0], out.inputs[0])
    if 'outline' in ob.data.materials:
        return
    ob.data.materials.append(ol)
    sol = ob.modifiers.new('outline', 'SOLIDIFY')
    sol.thickness = -width; sol.use_flip_normals = True; sol.use_rim = False
    sol.material_offset = len(ob.data.materials) - 1


def stage(res=(256, 256), transparent=True, world=1.1):
    """Renderszene: warmes Hauptlicht, kühles Fülllicht, Kantenlicht von hinten, ortho-Kamera."""
    scene = bpy.context.scene
    for ob in [o for o in bpy.data.objects if o.type in ('LIGHT', 'CAMERA')]:
        bpy.data.objects.remove(ob, do_unlink=True)
    w = bpy.data.worlds.get('stage') or bpy.data.worlds.new('stage')
    scene.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = srgb(0x9a8e80); bg.inputs['Strength'].default_value = world

    def light(name, kind, energy, rot, color, size=None):
        L = bpy.data.lights.new(name, kind); L.energy = energy; L.color = srgb(color)[:3]
        if size is not None:
            L.angle = size
        o = bpy.data.objects.new(name, L); scene.collection.objects.link(o)
        o.rotation_euler = rot
        return o
    light('key', 'SUN', 4.0, (D(48), D(8), D(-38)), 0xffe2b8, D(8))       # warmes Hauptlicht
    light('fill', 'SUN', 1.2, (D(62), 0, D(130)), 0xb8c8ff, D(20))        # kühles Fülllicht
    light('rim', 'SUN', 3.2, (D(-115), 0, D(-15)), 0xfff0d8, D(4))        # Kantenlicht (Glanzkanten)
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in \
        [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.film_transparent = transparent
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    try:
        scene.eevee.taa_render_samples = 32
    except AttributeError:
        pass
    return co


def frame_camera(co, objs, direction=Vector((0, -1, 0.35)), margin=1.12, up=Vector((0, 0, 1))):
    """Ortho-Kamera so ausrichten, dass alle Objekte (Weltkoordinaten) ins Bild passen."""
    pts = [ob.matrix_world @ Vector(c) for ob in objs for c in ob.bound_box]
    ctr = sum(pts, Vector()) / len(pts)
    d = direction.normalized()
    co.location = ctr - d * 10
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    inv = co.matrix_world.inverted() if False else None  # noqa: F841
    rot = co.rotation_euler.to_matrix()
    xs = [(rot.inverted() @ (p - ctr)) for p in pts]
    w = max(abs(v.x) for v in xs) * 2
    h = max(abs(v.y) for v in xs) * 2
    scene = bpy.context.scene
    aspect = scene.render.resolution_x / scene.render.resolution_y
    co.data.ortho_scale = max(w, h * aspect) * margin
    return co


def render(path, backdrop=None):
    """Rendern; backdrop=0xRRGGBB legt das freigestellte Bild auf eine Fläche (Übersichten)."""
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    if backdrop is not None:
        img = bpy.data.images.load(path)
        px = list(img.pixels)
        bgc = [((backdrop >> sh) & 255) / 255 for sh in (16, 8, 0)]
        for i in range(0, len(px), 4):
            a = px[i + 3]
            for c in range(3):
                px[i + c] = px[i + c] * a + bgc[c] * (1 - a)
            px[i + 3] = 1.0
        img.pixels[:] = px
        img.filepath_raw = path
        img.file_format = 'PNG'
        img.save()
        bpy.data.images.remove(img)
