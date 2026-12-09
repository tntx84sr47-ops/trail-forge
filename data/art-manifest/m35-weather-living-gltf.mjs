// V10.8-ART single-state living mesh export. Avoid loading a full state matrix.
import {buildLivingGroundGltf} from "./m35-living-ground-gltf.mjs";
import {WEATHER_STATES,bakeWeatherMaterial} from "./m35-weather-material.mjs";
import {encodeRefinedPng,bytesToBase64} from "./m35-refined-textured-gltf.mjs";
export function buildWeatheredLivingGltf(size=128,seed=42,state="rain"){
 if(!Object.hasOwn(WEATHER_STATES,state))throw Error("unknown weather state");
 const {doc,metrics}=buildLivingGroundGltf(size,seed);
 doc.asset.generator="Trail Frontier M3.5 V10.8-ART";
 doc.extras={weatherState:state,settings:{...WEATHER_STATES[state]},scope:"offline living root and leaf study; stone remains a swatch"};
 for(const [i,kind] of ["bark","leaf"].entries()){
  const m=bakeWeatherMaterial(kind,size,WEATHER_STATES[state],seed);
  for(const [j,map] of [m.albedo,m.normal,m.orm].entries()){
   const image=doc.images[i*3+j];image.name=kind+"-"+state+"-"+["basecolor","normal","orm"][j];
   image.uri="data:image/png;base64,"+bytesToBase64(encodeRefinedPng(size,size,map,j===0));
  }
  doc.materials[i].name=kind+" "+state;
 }
 return {doc,metrics};
}
