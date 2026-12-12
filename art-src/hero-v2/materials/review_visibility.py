"""Fail closed before H04 beauty review when body or garment is render-hidden."""


def render_visible_in_layer(obj, view_layer):
    """Check camera visibility and at least one unblocked collection path.

    Viewport-only hide flags are deliberately ignored. This is a render
    configuration check, not evidence of silhouette, occlusion or coverage.
    """
    if (obj is None or obj.hide_render or not getattr(obj, "visible_camera", True)
            or not getattr(view_layer, "use", True)
            or view_layer.objects.get(obj.name) != obj):
        return False

    def visit(layer):
        collection = layer.collection
        if (layer.exclude or collection.hide_render
                or getattr(layer, "holdout", False)
                or getattr(layer, "indirect_only", False)):
            return False
        if collection.objects.get(obj.name) == obj:
            return True
        return any(visit(child) for child in layer.children)

    return visit(view_layer.layer_collection)


def require_render_visible(obj, view_layer, role):
    if not render_visible_in_layer(obj, view_layer):
        raise RuntimeError("not camera-render-visible in active view layer: " + role)
