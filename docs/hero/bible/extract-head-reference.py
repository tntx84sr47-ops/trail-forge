"""Reproduce the four unscaled head reference crops from the approved concept."""
import hashlib
import sys
from pathlib import Path
from PIL import Image, ImageChops

SOURCE_SHA = 'c68463b02a6b9a0c43a51b5a932f21f920292797716506c277c2ee723b159b51'

def main(source, destination):
    source = Path(source)
    destination = Path(destination)
    if hashlib.sha256(source.read_bytes()).hexdigest() != SOURCE_SHA:
        raise ValueError('Wrong original concept bytes')
    if destination.exists():
        raise FileExistsError(destination)
    with Image.open(source) as raw:
        im = raw.convert('RGB')
    if im.size != (1536, 1024):
        raise ValueError('Wrong image dimensions')
    strip = Image.new('RGB', (576, 144))
    for i, x in enumerate((197, 514, 843, 1217)):
        crop = im.crop((x, 64, x+144, 208))
        strip.paste(crop, (i*144, 0))
        if ImageChops.difference(crop, strip.crop((i*144, 0, (i+1)*144, 144))).getbbox():
            raise ValueError('Pixel mismatch')
    strip.save(destination, format='PNG')
    with Image.open(destination) as saved:
        if ImageChops.difference(saved.convert('RGB'), strip).getbbox():
            raise ValueError('PNG roundtrip mismatch')
    print('PASS: 4 native-resolution crops, exact RGB pixel roundtrip')

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('usage: python extract-head-reference.py ORIGINAL.png NEW_OUTPUT.png')
    main(*sys.argv[1:])
