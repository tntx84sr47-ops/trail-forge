import unittest
from types import SimpleNamespace as S
from unittest.mock import patch
import starter_uv as m

OBJ = b"vt 0 0\nvt 1 0\nvt 1 1\nvt 0 1\ng body\nf 1/1 2/2 3/3 4/4\n"

def fixture(order=(0,1,2,3), change_uv=False, missing_ids=False):
    uv = S(data=[S(uv=x) for x in [(0,0),(1,0),(1,1),(0,.9 if change_uv else 1)]])
    attrs = {} if missing_ids else {"source_id":S(domain="POINT",data_type="INT",data=[S(value=i) for i in range(4)])}
    mesh = S(attributes=attrs, loops=[S(vertex_index=i) for i in range(4)], polygons=[S(material_index=0,loop_indices=order)])
    return mesh, uv

class Test(unittest.TestCase):
    def test_rotation(self):
        for order in [(0,1,2,3),(1,2,3,0),(2,3,0,1),(3,0,1,2)]:
            mesh,uv=fixture(order)
            self.assertEqual(m.source_faces(OBJ), m.mesh_faces(mesh,0,uv))
    def test_reversed(self):
        mesh,uv=fixture((0,3,2,1)); self.assertNotEqual(m.source_faces(OBJ),m.mesh_faces(mesh,0,uv))
    def test_uv_changed(self):
        mesh,uv=fixture(change_uv=True); self.assertNotEqual(m.source_faces(OBJ),m.mesh_faces(mesh,0,uv))
    def test_missing_id(self):
        mesh,uv=fixture(missing_ids=True)
        with self.assertRaises(ValueError): m.mesh_faces(mesh,0,uv)
    def test_wrong_base(self):
        mesh,uv=fixture()
        with self.assertRaisesRegex(ValueError,"wrong CC0"): m.verify_source_uv(OBJ,mesh,0,uv)
    def test_quad_only(self):
        mesh,uv=fixture((0,1,2))
        with self.assertRaises(ValueError): m.mesh_faces(mesh,0,uv)
    def test_source_uv_full_count(self):
        data=OBJ+b"f 1/1 2/2 3/3 4/4\n"*13377;mesh,uv=fixture();mesh.polygons*=13378
        with patch.object(m,"BASE",m.git_blob(data)):
            self.assertEqual(m.verify_source_uv(data,mesh,0,uv),13378)
            mesh.polygons.pop()
            with self.assertRaisesRegex(ValueError,"missing=1"): m.verify_source_uv(data,mesh,0,uv)
    def test_height_gate(self):
        maps={role:role.encode() for role in m.LOCKED_MAPS}; pins={k:m.git_blob(v) for k,v in maps.items()}
        manifest=dict(status="LOCKED_STARTER_HEIGHT_REVIEW",reviewKind="starter-review",recipeCommit=m.RECIPE,inputLock=m.LOCK,tier="medium",heightEncoding="linear:-0.08mm:+0.08mm",maps=maps)
        with patch.object(m,"LOCKED_MAPS",pins):
            m.validate_height_review(manifest,maps)
            for key,value in [("tier","high"),("inputLock","wrong"),("normalConvention","MikkTSpace,+Y"),("status","AUTHORED_FOR_REVIEW")]:
                with self.assertRaises(ValueError): m.validate_height_review(dict(manifest,**{key:value}),maps)
            with self.assertRaisesRegex(ValueError,"locked map mismatch"): m.validate_height_review(manifest,dict(maps,height=b"bad"))

if __name__=="__main__": unittest.main()
