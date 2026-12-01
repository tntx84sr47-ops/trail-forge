import * as THREE from 'three';

export class WeatherFx {
  readonly rain: THREE.Points;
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
  }

  update(dt: number, weather: string, cam: THREE.Vector3, wind: number) {
    this.rain.visible = weather === 'rain' || weather === 'storm';
    if (!this.rain.visible) return;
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
