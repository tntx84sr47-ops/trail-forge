import * as THREE from 'three';

export interface SkyRig {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  sunTarget: THREE.Object3D;
  hemi: THREE.HemisphereLight;
  update(timeOfDay: number, cameraPos: THREE.Vector3, quality?: 'low' | 'medium' | 'high'): void;
}

export function createSky(scene: THREE.Scene): SkyRig {
  const group = new THREE.Group();
  group.name = 'sky';

  const hemi = new THREE.HemisphereLight(0xc5dcff, 0x7a6848, 0.85);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xbfd0e0, 0.35);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff2d1, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  sun.shadow.camera.left = -60;
  sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -60;
  sun.shadow.bias = -0.00025;
  const sunTarget = new THREE.Object3D();
  scene.add(sunTarget);
  sun.target = sunTarget;
  scene.add(sun);

  // Second soft fill as cascade stand-in (budget: 2 shadow-ish lights — only sun casts)
  const fill = new THREE.DirectionalLight(0xa0c4ff, 0.25);
  fill.position.set(-40, 30, -20);
  scene.add(fill);

  const skyGeo = new THREE.SphereGeometry(900, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x6ea8e8) },
      bottomColor: { value: new THREE.Color(0xd9e7f2) },
      offset: { value: 0.1 },
      exponent: { value: 0.7 },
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
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorld;
      void main() {
        float h = normalize(vWorld).y;
        float t = max(pow(max(h + offset, 0.0), exponent), 0.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(8, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe6a8 }),
  );
  group.add(sunMesh);

  // God-ray shafts (cheap cones toward camera; toggled by intensity)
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

  scene.fog = new THREE.FogExp2(0xc7d6e4, 0.00135);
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
      sun.intensity = 0.35 + day * 2.0;
      hemi.intensity = 0.25 + day * 0.45;
      const top = skyMat.uniforms.topColor.value as THREE.Color;
      const bot = skyMat.uniforms.bottomColor.value as THREE.Color;
      if (day > 0.15) {
        top.set(0x6ea8e8);
        bot.set(0xd9e7f2);
        (scene.fog as THREE.FogExp2).color.set(0xc7d6e4);
      } else {
        top.set(0x0b1224);
        bot.set(0x1a2740);
        (scene.fog as THREE.FogExp2).color.set(0x101826);
        sun.intensity = 0.15;
      }
      skyMesh.position.copy(cameraPos);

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
