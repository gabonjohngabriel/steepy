import * as THREE from 'three';

export interface ThickOutlineOptions {
  /** World/object-space extrusion thickness along smooth normals (default: 0.032) */
  thickness?: number;
  /** Outline ink color hex (default: 0x1A1614 espresso ink) */
  color?: number;
  /** Whether meshes should cast/receive shadows (default: true) */
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Optional list of mesh names to skip adding outlines to */
  skipOutlineNames?: readonly string[];
}

const DEFAULT_OUTLINE_THICKNESS = 0.032;
const DEFAULT_OUTLINE_COLOR = 0x1a1614;

/**
 * Creates a crisp 3-step warm toon gradient ramp texture.
 * Bright shadow floor keeps the courtyard cozy and illustrated instead of harsh black.
 */
export function createWarmToonGradientMap(): THREE.DataTexture {
  // 3-step ramp: soft warm shadow -> mid-tone -> sunlit highlight
  const data = new Uint8Array([
    162, 162, 162, 255,
    218, 218, 218, 255,
    255, 255, 255, 255,
  ]);
  const texture = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  texture.userData.sharedResource = true;
  return texture;
}

/**
 * Computes area/vertex-averaged smooth normals for vertices that share the same
 * quantized position (rounded to 1e-4) and stores them in a `smoothNormal`
 * BufferAttribute. This prevents inverted-hull outlines from cracking at hard
 * edges or UV seams.
 */
export function computeSmoothNormals(
  geometry: THREE.BufferGeometry
): THREE.BufferGeometry {
  if (geometry.getAttribute('smoothNormal')) {
    return geometry;
  }

  const posAttr = geometry.getAttribute('position');
  if (!posAttr) {
    return geometry;
  }

  if (!geometry.getAttribute('normal')) {
    geometry.computeVertexNormals();
  }
  const normAttr = geometry.getAttribute('normal');
  const count = posAttr.count;

  const accum = new Map<string, [number, number, number]>();
  const keys = new Array<string>(count);

  const quantize = (v: number): number => Math.round(v * 1e4);

  for (let i = 0; i < count; i++) {
    const key = `${quantize(posAttr.getX(i))},${quantize(posAttr.getY(i))},${quantize(posAttr.getZ(i))}`;
    keys[i] = key;

    const nx = normAttr ? normAttr.getX(i) : 0;
    const ny = normAttr ? normAttr.getY(i) : 1;
    const nz = normAttr ? normAttr.getZ(i) : 0;

    const existing = accum.get(key);
    if (existing) {
      existing[0] += nx;
      existing[1] += ny;
      existing[2] += nz;
    } else {
      accum.set(key, [nx, ny, nz]);
    }
  }

  // Normalize accumulated vectors
  for (const vec of accum.values()) {
    const len = Math.hypot(vec[0], vec[1], vec[2]);
    if (len > 1e-6) {
      vec[0] /= len;
      vec[1] /= len;
      vec[2] /= len;
    } else {
      vec[0] = 0;
      vec[1] = 1;
      vec[2] = 0;
    }
  }

  const smoothArray = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const vec = accum.get(keys[i])!;
    smoothArray[i * 3] = vec[0];
    smoothArray[i * 3 + 1] = vec[1];
    smoothArray[i * 3 + 2] = vec[2];
  }

  geometry.setAttribute('smoothNormal', new THREE.BufferAttribute(smoothArray, 3));
  return geometry;
}

const OUTLINE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 smoothNormal;
  uniform float uThickness;

  void main() {
    vec3 extrudeDir = length(smoothNormal) > 0.0001
      ? normalize(smoothNormal)
      : normalize(normal);
    vec3 extrudedPosition = position + extrudeDir * uThickness;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(extrudedPosition, 1.0);
  }
`;

const OUTLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uOutlineColor;

  void main() {
    gl_FragColor = vec4(uOutlineColor, 1.0);
  }
`;

/**
 * Creates the BackSide inverted-hull ShaderMaterial that extrudes along smoothNormal.
 */
export function createInvertedHullMaterial(
  thickness: number = DEFAULT_OUTLINE_THICKNESS,
  color: number = DEFAULT_OUTLINE_COLOR
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: thickness },
      uOutlineColor: { value: new THREE.Color(color) },
    },
    vertexShader: OUTLINE_VERTEX_SHADER,
    fragmentShader: OUTLINE_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: true,
    transparent: false,
  });
}

function convertToWarmToonMaterial(
  source: THREE.Material,
  toonMap: THREE.Texture
): THREE.Material {
  if (source instanceof THREE.MeshToonMaterial) {
    source.gradientMap = toonMap;
    source.needsUpdate = true;
    return source;
  }

  if (
    source instanceof THREE.MeshStandardMaterial ||
    source instanceof THREE.MeshBasicMaterial ||
    source instanceof THREE.MeshLambertMaterial ||
    source instanceof THREE.MeshPhongMaterial
  ) {
    const color = source.color ? source.color.clone() : new THREE.Color(0xffffff);
    const map = 'map' in source ? source.map : null;
    const emissive =
      'emissive' in source && source.emissive
        ? source.emissive.clone()
        : new THREE.Color(0x000000);
    const emissiveIntensity =
      'emissiveIntensity' in source && typeof source.emissiveIntensity === 'number'
        ? source.emissiveIntensity
        : 1;

    const toon = new THREE.MeshToonMaterial({
      color,
      map: map ?? undefined,
      gradientMap: toonMap,
      emissive,
      emissiveIntensity,
      transparent: source.transparent,
      opacity: source.opacity,
      alphaTest: source.alphaTest,
      side: source.side,
    });
    toon.name = source.name;
    toon.userData = { ...source.userData };
    return toon;
  }

  return source;
}

/**
 * Converts all standard/basic materials under `root` to warm 3-step MeshToonMaterial
 * and adds a smooth-normal inverted-hull dark espresso-ink outline child mesh.
 */
export function applyThickToonOutline(
  root: THREE.Object3D,
  toonMap: THREE.Texture,
  options?: ThickOutlineOptions
): THREE.Object3D {
  const thickness = options?.thickness ?? DEFAULT_OUTLINE_THICKNESS;
  const color = options?.color ?? DEFAULT_OUTLINE_COLOR;
  const castShadow = options?.castShadow ?? true;
  const receiveShadow = options?.receiveShadow ?? true;
  const skipSet = new Set(options?.skipOutlineNames ?? []);

  // Collect target meshes first so adding child outline meshes does not recurse
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh &&
      !obj.userData.isOutlineMesh &&
      !obj.userData.noToonConvert
    ) {
      meshes.push(obj);
    }
  });

  for (const mesh of meshes) {
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((mat) =>
        convertToWarmToonMaterial(mat, toonMap)
      );
    } else if (mesh.material) {
      mesh.material = convertToWarmToonMaterial(mesh.material, toonMap);
    }

    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;

    const alreadyHasOutline = mesh.children.some(
      (child) => child.userData.isOutlineMesh === true
    );
    const shouldSkipOutline =
      alreadyHasOutline ||
      mesh.userData.noOutline === true ||
      skipSet.has(mesh.name);

    if (!shouldSkipOutline && mesh.geometry) {
      computeSmoothNormals(mesh.geometry);
      const outlineMat = createInvertedHullMaterial(thickness, color);
      const outlineMesh = new THREE.Mesh(mesh.geometry, outlineMat);
      outlineMesh.name = `${mesh.name || 'mesh'}_outline`;
      outlineMesh.userData.isOutlineMesh = true;
      outlineMesh.castShadow = false;
      outlineMesh.receiveShadow = false;
      outlineMesh.frustumCulled = mesh.frustumCulled;
      outlineMesh.raycast = () => {}; // Never intercept pointer clicks
      mesh.add(outlineMesh);
    }
  }

  return root;
}

/**
 * Safely disposes GPU geometries, materials, and non-shared textures under `root`.
 * Geometries tagged `userData.sharedAsset` (e.g. from cached GLB templates) are skipped
 * so active clones or future spawns never lose their vertex buffers.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.Line
    ) {
      if (obj.geometry && !obj.geometry.userData?.sharedAsset) {
        obj.geometry.dispose();
      }
      const materials = Array.isArray(obj.material)
        ? obj.material
        : obj.material
          ? [obj.material]
          : [];
      for (const mat of materials) {
        if (!mat || mat.userData?.sharedResource) continue;
        if ('map' in mat && mat.map && !mat.map.userData?.sharedResource) {
          (mat.map as THREE.Texture).dispose();
        }
        mat.dispose();
      }
    }
  });
}
