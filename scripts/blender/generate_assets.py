"""
Steep & Pause — Cozy Woodland Tea Café & Wellness Journal
Reproducible Blender 5.2 headless 3D asset generator.

Usage:
  blender --background --python scripts/blender/generate_assets.py

Generates 21 stylized low-poly cozy .glb assets into public/models/:
  - 5 Characters (owl_herbalist + 4 woodland visitors)
  - 4 Architecture & Nature hero assets (apothecary_cottage, sapient_tree, cat_cart, cafe_table)
  - 12 Physically grounded / hanging Hero Decor props

Coordinate convention:
  - Blender is Z-up; front of every asset faces -Y in Blender, which exports to +Z in glTF (Y-up).
  - Grounded assets have their lowest vertex resting exactly at Z = 0 (glTF Y = 0).
  - Hanging assets (decor_parol.glb, decor_wind_chime.glb) have their top hook tip at Z = 0 (glTF Y = 0)
    and hang downward (-Z in Blender -> -Y in glTF).
  - apothecary_cottage.glb has visible porch eave hooks at exact glTF local coordinates:
      Left hook:  X = -1.80, Y = 2.85, Z = +1.95
      Right hook: X = +1.80, Y = 2.85, Z = +1.95
"""

import math
import os
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[2]
OUTPUT_DIR = REPO_ROOT / "public" / "models"

# Exact porch hook coordinates in glTF (Y-up) space -> Blender (Z-up) space
# glTF (x, y, z) corresponds to Blender (x, -z, y)
PORCH_HOOK_LEFT_GLTF = (-1.80, 2.85, 1.95)
PORCH_HOOK_RIGHT_GLTF = (1.80, 2.85, 1.95)
PORCH_HOOK_LEFT_BLENDER = (-1.80, -1.95, 2.85)
PORCH_HOOK_RIGHT_BLENDER = (1.80, -1.95, 2.85)


# ---------------------------------------------------------------------------
# Color & Material Helpers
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
    roughness: float = 0.72,
    metallic: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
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
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    _MAT_CACHE[name] = mat
    return mat


# Shared cozy woodland café palette
def palette() -> dict[str, bpy.types.Material]:
    return {
        "cream": make_mat("Cream", "#FBF6EC", 0.75),
        "warm_cream": make_mat("WarmCream", "#F3E6D0", 0.78),
        "stucco": make_mat("Stucco", "#F6ECDA", 0.85),
        "oak": make_mat("OakWood", "#9B6B43", 0.78),
        "cedar": make_mat("CedarWood", "#875837", 0.80),
        "walnut": make_mat("WalnutWood", "#5E3B24", 0.76),
        "bark": make_mat("TreeBark", "#6E4A32", 0.88),
        "stone": make_mat("Stone", "#A69B8D", 0.88),
        "stone_dark": make_mat("StoneDark", "#7F7569", 0.88),
        "soil": make_mat("Soil", "#4B3527", 0.95),
        "sage": make_mat("SageMatcha", "#6CA074", 0.72),
        "sage_dark": make_mat("SageDark", "#4E7D57", 0.75),
        "leaf_deep": make_mat("LeafDeep", "#538252", 0.78),
        "leaf_mid": make_mat("LeafMid", "#6CA066", 0.76),
        "leaf_light": make_mat("LeafLight", "#8AB878", 0.74),
        "terracotta": make_mat("Terracotta", "#C86A4B", 0.72),
        "roof_tile": make_mat("RoofTile", "#B05842", 0.80),
        "roof_dark": make_mat("RoofDark", "#8F4332", 0.82),
        "honey": make_mat("HoneyGold", "#F2B84B", 0.65),
        "mustard": make_mat("Mustard", "#DDA032", 0.75),
        "amber": make_mat("AmberBeak", "#E59D35", 0.55),
        "lavender": make_mat("Lavender", "#B59CD6", 0.75),
        "lavender_deep": make_mat("LavenderDeep", "#8F74BA", 0.75),
        "blush": make_mat("BlushPink", "#E8B0B2", 0.74),
        "berry": make_mat("BerryRed", "#C84242", 0.68),
        "poinsettia_bright": make_mat("PoinsettiaBright", "#DF524A", 0.65),
        "teal": make_mat("CozyTeal", "#5E8E8A", 0.75),
        "navy": make_mat("SlateNavy", "#4E6378", 0.75),
        "owl_brown": make_mat("OwlBrown", "#8B6950", 0.80),
        "owl_dark": make_mat("OwlDark", "#6D4F3B", 0.82),
        "fox_orange": make_mat("FoxOrange", "#D66E3C", 0.78),
        "bear_brown": make_mat("BearBrown", "#855A3B", 0.82),
        "bear_tan": make_mat("BearTan", "#D5B38D", 0.80),
        "hedge_spine": make_mat("HedgeSpine", "#694B37", 0.85),
        "cat_ginger": make_mat("CatGinger", "#E59F62", 0.74),
        "ink": make_mat("EspressoInk", "#241C18", 0.35),
        "iron": make_mat("WroughtIron", "#362E2B", 0.48, metallic=0.65),
        "brass": make_mat("WarmBrass", "#D9A441", 0.35, metallic=0.75),
        "copper": make_mat("WarmCopper", "#C9754B", 0.32, metallic=0.78),
        "chalkboard": make_mat("Chalkboard", "#2C3336", 0.88),
        "ceramic_sage": make_mat("CeramicSage", "#7AA68A", 0.35),
        "ceramic_cream": make_mat("CeramicCream", "#F7EEE0", 0.30),
        "tea_liquid": make_mat("TeaLiquid", "#B86B34", 0.20),
        "capiz": make_mat("CapizShell", "#FFF4D9", 0.38, emission_hex="#FFE196", emission_strength=0.65),
        "glow_warm": make_mat("GlowWarm", "#FFE599", 0.25, emission_hex="#FFD973", emission_strength=1.9),
        "glow_bright": make_mat("GlowBright", "#FFF0B3", 0.20, emission_hex="#FFE280", emission_strength=2.3),
        "bamboo": make_mat("Bamboo", "#D9BE89", 0.65),
        "twine": make_mat("Twine", "#C9AE82", 0.90),
        "glass_tint": make_mat("GlassTint", "#E6F2F0", 0.15, alpha=0.55),
        "steam": make_mat("SteamWhite", "#FFFFFF", 0.90),
        "peach": make_mat("PastelPeach", "#EDA76B", 0.74),
    }


# ---------------------------------------------------------------------------
# Scene & Mesh Primitive Helpers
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


def build_mesh_obj(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material, smooth: bool = True) -> bpy.types.Object:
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
    segments: int = 16,
    rings: int = 10,
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    transform_bm(bm, loc, rot, scale)
    return build_mesh_obj(name, bm, mat, smooth)


def add_icosphere(
    name: str,
    mat: bpy.types.Material,
    radius: float = 0.5,
    subdivisions: int = 2,
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    scale: tuple[float, float, float] = (1, 1, 1),
    smooth: bool = True,
) -> bpy.types.Object:
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    transform_bm(bm, loc, rot, scale)
    return build_mesh_obj(name, bm, mat, smooth)


def add_box(
    name: str,
    mat: bpy.types.Material,
    size: tuple[float, float, float] = (1.0, 1.0, 1.0),
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    bevel: float = 0.0,
    bevel_segments: int = 2,
    smooth: bool = False,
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
        )
    transform_bm(bm, loc, rot, (1, 1, 1))
    return build_mesh_obj(name, bm, mat, smooth)


def add_cone(
    name: str,
    mat: bpy.types.Material,
    r1: float = 0.5,
    r2: float = 0.0,
    depth: float = 1.0,
    segments: int = 12,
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
    major_seg: int = 18,
    minor_seg: int = 8,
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
            v = bm.verts.new((r * ct, r * st, minor_r * sp))
            ring.append(v)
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
    segments: int = 10,
    cap_ends: bool = True,
    smooth: bool = True,
) -> bpy.types.Object:
    """Create a smooth lofted tube along a 3D polyline."""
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

        # Build stable orthonormal frame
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
    segments: int = 16,
    loc: tuple[float, float, float] = (0, 0, 0),
    rot: tuple[float, float, float] = (0, 0, 0),
    scale: tuple[float, float, float] = (1, 1, 1),
    cap_bottom: bool = True,
    cap_top: bool = True,
    smooth: bool = True,
) -> bpy.types.Object:
    """Revolve a list of (radius, z) profile points around Z axis."""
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


def normalize_hanging(center_xy: bool = True) -> tuple[Vector, Vector]:
    min_v, max_v = get_scene_bounds()
    dx = -(min_v.x + max_v.x) * 0.5 if center_xy else 0.0
    dy = -(min_v.y + max_v.y) * 0.5 if center_xy else 0.0
    dz = -max_v.z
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
    # Convert Blender bounds to glTF bounds: gx=bx, gy=bz, gz=-by
    gltf_min = (min_v.x, min_v.z, -max_v.y)
    gltf_max = (max_v.x, max_v.z, -min_v.y)
    size_bytes = out_path.stat().st_size
    return {
        "file": filename,
        "bytes": size_bytes,
        "tris": count_tris(),
        "gltf_min": gltf_min,
        "gltf_max": gltf_max,
    }


# ---------------------------------------------------------------------------
# 1-5: CHARACTERS (facing -Y in Blender -> +Z in glTF)
# ---------------------------------------------------------------------------

def build_owl_herbalist() -> dict:
    reset_scene()
    p = palette()

    # Plump pear-shaped owl body
    add_lathe(
        "OwlBody",
        p["owl_brown"],
        [
            (0.08, 0.14),
            (0.32, 0.22),
            (0.45, 0.44),
            (0.46, 0.70),
            (0.40, 0.94),
            (0.34, 1.08),
            (0.42, 1.24),
            (0.40, 1.42),
            (0.28, 1.54),
            (0.08, 1.58),
        ],
        segments=20,
    )
    # Soft cream scalloped belly
    add_sphere("OwlBelly", p["warm_cream"], 0.36, loc=(0, -0.15, 0.62), scale=(0.95, 0.78, 1.15))

    # Facial disc rings (2 overlapping cream ovals)
    for sx in (-1, 1):
        add_sphere(
            f"FaceDisc_{sx}",
            p["cream"],
            0.20,
            loc=(sx * 0.145, -0.31, 1.28),
            scale=(1.02, 0.45, 1.05),
        )

    # Big glossy eyes + white catchlights
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", p["ink"], 0.075, loc=(sx * 0.145, -0.39, 1.29), scale=(1.0, 0.75, 1.05))
        add_sphere(f"EyeShine_{sx}", p["steam"], 0.022, loc=(sx * 0.145 + 0.024, -0.445, 1.32))

    # Round gold spectacles (frames + bridge + subtle lenses)
    for sx in (-1, 1):
        add_torus(
            f"SpecFrame_{sx}",
            p["brass"],
            major_r=0.115,
            minor_r=0.014,
            major_seg=20,
            minor_seg=8,
            loc=(sx * 0.15, -0.43, 1.29),
            rot=(math.pi / 2, 0, 0),
        )
        add_cylinder(
            f"SpecLens_{sx}",
            p["glass_tint"],
            radius=0.105,
            depth=0.008,
            segments=16,
            loc=(sx * 0.15, -0.43, 1.29),
            rot=(math.pi / 2, 0, 0),
        )
    add_cylinder("SpecBridge", p["brass"], 0.012, 0.09, segments=8, loc=(0, -0.43, 1.30), rot=(0, math.pi / 2, 0))

    # Cute triangular amber beak
    add_cone(
        "Beak",
        p["amber"],
        r1=0.085,
        r2=0.008,
        depth=0.14,
        segments=4,
        loc=(0, -0.43, 1.20),
        rot=(math.radians(108), 0, math.pi / 4),
        scale=(0.85, 0.7, 1.0),
    )

    # Expressive tufted owl ears
    for sx in (-1, 1):
        add_cone(
            f"EarTuft_{sx}",
            p["owl_dark"],
            r1=0.09,
            r2=0.012,
            depth=0.22,
            segments=8,
            loc=(sx * 0.25, -0.06, 1.54),
            rot=(math.radians(12), sx * math.radians(28), 0),
        )

    # Sage herbalist apron (front bib + skirt + cream pocket + herb sprig + bow)
    add_cylinder(
        "ApronSkirt",
        p["sage"],
        radius=0.47,
        depth=0.44,
        segments=20,
        loc=(0, -0.02, 0.50),
        scale=(1.0, 0.96, 1.0),
    )
    add_box("ApronBib", p["sage"], (0.34, 0.08, 0.28), loc=(0, -0.42, 0.84), rot=(math.radians(10), 0, 0), bevel=0.02, smooth=True)
    add_torus("ApronStrap", p["sage_dark"], major_r=0.33, minor_r=0.025, loc=(0, -0.02, 0.99), rot=(math.radians(12), 0, 0))
    add_box("ApronPocket", p["cream"], (0.20, 0.06, 0.14), loc=(0, -0.47, 0.56), bevel=0.015, smooth=True)
    # Little herb sprig tucked into pocket
    for i, ang in enumerate((-0.25, 0.0, 0.25)):
        add_sphere(
            f"PocketHerb_{i}",
            p["leaf_deep"],
            0.038,
            loc=(0.04 + ang * 0.12, -0.48, 0.65 + abs(ang) * 0.04),
            rot=(0, ang, 0),
            scale=(0.55, 0.4, 1.3),
        )
    # Back apron bow
    add_sphere("ApronBowCenter", p["sage_dark"], 0.045, loc=(0, 0.46, 0.68))
    for sx in (-1, 1):
        add_sphere(f"ApronBowLoop_{sx}", p["sage"], 0.075, loc=(sx * 0.085, 0.47, 0.68), scale=(1.2, 0.6, 0.75))

    # Cozy folded wings
    for sx in (-1, 1):
        add_sphere(
            f"Wing_{sx}",
            p["owl_dark"],
            0.22,
            loc=(sx * 0.45, 0.02, 0.72),
            rot=(math.radians(10), sx * math.radians(-16), 0),
            scale=(0.48, 1.05, 1.65),
        )

    # Short tail feathers
    add_cone("Tail", p["owl_dark"], 0.16, 0.06, 0.24, segments=8, loc=(0, 0.44, 0.34), rot=(math.radians(-58), 0, 0), scale=(1.2, 0.45, 1.0))

    # Stubby owl feet + 3 toes each
    for sx in (-1, 1):
        add_cylinder(f"Leg_{sx}", p["amber"], 0.05, 0.16, segments=8, loc=(sx * 0.15, -0.02, 0.10))
        for t_idx, tang in enumerate((-0.38, 0.0, 0.38)):
            add_sphere(
                f"Toe_{sx}_{t_idx}",
                p["amber"],
                0.045,
                loc=(sx * 0.15 + math.sin(tang) * 0.07, -0.08 - math.cos(tang) * 0.06, 0.035),
                rot=(0, 0, -tang),
                scale=(0.65, 1.35, 0.65),
            )

    normalize_grounded(center_xy=True)
    return export_glb("owl_herbalist.glb")


def build_visitor_hedgehog() -> dict:
    reset_scene()
    p = palette()

    # Rounded cream body & snout
    add_sphere("HedgeBody", p["warm_cream"], 0.36, loc=(0, -0.02, 0.42), scale=(0.95, 1.0, 1.05))
    add_sphere("HedgeHead", p["warm_cream"], 0.28, loc=(0, -0.10, 0.74), scale=(0.95, 1.05, 0.92))
    add_cone("HedgeSnout", p["warm_cream"], 0.14, 0.045, 0.18, segments=12, loc=(0, -0.36, 0.72), rot=(math.radians(95), 0, 0))
    add_sphere("HedgeNose", p["ink"], 0.045, loc=(0, -0.45, 0.72))

    # Eyes & cute round ears
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", p["ink"], 0.038, loc=(sx * 0.11, -0.32, 0.80))
        add_sphere(f"EyeShine_{sx}", p["steam"], 0.012, loc=(sx * 0.11 + 0.012, -0.35, 0.815))
        add_sphere(f"Ear_{sx}", p["bear_tan"], 0.075, loc=(sx * 0.22, -0.08, 0.92), scale=(0.85, 0.45, 0.95))

    # Stylized spiky shell cap + layered soft low-poly quills
    add_sphere("SpineShell", p["hedge_spine"], 0.37, loc=(0, 0.09, 0.56), scale=(1.02, 0.96, 1.15))
    quill_rings = [
        (0.88, 0.18, 5, 0.32),
        (0.70, 0.30, 7, 0.28),
        (0.48, 0.33, 7, 0.26),
    ]
    q_idx = 0
    for z_pos, rad, count, q_len in quill_rings:
        for i in range(count):
            ang = math.radians(-70 + 140 * (i / max(1, count - 1)))
            qx = math.sin(ang) * rad
            qy = math.cos(ang) * rad + 0.08
            add_cone(
                f"Quill_{q_idx}",
                p["hedge_spine"],
                r1=0.075,
                r2=0.012,
                depth=q_len,
                segments=6,
                loc=(qx, qy, z_pos),
                rot=(math.radians(-55), 0, -ang),
            )
            q_idx += 1

    # Cozy terracotta knit scarf around neck + hanging tail
    add_torus("ScarfRing", p["terracotta"], major_r=0.26, minor_r=0.068, major_seg=18, minor_seg=8, loc=(0, -0.06, 0.58))
    add_box("ScarfTail", p["terracotta"], (0.11, 0.05, 0.28), loc=(0.14, -0.32, 0.44), rot=(math.radians(14), math.radians(-10), 0), bevel=0.018, smooth=True)
    add_box("ScarfStripe", p["cream"], (0.115, 0.055, 0.035), loc=(0.145, -0.33, 0.36), rot=(math.radians(14), math.radians(-10), 0), bevel=0.008, smooth=True)

    # Paws & feet
    for sx in (-1, 1):
        add_sphere(f"Paw_{sx}", p["bear_tan"], 0.075, loc=(sx * 0.25, -0.24, 0.42), scale=(0.8, 1.1, 0.7))
        add_sphere(f"Foot_{sx}", p["bear_tan"], 0.085, loc=(sx * 0.15, -0.06, 0.06), scale=(0.85, 1.25, 0.65))

    normalize_grounded(center_xy=True)
    return export_glb("visitor_hedgehog.glb")


def build_visitor_fox() -> dict:
    reset_scene()
    p = palette()

    # Mustard knit sweater torso
    add_lathe(
        "FoxSweater",
        p["mustard"],
        [
            (0.24, 0.24),
            (0.30, 0.38),
            (0.29, 0.56),
            (0.24, 0.72),
            (0.18, 0.80),
        ],
        segments=16,
    )
    add_torus("SweaterCollar", p["warm_cream"], major_r=0.18, minor_r=0.04, loc=(0, 0, 0.79))
    add_torus("SweaterHem", p["amber"], major_r=0.25, minor_r=0.03, loc=(0, 0, 0.26))

    # Fox head + cream cheeks + pointy muzzle
    add_sphere("FoxHead", p["fox_orange"], 0.27, loc=(0, -0.02, 0.98), scale=(1.08, 0.96, 0.92))
    for sx in (-1, 1):
        add_sphere(f"FoxCheek_{sx}", p["cream"], 0.14, loc=(sx * 0.15, -0.15, 0.92), scale=(1.1, 0.75, 0.75))
    add_cone("FoxMuzzle", p["cream"], 0.12, 0.038, 0.20, segments=10, loc=(0, -0.28, 0.93), rot=(math.radians(96), 0, 0))
    add_sphere("FoxNose", p["ink"], 0.038, loc=(0, -0.38, 0.93))

    # Eyes
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", p["ink"], 0.036, loc=(sx * 0.11, -0.24, 1.02))
        add_sphere(f"EyeShine_{sx}", p["steam"], 0.012, loc=(sx * 0.11 + 0.01, -0.27, 1.035))

    # Tall perky fox ears with dark tips & cream inner
    for sx in (-1, 1):
        add_cone("Ear_" + str(sx), p["fox_orange"], 0.10, 0.018, 0.26, segments=6, loc=(sx * 0.16, 0.0, 1.24), rot=(math.radians(-6), sx * math.radians(16), 0))
        add_cone("EarTip_" + str(sx), p["ink"], 0.045, 0.010, 0.09, segments=6, loc=(sx * 0.185, 0.01, 1.33), rot=(math.radians(-6), sx * math.radians(16), 0))
        add_cone("EarIn_" + str(sx), p["cream"], 0.055, 0.010, 0.16, segments=6, loc=(sx * 0.155, -0.035, 1.22), rot=(math.radians(-6), sx * math.radians(16), 0))

    # Arms in mustard sleeves + dark paws
    for sx in (-1, 1):
        add_cylinder(f"Arm_{sx}", p["mustard"], 0.068, 0.30, segments=10, loc=(sx * 0.29, -0.06, 0.56), rot=(math.radians(18), sx * math.radians(24), 0))
        add_sphere(f"Paw_{sx}", p["ink"], 0.062, loc=(sx * 0.34, -0.12, 0.42))

    # Fluffy curved fox tail with cream tip
    add_tube_path(
        "FoxTail",
        p["fox_orange"],
        [
            (0.0, 0.24, 0.32),
            (0.08, 0.44, 0.34),
            (0.24, 0.56, 0.46),
            (0.32, 0.52, 0.64),
        ],
        radii=[0.08, 0.14, 0.16, 0.11],
        segments=12,
    )
    add_sphere("FoxTailTip", p["cream"], 0.11, loc=(0.35, 0.49, 0.72), scale=(0.85, 0.85, 1.2))

    # Legs & boots
    for sx in (-1, 1):
        add_cylinder(f"Leg_{sx}", p["fox_orange"], 0.068, 0.22, segments=10, loc=(sx * 0.12, 0, 0.15))
        add_sphere(f"Boot_{sx}", p["ink"], 0.075, loc=(sx * 0.12, -0.04, 0.05), scale=(0.88, 1.3, 0.72))

    normalize_grounded(center_xy=True)
    return export_glb("visitor_fox.glb")


def build_visitor_rabbit() -> dict:
    reset_scene()
    p = palette()

    # Plump cream bunny body & head
    add_sphere("RabbitBody", p["warm_cream"], 0.31, loc=(0, 0, 0.44), scale=(0.94, 0.94, 1.18))
    add_sphere("RabbitHead", p["warm_cream"], 0.25, loc=(0, -0.02, 0.86), scale=(1.0, 0.95, 0.96))

    # Cozy draped lavender shawl + cream button
    add_lathe(
        "LavenderShawl",
        p["lavender"],
        [
            (0.35, 0.46),
            (0.34, 0.58),
            (0.28, 0.68),
            (0.20, 0.73),
        ],
        segments=18,
    )
    add_sphere("ShawlClasp", p["cream"], 0.042, loc=(0, -0.28, 0.66))

    # Eyes, rosy cheeks, pink button nose
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", p["ink"], 0.036, loc=(sx * 0.105, -0.22, 0.90))
        add_sphere(f"EyeShine_{sx}", p["steam"], 0.011, loc=(sx * 0.105 + 0.01, -0.25, 0.915))
        add_sphere(f"Cheek_{sx}", p["blush"], 0.048, loc=(sx * 0.15, -0.20, 0.82), scale=(1.1, 0.5, 0.75))
    add_sphere("Nose", p["blush"], 0.032, loc=(0, -0.26, 0.84))

    # Tall ears: left perky, right charmingly bent/floppy!
    add_sphere("EarPerky", p["warm_cream"], 0.085, loc=(-0.11, 0.0, 1.24), rot=(0, math.radians(-10), 0), scale=(0.75, 0.45, 2.35))
    add_sphere("EarPerkyIn", p["blush"], 0.052, loc=(-0.11, -0.028, 1.24), rot=(0, math.radians(-10), 0), scale=(0.65, 0.30, 1.95))

    # Right ear base upright + floppy tip
    add_sphere("EarFlopBase", p["warm_cream"], 0.08, loc=(0.12, 0.0, 1.15), rot=(0, math.radians(14), 0), scale=(0.75, 0.48, 1.45))
    add_sphere("EarFlopTip", p["warm_cream"], 0.08, loc=(0.21, -0.04, 1.19), rot=(math.radians(24), math.radians(78), 0), scale=(0.72, 0.45, 1.45))

    # Paws, cotton tail, feet
    for sx in (-1, 1):
        add_sphere(f"Paw_{sx}", p["warm_cream"], 0.068, loc=(sx * 0.25, -0.14, 0.48), scale=(0.8, 1.15, 0.75))
        add_sphere(f"Foot_{sx}", p["warm_cream"], 0.085, loc=(sx * 0.13, -0.06, 0.06), scale=(0.85, 1.45, 0.65))
    add_sphere("CottonTail", p["steam"], 0.11, loc=(0, 0.32, 0.28))

    normalize_grounded(center_xy=True)
    return export_glb("visitor_rabbit.glb")


def build_visitor_bear() -> dict:
    reset_scene()
    p = palette()

    # Round warm-brown bear body & head
    add_sphere("BearBody", p["bear_brown"], 0.39, loc=(0, 0, 0.48), scale=(1.04, 0.96, 1.12))
    add_sphere("BearBelly", p["bear_tan"], 0.28, loc=(0, -0.18, 0.46), scale=(0.92, 0.65, 1.02))
    # Cozy cream cardigan vest
    add_cylinder("BearVest", p["warm_cream"], 0.395, 0.40, segments=18, loc=(0, 0.03, 0.50), scale=(1.04, 0.94, 1.0))

    add_sphere("BearHead", p["bear_brown"], 0.29, loc=(0, -0.02, 0.96), scale=(1.05, 0.96, 0.94))
    add_sphere("BearMuzzle", p["bear_tan"], 0.12, loc=(0, -0.26, 0.90), scale=(1.15, 0.85, 0.82))
    add_sphere("BearNose", p["ink"], 0.045, loc=(0, -0.35, 0.93), scale=(1.15, 0.8, 0.8))

    # Eyes & round ears
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", p["ink"], 0.036, loc=(sx * 0.11, -0.26, 1.00))
        add_sphere(f"EyeShine_{sx}", p["steam"], 0.011, loc=(sx * 0.11 + 0.01, -0.29, 1.015))
        add_sphere(f"Ear_{sx}", p["bear_brown"], 0.09, loc=(sx * 0.24, 0.0, 1.14), scale=(0.95, 0.55, 0.95))

    # Cozy knit beanie + cream pom-pom
    add_sphere("BeanieCrown", p["teal"], 0.28, loc=(0, 0.04, 1.12), rot=(math.radians(-16), 0, 0), scale=(1.02, 1.0, 0.78))
    add_torus("BeanieCuff", p["teal"], major_r=0.265, minor_r=0.055, loc=(0, 0.02, 1.09), rot=(math.radians(-16), 0, 0))
    add_icosphere("BeaniePom", p["cream"], 0.075, subdivisions=2, loc=(0, 0.10, 1.34))

    # Arms holding a small terracotta mug in front
    for sx in (-1, 1):
        add_sphere(f"Arm_{sx}", p["bear_brown"], 0.11, loc=(sx * 0.30, -0.20, 0.58), rot=(math.radians(35), sx * math.radians(-22), 0), scale=(0.82, 1.35, 0.82))
    add_cylinder("BearMug", p["terracotta"], 0.085, 0.14, segments=14, loc=(0, -0.38, 0.58))
    add_cylinder("BearCocoa", p["tea_liquid"], 0.072, 0.02, segments=12, loc=(0, -0.38, 0.645))
    add_torus("BearMugHandle", p["terracotta"], major_r=0.045, minor_r=0.014, loc=(0.09, -0.38, 0.58), rot=(math.pi / 2, 0, 0))

    # Feet & tiny round tail
    for sx in (-1, 1):
        add_sphere(f"Foot_{sx}", p["bear_brown"], 0.11, loc=(sx * 0.16, -0.04, 0.075), scale=(0.95, 1.25, 0.7))
    add_sphere("BearTail", p["bear_brown"], 0.09, loc=(0, 0.38, 0.26))

    normalize_grounded(center_xy=True)
    return export_glb("visitor_bear.glb")


# ---------------------------------------------------------------------------
# 6-9: ARCHITECTURE & NATURE
# ---------------------------------------------------------------------------

def build_apothecary_cottage() -> dict:
    """
    Storybook cozy cottage ~6.0m wide x 4.2m deep x 4.8m tall.
    Built in exact world coordinates so porch eave hooks sit at exact:
      Blender: (-1.80, -1.95, 2.85) and (+1.80, -1.95, 2.85)
      glTF:    (-1.80,  2.85, +1.95) and (+1.80, 2.85, +1.95)
    """
    reset_scene()
    p = palette()

    # 1. Stone foundation plinth (main cottage Y: -0.75 to +2.05, X: -2.65 to +2.65)
    add_box("StoneFoundation", p["stone"], (5.40, 2.85, 0.36), loc=(0, 0.65, 0.18), bevel=0.04)

    # 2. Main stucco walls
    add_box("CottageWalls", p["stucco"], (5.20, 2.70, 2.55), loc=(0, 0.65, 1.62), bevel=0.03)

    # Half-timber framing beams on walls
    for sx in (-2.56, 0.0, 2.56):
        add_box(f"WallBeamV_{sx}", p["walnut"], (0.14, 2.78, 2.58), loc=(sx, 0.65, 1.62), bevel=0.015)
    for z_beam in (0.42, 2.84):
        add_box(f"WallBeamH_{z_beam}", p["walnut"], (5.34, 2.78, 0.13), loc=(0, 0.65, z_beam), bevel=0.015)

    # 3. Gable end triangles (left & right X = ±2.60)
    for sx in (-1, 1):
        bm = bmesh.new()
        x0 = sx * 2.58
        x1 = sx * 2.46
        pts = [
            (x0, -0.70, 2.88),
            (x0, 2.00, 2.88),
            (x0, 0.65, 4.48),
            (x1, -0.70, 2.88),
            (x1, 2.00, 2.88),
            (x1, 0.65, 4.48),
        ]
        vs = [bm.verts.new(pt) for pt in pts]
        bm.faces.new((vs[0], vs[1], vs[2]))
        bm.faces.new((vs[5], vs[4], vs[3]))
        bm.faces.new((vs[0], vs[3], vs[4], vs[1]))
        bm.faces.new((vs[1], vs[4], vs[5], vs[2]))
        bm.faces.new((vs[2], vs[5], vs[3], vs[0]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        build_mesh_obj(f"Gable_{sx}", bm, p["stucco"], smooth=False)

    # 4. Pitched Roof (covers cottage + sweeps forward over porch to Y = -2.10!)
    # Ridge at Y = 0.45, Z = 4.58; Back eave at Y = +2.10, Z = 2.82; Front porch eave at Y = -2.10, Z = 2.95
    def make_roof_slab(name: str, mat, y_front: float, z_front: float, y_back: float, z_back: float, width: float, thick: float = 0.16):
        bm = bmesh.new()
        hw = width * 0.5
        # Create prism slab
        v0 = bm.verts.new((-hw, y_front, z_front))
        v1 = bm.verts.new((hw, y_front, z_front))
        v2 = bm.verts.new((hw, y_back, z_back))
        v3 = bm.verts.new((-hw, y_back, z_back))
        v4 = bm.verts.new((-hw, y_front, z_front + thick))
        v5 = bm.verts.new((hw, y_front, z_front + thick))
        v6 = bm.verts.new((hw, y_back, z_back + thick))
        v7 = bm.verts.new((-hw, y_back, z_back + thick))
        bm.faces.new((v0, v1, v2, v3))
        bm.faces.new((v7, v6, v5, v4))
        bm.faces.new((v0, v4, v5, v1))
        bm.faces.new((v1, v5, v6, v2))
        bm.faces.new((v2, v6, v7, v3))
        bm.faces.new((v3, v7, v4, v0))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return build_mesh_obj(name, bm, mat, smooth=False)

    # Front roof slope (sweeps over porch!)
    make_roof_slab("RoofFront", p["roof_tile"], -2.12, 2.96, 0.45, 4.50, 6.00, 0.16)
    # Back roof slope
    make_roof_slab("RoofBack", p["roof_tile"], 0.45, 4.50, 2.12, 2.84, 6.00, 0.16)
    # Ridge cap beam
    add_box("RoofRidge", p["roof_dark"], (6.06, 0.24, 0.18), loc=(0, 0.45, 4.66), bevel=0.04)

    # Decorative layered shingle strips on front roof for storybook charm
    for i in range(4):
        t = (i + 0.5) / 4.2
        ry = -2.12 + t * (0.45 - (-2.12))
        rz = 3.12 + t * (4.50 - 2.96) + 0.02
        add_box(
            f"ShingleRow_{i}",
            p["roof_dark"] if i % 2 == 0 else p["terracotta"],
            (5.96, 0.26, 0.05),
            loc=(0, ry, rz),
            rot=(math.radians(31), 0, 0),
            bevel=0.01,
        )

    # 5. Cozy Stone Chimney on right slope (up to Z = 4.80m)
    add_box("ChimneyBody", p["stone_dark"], (0.68, 0.68, 1.55), loc=(1.85, 0.95, 3.95), bevel=0.04)
    add_box("ChimneyCap", p["terracotta"], (0.82, 0.82, 0.14), loc=(1.85, 0.95, 4.73), bevel=0.03)

    # 6. Front Timber Porch (Y: -0.75 to -2.08, X: -2.65 to +2.65)
    add_box("PorchDeck", p["cedar"], (5.40, 1.38, 0.18), loc=(0, -1.40, 0.09), bevel=0.02)
    add_box("PorchStep", p["oak"], (1.80, 0.34, 0.09), loc=(0.85, -2.15, 0.045), bevel=0.015)

    # Porch eave header beam right above the hooks (Y = -1.95, Z = 2.94)
    add_box("PorchEaveBeam", p["walnut"], (5.60, 0.16, 0.16), loc=(0, -1.95, 2.96), bevel=0.02)

    # 4 Sturdy Porch Posts
    for px in (-2.48, -1.05, 1.05, 2.48):
        add_box(f"PorchPost_{px}", p["walnut"], (0.15, 0.15, 2.74), loc=(px, -1.95, 1.55), bevel=0.02)
        add_box(f"PorchPostBase_{px}", p["stone"], (0.22, 0.22, 0.16), loc=(px, -1.95, 0.24), bevel=0.02)

    # 7. EXACT VISIBLE HANGING EAVE HOOKS at Blender (±1.80, -1.95, 2.85) -> glTF (±1.80, 2.85, +1.95)
    for label, (hx, hy, hz) in (("Left", PORCH_HOOK_LEFT_BLENDER), ("Right", PORCH_HOOK_RIGHT_BLENDER)):
        # Mounting plate under eave beam
        add_cylinder(f"HookPlate_{label}", p["iron"], 0.042, 0.022, segments=10, loc=(hx, hy, hz + 0.045))
        # Vertical stem + curved J-hook whose inner bottom cradle sits at exact Z = hz (2.85)
        add_cylinder(f"HookStem_{label}", p["iron"], 0.012, 0.04, segments=8, loc=(hx, hy, hz + 0.025))
        add_torus(
            f"HookRing_{label}",
            p["iron"],
            major_r=0.028,
            minor_r=0.009,
            major_seg=14,
            minor_seg=6,
            loc=(hx, hy, hz + 0.018),
            rot=(math.pi / 2, 0, 0),
        )

    # 8. Carved Wooden Brew Counter on front-left of porch (X: -2.35 to -0.35, Y: -1.68)
    add_box("BrewCounterBase", p["cedar"], (1.95, 0.56, 0.88), loc=(-1.35, -1.66, 0.62), bevel=0.025)
    add_box("BrewCounterPanel", p["warm_cream"], (1.68, 0.06, 0.62), loc=(-1.35, -1.94, 0.62), bevel=0.015)
    add_box("BrewCounterTop", p["walnut"], (2.10, 0.68, 0.09), loc=(-1.35, -1.66, 1.09), bevel=0.02)
    # Miniature copper kettle + 2 tea canisters on counter
    add_sphere("CounterKettle", p["copper"], 0.11, loc=(-1.75, -1.64, 1.22), scale=(1.0, 1.0, 0.82))
    add_cylinder("CounterKettleLid", p["brass"], 0.065, 0.03, segments=10, loc=(-1.75, -1.64, 1.31))
    add_cylinder("CounterJar1", p["ceramic_sage"], 0.065, 0.16, segments=10, loc=(-0.92, -1.62, 1.21))
    add_cylinder("CounterJar2", p["terracotta"], 0.055, 0.13, segments=10, loc=(-0.74, -1.65, 1.195))

    # 9. Cozy Arched Cottage Door (right-center of front wall, X = +0.95, Y = -0.72)
    add_box("DoorFrame", p["walnut"], (1.12, 0.14, 1.98), loc=(0.95, -0.73, 1.18), bevel=0.025)
    add_box("DoorLeaf", p["cedar"], (0.94, 0.10, 1.84), loc=(0.95, -0.74, 1.15), bevel=0.02)
    add_sphere("DoorKnob", p["brass"], 0.042, loc=(1.28, -0.81, 1.08))
    add_torus("DoorWreath", p["leaf_mid"], major_r=0.18, minor_r=0.045, loc=(0.95, -0.82, 1.54), rot=(math.pi / 2, 0, 0))
    add_sphere("WreathBow", p["berry"], 0.048, loc=(0.95, -0.85, 1.38))

    # 10. Warm Glowing Windows (front-left, front-right, left side, right side)
    def add_window(wname: str, loc, rot_z: float = 0.0, w: float = 0.86, h: float = 0.82):
        # Frame, glowing pane, cross mullions, sill
        add_box(f"{wname}_Frame", p["walnut"], (w + 0.14, 0.14, h + 0.14), loc=loc, rot=(0, 0, rot_z), bevel=0.02)
        off_y = -0.04 * math.cos(rot_z)
        off_x = 0.04 * math.sin(rot_z)
        add_box(f"{wname}_Glass", p["glow_warm"], (w, 0.08, h), loc=(loc[0] + off_x, loc[1] + off_y, loc[2]), rot=(0, 0, rot_z))
        add_box(f"{wname}_MulV", p["walnut"], (0.05, 0.12, h), loc=(loc[0] + off_x, loc[1] + off_y, loc[2]), rot=(0, 0, rot_z))
        add_box(f"{wname}_MulH", p["walnut"], (w, 0.12, 0.05), loc=(loc[0] + off_x, loc[1] + off_y, loc[2]), rot=(0, 0, rot_z))
        add_box(f"{wname}_Sill", p["cedar"], (w + 0.24, 0.24, 0.08), loc=(loc[0] + off_x * 1.5, loc[1] + off_y * 1.5, loc[2] - h * 0.5 - 0.06), rot=(0, 0, rot_z), bevel=0.015)

    add_window("WinFrontL", (-1.15, -0.72, 1.68), 0.0, 1.05, 0.86)
    add_window("WinFrontR", (2.05, -0.72, 1.68), 0.0, 0.72, 0.78)
    add_window("WinSideL", (-2.62, 0.65, 1.68), math.pi / 2, 0.90, 0.84)
    add_window("WinSideR", (2.62, 0.65, 1.68), -math.pi / 2, 0.90, 0.84)

    # Keep exact X/Y so hooks remain at exact (-1.80, -1.95, 2.85) and (+1.80, -1.95, 2.85);
    # verify min_z == 0 without shifting hooks!
    min_v, _ = get_scene_bounds()
    if abs(min_v.z) > 1e-5:
        shift_all_meshes(0.0, 0.0, -min_v.z)
    return export_glb("apothecary_cottage.glb")


def build_sapient_tree() -> dict:
    reset_scene()
    p = palette()

    # Expressive curved trunk via lofted tube
    add_tube_path(
        "TreeTrunk",
        p["bark"],
        [
            (0.0, 0.0, 0.0),
            (0.06, -0.04, 0.75),
            (0.16, 0.05, 1.65),
            (0.04, 0.10, 2.55),
            (-0.08, 0.02, 3.25),
        ],
        radii=[0.54, 0.40, 0.33, 0.26, 0.18],
        segments=12,
    )

    # 4 Cozy spreading roots resting on ground
    for idx, ang_deg in enumerate((25, 115, 210, 305)):
        ang = math.radians(ang_deg)
        cx, cy = math.cos(ang), math.sin(ang)
        add_tube_path(
            f"Root_{idx}",
            p["bark"],
            [
                (cx * 0.28, cy * 0.28, 0.36),
                (cx * 0.62, cy * 0.62, 0.14),
                (cx * 0.96, cy * 0.96, 0.05),
            ],
            radii=[0.20, 0.13, 0.06],
            segments=8,
        )

    # 2 Upper branches reaching into canopy
    add_tube_path(
        "BranchL",
        p["bark"],
        [(0.06, 0.06, 2.35), (-0.52, -0.18, 2.90), (-0.88, -0.25, 3.30)],
        radii=[0.18, 0.12, 0.07],
        segments=8,
    )
    add_tube_path(
        "BranchR",
        p["bark"],
        [(0.04, 0.08, 2.45), (0.58, 0.15, 2.95), (0.94, 0.20, 3.35)],
        radii=[0.17, 0.11, 0.07],
        segments=8,
    )

    # 3 Layered fluffy low-poly leaf canopies (clusters of soft organic icospheres)
    # Layer 1 (lower deep woodland green)
    canopy1 = [
        (-0.85, -0.20, 3.25, 0.92, (1.1, 1.0, 0.82)),
        (0.85, 0.18, 3.30, 0.90, (1.1, 1.0, 0.82)),
        (0.0, -0.68, 3.22, 0.86, (1.05, 0.95, 0.80)),
        (0.05, 0.72, 3.28, 0.88, (1.05, 0.95, 0.80)),
    ]
    for i, (x, y, z, r, sc) in enumerate(canopy1):
        add_icosphere(f"CanopyLow_{i}", p["leaf_deep"], r, subdivisions=2, loc=(x, y, z), scale=sc)

    # Layer 2 (mid sage green)
    canopy2 = [
        (-0.48, 0.25, 3.95, 0.88, (1.08, 1.0, 0.85)),
        (0.55, -0.22, 3.98, 0.85, (1.05, 1.0, 0.85)),
        (0.02, 0.0, 4.05, 0.96, (1.1, 1.05, 0.88)),
    ]
    for i, (x, y, z, r, sc) in enumerate(canopy2):
        add_icosphere(f"CanopyMid_{i}", p["leaf_mid"], r, subdivisions=2, loc=(x, y, z), scale=sc)

    # Layer 3 (crown sunlit light green)
    add_icosphere("CanopyTop_0", p["leaf_light"], 0.76, subdivisions=2, loc=(-0.06, -0.04, 4.66), scale=(1.12, 1.04, 0.84))
    add_icosphere("CanopyTop_1", p["leaf_light"], 0.50, subdivisions=2, loc=(0.45, 0.18, 4.48), scale=(1.0, 1.0, 0.82))

    # Tiny warm golden woodland blossoms tucked into the leaves
    for i, pos in enumerate(((-0.92, -0.82, 3.20), (0.85, -0.52, 3.55), (-0.30, -0.80, 4.10), (0.55, 0.65, 3.70), (0.10, -0.58, 4.65))):
        add_sphere(f"Blossom_{i}", p["honey"], 0.085, loc=pos, segments=10, rings=6)

    normalize_grounded(center_xy=True)
    return export_glb("sapient_tree.glb")


def build_cat_cart() -> dict:
    reset_scene()
    p = palette()

    # Cart wooden body (~1.9m wide x 1.0m deep)
    add_box("CartBody", p["cedar"], (1.85, 0.92, 0.76), loc=(0, 0, 0.76), bevel=0.03)
    add_box("CartFrontPanel", p["warm_cream"], (1.58, 0.06, 0.52), loc=(0, -0.46, 0.76), bevel=0.015)
    add_box("CartCounterTop", p["walnut"], (2.06, 1.08, 0.09), loc=(0, 0, 1.18), bevel=0.025)

    # Side push handles
    for sy in (-0.32, 0.32):
        add_cylinder(f"Handle_{sy}", p["walnut"], 0.032, 0.52, segments=8, loc=(1.14, sy, 0.92), rot=(0, math.pi / 2, 0))
        add_sphere(f"HandleGrip_{sy}", p["terracotta"], 0.042, loc=(1.40, sy, 0.92))

    # 2 Big spoked wooden wheels on left & right (resting at Z=0!)
    for sx in (-1.02, 1.02):
        add_torus(f"WheelRim_{sx}", p["walnut"], major_r=0.38, minor_r=0.045, major_seg=20, minor_seg=8, loc=(sx, 0, 0.425), rot=(0, math.pi / 2, 0))
        add_torus(f"WheelTire_{sx}", p["iron"], major_r=0.415, minor_r=0.016, major_seg=20, minor_seg=6, loc=(sx, 0, 0.425), rot=(0, math.pi / 2, 0))
        add_cylinder(f"WheelHub_{sx}", p["brass"], 0.07, 0.11, segments=10, loc=(sx, 0, 0.425), rot=(0, math.pi / 2, 0))
        for sp in range(6):
            ang = sp * math.pi / 6.0
            add_cylinder(f"Spoke_{sx}_{sp}", p["oak"], 0.018, 0.72, segments=6, loc=(sx, 0, 0.425), rot=(ang, 0, 0))

    # Support legs at corners
    for sx in (-0.72, 0.72):
        for sy in (-0.34, 0.34):
            add_cylinder(f"CartLeg_{sx}_{sy}", p["walnut"], 0.042, 0.42, segments=8, loc=(sx, sy, 0.21))

    # 4 Awning poles
    for sx in (-0.94, 0.94):
        for sy in (-0.44, 0.44):
            add_cylinder(f"AwningPole_{sx}_{sy}", p["walnut"], 0.035, 1.10, segments=8, loc=(sx, sy, 1.72))

    # Striped cream-and-sage canopy awning
    num_stripes = 7
    stripe_w = 2.24 / num_stripes
    for i in range(num_stripes):
        x_pos = -1.12 + (i + 0.5) * stripe_w
        mat = p["sage"] if i % 2 == 0 else p["cream"]
        # Front slope
        add_box(f"AwningF_{i}", mat, (stripe_w + 0.005, 0.74, 0.06), loc=(x_pos, -0.34, 2.26), rot=(math.radians(22), 0, 0), bevel=0.01)
        # Back slope
        add_box(f"AwningB_{i}", mat, (stripe_w + 0.005, 0.74, 0.06), loc=(x_pos, 0.34, 2.26), rot=(math.radians(-22), 0, 0), bevel=0.01)
        # Scalloped front valance
        add_sphere(f"AwningScallop_{i}", mat, stripe_w * 0.48, loc=(x_pos, -0.68, 2.08), scale=(1.0, 0.28, 0.72))

    # Display tea jars & trinkets on counter
    add_cylinder("DisplayJar1", p["ceramic_sage"], 0.085, 0.20, segments=12, loc=(-0.62, -0.22, 1.32))
    add_cylinder("DisplayJar2", p["terracotta"], 0.075, 0.16, segments=12, loc=(-0.42, -0.26, 1.30))
    add_sphere("DisplayTeapot", p["honey"], 0.11, loc=(0.64, -0.20, 1.32), scale=(1.1, 1.0, 0.85))
    add_box("DisplayBox", p["lavender"], (0.24, 0.18, 0.12), loc=(0.38, -0.24, 1.28), bevel=0.015)

    # Adorable Stylized Cat Merchant standing behind the counter (facing -Y)
    add_sphere("CatBody", p["cat_ginger"], 0.26, loc=(0.0, 0.18, 1.22), scale=(1.0, 0.92, 1.15))
    add_sphere("CatHead", p["cat_ginger"], 0.23, loc=(0.0, 0.14, 1.58), scale=(1.08, 0.95, 0.92))
    add_sphere("CatMuzzle", p["cream"], 0.11, loc=(0.0, -0.06, 1.53), scale=(1.25, 0.65, 0.72))
    add_sphere("CatNose", p["blush"], 0.028, loc=(0.0, -0.13, 1.55))
    for sx in (-1, 1):
        add_sphere(f"CatEye_{sx}", p["ink"], 0.032, loc=(sx * 0.095, -0.06, 1.62))
        add_sphere(f"CatEyeShine_{sx}", p["steam"], 0.010, loc=(sx * 0.095 + 0.008, -0.09, 1.632))
        add_cone(f"CatEar_{sx}", p["cat_ginger"], 0.085, 0.012, 0.17, segments=4, loc=(sx * 0.15, 0.14, 1.80), rot=(0, sx * math.radians(16), math.pi / 4))
        add_sphere(f"CatPaw_{sx}", p["cream"], 0.068, loc=(sx * 0.18, -0.10, 1.26), scale=(0.95, 1.15, 0.65))
    # Cute sage bow-tie
    add_sphere("CatBowC", p["sage_dark"], 0.035, loc=(0, -0.06, 1.38))
    for sx in (-1, 1):
        add_sphere(f"CatBow_{sx}", p["sage"], 0.062, loc=(sx * 0.065, -0.06, 1.38), scale=(1.2, 0.5, 0.75))

    normalize_grounded(center_xy=True)
    return export_glb("cat_cart.glb")


def build_cafe_table() -> dict:
    reset_scene()
    p = palette()

    # Round wooden café table (height 0.74m, radius 0.56m)
    add_cylinder("TableTop", p["oak"], 0.56, 0.07, segments=20, loc=(0, 0, 0.715))
    add_cylinder("TableRim", p["walnut"], 0.575, 0.03, segments=20, loc=(0, 0, 0.69))
    add_cylinder("TablePedestal", p["walnut"], 0.075, 0.66, segments=12, loc=(0, 0, 0.36))
    for ang_deg in (0, 90, 180, 270):
        ang = math.radians(ang_deg)
        add_box(f"TableFoot_{ang_deg}", p["walnut"], (0.38, 0.08, 0.06), loc=(math.cos(ang) * 0.18, math.sin(ang) * 0.18, 0.03), rot=(0, 0, ang), bevel=0.015)

    # 2 Cozy wooden stools at X = ±0.80m
    for sx in (-1, 1):
        cx = sx * 0.80
        add_cylinder(f"StoolSeat_{sx}", p["oak"], 0.22, 0.06, segments=14, loc=(cx, 0, 0.43))
        for leg_i in range(4):
            ang = math.radians(45 + 90 * leg_i)
            lx = cx + math.cos(ang) * 0.14
            ly = math.sin(ang) * 0.14
            add_cylinder(
                f"StoolLeg_{sx}_{leg_i}",
                p["walnut"],
                0.028,
                0.43,
                segments=8,
                loc=(lx, ly, 0.21),
                rot=(-math.sin(ang) * 0.12, math.cos(ang) * 0.12, 0),
            )

    # Central parasol pole + striped pastel octagonal parasol (up to 2.20m)
    add_cylinder("ParasolPole", p["cedar"], 0.032, 1.46, segments=10, loc=(0, 0, 1.44))
    add_sphere("ParasolFinial", p["brass"], 0.048, loc=(0, 0, 2.20))

    # 8 alternating cream & honey-peach canopy wedges
    n_wedges = 8
    r_outer = 1.05
    z_top = 2.16
    z_rim = 1.84
    for i in range(n_wedges):
        a0 = 2.0 * math.pi * i / n_wedges
        a1 = 2.0 * math.pi * (i + 1) / n_wedges
        bm = bmesh.new()
        v_top = bm.verts.new((0, 0, z_top))
        v_a = bm.verts.new((r_outer * math.cos(a0), r_outer * math.sin(a0), z_rim))
        v_b = bm.verts.new((r_outer * math.cos(a1), r_outer * math.sin(a1), z_rim))
        v_top_b = bm.verts.new((0, 0, z_top - 0.04))
        v_a_b = bm.verts.new((r_outer * math.cos(a0), r_outer * math.sin(a0), z_rim - 0.04))
        v_b_b = bm.verts.new((r_outer * math.cos(a1), r_outer * math.sin(a1), z_rim - 0.04))
        bm.faces.new((v_top, v_a, v_b))
        bm.faces.new((v_top_b, v_b_b, v_a_b))
        bm.faces.new((v_a, v_a_b, v_b_b, v_b))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mat = p["cream"] if i % 2 == 0 else p["peach"]
        build_mesh_obj(f"ParasolPanel_{i}", bm, mat, smooth=False)

    normalize_grounded(center_xy=True)
    return export_glb("cafe_table.glb")


# ---------------------------------------------------------------------------
# 10-21: 12 HERO DECOR PROPS
# ---------------------------------------------------------------------------

def build_decor_parol() -> dict:
    """HANGING: Top hook/cord tip at Z=0 (glTF Y=0), hangs downward."""
    reset_scene()
    p = palette()

    # Top hanging brass ring + cord down to star top
    add_torus("ParolHook", p["brass"], major_r=0.028, minor_r=0.008, major_seg=12, minor_seg=6, loc=(0, 0, -0.028), rot=(math.pi / 2, 0, 0))
    add_cylinder("ParolCord", p["twine"], 0.008, 0.14, segments=8, loc=(0, 0, -0.11))

    cy = 0.0
    cz = -0.46  # Center of star

    # Outer wooden bamboo hoop ring
    add_torus("ParolRing", p["cedar"], major_r=0.30, minor_r=0.018, major_seg=24, minor_seg=8, loc=(0, cy, cz), rot=(math.pi / 2, 0, 0))

    # 3D 5-Point Capiz Star
    bm = bmesh.new()
    v_front = bm.verts.new((0, -0.09, cz))
    v_back = bm.verts.new((0, 0.09, cz))
    ring_verts = []
    r_out = 0.285
    r_in = 0.115
    for i in range(10):
        ang = math.pi / 2.0 + i * (math.pi / 5.0)
        r = r_out if i % 2 == 0 else r_in
        vx = r * math.cos(ang)
        vz = cz + r * math.sin(ang)
        ring_verts.append(bm.verts.new((vx, 0.0, vz)))
    for i in range(10):
        vn = ring_verts[(i + 1) % 10]
        bm.faces.new((v_front, ring_verts[i], vn))
        bm.faces.new((v_back, vn, ring_verts[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    build_mesh_obj("CapizStar", bm, p["capiz"], smooth=False)

    # Warm glowing golden core medallion
    add_sphere("ParolCore", p["glow_bright"], 0.085, loc=(0, 0, cz), scale=(1.0, 1.15, 1.0))

    # Festive terracotta & honey-gold hanging tails
    for sx, mat_key in ((-0.12, "terracotta"), (0.12, "honey")):
        add_cone(f"ParolTail_{sx}", p[mat_key], 0.014, 0.055, 0.20, segments=6, loc=(sx, 0, cz - 0.34))

    normalize_hanging(center_xy=True)
    return export_glb("decor_parol.glb")


def build_decor_teapot() -> dict:
    reset_scene()
    p = palette()

    # Heirloom glazed stoneware teapot body
    add_lathe(
        "TeapotBody",
        p["ceramic_sage"],
        [
            (0.10, 0.0),
            (0.15, 0.05),
            (0.18, 0.14),
            (0.16, 0.23),
            (0.11, 0.29),
            (0.095, 0.31),
        ],
        segments=20,
    )
    # Cream glazed lid + finial knob
    add_sphere("TeapotLid", p["ceramic_cream"], 0.10, loc=(0, 0, 0.31), scale=(1.0, 1.0, 0.42))
    add_sphere("TeapotKnob", p["terracotta"], 0.032, loc=(0, 0, 0.365))

    # Curved spout (pointing -X)
    add_tube_path(
        "TeapotSpout",
        p["ceramic_sage"],
        [(-0.14, 0, 0.14), (-0.23, 0, 0.19), (-0.28, 0, 0.29)],
        radii=[0.042, 0.030, 0.022],
        segments=10,
    )
    # Curved handle (on +X)
    add_tube_path(
        "TeapotHandle",
        p["ceramic_cream"],
        [(0.12, 0, 0.26), (0.25, 0, 0.25), (0.27, 0, 0.15), (0.15, 0, 0.09)],
        radii=0.022,
        segments=8,
    )

    normalize_grounded(center_xy=True)
    return export_glb("decor_teapot.glb")


def build_decor_poinsettia() -> dict:
    reset_scene()
    p = palette()

    # Flared terracotta pot + rim + soil
    add_cone("PotBody", p["terracotta"], 0.11, 0.16, 0.24, segments=14, loc=(0, 0, 0.12))
    add_cylinder("PotRim", p["terracotta"], 0.172, 0.045, segments=14, loc=(0, 0, 0.235))
    add_cylinder("PotSoil", p["soil"], 0.148, 0.02, segments=12, loc=(0, 0, 0.245))

    # Lower forest-green leaves
    for i in range(6):
        ang = i * (2.0 * math.pi / 6.0) + 0.2
        add_sphere(
            f"GreenLeaf_{i}",
            p["leaf_deep"],
            0.095,
            loc=(math.cos(ang) * 0.14, math.sin(ang) * 0.14, 0.31),
            rot=(0, math.radians(22), ang),
            scale=(1.35, 0.65, 0.16),
        )

    # Outer crimson poinsettia bracts
    for i in range(6):
        ang = i * (2.0 * math.pi / 6.0)
        add_sphere(
            f"BractOuter_{i}",
            p["berry"],
            0.105,
            loc=(math.cos(ang) * 0.13, math.sin(ang) * 0.13, 0.38),
            rot=(0, math.radians(15), ang),
            scale=(1.40, 0.62, 0.14),
        )

    # Inner bright poinsettia bracts
    for i in range(5):
        ang = i * (2.0 * math.pi / 5.0) + 0.35
        add_sphere(
            f"BractInner_{i}",
            p["poinsettia_bright"],
            0.075,
            loc=(math.cos(ang) * 0.08, math.sin(ang) * 0.08, 0.44),
            rot=(0, math.radians(-10), ang),
            scale=(1.35, 0.58, 0.14),
        )

    # Golden berry cluster center
    for i, off in enumerate(((0, 0, 0.47), (0.028, 0.015, 0.465), (-0.024, 0.02, 0.465), (0.005, -0.028, 0.465))):
        add_sphere(f"Berry_{i}", p["honey"], 0.024, loc=off, segments=8, rings=6)

    normalize_grounded(center_xy=True)
    return export_glb("decor_poinsettia.glb")


def build_decor_lantern_post() -> dict:
    reset_scene()
    p = palette()

    # Stepped octagonal wrought-iron base
    add_cylinder("PostBase1", p["iron"], 0.22, 0.10, segments=8, loc=(0, 0, 0.05), smooth=False)
    add_cylinder("PostBase2", p["iron"], 0.14, 0.14, segments=8, loc=(0, 0, 0.16), smooth=False)
    # Main slender post
    add_cylinder("PostShaft", p["iron"], 0.048, 1.72, segments=10, loc=(0, 0, 1.06))
    add_torus("PostCollar", p["brass"], major_r=0.062, minor_r=0.016, loc=(0, 0, 1.62))

    # Curved top shepherd arm overhanging toward -Y (front)
    add_tube_path(
        "PostArm",
        p["iron"],
        [(0, 0, 1.88), (0, -0.04, 2.04), (0, -0.22, 2.10), (0, -0.36, 2.00)],
        radii=0.026,
        segments=8,
    )

    # Hanging hexagonal lantern housing
    ly = -0.36
    add_cone("LanternCap", p["iron"], 0.16, 0.02, 0.11, segments=6, loc=(0, ly, 1.91), smooth=False)
    add_cylinder("LanternGlass", p["glow_warm"], 0.11, 0.22, segments=6, loc=(0, ly, 1.75), smooth=False)
    add_cone("LanternBottom", p["iron"], 0.04, 0.13, 0.07, segments=6, loc=(0, ly, 1.61), smooth=False)

    normalize_grounded(center_xy=True)
    return export_glb("decor_lantern_post.glb")


def build_decor_herb_rack() -> dict:
    reset_scene()
    p = palette()

    # Wooden A-frame sides at X = ±0.48
    for sx in (-0.48, 0.48):
        add_box(f"LegF_{sx}", p["cedar"], (0.055, 0.055, 1.18), loc=(sx, -0.18, 0.57), rot=(math.radians(-15), 0, 0), bevel=0.008)
        add_box(f"LegB_{sx}", p["cedar"], (0.055, 0.055, 1.18), loc=(sx, 0.18, 0.57), rot=(math.radians(15), 0, 0), bevel=0.008)
        add_box(f"SideBrace_{sx}", p["walnut"], (0.045, 0.46, 0.045), loc=(sx, 0, 0.34), bevel=0.008)

    # Top & mid horizontal drying bars
    add_cylinder("TopBar", p["oak"], 0.028, 1.08, segments=10, loc=(0, 0, 1.08), rot=(0, math.pi / 2, 0))
    add_cylinder("MidBar", p["oak"], 0.024, 1.04, segments=10, loc=(0, 0, 0.72), rot=(0, math.pi / 2, 0))

    # 5 Hanging tied herb bundles
    bundles = [
        (-0.32, 1.06, "lavender_deep"),
        (-0.10, 1.06, "sage"),
        (0.12, 1.06, "honey"),
        (0.32, 1.06, "leaf_deep"),
        (0.0, 0.70, "lavender"),
    ]
    for i, (bx, bz, mat_key) in enumerate(bundles):
        add_cylinder(f"HerbTie_{i}", p["twine"], 0.022, 0.05, segments=8, loc=(bx, 0, bz - 0.06))
        add_cone(f"HerbBundle_{i}", p[mat_key], 0.075, 0.020, 0.24, segments=8, loc=(bx, 0, bz - 0.19))

    normalize_grounded(center_xy=True)
    return export_glb("decor_herb_rack.glb")


def build_decor_wind_chime() -> dict:
    """HANGING: Top hook/cord tip at Z=0 (glTF Y=0), hangs downward."""
    reset_scene()
    p = palette()

    # Top hanging brass ring + twine cord
    add_torus("ChimeHook", p["brass"], major_r=0.024, minor_r=0.007, major_seg=12, minor_seg=6, loc=(0, 0, -0.024), rot=(math.pi / 2, 0, 0))
    add_cylinder("ChimeTopCord", p["twine"], 0.007, 0.12, segments=6, loc=(0, 0, -0.095))

    # Turned wooden crown disc
    add_cylinder("ChimeCrown", p["cedar"], 0.115, 0.032, segments=16, loc=(0, 0, -0.17))

    # 5 graduated bamboo/ceramic chime tubes
    lengths = (0.24, 0.28, 0.32, 0.29, 0.25)
    for i, length in enumerate(lengths):
        ang = i * (2.0 * math.pi / 5.0)
        tx = math.cos(ang) * 0.082
        ty = math.sin(ang) * 0.082
        mat = p["bamboo"] if i % 2 == 0 else p["ceramic_sage"]
        add_cylinder(f"ChimeTube_{i}", mat, 0.016, length, segments=10, loc=(tx, ty, -0.21 - length * 0.5))

    # Central cord + wooden clapper + glazed terracotta leaf wind-catcher
    add_cylinder("ChimeCenterCord", p["twine"], 0.006, 0.44, segments=6, loc=(0, 0, -0.40))
    add_sphere("ChimeClapper", p["walnut"], 0.030, loc=(0, 0, -0.36))
    add_sphere("ChimeLeaf", p["terracotta"], 0.068, loc=(0, 0, -0.66), scale=(0.82, 0.24, 1.35))

    normalize_hanging(center_xy=True)
    return export_glb("decor_wind_chime.glb")


def build_decor_flower_box() -> dict:
    reset_scene()
    p = palette()

    # Slatted wooden planter box
    add_box("PlanterBody", p["cedar"], (0.92, 0.38, 0.30), loc=(0, 0, 0.16), bevel=0.02)
    add_box("PlanterRim", p["walnut"], (0.98, 0.44, 0.05), loc=(0, 0, 0.31), bevel=0.015)
    add_box("PlanterSoil", p["soil"], (0.86, 0.32, 0.04), loc=(0, 0, 0.30))

    # Lush green foliage mounds
    for i, fx in enumerate((-0.30, -0.10, 0.10, 0.30)):
        add_icosphere(f"Foliage_{i}", p["leaf_mid"], 0.14, subdivisions=2, loc=(fx, 0, 0.36), scale=(1.05, 0.95, 0.72))

    # Lavender spikes & cheerful white-and-gold daisies
    for i, (lx, ly, h) in enumerate(((-0.32, 0.04, 0.19), (-0.18, -0.06, 0.22), (0.04, 0.05, 0.21), (0.24, -0.05, 0.20), (0.34, 0.04, 0.18))):
        add_cone(f"Lavender_{i}", p["lavender_deep"], 0.036, 0.012, h, segments=8, loc=(lx, ly, 0.44 + h * 0.3))

    for i, (dx, dy, dz) in enumerate(((-0.24, -0.08, 0.46), (-0.04, -0.07, 0.48), (0.15, -0.08, 0.47), (0.28, 0.06, 0.46))):
        add_cylinder(f"DaisyPetals_{i}", p["cream"], 0.052, 0.018, segments=10, loc=(dx, dy, dz))
        add_sphere(f"DaisyCenter_{i}", p["honey"], 0.024, loc=(dx, dy, dz + 0.012), segments=8, rings=6)

    normalize_grounded(center_xy=True)
    return export_glb("decor_flower_box.glb")


def build_decor_rug() -> dict:
    reset_scene()
    p = palette()

    # Thin woven circular café rug (total height ~0.04m)
    add_cylinder("RugOuter", p["terracotta"], 0.95, 0.028, segments=28, loc=(0, 0, 0.014))
    add_cylinder("RugRing2", p["honey"], 0.80, 0.032, segments=28, loc=(0, 0, 0.016))
    add_cylinder("RugRing3", p["sage"], 0.62, 0.036, segments=28, loc=(0, 0, 0.018))
    add_cylinder("RugCenter", p["warm_cream"], 0.42, 0.040, segments=28, loc=(0, 0, 0.020))

    normalize_grounded(center_xy=True)
    return export_glb("decor_rug.glb")


def build_decor_book_stack() -> dict:
    reset_scene()
    p = palette()

    # 3 Cozy stacked tea journals (slightly rotated)
    books = [
        ("Book1", p["navy"], 0.04, 0.0, 0.34, 0.25, 0.075),
        ("Book2", p["terracotta"], 0.115, 0.14, 0.31, 0.23, 0.072),
        ("Book3", p["sage"], 0.188, -0.10, 0.29, 0.22, 0.070),
    ]
    for bname, mat, z, rz, w, d, h in books:
        add_box(f"{bname}_Cover", mat, (w, d, h), loc=(0, 0, z), rot=(0, 0, rz), bevel=0.012)
        add_box(f"{bname}_Pages", p["cream"], (w - 0.025, d - 0.025, h - 0.016), loc=(0.012 * math.cos(rz), 0.012 * math.sin(rz), z), rot=(0, 0, rz))

    # Steaming glazed cream mug on top
    add_cylinder("StackMug", p["ceramic_cream"], 0.072, 0.125, segments=14, loc=(0.02, -0.01, 0.285))
    add_cylinder("StackTea", p["tea_liquid"], 0.060, 0.014, segments=12, loc=(0.02, -0.01, 0.344))
    add_torus("StackMugHandle", p["ceramic_cream"], major_r=0.040, minor_r=0.012, loc=(0.095, -0.01, 0.285), rot=(math.pi / 2, 0, 0))
    # Tiny stylized steam puffs
    add_sphere("Steam1", p["steam"], 0.022, loc=(0.01, -0.01, 0.39))
    add_sphere("Steam2", p["steam"], 0.028, loc=(0.03, 0.0, 0.435))

    normalize_grounded(center_xy=True)
    return export_glb("decor_book_stack.glb")


def build_decor_tea_sign() -> dict:
    reset_scene()
    p = palette()

    # A-frame wooden chalkboard sign
    tilt = math.radians(14)
    # Front board
    add_box("SignFrameF", p["cedar"], (0.64, 0.055, 0.96), loc=(0, -0.15, 0.52), rot=(tilt, 0, 0), bevel=0.015)
    add_box("SignChalkF", p["chalkboard"], (0.52, 0.062, 0.72), loc=(0, -0.155, 0.56), rot=(tilt, 0, 0))
    # Back board
    add_box("SignFrameB", p["cedar"], (0.64, 0.055, 0.96), loc=(0, 0.15, 0.52), rot=(-tilt, 0, 0), bevel=0.015)
    add_box("SignChalkB", p["chalkboard"], (0.52, 0.062, 0.72), loc=(0, 0.155, 0.56), rot=(-tilt, 0, 0))
    # Top hinge bar
    add_cylinder("SignHinge", p["walnut"], 0.036, 0.66, segments=10, loc=(0, 0, 0.99), rot=(0, math.pi / 2, 0))

    # Cute raised chalk-cream teacup emblem on front chalkboard
    add_cylinder("SignCup", p["cream"], 0.095, 0.03, segments=12, loc=(0, -0.195, 0.56), rot=(math.pi / 2 + tilt, 0, 0))
    add_box("SignSaucer", p["honey"], (0.26, 0.025, 0.035), loc=(0, -0.18, 0.46), rot=(tilt, 0, 0), bevel=0.008)
    add_sphere("SignSteam1", p["cream"], 0.028, loc=(-0.03, -0.22, 0.70))
    add_sphere("SignSteam2", p["cream"], 0.024, loc=(0.04, -0.23, 0.75))

    normalize_grounded(center_xy=True)
    return export_glb("decor_tea_sign.glb")


def build_decor_fairy_arch() -> dict:
    reset_scene()
    p = palette()

    # Two sturdy side ladder-trellises at X = ±1.20
    for sx in (-1.20, 1.20):
        for sy in (-0.24, 0.24):
            add_box(f"ArchPost_{sx}_{sy}", p["cedar"], (0.09, 0.09, 1.92), loc=(sx, sy, 0.96), bevel=0.015)
        for rz in (0.45, 0.90, 1.35, 1.80):
            add_box(f"ArchRung_{sx}_{rz}", p["walnut"], (0.06, 0.50, 0.06), loc=(sx, 0, rz), bevel=0.01)

    # Curved wooden arch spans (front & back)
    arch_pts_f = []
    arch_pts_b = []
    n_arch = 13
    for i in range(n_arch):
        ang = math.pi * (i / (n_arch - 1))
        ax = -1.20 * math.cos(ang)
        az = 1.90 + 0.82 * math.sin(ang)
        arch_pts_f.append((ax, -0.24, az))
        arch_pts_b.append((ax, 0.24, az))
    add_tube_path("ArchCurveF", p["cedar"], arch_pts_f, radii=0.055, segments=8)
    add_tube_path("ArchCurveB", p["cedar"], arch_pts_b, radii=0.055, segments=8)

    # Cross slats along the arch + 9 glowing fairy light bulbs
    for i in range(1, n_arch - 1):
        ang = math.pi * (i / (n_arch - 1))
        ax = -1.20 * math.cos(ang)
        az = 1.90 + 0.82 * math.sin(ang)
        if i % 2 == 1:
            add_box(f"ArchSlat_{i}", p["walnut"], (0.06, 0.56, 0.05), loc=(ax, 0, az), rot=(0, -ang + math.pi / 2, 0), bevel=0.01)
        if i in (2, 3, 4, 5, 6, 7, 8, 9, 10):
            add_sphere(f"FairyBulb_{i}", p["glow_bright"], 0.048, loc=(ax, -0.26, az - 0.09), segments=10, rings=6)

    # Climbing ivy tufts on both sides
    for sx in (-1, 1):
        for iz, iy in ((0.75, -0.22), (1.35, 0.18), (1.88, -0.15)):
            add_icosphere(f"ArchIvy_{sx}_{iz}", p["leaf_mid"], 0.16, subdivisions=2, loc=(sx * 1.18, iy, iz), scale=(0.95, 0.85, 1.1))

    normalize_grounded(center_xy=True)
    return export_glb("decor_fairy_arch.glb")


def build_decor_cat_plush() -> dict:
    reset_scene()
    p = palette()

    # Soft sage-green cushion
    add_cylinder("CatCushion", p["sage"], 0.23, 0.07, segments=18, loc=(0, 0, 0.035))
    add_torus("CatCushionPiping", p["cream"], major_r=0.225, minor_r=0.016, loc=(0, 0, 0.068))

    # Curled sleepy ceramic cat body
    add_sphere("PlushBody", p["ceramic_cream"], 0.16, loc=(0.02, 0.02, 0.16), scale=(1.15, 0.95, 0.78))
    add_sphere("PlushPatch", p["cat_ginger"], 0.11, loc=(0.08, 0.06, 0.21), scale=(1.0, 0.85, 0.62))

    # Sleepy tilted head
    add_sphere("PlushHead", p["ceramic_cream"], 0.125, loc=(-0.08, -0.05, 0.24), scale=(1.08, 0.95, 0.92))
    for sx, mat_k in ((-1, "cat_ginger"), (1, "ceramic_cream")):
        add_cone(f"PlushEar_{sx}", p[mat_k], 0.048, 0.008, 0.095, segments=4, loc=(-0.08 + sx * 0.075, -0.05, 0.35), rot=(0, sx * math.radians(18), math.pi / 4))
    # Tiny pink nose & rosy cheeks
    add_sphere("PlushNose", p["blush"], 0.018, loc=(-0.08, -0.165, 0.23))
    for sx in (-1, 1):
        add_sphere(f"PlushCheek_{sx}", p["blush"], 0.024, loc=(-0.08 + sx * 0.06, -0.15, 0.215), scale=(1.1, 0.5, 0.7))
        # Sleepy closed-eye espresso arcs
        add_box(f"PlushEye_{sx}", p["ink"], (0.036, 0.012, 0.010), loc=(-0.08 + sx * 0.045, -0.162, 0.255), rot=(0, 0, sx * math.radians(-10)))

    # Curled tail tucked in front
    add_tube_path(
        "PlushTail",
        p["cat_ginger"],
        [(0.16, 0.04, 0.12), (0.18, -0.10, 0.11), (0.06, -0.16, 0.10), (-0.04, -0.15, 0.10)],
        radii=[0.036, 0.034, 0.030, 0.024],
        segments=8,
    )

    normalize_grounded(center_xy=True)
    return export_glb("decor_cat_plush.glb")


# ---------------------------------------------------------------------------
# Main Batch Runner
# ---------------------------------------------------------------------------

BUILDERS = [
    # Characters (5)
    build_owl_herbalist,
    build_visitor_hedgehog,
    build_visitor_fox,
    build_visitor_rabbit,
    build_visitor_bear,
    # Architecture & Nature (4)
    build_apothecary_cottage,
    build_sapient_tree,
    build_cat_cart,
    build_cafe_table,
    # 12 Hero Decor Props
    build_decor_parol,
    build_decor_teapot,
    build_decor_poinsettia,
    build_decor_lantern_post,
    build_decor_herb_rack,
    build_decor_wind_chime,
    build_decor_flower_box,
    build_decor_rug,
    build_decor_book_stack,
    build_decor_tea_sign,
    build_decor_fairy_arch,
    build_decor_cat_plush,
]


def main() -> None:
    results = []
    for builder in BUILDERS:
        info = builder()
        results.append(info)

    total_bytes = sum(r["bytes"] for r in results)
    print("\n=== Steep & Pause — Blender 5.2 Asset Export Summary ===")
    print(f"Output directory: {OUTPUT_DIR}")
    print(f"{'File':<28} {'Size (KB)':>10} {'Tris':>7}  {'glTF Y range (m)':<20} {'W x D x H (m)'}")
    print("-" * 92)
    for r in results:
        mn = r["gltf_min"]
        mx = r["gltf_max"]
        w, h, d = mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]
        print(
            f"{r['file']:<28} {r['bytes']/1024:>10.1f} {r['tris']:>7}  "
            f"[{mn[1]:+6.3f}, {mx[1]:+6.3f}]     {w:.2f} x {d:.2f} x {h:.2f}"
        )
    print("-" * 92)
    print(f"Total files: {len(results)} / 21 | Total size: {total_bytes/1024:.1f} KB ({total_bytes/(1024*1024):.3f} MB)")
    print(f"Cottage Porch Hook Left  (glTF local): X={PORCH_HOOK_LEFT_GLTF[0]:+.2f}, Y={PORCH_HOOK_LEFT_GLTF[1]:.2f}, Z={PORCH_HOOK_LEFT_GLTF[2]:+.2f}")
    print(f"Cottage Porch Hook Right (glTF local): X={PORCH_HOOK_RIGHT_GLTF[0]:+.2f}, Y={PORCH_HOOK_RIGHT_GLTF[1]:.2f}, Z={PORCH_HOOK_RIGHT_GLTF[2]:+.2f}")


if __name__ == "__main__":
    main()
