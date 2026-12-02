import * as THREE from 'three';

export interface SkyRig {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  sunTarget: THREE.Object3D;
  hemi: THREE.HemisphereLight;
  update(timeOfDay: number, cameraPos: THREE.Vector3, quality?: 'low' | 'medium' | 'high'): void;
}


interface Palette {
  top: THREE.Color;
  mid: THREE.Color;
  bot: THREE.Color;
  sunDisc: THREE.Color;
  fog: THREE.Color;
  light: THREE.Color;
  hemi: THREE.Color;
  ground: THREE.Color;
}
const pal = (top: number, mid: number, bot: number, sunDisc: number, fog: number, light: number, hemi: number, ground: number): Palette => ({
  top: new THREE.Color(top),
  mid: new THREE.Color(mid),
  bot: new THREE.Color(bot),
  sunDisc: new THREE.Color(sunDisc),
  fog: new THREE.Color(fog),
  light: new THREE.Color(light),
  hemi: new THREE.Color(hemi),
  ground: new THREE.Color(ground),
});
const NIGHT = pal(0x0b1224, 0x152038, 0x1a2740, 0xa0b8ff, 0x101826, 0xa8b8e0, 0x405880, 0x6e8a48);
const DAY = pal(0x5aa0e8, 0xa8c8e8, 0xe8f0d8, 0xffe8b0, 0xd2e4c8, 0xfff0c8, 0xb8d8ff, 0x6e8a48);
const GOLD_EVENING = pal(0x3a6098, 0xe09060, 0xffd0a0, 0xffb070, 0xe8c8a0, 0xffc090, 0xffc090, 0x8a6040);
const GOLD_MORNING = pal(0x4a78b8, 0xf0b090, 0xffe2b8, 0xffc890, 0xecd2b0, 0xffd2a0, 0xffd2b0, 0x7e7248);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Warm Valheim / Sea-of-Thieves-lite sky: hemi + soft sun cascade + gradient + cloud billboards. */
export function createSky(scene: THREE.Scene): SkyRig {
  const group = new THREE.Group();
  group.name = 'sky';

  // Sky / ground bounce — juicy greens on ground, soft cyan sky
  const hemi = new THREE.HemisphereLight(0xb8d8ff, 0x6e8a48, 0.95);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xd8e6f0, 0.28);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff0c8, 2.55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // One tight cascade near the player (spec G1)
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 90;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 28;
  sun.shadow.camera.bottom = -28;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.5;
  const sunTarget = new THREE.Object3D();
  scene.add(sunTarget);
  sun.target = sunTarget;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xa8c8ff, 0.32);
  fill.position.set(-40, 30, -20);
  scene.add(fill);

  const skyGeo = new THREE.SphereGeometry(900, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x5aa0e8) },
      midColor: { value: new THREE.Color(0xa8c8e8) },
      bottomColor: { value: new THREE.Color(0xe8f0d8) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunColor: { value: new THREE.Color(0xffe8b0) },
      offset: { value: 0.08 },
      exponent: { value: 0.65 },
      glow: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float offset;
      uniform float exponent;
      uniform float glow;
      varying vec3 vWorld;
      void main() {
        vec3 n = normalize(vWorld);
        float h = n.y;
        float t = max(pow(max(h + offset, 0.0), exponent), 0.0);
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.35, h));
        col = mix(col, topColor, t);
        float sunGlow = pow(max(dot(n, normalize(sunDir)), 0.0), 24.0);
        col += sunColor * sunGlow * 0.55;
        // warm horizon band on the sun's side (golden hour)
        vec2 hflat = normalize(n.xz + 1e-5);
        vec2 sflat = normalize(sunDir.xz + 1e-5);
        float side = pow(max(dot(hflat, sflat), 0.0), 2.5);
        float band = exp(-abs(h - 0.04) * 7.0);
        col += sunColor * band * side * 0.42 * glow;
        col = mix(col, col * vec3(1.04, 1.0, 0.94), glow * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(9, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe8a0 }),
  );
  group.add(sunMesh);

  // Soft cloud billboards (cheap, readable silhouettes)
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xf2f6fa,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(48 + (i % 5) * 10, 14 + (i % 3) * 4), cloudMat.clone());
    const ang = (i / 8) * Math.PI * 2;
    c.position.set(Math.cos(ang) * (220 + (i % 4) * 40), 70 + (i % 5) * 12, Math.sin(ang) * (220 + (i % 3) * 35));
    c.lookAt(0, 40, 0);
    clouds.push(c);
    group.add(c);
  }

  const shafts: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const shaft = new THREE.Mesh(
      new THREE.ConeGeometry(3 + i * 0.4, 90, 6, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe6c0,
        transparent: true,
        opacity: 0.04,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    shaft.visible = false;
    shafts.push(shaft);
    group.add(shaft);
  }

  // Exponential fog tinted to sky bottom — atmospheric haze, not grey soup
  scene.fog = new THREE.FogExp2(0xd2e4c8, 0.00078);
  scene.add(group);

  return {
    group,
    sun,
    sunTarget,
    hemi,
    update(timeOfDay, cameraPos, quality: 'low' | 'medium' | 'high' = 'high') {
      const angle = (timeOfDay - 0.25) * Math.PI * 2;
      const sunDist = 180;
      const sx = Math.cos(angle) * sunDist;
      const sy = Math.sin(angle) * sunDist;
      const sz = Math.sin(angle * 0.35) * 40;
      sun.position.set(cameraPos.x + sx, Math.max(8, sy), cameraPos.z + sz);
      sunTarget.position.copy(cameraPos);
      sunMesh.position.copy(sun.position);

      const day = Math.max(0, Math.sin(angle));
      const sunset = day > 0.02 && day < 0.35;
      const fancy = quality !== 'low';
      const morning = timeOfDay < 0.5;
      sun.intensity = 0.4 + day * 2.15;
      hemi.intensity = 0.28 + day * 0.55;

      // Palette weights: smooth night → golden hour → noon when fancy, the old hard switch on Low.
      let dusk: number;
      let noonK: number;
      if (fancy) {
        dusk = smooth(0.03, 0.2, day);
        noonK = smooth(0.25, 0.55, day);
      } else {
        dusk = day > 0.15 ? 1 : 0;
        noonK = day > 0.15 && !sunset ? 1 : 0;
      }
      const gold = morning ? GOLD_MORNING : GOLD_EVENING;
      const mixPal = (key: keyof Palette, out: THREE.Color) => out.copy(NIGHT[key]).lerp(gold[key], dusk).lerp(DAY[key], noonK);
      const top = skyMat.uniforms.topColor.value as THREE.Color;
      const mid = skyMat.uniforms.midColor.value as THREE.Color;
      const bot = skyMat.uniforms.bottomColor.value as THREE.Color;
      const sunCol = skyMat.uniforms.sunColor.value as THREE.Color;
      mixPal('top', top);
      mixPal('mid', mid);
      mixPal('bot', bot);
      mixPal('sunDisc', sunCol);
      mixPal('fog', (scene.fog as THREE.FogExp2).color);
      mixPal('light', sun.color);
      mixPal('hemi', hemi.color);
      mixPal('ground', hemi.groundColor);
      (skyMat.uniforms.glow as { value: number }).value = fancy ? Math.min(1, dusk * (1 - noonK) * 1.3 + noonK * 0.25) : 0;
      (skyMat.uniforms.sunDir.value as THREE.Vector3).set(sx, Math.max(8, sy), sz).normalize();
      if (day <= 0.15 && !fancy) sun.intensity = 0.18;
      else if (day <= 0.03) sun.intensity = 0.18;
      else if (fancy && day < 0.2) sun.intensity = Math.max(0.18, sun.intensity * smooth(0.03, 0.2, day));
      skyMesh.position.copy(cameraPos);

      const showClouds = quality !== 'low' && day > 0.12;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i]!;
        c.visible = showClouds;
        if (!showClouds) continue;
        const ang = (i / clouds.length) * Math.PI * 2 + timeOfDay * 0.4;
        c.position.set(
          cameraPos.x + Math.cos(ang) * (240 + (i % 4) * 40),
          cameraPos.y + 75 + (i % 5) * 10,
          cameraPos.z + Math.sin(ang) * (240 + (i % 3) * 35),
        );
        c.lookAt(cameraPos.x, c.position.y - 20, cameraPos.z);
        (c.material as THREE.MeshBasicMaterial).opacity = sunset ? 0.35 : 0.52;
        (c.material as THREE.MeshBasicMaterial).color.set(sunset ? 0xffd0b0 : 0xf2f6fa);
      }

      const showRays = quality === 'high' && day > 0.35 && day < 0.95;
      for (let i = 0; i < shafts.length; i++) {
        const shaft = shafts[i]!;
        shaft.visible = showRays;
        if (!showRays) continue;
        shaft.position.copy(sun.position);
        shaft.lookAt(cameraPos);
        shaft.rotateX(Math.PI / 2);
        shaft.position.lerp(cameraPos, 0.15 + i * 0.02);
        (shaft.material as THREE.MeshBasicMaterial).opacity = 0.03 + i * 0.012;
      }
    },
  };
}
