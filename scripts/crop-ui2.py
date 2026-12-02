"""Trim transparent margins of the stretchable UI frames in client/public/assets/ui2 (idempotent).

9-slice border-image needs the slice offsets to start at the visible edge, so the empty padding
around modal/toast/tooltip/tab/bar frames is removed once; the pictures themselves are unchanged.
"""
import glob
import os
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', 'client', 'public', 'assets', 'ui2')
PATTERNS = ['modal_frame', 'toast_frame', 'tooltip_frame', 'tab_*', 'bar_frame_*', 'bar_fill_*', 'slider_track']

for pat in PATTERNS:
    for path in sorted(glob.glob(os.path.join(ROOT, pat + '.png'))):
        im = Image.open(path).convert('RGBA')
        alpha = im.getchannel('A').point(lambda v: 255 if v > 12 else 0)
        box = alpha.getbbox()
        if not box or box == (0, 0, im.width, im.height):
            continue
        im.crop(box).save(path, optimize=True)
        print(os.path.basename(path), im.size, '->', (box[2] - box[0], box[3] - box[1]), file=sys.stderr)
