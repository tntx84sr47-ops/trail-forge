# G5 decisions
- Current accessible main is eb3b36a…; G2/G4 integration documents are not yet present remotely. Use existing fauna API, optional scene hooks.
- Story document not located in accessible repo/library; all attack radii in manifest are provisional visual defaults, not source-of-truth values.
- Procedural vertex-coloured geometry instead of GLBs: no texture upload, zero bones, cached shape, instancing per creature ID, shader motion and dissolve. Existing wolf/boar/bird reused where their geometry fits budget; otherwise fallback shape. No gunpowder or firearms; arsonist has resin barrel/torch.
- Family and Hardcore share a single geometry with mode attribute. Draw-call budget is one per visible ID, not a guarantee of <=12 for 20 distinct IDs. Swarms also instanced per ID. Full mixed-type budget requires further batching or population caps in B1.
- No invented sound IDs until A3 is actually implemented. No story gameplay hooks changed.
