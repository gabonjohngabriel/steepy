"""
Build the editable `public/ui/` PNG asset pack for Steep & Pause.

1. Chroma-keys the 4 real Gemini Nano Banana source images (removing `#FF00FF`
   magenta backgrounds with flood-fill + edge de-fringing + trim).
2. Composites `tier-caramel.png`, `tier-butter.png`, and `tier-berry.png`
   directly onto the Nano Banana `tier-pancake.png`.
3. Renders high-res, 2x-supersampled editable PNGs for the remaining HUD,
   badge background, and 8 OwlPhone app tile slots in the Roasted Cream &
   Latte-Craft palette (`#FFFBF0`, `#4A3525`, `#F6C453`, `#6FB07B`, `#D47452`,
   `#5B6FA8`).
4. Writes `public/ui/README.md` with dimensions, source, and component usage.
"""

from __future__ import annotations

import math
from collections import deque
from pathlib import Path
from typing import Iterable

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
UI_DIR = ROOT / "public" / "ui"
NANO_DIR = Path(
    r"C:\Users\Gab\.gemini\antigravity\brain\b1874164-061b-4f6c-bab9-f7bf4c3065b3"
)

# Roasted Cream & Latte-Craft palette
CREAM = (255, 251, 240, 255)
CREAM_SOFT = (249, 241, 224, 255)
COCOA = (74, 53, 37, 255)
COCOA_DARK = (59, 38, 28, 255)
HONEY = (246, 196, 83, 255)
HONEY_DEEP = (217, 152, 42, 255)
SAGE = (111, 176, 123, 255)
SAGE_DEEP = (77, 136, 92, 255)
TERRACOTTA = (212, 116, 82, 255)
INDIGO = (91, 111, 168, 255)
WHITE = (255, 255, 255, 255)


def chroma_key_image(
    img: Image.Image,
    *,
    pad: int = 8,
    make_square: bool = False,
    target_size: tuple[int, int] | None = None,
    remove_interior_magenta: bool = False,
) -> Image.Image:
    """Remove `#FF00FF` magenta background from a PIL Image via edge flood-fill + spill de-fringing."""
    img = img.convert("RGBA")
    arr = np.array(img, dtype=np.int16)
    h, w, _ = arr.shape

    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    # Magentaness: pure #FF00FF => 255, warm browns/creams/greens => <= 0
    magenta_score = np.minimum(r, b) - g

    # Flood-fill exterior background starting from all image borders
    bg_mask = np.zeros((h, w), dtype=bool)
    queue: deque[tuple[int, int]] = deque()

    def try_seed(y: int, x: int) -> None:
        if not bg_mask[y, x] and magenta_score[y, x] > 28:
            bg_mask[y, x] = True
            queue.append((y, x))

    for x in range(w):
        try_seed(0, x)
        try_seed(h - 1, x)
    for y in range(h):
        try_seed(y, 0)
        try_seed(y, w - 1)

    while queue:
        cy, cx = queue.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx]:
                if magenta_score[ny, nx] > 24:
                    bg_mask[ny, nx] = True
                    queue.append((ny, nx))

    if remove_interior_magenta:
        # Remove enclosed #FF00FF magenta pockets trapped between vine/leaf loops
        bg_mask |= magenta_score > 75

    alpha = np.where(bg_mask, 0, 255).astype(np.float32)

    # Dilate bg_mask by 3px to locate anti-aliased boundary pixels for de-fringing
    bg_img = Image.fromarray((bg_mask.astype(np.uint8) * 255), mode="L")
    dilated_3 = np.array(bg_img.filter(ImageFilter.MaxFilter(7))) > 0
    edge_band = dilated_3 & (~bg_mask)

    # Soften alpha and de-spill magenta on the edge band
    edge_m = magenta_score[edge_band].astype(np.float32)
    feather = np.clip((42.0 - edge_m) / 36.0, 0.0, 1.0)
    alpha[edge_band] = np.where(edge_m > 6.0, feather * 255.0, 255.0)

    out = arr.astype(np.float32)
    spill = np.maximum(0.0, np.minimum(out[:, :, 0], out[:, :, 2]) - out[:, :, 1])
    edge_spill = np.where(edge_band, spill, 0.0)
    out[:, :, 2] = np.clip(out[:, :, 2] - edge_spill * 0.92, 0, 255)
    out[:, :, 0] = np.clip(out[:, :, 0] - edge_spill * 0.35, 0, 255)
    out[:, :, 3] = np.clip(alpha, 0, 255)

    result = Image.fromarray(out.astype(np.uint8), mode="RGBA")
    r_ch, g_ch, b_ch, a_ch = result.split()
    a_ch = a_ch.filter(ImageFilter.GaussianBlur(radius=0.45))
    result = Image.merge("RGBA", (r_ch, g_ch, b_ch, a_ch))

    # Trim transparent margins + add clean padding (optionally centered in a square)
    bbox = result.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        cropped = result.crop((x0, y0, x1, y1))
        cw, ch = cropped.size
        if make_square:
            side = max(cw, ch) + pad * 2
            padded = Image.new("RGBA", (side, side), (0, 0, 0, 0))
            padded.paste(cropped, ((side - cw) // 2, (side - ch) // 2))
        else:
            padded = Image.new("RGBA", (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
            padded.paste(cropped, (pad, pad))
        result = padded

    if target_size is not None:
        result = result.resize(target_size, Image.Resampling.LANCZOS)

    return result


def chroma_key_magenta(
    src_path: Path,
    *,
    pad: int = 8,
    make_square: bool = False,
    target_size: tuple[int, int] | None = None,
    remove_interior_magenta: bool = False,
) -> Image.Image:
    """Load an image file and chroma-key out `#FF00FF` magenta."""
    return chroma_key_image(
        Image.open(src_path),
        pad=pad,
        make_square=make_square,
        target_size=target_size,
        remove_interior_magenta=remove_interior_magenta,
    )


def slice_2x2_sheet(
    src_path: Path,
    outputs: tuple[tuple[Path, bool, tuple[int, int] | None], ...],
    *,
    pad: int = 10,
) -> None:
    """Slice a 2x2 magenta sprite sheet into TL, TR, BL, BR transparent PNGs."""
    sheet = Image.open(src_path).convert("RGBA")
    w, h = sheet.size
    mx, my = w // 2, h // 2
    boxes = [
        (0, 0, mx, my),
        (mx, 0, w, my),
        (0, my, mx, h),
        (mx, my, w, h),
    ]
    for box, (out_path, make_square, target_size) in zip(boxes, outputs):
        quad = sheet.crop(box)
        cut = chroma_key_image(
            quad,
            pad=pad,
            make_square=make_square,
            target_size=target_size,
        )
        out_path.parent.mkdir(parents=True, exist_ok=True)
        cut.save(out_path)


def draw_star(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    r_outer: float,
    r_inner: float,
    fill: tuple[int, int, int, int],
    outline: tuple[int, int, int, int] | None = None,
    width: int = 0,
    points: int = 4,
) -> None:
    coords: list[tuple[float, float]] = []
    for i in range(points * 2):
        angle = -math.pi / 2 + (math.pi * i) / points
        rad = r_outer if i % 2 == 0 else r_inner
        coords.append((cx + math.cos(angle) * rad, cy + math.sin(angle) * rad))
    draw.polygon(coords, fill=fill, outline=outline)
    if outline and width > 1:
        draw.line(coords + [coords[0]], fill=outline, width=width, joint="curve")


def draw_drip_ribbon(
    draw: ImageDraw.ImageDraw,
    x_start: int,
    x_end: int,
    y_top: int,
    drips: Iterable[tuple[float, int, int]],
    fill: tuple[int, int, int, int],
    highlight: tuple[int, int, int, int],
    outline: tuple[int, int, int, int],
    stroke: int = 6,
) -> None:
    """Paint a glossy icing/caramel glaze band with rounded hanging drips."""
    band_h = 26
    # Outer outline pass
    draw.rounded_rectangle(
        [x_start - stroke, y_top - stroke, x_end + stroke, y_top + band_h + stroke],
        radius=band_h // 2 + stroke,
        fill=outline,
    )
    for frac, length, radius in drips:
        dx = int(x_start + (x_end - x_start) * frac)
        draw.rounded_rectangle(
            [
                dx - radius - stroke,
                y_top + 6,
                dx + radius + stroke,
                y_top + band_h + length + stroke,
            ],
            radius=radius + stroke,
            fill=outline,
        )

    # Main glaze fill
    draw.rounded_rectangle(
        [x_start, y_top, x_end, y_top + band_h],
        radius=band_h // 2,
        fill=fill,
    )
    for frac, length, radius in drips:
        dx = int(x_start + (x_end - x_start) * frac)
        draw.rounded_rectangle(
            [dx - radius, y_top + 6, dx + radius, y_top + band_h + length],
            radius=radius,
            fill=fill,
        )
        # Glossy droplet highlight
        draw.ellipse(
            [
                dx - radius // 2,
                y_top + band_h + length - radius * 1.45,
                dx - radius // 2 + max(5, radius // 2),
                y_top + band_h + length - radius * 0.55,
            ],
            fill=highlight,
        )

    # Top gloss streak
    draw.rounded_rectangle(
        [x_start + 18, y_top + 5, x_end - 18, y_top + 12],
        radius=4,
        fill=highlight,
    )


def build_pancake_tiers(pancake_img: Image.Image) -> None:
    """Create tier-caramel, tier-butter, and tier-berry layered onto Nano Banana tier-pancake."""
    w, h = pancake_img.size

    # 1. Caramel Tier: rich amber caramel drizzle across top & bottom corners + sparkles
    caramel = pancake_img.copy()
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    draw_drip_ribbon(
        d,
        int(w * 0.16),
        int(w * 0.84),
        int(h * 0.065),
        drips=[(0.12, 42, 16), (0.34, 62, 19), (0.58, 34, 15), (0.82, 54, 18)],
        fill=(196, 108, 34, 245),
        highlight=(255, 214, 130, 220),
        outline=(86, 46, 22, 255),
        stroke=5,
    )
    # Extra glossy caramel pools on lower corners
    for cx_f, cy_f in ((0.14, 0.88), (0.86, 0.88)):
        cx, cy = int(w * cx_f), int(h * cy_f)
        d.ellipse([cx - 34, cy - 18, cx + 34, cy + 18], fill=(86, 46, 22, 255))
        d.ellipse([cx - 29, cy - 13, cx + 29, cy + 13], fill=(208, 122, 42, 245))
        d.ellipse([cx - 16, cy - 8, cx + 4, cy - 1], fill=(255, 222, 150, 210))
    for sx, sy, sr in ((0.22, 0.12, 14), (0.78, 0.11, 16), (0.91, 0.48, 12)):
        draw_star(d, w * sx, h * sy, sr, sr * 0.35, (255, 247, 200, 240))
    caramel = Image.alpha_composite(caramel, overlay)
    caramel.save(UI_DIR / "frames" / "tier-caramel.png")

    # 2. Butter Tier: golden melting butter pats + warm honey glaze
    butter = pancake_img.copy()
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    draw_drip_ribbon(
        d,
        int(w * 0.2),
        int(w * 0.8),
        int(h * 0.075),
        drips=[(0.18, 48, 17), (0.5, 68, 21), (0.8, 44, 16)],
        fill=(248, 205, 86, 240),
        highlight=(255, 246, 196, 230),
        outline=(118, 76, 28, 255),
        stroke=5,
    )
    # Chunky tilted golden butter pat centered at top
    pat = Image.new("RGBA", (140, 140), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pat)
    pd.rounded_rectangle([18, 24, 122, 114], radius=18, fill=(104, 68, 24, 255))
    pd.rounded_rectangle([24, 30, 116, 108], radius=14, fill=(255, 224, 102, 255))
    pd.rounded_rectangle([32, 38, 108, 88], radius=10, fill=(255, 240, 156, 255))
    pd.rounded_rectangle([40, 44, 86, 56], radius=5, fill=(255, 252, 224, 230))
    pat = pat.rotate(14, resample=Image.Resampling.BICUBIC, expand=True)
    overlay.alpha_composite(pat, (w // 2 - pat.width // 2, int(h * 0.015)))
    # Cute mini butter curls at left/right corners
    for cx_f, cy_f in ((0.12, 0.14), (0.88, 0.14)):
        cx, cy = int(w * cx_f), int(h * cy_f)
        d.rounded_rectangle([cx - 26, cy - 20, cx + 26, cy + 20], radius=10, fill=(104, 68, 24, 255))
        d.rounded_rectangle([cx - 21, cy - 15, cx + 21, cy + 15], radius=8, fill=(255, 228, 112, 255))
        d.rounded_rectangle([cx - 14, cy - 10, cx + 8, cy - 3], radius=4, fill=(255, 250, 210, 230))
    butter = Image.alpha_composite(butter, overlay)
    butter.save(UI_DIR / "frames" / "tier-berry-tmp.png")
    # Save butter properly
    butter.save(UI_DIR / "frames" / "tier-butter.png")
    (UI_DIR / "frames" / "tier-berry-tmp.png").unlink(missing_ok=True)

    # 3. Berry Tier: whipped cream swirls + strawberries, blueberries & berry glaze
    berry = pancake_img.copy()
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    draw_drip_ribbon(
        d,
        int(w * 0.14),
        int(w * 0.86),
        int(h * 0.065),
        drips=[(0.1, 46, 17), (0.3, 60, 19), (0.52, 38, 16), (0.72, 64, 20), (0.9, 42, 16)],
        fill=(216, 76, 108, 245),
        highlight=(255, 176, 198, 220),
        outline=(92, 34, 52, 255),
        stroke=5,
    )

    def draw_whip_puff(cx: int, cy: int, r: int) -> None:
        for ox, oy, rr in ((0, 0, r), (-r * 0.55, r * 0.25, r * 0.72), (r * 0.55, r * 0.25, r * 0.72), (0, -r * 0.52, r * 0.62)):
            d.ellipse(
                [cx + ox - rr - 4, cy + oy - rr - 4, cx + ox + rr + 4, cy + oy + rr + 4],
                fill=(102, 76, 62, 255),
            )
        for ox, oy, rr in ((0, 0, r), (-r * 0.55, r * 0.25, r * 0.72), (r * 0.55, r * 0.25, r * 0.72), (0, -r * 0.52, r * 0.62)):
            d.ellipse(
                [cx + ox - rr, cy + oy - rr, cx + ox + rr, cy + oy + rr],
                fill=(255, 252, 245, 255),
            )
        d.ellipse([cx - r * 0.25, cy - r * 0.72, cx + r * 0.18, cy - r * 0.32], fill=WHITE)

    def draw_strawberry(cx: int, cy: int, size: int) -> None:
        pts = [
            (cx, cy + size),
            (cx - size * 0.82, cy - size * 0.15),
            (cx - size * 0.45, cy - size * 0.78),
            (cx + size * 0.45, cy - size * 0.78),
            (cx + size * 0.82, cy - size * 0.15),
        ]
        d.polygon(pts, fill=(228, 66, 86, 255), outline=(92, 34, 48, 255))
        d.line(pts + [pts[0]], fill=(92, 34, 48, 255), width=5, joint="curve")
        # Calyx leaves
        leaf = [
            (cx - size * 0.55, cy - size * 0.68),
            (cx, cy - size * 0.98),
            (cx + size * 0.55, cy - size * 0.68),
            (cx, cy - size * 0.42),
        ]
        d.polygon(leaf, fill=(98, 168, 92, 255), outline=(58, 96, 52, 255))
        # Seeds
        for sx, sy in ((-0.26, -0.15), (0.24, -0.1), (0, 0.2), (-0.18, 0.42), (0.18, 0.4)):
            d.ellipse(
                [cx + sx * size - 3, cy + sy * size - 4, cx + sx * size + 3, cy + sy * size + 4],
                fill=(255, 232, 160, 255),
            )

    def draw_blueberry(cx: int, cy: int, r: int) -> None:
        d.ellipse([cx - r - 4, cy - r - 4, cx + r + 4, cy + r + 4], fill=(46, 48, 88, 255))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(82, 108, 186, 255))
        d.ellipse([cx - r * 0.52, cy - r * 0.55, cx - r * 0.05, cy - r * 0.12], fill=(176, 198, 255, 220))

    draw_whip_puff(w // 2, int(h * 0.085), 34)
    draw_whip_puff(int(w * 0.15), int(h * 0.11), 24)
    draw_whip_puff(int(w * 0.85), int(h * 0.11), 24)
    draw_strawberry(int(w * 0.37), int(h * 0.095), 26)
    draw_strawberry(int(w * 0.63), int(h * 0.095), 26)
    draw_blueberry(int(w * 0.26), int(h * 0.11), 16)
    draw_blueberry(int(w * 0.74), int(h * 0.11), 16)
    draw_blueberry(int(w * 0.14), int(h * 0.87), 18)
    draw_blueberry(int(w * 0.86), int(h * 0.87), 18)
    draw_strawberry(int(w * 0.2), int(h * 0.9), 22)
    draw_strawberry(int(w * 0.8), int(h * 0.9), 22)

    berry = Image.alpha_composite(berry, overlay)
    berry.save(UI_DIR / "frames" / "tier-berry.png")


def build_calm_bar() -> None:
    """Matcha-cream & honey frosted pill bar (transparent bg), 640x180."""
    W, H = 1280, 360
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Outer cocoa outline pill
    pad = 44
    d.rounded_rectangle([pad, 52, W - pad, H - 36], radius=136, fill=COCOA)
    # Matcha outer rim
    d.rounded_rectangle([pad + 12, 64, W - pad - 12, H - 48], radius=124, fill=SAGE)
    # Soft sunlit matcha top highlight
    d.rounded_rectangle([pad + 26, 74, W - pad - 26, 150], radius=60, fill=(142, 202, 152, 255))
    # Inner cocoa border
    d.rounded_rectangle([pad + 42, 94, W - pad - 42, H - 78], radius=94, fill=(68, 114, 78, 255))
    # Warm cream interior
    d.rounded_rectangle([pad + 50, 102, W - pad - 50, H - 86], radius=86, fill=CREAM)
    # Soft inner bottom shade
    d.rounded_rectangle([pad + 58, H - 128, W - pad - 58, H - 90], radius=32, fill=CREAM_SOFT)

    # Honey & matcha cream frostings on top rim
    draw_drip_ribbon(
        d,
        pad + 130,
        pad + 430,
        36,
        drips=[(0.26, 56, 20), (0.72, 34, 15)],
        fill=HONEY,
        highlight=(255, 242, 184, 235),
        outline=COCOA,
        stroke=8,
    )
    draw_drip_ribbon(
        d,
        W - pad - 420,
        W - pad - 120,
        38,
        drips=[(0.28, 38, 16), (0.75, 58, 20)],
        fill=(152, 210, 148, 255),
        highlight=(224, 250, 218, 235),
        outline=COCOA,
        stroke=8,
    )

    out = img.resize((640, 180), Image.Resampling.LANCZOS)
    out.save(UI_DIR / "hud" / "calm-bar.png")


def build_stopwatch() -> None:
    """Overcooked chunky silver stopwatch with teal face & top plunger, 384x420."""
    W, H = 768, 840
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    cx, cy = W // 2, 476
    r = 286

    # Side angled push-button
    btn = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(btn)
    bd.rounded_rectangle([cx - 34, 148, cx + 34, 238], radius=16, fill=COCOA)
    bd.rounded_rectangle([cx - 24, 158, cx + 24, 228], radius=10, fill=(214, 222, 232, 255))
    btn = btn.rotate(-36, center=(cx, cy), resample=Image.Resampling.BICUBIC)
    img = Image.alpha_composite(img, btn)
    d = ImageDraw.Draw(img)

    # Top plunger stem & crown
    d.rounded_rectangle([cx - 46, 128, cx + 46, 220], radius=18, fill=COCOA)
    d.rounded_rectangle([cx - 34, 138, cx + 34, 212], radius=12, fill=(186, 198, 212, 255))
    d.rounded_rectangle([cx - 96, 62, cx + 96, 146], radius=36, fill=COCOA)
    d.rounded_rectangle([cx - 84, 74, cx + 84, 134], radius=26, fill=(230, 238, 246, 255))
    d.rounded_rectangle([cx - 64, 84, cx + 44, 102], radius=10, fill=WHITE)

    # Outer cocoa outline + chunky silver bezel
    d.ellipse([cx - r - 18, cy - r - 18, cx + r + 18, cy + r + 18], fill=COCOA)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(208, 218, 230, 255))
    # Metallic highlight arc on top-left
    d.arc([cx - r + 16, cy - r + 16, cx + r - 16, cy + r - 16], 195, 320, fill=WHITE, width=22)
    d.arc([cx - r + 16, cy - r + 16, cx + r - 16, cy + r - 16], 25, 145, fill=(154, 166, 182, 255), width=22)

    # Inner dark bezel ring
    r2 = r - 48
    d.ellipse([cx - r2 - 10, cy - r2 - 10, cx + r2 + 10, cy + r2 + 10], fill=COCOA)
    # Cozy Overcooked teal dial face
    d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], fill=(64, 158, 154, 255))
    # Lighter upper inner sheen
    d.ellipse([cx - r2 + 18, cy - r2 + 14, cx + r2 - 18, cy + r2 - 52], fill=(82, 180, 174, 255))

    # 12 dial tick marks
    for i in range(12):
        ang = -math.pi / 2 + i * (math.pi * 2 / 12)
        inner = r2 - (36 if i % 3 == 0 else 24)
        outer = r2 - 10
        x1, y1 = cx + math.cos(ang) * inner, cy + math.sin(ang) * inner
        x2, y2 = cx + math.cos(ang) * outer, cy + math.sin(ang) * outer
        d.line([(x1, y1), (x2, y2)], fill=CREAM, width=12 if i % 3 == 0 else 7)

    # Glossy glass reflection arc
    d.arc([cx - r2 + 28, cy - r2 + 28, cx + r2 - 28, cy + r2 - 28], 205, 285, fill=(210, 248, 244, 170), width=14)

    out = img.resize((384, 420), Image.Resampling.LANCZOS)
    out.save(UI_DIR / "hud" / "stopwatch.png")


def build_bean_medallion() -> None:
    """Glossy golden coin with embossed coffee bean, 256x256."""
    S = 512
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = S // 2, S // 2

    # Outer cocoa rim + golden bevel
    d.ellipse([24, 24, S - 24, S - 24], fill=COCOA)
    d.ellipse([42, 42, S - 42, S - 42], fill=HONEY_DEEP)
    d.ellipse([54, 54, S - 54, S - 54], fill=HONEY)
    # Inner coin ring
    d.ellipse([80, 80, S - 80, S - 80], fill=(232, 170, 54, 255))
    d.ellipse([90, 90, S - 90, S - 90], fill=(252, 214, 114, 255))
    # Top gloss arc
    d.arc([64, 64, S - 64, S - 64], 200, 315, fill=(255, 248, 210, 220), width=18)

    # Tilted roasted coffee bean emblem in center
    bean_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bean_layer)
    bd.ellipse([cx - 88, cy - 118, cx + 88, cy + 118], fill=COCOA_DARK)
    bd.ellipse([cx - 74, cy - 104, cx + 74, cy + 104], fill=(122, 74, 44, 255))
    # Bean highlight
    bd.ellipse([cx - 52, cy - 82, cx - 10, cy + 10], fill=(156, 102, 66, 200))
    # S-curve center crease
    pts = [
        (cx - 4, cy - 92),
        (cx + 18, cy - 42),
        (cx - 16, cy + 28),
        (cx + 4, cy + 92),
    ]
    bd.line(pts, fill=COCOA_DARK, width=18, joint="curve")
    bean_layer = bean_layer.rotate(24, center=(cx, cy), resample=Image.Resampling.BICUBIC)
    img = Image.alpha_composite(img, bean_layer)

    # Sparkle
    d = ImageDraw.Draw(img)
    draw_star(d, S * 0.74, S * 0.25, 24, 8, WHITE)

    out = img.resize((256, 256), Image.Resampling.LANCZOS)
    out.save(UI_DIR / "hud" / "bean-medallion.png")


def build_open_banner() -> None:
    """Overcooked chunky green/gold comic ribbon, 720x220."""
    W, H = 1440, 440
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Left & right swallowtail ribbon tails
    left_tail = [(64, 136), (260, 136), (260, 336), (64, 336), (134, 236)]
    right_tail = [(W - 64, 136), (W - 260, 136), (W - 260, 336), (W - 64, 336), (W - 134, 236)]
    for poly in (left_tail, right_tail):
        d.polygon(poly, fill=SAGE_DEEP, outline=COCOA)
        d.line(poly + [poly[0]], fill=COCOA, width=18, joint="curve")

    # Main chunky curved comic banner body
    d.rounded_rectangle([188, 56, W - 188, H - 72], radius=82, fill=COCOA)
    d.rounded_rectangle([208, 74, W - 208, H - 90], radius=68, fill=HONEY)
    d.rounded_rectangle([230, 94, W - 230, H - 110], radius=54, fill=SAGE)
    # Glossy top highlight band
    d.rounded_rectangle([264, 112, W - 264, 162], radius=24, fill=(142, 206, 152, 230))

    # Festive corner stars
    draw_star(d, 286, 210, 32, 12, HONEY, outline=COCOA, width=5, points=5)
    draw_star(d, W - 286, 210, 32, 12, HONEY, outline=COCOA, width=5, points=5)

    out = img.resize((720, 220), Image.Resampling.LANCZOS)
    out.save(UI_DIR / "hud" / "open-banner.png")


def build_receipt_plate() -> None:
    """1280x720 blue-and-cream gingham tablecloth + centered white dinner plate + fork & knife + morning sunlight."""
    W, H = 1280, 720
    img = Image.new("RGBA", (W, H), (250, 246, 236, 255))
    d = ImageDraw.Draw(img)

    # Gingham checkered tablecloth
    tile = 64
    base_cream = (250, 245, 234, 255)
    stripe_blue = (196, 220, 236, 255)
    cross_blue = (156, 192, 220, 255)
    d.rectangle([0, 0, W, H], fill=base_cream)
    for y in range(0, H, tile):
        for x in range(0, W, tile):
            gx, gy = (x // tile) % 2, (y // tile) % 2
            if gx == 1 and gy == 1:
                c = cross_blue
            elif gx == 1 or gy == 1:
                c = stripe_blue
            else:
                continue
            d.rectangle([x, y, x + tile, y + tile], fill=c)

    # Soft drop shadow under plate
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    cx, cy = W // 2, H // 2 + 8
    pr = 304
    sd.ellipse([cx - pr - 8, cy - pr + 18, cx + pr + 16, cy + pr + 30], fill=(74, 88, 108, 95))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=18))
    img = Image.alpha_composite(img, shadow)
    d = ImageDraw.Draw(img)

    # Ceramic dinner plate
    d.ellipse([cx - pr, cy - pr, cx + pr, cy + pr], fill=(226, 222, 214, 255))
    d.ellipse([cx - pr + 6, cy - pr + 4, cx + pr - 6, cy + pr - 8], fill=(255, 253, 248, 255))
    # Subtle inner rim + sage-gold cafe pinstripe
    d.ellipse([cx - pr + 44, cy - pr + 44, cx + pr - 44, cy + pr - 44], outline=(218, 212, 200, 255), width=4)
    d.ellipse([cx - pr + 54, cy - pr + 54, cx + pr - 54, cy + pr - 54], outline=(168, 196, 178, 180), width=3)
    d.ellipse([cx - pr + 62, cy - pr + 62, cx + pr - 62, cy + pr - 62], fill=(252, 250, 245, 255))

    # Silver fork on left
    fx = cx - pr - 118
    fy_top, fy_bot = cy - 210, cy + 215
    # Fork shadow
    fsh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fsd = ImageDraw.Draw(fsh)
    fsd.rounded_rectangle([fx - 20, fy_top + 10, fx + 28, fy_bot + 14], radius=16, fill=(74, 88, 108, 70))
    fsh = fsh.filter(ImageFilter.GaussianBlur(radius=8))
    img = Image.alpha_composite(img, fsh)
    d = ImageDraw.Draw(img)

    silver = (214, 222, 232, 255)
    silver_hi = (244, 248, 252, 255)
    silver_edge = (114, 124, 138, 255)
    # Fork handle
    d.rounded_rectangle([fx - 13, cy - 30, fx + 13, fy_bot], radius=12, fill=silver, outline=silver_edge, width=4)
    d.rounded_rectangle([fx - 6, cy - 10, fx + 1, fy_bot - 18], radius=4, fill=silver_hi)
    # Fork neck & shoulders
    d.rounded_rectangle([fx - 26, fy_top + 78, fx + 26, cy - 18], radius=18, fill=silver, outline=silver_edge, width=4)
    # 4 tines
    for offset in (-20, -7, 7, 20):
        d.rounded_rectangle([fx + offset - 4, fy_top, fx + offset + 4, fy_top + 96], radius=4, fill=silver, outline=silver_edge, width=3)

    # Silver butter knife on right
    kx = cx + pr + 118
    ky_top, ky_bot = cy - 215, cy + 215
    ksh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ksd = ImageDraw.Draw(ksh)
    ksd.rounded_rectangle([kx - 20, ky_top + 10, kx + 26, ky_bot + 14], radius=16, fill=(74, 88, 108, 70))
    ksh = ksh.filter(ImageFilter.GaussianBlur(radius=8))
    img = Image.alpha_composite(img, ksh)
    d = ImageDraw.Draw(img)

    # Knife blade
    blade = [
        (kx - 16, cy + 8),
        (kx - 18, ky_top + 38),
        (kx - 4, ky_top),
        (kx + 16, ky_top + 16),
        (kx + 14, cy + 8),
    ]
    d.polygon(blade, fill=silver_hi, outline=silver_edge)
    d.line(blade + [blade[0]], fill=silver_edge, width=4, joint="curve")
    # Knife handle
    d.rounded_rectangle([kx - 14, cy + 4, kx + 14, ky_bot], radius=13, fill=silver, outline=silver_edge, width=4)
    d.rounded_rectangle([kx - 6, cy + 18, kx + 2, ky_bot - 18], radius=4, fill=silver_hi)

    # Soft warm morning sunlight gradient from top-left
    sun = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    yy, xx = np.mgrid[0:H, 0:W]
    dist = np.sqrt((xx / W) ** 2 + (yy / H) ** 2)
    glow = np.clip(1.0 - dist * 1.15, 0.0, 1.0) ** 1.6
    sun_arr = np.zeros((H, W, 4), dtype=np.uint8)
    sun_arr[:, :, 0] = 255
    sun_arr[:, :, 1] = 244
    sun_arr[:, :, 2] = 212
    sun_arr[:, :, 3] = (glow * 72).astype(np.uint8)
    img = Image.alpha_composite(img, Image.fromarray(sun_arr, mode="RGBA"))

    img.save(UI_DIR / "hud" / "receipt-plate.png")


def build_nook_hill_bg() -> None:
    """1280x720 Animal Crossing sky-blue clouds + subtle sparkles + rolling pastel sage meadow hill & tiny pine trees."""
    W, H = 1280, 720
    # Vertical sky gradient
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    t = np.linspace(0.0, 1.0, H)[:, None]
    top = np.array([154, 214, 245], dtype=np.float32)
    bot = np.array([224, 246, 250], dtype=np.float32)
    rgb = top * (1 - t) + bot * t
    arr[:, :, :3] = rgb[:, None, :].astype(np.uint8)
    arr[:, :, 3] = 255
    img = Image.fromarray(arr, mode="RGBA")
    d = ImageDraw.Draw(img)

    # Fluffy clouds
    def draw_cloud(cx: int, cy: int, scale: float) -> None:
        puffs = [
            (-56, 12, 38),
            (-18, -12, 48),
            (28, -4, 44),
            (66, 14, 34),
            (4, 18, 42),
        ]
        for ox, oy, r in puffs:
            rx, ry = cx + ox * scale, cy + oy * scale
            rr = r * scale
            d.ellipse([rx - rr, ry - rr, rx + rr, ry + rr], fill=(255, 254, 248, 235))

    draw_cloud(180, 125, 1.15)
    draw_cloud(580, 90, 0.9)
    draw_cloud(1040, 140, 1.25)
    draw_cloud(840, 215, 0.72)

    # Subtle sky sparkles
    for sx, sy, sr in ((360, 110, 11), (420, 168, 7), (760, 96, 10), (1180, 225, 9), (110, 250, 8)):
        draw_star(d, sx, sy, sr, sr * 0.32, (255, 255, 240, 215))

    # Distant rolling hills
    d.ellipse([-220, 390, 860, 860], fill=(162, 212, 166, 255))
    d.ellipse([440, 360, 1520, 860], fill=(146, 202, 154, 255))

    # Foreground rolling pastel sage meadow
    d.ellipse([-260, 445, 1540, 980], fill=(128, 192, 138, 255))
    # Subtle sunlit grass crest highlight
    d.arc([-260, 448, 1540, 980], 200, 340, fill=(166, 218, 168, 220), width=10)

    # Cute tiny pine trees on the meadow ridge
    def draw_pine(tx: int, ty: int, s: float) -> None:
        # Trunk
        d.rounded_rectangle(
            [tx - 6 * s, ty - 16 * s, tx + 6 * s, ty + 6 * s],
            radius=3,
            fill=(132, 92, 64, 255),
        )
        # 3 layered foliage triangles
        for layer, (w_half, y_off, h_tri) in enumerate(((32, -10, 34), (26, -28, 32), (19, -46, 28))):
            col = (84 + layer * 10, 148 + layer * 10, 102 + layer * 8, 255)
            pts = [
                (tx - w_half * s, ty + y_off * s),
                (tx, ty + (y_off - h_tri) * s),
                (tx + w_half * s, ty + y_off * s),
            ]
            d.polygon(pts, fill=col)

    for tx, ty, s in (
        (135, 495, 1.05),
        (215, 478, 0.8),
        (1065, 482, 0.9),
        (1145, 500, 1.15),
        (1205, 515, 0.72),
    ):
        draw_pine(tx, ty, s)

    # Little wildflower dots on foreground meadow
    for fx, fy, col in (
        (280, 580, (255, 245, 180, 230)),
        (340, 625, (255, 255, 255, 220)),
        (920, 605, (255, 245, 180, 230)),
        (985, 575, (255, 214, 220, 230)),
        (640, 640, (255, 255, 255, 210)),
    ):
        d.ellipse([fx - 6, fy - 6, fx + 6, fy + 6], fill=col)

    img.save(UI_DIR / "badges" / "nook-hill-bg.png")


def make_app_tile_base(bg: tuple[int, int, int, int], top_hi: tuple[int, int, int, int]) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    """Create a 512x512 (2x supersampled) pastel squircle base matching app-notes.png."""
    S = 512
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = 16
    r = 112
    d.rounded_rectangle([pad, pad, S - pad, S - pad], radius=r, fill=bg)
    # Soft top inner bevel sheen like Nano Banana app_notes
    hi = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hi)
    hd.rounded_rectangle([pad, pad, S - pad, pad + 170], radius=r, fill=top_hi)
    # Clip highlight to squircle
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([pad, pad, S - pad, S - pad], radius=r, fill=255)
    img.paste(hi, (0, 0), mask)
    # Re-fill lower portion smoothly so top highlight looks like a clean curved lip
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([pad, pad + 32, S - pad, S - pad], radius=r - 8, fill=bg)
    return img, d


def save_tile(img: Image.Image, filename: str) -> None:
    out = img.resize((256, 256), Image.Resampling.LANCZOS)
    out.save(UI_DIR / "phone" / filename)


def build_phone_app_tiles() -> None:
    """Render the 8 remaining 256x256 pastel squircle app tiles."""
    STROKE = 11

    # 1. Schedule (pastel sky-blue + cozy calendar)
    img, d = make_app_tile_base((168, 214, 240, 255), (206, 234, 250, 255))
    d.rounded_rectangle([126, 136, 386, 386], radius=36, fill=CREAM, outline=COCOA, width=STROKE)
    d.rounded_rectangle([126, 136, 386, 214], radius=32, fill=TERRACOTTA, outline=COCOA, width=STROKE)
    d.rectangle([132, 186, 380, 214], fill=TERRACOTTA)
    d.line([(132, 214), (380, 214)], fill=COCOA, width=STROKE)
    # Calendar rings
    for rx in (192, 320):
        d.rounded_rectangle([rx - 14, 102, rx + 14, 166], radius=12, fill=HONEY, outline=COCOA, width=8)
    # Date dots grid
    for row in range(2):
        for col in range(3):
            cx = 186 + col * 70
            cy = 266 + row * 64
            fill = SAGE if (row == 0 and col == 1) else (228, 216, 198, 255)
            d.rounded_rectangle([cx - 18, cy - 16, cx + 18, cy + 16], radius=8, fill=fill, outline=COCOA, width=5)
    save_tile(img, "app-schedule.png")

    # 2. Sleep (pastel lavender-indigo + golden crescent moon & stars)
    img, d = make_app_tile_base((158, 164, 218, 255), (194, 198, 238, 255))
    moon = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    md = ImageDraw.Draw(moon)
    md.ellipse([128, 128, 376, 376], fill=HONEY, outline=COCOA, width=STROKE)
    # Cut out inner circle to form crescent
    cut = Image.new("L", (512, 512), 255)
    ImageDraw.Draw(cut).ellipse([204, 114, 412, 322], fill=0)
    moon_alpha = Image.composite(moon.split()[3], Image.new("L", (512, 512), 0), cut)
    moon.putalpha(moon_alpha)
    img = Image.alpha_composite(img, moon)
    d = ImageDraw.Draw(img)
    # Crescent inner arc outline
    d.arc([204, 114, 412, 322], 108, 234, fill=COCOA, width=STROKE)
    draw_star(d, 344, 174, 34, 12, CREAM, outline=COCOA, width=5)
    draw_star(d, 374, 260, 22, 8, CREAM, outline=COCOA, width=4)
    save_tile(img, "app-sleep.png")

    # 3. Breathe (pastel mint-sage + wind swirls & leaf)
    img, d = make_app_tile_base((168, 218, 186, 255), (206, 238, 216, 255))
    # Gentle wind curls
    for y, x1, x2, curl_r, up in ((198, 118, 316, 38, True), (264, 140, 356, 34, False), (328, 126, 276, 28, False)):
        d.line([(x1, y), (x2, y)], fill=COCOA, width=STROKE + 4)
        d.line([(x1, y), (x2, y)], fill=CREAM, width=STROKE - 4)
        cy = y - curl_r if up else y + curl_r
        box = [x2 - curl_r, cy - curl_r, x2 + curl_r, cy + curl_r]
        start_a, end_a = (220, 90) if up else (270, 140)
        d.arc(box, start_a, end_a, fill=COCOA, width=STROKE + 2)
    # Floating sage leaf
    leaf = [(322, 166), (382, 124), (376, 192), (326, 200)]
    d.polygon(leaf, fill=SAGE, outline=COCOA)
    d.line(leaf + [leaf[0]], fill=COCOA, width=7, joint="curve")
    save_tile(img, "app-breathe.png")

    # 4. Recipes (pastel butter-cream + steaming teacup)
    img, d = make_app_tile_base((246, 216, 146, 255), (255, 236, 186, 255))
    # Steam wisps
    for sx in (210, 256, 302):
        d.arc([sx - 18, 108, sx + 18, 182], 120, 280, fill=COCOA, width=8)
    # Saucer
    d.ellipse([122, 336, 390, 392], fill=CREAM_SOFT, outline=COCOA, width=STROKE)
    # Cup handle
    d.arc([314, 224, 396, 314], 260, 100, fill=COCOA, width=18)
    d.arc([322, 232, 388, 306], 260, 100, fill=CREAM, width=8)
    # Cup body
    d.rounded_rectangle([152, 206, 344, 358], radius=58, fill=CREAM, outline=COCOA, width=STROKE)
    d.rectangle([158, 206, 338, 254], fill=CREAM)
    d.line([(152, 206), (152, 260)], fill=COCOA, width=STROKE)
    d.line([(344, 206), (344, 260)], fill=COCOA, width=STROKE)
    # Tea surface
    d.ellipse([152, 184, 344, 234], fill=(198, 134, 62, 255), outline=COCOA, width=STROKE)
    # Cute heart on cup
    d.ellipse([226, 272, 256, 302], fill=TERRACOTTA)
    d.ellipse([252, 272, 282, 302], fill=TERRACOTTA)
    d.polygon([(228, 290), (280, 290), (254, 322)], fill=TERRACOTTA)
    save_tile(img, "app-recipes.png")

    # 5. Shop (pastel rose-apricot + striped awning café stall)
    img, d = make_app_tile_base((244, 188, 178, 255), (255, 216, 208, 255))
    # Stall base
    d.rounded_rectangle([140, 220, 372, 378], radius=24, fill=CREAM, outline=COCOA, width=STROKE)
    # Window / counter shelf
    d.rounded_rectangle([176, 256, 336, 326], radius=14, fill=(238, 214, 178, 255), outline=COCOA, width=8)
    # Striped awning scallops
    aw_colors = [TERRACOTTA, CREAM, TERRACOTTA, CREAM, TERRACOTTA]
    for i, col in enumerate(aw_colors):
        x0 = 114 + i * 57
        d.rounded_rectangle([x0, 136, x0 + 62, 236], radius=22, fill=col, outline=COCOA, width=8)
    save_tile(img, "app-shop.png")

    # 6. Build (pastel warm-sage + potted plant & cozy hammer)
    img, d = make_app_tile_base((188, 214, 152, 255), (216, 236, 186, 255))
    # Terracotta planter pot
    pot = [(176, 266), (336, 266), (314, 382), (198, 382)]
    d.polygon(pot, fill=TERRACOTTA, outline=COCOA)
    d.line(pot + [pot[0]], fill=COCOA, width=STROKE, joint="curve")
    d.rounded_rectangle([156, 240, 356, 282], radius=14, fill=(224, 134, 96, 255), outline=COCOA, width=STROKE)
    # Sprouting leaves
    d.line([(256, 242), (256, 156)], fill=COCOA, width=STROKE)
    d.ellipse([172, 136, 262, 210], fill=SAGE, outline=COCOA, width=STROKE)
    d.ellipse([250, 122, 344, 198], fill=(134, 198, 138, 255), outline=COCOA, width=STROKE)
    save_tile(img, "app-build.png")

    # 7. Studies (pastel periwinkle + research scroll & magnifying lens)
    img, d = make_app_tile_base((176, 198, 238, 255), (210, 224, 250, 255))
    # Paper sheet
    d.rounded_rectangle([140, 124, 346, 376], radius=26, fill=CREAM, outline=COCOA, width=STROKE)
    for ly in (182, 224, 266, 308):
        d.line([(178, ly), (298, ly)], fill=(198, 182, 162, 255), width=10)
    # Magnifying glass overlapping bottom-right
    d.line([(332, 326), (386, 380)], fill=COCOA, width=24)
    d.line([(332, 326), (382, 376)], fill=HONEY, width=10)
    d.ellipse([236, 224, 354, 342], fill=(214, 240, 252, 245), outline=COCOA, width=STROKE)
    d.arc([254, 242, 336, 324], 200, 275, fill=WHITE, width=10)
    save_tile(img, "app-studies.png")

    # 8. Settings (pastel warm-sand + cozy rounded gear)
    img, d = make_app_tile_base((226, 212, 188, 255), (242, 232, 214, 255))
    cx, cy = 256, 256
    # 8 chunky gear teeth
    for i in range(8):
        ang = i * (math.pi * 2 / 8)
        tx = cx + math.cos(ang) * 110
        ty = cy + math.sin(ang) * 110
        d.ellipse([tx - 34, ty - 34, tx + 34, ty + 34], fill=COCOA)
    d.ellipse([cx - 112, cy - 112, cx + 112, cy + 112], fill=COCOA)
    for i in range(8):
        ang = i * (math.pi * 2 / 8)
        tx = cx + math.cos(ang) * 110
        ty = cy + math.sin(ang) * 110
        d.ellipse([tx - 24, ty - 24, tx + 24, ty + 24], fill=CREAM)
    d.ellipse([cx - 100, cy - 100, cx + 100, cy + 100], fill=CREAM)
    d.ellipse([cx - 48, cy - 48, cx + 48, cy + 48], fill=(226, 212, 188, 255), outline=COCOA, width=STROKE)
    save_tile(img, "app-settings.png")


def write_readme(manifest: list[tuple[str, str, str]]) -> None:
    lines = [
        "# Steep & Pause — Editable UI PNG Asset Pack (`public/ui/`)",
        "",
        "Every visual chrome element in the **Roasted Cream & Latte-Craft** UI lives here as an editable transparent (or full-bleed backdrop) PNG. Replace any file in place with the same filename to reskin the game instantly — no code changes required.",
        "",
        "| File | Dimensions | Source | Used In |",
        "| --- | --- | --- | --- |",
    ]
    for rel_path, source, used_in in manifest:
        full_path = UI_DIR / rel_path
        with Image.open(full_path) as im:
            w, h = im.size
        lines.append(f"| `public/ui/{rel_path}` | `{w}x{h}` | {source} | {used_in} |")

    lines.extend(
        [
            "",
            "## Regenerating",
            "",
            "Run `python scripts/build_ui_assets.py` from the repository root to re-cut and slice all Gemini Nano Banana sources and rebuild all 28 PNGs across `hud/`, `phone/`, `frames/`, `sprites/`, and `badges/`.",
            "",
        ]
    )
    (UI_DIR / "README.md").write_text("\n".join(lines), encoding="utf-8")


def main() -> None:
    for sub in ("hud", "frames", "phone", "badges", "sprites"):
        (UI_DIR / sub).mkdir(parents=True, exist_ok=True)

    # 1. Chroma-key the original 4 Gemini Nano Banana assets
    beans_bar = chroma_key_magenta(NANO_DIR / "beans_bar_1798192243672.jpg", pad=8)
    beans_bar.save(UI_DIR / "hud" / "beans-bar.png")

    tier_pancake = chroma_key_magenta(
        NANO_DIR / "tier_pancake_1798192233150.jpg", pad=10, target_size=(640, 640)
    )
    tier_pancake.save(UI_DIR / "frames" / "tier-pancake.png")

    phone_frame = chroma_key_magenta(NANO_DIR / "phone_frame_1798192237952.jpg", pad=8)
    phone_frame.save(UI_DIR / "phone" / "phone-frame.png")

    app_notes = chroma_key_magenta(
        NANO_DIR / "app_notes_1798192240282.jpg", pad=6, target_size=(256, 256)
    )
    app_notes.save(UI_DIR / "phone" / "app-notes.png")

    # 2. Layer caramel, butter, and berry onto Nano Banana tier-pancake
    build_pancake_tiers(tier_pancake)

    # 3. Convert the 2 new hand-painted Gemini Nano Banana 16:9 backdrops to crisp PNG
    Image.open(NANO_DIR / "receipt_plate_1798196456346.jpg").convert("RGB").save(
        UI_DIR / "hud" / "receipt-plate.png", optimize=True
    )
    Image.open(NANO_DIR / "nook_hill_bg_1798196469300.jpg").convert("RGB").save(
        UI_DIR / "badges" / "nook-hill-bg.png", optimize=True
    )

    # 4. Chroma-key the hand-painted Steepy cottage crest (including enclosed vine gaps)
    crest = chroma_key_magenta(
        NANO_DIR / "crest_steepy_1798196505466.jpg",
        pad=10,
        make_square=True,
        target_size=(512, 512),
        remove_interior_magenta=True,
    )
    crest.save(UI_DIR / "sprites" / "crest-steepy.png")

    # 5. Slice 2x2 Nano Banana Sprite Sheet #1 (woodland guest portraits)
    slice_2x2_sheet(
        NANO_DIR / "steepy_portraits_grid_1798196545022.jpg",
        outputs=(
            (UI_DIR / "sprites" / "guest-hedgehog.png", True, (384, 384)),
            (UI_DIR / "sprites" / "guest-fox.png", True, (384, 384)),
            (UI_DIR / "sprites" / "guest-rabbit.png", True, (384, 384)),
            (UI_DIR / "sprites" / "guest-bear.png", True, (384, 384)),
        ),
        pad=12,
    )

    # 6. Slice 2x2 Nano Banana Sprite Sheet #2 (paw cursor, stopwatch, bean medallion, sleeping owl)
    slice_2x2_sheet(
        NANO_DIR / "cozy_ui_spritesheet_2x2_1798196609302.jpg",
        outputs=(
            (UI_DIR / "sprites" / "paw-cursor.png", True, (256, 256)),
            (UI_DIR / "hud" / "stopwatch.png", True, (384, 384)),
            (UI_DIR / "hud" / "bean-medallion.png", True, (256, 256)),
            (UI_DIR / "sprites" / "sleeping-owl.png", True, (384, 384)),
        ),
        pad=10,
    )

    # 7. Render remaining generated HUD bars & 8 OwlPhone app tiles
    build_calm_bar()
    build_open_banner()
    build_phone_app_tiles()

    # 8. Write public/ui/README.md manifest across all 5 folders
    manifest = [
        # hud/
        ("hud/beans-bar.png", "Gemini Nano Banana (chroma-keyed)", "`SteepHudOverlay.tsx`, `UiPrimitives.tsx` (`CrCurrencyPill`)"),
        ("hud/calm-bar.png", "Generated (2x supersampled PNG)", "`SteepHudOverlay.tsx` (Calm Meter pill)"),
        ("hud/stopwatch.png", "Gemini Nano Banana 2x2 sheet (chroma-keyed)", "`SteepHudOverlay.tsx` (Review Shift Stopwatch)"),
        ("hud/bean-medallion.png", "Gemini Nano Banana 2x2 sheet (chroma-keyed)", "`SteepHudOverlay.tsx`, `ShiftReceiptModal.tsx`"),
        ("hud/open-banner.png", "Generated (2x supersampled PNG)", "`BrewStationStartModal.tsx` (`ShiftOpenSplash`)"),
        ("hud/receipt-plate.png", "Gemini Nano Banana (hand-painted 16:9)", "`ShiftReceiptModal.tsx` (Cozy Paper Receipt backdrop)"),
        # frames/
        ("frames/tier-pancake.png", "Gemini Nano Banana (chroma-keyed)", "`SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 1 frame)"),
        ("frames/tier-caramel.png", "Nano Banana `tier-pancake` + caramel glaze", "`SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 2 frame)"),
        ("frames/tier-butter.png", "Nano Banana `tier-pancake` + butter pat", "`SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 3 frame)"),
        ("frames/tier-berry.png", "Nano Banana `tier-pancake` + whip & berries", "`SteepHudOverlay.tsx`, `SleepWellnessModal.tsx` (Tier 4 frame)"),
        # sprites/
        ("sprites/crest-steepy.png", "Gemini Nano Banana (chroma-keyed)", "`TitleScreenOverlay.tsx`, `About` / brand crest"),
        ("sprites/guest-hedgehog.png", "Gemini Nano Banana 2x2 portraits (chroma-keyed)", "`CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal"),
        ("sprites/guest-fox.png", "Gemini Nano Banana 2x2 portraits (chroma-keyed)", "`CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal"),
        ("sprites/guest-rabbit.png", "Gemini Nano Banana 2x2 portraits (chroma-keyed)", "`CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal"),
        ("sprites/guest-bear.png", "Gemini Nano Banana 2x2 portraits (chroma-keyed)", "`CafeIcons.tsx` (`GuestPortraitSvg`), order tickets & brew modal"),
        ("sprites/paw-cursor.png", "Gemini Nano Banana 2x2 sheet (chroma-keyed)", "`UiPrimitives.tsx` (`AcChoiceBubble`), dialogue selection pointer"),
        ("sprites/sleeping-owl.png", "Gemini Nano Banana 2x2 sheet (chroma-keyed)", "`BedtimeLockOverlay.tsx`, `SleepWellnessModal.tsx`"),
        # badges/
        ("badges/nook-hill-bg.png", "Gemini Nano Banana (hand-painted 16:9)", "`SleepWellnessModal.tsx` (Wellness Milestones hill backdrop)"),
        # phone/
        ("phone/phone-frame.png", "Gemini Nano Banana (chroma-keyed)", "`OwlPhoneDrawer.tsx` (Handheld OwlPhone shell)"),
        ("phone/app-notes.png", "Gemini Nano Banana (chroma-keyed)", "`OwlPhoneDrawer.tsx` (Notes app tile)"),
        ("phone/app-schedule.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Schedule app tile)"),
        ("phone/app-sleep.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Sleep app tile)"),
        ("phone/app-breathe.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Breathe app tile)"),
        ("phone/app-recipes.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Recipes app tile)"),
        ("phone/app-shop.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Shop app tile)"),
        ("phone/app-build.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Build app tile)"),
        ("phone/app-studies.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Studies app tile)"),
        ("phone/app-settings.png", "Generated (2x supersampled PNG)", "`OwlPhoneDrawer.tsx` (Settings app tile)"),
    ]
    write_readme(manifest)

    print(f"Successfully built {len(manifest)} PNG assets + README.md in {UI_DIR}")


if __name__ == "__main__":
    main()
