"""
Dorfplatz Sonnental (Schritt 7, „Kaladronien“): Pflaster aus einzelnen Steinen statt Muster-Textur.

  - Steine in Ringen um den Brunnen („Bogenpflaster“), jeder Stein leicht gewölbt und schief verlegt,
    eigene Farbe (Farbe pro Ecke: Stein, dunklere Kante = Schatten in der Fuge)
  - ausgetretene Laufspuren zu den Häusern (heller, glatter, kein Moos), Moos und Gras in den Fugen,
    am Rand und unter der Linde mehr Moos
  - Pfützen in Mulden (eigenes Material „puddle“, der Stein darum ist nass und dunkler)
  - Randsteine (größere Blöcke) und Grasbüschel am Rand

Ergebnis: assets/models/dorfplatz.glb (Grafikstufe hoch) und dorfplatz_lod.glb (Handy: flache Steine,
weniger Büschel). Werte (Radius, Wege, Pfützen) stehen oben in PLATZ, Positionen wie im Spiel
(x, z; Blender-y = −z).

Aufruf:  python blender/build_dorfplatz.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, noise
from kit import material, hex_rgb, srgb_to_lin, PAL
from build_village import clear, OUT

PLATZ = {
    'r0': 2.55,          # innerster Ring (Brunnenbecken r ≈ 2.45)
    'r1': 8.42,          # äußerster Ring, danach Randsteine
    'ring': (0.26, 0.32),   # Breite eines Rings (m)
    'len': 0.36,         # Steinlänge entlang des Rings (m)
    'gap': 0.032,        # Fuge
    # Laufspuren: Richtung (Grad, atan2(z, x) im Spiel) zu Häusern, Wegen und Brücke
    'lanes': [-90, 90, 180, -130, -50, -15, 30, 153],
    # Pfützen: x, z, Radius x, Radius z, Drehung
    'puddles': [(-3.4, 5.6, 0.7, 0.45, 0.4), (6.3, -1.7, 0.6, 0.4, -0.3), (-1.9, -5.4, 0.45, 0.32, 1.1)],
    'linde': (-5.92, -3.15),   # Linde (Moos darunter)
}

STONE = [0xb7a98f, 0xab9d86, 0xc4b79d, 0xa09381, 0xb3a387, 0xbfac8c, 0xa7a290, 0x9c8e7a]
JOINT = 0x4c4337
MOSS = [0x5d6e3e, 0x6f7f45, 0x53633a]
WORN = 0xcdc0a6


def lin(h):
    return Vector(hex_rgb(h))


def mix(a, b, t):
    return a.lerp(b, max(0.0, min(1.0, t)))


def to_bl(x, z, y=0.0):
    """Spiel (x, z, Höhe) -> Blender (x, −z, Höhe)"""
    return Vector((x, -z, y))


def lane_dist(x, z):
    """Abstand zur nächsten Laufspur (Strahl von der Mitte nach außen)"""
    best = 9.0
    for deg in PLATZ['lanes']:
        a = math.radians(deg)
        dx, dz = math.cos(a), math.sin(a)
        t = x * dx + z * dz
        if t < 0:
            continue
        best = min(best, abs(x * dz - z * dx))
    # Ring um den Brunnen ist auch ausgetreten
    best = min(best, abs(math.hypot(x, z) - 3.5) * 1.2)
    return best


def puddle_at(x, z, grow=0.0):
    """> 0 innerhalb einer Pfütze (+ Rand grow)"""
    best = -9
    for (px, pz, rx, rz, rot) in PLATZ['puddles']:
        c, s = math.cos(rot), math.sin(rot)
        u, v = (x - px) * c + (z - pz) * s, -(x - px) * s + (z - pz) * c
        d = 1 - math.hypot(u / (rx + grow), v / (rz + grow))
        best = max(best, d)
    return best


def moss_amount(x, z, rnd):
    r = math.hypot(x, z)
    m = max(0.0, (r - 6.9) / 1.6)                               # Rand
    lx, lz = PLATZ['linde']
    m = max(m, 1 - math.hypot(x - lx, z - lz) / 3.6)            # Schatten der Linde
    m += max(0, noise.noise(Vector((x * 0.55, z * 0.55, 3.1)))) * 0.9
    m *= min(1.0, lane_dist(x, z) / 1.3)                        # Laufspur: kein Moos
    return max(0.0, min(1.0, m))


class Mesh:
    """Sammelt Dreiecke/Vierecke mit Farbe pro Ecke und Material-Index"""
    def __init__(self, name, mats):
        self.name, self.mats = name, mats
        self.v, self.f, self.c, self.m, self.ref = [], [], [], [], []
        self.cur = None   # Bezugspunkt innen/unten: Flächen zeigen von ihm weg (Normalen)

    def vert(self, p):
        self.v.append(p)
        return len(self.v) - 1

    def face(self, idx, cols, mat=0):
        if self.cur is not None:
            n = (self.v[idx[1]] - self.v[idx[0]]).cross(self.v[idx[2]] - self.v[idx[0]])
            c = sum((self.v[i] for i in idx), Vector()) / len(idx)
            if n.dot(c - self.cur) < 0:
                idx = list(reversed(idx))
                cols = list(reversed(cols)) if isinstance(cols, list) else cols
        self.f.append(idx)
        self.c.append(cols)
        self.m.append(mat)

    def build(self, double=False):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        me.update()
        attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        k = 0
        for poly, cols in zip(me.polygons, self.c):
            for j in range(poly.loop_total):
                c = cols[j] if isinstance(cols, list) else cols
                attr.data[poly.loop_start + j].color = (c.x, c.y, c.z, 1.0)
        me.color_attributes.active_color = attr
        for mname in self.mats:
            me.materials.append(vcol_material(mname, double))
        for poly, mi in zip(me.polygons, self.m):
            poly.material_index = mi
            poly.use_smooth = False
        o = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(o)
        return o


def vcol_material(name, double=False):
    """Weißes Material, das die Farbe pro Ecke nutzt (im Spiel: ToonMaterial mit vertexColors)"""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (1, 1, 1, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Col'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    m.use_backface_culling = not double
    return m


# ---------------------------------------------------------------------------
#  Pflaster
# ---------------------------------------------------------------------------
def pavement(rnd, lod=False):
    M = Mesh('platz_pflaster', ['vcolStone'])
    P = PLATZ
    r = P['r0']
    corners = []   # Fugen-Ecken für Grasbüschel
    while r < P['r1'] - 0.12:
        w = rnd.uniform(*P['ring'])
        r2 = min(P['r1'], r + w)
        rm = (r + r2) / 2
        n = max(8, round(2 * math.pi * rm / P['len']))
        weights = [rnd.uniform(0.6, 1.45) for _ in range(n)]
        tot = sum(weights)
        a = rnd.uniform(0, 2 * math.pi)
        for k in range(n):
            da = weights[k] / tot * 2 * math.pi
            stone(M, rnd, r, r2, a, a + da, lod)
            corners.append((r, a))
            a += da
        r = r2
    return M, corners


def stone(M, rnd, r, r2, a0, a1, lod):
    P = PLATZ
    g = P['gap'] / 2
    am, rm = (a0 + a1) / 2, (r + r2) / 2
    x, z = math.cos(am) * rm, math.sin(am) * rm
    wet = puddle_at(x, z, 0.35)
    worn = max(0.0, 1 - lane_dist(x, z) / 1.1)
    moss = moss_amount(x, z, rnd)
    # Farbe
    base = lin(rnd.choice(STONE))
    base = mix(base, lin(WORN), worn * 0.55)
    base = mix(base, lin(rnd.choice(MOSS)), moss * rnd.uniform(0.15, 0.45))
    if wet > 0:
        base = base * (1 - min(1, wet + 0.3) * 0.32)
    base = base * rnd.uniform(0.94, 1.05)
    # Ecken (leicht unregelmäßig verlegt)
    jit = 0.012
    def pt(rr, aa):
        rr += rnd.uniform(-jit, jit)
        aa += rnd.uniform(-jit, jit) / max(rr, 1)
        return math.cos(aa) * rr, math.sin(aa) * rr
    ga0, ga1 = a0 + g / r, a1 - g / r
    gb0, gb1 = a0 + g / r2, a1 - g / r2
    ring = [pt(r + g, ga0), pt(r + g, ga1), pt(r2 - g, gb1), pt(r2 - g, gb0)]   # innen-links, innen-rechts, außen-rechts, außen-links
    # Höhe + Schräglage
    h = rnd.uniform(0.055, 0.085) - worn * 0.015
    if wet > 0.0:
        h -= 0.03 * min(1, wet * 3)   # Mulde unter der Pfütze
    tx, tz = rnd.uniform(-0.03, 0.03) * (1 - worn), rnd.uniform(-0.03, 0.03) * (1 - worn)
    hy = lambda px, pz, hh: hh + (px - x) * tx + (pz - z) * tz
    base_y = 0.012
    M.cur = to_bl(x, z, -0.08)
    edge_c, low_c = base * 0.86, base * 0.62
    bottom = [M.vert(to_bl(px, pz, base_y)) for px, pz in ring]
    if lod:
        top = [M.vert(to_bl(px, pz, hy(px, pz, h))) for px, pz in ring]
        M.face(top, [base] * 4)
    else:
        bev = 0.024
        mid = [M.vert(to_bl(px, pz, hy(px, pz, h - 0.016))) for px, pz in ring]
        # Oberseite: Achteck (abgerundete Ecken), etwas eingerückt und gewölbt
        inner = []
        for i in range(4):
            px, pz = ring[i]
            for nb in (ring[(i - 1) % 4], ring[(i + 1) % 4]):
                ex, ez = nb[0] - px, nb[1] - pz
                L = math.hypot(ex, ez) or 1
                c = min(0.06, L * 0.3)
                qx, qz = px + ex / L * c, pz + ez / L * c
                dx, dz = x - qx, z - qz
                L2 = math.hypot(dx, dz) or 1
                ix, iz = qx + dx / L2 * bev, qz + dz / L2 * bev
                inner.append(M.vert(to_bl(ix, iz, hy(ix, iz, h))))
        # Reihenfolge je Ecke: (zum Vorgänger, zum Nachfolger)
        light = base * 1.05
        M.face(inner, [light] * 8)
        for i in range(4):
            j = (i + 1) % 4
            M.face([mid[i], mid[j], inner[2 * j], inner[2 * i + 1]], [edge_c, edge_c, light, light])
            M.face([mid[i], inner[2 * i + 1], inner[2 * i]], [edge_c, light, light])
        top = mid
    for i in range(4):
        j = (i + 1) % 4
        M.face([bottom[i], bottom[j], top[j], top[i]], [low_c, low_c, edge_c, edge_c])


def joints(rnd):
    """Boden unter den Steinen (in den Fugen sichtbar): dunkle Erde, Moos"""
    M = Mesh('platz_fugen', ['vcolJoint'])
    M.cur = Vector((0, 0, -50))
    R = PLATZ['r1'] + 0.05
    rings, seg = 24, 96
    idx = {}
    for i in range(rings + 1):
        rr = R * i / rings
        for k in range(seg if i else 1):
            a = k / seg * 2 * math.pi
            x, z = math.cos(a) * rr, math.sin(a) * rr
            idx[(i, k)] = M.vert(to_bl(x, z, 0.008))
    def col(i, k):
        rr = R * i / rings
        a = k / seg * 2 * math.pi
        x, z = math.cos(a) * rr, math.sin(a) * rr
        m = moss_amount(x, z, rnd)
        c = mix(lin(JOINT), lin(MOSS[(i + k) % 3]), 0.08 + m * 0.8)
        if puddle_at(x, z, 0.3) > 0:
            c = c * 0.7
        return c
    for i in range(rings):
        for k in range(seg):
            k2 = (k + 1) % seg
            if i == 0:
                a, b, c = idx[(0, 0)], idx[(1, k)], idx[(1, k2)]
                M.face([a, b, c], [col(0, 0), col(1, k), col(1, k2)])
            else:
                q = [idx[(i, k)], idx[(i + 1, k)], idx[(i + 1, k2)], idx[(i, k2)]]
                M.face(q, [col(i, k), col(i + 1, k), col(i + 1, k2), col(i, k2)])
    return M


def curb(rnd):
    """Randsteine: größere, flache Blöcke rund um den Platz"""
    M = Mesh('platz_rand', ['vcolStone'])
    r, r2 = PLATZ['r1'] + 0.03, PLATZ['r1'] + 0.42
    n = round(2 * math.pi * r / 0.62)
    for k in range(n):
        a0, a1 = k / n * 2 * math.pi, (k + 1) / n * 2 * math.pi
        c = lin(rnd.choice([0x9f927e, 0x928671, 0xa89a82])) * rnd.uniform(0.92, 1.04)
        g = 0.03
        ring = [(r, a0 + g / r), (r, a1 - g / r), (r2, a1 - g / r2), (r2, a0 + g / r2)]
        am = (a0 + a1) / 2
        M.cur = to_bl(math.cos(am) * (r + r2) / 2, math.sin(am) * (r + r2) / 2, -0.2)
        h = rnd.uniform(0.075, 0.11)
        bot = [M.vert(to_bl(math.cos(a) * rr, math.sin(a) * rr, -0.04)) for rr, a in ring]
        top = [M.vert(to_bl(math.cos(a) * (rr + (0.03 if rr < r2 - 0.1 else -0.03)), math.sin(a) * (rr + (0.03 if rr < r2 - 0.1 else -0.03)), h)) for rr, a in ring]
        M.face(top, [c] * 4)
        for i in range(4):
            j = (i + 1) % 4
            M.face([bot[i], bot[j], top[j], top[i]], [c * 0.62, c * 0.62, c * 0.85, c * 0.85])
    return M


def puddles(rnd):
    """Pfützen: flache, unregelmäßige Flächen über den abgesenkten Steinen"""
    M = Mesh('platz_pfuetzen', ['puddle'])
    M.cur = Vector((0, 0, -50))
    for (px, pz, rx, rz, rot) in PLATZ['puddles']:
        n = 20
        c, s = math.cos(rot), math.sin(rot)
        mid = M.vert(to_bl(px, pz, 0.07))
        ring = []
        for k in range(n):
            a = k / n * 2 * math.pi
            f = 1 + 0.18 * math.sin(a * 3 + px) + 0.1 * math.sin(a * 5 + pz) + rnd.uniform(-0.04, 0.04)
            u, v = math.cos(a) * rx * f, math.sin(a) * rz * f
            ring.append(M.vert(to_bl(px + u * c - v * s, pz + u * s + v * c, 0.07)))
        col_in, col_out = lin(0xd8dde0), lin(0xb0b8b8)
        for k in range(n):
            M.face([mid, ring[(k + 1) % n], ring[k]], [col_in, col_out, col_out])
    return M


def tufts(rnd, corners, lod=False):
    """Grasbüschel in den Fugen (nur wo Moos ist) und am Platzrand, ein paar kleine Blüten"""
    M = Mesh('platz_gras', ['vcolGrass'])
    greens = [lin(0x7f9a4e), lin(0x6b8b46), lin(0x93aa5c), lin(0x5f7d40)]
    blooms = [lin(0xe8dcc0), lin(0xd6af58), lin(0xc4868e), lin(0xa48cb8)]
    def tuft(x, z, s, flower=False):
        base = rnd.choice(greens)
        for b in range(3 if lod else 4):
            a = rnd.uniform(0, math.pi)
            lean = rnd.uniform(-0.5, 0.5)
            h = s * rnd.uniform(0.6, 1.0)
            w = s * 0.12
            dx, dz = math.cos(a) * w, math.sin(a) * w
            tip = to_bl(x + math.cos(a + 1.57) * lean * h * 0.4, z + math.sin(a + 1.57) * lean * h * 0.4, 0.02 + h)
            v = [M.vert(to_bl(x - dx, z - dz, 0.015)), M.vert(to_bl(x + dx, z + dz, 0.015)), M.vert(tip)]
            M.face(v, [base * 0.55, base * 0.55, base * 1.15])
        if flower:
            c = rnd.choice(blooms)
            h = s * 1.1
            for (ox, oz) in ((0.03, 0), (-0.015, 0.026), (-0.015, -0.026)):
                v = [M.vert(to_bl(x + ox * 1.6, z + oz * 1.6, h)), M.vert(to_bl(x + oz * 1.6, z - ox * 1.6, h + 0.012)), M.vert(to_bl(x, z, h + 0.005))]
                M.face(v, [c, c, c * 1.1])
    # in den Fugen
    for (r, a) in corners:
        x, z = math.cos(a) * r, math.sin(a) * r
        m = moss_amount(x, z, rnd)
        if puddle_at(x, z, 0.2) > 0:
            continue
        if rnd.random() < m * (0.35 if lod else 0.6):
            tuft(x, z, rnd.uniform(0.07, 0.13), flower=rnd.random() < 0.08)
    # am Rand (über den Randsteinen hinaus in die Wiese)
    n = 160 if lod else 320
    for k in range(n):
        a = rnd.uniform(0, 2 * math.pi)
        rr = PLATZ['r1'] + rnd.uniform(0.1, 0.9)
        if lane_dist(math.cos(a) * rr, math.sin(a) * rr) < 0.8:
            continue
        tuft(math.cos(a) * rr, math.sin(a) * rr, rnd.uniform(0.12, 0.26), flower=rnd.random() < 0.18)
    return M


def build(lod=False):
    clear()
    rnd = random.Random(77)
    root = bpy.data.objects.new('dorfplatz', None)
    bpy.context.scene.collection.objects.link(root)
    pav, corners = pavement(rnd, lod)
    objs = [pav.build(), joints(rnd).build(), curb(rnd).build(), puddles(rnd).build(), tufts(rnd, corners, lod).build(double=True)]
    for o in objs:
        o.parent = root
    return root, objs


def export(root, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root, *root.children_recursive]:
        o.select_set(True)
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE')
    except TypeError:
        bpy.ops.export_scene.gltf(**kw, export_colors=True)
    print('exportiert', path)


def preview(path):
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    bpy.context.active_object.data.materials.append(material('grass'))
    bpy.ops.mesh.primitive_cylinder_add(radius=2.45, depth=0.7, location=(0, 0, 0.35))
    bpy.context.active_object.data.materials.append(material('stone'))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.color = hex_rgb(PAL['sunlight']); sun.energy = 4.0; sun.angle = 0.05
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(55), 0, math.radians(-60))
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
    cam = bpy.data.cameras.new('cam'); cam.lens = 50
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
    co.location = (2, -13, 10)
    co.rotation_euler = (Vector((0.5, 1, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 1400, 900
    scene.view_settings.view_transform = 'Standard'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else sys.argv[1:]
    for lod in (True, False):
        root, objs = build(lod)
        print('Dreiecke', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs), 'lod' if lod else 'hoch')
        export(root, os.path.join(OUT, 'dorfplatz_lod.glb' if lod else 'dorfplatz.glb'))
    if args and args[0].endswith('.png'):
        preview(args[0])
