import * as THREE from 'three';
import { assetUrl } from '../ui/art';
import { texture, loadTexture } from '../assets/loader';
import { bindPhoneClimate, climateU, syncPhoneClimate } from './phone-climate.ts';
import { syncPhoneLife } from './phone-life.ts';
import { applyNightLight, syncPhoneNight } from './phone-night.ts';
import { peekPhoneLightU } from './phone-light.ts';
import { skyfitU, syncPhoneSkyfit } from './phone-skyfit.ts';
import { fx } from './fx.ts';
import { windU } from './wind.ts';

let lifeLastMs = performance.now();
/** GX-BUDGET decor-thin: keep sun, hide soft cloud billboards. */
let skyCloudsBudgetOff = false;
export function setSkyCloudsBudgetOff(off: boolean): void {
  skyCloudsBudgetOff = off;
}

export interface SkyRig {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  sunTarget: THREE.Object3D;
  hemi: THREE.HemisphereLight;
  panoramaActive(): boolean;
  /** Live sky uniforms (colours, sun direction, panoramas) shared with the water reflection. */
  uniforms: Record<string, THREE.IUniform>;
  /** where the visible sun (or moon at night) is, 180 m from the camera */
  celestial: THREE.Vector3;
  update(timeOfDay: number, cameraPos: THREE.Vector3, quality?: 'low' | 'medium' | 'high' | 'ultra', weather?: 'clear' | 'rain' | 'storm' | 'fog'): void;
}


/** Sky colour for a view direction: gradient + sun glow + the R9 painted panoramas. Shared with the water reflection. */
export const SKY_GLSL = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 midColor;
  uniform vec3 bottomColor;
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform float offset;
  uniform float exponent;
  uniform float glow;
  uniform float panoOn;
  uniform float wNight, wDawn, wDay, wSunset, wStorm;
  uniform float offDawn, offSunset, offOther;
  uniform sampler2D texNight, texDawn, texDay, texSunset, texStorm;
  uniform float tfSkyCloud;
  uniform vec2 tfSkyWind;
  uniform float tfSkyTime;
  uniform float tfSkyFit;
  uniform float tfSkyShaft;
  uniform float tfSkyDens;
  uniform float tfNightStar;
  uniform float tfNightMilk;
  uniform float tfMoonPhase;
  uniform float tfMoonPath;
  vec3 tfSkyColor(vec3 n) {
    float h = n.y;
    float t = max(pow(max(h + offset, 0.0), exponent), 0.0);
    vec3 col = mix(bottomColor, midColor, smoothstep(-0.05, 0.35, h));
    col = mix(col, topColor, t);
    float sunGlow = pow(max(dot(n, normalize(sunDir)), 0.0), 24.0);
    col += sunColor * sunGlow * 0.55;
    vec2 hflat = normalize(n.xz + 1e-5);
    vec2 sflat = normalize(sunDir.xz + 1e-5);
    float side = pow(max(dot(hflat, sflat), 0.0), 2.5);
    float band = exp(-abs(h - 0.04) * 7.0);
    col += sunColor * band * side * 0.42 * glow;
    col = mix(col, col * vec3(1.04, 1.0, 0.94), glow * 0.5);
    if (panoOn > 0.5 && h > -0.02) {
      float u = atan(n.z, n.x) * 0.15915494 + 0.5;
      float v = clamp(asin(clamp(h, 0.0, 1.0)) * 0.63661977, 0.002, 0.998);
      vec3 pano = vec3(0.0);
      if (wNight > 0.002) pano += texture2D(texNight, vec2(u + offOther, v)).rgb * wNight;
      if (wDawn > 0.002) pano += texture2D(texDawn, vec2(u + offDawn, v)).rgb * wDawn;
      if (wDay > 0.002) pano += texture2D(texDay, vec2(u + offOther * 0.5, v)).rgb * wDay;
      if (wSunset > 0.002) pano += texture2D(texSunset, vec2(u + offSunset, v)).rgb * wSunset;
      if (wStorm > 0.002) pano += texture2D(texStorm, vec2(u + offOther, v)).rgb * wStorm;
      float k = smoothstep(-0.02, 0.1, h) * 0.92;
      col = mix(col, pano, k);
    }
    // GX-CLIMATE + GX-SKYFIT: ALU cloud layer. Fit tints with sunColor, steps back
    // when the painted pano already has clouds, and adds crepuscular shafts.
    float dens = mix(tfSkyCloud, tfSkyDens, tfSkyFit);
    vec2 cuv = n.xz / max(abs(n.y) + 0.12, 0.16);
    cuv += tfSkyWind * tfSkyTime * 0.02;
    float n1 = sin(cuv.x * 1.65 + cuv.y * 1.05) * 0.52 + sin(cuv.x * 2.9 - cuv.y * 1.8 + 1.4) * 0.38;
    float n2 = sin(cuv.x * 5.4 + cuv.y * 4.2 + tfSkyTime * 0.08) * 0.22;
    float cover = smoothstep(-0.05, 0.42, n1 + n2);
    if (dens > 0.001) {
      float layer = cover * smoothstep(-0.02, 0.08, h) * dens;
      float lit = pow(max(dot(normalize(n), normalize(sunDir)), 0.0), 5.5);
      vec3 warm = mix(vec3(0.72, 0.74, 0.78), sunColor, clamp(glow * 1.15 * tfSkyFit + (1.0 - tfSkyFit) * 0.0, 0.0, 1.0));
      vec3 cCol = mix(col * mix(vec3(0.55, 0.60, 0.68), warm, tfSkyFit), col * mix(vec3(1.12, 1.06, 0.98), sunColor, tfSkyFit) + sunColor * (0.12 + 0.38 * glow * tfSkyFit) * lit, 0.28 + 0.5 * glow);
      float stain = mix(0.62, 0.18, tfSkyFit);
      col *= 1.0 - layer * stain;
      col = mix(col, cCol, clamp(layer * mix(0.35, 0.62, tfSkyFit), 0.0, 0.72));
    }
    if (tfSkyShaft > 0.001) {
      vec3 sd = normalize(sunDir);
      float along = pow(max(dot(normalize(n), sd), 0.0), 14.0);
      float az = atan(n.z, n.x);
      float spokes = 0.35 + 0.65 * pow(abs(sin(az * 7.0 + tfSkyTime * 0.11)), 1.8);
      float holes = 1.0 - cover * 0.5;
      float band = exp(-abs(h - 0.06) * 5.5);
      col += sunColor * along * spokes * holes * band * tfSkyShaft * 0.72;
    }
    // GX-NIGHT: stars / milky way / moon phase + glitter path (after SKYFIT; lake shares this).
    if (tfNightStar > 0.001 && h > 0.02) {
      float cell = floor(n.x * 48.0) + floor(n.y * 36.0) * 57.0 + floor(n.z * 48.0) * 131.0;
      float hsh = fract(sin(cell * 12.9898) * 43758.5453);
      float tw = 0.65 + 0.35 * sin(tfSkyTime * (2.2 + hsh * 5.0) + hsh * 6.28);
      float star = step(0.973, hsh) * tw * smoothstep(0.02, 0.25, h);
      col += vec3(0.85, 0.90, 1.0) * star * tfNightStar;
      float gal = exp(-pow(n.x * 0.55 + n.z * 0.35 - 0.08, 2.0) * 14.0) * smoothstep(0.05, 0.55, h);
      float gN = fract(sin(dot(n.xz * 18.0, vec2(12.1, 78.2))) * 43758.5);
      col += vec3(0.55, 0.62, 0.95) * gal * (0.18 + 0.22 * gN) * tfNightMilk;
    }
    if (tfMoonPhase > 0.001) {
      vec3 md = normalize(sunDir);
      float mdn = max(dot(normalize(n), md), 0.0);
      float disc = pow(mdn, 120.0);
      float limb = pow(mdn, 28.0);
      // Phase: 0 new … 0.5 full … 1 new. Soft terminator across the disc.
      float term = smoothstep(0.15, 0.85, tfMoonPhase);
      float lit = mix(smoothstep(0.35, 0.75, mdn), 1.0, term);
      col += sunColor * disc * lit * (0.55 + 0.45 * term);
      col += sunColor * limb * 0.12 * term;
      // Long glitter streak used by water reflections (low elevation samples).
      float path = pow(mdn, 18.0) * exp(-abs(h) * 4.5) * tfMoonPath;
      col += sunColor * path * 0.55;
    }
    return col;
  }
`;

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
const NIGHT = pal(0x14224a, 0x23365e, 0x2e4470, 0xdfe8ff, 0x1c2c4c, 0x9db6f4, 0x5a76b8, 0x3a4c68);
const DAY = pal(0x5aa0e8, 0xa8c8e8, 0xe8f0d8, 0xffe8b0, 0xd2e4c8, 0xfff0c8, 0xb8d8ff, 0x6e8a48);
const GOLD_EVENING = pal(0x3a6098, 0xe09060, 0xffd0a0, 0xffb070, 0xe8c8a0, 0xffc090, 0xffc090, 0x8a6040);
const GOLD_MORNING = pal(0x4a78b8, 0xf0b090, 0xffe2b8, 0xffc890, 0xecd2b0, 0xffd2a0, 0xffd2b0, 0x7e7248);
const OVERCAST_TOP = new THREE.Color(0x56626f);
const OVERCAST_MID = new THREE.Color(0x7d8894);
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
      panoOn: { value: 0 },
      wNight: { value: 0 },
      wDawn: { value: 0 },
      wDay: { value: 0 },
      wSunset: { value: 0 },
      wStorm: { value: 0 },
      offDawn: { value: 0 },
      offSunset: { value: 0 },
      offOther: { value: 0 },
      texNight: { value: null },
      texDawn: { value: null },
      texDay: { value: null },
      texSunset: { value: null },
      texStorm: { value: null },
      tfSkyCloud: climateU.cloud,
      tfSkyWind: climateU.wind,
      tfSkyTime: climateU.time,
      tfSkyFit: skyfitU.fit,
      tfSkyShaft: skyfitU.shaft,
      tfSkyDens: skyfitU.dens,
      tfNightStar: { value: 0 },
      tfNightMilk: { value: 0 },
      tfMoonPhase: { value: 0 },
      tfMoonPath: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 0.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      ${SKY_GLSL}
      varying vec3 vWorld;
      void main() {
        vec3 col = tfSkyColor(normalize(vWorld));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  // P1: KTX2 via the shared loader; mips off on the panoramas (the u wrap would show a seam), so only the top level is uploaded
  const loadTex = (file: string, repeat: boolean): THREE.Texture =>
    texture(assetUrl(`sky/${file}`), { wrap: repeat ? 'x' : false, mipmaps: false, priority: 'near' });
  let panoLoaded = false;
  const PANO = ['texNight', 'texDawn', 'texDay', 'texSunset', 'texStorm'] as const;
  let panoAll = false;
  /** the panoramas blend by time of day: switch them on once all five pictures are in (placeholders before) */
  const panoReady = (): boolean =>
    panoAll ||
    (panoAll = PANO.every((k) => (skyMat.uniforms[k]?.value as THREE.Texture | null)?.userData?.loaded === true));
  const loadPanoramas = () => {
    if (panoLoaded) return;
    panoLoaded = true;
    const u = skyMat.uniforms;
    u.texNight.value = loadTex('sky_night.jpg', true);
    u.texDawn.value = loadTex('sky_dawn.jpg', true);
    u.texDay.value = loadTex('sky_day.jpg', true);
    u.texSunset.value = loadTex('sky_sunset.jpg', true);
    u.texStorm.value = loadTex('sky_storm.jpg', true);
    for (let i = 0; i < clouds.length; i++) {
      void loadTexture(assetUrl(`sky/cloud_0${i + 1}.png`), { priority: 'far' }).then((tex) => {
        const m = clouds[i]!.material as THREE.MeshBasicMaterial;
        m.map = tex;
        m.needsUpdate = true;
        cloudReady[i] = true;
      });
    }
  };
  const cloudReady: boolean[] = new Array(8).fill(false);
  const cloudTint = new THREE.Color();
  let stormK = 0;
  let lastWeatherAt = 0;
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  const celestial = new THREE.Vector3();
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
    const c = new THREE.Mesh(new THREE.PlaneGeometry(64 + (i % 5) * 12, 30 + (i % 3) * 6), cloudMat.clone());
    c.name = `sky-cloud-${i}`; // GX-BUDGET: decor-thin can hide these without killing the sun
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
  bindPhoneClimate(skyMat);

  return {
    group,
    sun,
    sunTarget,
    hemi,
    panoramaActive: () => (skyMat.uniforms.panoOn as { value: number }).value > 0.5,
    uniforms: skyMat.uniforms,
    celestial,
    update(timeOfDay, cameraPos, quality: 'low' | 'medium' | 'high' | 'ultra' = 'high', weather = 'clear') {
      const search = typeof location !== 'undefined' ? location.search : '';
      syncPhoneClimate(quality, weather, timeOfDay, fx.wet.value, fx.rain.value, search, quality === 'low');
      const angle = (timeOfDay - 0.25) * Math.PI * 2;
      const sunDist = 180;
      const sx = Math.cos(angle) * sunDist;
      const sy = Math.sin(angle) * sunDist;
      const sz = Math.sin(angle * 0.35) * 40;
      sun.position.set(cameraPos.x + sx, cameraPos.y + Math.max(8, sy), cameraPos.z + sz);
      sunTarget.position.copy(cameraPos);

      const day = Math.max(0, Math.sin(angle));
      // Moon: opposite the sun, high enough to cast soft bluish shadows; takes over the key light when the sun is down.
      const nightK = 1 - smooth(0, 0.1, day);
      const moonY = Math.max(40, -sy * 0.9 + 30);
      sun.position.x += (cameraPos.x - sx - sun.position.x) * nightK;
      sun.position.z += (cameraPos.z - sz - sun.position.z) * nightK;
      sun.position.y += (cameraPos.y + moonY - sun.position.y) * nightK;
      celestial.copy(sun.position);
      sunMesh.position.copy(sun.position).sub(cameraPos).setLength(180).add(cameraPos);
      sunMesh.scale.setScalar(1 - 0.35 * nightK);
      celestial.sub(cameraPos).setLength(180).add(cameraPos);
      const shadowNear = Math.max(0.5, Math.floor((sun.position.distanceTo(sunTarget.position) - 44 + 1e-6) / 4) * 4);
      if (sun.shadow.camera.near !== shadowNear || sun.shadow.camera.far !== shadowNear + 89.5) {
        sun.shadow.camera.near = shadowNear; sun.shadow.camera.far = shadowNear + 89.5; sun.shadow.camera.updateProjectionMatrix();
      }
      const sunset = day > 0.02 && day < 0.35;
      const fancy = quality !== 'low';
      const morning = timeOfDay < 0.5;
      sun.intensity = 0.4 + day * 2.15;
      hemi.intensity = 0.28 + day * 0.55 + 0.3 * nightK;
      ambient.intensity = 0.28 + 0.16 * nightK;
      fill.intensity = 0.32 + 0.14 * nightK;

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
      if (stormK > 0.01) {
        const k = stormK * 0.55;
        top.lerp(OVERCAST_TOP, k);
        mid.lerp(OVERCAST_MID, k);
        bot.lerp(OVERCAST_MID, k);
        (scene.fog as THREE.FogExp2).color.lerp(OVERCAST_MID, k);
        sun.intensity *= 1 - 0.55 * stormK;
        hemi.intensity *= 1 - 0.18 * stormK;
        sun.color.lerp(OVERCAST_MID, k * 0.6);
      }
      (skyMat.uniforms.glow as { value: number }).value = fancy ? Math.min(1, dusk * (1 - noonK) * 1.3 + noonK * 0.25) : 0;
      (skyMat.uniforms.sunDir.value as THREE.Vector3).copy(celestial).sub(cameraPos).normalize();
      if (day <= 0.15 && !fancy) sun.intensity = 0.18;
      else if (day <= 0.03) sun.intensity = 0.18;
      else if (fancy && day < 0.2) sun.intensity = Math.max(0.18, sun.intensity * smooth(0.03, 0.2, day));
      if (quality !== 'low') sun.intensity = sun.intensity * (1 - nightK) + 0.7 * nightK;
      (sunMesh.material as THREE.MeshBasicMaterial).color.copy(sunCol);
      skyMesh.position.copy(cameraPos);

      const nowMs = performance.now();
      const wdt = Math.min(1, (nowMs - lastWeatherAt) / 1000);
      lastWeatherAt = nowMs;
      const stormTarget = weather === 'storm' ? 1 : weather === 'rain' ? 0.8 : weather === 'fog' ? 0.3 : 0;
      stormK += (stormTarget - stormK) * Math.min(1, wdt * 0.8);
      const panoWanted = fancy;
      if (panoWanted) loadPanoramas();
      const U = skyMat.uniforms as Record<string, { value: number }>;
      U.panoOn.value = panoWanted && panoLoaded && panoReady() ? 1 : 0;
      const wN = (1 - dusk) * (1 - noonK);
      const wG = dusk * (1 - noonK);
      const clear = 1 - stormK;
      const stormLight = 0.3 + 0.7 * (1 - wN);
      U.wNight.value = wN * clear;
      U.wDawn.value = wG * (morning ? 1 : 0) * clear;
      U.wSunset.value = wG * (morning ? 0 : 1) * clear;
      U.wDay.value = noonK * clear;
      U.wStorm.value = stormK * stormLight;
      const az = Math.atan2(sz, sx) * 0.15915494 + 0.5;
      U.offSunset.value = 0.62 - az;
      U.offDawn.value = 0.72 - az;
      U.offOther.value = timeOfDay * 0.35;
      syncPhoneSkyfit(
        quality,
        timeOfDay,
        weather,
        climateU.cloud.value,
        U.panoOn.value,
        U.wDawn.value,
        U.wSunset.value,
        U.wDay.value,
        U.wStorm.value,
        search,
        quality === 'low',
      );
      // GX-NIGHT after SKYFIT — stars/moon uniforms + fireflies; cool fill on shared light U.
      const night = syncPhoneNight(quality, quality === 'low', search, {
        tod: timeOfDay,
        weather,
        cam: cameraPos,
        scene: group.parent,
        nearWater: cameraPos.y < 14,
      });
      if (night.cool > 0.02) {
        hemi.color.lerp(new THREE.Color(0x9db6f4), night.cool * 0.28);
        hemi.intensity = Math.max(hemi.intensity, 0.34 + night.cool * 0.22);
        ambient.intensity = Math.max(ambient.intensity, 0.3 + night.cool * 0.14);
        applyNightLight(peekPhoneLightU());
      }
      // GX-LIFE: ambient flocks / insects / distant fauna / fish jumps (no NPCs / forest).
      const lifeNow = performance.now();
      const lifeDt = Math.min(0.05, Math.max(0, (lifeNow - lifeLastMs) / 1000));
      lifeLastMs = lifeNow;
      syncPhoneLife(quality, quality === 'low', search, {
        tod: timeOfDay,
        weather,
        cam: cameraPos,
        scene: group.parent,
        nearWater: cameraPos.y < 14,
        waterY: cameraPos.y - 1.15,
        dt: lifeDt,
      });

      const showClouds = quality !== 'low' && day > 0.12;
      const windAng = Math.atan2(windU.dir.value.y, windU.dir.value.x);
      const drift = climateU.cloud.value > 0.001 ? fx.time.value * (0.06 + 0.12 * windU.str.value) + windAng : timeOfDay * 0.4;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i]!;
        c.visible = showClouds && cloudReady[i]! && !skyCloudsBudgetOff;
        if (!c.visible) continue;
        const ang = (i / clouds.length) * Math.PI * 2 + drift;
        c.position.set(
          cameraPos.x + Math.cos(ang) * (240 + (i % 4) * 40),
          cameraPos.y + 75 + (i % 5) * 10,
          cameraPos.z + Math.sin(ang) * (240 + (i % 3) * 35),
        );
        c.lookAt(cameraPos.x, c.position.y - 20, cameraPos.z);
        const cm = c.material as THREE.MeshBasicMaterial;
        const fit = skyfitU.fit.value;
        const panoK = U.panoOn.value * (U.wSunset.value + U.wDawn.value);
        cm.opacity = (sunset ? 0.5 : 0.62) * (1 - stormK * 0.6) * (1 - panoK * 0.62 * fit);
        if (fit > 0.5) {
          cm.color.copy(sunCol).lerp(cloudTint.set(stormK > 0.4 ? 0x9aa4b8 : 0xf2f6fa), 0.28);
        } else {
          cm.color.set(sunset ? 0xffd0b0 : stormK > 0.4 ? 0x9aa4b8 : 0xf2f6fa);
        }
      }

      const showRays = (quality === 'high' || quality === 'ultra') && day > 0.35 && day < 0.95;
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
