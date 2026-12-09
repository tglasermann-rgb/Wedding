#!/usr/bin/env python3
"""
Niki & Tom's logo: an N and T ligature with an emerald-cut gem where the T crosses the N
(Colombia is the land of emeralds), inside a seal reading "NIKI & TOM · BOGOTÁ · ABRIL · MMXXVII".
Gold on emerald, to match the "Midnight / Emerald" website style.

    pip install fonttools
    python3 scripts/clients/niki-tom-logo.py      # writes public/clients/niki-tom/*.svg

Text is converted to outlines, so the SVGs need no web fonts. PNGs (for emails, which
don't show SVG) come from scripts/clients/render-png.js.
"""

import math, os, tempfile, urllib.request
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FD = os.path.join(tempfile.gettempdir(), "celebrate-fonts") + "/"
_cache = {}
FONT_URLS = {  # Cinzel (SIL Open Font License), from Google Fonts
    "cinzel.ttf": "https://fonts.gstatic.com/s/cinzel/v26/8vIU7ww63mVu7gtR-kwKxNvkNOjw-tbnTYo.ttf",
}

def font(name):
    if not os.path.exists(FD + name):
        os.makedirs(FD, exist_ok=True)
        urllib.request.urlretrieve(FONT_URLS[name], FD + name)
    if name not in _cache:
        _cache[name] = TTFont(FD + name)
    return _cache[name]

def glyph_path(fname, ch, x, y, size, rot=0.0, cx=None, cy=None):
    """Path for one char with baseline origin at (x,y), font-size `size`, rotated by rot (deg) around its origin."""
    f = font(fname); upm = f["head"].unitsPerEm
    gs = f.getGlyphSet(); cmap = f.getBestCmap()
    gname = cmap[ord(ch)]
    s = size / upm
    pen = SVGPathPen(gs)
    a = math.radians(rot)
    # glyph y up -> svg y down
    t = (s*math.cos(a), s*math.sin(a), s*math.sin(a), -s*math.cos(a), x, y)
    gs[gname].draw(TransformPen(pen, t))
    return pen.getCommands(), gs[gname].width * s

def advance(fname, ch, size, tracking=0.0):
    f = font(fname); upm = f["head"].unitsPerEm
    gs = f.getGlyphSet(); g = f.getBestCmap()[ord(ch)]
    return gs[g].width * size / upm + tracking * size

def text_path(fname, text, x, y, size, tracking=0.0, anchor="middle"):
    w = sum(advance(fname, c, size, tracking) for c in text) - tracking*size
    cx = x - (w/2 if anchor == "middle" else w if anchor == "end" else 0)
    out = []
    for c in text:
        if c != " ":
            d, _ = glyph_path(fname, c, cx, y, size)
            out.append(d)
        cx += advance(fname, c, size, tracking)
    return " ".join(out), w

def arc_text(fname, text, cx, cy, r, size, tracking=0.0, center_deg=-90, outside=False):
    """Text along a circle. center_deg: angle (svg, deg, 0=right, -90=top) of the text's middle.
    Top arcs read clockwise; bottom arcs (outside=False with center at +90) read counter-clockwise so they're upright."""
    bottom = math.sin(math.radians(center_deg)) > 0.5
    widths = [advance(fname, c, size, tracking) for c in text]
    total = sum(widths) - tracking*size
    # radius at baseline
    rb = r
    ang_total = total / rb
    out = []
    if not bottom:
        a = math.radians(center_deg) - ang_total/2
        for c, w in zip(text, widths):
            mid = a + (w/2)/rb
            if c != " ":
                # place glyph so its center sits at angle mid, baseline on circle, rotated tangent
                px = cx + rb*math.cos(a); py = cy + rb*math.sin(a)
                rot = math.degrees(a) + 90
                d, _ = glyph_path(fname, c, px, py, size, rot)
                out.append(d)
            a += w/rb
    else:
        # bottom: read left->right means going counter-clockwise (decreasing angle) with glyph tops toward center
        rb2 = r + size*0.72
        ang_total = total / rb2
        a = math.radians(center_deg) + ang_total/2  # baseline further out so caps sit inside at r
        for c, w in zip(text, widths):
            if c != " ":
                px = cx + rb2*math.cos(a); py = cy + rb2*math.sin(a)
                rot = math.degrees(a) - 90
                d, _ = glyph_path(fname, c, px, py, size, rot)
                out.append(d)
            a -= w/rb2
    return " ".join(out)


GOLD = "#D4B36A"; EMERALD = "#0B3B2E"; IVORY = "#F3ECDD"; DEEP = "#062019"

def monogram(gold=GOLD, gem=EMERALD, knock=None):
    """NT ligature in a 240x240 box. The T is the axis: a hairline lintel on top and a stem
    that runs through the N and ends in a point; an emerald-cut gem sits where T crosses N."""
    # N: hairline stems, thick diagonal (Didone contrast)
    top, base = 74, 182
    L0, L1 = 62, 68          # left stem
    R0, R1 = 172, 178        # right stem
    D = 26                   # diagonal width (horizontal)
    parts = []
    # left stem (stops at top where diagonal begins)
    parts.append(f"M{L0} {top} H{L1} V{base} H{L0} Z")
    # left foot serif (hairline slab with bracket)
    parts.append(f"M{L0-14} {base-3} H{L1+14} V{base} H{L0-14} Z")
    # left top: diagonal head merges with stem; small hairline serif to the left
    parts.append(f"M{L0-12} {top} H{L0+D} V{top+3} H{L0-12} Z")
    # diagonal (thick) from top-left to bottom-right
    parts.append(f"M{L0} {top} L{L0+D} {top} L{R1} {base} L{R1-D} {base} Z")
    # right stem
    parts.append(f"M{R0} {top} H{R1} V{base} H{R0} Z")
    # right head serif
    parts.append(f"M{R0-14} {top} H{R1+12} V{top+3} H{R0-14} Z")
    # T lintel (hairline, flared ends) above the N
    ly = 50
    parts.append(f"M46 {ly} H194 V{ly+4} H46 Z")
    # Didone end serifs: hairline drops with a soft bracket
    parts.append(f"M46 {ly} V{ly+20} H48.4 V{ly+11} Q48.4 {ly+4} 55 {ly+4} V{ly} Z")
    parts.append(f"M194 {ly} V{ly+20} H191.6 V{ly+11} Q191.6 {ly+4} 185 {ly+4} V{ly} Z")
    # T stem (medium) from lintel down through N, tapering to a point below baseline
    sx0, sx1 = 114, 126
    parts.append(f"M{sx0} {ly+4} H{sx1} V{base+2} L120 {base+22} L{sx0} {base+2} Z")
    d = " ".join(parts)
    # gem where the stem crosses the diagonal (diagonal centre at x=120)
    # diagonal centre line: from (L0+D/2, top) to (R1-D/2, base)
    x0, x1 = L0 + D/2, R1 - D/2
    gy = top + (120 - x0) / (x1 - x0) * (base - top)
    w, h, c = 15, 21, 6   # half width, half height, corner cut
    oct_ = f"M{120-w+c} {gy-h} H{120+w-c} L{120+w} {gy-h+c} V{gy+h-c} L{120+w-c} {gy+h} H{120-w+c} L{120-w} {gy+h-c} V{gy-h+c} Z"
    inner = f"M{120-w+c+5} {gy-h+6} H{120+w-c-5} L{120+w-5} {gy-h+c+5} V{gy+h-c-5} L{120+w-c-5} {gy+h-6} H{120-w+c+5} L{120-w+5} {gy+h-c-5} V{gy-h+c+5} Z"
    facets = (f"M{120-w+c} {gy-h} L{120-w+c+5} {gy-h+6} M{120+w-c} {gy-h} L{120+w-c-5} {gy-h+6} "
              f"M{120+w} {gy-h+c} L{120+w-5} {gy-h+c+5} M{120+w} {gy+h-c} L{120+w-5} {gy+h-c-5} "
              f"M{120+w-c} {gy+h} L{120+w-c-5} {gy+h-6} M{120-w+c} {gy+h} L{120-w+c+5} {gy+h-6} "
              f"M{120-w} {gy+h-c} L{120-w+5} {gy+h-c-5} M{120-w} {gy-h+c} L{120-w+5} {gy-h+c+5}")
    bg = knock or gem
    g = f'<path d="{d}" fill="{gold}"/>'
    g += f'<path d="{oct_}" fill="{bg}" stroke="{bg}" stroke-width="7" stroke-linejoin="round"/>'
    g += f'<path d="{oct_}" fill="{gem}" stroke="{gold}" stroke-width="1.6" stroke-linejoin="round"/>'
    g += f'<path d="{inner}" fill="none" stroke="{gold}" stroke-width="1"/>'
    g += f'<path d="{facets}" stroke="{gold}" stroke-width=".8"/>'
    return g

def seal(bg=DEEP, gold=GOLD, gem=EMERALD, ring=True, size=600, knock=None):
    S = 600; c = S/2
    g = []
    if bg: g.append(f'<rect width="{S}" height="{S}" fill="{bg}"/>')
    if ring:
        g.append(f'<circle cx="{c}" cy="{c}" r="276" fill="none" stroke="{gold}" stroke-width="2.2"/>')
        g.append(f'<circle cx="{c}" cy="{c}" r="268" fill="none" stroke="{gold}" stroke-width=".8"/>')
        g.append(f'<circle cx="{c}" cy="{c}" r="206" fill="none" stroke="{gold}" stroke-width=".8"/>')
        top = arc_text("cinzel.ttf", "NIKI & TOM", c, c, 224, 30, tracking=0.3, center_deg=-90)
        bot = arc_text("cinzel.ttf", "BOGOTÁ · ABRIL · MMXXVII", c, c, 216, 19, tracking=0.3, center_deg=90)
        g.append(f'<path d="{top}" fill="{gold}"/><path d="{bot}" fill="{gold}"/>')
        # side markers: tiny emerald-cut gems at 180 / 0 degrees
        for ang in (180, 0):
            x = c + 238*math.cos(math.radians(ang)); y = c
            g.append(f'<path d="M{x-4} {y-8} H{x+4} L{x+7} {y-5} V{y+5} L{x+4} {y+8} H{x-4} L{x-7} {y+5} V{y-5} Z" fill="{gold}"/>')
    sc = 1.35 if ring else 2.2
    g.append(f'<g transform="translate({c-120*sc} {c-120*sc+(4 if ring else 0)}) scale({sc})">{monogram(gold, gem, knock=knock or bg or gem)}</g>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{size}" height="{size}">' + "".join(g) + "</svg>"


SITE_BG = "#08201a"   # Midnight / Emerald background
SITE_GOLD = "#cfae66" # Midnight / Emerald accent

if __name__ == "__main__":
    import pathlib
    out = pathlib.Path(__file__).resolve().parents[2] / "public" / "clients" / "niki-tom"
    out.mkdir(parents=True, exist_ok=True)
    files = {
        # transparent, for the website (dark emerald background) and emails
        "seal.svg": seal(bg=None, gold=SITE_GOLD, gem="#12604a", knock=SITE_BG),
        "monogram.svg": seal(bg=None, gold=SITE_GOLD, gem="#12604a", knock=SITE_BG, ring=False),
        # solid backgrounds, for print, social and save-the-dates
        "seal-emerald.svg": seal(bg=SITE_BG, gold=SITE_GOLD, gem="#12604a"),
        "seal-ivory.svg": seal(bg="#f3ecdd", gold="#9a7a3a", gem="#0f4d3a"),
    }
    for name, svg in files.items():
        (out / name).write_text(svg)
        print("wrote", out / name)
    # Then the PNGs:  node scripts/clients/render-png.js public/clients/niki-tom/seal.svg 800
