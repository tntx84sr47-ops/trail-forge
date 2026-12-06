/**
 * G170: full-screen mild local contrast (ShaderPass).
 */
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const ContrastShader = {
  name: 'TfContrastShader',
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float pivot = 0.5;
      vec3 outc = pivot + (c.rgb - pivot) * (1.0 + uStrength);
      gl_FragColor = vec4(outc, c.a);
    }
  `,
};

export function createContrastPass(): ShaderPass {
  const pass = new ShaderPass(ContrastShader);
  pass.enabled = false;
  return pass;
}

export function setContrastStrength(pass: ShaderPass | null, strength: number): void {
  if (!pass) return;
  const s = Math.min(0.25, Math.max(0, strength));
  pass.enabled = s > 0.001;
  pass.uniforms['uStrength']!.value = s;
}
