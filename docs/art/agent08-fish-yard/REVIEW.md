# Agent 08 — working coastal courtyard, composition A

Base: 4b19884819d889bf1856834a5c7cb56f0ac2794c. Parent #375; #1056/#181 historical migration gated. Independent from shrine review 0e4c3981. No existing source modified.

## Art intent
A working place, not a scenic empty beach. Start with a low wet sorting area; framed inland reveal at the north gate; roofs of deliberately unequal height flank the low processing vats. A secondary diagonal view from the west gives the player the choice of work routes. Workshop, store, yard, shade and threshold are distinct silhouettes and materials. Wetness local to work, dry plaster above splash zone; no uniform procedural noise. Human-scale wear around doors, work surfaces and vessel handling. All arrangements/dimensions are invented H3/H4 review choices, not an archaeological plan or dated reconstruction.

## Actual executed checks
The same pure JS audit function stored alongside the layout executed in V8 on the JSON object: 14 parts, 3460 route samples and 1090 sightline samples; no overlap or sampled clearance/sightline errors. Injected blocker detected on both route and sightline. Exact report:

```json
{
  "errors": [],
  "routes": [
    {
      "id": "shore-to-north-gate",
      "samples": 614,
      "minClearance": 1,
      "required": 0.65,
      "bad": 0,
      "nearestPart": ""
    },
    {
      "id": "west-to-east-crossing",
      "samples": 844,
      "minClearance": 1,
      "required": 0.65,
      "bad": 0,
      "nearestPart": ""
    },
    {
      "id": "workshop-delivery",
      "samples": 673,
      "minClearance": 1,
      "required": 0.65,
      "bad": 0,
      "nearestPart": ""
    },
    {
      "id": "store-delivery",
      "samples": 463,
      "minClearance": 1,
      "required": 0.65,
      "bad": 0,
      "nearestPart": ""
    },
    {
      "id": "vat-service",
      "samples": 483,
      "minClearance": 1,
      "required": 0.5,
      "bad": 0,
      "nearestPart": "vat-west-a"
    },
    {
      "id": "sorting-service",
      "samples": 383,
      "minClearance": 1,
      "required": 0.5,
      "bad": 0,
      "nearestPart": ""
    }
  ],
  "views": [
    {
      "id": "shore-reveal",
      "samples": 586,
      "blockers": []
    },
    {
      "id": "cross-yard-reveal",
      "samples": 504,
      "blockers": []
    }
  ],
  "parts": 14
}
```

Reproduce: `node data/art-review/agent08-fish-yard/audit.mjs` (Node wrapper authored, not run in Node here). This is sampled horizontal AABB clearance/point sightline only; not player collision, roof visibility, screenshot, terrain, performance, archaeology or runtime proof. Gates: WORLD pins actual shore and terrain; ART maps existing approved meshes or requests new assets; LEAD controls review hook, capture, build and actual device acceptance. No default placement or economy change. No deployment.

Suggestions (#363): keep shore work paths free of props; first render shore and diagonal fixed cameras at dawn/noon, compare silhouette and readable work staging; check actual swept capsule and interaction reach, then mobile budget. Do not duplicate shrine, BAEL footprint study, marine meshes or NPC work.
