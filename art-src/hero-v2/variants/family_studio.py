"""H14 family studio framing: use evaluated clothed mesh vertices, not guessed height.
LEAD calls frame_camera on the existing Blender scene. No rendering or asset mutation.
"""
import math

VIEWS = {"front": (0., -1.), "side": (1., 0.), "back": (0., 1.),
         "three-quarter": (math.sqrt(.5), -math.sqrt(.5))}


def project_bounds(points, direction):
    dx, dy = direction
    n = math.hypot(dx, dy)
    if not math.isfinite(n) or n <= 0:
        raise ValueError("nonzero finite horizontal view direction required")
    dx, dy = dx/n, dy/n
    lo, hi = [math.inf]*3, [-math.inf]*3
    for x, y, z in points:
        q = (-dy*x+dx*y, z, dx*x+dy*y)
        if not all(map(math.isfinite, q)):
            raise ValueError("nonfinite evaluated position")
        for i, v in enumerate(q):
            lo[i], hi[i] = min(lo[i], v), max(hi[i], v)
    if not all(map(math.isfinite, lo+hi)):
        raise ValueError("no evaluated character vertices")
    return tuple(v for pair in zip(lo, hi) for v in pair)


def plan(bounds, direction, aspect, margin=.08, common_scale=None):
    u0,u1,z0,z1,d0,d1 = bounds
    dx,dy = direction
    n = math.hypot(dx,dy)
    if not all(map(math.isfinite, (*bounds,aspect,margin,n))) or n <= 0 or aspect <= 0 or not 0 <= margin < .5:
        raise ValueError("invalid frame input")
    if not (u1 > u0 and z1 > z0 and d1 >= d0):
        raise ValueError("invalid bounds")
    dx,dy = dx/n,dy/n
    required = max(u1-u0,(z1-z0)*aspect)/(1-2*margin)
    scale = required if common_scale is None else common_scale
    if not math.isfinite(scale) or scale < required-1e-10:
        raise ValueError("common frame too small")
    u,z,d = (u0+u1)/2,(z0+z1)/2,(d0+d1)/2
    target = (-dy*u+dx*d, dx*u+dy*d, z)
    distance = max(1., 2*scale, d1-d0+1.)
    location = (target[0]+dx*distance,target[1]+dy*distance,target[2])
    return {"target":target,"location":location,"ortho_scale":scale,
            "clip_start":.01,"clip_end":distance+(d1-d0)+2.,
            "margin_x":(1-(u1-u0)/scale)/2,
            "margin_y":(1-(z1-z0)/(scale/aspect))/2}


def evaluated_points(objects, depsgraph):
    # Explicit character render objects only (no studio floor, cameras, sockets).
    for obj in objects:
        if obj.type != "MESH" or obj.hide_render:
            continue
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        if mesh is None:
            raise ValueError("evaluated mesh unavailable")
        try:
            for vertex in mesh.vertices:
                yield tuple(evaluated.matrix_world @ vertex.co)
        finally:
            evaluated.to_mesh_clear()


def frame_camera(camera, objects, scene, depsgraph, view, margin=.08, common_scale=None):
    from mathutils import Vector
    direction = VIEWS[view]
    render = scene.render
    aspect = (render.resolution_x*render.pixel_aspect_x)/(render.resolution_y*render.pixel_aspect_y)
    bounds = project_bounds(evaluated_points(objects,depsgraph), direction)
    f = plan(bounds,direction,aspect,margin,common_scale)
    camera.data.type = "ORTHO"
    camera.data.sensor_fit = "HORIZONTAL"
    camera.data.shift_x = camera.data.shift_y = 0.
    camera.data.ortho_scale = f["ortho_scale"]
    camera.data.clip_start,camera.data.clip_end = f["clip_start"],f["clip_end"]
    camera.location = f["location"]
    camera.rotation_euler = (Vector(f["target"])-camera.location).to_track_quat("-Z","Y").to_euler()
    return f
