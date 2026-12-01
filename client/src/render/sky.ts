import * as THREE from 'three';

export interface SkyRig {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  sunTarget: THREE.Object3D;
  hemi: THREE.HemisphereLight;
  update(timeOfDay: number, cameraPos: THREE.Vector3, quality?: 'low' | 'medium' | 'high'): void;
}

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
      varying vec3 vWorld;
      void main() {
        vec3 n = normalize(vWorld);
        float h = n.y;
        float t = max(pow(max(h + offset, 0.0), exponent), 0.0);
        vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.35, h));
        col = mix(col, topColor, t);
        float sunGlow = pow(max(dot(n, normalize(sunDir)), 0.0), 24.0);
        col += sunColor * sunGlow * 0.55;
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
  for (let i = 0; i < 5; i++) {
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
      sun.intensity = 0.4 + day * 2.15;
      hemi.intensity = 0.28 + day * 0.55;
      hemi.color.set(sunset ? 0xffc090 : day > 0.15 ? 0xb8d8ff : 0x405880);
      hemi.groundColor.set(sunset ? 0x8a6040 : 0x6e8a48);

      const top = skyMat.uniforms.topColor.value as THREE.Color;
      const mid = skyMat.uniforms.midColor.value as THREE.Color;
      const bot = skyMat.uniforms.bottomColor.value as THREE.Color;
      const sunCol = skyMat.uniforms.sunColor.value as THREE.Color;
      (skyMat.uniforms.sunDir.value as THREE.Vector3)
        .set(sx, Math.max(8, sy), sz)
        .normalize();

      if (day > 0.15) {
        if (sunset) {
          top.set(0x3a6098);
          mid.set(0xe09060);
          bot.set(0xffd0a0);
          sunCol.set(0xffb070);
          (scene.fog as THREE.FogExp2).color.set(0xe8c8a0);
          sun.color.set(0xffc090);
        } else {
          top.set(0x5aa0e8);
          mid.set(0xa8c8e8);
          bot.set(0xe8f0d8);
          sunCol.set(0xffe8b0);
          (scene.fog as THREE.FogExp2).color.set(0xd2e4c8);
          sun.color.set(0xfff0c8);
        }
      } else {
        top.set(0x0b1224);
        mid.set(0x152038);
        bot.set(0x1a2740);
        sunCol.set(0xa0b8ff);
        (scene.fog as THREE.FogExp2).color.set(0x101826);
        sun.intensity = 0.18;
        sun.color.set(0xa8b8e0);
      }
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
        (shaft.material as THREE.MeshBasicMaterial).opacity = 0.025 + i * 0.008;
      }
    },
  };
}
