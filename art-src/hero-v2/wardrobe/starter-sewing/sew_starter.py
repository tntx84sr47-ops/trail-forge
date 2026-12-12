"""H08 first starter cloth execution. Blender 5, NOT yet run in this session.
Usage: python sew_starter.py -- POST_REST.blend MAP.json PLACEMENT.json OUT
PLACEMENT is explicit authored world-space panel placement, not the flat cut or raw A-pose.
Lower first; tunic additionally requires the lower weld receipt and OBJ.
Never modifies input blend or exports to runtime.
"""
import hashlib
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

PINS = {
    "lower": ("6cb75ce1f89d06375ac6dfa96095f443c244e7df", "85e32393324d1a6ed3fbcd8b81cc3536c216c783"),
    "tunic": ("caaaef0e49e63245dfebeb376d54fd713e3e81a1", "c95849bed37d38feffa618059965972346326d44"),
}

def require(ok, msg):
    if not ok:
        raise RuntimeError(msg)

def blob(path):
    b = Path(path).read_bytes()
    return hashlib.sha1(("blob " + str(len(b)) + "\0").encode() + b).hexdigest()

def load(path):
    return json.loads(Path(path).read_text())

def obj_read(path):
    v, f = [], []
    for line in Path(path).read_text().splitlines():
        a = line.split()
        if not a:
            continue
        if a[0] == "v":
            v.append(tuple(map(float, a[1:4])))
        elif a[0] == "f":
            q = tuple(int(x.split("/")[0])-1 for x in a[1:])
            require(len(q)==3 and all(0<=i<len(v) for i in q), "invalid lower triangle")
            f.append(q)
    require(len(v)==2719 and len(f)==5280, "lower weld topology")
    return v, f

def make_mesh(name, verts, faces, edges=()):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, edges, faces)
    mesh.update()
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def collision(name, verts, faces):
    ob = make_mesh(name, verts, faces)
    ob.modifiers.new(name+"Collision", "COLLISION")
    ob.collision.thickness_outer = .002
    ob.hide_render = True
    return ob, BVHTree.FromPolygons([Vector(v) for v in verts], faces, all_triangles=True)

def vec3(p):
    return isinstance(p, (list, tuple)) and len(p)==3 and all(math.isfinite(v) for v in p)

# H01 first-review flax approval a68febc0; H08 dark wool G1.16.
# Resolve exact existing maps, not preview pixels or generic skin texture settings.
TEXTILE_PINS = {
    "tunic": [
        [
            "flax-weave-review/basecolor.png",
            "87fac04ba5843595296ac80b02fdddac981f55eb"
        ],
        [
            "flax-weave-review/normal-gl.png",
            "ccdc1fe78b4c1931e367c36800965f8c6e95e155"
        ],
        [
            "flax-weave-review/flax-orm.png",
            "27663cadc1f8c567682013dc4d5a6820310d73ee"
        ]
    ],
    "lower": [
        [
            "starter-textiles-review/dark-wool-basecolor.png",
            "f120cad58da6f313c436e2d4c2e51685e6bba8e5"
        ],
        [
            "starter-textiles-review/dark-wool-normal-gl.png",
            "f5f2936baa9864767b780ca5fceddfde6644b2f3"
        ],
        [
            "starter-textiles-review/dark-wool-orm.png",
            "314fc6a20b3e8ae9516ede61cbf0e6f857ca5596"
        ]
    ]
}
def bind_textile(kind, material_root, mesh, report):
    uv = mesh.uv_layers.get("PhysicalRepeat")
    require(uv is not None, "missing PhysicalRepeat UV")
    require(all(math.isfinite(c) for loop in uv.data for c in loop.uv), "nonfinite physical repeat UV")
    paths = []
    for rel, expected in TEXTILE_PINS[kind]:
        p = (material_root / rel).resolve()
        require(p.is_file() and blob(p)==expected, "textile map missing or pin mismatch: "+rel)
        paths.append(p)
    mat = bpy.data.materials.new("H08_FlaxReview" if kind=="tunic" else "H08_DarkClothReview")
    mat.diffuse_color=(.31,.20,.125,1) if kind=="tunic" else (.15,.10,.075,1)
    mat.use_nodes=True
    tree=mat.node_tree
    tree.nodes.clear()
    uv_node=tree.nodes.new("ShaderNodeUVMap")
    uv_node.uv_map="PhysicalRepeat"
    bsdf=tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value=0.0
    bsdf.inputs["Roughness"].default_value=.84
    out=tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(bsdf.outputs["BSDF"],out.inputs["Surface"])
    images=[]
    roles=("basecolor","normal-gl","orm")
    for i,(role,path) in enumerate(zip(roles,paths)):
        im=bpy.data.images.load(str(path),check_existing=False)
        im.colorspace_settings.name="sRGB" if i==0 else "Non-Color"
        expected_size=512 if kind=="tunic" else 256
        require(tuple(im.size)==(expected_size,expected_size), "textile dimensions: "+role)
        im.pack()
        require(im.packed_file is not None, "textile image not packed: "+role)
        node=tree.nodes.new("ShaderNodeTexImage")
        node.label="H08 "+role
        node.image=im
        node.extension="REPEAT"
        node.interpolation="Linear"
        tree.links.new(uv_node.outputs["UV"],node.inputs["Vector"])
        images.append(node)
    tree.links.new(images[0].outputs["Color"],bsdf.inputs["Base Color"])
    normal=tree.nodes.new("ShaderNodeNormalMap")
    normal.space="TANGENT"
    normal.uv_map="PhysicalRepeat"
    normal.inputs["Strength"].default_value=1.0
    tree.links.new(images[1].outputs["Color"],normal.inputs["Color"])
    tree.links.new(normal.outputs["Normal"],bsdf.inputs["Normal"])
    separate=tree.nodes.new("ShaderNodeSeparateColor")
    separate.mode="RGB"
    tree.links.new(images[2].outputs["Color"],separate.inputs["Color"])
    tree.links.new(separate.outputs["Green"],bsdf.inputs["Roughness"])
    tree.links.new(separate.outputs["Blue"],bsdf.inputs["Metallic"])
    # AO R=1 is intentionally not multiplied into albedo in this Blender review.
    require(all(n.extension=="REPEAT" and n.inputs["Vector"].is_linked for n in images), "textile repeat wiring")
    require(all(bsdf.inputs[k].is_linked for k in ("Base Color","Normal","Roughness","Metallic")), "textile shader wiring")
    report["textile_binding"]={
        "material":mat.name,"uv_map":"PhysicalRepeat","tile_m":.064,
        "normal_convention":"OpenGL +Y tangent, no flip",
        "orm":"R=1 unused in Blender review; G roughness; B metallic",
        "maps":[{"role":role,"path":rel,"blob":sha,"size":list(node.image.size),
                 "colorspace":node.image.colorspace_settings.name,"extension":node.extension,
                 "packed":node.image.packed_file is not None}
                for role,(rel,sha),node in zip(roles,TEXTILE_PINS[kind],images)],
    }
    return mat


def main():
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    require(len(args)==4, "usage: POST_REST.blend MAP.json PLACEMENT.json OUT")
    source, mp, placement, out = map(Path, args)
    d, c = load(mp), load(placement)
    kind = d["kind"]
    require(kind in PINS and blob(mp)==PINS[kind][0] and d["pattern_blob"]==PINS[kind][1], "map pin")
    require(c["schema"]=="h08-post-rest-placement/1" and c["map_blob"]==blob(mp), "placement map mismatch")
    require(c["body_blob"]==blob(source) and c["basis"]=="Blender metres Z up", "placement body/basis mismatch")
    require(c["kind"]==kind and c["rest_stage"]=="H10-reviewed-post-rest", "actual post-rest stage required")
    n = len(d["positions_m"])
    P = c["positions"]
    require(len(P)==n and all(vec3(v) for v in P), "bad authored positions")
    frames = int(c.get("frames",180))
    require(30<=frames<=300, "frame limit")
    require(not out.exists(), "output must be fresh")
    out.mkdir(parents=True)
    report = {"status":"SETUP_STARTED","kind":kind,"source_blob":blob(source),"pattern_blob":d["pattern_blob"],"map_blob":blob(mp),"placement_blob":blob(placement),"frames":frames}
    def record():
        (out/"blender-receipt.json").write_text(json.dumps(report,indent=2)+"\n")
    record()
    try:
        bpy.ops.wm.open_mainfile(filepath=str(source.resolve()))
        body = bpy.data.objects.get(c["body_object"])
        require(body is not None and body.type=="MESH", "body object absent")
        mods = [m for m in body.modifiers if m.type=="ARMATURE" and m.object]
        require(len(mods)==1, "one actual bound body required")
        rig = mods[0].object
        require(all(max(abs(p.matrix_basis[i][j]-(1.0 if i==j else 0.0)) for i in range(4) for j in range(4))<1e-5 for p in rig.pose.bones), "pose not neutral")
        bpy.context.view_layer.update()
        ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        try:
            attr = me.attributes.get("source_id")
            require(attr and attr.domain=="POINT" and attr.data_type=="INT", "canonical source_id missing")
            require(len(me.vertices)==13380 and sorted(a.value for a in attr.data)==list(range(13380)), "wrong canonical body order/coverage")
            me.calc_loop_triangles()
            skin_v = [tuple(ev.matrix_world @ v.co) for v in me.vertices]
            skin_f = [tuple(t.vertices) for t in me.loop_triangles]
            require(len(skin_f)>20000 and all(vec3(v) for v in skin_v), "skin topology")
        finally:
            ev.to_mesh_clear()
        lower = None
        if kind=="tunic":
            lp, lr = Path(c["lower_obj"]), Path(c["lower_receipt"])
            receipt = load(lr)
            require(receipt["status"]=="WELDED_STATIC_REVIEW_ONLY" and receipt["kind"]=="lower", "approved static lower weld input required")
            require(receipt["source_blob"]==blob(source) and receipt["pattern_blob"]==PINS["lower"][1] and receipt["welded_obj_blob"]==blob(lp), "lower source/OBJ pin")
            lower = obj_read(lp)
            report["lower_obj_blob"]=blob(lp)
        # Snapshot into isolated disposable scene. No legacy tee/trunks, extra rig or hot hooks.
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        scene.unit_settings.system="METRIC"
        scene.render.fps=24
        scene.frame_start,scene.frame_end=1,frames
        _, skin_tree=collision("H08_CollisionBody",skin_v,skin_f)
        trees=[("body",skin_tree)]
        if lower:
            _, lower_tree=collision("H08_CollisionLower",*lower)
            trees.append(("lower",lower_tree))
        faces = d["faces"]
        springs = d["sewing"]
        structural = {tuple(sorted(e)) for e in d["structural"]}
        points = [Vector(v) for v in P]
        require(all(((points[b]-points[a]).cross(points[z]-points[a])).length>2e-10 for a,b,z in faces), "degenerate initial panel")
        initial_gaps=[(points[a]-points[b]).length for a,b in springs]
        require(min(initial_gaps)>1e-7 and max(initial_gaps)<.15, "initial sewing gap must be positive and <150mm")
        cloth=make_mesh("H08_"+kind+"_SeparatePanels",P,faces,springs)
        m=cloth.data
        require(len(m.vertices)==n and len(m.polygons)==len(faces), "Blender changed panel topology")
        loose={tuple(sorted(e.vertices)) for e in m.edges if tuple(sorted(e.vertices)) not in structural}
        require(loose=={tuple(sorted(e)) for e in springs}, "loose sewing edge mismatch")
        cloth.shape_key_add(name="Basis",from_mix=False)
        rest=cloth.shape_key_add(name="FlatCutRest",from_mix=False)
        for i,p in enumerate(d["positions_m"]):
            rest.data[i].co=(p[0],0,p[1])
        rest.value=0
        uv=m.uv_layers.new(name="PhysicalRepeat")
        for loop in m.loops:
            a=d["positions_m"][loop.vertex_index]
            uv.data[loop.index].uv=(a[0]/.064,a[1]/.064)
        material_root=Path(c.get("material_root", str(Path(__file__).resolve().parent.parent/"materials")))
        mat=bind_textile(kind,material_root,m,report)
        m.materials.append(mat)
        mod=cloth.modifiers.new("H08_SewAndDrape","CLOTH")
        s=mod.settings
        s.rest_shape_key=rest
        require(s.rest_shape_key==rest,"flat cut rest key not accepted")
        s.use_sewing_springs=True
        s.sewing_force_max=8.0
        s.quality=12
        s.mass=.25
        s.tension_stiffness=25
        s.compression_stiffness=25
        s.shear_stiffness=12
        s.bending_stiffness=.5
        if kind=="lower":
            # Pin interior waist-edge vertices only: allow seam endpoints to meet.
            seam_ids={i for pair in springs for i in pair}
            ids=[i for i in d["waist"] if i not in seam_ids]
            require(len(ids)>=60,"missing waist supports")
            vg=cloth.vertex_groups.new(name="H08_AuthoredGatheredWaist")
            vg.add(ids,1.0,"REPLACE")
            s.vertex_group_mass=vg.name
            report["waist_pin_count"]=len(ids)
        col=mod.collision_settings
        col.use_collision=True
        col.distance_min=.003
        col.use_self_collision=True
        col.self_distance_min=.002
        mod.point_cache.frame_start=1
        mod.point_cache.frame_end=frames
        scene.frame_set(1)
        bpy.ops.wm.save_as_mainfile(filepath=str((out/"sewing-setup.blend").resolve()),compress=True)
        report.update(status="SETUP_SAVED",blender=bpy.app.version_string,skin_triangles=len(skin_f),initial_seam_gap_m=[min(initial_gaps),max(initial_gaps)])
        record()
        for frame in range(1,frames+1):
            scene.frame_set(frame)
            bpy.context.view_layer.update()
        ev=cloth.evaluated_get(bpy.context.evaluated_depsgraph_get())
        em=ev.to_mesh()
        try:
            require(len(em.vertices)==n,"simulation changed vertex IDs")
            Q=[v.co.copy() for v in em.vertices]
        finally:
            ev.to_mesh_clear()
        require(all(vec3(tuple(p)) for p in Q),"nonfinite drape")
        gap=[(Q[a]-Q[b]).length for a,b in springs]
        flat=d["positions_m"]
        ratios=[(Q[a]-Q[b]).length/math.dist(flat[a],flat[b]) for a,b in structural]
        report.update(status="EVALUATED_DRAPE_NOT_WELDED",max_seam_gap_m=max(gap),max_stretch_ratio=max(ratios),min_stretch_ratio=min(ratios))
        # Always retain actual evaluated positions for a failed iteration, clearly labelled.
        stage={"schema":"h08-evaluated-starter-drape/1","pattern_blob":d["pattern_blob"],"source_blob":blob(source),"basis":"Blender metres Z up","positions":[list(p) for p in Q],"faces":faces}
        (out/"evaluated-drape.json").write_text(json.dumps(stage)+"\n")
        record()
        require(max(gap)<=.003 and max(ratios)<=1.35 and min(ratios)>=.45,"seam/stretch gate")
        groups=d["groups"]
        max_spread=max(((Q[a]-Q[b]).length for g in groups for a in g for b in g),default=0)
        require(max_spread<=.003,"seam group spread")
        W=[sum((Q[i] for i in g),Vector((0,0,0)))/len(g) for g in groups]
        old=d["oldToNew"]
        welded=[tuple(old[i] for i in f) for f in faces]
        min_area,min_cos,max_edge_change=math.inf,1.0,0.0
        for f,g in zip(faces,welded):
            a,b,z=[Q[i] for i in f]
            A,B,Z=[W[i] for i in g]
            na,nb=(b-a).cross(z-a),(B-A).cross(Z-A)
            require(na.length>2e-10 and nb.length>2e-10,"degenerate face after seam weld")
            min_area=min(min_area,nb.length/2)
            min_cos=min(min_cos,na.dot(nb)/(na.length*nb.length))
            for i in range(3):
                j=(i+1)%3
                max_edge_change=max(max_edge_change,abs((W[g[i]]-W[g[j]]).length/(Q[f[i]]-Q[f[j]]).length-1))
        require(min_cos>.5 and max_edge_change<=.15,"weld distorts cloth")
        # Vertex + midpoint + centroid nearest-normal sampling; not a continuous collision certificate.
        samples=W+[(W[a]+W[b])/2 for a,b in {tuple(sorted((f[i],f[(i+1)%3]))) for f in welded for i in range(3)}]+[(W[a]+W[b]+W[z])/3 for a,b,z in welded]
        checks={}
        for name,tree in trees:
            ds=[]
            for p in samples:
                loc,norm,idx,dist=tree.find_nearest(p)
                require(loc is not None,"missing collision sample")
                ds.append((p-loc).dot(norm))
            checks[name]={"samples":len(ds),"min_nearest_normal_m":min(ds),"below_minus_2mm":sum(x<-.002 for x in ds)}
        report.update(weld_spread_m=max_spread,min_triangle_area_m2=min_area,min_normal_cosine=min_cos,max_relative_edge_change=max_edge_change,collision_sample_checks=checks)
        record()
        require(all(q["below_minus_2mm"]==0 for q in checks.values()),"possible body/lower penetration")
        result=make_mesh("H08_"+kind+"_WeldedReview",[tuple(v) for v in W],welded)
        result.data.materials.append(mat)
        uv=result.data.uv_layers.new(name="PhysicalRepeat")
        for polygon,original in zip(result.data.polygons,faces):
            for li,i in zip(polygon.loop_indices,original):
                a=flat[i]
                uv.data[li].uv=(a[0]/.064,a[1]/.064)
        cloth.hide_render=True
        cloth.hide_set(True)
        # Compatible with H08 belt fitter; OBJ keeps welded positions and distinct per-corner UV.
        obj=out/"welded-review.obj"
        with obj.open("w") as fp:
            fp.write("# H08 welded review surface; Blender metres Z up; not rigged or collision accepted\n")
            for p in W:
                fp.write("v "+" ".join(f"{x:.9f}" for x in p)+"\n")
            for p in flat:
                fp.write(f"vt {p[0]/.064:.9f} {p[1]/.064:.9f}\n")
            for f,g in zip(faces,welded):
                fp.write("f "+" ".join(f"{v+1}/{i+1}" for i,v in zip(f,g))+"\n")
        bpy.ops.wm.save_as_mainfile(filepath=str((out/"drape-review.blend").resolve()),compress=True)
        report.update(status="WELDED_STATIC_REVIEW_ONLY",welded_obj_blob=blob(obj),welded_vertices=len(W),triangles=len(welded),limitations="Discrete nearest-normal samples only. No exact self/body collision, physical compression, thickness, weights, art or game acceptance. Independent review required.")
        record()
        (out/"weld-receipt.json").write_text(json.dumps(report,indent=2)+"\n")
    except Exception as exc:
        report.update(status="HOLD",error=str(exc))
        record()
        raise

if __name__=="__main__":
    main()
