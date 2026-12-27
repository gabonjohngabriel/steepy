# Blender 3D Asset Pipeline — Steepy Hotel Polish Pass

This directory contains the Blender asset pipeline and documentation for the cozy Animal-Crossing-style `.glb` props and nature assets exported into `public/models/`.

## Export Settings (Blender 5.2 LTS → Three.js glTF Binary)

All assets are authored in real-world meters using Blender's official Blender Lab MCP workflow and exported via `bpy.ops.export_scene.gltf`:

| Setting | Value | Notes |
| --- | --- | --- |
| `export_format` | `GLB` | Self-contained binary glTF 2.0 |
| `export_yup` | `True` | Converts Blender Z-up to glTF +Y-up (`-Y` front → `+Z` front) |
| `export_apply` | `True` | Bakes all modifiers (Bevel, etc.) before export |
| `export_materials` | `EXPORT` | Flat warm cozy Principled BSDF palette materials (no image textures) |
| `export_normals` | `True` | Preserves smooth / auto-smooth 40° split normals |
| `export_texcoords` | `False` | Flat palette materials; keeps `.glb` files compact |
| `export_animations` / `cameras` / `lights` | `False` | Static meshes only |

### Modeling Conventions

- **Origin:** Bottom-center `(0, 0, 0)` in glTF space (lowest vertex rests cleanly at `Y = 0`, centered in `X` and `Z`).
- **Bevel & Shading:** Architectural/furniture edges use a `BEVEL` modifier (`width = 0.02–0.04 m`, `segments = 2`, `limit_method = 'ANGLE'`, `angle_limit = 30°`, `use_clamp_overlap = True`) applied prior to export, paired with `shade_smooth_by_angle(angle=40°)` so rounded highlights read cleanly under Three.js toon/outline passes.
- **Organic Nature Forms:** Trees use smooth multi-sphere UV-sphere canopies (never faceted icosahedrons) with lofted tapered trunks and root flares. Garden boulders use smooth organic river-worn stone domes with flattened bases and soft moss caps.
- **Triangle Budget:** Every prop is strictly `<= 4,000` triangles (`<= 12,000` for hotel shell).
- **Special Hierarchy (`prop_bed.glb`):** Contains a separate child mesh named `Pillow` parented to `BedBody`, with its own bottom-center pivot positioned `0.015 m` above the mattress top (`Y = 0.455 m` vs mattress top `0.44 m`) so Three.js fluff-squash animations (`pillow.scale.y`) run cleanly with zero z-fighting.

## Generated `.glb` Inventory (`public/models/`)

### Hotel & Café Furniture Props

| File | Dimensions (`W × H × D` m, glTF) | Triangles | Size (bytes) | Description |
| --- | --- | ---: | ---: | --- |
| `prop_bed.glb` | `1.240 × 0.855 × 0.830` | 2,112 | 52,292 | Rounded oak/cedar bed frame, finial headboard, cream mattress, puffy peach quilt + cuff, and separate child object `Pillow` offset above mattress |
| `prop_bookshelf.glb` | `0.820 × 1.645 × 0.380` | 3,428 | 98,808 | Rounded timber bookshelf with 3 interior shelves, beveled colorful books (upright & tilted), top book stack, and mini terracotta plant |
| `prop_desk.glb` | `0.940 × 1.090 × 0.540` | 2,420 | 61,628 | Beveled oak study desk with tapered walnut legs, cream drawers with brass knobs, glowing warm brass lamp, notebook, and ceramic mug |
| `prop_table_stool.glb` | `1.590 × 0.805 × 0.880` | 3,788 | 90,532 | Round café pedestal table with cross-base feet, sage teacup on saucer, and two 3-legged wooden stools with terracotta and sage cushions |
| `prop_front_desk.glb` | `1.620 × 1.237 × 0.640` | 2,544 | 69,736 | Paneled hotel reception counter with brass plaque, concierge bell, open leather guest ledger, inkwell & quill, and warm reception lamp |

### Woodland Nature Props

| File | Dimensions (`W × H × D` m, glTF) | Triangles | Size (bytes) | Description |
| --- | --- | ---: | ---: | --- |
| `nature_tree_1.glb` | `2.051 × 2.731 × 1.849` | 2,176 | 44,008 | Classic Animal-Crossing-style round puffy multi-sphere canopy tree with tapered gently-curved trunk and branch |
| `nature_tree_2.glb` | `2.231 × 3.152 × 1.947` | 2,596 | 53,356 | Taller orchard canopy tree with twin-tiered smooth sphere puffs, side branch, and 3 honey fruit accents |
| `nature_tree_3.glb` | `1.752 × 2.383 × 1.651` | 2,108 | 43,192 | Compact 3-tier plump puff woodland tree in layered deep/sage/light greens |
| `nature_rock_1.glb` | `1.111 × 0.501 × 0.722` | 844 | 18,356 | Smooth rounded garden boulder with companion dark pebble and soft sage moss cap |
| `nature_rock_2.glb` | `1.314 × 0.530 × 0.781` | 1,048 | 22,876 | Twin nestled smooth garden boulders with small pebble accent and moss cap |
