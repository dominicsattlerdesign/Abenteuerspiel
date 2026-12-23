"""
Baukasten für Blender-Modelle von „Abenteuer in Kaladronien“ (siehe ART_STYLE.md).

Alle Teile sind einfache, leicht abgeschrägte (gebevelte) Grundformen. Ein Gebäude
wird in EINEM Mesh gesammelt (ein Material-Slot pro Palettenfarbe) – das gibt im
Spiel wenige Draw-Calls. Bewegliche Teile (Tür, Schild) und Markierungen
(Empties „fx_…“, „col_…“, „door_spot“) sind eigene Objekte.

Material-Namen = Namen aus src/data/palette.js. Namen mit „glow…“ leuchten.
Einheiten: 1 = 1 Meter. Vorne = Blender −Y (im Spiel +Z, Richtung Kamera).
"""
import bpy, bmesh, math, re, os, random
from mathutils import Matrix, Vector, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------------------
#  Palette aus palette.js lesen
# ---------------------------------------------------------------------------
def read_palette():
    src = open(os.path.join(ROOT, 'src/data/palette.js'), encoding='utf-8').read()
    return {k: int(v, 16) for k, v in re.findall(r'^\s+(\w+):\s+0x([0-9a-fA-F]{6})', src, re.M)}

PAL = read_palette()

def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_rgb(h):
    return tuple(srgb_to_lin(((h >> s) & 255) / 255) for s in (16, 8, 0))

def material(name):
    """Material mit Palettenfarbe (wird im Spiel nach Namen nochmal gesetzt)."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    base = name[4:5].lower() + name[5:] if name.startswith('glow') and len(name) > 4 else name
    col = PAL.get(name, PAL.get(base, PAL['glow'] if name.startswith('glow') else 0xff00ff))
    rgb = hex_rgb(col)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*rgb, 1)
        bsdf.inputs['Roughness'].default_value = 0.9
        if name.startswith('glow'):
            bsdf.inputs['Emission Color'].default_value = (*rgb, 1)
            bsdf.inputs['Emission Strength'].default_value = 3.0
    return m

# ---------------------------------------------------------------------------
#  Builder: sammelt Grundformen in einem bmesh
# ---------------------------------------------------------------------------
class Builder:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []
        self.stack = [Matrix.Identity(4)]
        self.deform = None
        self.extras = []   # eigene Objekte (Tür, Schild, Empties)

    @property
    def M(self):
        return self.stack[-1]

    def push(self, x=0, y=0, z=0, rz=0, rx=0, ry=0):
        self.stack.append(self.M @ Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4())
    def pop(self):
        self.stack.pop()

    def _mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _add(self, tmp, mat, local):
        mat_w = self.M @ local
        bmesh.ops.transform(tmp, matrix=mat_w, verts=tmp.verts)
        if self.deform:
            for v in tmp.verts:
                v.co = self.deform(v.co.copy())
        me = bpy.data.meshes.new('tmp')
        tmp.to_mesh(me)
        tmp.free()
        n = len(self.bm.faces)
        self.bm.from_mesh(me)
        self.bm.faces.ensure_lookup_table()
        idx = self._mi(mat)
        for f in self.bm.faces[n:]:
            f.material_index = idx
        bpy.data.meshes.remove(me)

    # --- Grundformen ---
    def box(self, mat, sx, sy, sz, x=0, y=0, z=0, rx=0, ry=0, rz=0, bev=0.035):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        bmesh.ops.scale(tmp, vec=(sx, sy, sz), verts=tmp.verts)
        b = min(bev, min(sx, sy, sz) * 0.3)
        if b > 0.004:
            bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=b, segments=1, affect='EDGES', profile=0.5)
        self._add(tmp, mat, Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4())

    def cyl(self, mat, r1, r2, h, n=8, x=0, y=0, z=0, rx=0, ry=0, rz=0, bev=0.0):
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=n, radius1=r1, radius2=r2, depth=h)
        if bev > 0:
            edges = [e for e in tmp.edges if len(e.link_faces) == 2 and abs(e.link_faces[0].normal.dot(e.link_faces[1].normal)) < 0.5]
            bmesh.ops.bevel(tmp, geom=edges, offset=bev, segments=1, affect='EDGES', profile=0.5)
        self._add(tmp, mat, Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz)).to_matrix().to_4x4())

    def ico(self, mat, r, x=0, y=0, z=0, sx=1, sy=1, sz=1, sub=1, rz=0):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=r)
        bmesh.ops.scale(tmp, vec=(sx, sy, sz), verts=tmp.verts)
        self._add(tmp, mat, Matrix.Translation((x, y, z)) @ Euler((0, 0, rz)).to_matrix().to_4x4())

    def hull(self, mat, pts):
        """Konvexe Hülle aus Punkten (z. B. Giebeldreieck)"""
        tmp = bmesh.new()
        for p in pts:
            tmp.verts.new(p)
        bmesh.ops.convex_hull(tmp, input=list(tmp.verts))
        self._add(tmp, mat, Matrix.Identity(4))

    # --- eigene Objekte ---
    def empty(self, name, x, y, z, size=(0.5, 0.5, 0.5)):
        w = self.M @ Vector((x, y, z))
        self.extras.append(('empty', name, w, size, self.M.to_euler().z))

    def part(self, name, build, x, y, z, rz=0):
        """Bewegliches Teil mit eigenem Drehpunkt (x, y, z): build(sub_builder)"""
        sub = Builder(name)
        build(sub)
        w = self.M @ Vector((x, y, z))
        self.extras.append(('mesh', name, w, sub, self.M.to_euler().z + rz))

    # --- Fertigstellen ---
    def finish(self):
        """Erzeugt die Objekte in der Szene und gibt das Wurzel-Objekt zurück."""
        root = bpy.data.objects.new(self.name, None)
        bpy.context.scene.collection.objects.link(root)
        body = self._to_object(self.name + '_body')
        body.parent = root
        for kind, name, w, data, rz in self.extras:
            if kind == 'empty':
                e = bpy.data.objects.new(name, None)
                e.empty_display_type = 'CUBE'
                e.location = w
                e.rotation_euler = (0, 0, rz)
                e.scale = data
                bpy.context.scene.collection.objects.link(e)
                e.parent = root
            else:
                o = data._to_object(name)
                o.location = w
                o.rotation_euler = (0, 0, rz)
                o.parent = root
        return root

    def _to_object(self, name):
        separate_coplanar(self.bm)
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=0.0005)
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(material(m))
        for p in me.polygons:
            p.use_smooth = False
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        return o


# ---------------------------------------------------------------------------
#  Z-Fighting vermeiden
# ---------------------------------------------------------------------------
def _islands(bm):
    """Zusammenhängende Teile (vor dem Verschweißen ist jedes Grundteil eine eigene Insel)."""
    isl = {}
    n = 0
    for f in bm.faces:
        if f.index in isl:
            continue
        stack = [f]
        isl[f.index] = n
        while stack:
            g = stack.pop()
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in isl:
                        isl[h.index] = n
                        stack.append(h)
        n += 1
    return isl


def _overlap(fa, fb, nrm):
    """Überdeckung zweier Flächen derselben Ebene in m² (exakt für konvexe Flächen: Polygon-Clipping)."""
    ax = Vector((1, 0, 0)) if abs(nrm.x) < 0.9 else Vector((0, 1, 0))
    u = nrm.cross(ax).normalized()
    v = nrm.cross(u)

    def ccw(P):
        ar = sum(P[i][0] * P[i - 1][1] - P[i - 1][0] * P[i][1] for i in range(len(P)))
        return P if ar < 0 else P[::-1]
    A = ccw([(p.co.dot(u), p.co.dot(v)) for p in fa.verts])
    B = ccw([(p.co.dot(u), p.co.dot(v)) for p in fb.verts])
    out = A
    for i in range(len(B)):
        c, d = B[i - 1], B[i]
        side = lambda p: (d[0] - c[0]) * (p[1] - c[1]) - (d[1] - c[1]) * (p[0] - c[0])
        inp, out = out, []
        for j in range(len(inp)):
            p, q = inp[j - 1], inp[j]
            sp, sq = side(p), side(q)
            if sq >= 0:
                if sp < 0:
                    t = sp / (sp - sq)
                    out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
                out.append(q)
            elif sp >= 0:
                t = sp / (sp - sq)
                out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
        if not out:
            return 0.0
    return abs(sum(out[i][0] * out[i - 1][1] - out[i - 1][0] * out[i][1] for i in range(len(out)))) / 2


def separate_coplanar(bm, gap=0.006):
    """Flächen verschiedener Farbe, die genau in derselben Ebene übereinanderliegen, flackern im Spiel
    (Z-Fighting: die Tiefenwerte sind gleich, mal gewinnt die eine, mal die andere Farbe).
    Hier wird bei jedem solchen Paar die Fläche des kleineren Teils (meist Zierleiste, Fensterrahmen,
    Wasserfläche) um 6 mm nach vorne geschoben – unsichtbar klein, aber eindeutig davor.
    Siehe FEHLERBERICHT.md."""
    from collections import defaultdict
    for _round in range(6):
        bm.faces.index_update()
        bm.faces.ensure_lookup_table()
        isl = _islands(bm)
        size = defaultdict(float)
        for f in bm.faces:
            size[isl[f.index]] += f.calc_area()
        buckets = defaultdict(list)
        for f in bm.faces:
            n = f.normal
            if n.length < 0.5 or f.calc_area() < 1e-5:
                continue
            d = n.dot(f.verts[0].co)
            buckets[(round(n.x, 2), round(n.y, 2), round(n.z, 2), round(d * 1000))].append(f)
        moved = set()
        for key, L in buckets.items():
            near = L + buckets.get(key[:3] + (key[3] + 1,), [])
            for a in L:
                for b in near:
                    if a is b or a.material_index == b.material_index or isl[a.index] == isl[b.index]:
                        continue
                    if abs(a.normal.dot(a.verts[0].co) - b.normal.dot(a.verts[0].co)) > 0.0015:
                        continue
                    small = a if (size[isl[a.index]], a.index) < (size[isl[b.index]], b.index) else b
                    if small.index in moved or _overlap(a, b, a.normal) < 1e-4:
                        continue
                    for v in small.verts:
                        v.co += small.normal * gap
                    moved.add(small.index)
        if not moved:
            break
        bm.normal_update()


# ---------------------------------------------------------------------------
#  Bauteile
# ---------------------------------------------------------------------------
# Seiten: vorne (−Y), rechts (+X), hinten (+Y), links (−X).
# Für Fenster/Türen: lokales u = entlang der Wand, „raus“ = −Y.
def face(b, W, D, side, u, z):
    """Koordinatensystem auf einer Wandseite öffnen (danach b.pop())."""
    if side == 'front':
        b.push(u, -D / 2, z, rz=0)
    elif side == 'back':
        b.push(-u, D / 2, z, rz=math.pi)
    elif side == 'right':
        b.push(W / 2, u, z, rz=math.pi / 2)
    else:
        b.push(-W / 2, -u, z, rz=-math.pi / 2)


def plinth(b, W, D, h=0.35):
    b.box('stoneDark', W + 0.3, D + 0.3, h, 0, 0, h / 2, bev=0.06)


def walls(b, W, D, H, z0, style, wall='plaster'):
    """Wände: 'timber' (Fachwerk), 'stone', 'planks', 'plaster'"""
    zc = z0 + H / 2
    if style == 'planks':
        b.box('woodDark', W - 0.04, D - 0.04, H, 0, 0, zc, bev=0.02)
        n = int(W / 0.32)
        for side, L in (('front', W), ('back', W), ('left', D), ('right', D)):
            n = max(2, int(L / 0.34))
            for i in range(n):
                u = -L / 2 + (i + 0.5) * L / n
                face(b, W, D, side, u, zc)
                b.box(wall if i % 3 else 'wood', L / n - 0.05, 0.08, H - 0.05 - (i % 2) * 0.04, 0, -0.01, 0, bev=0.02)
                b.pop()
        return
    b.box(wall, W, D, H, 0, 0, zc, bev=0.05)
    if style == 'stone':
        rnd = random.Random(int(W * 100 + D))
        # Eckquader abwechselnd lang/kurz
        for cx in (-1, 1):
            for cy in (-1, 1):
                for k in range(int(H / 0.42)):
                    long = k % 2 == 0
                    sx = 0.55 if long else 0.32
                    sy = 0.32 if long else 0.55
                    b.box('stone' if k % 3 else 'stoneDark', sx, sy, 0.36,
                          cx * (W / 2 - sx / 2 + 0.06), cy * (D / 2 - sy / 2 + 0.06), z0 + 0.21 + k * 0.42, bev=0.05)
        # Einzelne Steine in der Wand
        for side, L in (('front', W), ('back', W), ('left', D), ('right', D)):
            for i in range(int(L * H * 0.9)):
                u = rnd.uniform(-L / 2 + 0.5, L / 2 - 0.5)
                z = rnd.uniform(z0 + 0.25, z0 + H - 0.3)
                face(b, W, D, side, u, z)
                b.box(rnd.choice(['stone', 'stoneDark', 'stone']), rnd.uniform(0.3, 0.55), 0.08, rnd.uniform(0.18, 0.3), 0, -0.01, 0, bev=0.03)
                b.pop()
    if style == 'timber':
        t = 0.17
        for cx in (-1, 1):
            for cy in (-1, 1):
                b.box('woodDark', t + 0.04, t + 0.04, H, cx * W / 2, cy * D / 2, zc, bev=0.03)
        for side, L in (('front', W), ('back', W), ('left', D), ('right', D)):
            for zz in (z0 + 0.08, z0 + H - 0.08, z0 + H * 0.52):
                face(b, W, D, side, 0, zz)
                b.box('woodDark', L, t, t * 0.9, 0, -0.02, 0, bev=0.03)
                b.pop()
            # Ständer + Streben (Andreaskreuz-artig)
            n = max(2, int(L / 1.6))
            for i in range(1, n):
                u = -L / 2 + i * L / n
                face(b, W, D, side, u, zc)
                b.box('woodDark', t * 0.9, t, H, 0, -0.02, 0, bev=0.03)
                b.pop()
            for i in (0, n - 1):
                u = -L / 2 + (i + 0.5) * L / n
                hh = H * 0.48
                ang = math.atan2(hh, L / n) * (1 if i == 0 else -1)
                face(b, W, D, side, u, z0 + H * 0.26)
                b.box('woodDark', math.hypot(L / n, hh) * 0.9, t * 0.9, t * 0.8, 0, -0.02, 0, ry=-ang, bev=0.02)
                b.pop()


def gable_roof(b, W, D, z0, rh, roof, wall='plaster', over=0.45, tiles=True, gable_style='timber'):
    """Satteldach, First entlang X. z0 = Traufhöhe (Oberkante Wand)."""
    half = D / 2 + over
    ang = math.atan2(rh, D / 2)
    slope = math.hypot(half, half * math.tan(ang))
    # Giebeldreiecke
    for sx in (-1, 1):
        x = sx * (W / 2 - 0.05)
        b.hull(wall, [(x - 0.05, -D / 2, z0), (x - 0.05, D / 2, z0), (x - 0.05, 0, z0 + rh),
                      (x + 0.05, -D / 2, z0), (x + 0.05, D / 2, z0), (x + 0.05, 0, z0 + rh)])
        if gable_style == 'timber':
            b.box('woodDark', 0.16, 0.14, rh * 0.95, x + sx * 0.04, 0, z0 + rh * 0.47, bev=0.02)
            b.box('woodDark', 0.16, D, 0.14, x + sx * 0.04, 0, z0 + 0.06, bev=0.02)
    # Dachflächen (Ziegelreihen)
    for sy in (-1, 1):
        rows = max(3, int(slope / 0.42))
        for r in range(rows):
            t0 = (r + 0.5) / rows
            yy = sy * half * (1 - t0)
            zz = z0 + rh - (rh / (D / 2)) * half * (1 - t0) + 0.12
            b.push(0, yy, zz, rx=-sy * ang)
            if tiles:
                # Ziegelreihe: leicht nach außen gekippt -> gestufte Kanten
                b.box(roof, W + over * 2 + (r % 2) * 0.05, slope / rows + 0.08, 0.13, 0, 0, 0, rx=sy * 0.07, bev=0.04)
                # Ziegel-Fugen als kleine Kerben
                if r % 2 == 0:
                    pass
            else:
                b.box(roof, W + over * 2, slope / rows + 0.02, 0.12, 0, 0, 0, bev=0.03)
            b.pop()
        # Untersicht/Brett unter den Ziegeln
        b.push(0, sy * half / 2, z0 + rh / 2 - (rh / (D / 2)) * over / 2 + 0.02, rx=-sy * ang)
        b.box('woodDark', W + over * 2 - 0.1, slope - 0.05, 0.06, 0, 0, -0.04, bev=0.0)
        b.pop()
    # First
    b.box('woodDark', W + over * 2 + 0.15, 0.24, 0.22, 0, 0, z0 + rh + 0.18, bev=0.05)


def door(b, side, W, D, u=0, z0=0.35, w=1.05, h=1.95, col='wood', arch=True, name='door'):
    """Tür mit Rahmen, Stufe, Bogen. Türblatt ist eigenes Objekt (Drehpunkt = Scharnier links)."""
    face(b, W, D, side, u, z0)
    b.box('woodDark', w + 0.3, 0.14, 0.16, 0, -0.05, h + 0.05)               # Sturz
    for sx in (-1, 1):
        b.box('woodDark', 0.16, 0.14, h + 0.1, sx * (w / 2 + 0.07), -0.05, h / 2)
    if arch:
        b.cyl('woodDark', w / 2 + 0.15, w / 2 + 0.15, 0.12, 12, 0, -0.04, h + 0.05, rx=math.pi / 2)
        b.cyl(col, w / 2, w / 2, 0.08, 12, 0, -0.08, h + 0.05, rx=math.pi / 2)
    b.box('stone', w + 0.6, 0.6, 0.18, 0, -0.32, -0.08, bev=0.05)            # Stufe
    b.box('ink', w, 0.04, h, 0, -0.01, h / 2, bev=0)                         # dunkle Öffnung dahinter

    def leaf(s):
        for i in range(4):
            s.box(col if i % 2 else 'wood', w / 4 - 0.02, 0.08, h - 0.02, w * (i + 0.5) / 4, 0, h / 2, bev=0.015)
        for zz in (0.35, h - 0.35):
            s.box('woodDark', w * 0.9, 0.05, 0.1, w / 2, -0.05, zz, bev=0.01)
        s.ico('gold', 0.06, w * 0.82, -0.09, h * 0.5)
    b.part(name, leaf, -w / 2, -0.1, 0)
    b.empty('door_spot', 0, -1.4, 0, (0.3, 0.3, 0.3))
    b.pop()


def window(b, side, W, D, u, z, w=0.85, h=0.95, shutter='roofBlue', box=True, flowers=('pink', 'gold'), round_=False):
    face(b, W, D, side, u, z)
    if round_:
        b.cyl('woodDark', w / 2 + 0.1, w / 2 + 0.1, 0.12, 12, 0, -0.04, 0, rx=math.pi / 2)
        b.cyl('glow', w / 2 - 0.02, w / 2 - 0.02, 0.1, 12, 0, -0.07, 0, rx=math.pi / 2)
        b.box('woodDark', w, 0.06, 0.06, 0, -0.13, 0, bev=0)
        b.box('woodDark', 0.06, 0.06, w, 0, -0.13, 0, bev=0)
        b.pop()
        return
    b.box('woodDark', w + 0.2, 0.12, h + 0.2, 0, -0.03, 0, bev=0.03)
    b.box('glow', w, 0.1, h, 0, -0.06, 0, bev=0.0)
    b.box('woodDark', 0.07, 0.06, h, 0, -0.12, 0, bev=0)                     # Fensterkreuz
    b.box('woodDark', w, 0.06, 0.07, 0, -0.12, 0.05, bev=0)
    b.box('stone', w + 0.35, 0.22, 0.1, 0, -0.1, -h / 2 - 0.08, bev=0.03)    # Sims
    if shutter:
        for sx in (-1, 1):
            b.push(sx * (w / 2 + 0.1), -0.08, 0, rz=sx * -1.15)
            b.box(shutter, w / 2 + 0.05, 0.06, h + 0.05, sx * (w / 4 + 0.03), -0.02, 0, bev=0.02)
            b.box('woodDark', w / 2 - 0.05, 0.03, 0.08, sx * (w / 4 + 0.03), -0.06, h * 0.25, bev=0)
            b.box('woodDark', w / 2 - 0.05, 0.03, 0.08, sx * (w / 4 + 0.03), -0.06, -h * 0.25, bev=0)
            b.pop()
    if box:
        b.box('wood', w + 0.15, 0.3, 0.24, 0, -0.26, -h / 2 - 0.25, bev=0.03)
        rnd = random.Random(int(u * 31 + z * 7))
        for i in range(6):
            x = -w / 2 + 0.05 + i * (w / 5.2)
            b.ico('leaf', 0.1, x, -0.27, -h / 2 - 0.07, sx=1.2, sz=0.8)
            b.ico(flowers[i % len(flowers)], 0.075, x + rnd.uniform(-0.04, 0.04), -0.3 + rnd.uniform(-0.05, 0.05), -h / 2 + 0.02 + rnd.uniform(0, 0.06))
    b.pop()


def chimney(b, x, y, z0, h, mat='stone'):
    b.box(mat, 0.7, 0.7, h, x, y, z0 + h / 2, bev=0.05)
    b.box('stoneDark', 0.85, 0.85, 0.16, x, y, z0 + h, bev=0.04)
    b.box('stoneDark', 0.55, 0.55, 0.06, x, y, z0 + h + 0.1, bev=0.01)
    b.empty('fx_smoke', x, y, z0 + h + 0.2)


def lantern(b, side, W, D, u, z):
    face(b, W, D, side, u, z)
    b.box('woodDark', 0.08, 0.45, 0.08, 0, -0.22, 0.1, bev=0)               # Arm
    b.box('woodDark', 0.08, 0.08, 0.3, 0, -0.02, 0.0, bev=0)
    b.cyl('woodDark', 0.02, 0.02, 0.12, 4, 0, -0.42, 0.0)
    b.box('woodDark', 0.24, 0.24, 0.05, 0, -0.42, -0.08, bev=0.01)
    b.box('glow', 0.17, 0.17, 0.24, 0, -0.42, -0.22, bev=0.02)
    b.cyl('woodDark', 0.18, 0.02, 0.12, 4, 0, -0.42, -0.04, rz=math.pi / 4)
    b.box('woodDark', 0.22, 0.22, 0.04, 0, -0.42, -0.36, bev=0.01)
    b.empty('fx_light', 0, -0.42, -0.22, (0.2, 0.2, 0.2))
    b.pop()


def barrel(b, x, y, z=0, s=1.0, lying=False):
    r, h = 0.32 * s, 0.85 * s
    rx = math.pi / 2 if lying else 0
    zc = z + (r if lying else h / 2)
    b.cyl('wood', r, r, h, 10, x, y, zc, rx=rx, bev=0.02)
    b.cyl('wood', r * 1.06, r * 1.06, h * 0.55, 10, x, y, zc, rx=rx)
    for k in (-0.38, 0.38):
        if lying:
            b.cyl('woodDark', r * 1.08, r * 1.08, 0.06, 10, x, y + k * h, zc, rx=rx)
        else:
            b.cyl('woodDark', r * 1.08, r * 1.08, 0.06, 10, x, y, zc + k * h, rx=rx)


def crate(b, x, y, z=0, s=0.6, rz=0):
    b.push(x, y, z, rz=rz)
    b.box('wood', s, s, s, 0, 0, s / 2, bev=0.03)
    for zz in (0.06, s - 0.06):
        b.box('woodDark', s + 0.02, s + 0.02, 0.08, 0, 0, zz, bev=0.01)
    b.pop()


def flowerbed(b, x, y, w, d, cols=('pink', 'gold', 'cream')):
    b.box('woodDark', w, d, 0.25, x, y, 0.12, bev=0.03)
    b.box('dirtDark', w - 0.12, d - 0.12, 0.05, x, y, 0.26, bev=0)
    rnd = random.Random(int(x * 13 + y * 5))
    for i in range(int(w * d * 14)):
        px, py = x + rnd.uniform(-w / 2 + 0.12, w / 2 - 0.12), y + rnd.uniform(-d / 2 + 0.12, d / 2 - 0.12)
        b.ico('leaf', 0.09, px, py, 0.33, sz=0.8)
        if i % 2 == 0:
            b.ico(cols[i % len(cols)], 0.07, px, py, 0.42)


def collider(b, name, x, y, sx, sy):
    """Kollisions-Rechteck für das Spiel (Empty, Skalierung = halbe Größe)"""
    b.empty(name, x, y, 0.5, (sx / 2, sy / 2, 0.5))
