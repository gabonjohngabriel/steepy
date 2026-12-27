"""
Steep & Pause — Wave 1 New Woodland Visitors
Reproducible Blender 5.2 headless 3D asset generator for 4 new visitor GLBs.

Usage:
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" --background --python scripts/blender/generate_new_visitors.py

Generates 4 stylized rounded Animal Crossing-style visitor .glb assets into public/models/:
  - visitor_capybara.glb
  - visitor_calico_cat.glb
  - visitor_shiba.glb
  - visitor_tarsier.glb

Coordinate & export conventions (matching scripts/blender/generate_assets.py):
  - Blender Z-up; front faces -Y in Blender -> +Z in glTF (Y-up, export_yup=True).
  - Grounded bottom-center origin: lowest vertex at Y = 0 in glTF, centered in X & Z.
  - Flat warm cozy Principled BSDF materials (no image textures), smooth shading.
  - Strict budget: <= 3,500 triangles and < 120 KB per .glb.
"""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[2]
OUTPUT_DIR = REPO_ROOT / "public" / "models"


# ---------------------------------------------------------------------------
# Color & Material Helpers (matching generate_assets.py)
# ---------------------------------------------------------------------------

def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


_MAT_CACHE: dict[str, bpy.types.Material] = {}


def make_mat(
    name: str,
    color_hex: str,
    roughness: float = 0.76,
    metallic: float = 0.0,
) -> bpy.types.Material:
    if name in _MAT_CACHE and _MAT_CACHE[name].name in bpy.data.materials:
        return _MAT_CACHE[name]
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = mat.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_rgba(color_hex, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    _MAT_CACHE[name] = mat
    return mat


def palette() -> dict[str, bpy.types.Material]:
    return {
        # Shared cozy accents
        "cream": make_mat("Cream", "#FBF6EC", 0.76),
        "warm_cream": make_mat("WarmCream", "#F3E6D0", 0.78),
        "barong_cream": make_mat("BarongCream", "#F7EFE0", 0.74),
        "barong_gold": make_mat("BarongGold", "#D9B882", 0.68),
        "blush": make_mat("BlushPink", "#E8ABA8", 0.74),
        "pink_inner": make_mat("PinkInner", "#E8B0B2", 0.75),
        "ink": make_mat("EspressoInk", "#2A1F1A", 0.35),
        "espresso_fur": make_mat("EspressoFur", "#4F3729", 0.80),
        "eye_shine": make_mat("EyeShine", "#FFFFFF", 0.25),
        "sage": make_mat("SageMatcha", "#6CA074", 0.74),
        "sage_dark": make_mat("SageDark", "#4E7D57", 0.76),
        "yuzu_sage": make_mat("YuzuSage", "#84AE6E", 0.60),
        "coral": make_mat("CozyCoral", "#CF6D52", 0.74),
        "bandana_red": make_mat("BandanaRed", "#C84242", 0.72),
        # Capybara
        "capy_caramel": make_mat("CapyCaramel", "#B57B4E", 0.80),
        "capy_snout": make_mat("CapySnout", "#9A623B", 0.82),
        "capy_belly": make_mat("CapyBelly", "#C99468", 0.82),
        "capy_paw": make_mat("CapyPaw", "#6B462D", 0.82),
        # Calico cat
        "cat_orange": make_mat("CatOrange", "#DF8142", 0.76),
        "wood_btn": make_mat("WoodButton", "#7A4F30", 0.70),
        # Shiba
        "shiba_gold": make_mat("ShibaGold", "#DC9448", 0.76),
        "shiba_dark": make_mat("ShibaDark", "#BF7835", 0.78),
        # Tarsier
        "tarsier_fur": make_mat("TarsierFur", "#8F7B6C", 0.82),
        "tarsier_dark": make_mat("TarsierDark", "#6E5C4E", 0.84),
        "tarsier_light": make_mat("TarsierLight", "#CBB8A6", 0.80),
        "tarsier_tail": make_mat("TarsierTail", "#B39282", 0.78),
        "tarsier_amber": make_mat("TarsierAmber", "#D98A28", 0.25),
    }


# ---------------------------------------------------------------------------
# Scene & Low-Budget Smooth Primitive Helpers
# ---------------------------------------------------------------------------

def reset_scene() -> None:
    _MAT_CACHE.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if bpy.context.scene is None:
        bpy.data.scenes.new("Scene")


def link_obj(obj: bpy.types.Object) -> bpy.types.Object:
    bpy.context.scene.collection.objects.link(obj)
    return obj


def set_smooth(obj: bpy.types.Object, smooth: bool = True) -> None:
    mesh = obj.data
    if not isinstance(mesh, bpy.types.Mesh):
        return
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    mesh.update()


def assign_mat(obj: bpy.types.Object, mat: bpy.types.Material) -> bpy.types.Object:
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def build_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    smooth: bool = True,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj)
    assign_mat(obj, mat)
    set_smooth(obj, smooth)
    return obj


def transform_bm(
    bm: bmesh.types.BMesh,
    loc: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
) -> None:
    mat_scale = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    mat_rot = Euler(rot, "XYZ").to_matrix().to_4x4()
    mat_loc = Matrix.Translation(loc)
    bmesh.ops.transform(bm, matrix=mat_loc @ mat_rot @ mat_scale, verts=bm.verts)


def add_sphere(
    name: str,
    mat: bpy.types.Material,
    radius: float = 0.5,
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    scale: tuple[float, float, float] = (1, 1, 1),
    segments: int = 12,
    rings: int = 8,
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    transform_bm(bm, loc, rot, scale)
    return build_mesh_obj(name, bm, mat, smooth)


def add_box(
    name: str,
    mat: bpy.types.Material,
    size: tuple[float, float, float] = (1.0, 1.0, 1.0),
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    bevel: float = 0.03,
    bevel_segments: int = 2,
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            offset_type="OFFSET",
            segments=bevel_segments,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    transform_bm(bm, loc, rot, (1, 1, 1))
    return build_mesh_obj(name, bm, mat, smooth)


def add_cone(
    name: str,
    mat: bpy.types.Material,
    r1: float = 0.5,
    r2: float = 0.0,
    depth: float = 1.0,
    segments: int = 10,
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    scale: tuple[float, float, float] = (1, 1, 1),
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    transform_bm(bm, loc, rot, scale)
    return build_mesh_obj(name, bm, mat, smooth)


def add_cylinder(
    name: str,
    mat: bpy.types.Material,
    radius: float = 0.25,
    depth: float = 1.0,
    segments: int = 12,
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    scale: tuple[float, float, float] = (1, 1, 1),
    smooth: bool = True,
) -> bpy.types.Object:
    return add_cone(name, mat, radius, radius, depth, segments, loc, rot, scale, smooth)


def add_torus(
    name: str,
    mat: bpy.types.Material,
    major_r: float = 0.5,
    minor_r: float = 0.08,
    major_seg: int = 14,
    minor_seg: int = 6,
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    scale: tuple[float, float, float] = (1, 1, 1),
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    rings = []
    for i in range(major_seg):
        theta = (2.0 * math.pi * i) / major_seg
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_seg):
            phi = (2.0 * math.pi * j) / minor_seg
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            ring.append(bm.verts.new((r * ct, r * st, minor_r * sp)))
        rings.append(ring)
    for i in range(major_seg):
        r0 = rings[i]
        r1 = rings[(i + 1) % major_seg]
        for j in range(minor_seg):
            jn = (j + 1) % minor_seg
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    transform_bm(bm, loc, rot, scale)
    return build_mesh_obj(name, bm, mat, smooth)


def add_tube_path(
    name: str,
    mat: bpy.types.Material,
    points: list[tuple[float, float, float]],
    radii: list[float] | float = 0.05,
    segments: int = 8,
    cap_ends: bool = True,
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    n = len(pts)
    rad_list = [radii] * n if isinstance(radii, (int, float)) else list(radii)
    rings = []
    prev_up = Vector((0.0, 0.0, 1.0))

    for idx, p in enumerate(pts):
        if idx == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif idx == n - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[idx + 1] - pts[idx - 1]).normalized()
        if tangent.length < 1e-6:
            tangent = Vector((0.0, 0.0, 1.0))

        ref = prev_up if abs(tangent.dot(prev_up)) < 0.92 else Vector((1.0, 0.0, 0.0))
        right = tangent.cross(ref).normalized()
        up = right.cross(tangent).normalized()
        prev_up = up

        r = rad_list[idx]
        ring = []
        for s in range(segments):
            ang = 2.0 * math.pi * s / segments
            offset = (right * math.cos(ang) + up * math.sin(ang)) * r
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for i in range(n - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if cap_ends:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    return build_mesh_obj(name, bm, mat, smooth)


def add_lathe(
    name: str,
    mat: bpy.types.Material,
    profile_rz: list[tuple[float, float]],
    segments: int = 14,
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    scale: tuple[float, float, float] = (1, 1, 1),
    cap_bottom: bool = True,
    cap_top: bool = True,
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for s in range(segments):
            ang = 2.0 * math.pi * s / segments
            ring.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segments):
            sn = (s + 1) % segments
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    if cap_bottom and profile_rz[0][0] > 1e-4:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top and profile_rz[-1][0] > 1e-4:
        bm.faces.new(rings[-1])
    transform_bm(bm, loc, rot, scale)
    return build_mesh_obj(name, bm, mat, smooth)


# ---------------------------------------------------------------------------
# Pivot Normalization & Export
# ---------------------------------------------------------------------------

def get_scene_bounds() -> tuple[Vector, Vector]:
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        mw = obj.matrix_world
        for v in obj.data.vertices:
            co = mw @ v.co
            min_v.x = min(min_v.x, co.x)
            min_v.y = min(min_v.y, co.y)
            min_v.z = min(min_v.z, co.z)
            max_v.x = max(max_v.x, co.x)
            max_v.y = max(max_v.y, co.y)
            max_v.z = max(max_v.z, co.z)
    return min_v, max_v


def shift_all_meshes(dx: float, dy: float, dz: float) -> None:
    delta = Vector((dx, dy, dz))
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        for v in obj.data.vertices:
            v.co += delta
        obj.data.update()


def normalize_grounded(center_xy: bool = True) -> tuple[Vector, Vector]:
    min_v, max_v = get_scene_bounds()
    dx = -(min_v.x + max_v.x) * 0.5 if center_xy else 0.0
    dy = -(min_v.y + max_v.y) * 0.5 if center_xy else 0.0
    dz = -min_v.z
    shift_all_meshes(dx, dy, dz)
    return get_scene_bounds()


def count_tris() -> int:
    total = 0
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            for poly in obj.data.polygons:
                total += max(1, len(poly.vertices) - 2)
    return total


def export_glb(filename: str) -> dict:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUTPUT_DIR / filename
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=False,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    min_v, max_v = get_scene_bounds()
    gltf_min = (min_v.x, min_v.z, -max_v.y)
    gltf_max = (max_v.x, max_v.z, -min_v.y)
    return {
        "file": filename,
        "bytes": out_path.stat().st_size,
        "tris": count_tris(),
        "gltf_min": tuple(round(v, 3) for v in gltf_min),
        "gltf_max": tuple(round(v, 3) for v in gltf_max),
        "dims": tuple(round(gltf_max[i] - gltf_min[i], 3) for i in range(3)),
    }


# ---------------------------------------------------------------------------
# 1. Capybara — plump caramel body, boxy-cute snout, closed-happy eyes,
#    sage-green yuzu citrus on head, stubby paws (~0.98m tall)
# ---------------------------------------------------------------------------

def build_visitor_capybara() -> dict:
    reset_scene()
    p = palette()

    # Plump pear-round capybara body (extra cozy & huggable)
    add_sphere("CapyBody", p["capy_caramel"], 0.35, loc=(0, 0.04, 0.38), scale=(0.98, 1.06, 0.92), segments=14, rings=9)
    add_sphere("CapyBelly", p["capy_belly"], 0.25, loc=(0, -0.14, 0.33), scale=(0.92, 0.68, 0.88), segments=12, rings=7)

    # Rounded boxy-cute head + iconic blunt capybara snout
    add_sphere("CapyHead", p["capy_caramel"], 0.245, loc=(0, -0.06, 0.67), scale=(1.05, 1.15, 0.88), segments=14, rings=9)
    add_box("CapySnout", p["capy_snout"], (0.29, 0.27, 0.195), loc=(0, -0.29, 0.615), bevel=0.072, bevel_segments=2, smooth=True)
    # Soft nostril dots & gentle mouth line
    for sx in (-1, 1):
        add_sphere(f"Nostril_{sx}", p["ink"], 0.022, loc=(sx * 0.062, -0.422, 0.648), scale=(0.78, 0.65, 1.15), segments=8, rings=5)
        add_sphere(f"Cheek_{sx}", p["blush"], 0.048, loc=(sx * 0.195, -0.20, 0.635), scale=(1.05, 0.55, 0.68), segments=8, rings=5)
    add_tube_path(
        "CapyMouth",
        p["ink"],
        [(-0.048, -0.420, 0.562), (0.0, -0.426, 0.550), (0.048, -0.420, 0.562)],
        radii=0.009,
        segments=5,
    )

    # Gentle closed-happy crescent eyes (clearly visible on front brow)
    for sx in (-1, 1):
        add_tube_path(
            f"EyeHappy_{sx}",
            p["ink"],
            [
                (sx * 0.082, -0.320, 0.728),
                (sx * 0.130, -0.312, 0.752),
                (sx * 0.178, -0.268, 0.730),
            ],
            radii=0.017,
            segments=6,
        )

    # Tiny round capybara ears tucked warmly at the back-top of the head
    for sx in (-1, 1):
        add_sphere(
            f"Ear_{sx}",
            p["capy_snout"],
            0.058,
            loc=(sx * 0.19, 0.04, 0.80),
            rot=(math.radians(10), sx * math.radians(24), 0),
            scale=(0.82, 0.52, 0.95),
            segments=9,
            rings=6,
        )
        add_sphere(
            f"EarIn_{sx}",
            p["capy_paw"],
            0.032,
            loc=(sx * 0.185, 0.015, 0.798),
            rot=(math.radians(10), sx * math.radians(24), 0),
            scale=(0.75, 0.42, 0.85),
            segments=8,
            rings=5,
        )

    # Sage-green yuzu citrus resting peacefully on top of head + stem & leaf
    add_sphere("YuzuFruit", p["yuzu_sage"], 0.115, loc=(0, -0.05, 0.905), scale=(1.06, 1.04, 0.84), segments=12, rings=8)
    add_cylinder("YuzuStem", p["capy_paw"], 0.011, 0.045, segments=6, loc=(0, -0.05, 1.00), rot=(math.radians(8), math.radians(-10), 0))
    add_sphere(
        "YuzuLeaf",
        p["sage_dark"],
        0.048,
        loc=(0.042, -0.05, 1.002),
        rot=(math.radians(12), math.radians(-22), math.radians(18)),
        scale=(1.35, 0.62, 0.28),
        segments=8,
        rings=5,
    )

    # Stubby rounded paws (front tucked cozy, grounded back feet)
    for sx in (-1, 1):
        add_sphere(f"FrontPaw_{sx}", p["capy_paw"], 0.072, loc=(sx * 0.17, -0.22, 0.19), scale=(0.85, 1.25, 0.68), segments=9, rings=6)
        add_sphere(f"BackFoot_{sx}", p["capy_paw"], 0.088, loc=(sx * 0.18, 0.02, 0.062), scale=(0.90, 1.38, 0.68), segments=10, rings=6)

    normalize_grounded(center_xy=True)
    return export_glb("visitor_capybara.glb")


# ---------------------------------------------------------------------------
# 2. Calico Cat — cream/orange/espresso patches, pointed pink-inner ears,
#    curled tail, cozy knit sage/coral vest (~1.22m tall)
# ---------------------------------------------------------------------------

def build_visitor_calico_cat() -> dict:
    reset_scene()
    p = palette()

    # Cream rounded cat body
    add_sphere("CatBody", p["cream"], 0.29, loc=(0, 0, 0.42), scale=(0.95, 0.92, 1.15), segments=14, rings=9)

    # Cozy knitted sage vest with coral hem, collar trim, and wooden buttons
    add_lathe(
        "CatVest",
        p["sage"],
        [
            (0.28, 0.29),
            (0.31, 0.42),
            (0.29, 0.56),
            (0.22, 0.67),
        ],
        segments=14,
    )
    add_torus("VestHem", p["coral"], major_r=0.285, minor_r=0.028, major_seg=14, minor_seg=6, loc=(0, 0, 0.30))
    add_torus("VestCollar", p["coral"], major_r=0.215, minor_r=0.028, major_seg=14, minor_seg=6, loc=(0, -0.01, 0.67))
    add_box("VestPlacket", p["coral"], (0.045, 0.04, 0.34), loc=(0, -0.29, 0.475), bevel=0.010, bevel_segments=1, smooth=True)
    for z_btn in (0.39, 0.48, 0.57):
        add_sphere(f"VestBtn_{z_btn}", p["wood_btn"], 0.020, loc=(0, -0.315, z_btn), segments=7, rings=5)

    # Cat head + calico orange & espresso patches
    add_sphere("CatHead", p["cream"], 0.26, loc=(0, -0.02, 0.87), scale=(1.08, 0.96, 0.92), segments=14, rings=9)
    # Left forehead orange patch
    add_sphere("PatchOrangeHead", p["cat_orange"], 0.145, loc=(-0.12, -0.09, 0.97), scale=(1.02, 0.95, 0.78), segments=10, rings=7)
    # Right side/back espresso patch
    add_sphere("PatchEspressoHead", p["espresso_fur"], 0.135, loc=(0.135, 0.01, 0.96), scale=(0.95, 0.95, 0.80), segments=10, rings=7)
    # Cute lower-back orange patch peeking above vest / on rump
    add_sphere("PatchOrangeBack", p["cat_orange"], 0.13, loc=(-0.11, 0.18, 0.24), scale=(0.95, 0.85, 0.75), segments=9, rings=6)

    # Glossy eyes, white catchlights, rosy cheeks, tiny pink nose
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", p["ink"], 0.036, loc=(sx * 0.105, -0.245, 0.88), segments=9, rings=6)
        add_sphere(f"EyeShine_{sx}", p["eye_shine"], 0.012, loc=(sx * 0.105 + 0.011, -0.275, 0.896), segments=6, rings=4)
        add_sphere(f"Cheek_{sx}", p["blush"], 0.044, loc=(sx * 0.165, -0.21, 0.82), scale=(1.05, 0.50, 0.65), segments=8, rings=5)
    add_cone(
        "CatNose",
        p["blush"],
        r1=0.028,
        r2=0.008,
        depth=0.032,
        segments=4,
        loc=(0, -0.268, 0.835),
        rot=(math.radians(-90), 0, math.pi / 4),
    )

    # Pointed triangular calico ears with pink inner
    add_cone("Ear_L", p["cat_orange"], 0.095, 0.016, 0.21, segments=8, loc=(-0.175, 0.0, 1.11), rot=(math.radians(-6), math.radians(-20), 0), scale=(0.95, 0.62, 1.0))
    add_cone("EarIn_L", p["pink_inner"], 0.056, 0.010, 0.14, segments=6, loc=(-0.170, -0.028, 1.095), rot=(math.radians(-6), math.radians(-20), 0), scale=(0.9, 0.45, 1.0))

    add_cone("Ear_R", p["espresso_fur"], 0.095, 0.016, 0.21, segments=8, loc=(0.175, 0.0, 1.11), rot=(math.radians(-6), math.radians(20), 0), scale=(0.95, 0.62, 1.0))
    add_cone("EarIn_R", p["pink_inner"], 0.056, 0.010, 0.14, segments=6, loc=(0.170, -0.028, 1.095), rot=(math.radians(-6), math.radians(20), 0), scale=(0.9, 0.45, 1.0))

    # Curled graceful cat tail with espresso tip (smooth S-curve)
    add_tube_path(
        "CatTail",
        p["cream"],
        [
            (0.0, 0.21, 0.25),
            (0.06, 0.34, 0.27),
            (0.14, 0.43, 0.36),
            (0.20, 0.46, 0.49),
            (0.22, 0.44, 0.63),
            (0.19, 0.39, 0.74),
            (0.13, 0.33, 0.80),
        ],
        radii=[0.055, 0.058, 0.057, 0.055, 0.053, 0.051, 0.049],
        segments=8,
    )
    add_sphere("CatTailPatch", p["cat_orange"], 0.059, loc=(0.20, 0.46, 0.49), segments=8, rings=6)
    add_sphere("CatTailTip", p["espresso_fur"], 0.056, loc=(0.12, 0.32, 0.81), segments=8, rings=6)

    # Cozy arms/paws & grounded connected legs + feet
    for sx in (-1, 1):
        add_sphere(f"Arm_{sx}", p["cream"], 0.072, loc=(sx * 0.27, -0.08, 0.48), rot=(math.radians(18), sx * math.radians(22), 0), scale=(0.75, 0.90, 1.55), segments=9, rings=6)
        add_cylinder(f"Leg_{sx}", p["cream"], 0.056, 0.16, segments=8, loc=(sx * 0.125, -0.01, 0.13))
        add_sphere(f"Foot_{sx}", p["cream"], 0.078, loc=(sx * 0.125, -0.05, 0.055), scale=(0.88, 1.32, 0.68), segments=9, rings=6)

    normalize_grounded(center_xy=True)
    return export_glb("visitor_calico_cat.glb")


# ---------------------------------------------------------------------------
# 3. Shiba Inu — golden-tan & cream urajiro cheeks/eyebrow dots,
#    fluffy curled tail, pointy ears, cozy red bandana (~1.22m tall)
# ---------------------------------------------------------------------------

def build_visitor_shiba() -> dict:
    reset_scene()
    p = palette()

    # Plump Shiba torso & creamy chest bib
    add_sphere("ShibaBody", p["shiba_gold"], 0.30, loc=(0, 0, 0.43), scale=(0.98, 0.95, 1.12), segments=14, rings=9)
    add_sphere("ShibaChest", p["cream"], 0.23, loc=(0, -0.15, 0.44), scale=(0.95, 0.72, 1.05), segments=12, rings=8)

    # Cozy red-terracotta bandana (neck ring + front triangular bib + knot at back)
    add_torus("BandanaRing", p["bandana_red"], major_r=0.225, minor_r=0.044, major_seg=14, minor_seg=6, loc=(0, -0.02, 0.665))
    add_cone(
        "BandanaFront",
        p["bandana_red"],
        r1=0.145,
        r2=0.022,
        depth=0.21,
        segments=4,
        loc=(0, -0.245, 0.56),
        rot=(math.radians(164), 0, math.pi / 4),
        scale=(1.25, 0.42, 1.0),
    )
    add_sphere("BandanaKnot", p["bandana_red"], 0.042, loc=(0, 0.235, 0.66), segments=8, rings=5)

    # Shiba head + fluffy cream cheeks (urajiro) + muzzle
    add_sphere("ShibaHead", p["shiba_gold"], 0.27, loc=(0, -0.02, 0.88), scale=(1.10, 0.98, 0.92), segments=14, rings=9)
    for sx in (-1, 1):
        add_sphere(f"CheekCream_{sx}", p["cream"], 0.145, loc=(sx * 0.14, -0.145, 0.825), scale=(1.12, 0.78, 0.76), segments=10, rings=7)
    add_sphere("ShibaMuzzle", p["cream"], 0.115, loc=(0, -0.255, 0.825), scale=(1.08, 1.12, 0.80), segments=10, rings=7)
    add_sphere("ShibaNose", p["ink"], 0.036, loc=(0, -0.372, 0.855), scale=(1.15, 0.85, 0.80), segments=8, rings=5)

    # Glossy dark eyes, white catchlights, & adorable cream eyebrow dots!
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", p["ink"], 0.034, loc=(sx * 0.105, -0.255, 0.905), segments=8, rings=6)
        add_sphere(f"EyeShine_{sx}", p["eye_shine"], 0.011, loc=(sx * 0.105 + 0.010, -0.283, 0.920), segments=6, rings=4)
        add_sphere(f"BrowDot_{sx}", p["cream"], 0.032, loc=(sx * 0.095, -0.232, 0.988), scale=(1.18, 0.55, 0.72), segments=7, rings=5)
        add_sphere(f"Blush_{sx}", p["blush"], 0.040, loc=(sx * 0.175, -0.20, 0.84), scale=(1.05, 0.45, 0.65), segments=7, rings=5)

    # Pointy upright triangular Shiba ears with cream insides
    for sx in (-1, 1):
        add_cone(
            f"Ear_{sx}",
            p["shiba_gold"],
            r1=0.095,
            r2=0.016,
            depth=0.22,
            segments=8,
            loc=(sx * 0.175, -0.01, 1.12),
            rot=(math.radians(-8), sx * math.radians(20), 0),
            scale=(0.95, 0.62, 1.0),
        )
        add_cone(
            f"EarIn_{sx}",
            p["cream"],
            r1=0.056,
            r2=0.010,
            depth=0.145,
            segments=6,
            loc=(sx * 0.170, -0.040, 1.105),
            rot=(math.radians(-8), sx * math.radians(20), 0),
            scale=(0.90, 0.42, 1.0),
        )

    # Fluffy curled Shiba donut tail over back (golden curving to cream tip)
    add_tube_path(
        "ShibaTail",
        p["shiba_gold"],
        [
            (0.0, 0.25, 0.34),
            (0.04, 0.38, 0.48),
            (0.05, 0.34, 0.64),
            (0.02, 0.23, 0.66),
            (-0.02, 0.21, 0.55),
        ],
        radii=[0.075, 0.105, 0.112, 0.098, 0.080],
        segments=9,
    )
    add_sphere("ShibaTailTip", p["cream"], 0.088, loc=(-0.03, 0.215, 0.54), scale=(0.95, 0.90, 1.05), segments=9, rings=6)

    # Arms/paws & grounded connected legs + cream feet
    for sx in (-1, 1):
        add_sphere(f"Arm_{sx}", p["shiba_gold"], 0.072, loc=(sx * 0.275, -0.08, 0.46), rot=(math.radians(20), sx * math.radians(22), 0), scale=(0.76, 0.92, 1.48), segments=9, rings=6)
        add_sphere(f"Paw_{sx}", p["cream"], 0.055, loc=(sx * 0.305, -0.145, 0.35), segments=8, rings=5)
        add_cylinder(f"Leg_{sx}", p["shiba_gold"], 0.060, 0.18, segments=8, loc=(sx * 0.13, -0.01, 0.14))
        add_sphere(f"Foot_{sx}", p["cream"], 0.082, loc=(sx * 0.13, -0.05, 0.058), scale=(0.88, 1.32, 0.68), segments=9, rings=6)

    normalize_grounded(center_xy=True)
    return export_glb("visitor_shiba.glb")


# ---------------------------------------------------------------------------
# 4. Philippine Tarsier — compact grey-brown fur, huge amber eyes,
#    round thin ears, tiny clinging paws, long tufted tail,
#    woven barong-inspired cream scarf (~0.98m tall)
# ---------------------------------------------------------------------------

def build_visitor_tarsier() -> dict:
    reset_scene()
    p = palette()

    # Compact rounded tarsier body
    add_sphere("TarsierBody", p["tarsier_fur"], 0.25, loc=(0, 0.01, 0.36), scale=(0.94, 0.92, 1.08), segments=14, rings=9)
    add_sphere("TarsierBelly", p["tarsier_light"], 0.18, loc=(0, -0.12, 0.35), scale=(0.90, 0.68, 0.96), segments=10, rings=7)

    # Woven barong-inspired cream scarf with subtle warm-tan embroidered stripe bands
    add_torus("ScarfRing", p["barong_cream"], major_r=0.205, minor_r=0.048, major_seg=14, minor_seg=6, loc=(0, -0.01, 0.545))
    add_torus("ScarfTrim", p["barong_gold"], major_r=0.205, minor_r=0.014, major_seg=14, minor_seg=5, loc=(0, -0.01, 0.512))
    add_box("ScarfTail", p["barong_cream"], (0.095, 0.036, 0.23), loc=(0.11, -0.225, 0.41), rot=(math.radians(16), math.radians(-10), 0), bevel=0.010, bevel_segments=1, smooth=True)
    add_box("ScarfStripe1", p["barong_gold"], (0.098, 0.040, 0.022), loc=(0.114, -0.242, 0.355), rot=(math.radians(16), math.radians(-10), 0), bevel=0.004, bevel_segments=1, smooth=True)
    add_box("ScarfStripe2", p["barong_gold"], (0.098, 0.040, 0.016), loc=(0.117, -0.250, 0.320), rot=(math.radians(16), math.radians(-10), 0), bevel=0.003, bevel_segments=1, smooth=True)

    # Cute wide rounded tarsier head
    add_sphere("TarsierHead", p["tarsier_fur"], 0.25, loc=(0, -0.02, 0.74), scale=(1.10, 0.95, 0.92), segments=14, rings=9)
    add_sphere("TarsierFaceMask", p["tarsier_light"], 0.165, loc=(0, -0.155, 0.715), scale=(1.22, 0.65, 0.78), segments=12, rings=7)

    # Iconic HUGE expressive amber eyes + dark pupils + double catchlights!
    for sx in (-1, 1):
        add_torus(
            f"EyeRim_{sx}",
            p["tarsier_dark"],
            major_r=0.090,
            minor_r=0.014,
            major_seg=14,
            minor_seg=6,
            loc=(sx * 0.105, -0.215, 0.745),
            rot=(math.pi / 2, 0, sx * math.radians(14)),
        )
        add_sphere(f"EyeAmber_{sx}", p["tarsier_amber"], 0.086, loc=(sx * 0.105, -0.205, 0.745), scale=(1.0, 0.72, 1.0), segments=12, rings=8)
        add_sphere(f"EyePupil_{sx}", p["ink"], 0.056, loc=(sx * 0.108, -0.252, 0.748), scale=(1.0, 0.55, 1.0), segments=10, rings=7)
        add_sphere(f"EyeShineBig_{sx}", p["eye_shine"], 0.020, loc=(sx * 0.108 + 0.022, -0.278, 0.772), segments=7, rings=5)
        add_sphere(f"EyeShineSmall_{sx}", p["eye_shine"], 0.010, loc=(sx * 0.108 - 0.018, -0.276, 0.728), segments=6, rings=4)

    # Tiny cute button nose & smile
    add_sphere("TarsierNose", p["blush"], 0.026, loc=(0, -0.268, 0.682), scale=(1.2, 0.75, 0.8), segments=8, rings=5)
    add_tube_path(
        "TarsierSmile",
        p["ink"],
        [(-0.036, -0.252, 0.648), (0.0, -0.260, 0.638), (0.036, -0.252, 0.648)],
        radii=0.007,
        segments=5,
    )

    # Large thin rounded ears peeking warmly to the sides
    for sx in (-1, 1):
        add_sphere(
            f"Ear_{sx}",
            p["tarsier_fur"],
            0.098,
            loc=(sx * 0.255, 0.01, 0.84),
            rot=(math.radians(8), sx * math.radians(16), sx * math.radians(-18)),
            scale=(0.82, 0.34, 1.08),
            segments=10,
            rings=7,
        )
        add_sphere(
            f"EarIn_{sx}",
            p["pink_inner"],
            0.068,
            loc=(sx * 0.250, -0.018, 0.838),
            rot=(math.radians(8), sx * math.radians(16), sx * math.radians(-18)),
            scale=(0.76, 0.24, 0.96),
            segments=8,
            rings=6,
        )

    # Tiny clinging paws & grounded connected legs + tarsier feet
    for sx in (-1, 1):
        add_sphere(f"Arm_{sx}", p["tarsier_fur"], 0.056, loc=(sx * 0.21, -0.13, 0.40), rot=(math.radians(34), sx * math.radians(-18), 0), scale=(0.75, 1.25, 0.75), segments=8, rings=5)
        add_sphere(f"ClingPaw_{sx}", p["tarsier_tail"], 0.044, loc=(sx * 0.165, -0.225, 0.365), scale=(0.95, 1.05, 0.78), segments=8, rings=5)
        add_cylinder(f"Leg_{sx}", p["tarsier_fur"], 0.046, 0.16, segments=7, loc=(sx * 0.115, -0.01, 0.12))
        add_sphere(f"Foot_{sx}", p["tarsier_tail"], 0.068, loc=(sx * 0.115, -0.05, 0.048), scale=(0.85, 1.48, 0.65), segments=9, rings=6)

    # Long slender curved tail with fluffy brown tuft at the tip
    add_tube_path(
        "TarsierTail",
        p["tarsier_tail"],
        [
            (0.0, 0.20, 0.22),
            (0.08, 0.39, 0.24),
            (0.22, 0.48, 0.38),
            (0.28, 0.44, 0.58),
            (0.26, 0.36, 0.74),
        ],
        radii=[0.028, 0.024, 0.021, 0.019, 0.018],
        segments=7,
    )
    add_cone(
        "TarsierTailTuft",
        p["tarsier_dark"],
        r1=0.055,
        r2=0.010,
        depth=0.14,
        segments=8,
        loc=(0.255, 0.325, 0.805),
        rot=(math.radians(-30), math.radians(-8), 0),
        scale=(0.95, 0.95, 1.0),
    )

    normalize_grounded(center_xy=True)
    return export_glb("visitor_tarsier.glb")


# ---------------------------------------------------------------------------
# Entrypoint
# ---------------------------------------------------------------------------

def main() -> None:
    builders = [
        build_visitor_capybara,
        build_visitor_calico_cat,
        build_visitor_shiba,
        build_visitor_tarsier,
    ]
    print("=== Generating 4 new woodland visitors ===")
    results = []
    for builder in builders:
        info = builder()
        results.append(info)
        print(
            f"  [OK] {info['file']}: {info['bytes']:,} bytes | "
            f"{info['tris']:,} tris | dims={info['dims']} | "
            f"gltf_y=[{info['gltf_min'][1]}, {info['gltf_max'][1]}]"
        )

    failures = []
    for r in results:
        if r["tris"] > 3500:
            failures.append(f"{r['file']} exceeds 3500 tris ({r['tris']})")
        if r["bytes"] >= 120 * 1024:
            failures.append(f"{r['file']} exceeds 120 KB ({r['bytes']} bytes)")
        if abs(r["gltf_min"][1]) > 0.002:
            failures.append(f"{r['file']} not grounded at Y=0 ({r['gltf_min'][1]})")

    if failures:
        raise RuntimeError("Asset budget check failed:\n" + "\n".join(failures))
    print("=== All 4 visitor GLBs passed budget & grounding checks! ===")


if __name__ == "__main__":
    main()
