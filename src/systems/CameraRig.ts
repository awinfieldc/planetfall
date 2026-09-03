import * as THREE from 'three';
import type { MissionState } from '../game/types';

export class CameraRig {
  private readonly desiredPosition = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly shakeOffset = new THREE.Vector3();
  private readonly planetTarget = new THREE.Vector3(0, -5.5, 0);
  private trauma = 0;
  private fovPunch = 0;
  private readonly baseFov = 48;

  constructor(private readonly camera: THREE.PerspectiveCamera) {
    this.camera.fov = this.baseFov;
  }

  snapToTitle(): void {
    this.camera.position.set(22, 8.5, 28);
    this.camera.lookAt(this.planetTarget);
  }

  snapTo(target: THREE.Vector3, state: MissionState): void {
    if (state === 'title' || state === 'briefing') {
      this.snapToTitle();
      return;
    }
    this.desiredPosition.copy(target).add(state === 'orbitalFlight' || state === 'atmosphericApproach' ? new THREE.Vector3(4, 3, 8) : new THREE.Vector3(0, 7.4, 10.6));
    this.camera.position.copy(this.desiredPosition);
    this.lookTarget.copy(target).add(new THREE.Vector3(0, 1, -2));
    this.camera.lookAt(this.lookTarget);
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  addFovPunch(amount: number): void {
    this.fovPunch = Math.min(9, this.fovPunch + amount);
  }

  update(delta: number, state: MissionState, target: THREE.Vector3, lookBias: THREE.Vector2, elapsed: number, reducedMotion: boolean): void {
    if (state === 'title' || state === 'briefing') {
      const orbit = elapsed * 0.045;
      this.desiredPosition.set(22 * Math.cos(orbit), 8.5 + Math.sin(elapsed * 0.11) * 1.2, 28 * Math.sin(orbit) + 8);
      this.lookTarget.copy(this.planetTarget);
    } else if (state === 'orbitalFlight' || state === 'atmosphericApproach' || state === 'landing') {
      this.desiredPosition.copy(target).add(new THREE.Vector3(4.8 + lookBias.x * 2.4, 3.1 - lookBias.y * 1.4, 8.6));
      this.lookTarget.copy(target).add(new THREE.Vector3(lookBias.x * 3.2, 0.8 - lookBias.y * 1.8, -6.5));
    } else if (state === 'launch' || state === 'escape') {
      this.desiredPosition.copy(target).add(new THREE.Vector3(6.2, 4.3, 11.2));
      this.lookTarget.copy(target).add(new THREE.Vector3(0, 0.4, -4.4));
    } else if (state === 'victory') {
      const orbit = elapsed * 0.08;
      this.desiredPosition.set(19 * Math.cos(orbit), 9.4 + Math.sin(elapsed * 0.13) * 1.1, 24 * Math.sin(orbit) + 5);
      this.lookTarget.copy(this.planetTarget);
    } else {
      this.desiredPosition.copy(target).add(new THREE.Vector3(0, 7.7 - lookBias.y * 1.2, 10.8 + lookBias.y * 1.4));
      this.lookTarget.copy(target).add(new THREE.Vector3(lookBias.x * 3.1, 1.1 - lookBias.y * 1.7, -2.7));
    }

    const follow = 1 - Math.exp(-delta / (state === 'title' || state === 'briefing' || state === 'victory' ? 0.3 : 0.16));
    this.camera.position.lerp(this.desiredPosition, follow);
    this.trauma = Math.max(0, this.trauma - delta * 1.4);
    this.fovPunch *= Math.exp(-delta / 0.2);
    this.camera.fov = this.baseFov + this.fovPunch;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.lookTarget);

    if (!reducedMotion && this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      this.shakeOffset.set(
        pseudoNoise(elapsed * 14, 1) * shake * 0.42,
        pseudoNoise(elapsed * 16, 2) * shake * 0.28,
        pseudoNoise(elapsed * 12, 3) * shake * 0.18,
      );
      this.camera.position.add(this.shakeOffset);
    }
  }
}

function pseudoNoise(time: number, seed: number): number {
  const value = Math.sin(time * 12.9898 + seed * 78.233) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}
