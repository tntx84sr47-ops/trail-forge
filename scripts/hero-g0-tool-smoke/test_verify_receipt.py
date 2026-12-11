import hashlib,json,struct,tempfile,unittest
from pathlib import Path
from verify_receipt import verify

class ReceiptTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.doc = {'asset':{'version':'2.0'},'skins':[{'joints':[0,1]}],'animations':[{}],'meshes':[{'primitives':[{'attributes':{k:0 for k in ('POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0')},'material':0}]}],'buffers':[{'byteLength':4}],'bufferViews':[{'buffer':0,'byteLength':4}]}
        self.write()
    def tearDown(self): self.temp.cleanup()
    def write(self):
        j=json.dumps(self.doc).encode(); j+=b' '*((-len(j))%4)
        glb=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+4)+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',4,b'BIN\x00')+b'1234'
        files={'proxy.blend':b'BLENDER synthetic fixture','proxy.glb':glb,'roundtrip.png':b'\x89PNG\r\n\x1a\n'+struct.pack('>I4sII',13,b'IHDR',512,512)+b'\x00'*9}
        for name,data in files.items(): (self.root/name).write_bytes(data)
        (self.root/'receipt.json').write_text(json.dumps({'status':'PASS_TOOL_SMOKE_ONLY','renderer':'Cycles CPU','blender':'SYNTHETIC_TEST_ONLY','files':{n:{'bytes':len(d),'sha256':hashlib.sha256(d).hexdigest()} for n,d in files.items()}}))
    def test_structure(self): self.assertEqual(verify(self.root)['status'],'PASS_RECEIPT_STRUCTURE_ONLY')
    def test_tamper(self):
        (self.root/'proxy.glb').write_bytes(b'tampered')
        with self.assertRaisesRegex(ValueError,'hash/size mismatch'): verify(self.root)
    def test_no_skin(self):
        self.doc['skins']=[]; self.write()
        with self.assertRaisesRegex(ValueError,'missing skin'): verify(self.root)
    def test_no_animation(self):
        self.doc['animations']=[]; self.write()
        with self.assertRaisesRegex(ValueError,'missing animation'): verify(self.root)
    def test_outside_buffer(self):
        self.doc['bufferViews'][0]['byteLength']=8; self.write()
        with self.assertRaisesRegex(ValueError,'outside BIN'): verify(self.root)
    def test_missing_uv(self):
        del self.doc['meshes'][0]['primitives'][0]['attributes']['TEXCOORD_0']; self.write()
        with self.assertRaisesRegex(ValueError,'missing skinned'): verify(self.root)

if __name__=='__main__': unittest.main()
