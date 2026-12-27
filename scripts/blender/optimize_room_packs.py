"""
Steepy Hotel — Room Furniture Pack Optimizer (Blender 5.2 headless)

Extracts, cleans, decimates, re-materials (flat cozy Principled BSDF colors,
zero image textures), normalizes scale/orientation (front facing -Y in Blender
-> +Z in glTF Y-up, bottom-center origin at (0, 0, 0)), and exports lightweight
GLB assets into public/models/.

Usage:
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" --background --python scripts/blender/optimize_room_packs.py
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[2]
OUTPUT_DIR = REPO_ROOT / "public" / "models"
DOWNLOADS_DIR = Path(r"c:\Users\Gab\Downloads")

SRC_BATHTUB = DOWNLOADS_DIR / "bathtub.glb"
SRC_BOOKSHELVES = DOWNLOADS_DIR / "bookshelves.glb"
SRC_TINY_LIVING = DOWNLOADS_DIR / "tinylivingpack.glb"
SRC_KITCHEN = DOWNLOADS_DIR / "ps1ps2_kitchen_props_assets_free.glb"


# ---------------------------------------------------------------------------
# Color & Material Helpers (matches scripts/blender/generate_assets.py)
# ---------------------------------------------------------------------------

def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def make_flat_mat(
    name: str,
    color_hex: str,
    roughness: float = 0.72,
    metallic: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_rgba(color_hex, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_palette() -> dict[str, bpy.types.Material]:
    return {
        "cream_ceramic": make_flat_mat("RoomCreamCeramic", "#FBF6EC", roughness=0.55),
        "warm_cream": make_flat_mat("RoomWarmCream", "#F3E6D0", roughness=0.72),
        "honey_oak": make_flat_mat("RoomHoneyOak", "#B58453", roughness=0.74),
        "warm_oak": make_flat_mat("RoomWarmOak", "#9B6B43", roughness=0.76),
        "walnut_trim": make_flat_mat("RoomWalnutTrim", "#5E3B24", roughness=0.78),
        "espresso": make_flat_mat("RoomEspresso", "#3D2619", roughness=0.80),
        "brass": make_flat_mat("RoomWarmBrass", "#D9A441", roughness=0.55, metallic=0.65),
        "sage": make_flat_mat("RoomSageCushion", "#6CA074", roughness=0.78),
        "sage_mint": make_flat_mat("RoomSageMint", "#8FB8A0", roughness=0.58),
        "leaf_mid": make_flat_mat("RoomLeafMid", "#6CA066", roughness=0.74),
        "terracotta": make_flat_mat("RoomTerracotta", "#C86A4B", roughness=0.72),
        "blush": make_flat_mat("RoomBlushAccent", "#E2A6A8", roughness=0.76),
        "slate_screen": make_flat_mat("RoomSlateScreen", "#2A3238", roughness=0.55, metallic=0.10),
        "cup_tint": make_flat_mat("RoomCupTint", "#D2E8E5", roughness=0.55),
    }


# ---------------------------------------------------------------------------
# Scene, Selection & Geometry Helpers
# ---------------------------------------------------------------------------

def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def strip_all_images_and_old_materials() -> None:
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)


def keep_only_meshes(mesh_objects: list[bpy.types.Object]) -> list[bpy.types.Object]:
    """Bake world transforms onto kept mesh objects, unparent them, and delete everything else."""
    keep_set = set(mesh_objects)
    for obj in mesh_objects:
        mat_world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = mat_world
        # Ensure single-user mesh data before editing
        if obj.data.users > 1:
            obj.data = obj.data.copy()
        # Apply transform directly into mesh vertices so origin is world (0,0,0)
        obj.data.transform(obj.matrix_world)
        obj.matrix_world = Matrix.Identity(4)
        # Drop UV layers since we export flat materials without textures
        while obj.data.uv_layers:
            obj.data.uv_layers.remove(obj.data.uv_layers[0])
        obj.data.update()

    for obj in list(bpy.data.objects):
        if obj not in keep_set:
            bpy.data.objects.remove(obj, do_unlink=True)

    return mesh_objects


def objects_bounds(objs: list[bpy.types.Object]) -> tuple[Vector, Vector]:
    xs, ys, zs = [], [], []
    for o in objs:
        for v in o.data.vertices:
            co = o.matrix_world @ v.co
            xs.append(co.x)
            ys.append(co.y)
            zs.append(co.z)
    return Vector((min(xs), min(ys), min(zs))), Vector((max(xs), max(ys), max(zs)))


def shift_objects(objs: list[bpy.types.Object], delta: Vector) -> None:
    mat = Matrix.Translation(delta)
    for o in objs:
        o.data.transform(mat)
        o.data.update()


def rotate_objects_z(objs: list[bpy.types.Object], angle_rad: float, pivot: Vector | None = None) -> None:
    p = pivot or Vector((0.0, 0.0, 0.0))
    mat = Matrix.Translation(p) @ Matrix.Rotation(angle_rad, 4, "Z") @ Matrix.Translation(-p)
    for o in objs:
        o.data.transform(mat)
        o.data.update()


def scale_objects_to_bounds(
    objs: list[bpy.types.Object],
    target_w: float | None = None,
    target_d: float | None = None,
    target_h: float | None = None,
    max_w: float | None = None,
    max_d: float | None = None,
    max_h: float | None = None,
    uniform: bool = True,
) -> None:
    mn, mx = objects_bounds(objs)
    center_xy = Vector(((mn.x + mx.x) * 0.5, (mn.y + mx.y) * 0.5, mn.z))
    shift_objects(objs, -center_xy)

    size = mx - mn
    if uniform:
        scales = []
        if target_w is not None:
            scales.append(target_w / size.x)
        if target_d is not None:
            scales.append(target_d / size.y)
        if target_h is not None:
            scales.append(target_h / size.z)
        s = scales[0] if scales else 1.0
        if max_w is not None:
            s = min(s, max_w / size.x)
        if max_d is not None:
            s = min(s, max_d / size.y)
        if max_h is not None:
            s = min(s, max_h / size.z)
        sx = sy = sz = s
    else:
        sx = target_w / size.x if target_w is not None else 1.0
        sy = target_d / size.y if target_d is not None else 1.0
        sz = target_h / size.z if target_h is not None else 1.0

    mat = Matrix.Diagonal((sx, sy, sz, 1.0))
    for o in objs:
        o.data.transform(mat)
        o.data.update()

    # Re-ground exactly to Z = 0, centered in XY
    mn2, mx2 = objects_bounds(objs)
    shift_objects(objs, Vector((-(mn2.x + mx2.x) * 0.5, -(mn2.y + mx2.y) * 0.5, -mn2.z)))


def assign_single_mat(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.material_index = 0


def assign_mats_by_predicate(
    obj: bpy.types.Object,
    mats: list[bpy.types.Material],
    predicate,
    smooth: bool = True,
) -> None:
    obj.data.materials.clear()
    for m in mats:
        obj.data.materials.append(m)
    verts = obj.data.vertices
    for p in obj.data.polygons:
        p.material_index = predicate(p, verts)
        p.use_smooth = smooth
    obj.data.update()


def set_smooth_all(objs: list[bpy.types.Object], smooth: bool) -> None:
    for o in objs:
        o.data.polygons.foreach_set("use_smooth", [smooth] * len(o.data.polygons))
        o.data.update()


def decimate_to_max_tris(objs: list[bpy.types.Object], max_tris: int) -> None:
    def count_tris(o):
        o.data.calc_loop_triangles()
        return len(o.data.loop_triangles)

    total = sum(count_tris(o) for o in objs)
    if total <= max_tris:
        return
    ratio = max(0.08, (max_tris * 0.94) / total)
    for o in objs:
        if count_tris(o) < 80:
            continue
        mod = o.modifiers.new(name="Decimate", type="DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=mod.name)


def clean_unused_data() -> None:
    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)


def compute_stats(objs: list[bpy.types.Object]) -> tuple[int, Vector, Vector]:
    tris = 0
    for o in objs:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    mn, mx = objects_bounds(objs)
    # Convert Blender Z-up (x, y, z) -> glTF Y-up (x, z, -y)
    gmin = Vector((mn.x, mn.z, -mx.y))
    gmax = Vector((mx.x, mx.z, -mn.y))
    return tris, gmin, gmax


def export_glb(filename: str, objs: list[bpy.types.Object]) -> dict:
    clean_unused_data()
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUTPUT_DIR / filename

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=False,
        export_materials="EXPORT",
        export_normals=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )

    tris, gmin, gmax = compute_stats(objs)
    size_bytes = out_path.stat().st_size
    return {
        "file": filename,
        "bytes": size_bytes,
        "tris": tris,
        "gltf_min": gmin,
        "gltf_max": gmax,
    }


def find_mesh_by_parent_prefix(prefix: str) -> list[bpy.types.Object]:
    out = []
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        if o.parent and o.parent.name.startswith(prefix):
            out.append(o)
    return out


def find_mesh_exact(name: str) -> bpy.types.Object:
    obj = bpy.data.objects.get(name)
    if obj is None or obj.type != "MESH":
        raise RuntimeError(f"Expected mesh object {name!r} not found")
    return obj


# ---------------------------------------------------------------------------
# Asset Builders
# ---------------------------------------------------------------------------

def build_room_bathtub() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_BATHTUB))
    tub = [o for o in bpy.data.objects if o.type == "MESH"][0]
    objs = keep_only_meshes([tub])
    strip_all_images_and_old_materials()

    p = make_palette()
    # Assign materials per connected component before decimation so faucet & wood feet stay crisp
    bm = bmesh.new()
    bm.from_mesh(tub.data)
    bm.faces.ensure_lookup_table()
    visited_v = set()
    face_mat_by_idx: dict[int, int] = {}
    # 0 = cream_ceramic, 1 = brass, 2 = warm_oak (feet/trim)
    for v in bm.verts:
        if v.index in visited_v:
            continue
        stack = [v]
        comp_v = []
        comp_f = set()
        visited_v.add(v.index)
        while stack:
            cur = stack.pop()
            comp_v.append(cur)
            for f in cur.link_faces:
                comp_f.add(f.index)
            for e in cur.link_edges:
                nv = e.other_vert(cur)
                if nv.index not in visited_v:
                    visited_v.add(nv.index)
                    stack.append(nv)
        xs = [c.co.x for c in comp_v]
        ys = [c.co.y for c in comp_v]
        zs = [c.co.z for c in comp_v]
        min_z, max_z = min(zs), max(zs)
        max_y = max(ys)
        w = max(xs) - min(xs)
        # Faucet / taps / spout cluster sits along rear (+Y) high edge, or small drain rings inside center
        is_faucet = (max_z > 55.6 and max_y > 33.0) or (min_z > 54.0 and max_y > 32.0)
        is_drain = (max_z < 16.5 and min_z > 11.5 and w < 22.0 and max(abs(min(xs)), abs(max(xs))) < 82.0)
        is_feet = (max_z < 24.8 and w < 22.0 and min_z < 11.5)
        if is_faucet or is_drain:
            m_idx = 1
        elif is_feet:
            m_idx = 2
        else:
            m_idx = 0
        for fi in comp_f:
            face_mat_by_idx[fi] = m_idx
    bm.free()

    tub.data.materials.clear()
    tub.data.materials.append(p["cream_ceramic"])
    tub.data.materials.append(p["brass"])
    tub.data.materials.append(p["warm_oak"])
    for poly in tub.data.polygons:
        poly.material_index = face_mat_by_idx.get(poly.index, 0)
        poly.use_smooth = True
    tub.data.update()

    # Decimate aggressively from 8,639 tris down to <= 2,400 tris
    decimate_to_max_tris(objs, 2400)

    # Normalize to W ~1.35m, D ~0.78m, H ~0.62m, front facing -Y (+Z in glTF)
    scale_objects_to_bounds(objs, target_w=1.35, target_d=0.78, target_h=0.62, uniform=False)
    set_smooth_all(objs, True)
    tub.name = "RoomBathtub"
    return export_glb("room_bathtub.glb", objs)


def build_room_bookshelf_tall() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_BOOKSHELVES))
    shelf = find_mesh_exact("BookShelf_Drawers_Bookshelf_0")
    knobs = find_mesh_exact("BookShelf_Drawers_Knobs_0")
    objs = keep_only_meshes([shelf, knobs])
    strip_all_images_and_old_materials()

    p = make_palette()

    def shelf_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        # Espresso trim on crown molding, back panel, and drawer fronts
        if ctr.z > 3.44 or ctr.y > 0.39 or (ctr.z < 1.38 and ctr.y < -0.31):
            return 1  # walnut_trim
        return 0  # warm_oak

    assign_mats_by_predicate(shelf, [p["warm_oak"], p["walnut_trim"]], shelf_mat_pred, smooth=False)
    assign_single_mat(knobs, p["brass"])
    set_smooth_all([knobs], True)

    scale_objects_to_bounds(objs, target_w=0.85, target_d=0.38, target_h=1.65, uniform=False)
    shelf.name = "RoomBookshelfTallBody"
    knobs.name = "RoomBookshelfTallKnobs"
    return export_glb("room_bookshelf_tall.glb", objs)


def build_room_living_sofa_table() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_TINY_LIVING))
    sofa = find_mesh_exact("Object_26")       # TinyLiving_LovelyLoveseat_12 (1,130 tris)
    table = find_mesh_exact("Object_24")      # TinyLiving_SirCumferenceCoffeeTable_11 (348 tris)
    bookends = find_mesh_exact("Object_14")   # TinyLiving_BotanicalBookends_5 (297 tris)
    objs = keep_only_meshes([sofa, table, bookends])
    strip_all_images_and_old_materials()

    p = make_palette()

    # Center each piece locally first for clean vignette layout (facing -Y -> +Z glTF)
    s_mn, s_mx = objects_bounds([sofa])
    shift_objects([sofa], Vector((-(s_mn.x + s_mx.x) * 0.5, -(s_mn.y + s_mx.y) * 0.5, -s_mn.z)))
    s_mn, s_mx = objects_bounds([sofa])

    t_mn, t_mx = objects_bounds([table])
    shift_objects([table], Vector((-(t_mn.x + t_mx.x) * 0.5, -(t_mn.y + t_mx.y) * 0.5, -t_mn.z)))
    # Place round coffee table neatly in front of sofa (-Y side)
    t_mn, t_mx = objects_bounds([table])
    table_target_y = s_mn.y - 0.12 - (t_mx.y - t_mn.y) * 0.5
    shift_objects([table], Vector((0.0, table_target_y, 0.0)))
    t_mn, t_mx = objects_bounds([table])

    # Rotate botanical bookends so they sit nicely along X across the coffee table
    b_mn, b_mx = objects_bounds([bookends])
    shift_objects([bookends], Vector((-(b_mn.x + b_mx.x) * 0.5, -(b_mn.y + b_mx.y) * 0.5, -b_mn.z)))
    rotate_objects_z([bookends], math.pi * 0.5)
    shift_objects([bookends], Vector((0.0, table_target_y, t_mx.z - 0.002)))

    # Flat cozy materials (no image textures)
    def sofa_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        # Wooden base & legs below seat frame
        if ctr.z < 0.19:
            return 1  # warm_oak
        # Subtle warm cream piping/back accents on very bottom/sides? Keep clean sage cushion + oak frame
        return 0  # sage

    def table_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        if ctr.z > 0.43:
            return 1  # warm_cream tabletop
        return 0  # warm_oak legs

    def bookends_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        rel_z = ctr.z - t_mx.z
        if rel_z < 0.125 and abs(ctr.x) > 0.10:
            return 0  # terracotta planters
        if rel_z >= 0.125 and abs(ctr.x) > 0.10:
            return 1  # leaf_mid foliage
        return 2  # warm_cream books

    assign_mats_by_predicate(sofa, [p["sage"], p["warm_oak"]], sofa_mat_pred, smooth=True)
    assign_mats_by_predicate(table, [p["warm_oak"], p["warm_cream"]], table_mat_pred, smooth=True)
    assign_mats_by_predicate(bookends, [p["terracotta"], p["leaf_mid"], p["warm_cream"]], bookends_mat_pred, smooth=True)

    # Uniformly fit inside W <= 1.65m, D <= 1.25m, H <= 1.05m
    scale_objects_to_bounds(objs, target_w=1.60, max_w=1.65, max_d=1.25, max_h=1.05, uniform=True)
    decimate_to_max_tris(objs, 4500)

    sofa.name = "RoomLivingLoveseat"
    table.name = "RoomLivingCoffeeTable"
    bookends.name = "RoomLivingBotanicalBookends"
    return export_glb("room_living_sofa_table.glb", objs)


def build_room_living_media_shelf() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_TINY_LIVING))
    media_body = find_mesh_exact("Object_16")     # TinyLiving_MediaMarathoner_8 (713 tris)
    media_screen = find_mesh_exact("Object_18")   # s4studio_mesh_3_7 (TV screen, 2 tris)
    bookcase = find_mesh_exact("Object_94")       # TinyLiving_PowerTowerBookcase_47 (350 tris)
    bookcase_door = find_mesh_exact("Object_96")  # s4studio_mesh_1.002_46 (12 tris)
    objs = keep_only_meshes([media_body, media_screen, bookcase, bookcase_door])
    strip_all_images_and_old_materials()

    p = make_palette()

    # Align media unit + bookcase side-by-side along X, backs roughly flush (+Y), grounded at Z = 0
    m_group = [media_body, media_screen]
    b_group = [bookcase, bookcase_door]

    m_mn, m_mx = objects_bounds(m_group)
    shift_objects(m_group, Vector((-(m_mn.x + m_mx.x) * 0.5, -m_mx.y, -m_mn.z)))
    m_mn, m_mx = objects_bounds(m_group)

    b_mn, b_mx = objects_bounds(b_group)
    shift_objects(b_group, Vector((-(b_mn.x + b_mx.x) * 0.5, -b_mx.y, -b_mn.z)))
    b_mn, b_mx = objects_bounds(b_group)

    # Put bookcase neatly to the right (+X) of the media console
    shift_objects(b_group, Vector((m_mx.x + 0.04 + (b_mx.x - b_mn.x) * 0.5, 0.0, 0.0)))

    # Flat cozy materials (check before scaling using local coords relative to media body)
    def media_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        # Small handles protrude in front of lower cabinet (narrow area filter avoids door slabs)
        if 0.40 < ctr.z < 0.60 and ctr.y < (m_mn.y + 0.08) and poly.area < 0.012:
            return 2  # brass
        # Lower cabinet cream fronts
        if 0.27 < ctr.z < 0.72 and ctr.y < (m_mn.y + 0.14):
            return 1  # warm_cream
        return 0  # warm_oak

    assign_mats_by_predicate(media_body, [p["warm_oak"], p["warm_cream"], p["brass"]], media_mat_pred, smooth=False)
    assign_single_mat(media_screen, p["slate_screen"])
    assign_single_mat(bookcase, p["warm_oak"])
    assign_single_mat(bookcase_door, p["sage"])
    set_smooth_all([bookcase, bookcase_door, media_screen], False)

    # Scale uniformly to fit W <= 1.55m, D <= 0.50m, H <= 1.55m
    scale_objects_to_bounds(objs, target_h=1.52, max_w=1.55, max_d=0.50, max_h=1.55, uniform=True)
    decimate_to_max_tris(objs, 4000)

    media_body.name = "RoomMediaConsole"
    media_screen.name = "RoomMediaTVScreen"
    bookcase.name = "RoomMediaSideBookcase"
    bookcase_door.name = "RoomMediaSideBookcaseDoor"
    return export_glb("room_living_media_shelf.glb", objs)


def build_room_kitchenette_counter() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_KITCHEN))

    cab = find_mesh_exact("Kitchen Cabinet 3_Atlas Texture_0")
    cab_door_a = find_mesh_exact("Cabinet Door.006_Atlas Texture_0")
    cab_door_b = find_mesh_exact("Cabinet Door.009_Atlas Texture_0")
    wall_shelf = find_mesh_exact("Wall Shelf _Atlas Texture_0")
    plates_1 = find_mesh_exact("Plates 1_Atlas Texture_0")
    plates_2 = find_mesh_exact("Plates 2_Atlas Texture_0")
    glass = find_mesh_exact("Glass_Transparency_0")
    salt = find_mesh_exact("Salt_Atlas Texture_0")
    pepper = find_mesh_exact("Pepper_Atlas Texture_0")

    fridge = find_mesh_exact("Fridge_Atlas Texture_0")
    fridge_door_top = find_mesh_exact("Refrigerator Door_Atlas Texture_0")
    fridge_door_bot = find_mesh_exact("Refrigerator Door.001_Atlas Texture_0")

    counter_group = [cab, cab_door_a, cab_door_b, wall_shelf, plates_1, plates_2, glass, salt, pepper]
    fridge_group = [fridge, fridge_door_top, fridge_door_bot]
    objs = keep_only_meshes(counter_group + fridge_group)
    strip_all_images_and_old_materials()

    p = make_palette()

    # Rotate counter group +90° around Z so its -X front becomes -Y front (+Z in glTF)
    rotate_objects_z(counter_group, math.pi * 0.5)

    # Align backs flush at Y = 0 and bottoms grounded at Z = 0
    c_mn, c_mx = objects_bounds(counter_group)
    shift_objects(counter_group, Vector((-(c_mn.x + c_mx.x) * 0.5, -c_mx.y, -c_mn.z)))
    c_mn, c_mx = objects_bounds(counter_group)

    f_mn, f_mx = objects_bounds(fridge_group)
    shift_objects(fridge_group, Vector((-(f_mn.x + f_mx.x) * 0.5, -f_mx.y, -f_mn.z)))
    f_mn, f_mx = objects_bounds(fridge_group)

    # Place fridge neatly on the right side (+X) of the counter with clean breathing room
    fridge_offset_x = c_mx.x + 0.26 + (f_mx.x - f_mn.x) * 0.5
    shift_objects(fridge_group, Vector((fridge_offset_x, 0.0, 0.0)))
    f_mn, f_mx = objects_bounds(fridge_group)

    # Add two tiny rounded-feel brass handles & a subtle divider trim on the retro fridge front
    def add_fridge_box(name: str, size: tuple[float, float, float], loc: tuple[float, float, float], mat: bpy.types.Material):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(loc), verts=bm.verts)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        assign_single_mat(o, mat)
        for p_ in o.data.polygons:
            p_.use_smooth = False
        return o

    fridge_left_x = f_mn.x + 0.42
    handle_y = f_mn.y - 0.14
    h_top = add_fridge_box("RoomFridgeHandleTop", (0.14, 0.20, 0.90), (fridge_left_x, handle_y, 5.55), p["brass"])
    h_bot = add_fridge_box("RoomFridgeHandleBot", (0.14, 0.20, 1.30), (fridge_left_x, handle_y, 3.40), p["brass"])
    seam = add_fridge_box(
        "RoomFridgeDoorSeam",
        ((f_mx.x - f_mn.x) * 1.01, 0.08, 0.08),
        ((f_mn.x + f_mx.x) * 0.5, f_mn.y - 0.01, 4.74),
        p["walnut_trim"],
    )
    objs.extend([h_top, h_bot, seam])

    # Cozy cafe materials: honey oak cabinets, cream countertop, sage/mint fridge, brass handles
    def cab_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        # Cream countertop slab (top faces & edge lip)
        if ctr.z > 2.58:
            return 1  # cream_ceramic
        return 0  # honey_oak

    def door_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        # Handles protrude sharply toward -Y beyond the door slab face
        if ctr.y < (c_mn.y + 0.15) and poly.area < 0.09:
            return 1  # brass
        return 0  # honey_oak

    fridge_door_mat = make_flat_mat("RoomSageMintLight", "#A5CCB5", roughness=0.52)

    assign_mats_by_predicate(cab, [p["honey_oak"], p["cream_ceramic"]], cab_mat_pred, smooth=False)
    assign_mats_by_predicate(cab_door_a, [p["honey_oak"], p["brass"]], door_mat_pred, smooth=False)
    assign_mats_by_predicate(cab_door_b, [p["honey_oak"], p["brass"]], door_mat_pred, smooth=False)
    assign_single_mat(wall_shelf, p["warm_oak"])
    assign_single_mat(plates_1, p["cream_ceramic"])
    assign_single_mat(plates_2, p["warm_cream"])
    assign_single_mat(glass, p["cup_tint"])
    assign_single_mat(salt, p["cream_ceramic"])
    assign_single_mat(pepper, p["walnut_trim"])
    assign_single_mat(fridge, p["sage_mint"])
    assign_single_mat(fridge_door_top, fridge_door_mat)
    assign_single_mat(fridge_door_bot, fridge_door_mat)

    set_smooth_all([plates_1, plates_2, glass, salt, pepper], True)
    set_smooth_all([cab, cab_door_a, cab_door_b, wall_shelf, fridge, fridge_door_top, fridge_door_bot], False)

    # Fit comfortably inside W <= 1.75m, D <= 0.90m, H <= 1.55m
    scale_objects_to_bounds(objs, target_h=1.52, max_w=1.75, max_d=0.90, max_h=1.55, uniform=True)
    decimate_to_max_tris(objs, 4500)

    cab.name = "RoomKitchenCabinet"
    wall_shelf.name = "RoomKitchenWallShelf"
    fridge.name = "RoomKitchenFridge"
    return export_glb("room_kitchenette_counter.glb", objs)


# ---------------------------------------------------------------------------
# Cafe Wing Asset Helpers & Builders (from ps1ps2_kitchen_props_assets_free.glb)
# ---------------------------------------------------------------------------

def make_cafe_extra_mats() -> dict[str, bpy.types.Material]:
    return {
        "charcoal": make_flat_mat("CafeCharcoal", "#383C42", roughness=0.60, metallic=0.18),
        "slate": make_flat_mat("CafeSlate", "#4C535B", roughness=0.56, metallic=0.22),
        "steel": make_flat_mat("CafeWarmSteel", "#8D949B", roughness=0.40, metallic=0.58),
        "oven_glow": make_flat_mat("CafeOvenGlow", "#E6B46A", roughness=0.42),
        "pastry_gold": make_flat_mat("CafePastryGold", "#D79A52", roughness=0.80),
        "pastry_crust": make_flat_mat("CafePastryCrust", "#B87439", roughness=0.84),
        "espresso_dark": make_flat_mat("CafeEspressoDark", "#332018", roughness=0.76),
    }


def add_box(
    name: str,
    size: tuple[float, float, float],
    loc: tuple[float, float, float],
    mat: bpy.types.Material,
    bevel: float = 0.0,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(loc), verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    assign_single_mat(o, mat)
    for poly in o.data.polygons:
        poly.use_smooth = False
    return o


def add_cyl(
    name: str,
    radius1: float,
    radius2: float,
    depth: float,
    loc: tuple[float, float, float],
    mat: bpy.types.Material,
    segments: int = 20,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius1,
        radius2=radius2,
        depth=depth,
    )
    rot_mat = (
        Matrix.Rotation(rot_euler[2], 4, "Z")
        @ Matrix.Rotation(rot_euler[1], 4, "Y")
        @ Matrix.Rotation(rot_euler[0], 4, "X")
    )
    bmesh.ops.transform(bm, matrix=Matrix.Translation(loc) @ rot_mat, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    assign_single_mat(o, mat)
    for poly in o.data.polygons:
        poly.use_smooth = smooth
    return o


def solidify_mesh(obj: bpy.types.Object, thickness: float, offset: float = 0.0) -> None:
    mod = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    mod.thickness = thickness
    mod.offset = offset
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def build_cafe_trash_bin() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_KITCHEN))
    can = find_mesh_exact("Can_Atlas Texture_0")
    objs = keep_only_meshes([can])
    strip_all_images_and_old_materials()

    p = make_palette()
    ex = make_cafe_extra_mats()

    # Center and scale Can_Atlas Texture_0 into a tall cozy cafe step-bin body
    c_mn, c_mx = objects_bounds([can])
    shift_objects([can], Vector((-(c_mn.x + c_mx.x) * 0.5, -(c_mn.y + c_mx.y) * 0.5, -c_mn.z)))
    c_mn, c_mx = objects_bounds([can])
    c_sz = c_mx - c_mn
    sx = 0.39 / c_sz.x
    sy = 0.39 / c_sz.y
    sz = 0.64 / c_sz.z
    can.data.transform(Matrix.Diagonal((sx, sy, sz, 1.0)))
    can.data.update()
    shift_objects([can], Vector((0.0, 0.0, 0.035)))

    # Flared slate base plinth ring grounded at Z = 0
    base = add_cyl("CafeTrashBase", 0.214, 0.204, 0.046, (0.0, 0.0, 0.023), ex["slate"], segments=24, smooth=True)
    # Mid decorative brass band (proud of the 12-sided Can body) & upper rim collar
    mid_band = add_cyl("CafeTrashMidBand", 0.208, 0.208, 0.026, (0.0, 0.0, 0.48), p["brass"], segments=24, smooth=True)
    rim_collar = add_cyl("CafeTrashRimCollar", 0.212, 0.214, 0.038, (0.0, 0.0, 0.682), ex["slate"], segments=24, smooth=True)
    brass_rim = add_cyl("CafeTrashRimTrim", 0.218, 0.218, 0.018, (0.0, 0.0, 0.703), p["brass"], segments=24, smooth=True)

    # Color the upper rim of the can body in brass, keep bottom hidden inside slate base
    def can_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        if ctr.z > 0.665:
            return 1  # brass
        return 0  # charcoal

    assign_mats_by_predicate(can, [ex["charcoal"], p["brass"]], can_mat_pred, smooth=True)

    # Slightly domed cozy hinged lid in slate/charcoal + small brass lift tab (front -Y)
    lid_lower = add_cyl("CafeTrashLidLower", 0.206, 0.194, 0.040, (0.0, 0.0, 0.728), ex["slate"], segments=24, smooth=True)
    lid_cap = add_cyl("CafeTrashLidCap", 0.194, 0.145, 0.034, (0.0, 0.0, 0.763), ex["charcoal"], segments=24, smooth=True)
    lid_tab = add_box("CafeTrashLidTab", (0.095, 0.042, 0.016), (0.0, -0.208, 0.716), p["brass"], bevel=0.003)

    # Rear hinge block (+Y)
    hinge = add_box("CafeTrashHinge", (0.095, 0.052, 0.068), (0.0, 0.208, 0.705), ex["charcoal"], bevel=0.005)
    hinge_rod = add_cyl("CafeTrashHingeRod", 0.010, 0.010, 0.118, (0.0, 0.222, 0.715), p["brass"], segments=12, rot_euler=(0.0, math.pi * 0.5, 0.0))

    # Front foot pedal (-Y) + lever arm
    pedal_housing = add_box("CafeTrashPedalHousing", (0.110, 0.085, 0.060), (0.0, -0.195, 0.032), ex["charcoal"], bevel=0.004)
    pedal_bar = add_box("CafeTrashPedalBar", (0.032, 0.095, 0.018), (0.0, -0.225, 0.030), ex["steel"], bevel=0.002)
    pedal_pad = add_box("CafeTrashPedalPad", (0.118, 0.056, 0.018), (0.0, -0.268, 0.032), p["brass"], bevel=0.004)

    # Two subtle side grip bars (±X)
    handle_l = add_box("CafeTrashHandleL", (0.022, 0.090, 0.018), (-0.208, 0.0, 0.56), p["brass"], bevel=0.003)
    handle_r = add_box("CafeTrashHandleR", (0.022, 0.090, 0.018), (0.208, 0.0, 0.56), p["brass"], bevel=0.003)

    objs.extend([
        base, mid_band, rim_collar, brass_rim,
        lid_lower, lid_cap, lid_tab,
        hinge, hinge_rod,
        pedal_housing, pedal_bar, pedal_pad,
        handle_l, handle_r,
    ])

    decimate_to_max_tris(objs, 2000)
    scale_objects_to_bounds(objs, target_h=0.78, uniform=True)
    can.name = "CafeTrashBinBody"
    return export_glb("cafe_trash_bin.glb", objs)


def build_cafe_pastry_oven() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_KITCHEN))

    oven = find_mesh_exact("Oven_Atlas Texture_0")
    oven_door = find_mesh_exact("Oven Door_Atlas Texture_0")
    oven_glass = bpy.data.objects.get("Oven Door_Transparency_0")
    tray = find_mesh_exact("Baking Tray_Atlas Texture_0")
    cab = find_mesh_exact("Kitchen Cabinet 1_Atlas Texture_0")
    plate = find_mesh_exact("Plate_Atlas Texture_0")
    glass = find_mesh_exact("Glass_Transparency_0")

    keep = [oven, oven_door, tray, cab, plate, glass]
    if oven_glass is not None and oven_glass.type == "MESH":
        keep.append(oven_glass)
    objs = keep_only_meshes(keep)
    strip_all_images_and_old_materials()

    p = make_palette()
    ex = make_cafe_extra_mats()

    # Rotate oven group +90 deg so its -X front faces -Y (+Z in glTF)
    oven_group = [oven, oven_door, tray]
    if oven_glass is not None:
        oven_group.append(oven_glass)
    rotate_objects_z(oven_group, math.pi * 0.5)

    # Align oven grounded at Z=0, back flush at Y=0, left of center
    o_mn, o_mx = objects_bounds(oven_group)
    shift_objects(oven_group, Vector((-(o_mn.x + o_mx.x) * 0.5, -o_mx.y, -o_mn.z)))
    o_mn, o_mx = objects_bounds(oven_group)
    o_w = o_mx.x - o_mn.x
    o_h = o_mx.z - o_mn.z

    # Align Kitchen Cabinet 1 (front already -Y) grounded at Z=0, flush back at Y=0, right of oven
    k_mn, k_mx = objects_bounds([cab])
    shift_objects([cab], Vector((-(k_mn.x + k_mx.x) * 0.5, -k_mx.y, -k_mn.z)))
    k_mn, k_mx = objects_bounds([cab])
    k_w = k_mx.x - k_mn.x
    k_d = k_mx.y - k_mn.y
    cab_gap = 0.08
    cab_center_x = o_mx.x + cab_gap + k_w * 0.5
    shift_objects([cab], Vector((cab_center_x, 0.0, 0.0)))
    k_mn, k_mx = objects_bounds([cab])
    k_h = k_mx.z - k_mn.z
    cab_top_z = k_mx.z

    # Scale cabinet slightly so its counter height matches oven top cleanly (~3.01 -> ~3.05)
    # Place countertop slab on top of the cabinet
    slab_h = 0.16
    slab_d = max(k_d, o_mx.y - o_mn.y) + 0.08
    cab_slab = add_box(
        "CafePastryCounterSlab",
        (k_w + 0.14, slab_d, slab_h),
        (cab_center_x, -slab_d * 0.5 + 0.02, cab_top_z + slab_h * 0.5),
        p["cream_ceramic"],
        bevel=0.02,
    )
    counter_top_z = cab_top_z + slab_h

    # Close the open front recess of Kitchen Cabinet 1 with two cozy doors & brass knobs
    door_w = k_w * 0.45
    door_h = k_h * 0.80
    door_z = k_mn.z + k_h * 0.48
    door_y = k_mn.y - 0.03
    door_l = add_box("CafePastryDoorL", (door_w, 0.09, door_h), (cab_center_x - door_w * 0.54, door_y, door_z), p["warm_cream"], bevel=0.015)
    door_r = add_box("CafePastryDoorR", (door_w, 0.09, door_h), (cab_center_x + door_w * 0.54, door_y, door_z), p["warm_cream"], bevel=0.015)
    knob_l = add_cyl("CafePastryKnobL", 0.065, 0.065, 0.08, (cab_center_x - 0.24, door_y - 0.08, door_z + 0.42), p["brass"], segments=12, rot_euler=(math.pi * 0.5, 0.0, 0.0))
    knob_r = add_cyl("CafePastryKnobR", 0.065, 0.065, 0.08, (cab_center_x + 0.24, door_y - 0.08, door_z + 0.42), p["brass"], segments=12, rot_euler=(math.pi * 0.5, 0.0, 0.0))

    # Oven details: brass handle bar + 4 control knobs along upper oven fascia
    od_mn, od_mx = objects_bounds([oven_door])
    oven_cx = (o_mn.x + o_mx.x) * 0.5
    handle_bar = add_cyl(
        "CafeOvenHandleBar",
        0.055,
        0.055,
        (od_mx.x - od_mn.x) * 0.72,
        (oven_cx, od_mn.y - 0.14, od_mx.z - 0.18),
        p["brass"],
        segments=12,
        rot_euler=(0.0, math.pi * 0.5, 0.0),
    )
    knobs = []
    for i in range(4):
        kx = oven_cx - 0.90 + i * 0.60
        knobs.append(add_cyl(
            f"CafeOvenKnob_{i}",
            0.095,
            0.085,
            0.12,
            (kx, o_mn.y - 0.05, o_mx.z - 0.38),
            p["brass"],
            segments=12,
            rot_euler=(math.pi * 0.5, 0.0, 0.0),
        ))

    # Place Baking Tray visibly on the left half of the pastry countertop with real thickness
    solidify_mesh(tray, thickness=0.06, offset=1.0)
    t_mn, t_mx = objects_bounds([tray])
    t_sz = t_mx - t_mn
    tray_sx = 1.65 / max(t_sz.x, 0.01)
    tray_sy = 1.25 / max(t_sz.y, 0.01)
    shift_objects([tray], Vector((-(t_mn.x + t_mx.x) * 0.5, -(t_mn.y + t_mx.y) * 0.5, -t_mn.z)))
    tray.data.transform(Matrix.Diagonal((tray_sx, tray_sy, 1.0, 1.0)))
    tray.data.update()
    tray_cx = cab_center_x - 0.66
    tray_cy = -slab_d * 0.52
    shift_objects([tray], Vector((tray_cx, tray_cy, counter_top_z + 0.005)))

    # Cute warm golden pastries sitting neatly on the baking tray
    pastries = []
    for i, dx in enumerate((-0.44, 0.0, 0.44)):
        pastries.append(add_cyl(
            f"CafePastryBun_{i}",
            0.18,
            0.12,
            0.22,
            (tray_cx + dx, tray_cy - 0.05 + (0.08 if i == 1 else -0.04), counter_top_z + 0.17),
            ex["pastry_gold"] if i != 1 else ex["pastry_crust"],
            segments=14,
            smooth=True,
        ))

    # Place Plate + pastry dome + Glass cleanly on right half of countertop
    pl_mn, pl_mx = objects_bounds([plate])
    shift_objects([plate], Vector((-(pl_mn.x + pl_mx.x) * 0.5, -(pl_mn.y + pl_mx.y) * 0.5, -pl_mn.z)))
    plate.data.transform(Matrix.Diagonal((1.45, 1.45, 2.2, 1.0)))
    plate.data.update()
    plate_cx = cab_center_x + 0.92
    plate_cy = -slab_d * 0.52
    shift_objects([plate], Vector((plate_cx, plate_cy, counter_top_z + 0.005)))
    cake = add_cyl("CafePastryCake", 0.25, 0.21, 0.34, (plate_cx, plate_cy, counter_top_z + 0.22), p["blush"], segments=16, smooth=True)
    cake_top = add_cyl("CafePastryCakeTop", 0.26, 0.19, 0.10, (plate_cx, plate_cy, counter_top_z + 0.42), p["cream_ceramic"], segments=16, smooth=True)

    gl_mn, gl_mx = objects_bounds([glass])
    shift_objects([glass], Vector((-(gl_mn.x + gl_mx.x) * 0.5, -(gl_mn.y + gl_mx.y) * 0.5, -gl_mn.z)))
    glass.data.transform(Matrix.Diagonal((1.8, 1.8, 1.8, 1.0)))
    glass.data.update()
    shift_objects([glass], Vector((cab_center_x + 0.42, -slab_d * 0.22, counter_top_z + 0.005)))

    # Cozy low bake-display riser shelf behind the cabinet (+Y edge) for rich café height
    total_min_x = o_mn.x - 0.06
    total_max_x = k_mx.x + 0.06
    back_w = total_max_x - total_min_x
    back_cx = (total_min_x + total_max_x) * 0.5
    ledge_bottom_z = max(o_h, counter_top_z) + 1.12
    backsplash = add_box(
        "CafePastryBacksplash",
        (back_w, 0.14, ledge_bottom_z - min(o_h, counter_top_z) + 0.10),
        (back_cx, -0.05, (ledge_bottom_z + min(o_h, counter_top_z)) * 0.5),
        p["warm_oak"],
        bevel=0.015,
    )
    top_ledge = add_box(
        "CafePastryTopLedge",
        (back_w + 0.10, 0.56, 0.12),
        (back_cx, -0.26, ledge_bottom_z + 0.06),
        p["cream_ceramic"],
        bevel=0.02,
    )
    ledge_trim = add_box(
        "CafePastryTopTrim",
        (back_w + 0.14, 0.06, 0.08),
        (back_cx, -0.54, ledge_bottom_z + 0.04),
        p["brass"],
        bevel=0.008,
    )
    # Two brass support posts resting firmly on the oven top (left) & counter slab (right)
    left_base_z = o_h - 0.08
    right_base_z = counter_top_z - 0.04
    post_l = add_box(
        "CafePastryPostL",
        (0.10, 0.10, ledge_bottom_z - left_base_z + 0.04),
        (total_min_x + 0.16, -0.44, (ledge_bottom_z + left_base_z) * 0.5),
        p["brass"],
    )
    post_r = add_box(
        "CafePastryPostR",
        (0.10, 0.10, ledge_bottom_z - right_base_z + 0.04),
        (total_max_x - 0.16, -0.44, (ledge_bottom_z + right_base_z) * 0.5),
        p["brass"],
    )
    # Subtle stove burner rings on the oven cooktop
    burners = []
    for bx in (oven_cx - 0.72, oven_cx + 0.72):
        for by in (-0.65, -1.45):
            burners.append(add_cyl(
                f"CafeOvenBurner_{bx:.1f}_{by:.1f}",
                0.30, 0.30, 0.05,
                (bx, by, o_h + 0.01),
                ex["charcoal"],
                segments=16,
                smooth=True,
            ))

    # Assign cozy flat materials (zero image textures)
    def oven_mat_pred(poly, verts):
        ctr = sum((verts[i].co for i in poly.vertices), Vector()) / len(poly.vertices)
        if ctr.z > o_mx.z - 0.18:
            return 1  # cream ceramic top
        if ctr.z < 0.25:
            return 2  # espresso toe-kick
        return 0  # slate body

    assign_mats_by_predicate(oven, [ex["slate"], p["cream_ceramic"], ex["espresso_dark"]], oven_mat_pred, smooth=False)
    assign_single_mat(oven_door, ex["charcoal"])
    if oven_glass is not None:
        assign_single_mat(oven_glass, ex["oven_glow"])
    assign_single_mat(tray, ex["steel"])
    assign_single_mat(cab, p["honey_oak"])
    assign_single_mat(plate, p["cream_ceramic"])
    assign_single_mat(glass, p["cup_tint"])

    set_smooth_all([plate, glass], True)
    set_smooth_all([oven, oven_door, cab, tray], False)

    objs.extend([
        cab_slab, door_l, door_r, knob_l, knob_r,
        handle_bar, *knobs, *burners,
        *pastries, cake, cake_top,
        backsplash, top_ledge, ledge_trim, post_l, post_r,
    ])

    # Fit cleanly inside W <= 1.55m, D <= 0.85m, H <= 1.45m, <= 3,500 tris
    decimate_to_max_tris(objs, 3500)
    scale_objects_to_bounds(objs, target_w=1.50, max_w=1.55, max_d=0.85, max_h=1.45, uniform=True)

    oven.name = "CafePastryOvenBody"
    cab.name = "CafePastryCabinet"
    tray.name = "CafePastryBakingTray"
    plate.name = "CafePastryPlate"
    glass.name = "CafePastryGlass"
    return export_glb("cafe_pastry_oven.glb", objs)


def build_cafe_prep_island() -> dict:
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_KITCHEN))

    cut_table = find_mesh_exact("Cut Table_Atlas Texture_0")
    cab2 = find_mesh_exact("Kitchen Cabinet 2_Atlas Texture_0")
    mw_body = find_mesh_exact("Microwave_Atlas Texture_0")
    mw_door = find_mesh_exact("Microwave Door_Atlas Texture_0")
    mw_glass = bpy.data.objects.get("Microwave Door_Transparency_0")
    mw_emit = bpy.data.objects.get("Microwave_Emission Material_0")

    keep = [cut_table, cab2, mw_body, mw_door]
    if mw_glass is not None and mw_glass.type == "MESH":
        keep.append(mw_glass)
    if mw_emit is not None and mw_emit.type == "MESH":
        keep.append(mw_emit)
    objs = keep_only_meshes(keep)
    strip_all_images_and_old_materials()

    p = make_palette()
    ex = make_cafe_extra_mats()

    # Rotate Kitchen Cabinet 2 (+45 deg) so its chamfered open corner faces -Y (+Z in glTF)
    rotate_objects_z([cab2], math.pi * 0.25)
    c_mn, c_mx = objects_bounds([cab2])
    shift_objects([cab2], Vector((-(c_mn.x + c_mx.x) * 0.5, -(c_mn.y + c_mx.y) * 0.5, -c_mn.z)))
    # Fit base cabinet into sleek prep-island proportion (W=4.2 -> 4.8, D=3.0 -> 2.1, H=3.0 -> 2.5)
    c_mn, c_mx = objects_bounds([cab2])
    c_sz = c_mx - c_mn
    cab2.data.transform(Matrix.Diagonal((4.8 / c_sz.x, 2.05 / c_sz.y, 2.55 / c_sz.z, 1.0)))
    cab2.data.update()
    c_mn, c_mx = objects_bounds([cab2])
    cab_top_z = c_mx.z
    cab_w = c_mx.x - c_mn.x
    cab_d = c_mx.y - c_mn.y

    # Wide cream ceramic island countertop slab with honey-oak trim lip
    slab_h = 0.20
    slab_w = cab_w + 0.50
    slab_d = cab_d + 0.36
    slab = add_box("CafePrepIslandTop", (slab_w, slab_d, slab_h), (0.0, 0.0, cab_top_z + slab_h * 0.5), p["cream_ceramic"], bevel=0.025)
    apron = add_box("CafePrepIslandApron", (cab_w + 0.20, cab_d + 0.14, 0.16), (0.0, 0.0, cab_top_z - 0.04), p["walnut_trim"], bevel=0.015)
    top_z = cab_top_z + slab_h

    # Clean centered front cabinet panel flush ahead of the chamfered opening (zero corner poke-through)
    panel_y = c_mn.y - 0.02
    front_panel = add_box("CafePrepFrontPanel", (cab_w * 0.25, 0.09, cab_top_z * 0.78), (0.0, panel_y, cab_top_z * 0.49), p["warm_cream"], bevel=0.015)
    pull_l = add_box("CafePrepPullL", (0.07, 0.07, 0.34), (-0.18, panel_y - 0.08, cab_top_z * 0.58), p["brass"], bevel=0.008)
    pull_r = add_box("CafePrepPullR", (0.07, 0.07, 0.34), (0.18, panel_y - 0.08, cab_top_z * 0.58), p["brass"], bevel=0.008)
    # Recessed espresso base kick sitting strictly inside the chamfered footprint
    kick = add_box("CafePrepKick", (cab_w * 0.44, cab_d * 0.52, 0.22), (0.0, 0.14, 0.11), ex["espresso_dark"])

    # Rotate Microwave group precisely so its door front normal aligns with -Y (+Z in glTF)
    mw_group = [mw_body, mw_door]
    if mw_glass is not None:
        mw_group.append(mw_glass)
    if mw_emit is not None:
        mw_group.append(mw_emit)

    # Compute exact rotation from Microwave Door glass or door face normal (-0.61, -0.79)
    mw_angle = -math.pi * 0.5 - math.atan2(-0.79, -0.61)
    rotate_objects_z(mw_group, mw_angle)
    m_mn, m_mx = objects_bounds(mw_group)
    shift_objects(mw_group, Vector((-(m_mn.x + m_mx.x) * 0.5, -(m_mn.y + m_mx.y) * 0.5, -m_mn.z)))
    m_mn, m_mx = objects_bounds(mw_group)
    m_sz = m_mx - m_mn
    mw_scale = 1.95 / max(m_sz.x, m_sz.y, 0.01)
    for o in mw_group:
        o.data.transform(Matrix.Diagonal((mw_scale, mw_scale, mw_scale, 1.0)))
        o.data.update()
    m_mn, m_mx = objects_bounds(mw_group)
    shift_objects(mw_group, Vector((-1.15, 0.10, top_z + 0.005)))
    m_mn, m_mx = objects_bounds(mw_group)
    # Add crisp microwave keypad strip & dial accents on the right cream fascia
    mw_keypad = add_box(
        "CafePrepMwKeypad",
        (0.28, 0.04, 0.42),
        (m_mx.x - 0.24, m_mn.y - 0.01, m_mn.z + 0.62),
        ex["slate"],
        bevel=0.005,
    )
    mw_dial = add_cyl(
        "CafePrepMwDial",
        0.09, 0.08, 0.08,
        (m_mx.x - 0.24, m_mn.y - 0.04, m_mn.z + 0.28),
        p["brass"],
        segments=12,
        rot_euler=(math.pi * 0.5, 0.0, 0.0),
    )

    # Place Cut Table (cutting board) neatly on right side of prep island top
    ct_mn, ct_mx = objects_bounds([cut_table])
    shift_objects([cut_table], Vector((-(ct_mn.x + ct_mx.x) * 0.5, -(ct_mn.y + ct_mx.y) * 0.5, -ct_mn.z)))
    cut_table.data.transform(Matrix.Diagonal((1.45, 1.45, 2.2, 1.0)))
    cut_table.data.update()
    board_cx, board_cy = 1.15, -0.18
    shift_objects([cut_table], Vector((board_cx, board_cy, top_z + 0.005)))

    # Minimalist espresso canisters / tamper accent on the cutting board & side
    jar_a = add_cyl("CafePrepJarA", 0.24, 0.24, 0.52, (board_cx + 0.28, board_cy + 0.42, top_z + 0.36), p["sage"], segments=16, smooth=True)
    jar_a_lid = add_cyl("CafePrepJarALid", 0.26, 0.24, 0.09, (board_cx + 0.28, board_cy + 0.42, top_z + 0.65), p["brass"], segments=16, smooth=True)
    jar_b = add_cyl("CafePrepJarB", 0.20, 0.20, 0.42, (board_cx - 0.32, board_cy + 0.38, top_z + 0.31), p["terracotta"], segments=16, smooth=True)
    jar_b_lid = add_cyl("CafePrepJarBLid", 0.22, 0.20, 0.08, (board_cx - 0.32, board_cy + 0.38, top_z + 0.55), p["brass"], segments=16, smooth=True)
    tamper_base = add_cyl("CafePrepTamperBase", 0.14, 0.12, 0.10, (board_cx, board_cy - 0.18, top_z + 0.16), p["brass"], segments=14, smooth=True)
    tamper_handle = add_cyl("CafePrepTamperHandle", 0.07, 0.10, 0.24, (board_cx, board_cy - 0.18, top_z + 0.33), p["walnut_trim"], segments=14, smooth=True)

    # Low rear rail with brass bar giving the island clean café silhouette
    rail_y = slab_d * 0.5 - 0.10
    rail_l = add_box("CafePrepRailL", (0.10, 0.10, 0.90), (-slab_w * 0.44, rail_y, top_z + 0.45), p["walnut_trim"])
    rail_r = add_box("CafePrepRailR", (0.10, 0.10, 0.90), (slab_w * 0.44, rail_y, top_z + 0.45), p["walnut_trim"])
    rail_bar = add_box("CafePrepRailBar", (slab_w * 0.90, 0.10, 0.10), (0.0, rail_y, top_z + 0.88), p["brass"], bevel=0.01)

    assign_single_mat(cab2, p["warm_oak"])
    assign_single_mat(cut_table, p["honey_oak"])
    assign_single_mat(mw_body, p["cream_ceramic"])
    assign_single_mat(mw_door, ex["slate"])
    if mw_glass is not None:
        assign_single_mat(mw_glass, p["slate_screen"])
    if mw_emit is not None:
        assign_single_mat(mw_emit, ex["oven_glow"])
    set_smooth_all([cab2, cut_table, mw_body, mw_door], False)

    objs.extend([
        slab, apron, kick, front_panel, pull_l, pull_r,
        mw_keypad, mw_dial,
        jar_a, jar_a_lid, jar_b, jar_b_lid, tamper_base, tamper_handle,
        rail_l, rail_r, rail_bar,
    ])

    decimate_to_max_tris(objs, 3500)
    scale_objects_to_bounds(objs, target_w=1.50, max_w=1.55, max_d=0.85, max_h=1.45, uniform=True)

    cab2.name = "CafePrepIslandCabinet"
    cut_table.name = "CafePrepCutBoard"
    mw_body.name = "CafePrepMicrowave"
    mw_door.name = "CafePrepMicrowaveDoor"
    return export_glb("cafe_prep_island.glb", objs)


# ---------------------------------------------------------------------------
# Main Runner
# ---------------------------------------------------------------------------

def main() -> None:
    extra_args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only_cafe = "--only-cafe" in extra_args

    if only_cafe:
        builders = [
            build_cafe_trash_bin,
            build_cafe_pastry_oven,
            build_cafe_prep_island,
        ]
    else:
        builders = [
            build_room_bathtub,
            build_room_bookshelf_tall,
            build_room_living_sofa_table,
            build_room_living_media_shelf,
            build_room_kitchenette_counter,
            build_cafe_trash_bin,
            build_cafe_pastry_oven,
            build_cafe_prep_island,
        ]
    results = [fn() for fn in builders]

    print("\n=== Steepy Hotel — Room Furniture Pack Optimization Summary ===")
    print(f"Output directory: {OUTPUT_DIR}")
    print(f"{'File':<32} {'Size (KB)':>10} {'Tris':>7}  {'glTF Y range (m)':<20} {'W x H x D (m)'}")
    print("-" * 96)
    for r in results:
        mn, mx = r["gltf_min"], r["gltf_max"]
        w, h, d = mx.x - mn.x, mx.y - mn.y, mx.z - mn.z
        print(
            f"{r['file']:<32} {r['bytes']/1024:>10.1f} {r['tris']:>7}  "
            f"[{mn.y:+6.3f}, {mx.y:+6.3f}]     {w:.2f} x {h:.2f} x {d:.2f}"
        )
    print("-" * 96)


if __name__ == "__main__":
    main()
