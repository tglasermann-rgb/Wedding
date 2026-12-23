# Builds public/fonts/eb-garamond-ampersand.woff2: a one-glyph font (just "&") traced from source.png.
# Usage: pip install fonttools brotli pillow numpy potracer && python3 scripts/ampersand/build.py scripts/ampersand/source.png public/fonts/eb-garamond-ampersand.woff2
import sys
from PIL import Image, ImageFilter
import numpy as np, potrace
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import RecordingPen

src, out = sys.argv[1], sys.argv[2]
S = 10
im = Image.open(src).convert('L')
big = im.resize((im.width * S, im.height * S), Image.LANCZOS).filter(ImageFilter.GaussianBlur(6))
b = np.asarray(big) < 150
m = 4 * S
b[:m, :] = b[-m:, :] = False
b[:, :m] = b[:, -m:] = False
path = potrace.Bitmap(~b).trace(turdsize=200, alphamax=1.0, opticurve=True, opttolerance=0.2)

P = lambda p: (p.x, p.y)
rec = RecordingPen()
for c in path:
    rec.moveTo(P(c.start_point))
    for s in c.segments:
        if s.is_corner:
            rec.lineTo(P(s.c)); rec.lineTo(P(s.end_point))
        else:
            rec.curveTo(P(s.c1), P(s.c2), P(s.end_point))
    rec.closePath()

# Baseline = bottom of the left bowl (lowest ink in the left 40% of the drawing, ignoring the tail which is below/right)
ys, xs = np.nonzero(b)
x0, x1 = xs.min(), xs.max()
top_px, bot_px = ys.min(), ys.max()
# baseline = bottom of the left bowl; the tail below it hangs under the baseline like a descender
base_px = top_px + 0.795 * (bot_px - top_px)
TOP = 700  # font units for the top of the loop (EB Garamond cap height is 650)
k = TOP / (base_px - top_px)
LSB = 50
tx = -x0 * k + LSB
# image y grows down: y_font = (base_px - y) * k
xf = (k, 0, 0, -k, tx, base_px * k)
bp = BoundsPen(None); rec.replay(TransformPen(bp, xf)); print('bounds', bp.bounds, 'k', k)
adv = round(bp.bounds[2] + 30)

pen = T2CharStringPen(adv, None)
rec.replay(TransformPen(pen, xf))
cs = pen.getCharString()
empty = T2CharStringPen(500, None).getCharString()

fb = FontBuilder(1000, isTTF=False)
fb.setupGlyphOrder(['.notdef', 'ampersand'])
fb.setupCharacterMap({0x26: 'ampersand'})
fb.setupCFF('CelebrateAmpersand', {'FullName': 'Celebrate Ampersand'}, {'.notdef': empty, 'ampersand': cs}, {})
fb.setupHorizontalMetrics({'.notdef': (500, 0), 'ampersand': (adv, LSB)})
fb.setupHorizontalHeader(ascent=1007, descent=-298)
fb.setupNameTable({'familyName': 'Celebrate Ampersand', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=1007, sTypoDescender=-298, usWinAscent=1007, usWinDescent=298, sCapHeight=650, sxHeight=400)
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save(out)
print('adv', adv)
