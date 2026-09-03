import * as THREE from 'three';
import { createSeededRandom } from '../utils/random';

export const COLORS = {
  space: '#071019',
  ink: '#0a1116',
  cream: '#f4e9cf',
  amber: '#e6a94d',
  amberBright: '#ffd47a',
  rust: '#9c4f3f',
  clay: '#6f3f39',
  sand: '#9b7157',
  sandLight: '#be8f69',
  cyan: '#79d1c6',
  cyanBright: '#b8fff1',
  danger: '#e85e52',
  cloud: '#263d48',
} as const;

export type MaterialSet = {
  cream: THREE.MeshStandardMaterial;
  amber: THREE.MeshStandardMaterial;
  cyan: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  warmMetal: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
};

export function createMaterialSet(): MaterialSet {
  return {
    cream: new THREE.MeshStandardMaterial({ color: COLORS.cream, roughness: 0.44, metalness: 0.23 }),
    amber: new THREE.MeshStandardMaterial({ color: COLORS.amber, roughness: 0.38, metalness: 0.28, emissive: '#3b1e08', emissiveIntensity: 0.28 }),
    cyan: new THREE.MeshStandardMaterial({ color: COLORS.cyan, roughness: 0.3, metalness: 0.35, emissive: '#164f4c', emissiveIntensity: 0.55 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: '#17232a', roughness: 0.58, metalness: 0.76 }),
    warmMetal: new THREE.MeshStandardMaterial({ color: '#8c7a65', roughness: 0.5, metalness: 0.68 }),
    rust: new THREE.MeshStandardMaterial({ color: COLORS.rust, roughness: 0.72, metalness: 0.18 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#17333b', roughness: 0.1, metalness: 0.18, transmission: 0.22, transparent: true, opacity: 0.92, emissive: '#0b2a31', emissiveIntensity: 0.5 }),
  };
}

export function createRadialTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create radial texture.');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 237, 170, 1)');
  gradient.addColorStop(0.18, 'rgba(255, 174, 67, 0.92)');
  gradient.addColorStop(0.5, 'rgba(218, 74, 39, 0.35)');
  gradient.addColorStop(1, 'rgba(30, 10, 3, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createPlanetTexture(seed: number, size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size / 2;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create planet texture.');
  const rng = createSeededRandom(seed ^ 0x41d7);

  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#362a31');
  gradient.addColorStop(0.48, '#725041');
  gradient.addColorStop(1, '#2a222a');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 92; i += 1) {
    const x = rng() * canvas.width;
    const y = rng() * canvas.height;
    const radius = 5 + rng() * 42;
    const crater = context.createRadialGradient(x - radius * 0.24, y - radius * 0.24, radius * 0.1, x, y, radius);
    const tone = 56 + Math.floor(rng() * 50);
    crater.addColorStop(0, `rgba(${tone + 38}, ${tone + 20}, ${tone + 16}, 0.34)`);
    crater.addColorStop(0.62, `rgba(${tone}, ${tone - 8}, ${tone - 5}, 0.24)`);
    crater.addColorStop(1, 'rgba(20, 15, 18, 0)');
    context.fillStyle = crater;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  context.globalAlpha = 0.22;
  context.strokeStyle = '#d49b6d';
  context.lineWidth = 2;
  for (let y = 18; y < canvas.height; y += 30) {
    context.beginPath();
    context.moveTo(0, y);
    for (let x = 0; x <= canvas.width; x += 32) {
      context.lineTo(x, y + Math.sin(x * 0.028 + y) * 7);
    }
    context.stroke();
  }
  context.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createSurfaceTexture(seed: number, size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create surface texture.');
  const rng = createSeededRandom(seed ^ 0x71b3);
  context.fillStyle = '#694b40';
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 750; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const shade = 78 + Math.floor(rng() * 56);
    context.fillStyle = `rgba(${shade + 18}, ${shade}, ${shade - 8}, ${0.08 + rng() * 0.13})`;
    const r = 1 + rng() * 5;
    context.fillRect(x, y, r, r * (0.35 + rng() * 1.8));
  }
  context.globalAlpha = 0.22;
  context.strokeStyle = '#d1a47c';
  context.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 34) {
    context.beginPath();
    context.moveTo(i, 0);
    context.lineTo(i + size, size);
    context.stroke();
  }
  context.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.6, 2.2);
  return texture;
}

export function createStarField(seed: number, count: number, radius = 155): THREE.Points {
  const rng = createSeededRandom(seed ^ 0x6f1a);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const distance = radius * (0.76 + rng() * 0.28);
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * distance;
    positions[i * 3 + 1] = Math.cos(phi) * distance;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * distance;
    color.setHSL(0.11 + rng() * 0.52, 0.28 + rng() * 0.32, 0.58 + rng() * 0.35);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size: 0.22, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false });
  const points = new THREE.Points(geometry, material);
  points.name = 'PF_STAR_FIELD';
  return points;
}

export function createAtmosphere(radius: number): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(radius, 48, 32);
  const material = new THREE.ShaderMaterial({
    uniforms: { glowColor: { value: new THREE.Color('#77c8d0') }, intensity: { value: 0.78 } },
    vertexShader: `varying vec3 vWorldNormal; varying vec3 vViewDirection; void main(){ vec4 worldPosition = modelMatrix * vec4(position,1.0); vWorldNormal = normalize(mat3(modelMatrix) * normal); vViewDirection = normalize(cameraPosition - worldPosition.xyz); gl_Position = projectionMatrix * viewMatrix * worldPosition; }`,
    fragmentShader: `uniform vec3 glowColor; uniform float intensity; varying vec3 vWorldNormal; varying vec3 vViewDirection; void main(){ float rim = pow(1.0 - max(dot(normalize(vWorldNormal), normalize(vViewDirection)), 0.0), 2.35); gl_FragColor = vec4(glowColor, rim * intensity); }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PF_ATMOSPHERE';
  return mesh;
}

export function createBeaconSprite(color: string): THREE.Sprite {
  const material = new THREE.SpriteMaterial({ map: createRadialTexture(96), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.82 });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(4.5, 4.5, 1);
  return sprite;
}

export function createLine(points: THREE.Vector3[], color: string, opacity = 0.65): THREE.Line {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  return new THREE.Line(geometry, material);
}
