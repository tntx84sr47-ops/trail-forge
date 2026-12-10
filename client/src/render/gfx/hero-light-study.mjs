/** Lab-only artistic light presets, not measured HDRI or production weather.
 * Direction is world-relative, independent of orbit camera. */
export const lightPresets={
 studio:{sky:'#e7e7db',ground:'#776755',background:'#404947',ambient:2,sun:'#ffe7c4',direct:2.3,altitude:42,azimuth:39},
 morning:{sky:'#d6e5fa',ground:'#817866',background:'#9eafba',ambient:1.30,sun:'#ffdfa9',direct:2.65,altitude:23,azimuth:112},
 noon:{sky:'#d8edff',ground:'#99917e',background:'#b6c6cc',ambient:1.55,sun:'#fff4df',direct:3.05,altitude:72,azimuth:160},
 sunset:{sky:'#b2c6e7',ground:'#8e6954',background:'#b29a93',ambient:1.05,sun:'#ffc18a',direct:2.10,altitude:12,azimuth:258},
 overcast:{sky:'#e1e9f0',ground:'#8a8c83',background:'#a9b3b8',ambient:2.20,sun:'#e5edf6',direct:.24,altitude:55,azimuth:160}
};
export function sunDirection(altitude,azimuth){
 const a=altitude*Math.PI/180,z=azimuth*Math.PI/180;
 return [Math.cos(a)*Math.sin(z),Math.sin(a),Math.cos(a)*Math.cos(z)];
}
export function resolveLightPreset(key){return lightPresets[Object.hasOwn(lightPresets,key)?key:'studio'];}
