// Reproduce semantic tagging against original generator source. No file generation.
export const edits=[
  [
    "this.col = [];",
    "this.col = []; this.surface = [];"
  ],
  [
    "this.col.push(...color);",
    "this.col.push(...color); this.surface.push(color.surface ?? -1);"
  ],
  [
    "return [rgb[0] * k, rgb[1] * k, rgb[2] * k];",
    "return Object.assign([rgb[0] * k, rgb[1] * k, rgb[2] * k],{surface:rgb.surface});"
  ],
  [
    "function window_(m, w, h, shutterColor, withShutters = true) {",
    "function surface(rgb,id){return Object.assign(rgb,{surface:id});}\nfor(const k of ['timber','timberLt','door','doorDk','trim'])surface(C[k],0);\nfor(const k of ['stone','stoneDk'])surface(C[k],1);\nsurface(C.iron,4);surface(C.white,0);surface(C.hay,3);\nfor(const rgb of C.shingles)surface(rgb,2);\nfor(const rgb of C.slate)surface(rgb,2);\nfor(const rgb of C.thatch)surface(rgb,3);\nfunction window_(m, w, h, shutterColor, withShutters = true) {"
  ],
  [
    "const sc = srgb(shutterColor);",
    "const sc = surface(srgb(shutterColor),0);"
  ],
  [
    "0.04, [0.75, 0.6, 0.2]);",
    "0.04, surface([0.75, 0.6, 0.2],4));"
  ],
  [
    "0.34, [0.04, 0.04, 0.04]);",
    "0.34, surface([0.04, 0.04, 0.04],1));"
  ]
];
export function capture(src){const cut=src.indexOf("function writeGlb("),b=src.indexOf("const BLD_MATS ="),e=src.indexOf("// ---- Rocks:");const prefix=src.slice(0,cut).replace(/^import .*\n/gm,"").replace(/^const root = .*\n/m,"");const calls=src.slice(b,e).replace(/function bld\(name, model\) \{[\s\S]*?\n\}/,"function bld(name, model) { out[name]=model; }");return new Function("const out={};\n"+prefix+"\n"+calls+"\nreturn out;")();}
export function signature(pos,nor,col){let h=2166136261>>>0,h2=0x9e3779b9;const d=new DataView(new ArrayBuffer(4));for(const arr of [pos,nor,col]){for(const x of arr){d.setFloat32(0,x,true);const v=d.getUint32(0,true);h=Math.imul(h^v,16777619)>>>0;h2=(Math.imul(h2^v,2246822519)+3266489917)>>>0;}h=Math.imul(h^arr.length,16777619)>>>0;h2=Math.imul(h2^arr.length,2246822519)>>>0;}return [h,h2];}
