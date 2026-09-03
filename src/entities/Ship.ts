import * as THREE from 'three';
import { COLORS, createMaterialSet, createRadialTexture } from '../assets/ProceduralKit';
import { SHIP_FLIGHT_ACCELERATION, SHIP_FLIGHT_SPEED, SHIP_LANDED_POSITION, SHIP_START_POSITION } from '../game/constants';
import type { InputIntent } from '../game/types';
import { disposeObject3D } from '../utils/dispose';

export class Ship {
  readonly group = new THREE.Group();
  readonly velocity = new THREE.Vector3();
  readonly forward = new THREE.Vector3(0, 0, -1);
  readonly thrusterIntensity = { value: 0 };

  private readonly bodyMaterial: THREE.MeshStandardMaterial;
  private readonly accentMaterial: THREE.MeshStandardMaterial;
  private readonly glassMaterial: THREE.MeshPhysicalMaterial;
  private readonly engineSprites: THREE.Sprite[] = [];
  private readonly engineLights: THREE.PointLight[] = [];
  private readonly originalScale = new THREE.Vector3(1, 1, 1);
  private launchElapsed = 0;

  constructor() {
    const materials = createMaterialSet();
    this.bodyMaterial = materials.cream;
    this.accentMaterial = materials.amber;
    this.glassMaterial = materials.glass;
    this.group.name = 'PF_EXPLORATION_SHIP';

    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 1.55, 5, 12), this.bodyMaterial);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.scale.set(1, 1, 1.08);
    fuselage.castShadow = true;
    fuselage.receiveShadow = true;
    this.group.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.05, 8), this.accentMaterial);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -1.22;
    nose.castShadow = true;
    this.group.add(nose);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 10), this.glassMaterial);
    cockpit.scale.set(1.12, 0.48, 1.22);
    cockpit.position.set(0, 0.46, -0.24);
    cockpit.castShadow = true;
    this.group.add(cockpit);

    const wingGeometry = new THREE.BoxGeometry(2.9, 0.11, 0.74);
    const wings = new THREE.Mesh(wingGeometry, this.bodyMaterial);
    wings.position.set(0, -0.02, 0.18);
    wings.rotation.y = 0.05;
    wings.castShadow = true;
    this.group.add(wings);

    const wingTips = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.18), this.accentMaterial);
    wingTips.position.set(0, 0.02, 0.18);
    this.group.add(wingTips);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.52), this.accentMaterial);
    tailFin.position.set(0, 0.42, 0.7);
    tailFin.rotation.x = -0.22;
    tailFin.castShadow = true;
    this.group.add(tailFin);

    const enginePodGeometry = new THREE.CylinderGeometry(0.2, 0.25, 0.9, 10);
    for (const x of [-0.7, 0.7]) {
      const pod = new THREE.Mesh(enginePodGeometry, materials.darkMetal);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(x, -0.08, 0.85);
      pod.castShadow = true;
      this.group.add(pod);
      const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: createRadialTexture(72), color: COLORS.amberBright, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      flare.scale.set(1.25, 1.25, 1);
      flare.position.set(x, -0.08, 1.35);
      this.engineSprites.push(flare);
      this.group.add(flare);
      const light = new THREE.PointLight(COLORS.amber, 0.8, 3.8, 2);
      light.position.copy(flare.position);
      this.engineLights.push(light);
      this.group.add(light);
    }

    const underside = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.7), materials.darkMetal);
    underside.position.y = -0.35;
    underside.position.z = 0.15;
    this.group.add(underside);
    this.group.scale.copy(this.originalScale);
    this.resetFlight();
  }

  resetFlight(): void {
    this.group.position.set(SHIP_START_POSITION.x, SHIP_START_POSITION.y, SHIP_START_POSITION.z);
    this.group.rotation.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    this.launchElapsed = 0;
    this.setThrusterIntensity(0.18);
    this.group.visible = true;
  }

  setLanded(): void {
    this.group.position.set(SHIP_LANDED_POSITION.x, SHIP_LANDED_POSITION.y, SHIP_LANDED_POSITION.z);
    this.group.rotation.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    this.launchElapsed = 0;
    this.setThrusterIntensity(0.06);
  }

  updateFlight(delta: number, intent: InputIntent, sensitivity: number, landingAssist: boolean): void {
    const target = new THREE.Vector3(
      intent.move.x * SHIP_FLIGHT_SPEED * (intent.boostHeld ? 1.8 : 1),
      intent.spaceHeld ? SHIP_FLIGHT_SPEED * 0.7 : -intent.move.y * 0.12,
      intent.move.y * SHIP_FLIGHT_SPEED * (intent.boostHeld ? 1.8 : 1),
    );
    target.x += intent.look.x * sensitivity * 1.2;
    const response = 1 - Math.exp(-SHIP_FLIGHT_ACCELERATION * delta);
    this.velocity.lerp(target, response);
    this.group.position.addScaledVector(this.velocity, delta);
    this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -11.5, 11.5);
    this.group.position.y = THREE.MathUtils.clamp(this.group.position.y, 1.7, 18);
    this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -2.5, SHIP_START_POSITION.z);

    if (landingAssist) {
      this.velocity.multiplyScalar(Math.exp(-delta * 2.8));
      this.group.position.x = THREE.MathUtils.damp(this.group.position.x, 0, 2.4, delta);
      this.group.position.y = THREE.MathUtils.damp(this.group.position.y, SHIP_LANDED_POSITION.y + 1.35, 1.7, delta);
      this.group.position.z = THREE.MathUtils.damp(this.group.position.z, 0, 2.2, delta);
    }

    const speed = this.velocity.length();
    if (speed > 0.04) {
      this.group.rotation.y = THREE.MathUtils.damp(this.group.rotation.y, Math.atan2(this.velocity.x, -this.velocity.z), 8, delta);
      this.group.rotation.x = THREE.MathUtils.damp(this.group.rotation.x, -this.velocity.y * 0.025, 5, delta);
      this.group.rotation.z = THREE.MathUtils.damp(this.group.rotation.z, -this.velocity.x * 0.035, 5, delta);
    }
    this.setThrusterIntensity(0.2 + Math.min(1, speed / (SHIP_FLIGHT_SPEED * 1.4)) * 0.8);
  }

  updateLanded(elapsed: number): void {
    this.group.position.y = SHIP_LANDED_POSITION.y + Math.sin(elapsed * 1.6) * 0.025;
    this.group.rotation.z = Math.sin(elapsed * 0.8) * 0.004;
    this.setThrusterIntensity(0.05);
  }

  updateLaunch(delta: number): number {
    this.launchElapsed += delta;
    const progress = Math.min(this.launchElapsed / 5.3, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    this.group.position.y = SHIP_LANDED_POSITION.y + ease * 31;
    this.group.position.z = 5.4 + Math.sin(progress * Math.PI) * 1.8;
    this.group.rotation.x = -0.12 - progress * 0.1;
    this.setThrusterIntensity(0.75 + progress * 0.25);
    return progress;
  }

  setThrusterIntensity(value: number): void {
    this.thrusterIntensity.value = value;
    this.engineSprites.forEach((sprite, index) => {
      sprite.material.opacity = 0.15 + value * 0.82;
      const scale = 0.65 + value * (0.6 + index * 0.04);
      sprite.scale.set(scale, scale, 1);
    });
    this.engineLights.forEach((light) => {
      light.intensity = value * 1.5;
    });
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
