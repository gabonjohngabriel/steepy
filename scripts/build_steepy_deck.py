"""Build Steepy's formal 5-slide presentation (Warm Ivory Editorial theme).

Output:
    docs/presentation/steepy-pitch.pptx

Run:
    python scripts/build_steepy_deck.py
"""

from __future__ import annotations

import tempfile
from pathlib import Path

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.oxml.xmlchemy import OxmlElement
from pptx.util import Inches, Pt

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
ROOT = Path(__file__).resolve().parent.parent
ASSET_CREST = ROOT / "public" / "ui" / "sprites" / "crest-steepy.png"
ASSET_NOOK = ROOT / "public" / "assets" / "sketch" / "apothecary-nook-day.jpg"
OUTPUT_PPTX = ROOT / "docs" / "presentation" / "steepy-pitch.pptx"

# ---------------------------------------------------------------------------
# Canvas & Grid (16:9 widescreen)
# ---------------------------------------------------------------------------
SLIDE_W = 13.333
SLIDE_H = 7.500
MARGIN_X = 0.750
CONTENT_W = SLIDE_W - 2 * MARGIN_X  # 11.833 in

# ---------------------------------------------------------------------------
# Warm Ivory Editorial Palette
# ---------------------------------------------------------------------------
BG = RGBColor(0xFA, 0xF8, 0xF4)          # Warm ivory paper
SURFACE = RGBColor(0xF2, 0xED, 0xE3)     # Soft stone panel
CARD_WHITE = RGBColor(0xFF, 0xFF, 0xFF)  # Crisp inner report sheet
RULE = RGBColor(0xD8, 0xCF, 0xC2)        # Hairline border/divider
RULE_LIGHT = RGBColor(0xE6, 0xDF, 0xD4)  # Subtle inner table rule
INK = RGBColor(0x24, 0x1A, 0x13)         # Deep espresso headlines
INK_BODY = RGBColor(0x4F, 0x41, 0x36)    # Rich warm brown body
INK_MUTED = RGBColor(0x82, 0x73, 0x65)   # Eyebrows / captions / footers
SAGE = RGBColor(0x3A, 0x6B, 0x4F)        # Primary accent (forest sage)
SAGE_SOFT = RGBColor(0xEC, 0xF2, 0xEE)   # Soft sage callout tint
SAGE_BAR = RGBColor(0x6F, 0x99, 0x80)    # Secondary bar sage
BRONZE = RGBColor(0x9B, 0x6A, 0x41)      # Secondary accent (warm bronze)
BRONZE_SOFT = RGBColor(0xC8, 0xA8, 0x8A) # Light bronze chart indicator

# Typography (cross-platform pre-installed)
FONT_SERIF = "Georgia"
FONT_SANS = "Calibri"


# ---------------------------------------------------------------------------
# XML / Shape Helpers
# ---------------------------------------------------------------------------
def set_slide_bg(slide, color: RGBColor) -> None:
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def disable_shadow(shape) -> None:
    shape.shadow.inherit = False
    sp_pr = shape._element.spPr
    effect_lst = sp_pr.find(qn("a:effectLst"))
    if effect_lst is None:
        effect_lst = OxmlElement("a:effectLst")
        sp_pr.append(effect_lst)
    else:
        for child in list(effect_lst):
            effect_lst.remove(child)


def add_rect(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    fill: RGBColor | None = None,
    line_color: RGBColor | None = None,
    line_pt: float = 0.75,
):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    if fill is not None:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill
    else:
        shape.fill.background()
    if line_color is not None:
        shape.line.color.rgb = line_color
        shape.line.width = Pt(line_pt)
    else:
        shape.line.fill.background()
    disable_shadow(shape)
    return shape


def add_oval(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    fill: RGBColor | None = None,
    line_color: RGBColor | None = None,
    line_pt: float = 0.9,
):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    if fill is not None:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill
    else:
        shape.fill.background()
    if line_color is not None:
        shape.line.color.rgb = line_color
        shape.line.width = Pt(line_pt)
    else:
        shape.line.fill.background()
    disable_shadow(shape)
    return shape


def add_down_triangle(
    slide, x: float, y: float, w: float, h: float, fill: RGBColor
):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ISOSCELES_TRIANGLE, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    shape.rotation = 180
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    shape.line.fill.background()
    disable_shadow(shape)
    return shape


def add_hline(
    slide,
    x: float,
    y: float,
    w: float,
    color: RGBColor = RULE,
    pt: float = 0.75,
    dashed: bool = False,
):
    conn = slide.shapes.add_connector(
        1, Inches(x), Inches(y), Inches(x + w), Inches(y)
    )
    conn.line.color.rgb = color
    conn.line.width = Pt(pt)
    if dashed:
        ln = conn.line._get_or_add_ln()
        prst = OxmlElement("a:prstDash")
        prst.set("val", "dash")
        ln.append(prst)
    disable_shadow(conn)
    return conn


def add_vline(
    slide, x: float, y: float, h: float, color: RGBColor = RULE, pt: float = 0.75
):
    conn = slide.shapes.add_connector(
        1, Inches(x), Inches(y), Inches(x), Inches(y + h)
    )
    conn.line.color.rgb = color
    conn.line.width = Pt(pt)
    disable_shadow(conn)
    return conn


def set_char_spacing(run, spc_hundredths_pt: int) -> None:
    """Set OpenXML character tracking (e.g. 120 = +1.2 pt)."""
    r_pr = run._r.get_or_add_rPr()
    r_pr.set("spc", str(spc_hundredths_pt))


def set_paragraph_spacing(
    p,
    line_spacing: float = 1.2,
    space_before: float = 0,
    space_after: float = 0,
) -> None:
    p.line_spacing = line_spacing
    p.space_before = Pt(space_before)
    p.space_after = Pt(space_after)


def add_text(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    text: str,
    *,
    font: str = FONT_SANS,
    size: float = 12,
    color: RGBColor = INK,
    bold: bool = False,
    italic: bool = False,
    align: PP_ALIGN = PP_ALIGN.LEFT,
    valign: MSO_ANCHOR = MSO_ANCHOR.TOP,
    line_spacing: float = 1.22,
    char_spacing: int | None = None,
):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Pt(0)
    tf.margin_right = Pt(0)
    tf.margin_top = Pt(0)
    tf.margin_bottom = Pt(0)

    lines = text.split("\n")
    for idx, line in enumerate(lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = align
        set_paragraph_spacing(p, line_spacing=line_spacing)
        run = p.add_run()
        run.text = line
        run.font.name = font
        run.font.size = Pt(size)
        run.font.color.rgb = color
        run.font.bold = bold
        run.font.italic = italic
        if char_spacing is not None:
            set_char_spacing(run, char_spacing)
    return tb


def add_rich_paragraphs(
    slide,
    x: float,
    y: float,
    w: float,
    h: float,
    paragraphs: list[dict],
    valign: MSO_ANCHOR = MSO_ANCHOR.TOP,
):
    """Create a textbox with structured multi-run paragraphs."""
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Pt(0)
    tf.margin_right = Pt(0)
    tf.margin_top = Pt(0)
    tf.margin_bottom = Pt(0)

    for idx, pspec in enumerate(paragraphs):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = pspec.get("align", PP_ALIGN.LEFT)
        set_paragraph_spacing(
            p,
            line_spacing=pspec.get("line_spacing", 1.25),
            space_before=pspec.get("space_before", 0),
            space_after=pspec.get("space_after", 0),
        )
        for rspec in pspec["runs"]:
            run = p.add_run()
            run.text = rspec["text"]
            run.font.name = rspec.get("font", FONT_SANS)
            run.font.size = Pt(rspec.get("size", 12))
            run.font.color.rgb = rspec.get("color", INK)
            run.font.bold = rspec.get("bold", False)
            run.font.italic = rspec.get("italic", False)
            if "char_spacing" in rspec:
                set_char_spacing(run, rspec["char_spacing"])
    return tb


def add_notes(slide, notes_text: str) -> None:
    ns = slide.notes_slide
    ns.notes_text_frame.text = notes_text.strip()


def add_image_fit(
    slide,
    path: Path,
    x: float,
    y: float,
    max_w: float,
    max_h: float,
    align: str = "center",
    valign: str = "center",
):
    with Image.open(path) as img:
        iw, ih = img.size
    aspect = iw / ih
    box_aspect = max_w / max_h
    if aspect >= box_aspect:
        w = max_w
        h = w / aspect
    else:
        h = max_h
        w = h * aspect

    if align == "center":
        px = x + (max_w - w) / 2
    elif align == "right":
        px = x + (max_w - w)
    else:
        px = x

    if valign == "center":
        py = y + (max_h - h) / 2
    elif valign == "bottom":
        py = y + (max_h - h)
    else:
        py = y

    return slide.shapes.add_picture(
        str(path), Inches(px), Inches(py), width=Inches(w), height=Inches(h)
    )


def crop_cover_image(
    src_path: Path,
    dst_path: Path,
    target_w_in: float,
    target_h_in: float,
    anchor_x: float = 0.68,
    anchor_y: float = 0.50,
    dpi: int = 240,
) -> None:
    """High-resolution aspect-locked cover crop to prevent distortion."""
    target_ratio = target_w_in / target_h_in
    with Image.open(src_path) as img:
        img = img.convert("RGB")
        iw, ih = img.size
        src_ratio = iw / ih

        if src_ratio > target_ratio:
            crop_h = ih
            crop_w = int(round(ih * target_ratio))
            max_x = iw - crop_w
            left = int(round(max_x * anchor_x))
            top = 0
        else:
            crop_w = iw
            crop_h = int(round(iw / target_ratio))
            max_y = ih - crop_h
            left = 0
            top = int(round(max_y * anchor_y))

        cropped = img.crop((left, top, left + crop_w, top + crop_h))
        out_w = int(round(target_w_in * dpi))
        out_h = int(round(target_h_in * dpi))
        resized = cropped.resize((out_w, out_h), Image.Resampling.LANCZOS)
        resized.save(dst_path, quality=94, optimize=True)


def add_chrome(
    slide,
    eyebrow: str,
    slide_num: int,
    total: int = 5,
    footer_left: str = "",
    footer_right: str = "",
    width: float = CONTENT_W,
) -> None:
    """Consistent editorial running header, counter, and footer."""
    add_text(
        slide,
        MARGIN_X,
        0.52,
        width - 1.2,
        0.26,
        eyebrow,
        font=FONT_SANS,
        size=9,
        color=INK_MUTED,
        bold=True,
        char_spacing=150,
        line_spacing=1.0,
    )
    add_text(
        slide,
        MARGIN_X + width - 1.1,
        0.52,
        1.1,
        0.26,
        f"{slide_num:02d} / {total:02d}",
        font=FONT_SANS,
        size=9,
        color=INK_MUTED,
        bold=True,
        align=PP_ALIGN.RIGHT,
        char_spacing=120,
        line_spacing=1.0,
    )
    add_hline(slide, MARGIN_X, 0.88, width, color=RULE, pt=0.75)
    add_hline(slide, MARGIN_X, 6.84, width, color=RULE, pt=0.75)
    if footer_left:
        add_text(
            slide,
            MARGIN_X,
            6.95,
            width * 0.62,
            0.28,
            footer_left,
            font=FONT_SANS,
            size=8.5,
            color=INK_MUTED,
            line_spacing=1.0,
        )
    if footer_right:
        add_text(
            slide,
            MARGIN_X + width * 0.60,
            6.95,
            width * 0.40,
            0.28,
            footer_right,
            font=FONT_SANS,
            size=8.5,
            color=INK_MUTED,
            align=PP_ALIGN.RIGHT,
            line_spacing=1.0,
        )


# ---------------------------------------------------------------------------
# Slide Builders
# ---------------------------------------------------------------------------
def build_slide_1_intro(prs: Presentation) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)

    # Architectural left spine accent
    add_rect(slide, 0.0, 0.0, 0.14, SLIDE_H, fill=SAGE)

    # Top header & rule
    add_text(
        slide,
        MARGIN_X,
        0.52,
        9.8,
        0.26,
        "CHRISTMAS HACKATHON 2026   ·   e-CONSULTA MEDICAL CLINIC",
        font=FONT_SANS,
        size=9,
        color=INK_MUTED,
        bold=True,
        char_spacing=150,
        line_spacing=1.0,
    )
    add_text(
        slide,
        SLIDE_W - MARGIN_X - 1.1,
        0.52,
        1.1,
        0.26,
        "01 / 05",
        font=FONT_SANS,
        size=9,
        color=INK_MUTED,
        bold=True,
        align=PP_ALIGN.RIGHT,
        char_spacing=120,
        line_spacing=1.0,
    )
    add_hline(slide, MARGIN_X, 0.88, CONTENT_W, color=RULE, pt=0.75)

    # Left hero typography
    add_rect(slide, MARGIN_X, 1.98, 0.56, 0.045, fill=SAGE)
    add_text(
        slide,
        MARGIN_X,
        2.16,
        7.1,
        1.18,
        "Steepy",
        font=FONT_SERIF,
        size=64,
        color=INK,
        bold=True,
        line_spacing=1.02,
    )
    add_text(
        slide,
        MARGIN_X,
        3.40,
        6.85,
        1.08,
        "Cozy daily study & calm rituals that compile\ninto clinician-ready 7-day reports.",
        font=FONT_SERIF,
        size=20.5,
        color=INK_BODY,
        italic=True,
        line_spacing=1.34,
    )
    add_text(
        slide,
        MARGIN_X,
        4.66,
        6.8,
        0.34,
        "FORMAL EVALUATION DECK   ·   BURNOUT-TO-CLINIC CONTINUITY",
        font=FONT_SANS,
        size=9,
        color=SAGE,
        bold=True,
        char_spacing=125,
        line_spacing=1.0,
    )

    # Right transparent watercolor crest
    add_image_fit(
        slide,
        ASSET_CREST,
        8.25,
        1.30,
        4.28,
        4.28,
        align="center",
        valign="center",
    )

    # Bottom metadata strip
    add_hline(slide, MARGIN_X, 5.88, CONTENT_W, color=RULE, pt=0.75)
    add_text(
        slide,
        MARGIN_X,
        6.08,
        4.2,
        0.24,
        "PRESENTED BY",
        font=FONT_SANS,
        size=8.5,
        color=INK_MUTED,
        bold=True,
        char_spacing=140,
        line_spacing=1.0,
    )
    add_text(
        slide,
        MARGIN_X,
        6.34,
        4.4,
        0.36,
        "John Gabriel Gabon",
        font=FONT_SERIF,
        size=14.5,
        color=INK,
        line_spacing=1.1,
    )

    add_vline(slide, 5.55, 6.08, 0.58, color=RULE, pt=0.75)

    add_text(
        slide,
        5.90,
        6.08,
        6.5,
        0.24,
        "PREPARED FOR THE JUDGING PANEL",
        font=FONT_SANS,
        size=8.5,
        color=INK_MUTED,
        bold=True,
        char_spacing=140,
        line_spacing=1.0,
    )
    add_text(
        slide,
        5.90,
        6.34,
        6.6,
        0.36,
        "César   ·   Jasper   ·   Dr. Godino",
        font=FONT_SERIF,
        size=14.5,
        color=INK,
        line_spacing=1.1,
    )

    add_hline(slide, MARGIN_X, 6.88, CONTENT_W, color=RULE, pt=0.75)

    add_notes(
        slide,
        "Good morning to our judging panel — César, Jasper, and Dr. Godino. "
        "I'm John Gabriel Gabon, presenting Steepy for the Christmas Hackathon 2026 "
        "in partnership with e-Consulta Medical Clinic. Over the next three core slides, "
        "I will walk through the adherence gap Steepy addresses, an illustrative user "
        "journey from daily stress to consultation prep, and what we learned from "
        "building the prototype.",
    )


def build_slide_2_concept(prs: Presentation, tmp_dir: Path) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)

    # Full-bleed right artwork panel
    split_x = 7.55
    img_w = SLIDE_W - split_x
    cropped_nook = tmp_dir / "nook-split.jpg"
    crop_cover_image(
        ASSET_NOOK, cropped_nook, img_w, SLIDE_H, anchor_x=0.70, anchor_y=0.50, dpi=240
    )
    slide.shapes.add_picture(
        str(cropped_nook),
        Inches(split_x),
        Inches(0.0),
        width=Inches(img_w),
        height=Inches(SLIDE_H),
    )
    # Crisp hairline seam separating text paper from artwork
    add_vline(slide, split_x, 0.0, SLIDE_H, color=RULE, pt=1.0)

    # Left column chrome (strictly inside left pane)
    left_w = 6.15
    add_chrome(
        slide,
        eyebrow="01  ·  THE CONCEPT",
        slide_num=2,
        footer_left="Steepy  ·  Christmas Hackathon 2026",
        footer_right="e-Consulta Medical Clinic",
        width=left_w,
    )

    # Hero text stack
    add_rect(slide, MARGIN_X, 1.48, 0.50, 0.045, fill=SAGE)
    add_text(
        slide,
        MARGIN_X,
        1.64,
        left_w,
        1.04,
        "Steepy",
        font=FONT_SERIF,
        size=54,
        color=INK,
        bold=True,
        line_spacing=1.02,
    )
    add_text(
        slide,
        MARGIN_X,
        2.74,
        left_w,
        0.96,
        "Daily care rituals users keep — turned into\n15-second summaries clinicians can trust.",
        font=FONT_SERIF,
        size=18.5,
        color=SAGE,
        italic=True,
        line_spacing=1.32,
    )
    add_text(
        slide,
        MARGIN_X,
        3.84,
        left_w,
        0.96,
        "Most health apps feel like stressful chores, causing rapid drop-off. "
        "Steepy pairs a privacy-first 3D café and study workspace with optional health "
        "tracking — compiling check-ins into a clean 7-day e-Consulta Visit Report.",
        font=FONT_SANS,
        size=12.8,
        color=INK_BODY,
        line_spacing=1.42,
    )

    # Evidence strip (3 hairline-separated stat blocks)
    add_hline(slide, MARGIN_X, 5.06, left_w, color=RULE, pt=0.75)

    stats = [
        ("56.0%", "Avg. NCD mHealth\nadherence across 99 apps", "PMID 35612886", INK),
        ("−9.7", "mm Hg systolic drop,\nhome BP + teleconsult", "PMID 43084300 · n=364", SAGE),
        ("15 sec", "Target physician scan\ntime per 7-day report", "1-page PDF & PNG", INK),
    ]
    col_w = 1.90
    gap = 0.225
    for i, (value, label, cite, val_color) in enumerate(stats):
        cx = MARGIN_X + i * (col_w + gap)
        if i > 0:
            add_vline(slide, cx - gap / 2, 5.28, 1.24, color=RULE, pt=0.75)
        if i == 1:
            add_rich_paragraphs(
                slide,
                cx,
                5.26,
                col_w,
                0.50,
                [
                    {
                        "runs": [
                            {
                                "text": value,
                                "font": FONT_SERIF,
                                "size": 25.5,
                                "color": val_color,
                                "bold": True,
                            },
                            {
                                "text": " mm Hg",
                                "font": FONT_SANS,
                                "size": 10,
                                "color": val_color,
                                "bold": True,
                            },
                        ],
                        "line_spacing": 1.0,
                    }
                ],
            )
            label_text = "Systolic drop, home BP\nplus telemedicine review"
        else:
            add_text(
                slide,
                cx,
                5.26,
                col_w,
                0.50,
                value,
                font=FONT_SERIF,
                size=25.5,
                color=val_color,
                bold=True,
                line_spacing=1.0,
            )
            label_text = label

        add_text(
            slide,
            cx,
            5.80,
            col_w,
            0.46,
            label_text,
            font=FONT_SANS,
            size=9.5,
            color=INK_BODY,
            line_spacing=1.26,
        )
        add_text(
            slide,
            cx,
            6.32,
            col_w,
            0.22,
            cite,
            font=FONT_SANS,
            size=8.2,
            color=INK_MUTED,
            bold=True,
            char_spacing=40,
            line_spacing=1.0,
        )

    add_notes(
        slide,
        "The core problem is Day-2 drop-off. A systematic review of 99 chronic-disease "
        "mHealth apps reported only 56.0% average adherence (PMID 35612886), leaving "
        "physicians without structured trend data during short teleconsultations. "
        "Yet a Nov 2026 JAMA Network Open multicenter RCT (n=364, PMID 43084300) showed "
        "home blood pressure monitoring paired with telemedicine review lowered systolic "
        "BP by -9.7 mm Hg versus -5.8 mm Hg in usual care (P=.03). Steepy replaces "
        "sterile forms with a warm daily ritual whose output is a calm, 15-second "
        "scannable 7-day report.",
    )


def build_slide_3_scenario(prs: Presentation) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)

    add_chrome(
        slide,
        eyebrow="02  ·  USER SCENARIO",
        slide_num=3,
        footer_left="Steepy  ·  Zero login wall · 100% on-device storage",
        footer_right="Framework: PGD Pipeline (PMID 35142627)",
    )

    # Headline
    add_text(
        slide,
        MARGIN_X,
        1.14,
        CONTENT_W,
        0.64,
        "Mia prepares for her visit without burnout.",
        font=FONT_SERIF,
        size=32,
        color=INK,
        bold=True,
        line_spacing=1.1,
    )

    # Left column: Quote + Scenario Narrative
    lx = MARGIN_X
    lw = 5.42

    add_rect(slide, lx, 2.18, 0.06, 2.04, fill=SAGE)
    add_text(
        slide,
        lx + 0.28,
        2.16,
        lw - 0.28,
        1.90,
        "“I used to abandon health apps by day two. With Steepy, I brew a cup, take sixty seconds to breathe, and bring one clean page to my consultation.”",
        font=FONT_SERIF,
        size=18,
        color=SAGE,
        italic=True,
        line_spacing=1.36,
    )
    add_text(
        slide,
        lx + 0.28,
        4.04,
        lw - 0.28,
        0.22,
        "ILLUSTRATIVE STUDENT & PATIENT SCENARIO",
        font=FONT_SANS,
        size=8.3,
        color=INK_MUTED,
        bold=True,
        char_spacing=110,
        line_spacing=1.0,
    )

    add_hline(slide, lx, 4.46, lw, color=RULE_LIGHT, pt=0.75)

    add_rich_paragraphs(
        slide,
        lx,
        4.66,
        lw,
        1.86,
        [
            {
                "runs": [
                    {
                        "text": "During a heavy week, Mia opens Steepy to plan her tasks. Her schedule becomes a calm café queue paired with ",
                        "size": 12.2,
                        "color": INK_BODY,
                    },
                    {
                        "text": "60-second cyclic sighing breaks",
                        "size": 12.2,
                        "color": INK,
                        "bold": True,
                    },
                    {
                        "text": " and optional BP, glucose, or medication logs — including offline camera OCR via ",
                        "size": 12.2,
                        "color": INK_BODY,
                    },
                    {
                        "text": "tesseract.js",
                        "size": 11.8,
                        "color": INK,
                        "italic": True,
                    },
                    {"text": ".", "size": 12.2, "color": INK_BODY},
                ],
                "line_spacing": 1.38,
                "space_after": 10,
            },
            {
                "runs": [
                    {
                        "text": "Missed days never erase progress. On visit day, Mia exports a single PDF or Messenger-ready PNG for ",
                        "size": 12.2,
                        "color": INK_BODY,
                    },
                    {
                        "text": "Dr. Godino",
                        "size": 12.2,
                        "color": INK,
                        "bold": True,
                    },
                    {
                        "text": " to scan in seconds.",
                        "size": 12.2,
                        "color": INK_BODY,
                    },
                ],
                "line_spacing": 1.38,
            },
        ],
    )

    # Vertical divider between story and pipeline
    add_vline(slide, 6.53, 2.16, 4.34, color=RULE, pt=0.75)

    # Right column: 3-Stage PGD Flow + Schematic Report Card
    rx = 6.90
    rw = SLIDE_W - MARGIN_X - rx  # 5.683 in

    add_text(
        slide,
        rx,
        2.08,
        rw,
        0.24,
        "3-STAGE PERSON-GENERATED DATA PIPELINE  ·  PMID 35142627",
        font=FONT_SANS,
        size=8.3,
        color=BRONZE,
        bold=True,
        char_spacing=120,
        line_spacing=1.0,
    )

    # Stage 1: Acquisition
    s1_y = 2.40
    add_rect(slide, rx, s1_y, rw, 0.78, fill=SURFACE, line_color=RULE, line_pt=0.75)
    add_rect(slide, rx, s1_y, 0.07, 0.78, fill=SAGE)
    add_text(
        slide,
        rx + 0.24,
        s1_y + 0.13,
        rw - 0.36,
        0.20,
        "01   ACQUISITION",
        font=FONT_SANS,
        size=8.5,
        color=SAGE,
        bold=True,
        char_spacing=110,
        line_spacing=1.0,
    )
    add_text(
        slide,
        rx + 0.24,
        s1_y + 0.35,
        rw - 0.36,
        0.34,
        "Daily brew, 60s breathwork & optional vitals — zero-guilt, on-device capture.",
        font=FONT_SANS,
        size=10.8,
        color=INK,
        line_spacing=1.18,
    )

    add_down_triangle(slide, rx + rw / 2 - 0.09, 3.24, 0.18, 0.12, fill=SAGE)

    # Stage 2: Aggregation
    s2_y = 3.42
    add_rect(slide, rx, s2_y, rw, 0.78, fill=SURFACE, line_color=RULE, line_pt=0.75)
    add_rect(slide, rx, s2_y, 0.07, 0.78, fill=BRONZE)
    add_text(
        slide,
        rx + 0.24,
        s2_y + 0.13,
        rw - 0.36,
        0.20,
        "02   AGGREGATION",
        font=FONT_SANS,
        size=8.5,
        color=BRONZE,
        bold=True,
        char_spacing=110,
        line_spacing=1.0,
    )
    add_text(
        slide,
        rx + 0.24,
        s2_y + 0.35,
        rw - 0.36,
        0.34,
        "7-day averages, AM/PM split, sleep & calm trends, AHA / ADA reference bands.",
        font=FONT_SANS,
        size=10.8,
        color=INK,
        line_spacing=1.18,
    )

    add_down_triangle(slide, rx + rw / 2 - 0.09, 4.26, 0.18, 0.12, fill=SAGE)

    # Stage 3: Consumption — Schematic Mini Report Card
    card_y = 4.44
    card_h = 2.08
    add_rect(
        slide, rx, card_y, rw, card_h, fill=CARD_WHITE, line_color=RULE, line_pt=1.0
    )
    add_rect(slide, rx, card_y, rw, 0.055, fill=SAGE)

    # Card header row
    add_text(
        slide,
        rx + 0.22,
        card_y + 0.15,
        2.5,
        0.18,
        "03   CONSUMPTION",
        font=FONT_SANS,
        size=8.0,
        color=SAGE,
        bold=True,
        char_spacing=110,
        line_spacing=1.0,
    )
    add_text(
        slide,
        rx + rw - 2.35,
        card_y + 0.15,
        2.13,
        0.18,
        "Illustrative report structure",
        font=FONT_SANS,
        size=7.8,
        color=INK_MUTED,
        italic=True,
        align=PP_ALIGN.RIGHT,
        line_spacing=1.0,
    )
    add_text(
        slide,
        rx + 0.22,
        card_y + 0.34,
        rw - 0.44,
        0.26,
        "7-Day e-Consulta Visit Report",
        font=FONT_SERIF,
        size=13,
        color=INK,
        bold=True,
        line_spacing=1.0,
    )
    add_hline(slide, rx + 0.22, card_y + 0.66, rw - 0.44, color=RULE_LIGHT, pt=0.75)

    # Card left half: schematic metric rows
    clx = rx + 0.22
    clw = 2.52
    add_text(
        slide,
        clx,
        card_y + 0.78,
        clw,
        0.18,
        "AM / PM BP SPLIT",
        font=FONT_SANS,
        size=7.5,
        color=INK_MUTED,
        bold=True,
        char_spacing=70,
        line_spacing=1.0,
    )
    # Dual schematic range bars
    add_rect(slide, clx, card_y + 0.99, clw - 0.22, 0.08, fill=SURFACE)
    add_rect(slide, clx, card_y + 0.99, (clw - 0.22) * 0.68, 0.08, fill=SAGE)
    add_rect(slide, clx, card_y + 1.11, clw - 0.22, 0.08, fill=SURFACE)
    add_rect(slide, clx, card_y + 1.11, (clw - 0.22) * 0.56, 0.08, fill=BRONZE_SOFT)

    add_text(
        slide,
        clx,
        card_y + 1.29,
        clw,
        0.18,
        "DAILY CHECK-IN RHYTHM (7D)",
        font=FONT_SANS,
        size=7.5,
        color=INK_MUTED,
        bold=True,
        char_spacing=70,
        line_spacing=1.0,
    )
    # 7 non-punitive check-in dots
    for d in range(7):
        dot_x = clx + d * 0.27
        if d == 3:
            add_oval(slide, dot_x, card_y + 1.50, 0.16, 0.16, fill=CARD_WHITE, line_color=BRONZE, line_pt=1.0)
        else:
            add_oval(slide, dot_x, card_y + 1.50, 0.16, 0.16, fill=SAGE)

    # Inner vertical rule
    add_vline(slide, rx + 2.90, card_y + 0.78, 0.94, color=RULE_LIGHT, pt=0.75)

    # Card right half: schematic 7-day trend bar visual
    crx = rx + 3.08
    crw = rw - 3.30
    add_text(
        slide,
        crx,
        card_y + 0.78,
        crw,
        0.18,
        "7-DAY TREND & REFERENCE BAND",
        font=FONT_SANS,
        size=7.5,
        color=INK_MUTED,
        bold=True,
        char_spacing=70,
        line_spacing=1.0,
    )
    chart_base_y = card_y + 1.66
    chart_top_y = card_y + 1.00
    chart_h = chart_base_y - chart_top_y
    # Subtle reference band
    add_rect(slide, crx, chart_top_y + 0.18, crw - 0.10, 0.24, fill=SAGE_SOFT)
    add_hline(slide, crx, chart_top_y + 0.18, crw - 0.10, color=SAGE_BAR, pt=0.6, dashed=True)
    # Baseline
    add_hline(slide, crx, chart_base_y, crw - 0.10, color=RULE, pt=0.75)
    # 7 schematic trend bars (pure visual cadence, no fake patient values)
    bar_heights = [0.56, 0.70, 0.62, 0.48, 0.54, 0.44, 0.40]
    bw = 0.19
    bgap = (crw - 0.10 - 7 * bw) / 6
    for i, frac in enumerate(bar_heights):
        bh = chart_h * frac
        bx = crx + i * (bw + bgap)
        bcolor = SAGE if i >= 4 else BRONZE_SOFT
        add_rect(slide, bx, chart_base_y - bh, bw, bh, fill=bcolor)

    # Bottom export strip inside report card
    add_hline(slide, rx + 0.22, card_y + 1.77, rw - 0.44, color=RULE_LIGHT, pt=0.75)
    add_text(
        slide,
        rx + 0.22,
        card_y + 1.84,
        rw - 0.44,
        0.18,
        "EXPORT   ·   1-Page PDF   ·   Messenger / Viber PNG   ·   JSON Backup",
        font=FONT_SANS,
        size=7.9,
        color=INK_MUTED,
        bold=True,
        char_spacing=55,
        line_spacing=1.0,
    )

    add_notes(
        slide,
        "Modeled directly on the three-stage Person-Generated Data pipeline (PMID 35142627): "
        "First, Acquisition happens inside a warm, non-punitive routine where Mia logs "
        "her day, takes a 60-second cyclic sighing break, or scans a monitor photo offline "
        "with tesseract.js. Second, Aggregation organizes a week of raw entries into AM/PM "
        "splits, averages, and AHA/ADA reference bands. Third, Consumption switches out of "
        "the cozy café into a crisp 1-page e-Consulta Visit Report ready for PDF or "
        "Messenger/Viber export. Note that the mini report card is an illustrative layout "
        "showing structure rather than fabricated patient data.",
    )


def build_slide_4_learning(prs: Presentation) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)

    add_chrome(
        slide,
        eyebrow="03  ·  PROTOTYPE LEARNING & NEXT STEP",
        slide_num=4,
        footer_left="Steepy  ·  Evidence-backed prototype",
        footer_right="10 open-access PubMed PDFs in research/",
    )

    # Headline
    add_text(
        slide,
        MARGIN_X,
        1.14,
        CONTENT_W,
        0.64,
        "What we learned from building the prototype.",
        font=FONT_SERIF,
        size=32,
        color=INK,
        bold=True,
        line_spacing=1.1,
    )

    # Key Insight callout band (focal hierarchy matching AskList Slide 3)
    band_y = 1.98
    band_h = 1.38
    add_rect(slide, MARGIN_X, band_y, CONTENT_W, band_h, fill=SAGE_SOFT)
    add_rect(slide, MARGIN_X, band_y, 0.08, band_h, fill=SAGE)
    add_text(
        slide,
        MARGIN_X + 0.34,
        band_y + 0.22,
        CONTENT_W - 0.68,
        0.22,
        "KEY INSIGHT",
        font=FONT_SANS,
        size=8.5,
        color=SAGE,
        bold=True,
        char_spacing=140,
        line_spacing=1.0,
    )
    add_text(
        slide,
        MARGIN_X + 0.34,
        band_y + 0.50,
        CONTENT_W - 0.72,
        0.74,
        "Non-punitive pacing keeps daily capture calm — and separating Cozy Mode\nfrom Clinical Report Mode lets one tool serve both user and physician.",
        font=FONT_SERIF,
        size=19,
        color=SAGE,
        bold=True,
        line_spacing=1.30,
    )

    # Three symmetrical editorial columns
    cols = [
        (
            "PROTOTYPE REALITY",
            "Built & running today",
            INK,
            [
                "Local-first React 19 + Three.js café & cutaway hotel — zero login wall or ads.",
                "Non-punitive Calm meter, 60s breathwork rituals, and offline PDF study quizzes.",
                "Offline camera OCR (tesseract.js) with 1-tap PDF, PNG, and JSON exports.",
            ],
        ),
        (
            "EVIDENCE BASE",
            "Peer-reviewed anchors",
            BRONZE,
            [
                "Co-design favors positive, non-punitive feedback without loss (PMID 30552080).",
                "3-stage PGD pipeline structures patient-to-clinician data (PMID 35142627).",
                "Home BP + teleconsult RCT lowered systolic BP by −9.7 mm Hg (PMID 43084300).",
            ],
        ),
        (
            "NEXT VALIDATION",
            "Proposed mock-visit pilot",
            SAGE,
            [
                "Compare Steepy vs. a plain logging form over a 7-day student & patient cohort.",
                "Measure day-7 completion rate, perceived stress, and pre-visit clarity.",
                "Test physician scan time and clinical usefulness in a mock consult with Dr. Godino.",
            ],
        ),
    ]

    col_w = 3.66
    gap = 0.426
    col_top = 3.74
    for i, (tag, heading, accent, bullets) in enumerate(cols):
        cx = MARGIN_X + i * (col_w + gap)
        if i > 0:
            add_vline(slide, cx - gap / 2, col_top, 2.66, color=RULE, pt=0.75)

        add_rect(slide, cx, col_top, 0.46, 0.04, fill=accent)
        add_text(
            slide,
            cx,
            col_top + 0.16,
            col_w,
            0.22,
            tag,
            font=FONT_SANS,
            size=8.6,
            color=accent,
            bold=True,
            char_spacing=130,
            line_spacing=1.0,
        )
        add_text(
            slide,
            cx,
            col_top + 0.42,
            col_w,
            0.38,
            heading,
            font=FONT_SERIF,
            size=16.5,
            color=INK,
            bold=True,
            line_spacing=1.15,
        )

        # Clean bullet list using thin typographic dash markers
        by = col_top + 0.94
        for bullet in bullets:
            add_text(
                slide,
                cx,
                by,
                0.20,
                0.48,
                "—",
                font=FONT_SANS,
                size=11.5,
                color=accent,
                bold=True,
                line_spacing=1.34,
            )
            add_text(
                slide,
                cx + 0.22,
                by,
                col_w - 0.22,
                0.56,
                bullet,
                font=FONT_SANS,
                size=11.5,
                color=INK_BODY,
                line_spacing=1.32,
            )
            by += 0.62

    add_notes(
        slide,
        "Building the working prototype taught us one structural lesson: you cannot "
        "design one screen to please both an anxious student at midnight and a busy "
        "physician in a clinic. Separating Cozy Mode from Clinical Report Mode resolves "
        "that tension cleanly. Our design choices align with peer-reviewed literature, "
        "and we have not yet claimed clinical outcomes for Steepy itself. The right next "
        "step is a small comparative mock-visit pilot — Steepy versus a plain logging "
        "form — measuring day-7 completion, stress, and clinician scan time with Dr. Godino.",
    )


def build_slide_5_outro(prs: Presentation) -> None:
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide, BG)

    # Matching left sage spine
    add_rect(slide, 0.0, 0.0, 0.14, SLIDE_H, fill=SAGE)

    # Top running header
    add_text(
        slide,
        MARGIN_X,
        0.52,
        6.0,
        0.26,
        "04  ·  CLOSING",
        font=FONT_SANS,
        size=9,
        color=INK_MUTED,
        bold=True,
        char_spacing=150,
        line_spacing=1.0,
    )
    add_text(
        slide,
        SLIDE_W - MARGIN_X - 1.1,
        0.52,
        1.1,
        0.26,
        "05 / 05",
        font=FONT_SANS,
        size=9,
        color=INK_MUTED,
        bold=True,
        align=PP_ALIGN.RIGHT,
        char_spacing=120,
        line_spacing=1.0,
    )
    add_hline(slide, MARGIN_X, 0.88, CONTENT_W, color=RULE, pt=0.75)

    # Centered crest & closing headline
    add_image_fit(
        slide,
        ASSET_CREST,
        SLIDE_W / 2 - 1.05,
        1.16,
        2.10,
        2.10,
        align="center",
        valign="center",
    )
    add_text(
        slide,
        MARGIN_X,
        3.40,
        CONTENT_W,
        0.82,
        "Thank you. Questions welcome.",
        font=FONT_SERIF,
        size=44,
        color=INK,
        bold=True,
        align=PP_ALIGN.CENTER,
        line_spacing=1.06,
    )
    add_text(
        slide,
        MARGIN_X + 1.0,
        4.26,
        CONTENT_W - 2.0,
        0.48,
        "César, Jasper, and Dr. Godino — thank you for your time and thoughtful review.",
        font=FONT_SERIF,
        size=16,
        color=INK_BODY,
        italic=True,
        align=PP_ALIGN.CENTER,
        line_spacing=1.25,
    )

    # Clean 3-column reference strip
    strip_top = 5.06
    strip_bot = 6.08
    add_hline(slide, MARGIN_X, strip_top, CONTENT_W, color=RULE, pt=0.75)
    add_hline(slide, MARGIN_X, strip_bot, CONTENT_W, color=RULE, pt=0.75)

    refs = [
        ("LIVE PROTOTYPE", "steepy.gabonjohngabriel.workers.dev"),
        ("SOURCE REPOSITORY", "github.com/gabonjohngabriel/steepy"),
        ("EVIDENCE CORPUS", "research/ (10 PubMed OA PDFs)"),
    ]
    cw = CONTENT_W / 3
    for i, (label, val) in enumerate(refs):
        cx = MARGIN_X + i * cw
        if i > 0:
            add_vline(slide, cx, strip_top + 0.16, 0.70, color=RULE, pt=0.75)
        add_text(
            slide,
            cx + 0.12,
            strip_top + 0.24,
            cw - 0.24,
            0.22,
            label,
            font=FONT_SANS,
            size=8.4,
            color=SAGE,
            bold=True,
            align=PP_ALIGN.CENTER,
            char_spacing=130,
            line_spacing=1.0,
        )
        add_text(
            slide,
            cx + 0.12,
            strip_top + 0.50,
            cw - 0.24,
            0.34,
            val,
            font=FONT_SANS,
            size=11.2,
            color=INK,
            align=PP_ALIGN.CENTER,
            line_spacing=1.15,
        )

    # Wellness disclaimer
    add_text(
        slide,
        MARGIN_X + 0.9,
        6.26,
        CONTENT_W - 1.8,
        0.44,
        "Steepy’s wellness and health journaling tools support personal reflection and licensed medical-professional reference only — not a medical diagnosis or substitute for clinical care.",
        font=FONT_SANS,
        size=9,
        color=INK_MUTED,
        align=PP_ALIGN.CENTER,
        line_spacing=1.28,
    )

    add_hline(slide, MARGIN_X, 6.84, CONTENT_W, color=RULE, pt=0.75)
    add_text(
        slide,
        MARGIN_X,
        6.95,
        CONTENT_W,
        0.26,
        "John Gabriel Gabon   ·   Christmas Hackathon 2026   ·   e-Consulta Medical Clinic",
        font=FONT_SANS,
        size=8.6,
        color=INK_MUTED,
        align=PP_ALIGN.CENTER,
        char_spacing=60,
        line_spacing=1.0,
    )

    add_notes(
        slide,
        "Thank you again, César, Jasper, and Dr. Godino. The live prototype, full source "
        "repository, and all 10 open-access PubMed PDFs supporting our evidence table are "
        "linked above. I'm happy to walk through a live demo or answer any questions on "
        "architecture, safety boundaries, or our proposed validation study.",
    )


def main() -> None:
    for asset in (ASSET_CREST, ASSET_NOOK):
        if not asset.exists():
            raise FileNotFoundError(f"Missing required asset: {asset}")

    OUTPUT_PPTX.parent.mkdir(parents=True, exist_ok=True)

    prs = Presentation()
    prs.slide_width = Inches(SLIDE_W)
    prs.slide_height = Inches(SLIDE_H)
    prs.core_properties.title = "Steepy — Formal Hackathon Pitch Deck"
    prs.core_properties.subject = (
        "Christmas Hackathon 2026 · e-Consulta Medical Clinic"
    )
    prs.core_properties.author = "John Gabriel Gabon"

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        build_slide_1_intro(prs)
        build_slide_2_concept(prs, tmp_dir)
        build_slide_3_scenario(prs)
        build_slide_4_learning(prs)
        build_slide_5_outro(prs)

        prs.save(str(OUTPUT_PPTX))

    print(f"Saved: {OUTPUT_PPTX} ({len(prs.slides)} slides)")


if __name__ == "__main__":
    main()
