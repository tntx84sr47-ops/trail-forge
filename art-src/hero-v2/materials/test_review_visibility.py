import unittest
from types import SimpleNamespace as S
from review_visibility import render_visible_in_layer, require_render_visible


def layer(objects=(), children=(), **flags):
    collection = S(objects={o.name: o for o in objects}, hide_render=flags.pop("collection_hidden", False))
    return S(collection=collection, children=children, exclude=False, **{}) if not flags else S(collection=collection, children=children, **({"exclude": False} | flags))


class Test(unittest.TestCase):
    def setUp(self):
        self.obj = S(name="H_Body", hide_render=False, visible_camera=True)

    def view(self, root, **flags):
        return S(objects={self.obj.name: self.obj}, layer_collection=root, **({"use": True} | flags))

    def test_visible_nested(self):
        self.assertTrue(render_visible_in_layer(self.obj, self.view(layer(children=[layer([self.obj])]))))

    def test_hidden_body(self):
        self.obj.hide_render = True
        with self.assertRaisesRegex(RuntimeError, "H_Body"):
            require_render_visible(self.obj, self.view(layer([self.obj])), "H_Body")

    def test_camera_ray_hidden(self):
        self.obj.visible_camera = False
        self.assertFalse(render_visible_in_layer(self.obj, self.view(layer([self.obj]))))

    def test_excluded_ancestor(self):
        root = layer(children=[layer(children=[layer([self.obj])], exclude=True)])
        self.assertFalse(render_visible_in_layer(self.obj, self.view(root)))

    def test_render_hidden_collection(self):
        self.assertFalse(render_visible_in_layer(self.obj, self.view(layer([self.obj], collection_hidden=True))))

    def test_holdout_indirect(self):
        for flag in ("holdout", "indirect_only"):
            self.assertFalse(render_visible_in_layer(self.obj, self.view(layer([self.obj], **{flag: True}))))

    def test_multiple_links(self):
        root = layer(children=[layer([self.obj], exclude=True), layer([self.obj])])
        self.assertTrue(render_visible_in_layer(self.obj, self.view(root)))

    def test_missing_membership(self):
        v = self.view(layer([self.obj])); v.objects = {}
        self.assertFalse(render_visible_in_layer(self.obj, v))

    def test_disabled_view(self):
        self.assertFalse(render_visible_in_layer(self.obj, self.view(layer([self.obj]), use=False)))

    def test_viewport_flag_not_render_flag(self):
        self.obj.hide_viewport = True
        self.assertTrue(render_visible_in_layer(self.obj, self.view(layer([self.obj]))))


if __name__ == "__main__": unittest.main()
