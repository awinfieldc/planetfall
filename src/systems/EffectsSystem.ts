import * as THREE from 'three';
import { SURFACE_BASE_Y } from '../game/constants';
import { disposeObject3D } from '../utils/dispose';

type Particle = {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  duration: number;
  spin: number;
};

type Pulse = {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  life: number;
  duration: number;
  maxScale: number;
};

export class EffectsSystem {
  readonly group = new THREE.Group();
  private readonly particles: Particle[] = [];
  private readonly pulses: Pulse[] = [];
  private readonly particleGeometry = new THREE.IcosahedronGeometry(0.06, 0);
  private readonly dustGeometry = new THREE.TetrahedronGeometry(0.07, 0);
  private readonly pulseGeometry = new THREE.RingGeometry(0.4, 0.46, 48);
  private readonly particleMaterial = new THREE.MeshBasicMaterial({ color: '#f0c47b', transparent: true, opacity: 0.9 });

  constructor() {
    this.group.name = 'PF_EFFECTS';
  }

  spawnBurst(position: THREE.Vector3, color: THREE.ColorRepresentation, count = 12, spread = 2.2): void {
    for (let i = 0; i < count; i += 1) {
      if (this.particles.length >= 180) this.removeParticle(0);
      const mesh = new THREE.Mesh(this.particleGeometry, this.particleMaterial.clone());
      mesh.material.color.set(color);
      mesh.position.copy(position);
      mesh.position.y += 0.25;
      const velocity = new THREE.Vector3((i % 3 - 1) * 0.4, 0.65 + (i % 4) * 0.1, ((i + 1) % 3 - 1) * 0.4);
      velocity.normalize().multiplyScalar(spread * (0.65 + (i % 5) * 0.09));
      const duration = 0.34 + (i % 4) * 0.08;
      const particle: Particle = { mesh, velocity, life: duration, duration, spin: (i % 2 === 0 ? 1 : -1) * (1.6 + i * 0.07) };
      this.particles.push(particle);
      this.group.add(mesh);
    }
  }

  spawnDust(position: THREE.Vector3, velocity: THREE.Vector3): void {
    if (this.particles.length >= 180) this.removeParticle(0);
    const mesh = new THREE.Mesh(this.dustGeometry, this.particleMaterial.clone());
    mesh.material.color.set('#c19373');
    mesh.material.opacity = 0.42;
    mesh.position.copy(position);
    mesh.position.y += 0.16;
    const drift = new THREE.Vector3(-velocity.x * 0.13, 0.16, -velocity.z * 0.13);
    const particle: Particle = { mesh, velocity: drift, life: 0.32, duration: 0.32, spin: 2.6 };
    this.particles.push(particle);
    this.group.add(mesh);
  }

  spawnPulse(position: THREE.Vector3, color: THREE.ColorRepresentation, maxScale = 6, duration = 0.9): void {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(this.pulseGeometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(position.x, Math.max(SURFACE_BASE_Y + 0.04, position.y + 0.04), position.z);
    mesh.scale.setScalar(0.2);
    const pulse: Pulse = { mesh, material, life: duration, duration, maxScale };
    this.pulses.push(pulse);
    this.group.add(mesh);
  }

  update(delta: number, reducedMotion: boolean): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.life -= delta;
      particle.mesh.position.addScaledVector(particle.velocity, delta);
      particle.velocity.y -= delta * 1.4;
      particle.mesh.rotation.x += delta * particle.spin;
      particle.mesh.rotation.z -= delta * particle.spin * 0.7;
      const alpha = Math.max(0, particle.life / particle.duration);
      particle.mesh.scale.setScalar(reducedMotion ? 0.8 : 0.5 + alpha * 0.6);
      const material = particle.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = alpha * (material.color.getHex() === 0xc19373 ? 0.42 : 0.9);
      if (particle.life <= 0) this.removeParticle(i);
    }
    for (let i = this.pulses.length - 1; i >= 0; i -= 1) {
      const pulse = this.pulses[i];
      pulse.life -= delta;
      const progress = 1 - Math.max(0, pulse.life / pulse.duration);
      pulse.mesh.scale.setScalar(0.2 + progress * pulse.maxScale);
      pulse.material.opacity = (1 - progress) * 0.72;
      if (pulse.life <= 0) {
        this.group.remove(pulse.mesh);
        pulse.material.dispose();
        this.pulses.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const particle of this.particles) {
      this.group.remove(particle.mesh);
      disposeParticleMaterial(particle.mesh);
    }
    this.particles.length = 0;
    for (const pulse of this.pulses) {
      this.group.remove(pulse.mesh);
      pulse.material.dispose();
    }
    this.pulses.length = 0;
  }

  dispose(): void {
    this.clear();
    this.particleGeometry.dispose();
    this.dustGeometry.dispose();
    this.pulseGeometry.dispose();
    this.particleMaterial.dispose();
    disposeObject3D(this.group);
  }

  private removeParticle(index: number): void {
    const particle = this.particles[index];
    if (!particle) return;
    this.group.remove(particle.mesh);
    disposeParticleMaterial(particle.mesh);
    this.particles.splice(index, 1);
  }
}

function disposeParticleMaterial(mesh: THREE.Mesh): void {
  const material = mesh.material;
  if (Array.isArray(material)) material.forEach((item) => item.dispose());
  else material.dispose();
}
