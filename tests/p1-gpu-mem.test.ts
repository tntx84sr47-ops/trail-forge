import { describe, it, expect } from 'vitest';
import { instrumentGl, glMemory, sceneMemory, textureBytes } from '../client/src/render/gpu-mem.ts';

/** Minimal WebGL2 stand-in: only what instrumentGl wraps. */
function fakeGl() {
  let n = 0;
  const obj = () => ({ id: ++n });
  return {
    activeTexture() {},
    bindTexture() {},
    deleteTexture() {},
    texImage2D() {},
    texImage3D() {},
    texStorage2D() {},
    texStorage3D() {},
    compressedTexImage2D() {},
    compressedTexImage3D() {},
    bindBuffer() {},
    deleteBuffer() {},
    bufferData() {},
    bindRenderbuffer() {},
    deleteRenderbuffer() {},
    renderbufferStorage() {},
    renderbufferStorageMultisample() {},
    obj,
  };
}

describe('P1 GPU memory accounting', () => {
  it('counts texStorage mips, compressed uploads, buffers and renderbuffers, and forgets deleted objects', () => {
    const gl = fakeGl() as unknown as WebGL2RenderingContext & { obj: () => object };
    instrumentGl(gl);
    const a = gl.obj();
    const b = gl.obj();
    gl.activeTexture(0x84c0);
    gl.bindTexture(0x0de1, a as WebGLTexture);
    gl.texStorage2D(0x0de1, 11, 0x8c43 /* SRGB8_ALPHA8 */, 1024, 1024);
    gl.activeTexture(0x84c1);
    gl.bindTexture(0x0de1, b as WebGLTexture);
    gl.compressedTexImage2D(0x0de1, 0, 0x93b0, 1024, 1024, 0, new Uint8Array(1024 * 1024));
    gl.compressedTexImage2D(0x0de1, 1, 0x93b0, 512, 512, 0, new Uint8Array(256 * 1024));
    const buf = gl.obj();
    gl.bindBuffer(0x8892, buf as WebGLBuffer);
    gl.bufferData(0x8892, new Float32Array(1000), 0x88e4);
    const rb = gl.obj();
    gl.bindRenderbuffer(0x8d41, rb as WebGLRenderbuffer);
    gl.renderbufferStorageMultisample(0x8d41, 4, 0x88f0, 100, 100);

    const m = glMemory()!;
    // 1024² RGBA8 with a full mip chain = 4 MiB × 4/3 (+ the 1×1 tail)
    expect(m.textureBytes - (1024 * 1024 + 256 * 1024)).toBeGreaterThan(5_590_000);
    expect(m.textureBytes - (1024 * 1024 + 256 * 1024)).toBeLessThan(5_600_000);
    expect(m.textures).toBe(2);
    expect(m.bufferBytes).toBe(4000);
    expect(m.renderbufferBytes).toBe(100 * 100 * 4 * 4);

    gl.deleteTexture(a as WebGLTexture);
    expect(glMemory()!.textureBytes).toBe(1024 * 1024 + 256 * 1024);
  });

  it('scene view dedupes textures that share a Source and reads shader uniforms', () => {
    // duck-typed three.js objects: root tests run before client/node_modules (three) is installed
    const src = { uuid: 's1' };
    const tex = (uuid: string, source: object, image: object, mips = true) => ({
      isTexture: true,
      uuid,
      source,
      image,
      generateMipmaps: mips,
      minFilter: mips ? 1008 : 1006,
      userData: {},
      name: uuid,
    });
    const t1 = tex('a', src, { width: 512, height: 512 });
    const t2 = tex('b', src, { width: 512, height: 512 }); // clone: same Source → one GPU upload
    const t3 = tex('c', { uuid: 's3' }, { width: 256, height: 128 }, false);
    const geo = (uuid: string) => ({ uuid, attributes: { position: { array: new Float32Array(12) } }, index: { array: new Uint16Array(6) }, morphAttributes: {} });
    const meshes = [
      { geometry: geo('g1'), material: { map: t1, normalMap: t2 } },
      { geometry: geo('g2'), material: { uniforms: { tex: { value: t3 } } } },
    ];
    const scene = { traverse: (f: (o: unknown) => void) => meshes.forEach(f) };
    const s = sceneMemory(scene as never);
    expect(s.textures).toBe(2);
    expect(s.textureBytes).toBe(Math.round(512 * 512 * 4 * (4 / 3)) + 256 * 128 * 4);
    expect(s.geometries).toBe(2);
    expect(s.geometryBytes).toBe(2 * (48 + 12));
    expect(textureBytes(t3 as never).bytes).toBe(256 * 128 * 4);
  });
});
