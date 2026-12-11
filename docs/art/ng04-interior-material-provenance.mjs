// Apply after original provenance edits. Last tag is entry variants only.
export const interiorTags=[
  [
    "const sc=srgb(shutter);",
    "const sc=surface(srgb(shutter),0);"
  ],
  [
    "t.box(double?.05:w/2-.12,h*.5,-.085,.05,.05,.04,[.75,.6,.2]);",
    "t.box(double?.05:w/2-.12,h*.5,-.085,.05,.05,.04,surface([.75,.6,.2],4));"
  ],
  [
    "cloth=srgb(0x9f8c61),linen=srgb(0xd4c4a5)",
    "cloth=surface(srgb(0x9f8c61),5),linen=surface(srgb(0xd4c4a5),5)"
  ],
  [
    "clay=srgb(0x9c6747)",
    "clay=surface(srgb(0x9c6747),6)"
  ],
  [
    "box(0,floor+.006,.10,.78,.012,1.14,cloth);",
    "box(0,floor+.006,.10,.78,.012,1.14,surface([...cloth],7));"
  ],
  [
    "shade(cloth,.82+(i%3)*.09)",
    "shade(surface([...cloth],7),.82+(i%3)*.09)"
  ],
  [
    "q.box(-lw+.09,h*.5,.065,.05,.05,.04,[.75,.6,.2]);",
    "q.box(-lw+.09,h*.5,.065,.05,.05,.04,surface([.75,.6,.2],4));"
  ]
];
