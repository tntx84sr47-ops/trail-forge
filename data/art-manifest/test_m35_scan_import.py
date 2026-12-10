import copy
import hashlib
import tempfile
import unittest
from pathlib import Path
import numpy as np
from PIL import Image
from m35_scan_import import convert, import_scan

class ScanTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.base=np.zeros((512,512,3),dtype=np.float32);self.base[:,1::2]=1
        self.normal=np.broadcast_to(np.array([.5,.8,.9],dtype=np.float32),self.base.shape).copy()
        self.orm=np.zeros_like(self.base);self.orm[:,:,0]=.8;self.orm[:,::2,1]=.2;self.orm[:,1::2,1]=.8
        self.spec={"id":"forest_loam","asset":"forest_floor","sourceUrl":"https://polyhaven.com/a/forest_floor","license":"CC0-1.0","meters":2.1,"normalConvention":"GL","maps":{}}
        for key,arr in zip(("baseColor","normal","orm"),(self.base,self.normal,self.orm)):
            p=self.root/(key+".png");Image.fromarray(np.rint(arr*255).astype(np.uint8)).save(p)
            self.spec["maps"][key]={"file":p.name,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()}
    def test_linear_color_and_roughness(self):
        b,n,o=convert(self.base,self.normal,self.orm,256,"GL")
        np.testing.assert_allclose(b,.735357,atol=1e-5)
        np.testing.assert_allclose(o[:,:,1],np.sqrt(.34),atol=1e-5)
        np.testing.assert_allclose(np.linalg.norm(n*2-1,axis=2),1,atol=1e-6)
    def test_normal_convention(self):
        _,g,_=convert(self.base,self.normal,self.orm,256,"GL")
        _,d,_=convert(self.base,self.normal,self.orm,256,"DX")
        np.testing.assert_allclose(g[:,:,1]+d[:,:,1],1,atol=1e-6)
    def test_import_and_hashes(self):
        out=self.root/"out";m=import_scan(self.spec,self.root,out,256)
        self.assertEqual(m["meters"],2.1)
        for key,item in m["maps"].items():
            p=out/item["file"];self.assertEqual(hashlib.sha256(p.read_bytes()).hexdigest(),item["sha256"])
            with Image.open(p) as im:
                self.assertEqual(im.size,(256,256));self.assertEqual("srgb" in im.info,key=="baseColor")
        with self.assertRaises(FileExistsError): import_scan(self.spec,self.root,out,256)
    def test_reject_bad_hash(self):
        s=copy.deepcopy(self.spec);s["maps"]["normal"]["sha256"]="0"*64
        with self.assertRaisesRegex(ValueError,"hash mismatch"): import_scan(s,self.root,self.root/"bad",256)
    def test_reject_path_escape(self):
        s=copy.deepcopy(self.spec);s["maps"]["normal"]["file"]="../outside.png"
        with self.assertRaisesRegex(ValueError,"escapes"): import_scan(s,self.root,self.root/"bad",256)
    def test_reject_license(self):
        s=copy.deepcopy(self.spec);s["license"]="unknown"
        with self.assertRaisesRegex(ValueError,"license"): import_scan(s,self.root,self.root/"bad",256)
    def test_reject_metal_and_upsample(self):
        o=self.orm.copy();o[:,:,2]=.2
        with self.assertRaisesRegex(ValueError,"metallic"): convert(self.base,self.normal,o,256,"GL")
        with self.assertRaisesRegex(ValueError,"upsample"): convert(self.base,self.normal,self.orm,1024,"GL")

if __name__=="__main__": unittest.main()
