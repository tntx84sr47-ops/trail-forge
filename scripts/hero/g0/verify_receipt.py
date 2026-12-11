"""Independent G0 diagnostic receipt verification. Not an art or device gate."""
import hashlib
import json
import struct
import sys
from pathlib import Path

EXPECTED = ('proxy.blend', 'proxy.glb', 'roundtrip.png')


def check(ok, message):
    if not ok:
        raise ValueError(message)


def verify(root):
    root = Path(root)
    receipt = json.loads((root / 'receipt.json').read_text(encoding='utf-8'))
    check(receipt['status'] == 'PASS_TOOL_SMOKE_ONLY', 'unexpected status')
    check(receipt['renderer'] == 'Cycles CPU' and bool(receipt['blender']), 'missing renderer/version')
    check(set(receipt['files']) == set(EXPECTED), 'unexpected receipt files')
    data = {}
    for name in EXPECTED:
        raw = (root / name).read_bytes()
        claimed = receipt['files'][name]
        check(len(raw) == claimed['bytes'] and hashlib.sha256(raw).hexdigest() == claimed['sha256'], name + ': hash/size mismatch')
        data[name] = raw
    # LEAD fix: Blender 5.x writes .blend zstd-compressed (28 b5 2f fd); older builds write the plain 'BLENDER' header
    check(data['proxy.blend'].startswith((b'BLENDER', b'\x28\xb5\x2f\xfd', b'\x1f\x8b')), 'invalid blend signature (neither plain, zstd nor gzip)')
    glb = data['proxy.glb']
    check(len(glb) >= 28, 'truncated GLB')
    magic, version, size = struct.unpack_from('<4sII', glb)
    check(magic == b'glTF' and version == 2 and size == len(glb), 'invalid GLB header')
    chunks = []
    offset = 12
    while offset < len(glb):
        check(offset + 8 <= len(glb), 'truncated chunk header')
        length, kind = struct.unpack_from('<I4s', glb, offset)
        offset += 8
        check(length % 4 == 0 and offset + length <= len(glb), 'invalid chunk size')
        chunks.append((kind, glb[offset:offset + length]))
        offset += length
    check([c[0] for c in chunks] == [b'JSON', b'BIN\x00'], 'expected JSON and BIN chunks')
    doc = json.loads(chunks[0][1].decode('utf-8'))
    check(doc['asset']['version'] == '2.0', 'wrong asset version')
    check(len(doc.get('skins', [])) == 1 and len(doc['skins'][0]['joints']) >= 2, 'missing skin/joints')
    check(bool(doc.get('animations')), 'missing animation')
    primitives = [p for m in doc.get('meshes', []) for p in m['primitives']]
    check(any({'POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0'} <= set(p['attributes']) and 'material' in p for p in primitives), 'missing skinned UV/material primitive')
    check(len(doc.get('buffers', [])) == 1 and 0 < doc['buffers'][0]['byteLength'] <= len(chunks[1][1]), 'invalid binary buffer')
    for view in doc.get('bufferViews', []):
        check(view.get('buffer', 0) == 0 and view.get('byteOffset', 0) >= 0 and view['byteLength'] > 0 and view.get('byteOffset', 0) + view['byteLength'] <= doc['buffers'][0]['byteLength'], 'buffer view outside BIN')
    png = data['roundtrip.png']
    check(png[:8] == b'\x89PNG\r\n\x1a\n' and png[12:16] == b'IHDR' and len(png) >= 33, 'invalid PNG header')
    check(struct.unpack_from('>II', png, 16) == (512, 512), 'unexpected PNG dimensions')
    return {'status': 'PASS_RECEIPT_STRUCTURE_ONLY', 'blender': receipt['blender'], 'files': list(EXPECTED), 'limitations': ['not a full glTF validator', 'PNG header only, inspect image separately', 'does not prove source authenticity or Blender execution', 'not human art, native GPU or device acceptance']}


if __name__ == '__main__':
    try:
        if len(sys.argv) != 2:
            raise ValueError('usage: verify_receipt.py OUTPUT_DIRECTORY')
        print(json.dumps(verify(sys.argv[1]), indent=2))
    except (OSError, ValueError, KeyError, TypeError, struct.error) as e:
        print('FAIL_RECEIPT:', e, file=sys.stderr)
        sys.exit(1)
