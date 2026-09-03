import * as THREE from 'three';
import { COLORS } from '../assets/ProceduralKit';
import { STORM_DANGER_RADIUS, STORM_SPEED, SURFACE_BASE_Y } from '../game/constants';
import { disposeObject3D } from '../utils/dispose';

export class Storm {
  readonly group = new THREE.Group();
  readonly position = new THREE.Vector3();
  private readonly cloudGroup = new THREE.Group();
  private readonly lightningGroup = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly lightningMaterial: THREE.LineBasicMaterial;
  private readonly clouds: THREE.Mesh[] = [];
  private readonly lightningArcs: THREE.Line[] = [];
  private rngState = 0;
  private phase = 0;
  private lightningTimer = 0;
  private active = false;

  constructor(seed: number) {
    this.rngState = (seed ^ 0xabc123) >>> 0;
    const rng = () => this.random();
    this.group.name = 'PF_ELECTRICAL_STORM';
    this.cloudGroup.position.y = SURFACE_BASE_Y + 4.9;
    this.group.add(this.cloudGroup);
    this.lightningMaterial = new THREE.LineBasicMaterial({ color: '#baf9f2', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    this.lightningGroup.position.y = SURFACE_BASE_Y + 5.1;
    this.group.add(this.lightningGroup);

    for (let i = 0; i < 6; i += 1) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(15), 3));
      const arc = new THREE.Line(geometry, this.lightningMaterial);
      arc.visible = false;
      this.lightningArcs.push(arc);
      this.lightningGroup.add(arc);
    }

    const cloudMaterial = new THREE.MeshStandardMaterial({ color: COLORS.cloud, roughness: 0.86, metalness: 0.05, transparent: true, opacity: 0.82, emissive: '#102b35', emissiveIntensity: 0.28 });
    const cloudGeometry = new THREE.SphereGeometry(1, 12, 8);
    for (let i = 0; i < 8; i += 1) {
      const cloud = new THREE.Mesh(cloudGeometry, cloudMaterial);
      cloud.position.set((rng() - 0.5) * 6, (rng() - 0.5) * 1.7, (rng() - 0.5) * 3.2);
      cloud.scale.set(1.8 + rng() * 1.5, 0.9 + rng() * 0.7, 1.15 + rng() * 1.25);
      this.clouds.push(cloud);
      this.cloudGroup.add(cloud);
    }

    this.ringMaterial = new THREE.MeshBasicMaterial({ color: COLORS.danger, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(STORM_DANGER_RADIUS * 0.84, STORM_DANGER_RADIUS, 64), this.ringMaterial);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = SURFACE_BASE_Y + 0.035;
    this.group.add(this.ring);
    this.reset(seed);
  }

  reset(seed: number): void {
    this.phase = (seed % 31) * 0.37;
    this.rngState = (seed ^ 0xabc123) >>> 0;
    this.lightningTimer = 0;
    this.clearLightning();
    this.position.set(-17, 0, -1.8);
    this.group.position.copy(this.position);
    this.group.visible = false;
    this.active = false;
  }

  setActive(active: boolean): void {
    this.active = active;
    this.group.visible = active;
  }

  update(delta: number, missionTime: number, level: number, reducedMotion: boolean): void {
    if (!this.active) return;
    const speed = STORM_SPEED * (0.9 + level * 0.46);
    const travel = ((missionTime * speed + this.phase) % 34) - 17;
    this.position.set(travel, 0, -1.4 + Math.sin(missionTime * 0.38 + this.phase) * 2.2);
    this.group.position.copy(this.position);
    this.ring.scale.setScalar(0.88 + level * 0.18 + Math.sin(missionTime * 2.8) * 0.04);
    this.ringMaterial.opacity = 0.1 + level * 0.1;
    this.cloudGroup.rotation.y += reducedMotion ? 0 : delta * 0.06;
    this.lightningMaterial.opacity = 0.58 + Math.max(0, Math.sin(missionTime * 7.7 + this.phase)) * 0.42;
    if (reducedMotion) {
      this.clearLightning();
    } else {
      this.lightningTimer -= delta;
      if (this.lightningTimer <= 0) {
        this.updateLightning(missionTime, level);
        this.lightningTimer = 0.12;
      }
    }
  }

  dangerAt(x: number, z: number): number {
    if (!this.active) return 0;
    const distance = Math.hypot(x - this.position.x, z - this.position.z);
    return THREE.MathUtils.clamp(1 - distance / STORM_DANGER_RADIUS, 0, 1);
  }

  dispose(): void {
    disposeObject3D(this.group);
  }

  private updateLightning(time: number, level: number): void {
    const arcCount = 3 + Math.floor(level * 3);
    for (let i = 0; i < this.lightningArcs.length; i += 1) {
      const arc = this.lightningArcs[i];
      if (i >= arcCount) {
        arc.visible = false;
        continue;
      }
      const x = (this.random() - 0.5) * 5.5;
      const z = (this.random() - 0.5) * 2.8;
      const positions = (arc.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
      positions[0] = x;
      positions[1] = 0.1;
      positions[2] = z;
      for (let step = 1; step <= 4; step += 1) {
        const offset = step * 3;
        positions[offset] = x + Math.sin(time * 3.1 + i * 4.4 + step) * 0.38 + (this.random() - 0.5) * 0.4;
        positions[offset + 1] = step * -0.62;
        positions[offset + 2] = z + (this.random() - 0.5) * 0.36;
      }
      const attribute = arc.geometry.getAttribute('position') as THREE.BufferAttribute;
      attribute.needsUpdate = true;
      arc.geometry.computeBoundingSphere();
      arc.visible = true;
    }
  }

  private clearLightning(): void {
    this.lightningArcs.forEach((arc) => { arc.visible = false; });
  }

  private random(): number {
    this.rngState = (this.rngState + 0x6d2b79f5) >>> 0;
    let t = this.rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}
