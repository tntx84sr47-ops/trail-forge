import * as THREE from 'three';
import { fx } from './fx.ts';

export class WeatherFx {
  readonly rain: THREE.Points;
  readonly rainbow: THREE.Mesh;
  readonly group = new THREE.Group();
  private geom: THREE.BufferGeometry;
  private positions: Float32Array;

  constructor(count = 1200) {
    this.positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * 80;
      this.positions[i * 3 + 1] = Math.random() * 40;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    this.geom = new THREE.BufferGeometry();
    this.geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xb0c4de,
      size: 0.08,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.rain = new THREE.Points(this.geom, mat);
    this.rain.visible = false;
    this.rain.frustumCulled = false;

    // Simple rainbow torus arc (post-storm)
    const rainbowGeo = new THREE.TorusGeometry(28, 0.35, 8, 48, Math.PI);
    const rainbowMat = new THREE.MeshBasicMaterial({
      color: 0xffcc88,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rainbow = new THREE.Mesh(rainbowGeo, rainbowMat);
    this.rainbow.rotation.x = Math.PI / 2.4;
    this.rainbow.visible = false;
    this.group.add(this.rain, this.rainbow);
  }

  update(dt: number, weather: string, cam: THREE.Vector3, wind: number, rainbowT = 0) {
    const rainTarget = weather === 'storm' ? 1 : weather === 'rain' ? 0.65 : 0;
    fx.rain.value += (rainTarget - fx.rain.value) * Math.min(1, dt * 1.5);
    // Soaks quickly, dries over a couple of minutes.
    const wetTarget = rainTarget > 0 ? 1 : 0;
    fx.wet.value += (wetTarget - fx.wet.value) * Math.min(1, dt * (wetTarget > fx.wet.value ? 0.12 : 0.012));
    this.rain.visible = weather === 'rain' || weather === 'storm';
    this.rainbow.visible = rainbowT > 0.5;
    this.rainbow.position.set(cam.x + 20, cam.y + 8, cam.z - 30);
    if (this.rainbow.visible) {
      (this.rainbow.material as THREE.MeshBasicMaterial).opacity = Math.min(0.45, rainbowT / 20);
    }
    if (this.rain.visible) {
      this.rain.position.copy(cam);
      const pos = this.geom.attributes.position as THREE.BufferAttribute;
      const speed = weather === 'storm' ? 28 : 16;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - speed * dt;
        let x = pos.getX(i) + wind * 6 * dt;
        if (y < -2) {
          y = 35;
          x = (Math.random() - 0.5) * 80;
        }
        pos.setXYZ(i, x, y, pos.getZ(i));
      }
      pos.needsUpdate = true;
    }
  }
}
