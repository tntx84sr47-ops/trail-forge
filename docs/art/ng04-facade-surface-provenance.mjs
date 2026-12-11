// Apply facade changes and optional rake patch, then original provenance edits and these two additional tags.
export const facadeTags=[
  [
    "const sc=srgb(shutter);",
    "const sc=surface(srgb(shutter),0);"
  ],
  [
    ".05,.05,.04,[.75,.6,.2]);",
    ".05,.05,.04,surface([.75,.6,.2],4));"
  ]
];
