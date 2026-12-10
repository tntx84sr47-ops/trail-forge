# V11c.3 indexed market kit

Generated from V11c.2 commit 507085da67d378bbe1c979c41f1e86f7d4e9453a. Exact per-corner attribute bytes are retained for projected primitives; refined primitives reuse unchanged accessor bytes. Removes unused source views, indexes duplicate full attribute tuples (including UV and tangent), and splits output at view boundaries. The 215 node transforms and triangle count are retained. New material URIs point to the original full kit. No UV seam or grain orientation changes yet; no native import, visual comparison, device memory or performance claim.

Metrics: {"checks":408255,"nodes":215,"meshes":46,"triangles":9596,"uniqueCorners":11811,"projectedVerticesBefore":5655,"projectedVerticesAfter":2304,"geometryBefore":514198,"geometryAfter":243240,"accessorsBefore":464,"accessorsAfter":289,"bufferSizes":[119964,119868,3408]}

Next: material-specific cylindrical wood UV charts, cap/endgrain treatment, and native matched render. Preserve UV seams where physically needed; do not weld across incompatible tangent frames. No merge or deployment.
