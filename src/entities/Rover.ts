import * as THREE from 'three';
import { COLORS, createMaterialSet } from '../assets/ProceduralKit';
import { ROVER_ACCELERATION, ROVER_MAX_SPEED, ROVER_START_POSITION, ROVER_TURN_SPEED, SURFACE_HALF_DEPTH, SURFACE_HALF_WIDTH } from '../game/constants';
import type { InputIntent } from '../game/types';
import { disposeObject3D } from '../utils/dispose';

export class Rover {
  readonly group = new THREE.Group();
  readonly velocity = new THREE.Vector3();
  readonly forward = new THREE.Vector3(0, 0, -1);

  private readonly chassisMaterial: THREE.MeshStandardMaterial;
  private readonly wheelMaterial: THREE.MeshStandardMaterial;
  private readonly scanMaterial: THREE.MeshStandardMaterial;
  private readonly wheels: THREE.Mesh[] = [];
  private readonly wheelGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 12);
  private readonly targetVelocity = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private stuckTime = 0;
  private readonly home = new THREE.Vector3();

  constructor(private readonly sampleHeight: (x: number, z: number) => number) {
    const materials = createMaterialSet();
    this.chassisMaterial = materials.darkMetal;
    this.wheelMaterial = new THREE.MeshStandardMaterial({ color: '#252c2d', roughness: 0.88, metalness: 0.42 });
    this.scanMaterial = materials.cyan;
    this.group.name = 'PF_RECOVERY_ROVER';

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.38, 2.1), this.chassisMaterial);
    chassis.position.y = 0.66;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.group.add(chassis);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.28, 0.7), materials.cream);
    nose.position.set(0, 0.86, -0.7);
    nose.rotation.x = -0.12;
    nose.castShadow = true;
    this.group.add(nose);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.26, 0.82), materials.glass);
    canopy.position.set(0, 1.02, -0.1);
    canopy.rotation.x = -0.18;
    canopy.castShadow = true;
    this.group.add(canopy);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.18), materials.amber);
    bumper.position.set(0, 0.55, -1.08);
    this.group.add(bumper);

    const wheelPositions = [
      [-0.84, 0.64],
      [0.84, 0.64],
      [-0.84, -0.66],
      [0.84, -0.66],
    ];
    for (const [x, z] of wheelPositions) {
      const wheel = new THREE.Mesh(this.wheelGeometry, this.wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.42, z);
      wheel.castShadow = true;
      this.wheels.push(wheel);
      this.group.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 10), this.scanMaterial);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(x * 1.01, 0.42, z);
      this.group.add(hub);
    }

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.55, 10), materials.warmMetal);
    mast.position.set(0, 1.75, 0.34);
    mast.castShadow = true;
    this.group.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), this.scanMaterial);
    dish.position.set(0, 2.5, 0.34);
    dish.rotation.x = -0.34;
    this.group.add(dish);
    const scanLamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: COLORS.cyanBright }));
    scanLamp.position.set(0, 2.76, 0.2);
    this.group.add(scanLamp);
    const lampLight = new THREE.PointLight(COLORS.cyan, 0.72, 3.5, 2);
    lampLight.position.copy(scanLamp.position);
    this.group.add(lampLight);

    this.home.set(ROVER_START_POSITION.x, 0, ROVER_START_POSITION.z);
    this.reset();
  }

  reset(): void {
    this.group.position.set(ROVER_START_POSITION.x, this.sampleHeight(ROVER_START_POSITION.x, ROVER_START_POSITION.z) + 0.03, ROVER_START_POSITION.z);
    this.group.rotation.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    this.stuckTime = 0;
    this.group.visible = false;
  }

  deploy(): void {
    this.group.visible = true;
    this.resetMotion();
    this.group.position.set(ROVER_START_POSITION.x, this.sampleHeight(ROVER_START_POSITION.x, ROVER_START_POSITION.z) + 0.03, ROVER_START_POSITION.z);
  }

  resetMotion(): void {
    this.velocity.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
  }

  update(delta: number, intent: InputIntent, boostMultiplier: number): void {
    if (!this.group.visible) return;
    const throttle = -intent.move.y;
    this.group.rotation.y -= intent.move.x * ROVER_TURN_SPEED * delta * (0.52 + Math.min(1, Math.abs(throttle)) * 0.48);
    this.direction.set(Math.sin(this.group.rotation.y), 0, -Math.cos(this.group.rotation.y));
    const requested = Math.min(1, Math.abs(throttle)) * (intent.boostHeld ? boostMultiplier : 1);
    this.targetVelocity.copy(this.direction).multiplyScalar(Math.sign(throttle) * ROVER_MAX_SPEED * requested);
    const response = 1 - Math.exp(-ROVER_ACCELERATION * delta);
    this.velocity.lerp(this.targetVelocity, response);
    this.group.position.addScaledVector(this.velocity, delta);
    this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -SURFACE_HALF_WIDTH + 0.9, SURFACE_HALF_WIDTH - 0.9);
    this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -SURFACE_HALF_DEPTH + 0.9, SURFACE_HALF_DEPTH - 0.9);
    this.group.position.y = this.sampleHeight(this.group.position.x, this.group.position.z) + 0.03;
    this.forward.copy(this.direction);
    const speed = this.velocity.length();
    if (speed > 0.04) {
      this.wheels.forEach((wheel) => {
        wheel.rotation.x -= speed * delta * 3.8;
      });
    }
    if (speed < 0.06 && Math.abs(throttle) > 0.4) this.stuckTime += delta;
    else this.stuckTime = Math.max(0, this.stuckTime - delta * 2);
    if (this.stuckTime > 2.5 || !Number.isFinite(this.group.position.x)) this.unstick();
  }

  distanceTo(point: THREE.Vector3): number {
    return this.group.position.distanceTo(point);
  }

  unstick(): void {
    this.group.position.set(this.home.x, this.sampleHeight(this.home.x, this.home.z) + 0.03, this.home.z);
    this.resetMotion();
    this.stuckTime = 0;
  }

  dispose(): void {
    disposeObject3D(this.group);
    this.wheelGeometry.dispose();
  }
}
