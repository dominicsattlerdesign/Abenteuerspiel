"""
Requisiten und Pflanzen für das Dorf (eine Datei „props.glb“, jedes Teil ein eigenes Objekt).
Das Spiel kopiert einzelne Teile per Name (Models.part('props', 'stall_a')).

Aufruf:  python blender/build_props.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *
from build_village import clear, export, OUT


def stall(name, cloth, cloth2, goods):
    """Marktstand: Tresen, 4 Pfosten, gestreiftes Stoffdach, Waren"""
    b = Builder(name)
    W, D = 2.6, 1.4
    b.box('wood', W, D, 0.9, 0, 0, 0.45, bev=0.05)
    b.box('woodDark', W + 0.1, D + 0.1, 0.1, 0, 0, 0.92, bev=0.03)
    for i in range(5):
        b.box('woodDark', 0.04, 0.03, 0.8, -W / 2 + 0.3 + i * 0.5, -D / 2 - 0.01, 0.45, bev=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box('woodDark', 0.12, 0.12, 2.4 if sy > 0 else 2.0, sx * (W / 2 - 0.05), sy * (D / 2 - 0.05), 1.2 if sy > 0 else 1.0, bev=0.02)
    # Stoffdach in Streifen, vorne mit Zacken
    n = 7
    for i in range(n):
        x = -W / 2 - 0.1 + (i + 0.5) * (W + 0.2) / n
        col = cloth if i % 2 == 0 else cloth2
        b.box(col, (W + 0.2) / n + 0.01, D + 0.6, 0.05, x, -0.1, 2.25, rx=-0.35, bev=0)
        b.cyl(col, 0.16, 0.16, 0.05, 3, x, -D / 2 - 0.45, 2.0, rx=math.pi / 2 - 0.35, rz=math.pi)
    goods(b, W, D)
    collider(b, 'col_main', 0, 0, W + 0.2, D + 0.2)
    return b


def fruit_goods(b, W, D):
    for k, (col, x) in enumerate((('roofRed', -0.85), ('gold', -0.2), ('grassLight', 0.45), ('roofOrange', 1.0))):
        b.box('wood', 0.55, 0.45, 0.2, x, -0.1, 1.07, bev=0.03)
        for i in range(6):
            b.ico(col, 0.1, x - 0.15 + (i % 3) * 0.15, -0.2 + (i // 3) * 0.18, 1.22, sub=1)
    barrel(b, -W / 2 - 0.4, 0.45, s=0.7)
    crate(b, -W / 2 - 0.4, -0.3, s=0.55, rz=0.2)


def craft_goods(b, W, D):
    for i, col in enumerate(('pink', 'roofBlue', 'gold', 'roofPurple')):
        b.box(col, 0.45, 0.35, 0.12, -0.9 + i * 0.6, -0.15, 1.04 + (i % 2) * 0.03, rz=0.1 * i, bev=0.03)   # Stoffballen
    for i in range(3):
        b.cyl('cream', 0.09, 0.07, 0.2, 8, -0.6 + i * 0.5, 0.35, 1.07)                                     # Krüge
        b.cyl('roofBlue', 0.095, 0.095, 0.04, 8, -0.6 + i * 0.5, 0.35, 1.11)
    b.box('cream', 0.6, 0.04, 0.35, 0, -D / 2 - 0.03, 1.55, bev=0.01)                                    # Schild
    b.box('roofRed', 0.4, 0.05, 0.08, 0, -D / 2 - 0.05, 1.6, bev=0)
    crate(b, W / 2 + 0.4, 0.0, s=0.5, rz=-0.2)
    crate(b, W / 2 + 0.4, 0.0, z=0.5, s=0.4, rz=0.3)


def lantern_post():
    b = Builder('lantern_post')
    b.cyl('stoneDark', 0.25, 0.3, 0.3, 6, 0, 0, 0.15, bev=0.03)
    b.box('woodDark', 0.16, 0.16, 2.6, 0, 0, 1.55, bev=0.03)
    b.box('woodDark', 0.1, 0.6, 0.1, 0, -0.25, 2.75, bev=0.02)
    b.box('woodDark', 0.08, 0.08, 0.5, 0, -0.05, 2.5, rx=-0.7, bev=0)
    b.box('woodDark', 0.3, 0.3, 0.05, 0, -0.5, 2.6, bev=0.01)
    b.box('glow', 0.2, 0.2, 0.3, 0, -0.5, 2.42, bev=0.02)
    b.cyl('woodDark', 0.22, 0.02, 0.15, 4, 0, -0.5, 2.68, rz=math.pi / 4)
    b.box('woodDark', 0.26, 0.26, 0.04, 0, -0.5, 2.25, bev=0.01)
    b.empty('fx_light', 0, -0.5, 2.42, (0.2, 0.2, 0.2))
    b.empty('bunting', 0, 0, 2.85, (0.1, 0.1, 0.1))
    collider(b, 'col_main', 0, 0, 0.5, 0.5)
    return b


def bench():
    b = Builder('bench')
    b.box('wood', 1.5, 0.45, 0.08, 0, 0, 0.48, bev=0.02)
    for k in (-0.6, 0.6):
        b.box('woodDark', 0.1, 0.42, 0.46, k, 0, 0.23, bev=0)
        b.box('woodDark', 0.08, 0.08, 0.5, k, 0.2, 0.7, bev=0)
    b.box('wood', 1.5, 0.08, 0.28, 0, 0.21, 0.82, rx=0.15, bev=0.02)
    collider(b, 'col_main', 0, 0, 1.5, 0.5)
    return b


def wheelbarrow():
    b = Builder('wheelbarrow')
    b.box('wood', 0.75, 1.0, 0.35, 0, 0.05, 0.62, rx=0.12, bev=0.04)
    b.box('dirtDark', 0.6, 0.85, 0.05, 0, 0.05, 0.78, rx=0.12, bev=0)
    for i in range(4):
        b.ico('roofOrange' if i % 2 else 'grassLight', 0.14, -0.15 + (i % 2) * 0.3, -0.15 + (i // 2) * 0.35, 0.86)
    b.cyl('woodDark', 0.24, 0.24, 0.1, 10, 0, -0.62, 0.24, ry=math.pi / 2, bev=0.02)
    b.cyl('wood', 0.07, 0.07, 0.12, 6, 0, -0.62, 0.24, ry=math.pi / 2)
    for sx in (-1, 1):
        b.box('woodDark', 0.07, 1.6, 0.07, sx * 0.3, 0.15, 0.5, rx=0.25, bev=0)
        b.box('woodDark', 0.07, 0.07, 0.4, sx * 0.25, 0.4, 0.2, bev=0)
    collider(b, 'col_main', 0, 0, 0.8, 1.5)
    return b


def signpost():
    b = Builder('signpost')
    b.box('woodDark', 0.16, 0.16, 2.3, 0, 0, 1.15, bev=0.03)
    b.cyl('woodDark', 0.11, 0.02, 0.18, 4, 0, 0, 2.38, rz=math.pi / 4)
    for (z, rz, col) in ((1.9, 0.3, 'wood'), (1.5, -0.6, 'wood'), (1.1, 2.6, 'wood')):
        b.push(0, 0, z, rz=rz)
        b.box(col, 1.0, 0.06, 0.28, 0.45, -0.1, 0, bev=0.02)
        b.cyl(col, 0.2, 0.2, 0.06, 3, 0.98, -0.1, 0, rx=math.pi / 2, rz=0)
        b.box('cream', 0.6, 0.02, 0.06, 0.4, -0.14, 0.03, bev=0)
        b.pop()
    collider(b, 'col_main', 0, 0, 0.4, 0.4)
    return b


def fence():
    """Zaunstück, 2 m lang entlang X, Mitte bei 0"""
    b = Builder('fence')
    for x in (-1, 0, 1):
        b.box('woodDark', 0.12, 0.12, 0.95, x * 0.98, 0, 0.47, bev=0.02)
        b.cyl('woodDark', 0.09, 0.02, 0.12, 4, x * 0.98, 0, 1.0, rz=math.pi / 4)
    for z in (0.35, 0.72):
        b.box('wood', 2.05, 0.06, 0.12, 0, -0.07, z, rz=0.0, bev=0.02)
    return b


def laundry_post():
    b = Builder('laundry_post')
    b.box('woodDark', 0.12, 0.12, 2.1, 0, 0, 1.05, bev=0.02)
    b.box('woodDark', 0.6, 0.08, 0.08, 0, 0, 2.0, bev=0)
    b.empty('rope', 0, 0, 1.95, (0.1, 0.1, 0.1))
    collider(b, 'col_main', 0, 0, 0.3, 0.3)
    return b


def crates():
    b = Builder('crate_stack')
    # Absichtlich gestapelt: zwei gleich hohe Kisten mit Abstand, die dritte liegt mittig auf beiden
    # (Unterkante = Oberkante der unteren, kein Schweben, kein Ineinanderstecken)
    crate(b, 0, 0, s=0.6, rz=0.1)
    crate(b, 0.68, 0.04, s=0.6, rz=-0.08)
    crate(b, 0.34, 0.02, z=0.6, s=0.5, rz=0.3)
    b.ico('roofRed', 0.09, 0.34, 0.0, 1.18)
    b.ico('roofRed', 0.09, 0.46, 0.08, 1.16)
    collider(b, 'col_main', 0.34, 0, 1.4, 0.8)
    return b


def barrels():
    b = Builder('barrel_group')
    barrel(b, 0, 0)
    barrel(b, 0.62, 0.15, s=0.9)
    barrel(b, 0.3, -0.5, s=0.8, lying=True)
    collider(b, 'col_main', 0.3, -0.1, 1.3, 1.3)
    return b


def flower_bed():
    b = Builder('flower_bed')
    flowerbed(b, 0, 0, 1.8, 0.8, cols=('pink', 'gold', 'cream', 'roofPurple'))
    collider(b, 'col_main', 0, 0, 1.8, 0.8)
    return b


# --- Bäume & Büsche (Laub = „leaf“-Töne, Stamm = „wood“) ----------------------
def tree_round(name='tree_round', crown='leaf', seed=1):
    b = Builder(name)
    rnd = random.Random(seed)
    b.cyl('wood', 0.22, 0.32, 1.9, 7, 0, 0, 0.95, bev=0.03)
    b.cyl('wood', 0.08, 0.12, 0.8, 5, 0.3, 0, 1.6, ry=0.7)
    for (x, y, z, r) in ((0, 0, 2.6, 1.25), (0.7, 0.2, 2.2, 0.85), (-0.65, -0.1, 2.3, 0.9), (0.1, 0.3, 3.3, 0.85), (-0.2, -0.5, 2.9, 0.7)):
        b.ico(crown, r, x, y, z, sz=0.85, sub=1, rz=rnd.uniform(0, 6))
    return b


def tree_fruit():
    b = tree_round('tree_fruit', 'grass', seed=5)
    rnd = random.Random(9)
    for i in range(10):
        a, h = rnd.uniform(0, 6.28), rnd.uniform(2.0, 3.3)
        b.ico('roofRed', 0.1, math.cos(a) * 1.05, math.sin(a) * 1.05 - 0.2, h, sub=1)
    return b


def tree_tall():
    b = Builder('tree_tall')
    b.cyl('wood', 0.18, 0.28, 3.2, 7, 0, 0, 1.6, bev=0.03)
    for i, (z, r) in enumerate(((2.4, 1.0), (3.3, 0.9), (4.1, 0.7), (4.75, 0.45))):
        b.ico('leaf', r, 0.08 * (i % 2), 0, z, sz=0.8, sub=1, rz=i)
    return b


def tree_pine():
    b = Builder('tree_pine')
    b.cyl('woodDark', 0.15, 0.22, 1.2, 6, 0, 0, 0.6)
    for i, (z, r, h) in enumerate(((1.4, 1.3, 1.5), (2.3, 1.05, 1.35), (3.1, 0.8, 1.2), (3.8, 0.5, 1.0))):
        b.cyl('grassDark', r, 0.05, h, 7, 0, 0, z, rz=i * 0.4, bev=0.03)
    return b


def bush():
    b = Builder('bush_round')
    for (x, y, z, r) in ((0, 0, 0.45, 0.6), (0.5, 0.1, 0.35, 0.45), (-0.45, -0.05, 0.35, 0.48), (0.05, -0.1, 0.75, 0.4)):
        b.ico('leaf', r, x, y, z, sz=0.85)
    for i in range(6):
        a = i * 1.1
        b.ico('pink', 0.07, math.cos(a) * 0.55, math.sin(a) * 0.45, 0.45 + (i % 3) * 0.12)
    return b


PROPS = [lambda: stall('stall_a', 'roofRed', 'cream', fruit_goods),
         lambda: stall('stall_b', 'roofBlue', 'gold', craft_goods),
         lantern_post, bench, wheelbarrow, signpost, fence, laundry_post, crates, barrels, flower_bed,
         tree_round, tree_fruit, tree_tall, tree_pine, bush]


if __name__ == '__main__':
    clear()
    roots = []
    for i, fn in enumerate(PROPS):
        r = fn().finish()
        r.location = ((i % 8) * 4.0, (i // 8) * 5.0, 0)
        roots.append(r)
    # Für den Export wieder auf 0 setzen (das Spiel setzt die Position selbst)
    for r in roots:
        r.location = (0, 0, 0)
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'props.glb'), export_format='GLB',
                              use_selection=True, export_apply=True, export_yup=True)
    print('exportiert props.glb')
    if len(sys.argv) > 1:
        for i, r in enumerate(roots):
            r.location = ((i % 8) * 4.0, (i // 8) * 6.0, 0)
        scene = bpy.context.scene
        bpy.ops.mesh.primitive_plane_add(size=200, location=(14, 3, 0))
        bpy.context.active_object.data.materials.append(material('grass'))
        sun = bpy.data.lights.new('sun', 'SUN'); sun.color = hex_rgb(PAL['sunlight']); sun.energy = 4.0
        so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
        so.rotation_euler = (math.radians(50), 0, math.radians(-50))
        world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
        world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
        cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 34
        co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
        co.location = (14, -30, 26)
        co.rotation_euler = (Vector((14, 3, 1)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        scene.camera = co
        scene.render.engine = 'BLENDER_EEVEE'
        scene.render.resolution_x, scene.render.resolution_y = 1600, 800
        scene.view_settings.view_transform = 'Standard'
        scene.render.filepath = sys.argv[1]
        bpy.ops.render.render(write_still=True)
        print('Vorschau', sys.argv[1])
