import * as THREE from 'three';
import { COLORS, createMaterialSet } from '../assets/ProceduralKit';
import type { ArtifactPlacement } from '../game/constants';
import { disposeObject3D } from '../utils/dispose';

export class Artifact {
  readonly group = new THREE.Group();
  readonly position = new THREE.Vector3();
  readonly index: number;
  readonly label: string;
  collected = false;

  private readonly core: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private readonly light: THREE.PointLight;
  private readonly baseY: number;
  private collectElapsed = 0;
  private collecting = false;

  constructor(index: number, placement: ArtifactPlacement, baseY: number) {
    this.index = index;
    this.label = placement.label;
    this.position.set(placement.x, baseY + 0.05, placement.z);
    this.baseY = this.position.y;
    const materials = createMaterialSet();
    this.group.name = `PF_ARTIFACT_${index + 1}`;
    this.group.position.copy(this.position);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.64, 0.18, 8), materials.darkMetal);
    plinth.position.y = 0.1;
    plinth.castShadow = true;
    this.group.add(plinth);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 28), materials.amber);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.25;
    this.group.add(collar);

    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), materials.cyan);
    this.core.position.y = 0.72;
    this.core.scale.set(0.72, 1.4, 0.72);
    this.core.rotation.set(0.22, 0.3 + index * 0.45, 0.08);
    this.core.castShadow = true;
    this.group.add(this.core);

    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.025, 8, 36), new THREE.MeshBasicMaterial({ color: COLORS.cyanBright, transparent: true, opacity: 0.7 }));
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 0.72;
    this.group.add(this.halo);
    this.light = new THREE.PointLight(COLORS.cyan, 1.25, 4.2, 2);
    this.light.position.y = 0.7;
    this.group.add(this.light);
  }

  update(delta: number, elapsed: number, reducedMotion: boolean): void {
    if (this.collected && !this.collecting) return;
    if (this.collecting) {
      this.collectElapsed += delta;
      const progress = Math.min(this.collectElapsed / 0.42, 1);
      this.group.scale.setScalar(1 + progress * 0.9);
      this.group.position.y = this.baseY + progress * 1.6;
      const opacity = 1 - progress;
      this.setOpacity(opacity);
      if (progress >= 1) {
        this.collecting = false;
        this.group.visible = false;
      }
      return;
    }
    if (!reducedMotion) {
      this.core.rotation.y += delta * 0.7;
      this.halo.rotation.z += delta * 0.55;
      this.group.position.y = this.baseY + Math.sin(elapsed * 2.4 + this.index * 0.65) * 0.1;
      this.light.intensity = 1.15 + Math.sin(elapsed * 3.5 + this.index) * 0.35;
    }
  }

  collect(): void {
    if (this.collected || this.collecting) return;
    this.collected = true;
    this.collecting = true;
    this.collectElapsed = 0;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible && !this.collected;
  }

  private setOpacity(opacity: number): void {
    this.group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (!material) return;
      const materials = Array.isArray(material) ? material : [material];
      for (const item of materials) {
        item.transparent = true;
        item.opacity = opacity;
      }
    });
  }

  dispose(): void {
    disposeObject3D(this.group);
  }
}
