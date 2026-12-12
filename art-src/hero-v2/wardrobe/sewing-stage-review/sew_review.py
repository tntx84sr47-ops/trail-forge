"""H08 Blender 5 sewing REVIEW. Exact G1 adult source only; no runtime export.
Run using LEAD's bpy environment: python sew_review.py -- SOURCE.glb sewing-start.json OUT [frames].
This is unexecuted in ChatGPT; fail closed and retain negative receipt. No final art claim.
"""
import hashlib, json, math, sys
from pathlib import Path
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def require(condition, message):
    if not condition:
        raise RuntimeError(message)

def blob(path):
    b=path.read_bytes()
    return hashlib.sha1(("blob "+str(len(b))+"\0").encode()+b).hexdigest()

def xyz(p):
    return (p[0],-p[2],p[1])

def mesh_object(name, verts, edges, faces):
    m=bpy.data.meshes.new(name)
    m.from_pydata(verts,edges,faces)
    m.update()
    o=bpy.data.objects.new(name,m)
    bpy.context.scene.collection.objects.link(o)
    return o

def main():
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    require(len(args) in (3,4),"usage: SOURCE.glb sewing-start.json OUT [frames]")
    source,stage,out=map(Path,args[:3])
    frames=int(args[3]) if len(args)==4 else 120
    require(2<=frames<=300,"frames outside review bounds")
    require(blob(source)=="5046fe7cd3d18b9c0b287f7457fefe8bfee4521f","wrong source GLB")
    d=json.loads(stage.read_text())
    require(d["schema"]=="h08-sewing-start/1" and d["receipt"]["pattern_blob"]=="c6294bfc4e7585104c2a432b6bd1cce283c75205","wrong pattern")
    n=len(d["positions"])
    require(n==4090 and len(d["faces"])==7696 and len(d["sewing"])==160,"wrong topology")
    require(all(len(p)==3 and all(math.isfinite(x) for x in p) for p in d["positions"]),"bad positions")
    require(all(len(p)==2 and all(math.isfinite(x) for x in p) for p in d["uv_m"]),"bad rest coords")
    require(len(d["uv_m"])==n and all(len(set(f))==3 and all(isinstance(i,int) and 0<=i<n for i in f) for f in d["faces"]),"bad faces")
    require(all(len(set(e))==2 and all(isinstance(i,int) and 0<=i<n for i in e) for e in d["sewing"]),"bad sewing edges")
    out.mkdir(parents=True,exist_ok=False)
    report={"status":"SETUP_STARTED","source_blob":blob(source),"stage_blob":blob(stage),"frames":frames}
    def save_report():
        (out/"blender-receipt.json").write_text(json.dumps(report,indent=2)+"\n")
    try:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene=bpy.context.scene
        scene.unit_settings.system="METRIC"
        scene.render.fps=24
        scene.frame_start,scene.frame_end=1,frames
        bpy.ops.import_scene.gltf(filepath=str(source.resolve()))
        bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get()
        verts=[]; faces=[]; skin_faces=0; trunks_faces=0
        # Snapshot exact evaluated skin and trunks into collision-only mesh, never modify source.
        for ob in list(scene.objects):
            if ob.type!="MESH": continue
            ev=ob.evaluated_get(dg)
            me=ev.to_mesh()
            try:
                indices={}
                for poly in me.polygons:
                    mat=me.materials[poly.material_index] if poly.material_index<len(me.materials) else None
                    name=mat.name if mat else ""
                    if name not in ("H_Skin","H_Trunks"): continue
                    skin_faces+=int(name=="H_Skin")
                    trunks_faces+=int(name=="H_Trunks")
                    f=[]
                    for i in poly.vertices:
                        if i not in indices:
                            indices[i]=len(verts)
                            verts.append(tuple(ev.matrix_world @ me.vertices[i].co))
                        f.append(indices[i])
                    faces.append(f)
            finally:
                ev.to_mesh_clear()
        require(skin_faces>1000 and trunks_faces>100,"collision source materials not found")
        for ob in list(scene.objects):
            ob.hide_render=True
            ob.hide_set(True)
        body=mesh_object("H08_CollisionSkinAndTrunks",verts,[],faces)
        body.hide_render=True
        body.display_type="WIRE"
        body.modifiers.new("H08_Collision","COLLISION")
        body.collision.thickness_outer=.003
        cloth=mesh_object("H08_SeparatePanels",[xyz(p) for p in d["positions"]],d["sewing"],d["faces"])
        m=cloth.data
        m.calc_loop_triangles()
        require(len(m.vertices)==n and len(m.polygons)==7696,"Blender mesh topology changed")
        # Explicit flat rest lengths prevent the approximate 3D preposition being mistaken for cut dimensions.
        cloth.shape_key_add(name="Basis",from_mix=False)
        rest=cloth.shape_key_add(name="FlatCutRest",from_mix=False)
        for i,p in enumerate(d["uv_m"]): rest.data[i].co=(p[0],0,p[1])
        rest.value=0
        uv=m.uv_layers.new(name="PhysicalRepeat")
        for loop in m.loops:
            p=d["uv_m"][loop.vertex_index]
            uv.data[loop.index].uv=(p[0]/.064,p[1]/.064)
        # Identify true loose edges by polygon membership.
        structural={tuple(sorted((f[i],f[(i+1)%3]))) for f in d["faces"] for i in range(3)}
        loose={tuple(sorted(e.vertices)) for e in m.edges if tuple(sorted(e.vertices)) not in structural}
        require(loose=={tuple(sorted(e)) for e in d["sewing"]},"sewing edge mismatch")
        mat=bpy.data.materials.new("H08_ReviewCloth")
        mat.diffuse_color=(.31,.20,.125,1)
        cloth.data.materials.append(mat)
        mod=cloth.modifiers.new("H08_StitchAndDrape","CLOTH")
        s=mod.settings
        s.rest_shape_key=rest
        require(s.rest_shape_key==rest,"flat rest key not accepted")
        s.use_sewing_springs=True
        s.sewing_force_max=8.0
        s.quality=12
        s.mass=.25
        s.tension_stiffness=25
        s.compression_stiffness=25
        s.shear_stiffness=12
        s.bending_stiffness=.5
        col=mod.collision_settings
        col.use_collision=True
        col.distance_min=.004
        col.use_self_collision=True
        col.self_distance_min=.003
        mod.point_cache.frame_start=1
        mod.point_cache.frame_end=frames
        bpy.ops.object.select_all(action="DESELECT")
        cloth.select_set(True)
        bpy.context.view_layer.objects.active=cloth
        scene.frame_set(1)
        bpy.ops.wm.save_as_mainfile(filepath=str((out/"sewing-setup.blend").resolve()),compress=True)
        report.update(status="SETUP_SAVED",blender=bpy.app.version_string,skin_faces=skin_faces,trunks_faces=trunks_faces,sewing_edges=len(loose))
        save_report()
        for frame in range(1,frames+1):
            scene.frame_set(frame)
            bpy.context.view_layer.update()
        ev=cloth.evaluated_get(bpy.context.evaluated_depsgraph_get())
        em=ev.to_mesh()
        try:
            require(len(em.vertices)==n,"evaluated vertex order changed")
            P=[v.co.copy() for v in em.vertices]
            require(all(math.isfinite(c) for p in P for c in p),"nonfinite sim")
            gap=[(P[a]-P[b]).length for a,b in d["sewing"]]
            flat=d["uv_m"]
            ratio=[(P[a]-P[b]).length/math.dist(flat[a],flat[b]) for a,b in structural]
            area=[((P[b]-P[a]).cross(P[c]-P[a])).length/2 for a,b,c in d["faces"]]
            tree=BVHTree.FromPolygons([Vector(v) for v in verts],faces,all_triangles=False)
            signed=[]
            for p in P:
                q,nrm,idx,dist=tree.find_nearest(p)
                require(q is not None,"collision query failed")
                signed.append((p-q).dot(nrm))
            report.update(status="DRAPE_REVIEW_ONLY",max_seam_gap_m=max(gap),mean_seam_gap_m=sum(gap)/len(gap),
                          max_edge_ratio=max(ratio),min_face_area_m2=min(area),negative_nearest_normal_samples=sum(x<-.002 for x in signed),
                          limitation="nearest-normal sample is not continuous collision; open trunk surface; no rig or art approval")
            save_report()
            # Provisional review thresholds, deliberately not a final clearance certificate.
            require(max(gap)<=.012 and max(ratio)<=1.35 and min(area)>1e-10,"seam/stretch/area gate")
            require(report["negative_nearest_normal_samples"]==0,"possible penetration; inspect before exporting")
            result=mesh_object("H08_DrapeReview",[tuple(p) for p in P],[],d["faces"])
            outuv=result.data.uv_layers.new(name="PhysicalRepeat")
            for l in result.data.loops:
                p=flat[l.vertex_index]
                outuv.data[l.index].uv=(p[0]/.064,p[1]/.064)
            result.data.materials.append(mat)
            cloth.hide_render=True
            cloth.hide_set(True)
            bpy.ops.object.select_all(action="DESELECT")
            result.select_set(True)
            bpy.context.view_layer.objects.active=result
            bpy.ops.wm.save_as_mainfile(filepath=str((out/"drape-review.blend").resolve()),compress=True)
            report["status"]="STATIC_DRAPE_CANDIDATE_NOT_ACCEPTED"
            save_report()
        finally:
            ev.to_mesh_clear()
    except Exception as e:
        report["status"]="HOLD"
        report["error"]=str(e)
        save_report()
        raise
if __name__=="__main__": main()
