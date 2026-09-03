import * as THREE from 'three';
import { COLORS, createAtmosphere, createLine, createMaterialSet, createPlanetTexture, createStarField, createSurfaceTexture } from '../assets/ProceduralKit';
import { PLANET_CENTER_Y, PLANET_RADIUS, SURFACE_BASE_Y, SURFACE_HALF_DEPTH, SURFACE_HALF_WIDTH, sampleSurfaceHeight } from '../game/constants';
import { disposeObject3D } from '../utils/dispose';

export class Planet {
  readonly group = new THREE.Group();
  readonly surfaceGroup = new THREE.Group();
  readonly center = new THREE.Vector3(0, PLANET_CENTER_Y, 0);
  readonly landingPad = new THREE.Vector3(0, SURFACE_BASE_Y + 0.05, 0);

  private readonly planetMesh: THREE.Mesh;
  private readonly atmosphere: THREE.Mesh;
  private readonly beacon: THREE.Group;
  private readonly beaconLight: THREE.PointLight;
  private readonly rng: () => number;
  private readonly materials = createMaterialSet();
  private readonly surfaceTerrain: THREE.Mesh;
  private readonly surfaceTexture: THREE.CanvasTexture;
  private readonly starField: THREE.Points;

  constructor(readonly seed: number) {
    this.rng = (() => {
      let state = (seed ^ 0xa34f21) >>> 0;
      return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    })();

    this.group.name = 'PF_PLANET_SYSTEM';
    this.group.add(this.createOrbitalBackplate());

    this.planetMesh = new THREE.Mesh(
      new THREE.SphereGeometry(PLANET_RADIUS, 64, 40),
      new THREE.MeshStandardMaterial({ map: createPlanetTexture(seed), roughness: 0.94, metalness: 0.03 }),
    );
    this.planetMesh.position.copy(this.center);
    this.planetMesh.castShadow = true;
    this.planetMesh.receiveShadow = true;
    this.planetMesh.name = 'PF_CINDER_PLANET';
    this.group.add(this.planetMesh);

    this.atmosphere = createAtmosphere(PLANET_RADIUS * 1.07);
    this.atmosphere.position.copy(this.center);
    this.group.add(this.atmosphere);

    this.starField = createStarField(seed, 760, 148);
    this.group.add(this.starField);

    this.surfaceTexture = createSurfaceTexture(seed);
    this.surfaceTerrain = new THREE.Mesh(
      this.createTerrainGeometry(),
      new THREE.MeshStandardMaterial({ map: this.surfaceTexture, color: '#a37a5d', roughness: 0.88, metalness: 0.02 }),
    );
    this.surfaceTerrain.receiveShadow = true;
    this.surfaceTerrain.name = 'PF_SURFACE_PATCH';
    this.surfaceGroup.name = 'PF_SURFACE_SYSTEM';
    this.surfaceGroup.add(this.surfaceTerrain);
    this.surfaceGroup.add(this.createLandingPad());
    this.surfaceGroup.add(this.createLandmarks());
    this.surfaceGroup.add(this.createRockField());
    this.beacon = this.createBeacon();
    this.surfaceGroup.add(this.beacon);
    this.group.add(this.surfaceGroup);
    this.setSurfaceVisible(false);
    this.beaconLight = this.beacon.userData.light as THREE.PointLight;
  }

  setSurfaceVisible(visible: boolean): void {
    this.surfaceGroup.visible = visible;
  }

  sampleHeight(x: number, z: number): number {
    return SURFACE_BASE_Y + sampleSurfaceHeight(x, z, this.seed);
  }

  update(delta: number, elapsed: number, reducedMotion: boolean): void {
    if (!reducedMotion) {
      this.planetMesh.rotation.y += delta * 0.012;
      this.atmosphere.rotation.y -= delta * 0.004;
      this.starField.rotation.y += delta * 0.0014;
    }
    this.beacon.rotation.y += delta * 0.8;
    this.beaconLight.intensity = 3.2 + Math.sin(elapsed * 5.2) * 0.8;
    this.beacon.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.035);
  }

  dispose(): void {
    disposeObject3D(this.group);
    for (const material of Object.values(this.materials)) material.dispose();
  }

  private createOrbitalBackplate(): THREE.Group {
    const group = new THREE.Group();
    const haze = new THREE.Mesh(
      new THREE.PlaneGeometry(96, 58),
      new THREE.MeshBasicMaterial({ color: '#0a171e', transparent: true, opacity: 0.36, depthWrite: false }),
    );
    haze.position.set(0, 5, -42);
    group.add(haze);

    const horizon = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const line = createLine([
        new THREE.Vector3(-40, -6 + i * 1.6, -36),
        new THREE.Vector3(40, -6 + i * 1.6, -36),
      ], i % 2 === 0 ? '#16313b' : '#10242c', 0.23);
      horizon.add(line);
    }
    group.add(horizon);
    return group;
  }

  private createTerrainGeometry(): THREE.BufferGeometry {
    const segmentsX = 46;
    const segmentsZ = 40;
    const vertexCount = (segmentsX + 1) * (segmentsZ + 1);
    const positions = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indices: number[] = [];
    let vertex = 0;
    for (let zIndex = 0; zIndex <= segmentsZ; zIndex += 1) {
      const z = -SURFACE_HALF_DEPTH + (zIndex / segmentsZ) * SURFACE_HALF_DEPTH * 2;
      for (let xIndex = 0; xIndex <= segmentsX; xIndex += 1) {
        const x = -SURFACE_HALF_WIDTH + (xIndex / segmentsX) * SURFACE_HALF_WIDTH * 2;
        const offset = vertex * 3;
        positions[offset] = x;
        positions[offset + 1] = this.sampleHeight(x, z);
        positions[offset + 2] = z;
        uvs[vertex * 2] = xIndex / segmentsX;
        uvs[vertex * 2 + 1] = zIndex / segmentsZ;
        vertex += 1;
      }
    }
    for (let zIndex = 0; zIndex < segmentsZ; zIndex += 1) {
      for (let xIndex = 0; xIndex < segmentsX; xIndex += 1) {
        const a = zIndex * (segmentsX + 1) + xIndex;
        const b = a + 1;
        const c = a + segmentsX + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  private createLandingPad(): THREE.Group {
    const pad = new THREE.Group();
    pad.name = 'PF_LANDING_PAD';
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.18, 32), this.materials.darkMetal);
    base.position.set(0, SURFACE_BASE_Y + 0.12, 0);
    base.receiveShadow = true;
    pad.add(base);

    const inner = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.42, 40), new THREE.MeshBasicMaterial({ color: COLORS.amber, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(0, SURFACE_BASE_Y + 0.22, 0);
    pad.add(inner);
    const crossMaterial = new THREE.MeshBasicMaterial({ color: '#d4b07b', transparent: true, opacity: 0.65 });
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.015, 0.08), crossMaterial);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 3.35), crossMaterial);
    crossA.position.set(0, SURFACE_BASE_Y + 0.22, 0);
    crossB.position.set(0, SURFACE_BASE_Y + 0.22, 0);
    pad.add(crossA, crossB);
    return pad;
  }

  private createBeacon(): THREE.Group {
    const beacon = new THREE.Group();
    beacon.name = 'PF_LANDING_BEACON';
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.6, 8), this.materials.warmMetal);
    mast.position.set(0, SURFACE_BASE_Y + 2.05, -0.2);
    beacon.add(mast);
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), this.materials.amber);
    cap.position.set(0, SURFACE_BASE_Y + 3.86, -0.2);
    beacon.add(cap);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 8, 32), new THREE.MeshBasicMaterial({ color: COLORS.amberBright, transparent: true, opacity: 0.8 }));
    halo.rotation.x = Math.PI / 2;
    halo.position.copy(cap.position);
    beacon.add(halo);
    const light = new THREE.PointLight(COLORS.amberBright, 3.2, 13, 2);
    light.position.copy(cap.position);
    beacon.add(light);
    beacon.userData.light = light;
    return beacon;
  }

  private createLandmarks(): THREE.Group {
    const landmarks = new THREE.Group();
    landmarks.name = 'PF_SURVEY_LANDMARKS';
    const positions = [
      { x: -12.1, z: -6.9, color: COLORS.rust, label: 'WEST PYLON' },
      { x: 11.8, z: 5.7, color: COLORS.cyan, label: 'SCAN MAST' },
      { x: -11.7, z: 8.4, color: COLORS.amber, label: 'NORTH RELAY' },
    ];
    for (const position of positions) {
      const landmark = new THREE.Group();
      landmark.name = position.label;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.28, 8), this.materials.darkMetal);
      base.position.set(position.x, this.sampleHeight(position.x, position.z) + 0.14, position.z);
      landmark.add(base);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.4, 8), this.materials.warmMetal);
      mast.position.set(position.x, this.sampleHeight(position.x, position.z) + 1.3, position.z);
      landmark.add(mast);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 0.035), new THREE.MeshStandardMaterial({ color: position.color, emissive: position.color, emissiveIntensity: 0.18, roughness: 0.56 }));
      flag.position.set(position.x + 0.28, this.sampleHeight(position.x, position.z) + 2.04, position.z);
      landmark.add(flag);
      landmarks.add(landmark);
    }
    const beaconTrail = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-14, SURFACE_BASE_Y + 0.03, 0),
        new THREE.Vector3(14, SURFACE_BASE_Y + 0.03, 0),
      ]),
      new THREE.LineDashedMaterial({ color: '#e7bd76', transparent: true, opacity: 0.16, dashSize: 0.55, gapSize: 0.9 }),
    );
    beaconTrail.computeLineDistances();
    landmarks.add(beaconTrail);
    return landmarks;
  }

  private createRockField(): THREE.Group {
    const rocks = new THREE.Group();
    rocks.name = 'PF_ROCK_FIELD';
    const geometry = new THREE.DodecahedronGeometry(0.42, 0);
    const material = new THREE.MeshStandardMaterial({ color: '#574047', roughness: 0.97, metalness: 0.02 });
    const instances = new THREE.InstancedMesh(geometry, material, 38);
    const transform = new THREE.Object3D();
    for (let i = 0; i < 38; i += 1) {
      const x = (this.rng() - 0.5) * (SURFACE_HALF_WIDTH * 2 - 1);
      const z = (this.rng() - 0.5) * (SURFACE_HALF_DEPTH * 2 - 1);
      if (Math.hypot(x, z) < 3.6) {
        transform.position.set(0, 0, 0);
        transform.rotation.set(0, 0, 0);
        transform.scale.setScalar(0);
        transform.updateMatrix();
        instances.setMatrixAt(i, transform.matrix);
        continue;
      }
      const scale = 0.35 + this.rng() * 1.4;
      transform.position.set(x, this.sampleHeight(x, z) + scale * 0.34, z);
      transform.rotation.set(this.rng() * 0.3, this.rng() * Math.PI, this.rng() * 0.25);
      transform.scale.set(scale * 1.1, scale * (0.55 + this.rng() * 0.45), scale * 0.85);
      transform.updateMatrix();
      instances.setMatrixAt(i, transform.matrix);
    }
    instances.instanceMatrix.needsUpdate = true;
    instances.castShadow = true;
    instances.receiveShadow = true;
    rocks.add(instances);
    return rocks;
  }
}
