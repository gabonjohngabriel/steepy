import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  applyThickToonOutline,
  computeSmoothNormals,
  type ThickOutlineOptions,
} from './outlineShader';

const loader = new GLTFLoader();
const templateCache = new Map<string, THREE.Group>();
const inFlightCache = new Map<string, Promise<THREE.Group | null>>();

function cloneTemplateWithFreshMaterials(template: THREE.Group): THREE.Group {
  const clone = template.clone(true);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => m.clone());
      } else if (obj.material) {
        obj.material = obj.material.clone();
      }
    }
  });
  return clone;
}

/**
 * Builds a cute toon-outlined procedural Three.js fallback mesh whenever a .glb
 * fails to load or 404s, ensuring the courtyard scene never breaks.
 * Grounded props rest at Y = 0; hanging props (parol, wind_chime) have pivot at top Y = 0.
 */
export function createFallbackModel(
  filename: string,
  toonMap: THREE.Texture,
  options?: ThickOutlineOptions
): THREE.Group {
  const group = new THREE.Group();
  group.name = `fallback_${filename}`;

  const addPart = (
    geometry: THREE.BufferGeometry,
    colorHex: number,
    pos: [number, number, number],
    rot?: [number, number, number],
    emissiveHex?: number
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: emissiveHex ?? 0x000000,
      emissiveIntensity: emissiveHex ? 0.6 : 0,
    });
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    group.add(mesh);
    return mesh;
  };

  if (filename.includes('owl')) {
    // Plump woodland owl herbalist (bottom at Y=0)
    addPart(new THREE.SphereGeometry(0.46, 14, 12), 0x8d674a, [0, 0.56, 0]);
    addPart(new THREE.SphereGeometry(0.32, 12, 10), 0x6ca074, [0, 0.42, 0.18]); // sage apron
    addPart(new THREE.SphereGeometry(0.34, 14, 12), 0x9c7454, [0, 1.08, 0.02]); // head
    addPart(new THREE.ConeGeometry(0.08, 0.16, 6), 0xf2b84b, [0, 1.02, 0.34], [Math.PI / 2, 0, 0]);
    addPart(new THREE.SphereGeometry(0.08, 10, 8), 0xfbf6ec, [-0.13, 1.12, 0.28]);
    addPart(new THREE.SphereGeometry(0.08, 10, 8), 0xfbf6ec, [0.13, 1.12, 0.28]);
  } else if (filename.includes('cottage')) {
    // Storybook apothecary cottage with porch (bottom at Y=0)
    addPart(new THREE.BoxGeometry(5.2, 2.7, 3.4), 0xf5ebd8, [0, 1.35, -0.3]);
    addPart(new THREE.ConeGeometry(4.1, 2.0, 4), 0xc86a4b, [0, 3.65, -0.3], [0, Math.PI / 4, 0]);
    addPart(new THREE.BoxGeometry(5.4, 0.25, 1.8), 0x8b6246, [0, 0.125, 1.5]); // porch deck
    addPart(new THREE.BoxGeometry(2.4, 1.0, 0.7), 0x9c6e4d, [0, 0.62, 1.65]); // brew counter
    addPart(new THREE.BoxGeometry(1.0, 1.0, 0.12), 0xffdfa0, [-1.4, 1.6, 1.42], undefined, 0xffc864);
    addPart(new THREE.BoxGeometry(1.0, 1.0, 0.12), 0xffdfa0, [1.4, 1.6, 1.42], undefined, 0xffc864);
  } else if (filename.includes('sapient_tree')) {
    addPart(new THREE.CylinderGeometry(0.28, 0.45, 2.1, 10), 0x7d5840, [0, 1.05, 0]);
    addPart(new THREE.DodecahedronGeometry(1.35, 1), 0x6ca074, [0, 2.75, 0]);
    addPart(new THREE.DodecahedronGeometry(1.05, 1), 0x84b582, [0.45, 3.55, 0.2]);
    addPart(new THREE.DodecahedronGeometry(0.85, 1), 0x5c8f65, [-0.4, 3.8, -0.15]);
  } else if (filename.includes('cat_cart')) {
    addPart(new THREE.BoxGeometry(2.1, 0.95, 1.15), 0xa6744c, [0, 0.72, 0]);
    addPart(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), 0x5c3e2c, [-0.85, 0.32, 0.6], [Math.PI / 2, 0, 0]);
    addPart(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), 0x5c3e2c, [0.85, 0.32, 0.6], [Math.PI / 2, 0, 0]);
    addPart(new THREE.BoxGeometry(2.3, 0.22, 1.4), 0xd17a88, [0, 2.15, 0]);
    addPart(new THREE.SphereGeometry(0.32, 12, 10), 0xf3d4a0, [0, 1.45, -0.1]); // cat merchant
  } else if (filename.includes('cafe_table')) {
    addPart(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 14), 0xb8845a, [0, 0.75, 0]);
    addPart(new THREE.CylinderGeometry(0.08, 0.12, 0.75, 8), 0x7d563c, [0, 0.375, 0]);
    addPart(new THREE.CylinderGeometry(0.22, 0.22, 0.45, 10), 0xc89568, [-0.82, 0.225, 0.1]);
    addPart(new THREE.CylinderGeometry(0.22, 0.22, 0.45, 10), 0xc89568, [0.82, 0.225, -0.1]);
    addPart(new THREE.ConeGeometry(1.15, 0.45, 10), 0xf2b84b, [0, 2.05, 0]);
    addPart(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), 0x7d563c, [0, 1.0, 0]);
  } else if (filename.includes('visitor_')) {
    const color = filename.includes('fox')
      ? 0xd47e3a
      : filename.includes('rabbit')
        ? 0x9c84b8
        : filename.includes('bear')
          ? 0x7a5b47
          : 0xc87d55;
    addPart(new THREE.CapsuleGeometry(0.32, 0.48, 8, 12), color, [0, 0.56, 0]);
    addPart(new THREE.SphereGeometry(0.28, 12, 10), 0xf5e8d5, [0, 1.05, 0.02]);
  } else if (filename.includes('decor_parol')) {
    // Hanging pivot at top Y = 0!
    addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), 0x5c4230, [0, -0.14, 0]);
    addPart(new THREE.OctahedronGeometry(0.32, 0), 0xf2b84b, [0, -0.55, 0], undefined, 0xf2b84b);
  } else if (filename.includes('decor_wind_chime')) {
    // Hanging pivot at top Y = 0!
    addPart(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 6), 0x6b5344, [0, -0.1, 0]);
    addPart(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10), 0xc89568, [0, -0.22, 0]);
    addPart(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6), 0xe6d4b5, [-0.07, -0.45, 0]);
    addPart(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), 0x84b582, [0.07, -0.48, 0]);
  } else if (filename.includes('decor_rug')) {
    addPart(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 18), 0xd48e5e, [0, 0.02, 0]);
  } else if (filename.includes('decor_fairy_arch')) {
    addPart(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8), 0x7d5840, [-1.1, 1.1, 0]);
    addPart(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8), 0x7d5840, [1.1, 1.1, 0]);
    addPart(
      new THREE.TorusGeometry(1.1, 0.1, 8, 18, Math.PI),
      0x7d5840,
      [0, 2.15, 0]
    );
  } else if (filename.includes('decor_lantern_post')) {
    addPart(new THREE.CylinderGeometry(0.06, 0.09, 1.75, 8), 0x3b3532, [0, 0.875, 0]);
    addPart(new THREE.BoxGeometry(0.28, 0.34, 0.28), 0xffe29c, [0, 1.88, 0], undefined, 0xf2b84b);
  } else {
    // Cozy tabletop/ground prop fallback
    addPart(new THREE.CylinderGeometry(0.24, 0.2, 0.36, 12), 0xc86a4b, [0, 0.18, 0]);
    addPart(new THREE.SphereGeometry(0.2, 10, 8), 0x6ca074, [0, 0.42, 0]);
  }

  applyThickToonOutline(group, toonMap, options);
  return group;
}

async function fetchTemplate(filename: string): Promise<THREE.Group | null> {
  if (templateCache.has(filename)) {
    return templateCache.get(filename)!;
  }

  const existingPromise = inFlightCache.get(filename);
  if (existingPromise) {
    return existingPromise;
  }

  const url = `/models/${filename}`;
  const promise = new Promise<THREE.Group | null>((resolve) => {
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene || new THREE.Group();
        root.name = filename;
        // Pre-compute smooth normals once and mark cached geometries as shared
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry) {
            computeSmoothNormals(obj.geometry);
            obj.geometry.userData.sharedAsset = true;
          }
        });
        templateCache.set(filename, root);
        inFlightCache.delete(filename);
        resolve(root);
      },
      undefined,
      () => {
        inFlightCache.delete(filename);
        resolve(null);
      }
    );
  });

  inFlightCache.set(filename, promise);
  return promise;
}

/**
 * Loads `/models/<filename>` with caching, clones it, and applies warm 3-step toon
 * shading + smooth-normal thick espresso-ink outlines.
 * Falls back gracefully to a cute procedural toon-outlined mesh if loading fails.
 */
export async function loadStyledGlb(
  filename: string,
  toonMap: THREE.Texture,
  options?: ThickOutlineOptions
): Promise<THREE.Group> {
  try {
    const template = await fetchTemplate(filename);
    if (template) {
      const instance = cloneTemplateWithFreshMaterials(template);
      applyThickToonOutline(instance, toonMap, options);
      return instance;
    }
  } catch {
    // Fall through to procedural fallback
  }

  return createFallbackModel(filename, toonMap, options);
}

/**
 * Clears cached GLB templates (useful in tests or hot reload resets).
 */
export function clearGlbTemplateCache(): void {
  templateCache.clear();
  inFlightCache.clear();
}
