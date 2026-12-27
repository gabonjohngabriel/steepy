import * as THREE from 'three';
import { getTableFinishPreset } from '@/features/decor/engine';
import type { SeatingDecorItemId, TableFinishId } from '@/features/decor/types';
import { applyThickToonOutline } from '../outlineShader';

const BRASS_HEX = 0xd9a84e;

function makeMat(hex: string | number, emissive?: number, emissiveIntensity = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: emissive ?? 0x000000,
    emissiveIntensity: emissive ? emissiveIntensity : 0,
  });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: string | number,
  pos: [number, number, number],
  rot?: [number, number, number],
  noOutline = false
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), makeMat(color));
  m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (noOutline) m.userData.noOutline = true;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  color: string | number,
  pos: [number, number, number],
  rot?: [number, number, number],
  noOutline = false
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), makeMat(color));
  m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (noOutline) m.userData.noOutline = true;
  parent.add(m);
  return m;
}

function buildBistroStool(
  x: number,
  z: number,
  woodHex: string,
  woodDarkHex: string,
  accentHex: string
): THREE.Group {
  const stool = new THREE.Group();
  stool.position.set(x, 0, z);

  // Round seat top & soft accent cushion
  addCyl(stool, 0.21, 0.19, 0.055, 14, woodHex, [0, 0.44, 0]);
  addCyl(stool, 0.18, 0.19, 0.048, 14, accentHex, [0, 0.49, 0]);

  // 4 slightly splayed dark wood legs landing flush at y = 0
  const legSpread = 0.145;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(
        stool,
        0.022,
        0.026,
        0.43,
        8,
        woodDarkHex,
        [sx * legSpread, 0.21, sz * legSpread],
        [sz * 0.08, 0, -sx * 0.08]
      );
    }
  }
  // Low foot ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.015, 6, 16),
    makeMat(BRASS_HEX)
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.16, 0);
  stool.add(ring);

  return stool;
}

function buildStudyChair(
  x: number,
  z: number,
  woodHex: string,
  woodDarkHex: string,
  accentHex: string
): THREE.Group {
  // Chair faces -Z (toward desk center at 0,0,0), so backrest is on +Z side
  const chair = new THREE.Group();
  chair.position.set(x, 0, z);

  // 4 legs flush at y = 0
  for (const sx of [-0.17, 0.17]) {
    addBox(chair, 0.048, 0.44, 0.048, woodDarkHex, [sx, 0.22, -0.16]);
    // Rear legs continue up to form backrest posts
    addBox(chair, 0.048, 0.88, 0.048, woodDarkHex, [sx, 0.44, 0.16]);
  }

  // Seat slab & accent cushion
  addBox(chair, 0.42, 0.048, 0.40, woodHex, [0, 0.45, 0]);
  addBox(chair, 0.37, 0.048, 0.35, accentHex, [0, 0.495, -0.01]);

  // Backrest slats & top rail
  addBox(chair, 0.38, 0.11, 0.036, woodHex, [0, 0.82, 0.16]);
  addBox(chair, 0.32, 0.055, 0.03, woodHex, [0, 0.67, 0.16]);
  addBox(chair, 0.32, 0.025, 0.025, BRASS_HEX, [0, 0.56, 0.16]);

  return chair;
}

function buildZabutonCushion(
  x: number,
  z: number,
  woodDarkHex: string,
  accentHex: string
): THREE.Group {
  const cushion = new THREE.Group();
  cushion.position.set(x, 0, z);

  // Plush floor cushion base flush at y = 0
  addBox(cushion, 0.52, 0.085, 0.50, woodDarkHex, [0, 0.0425, 0]);
  addBox(cushion, 0.47, 0.065, 0.45, accentHex, [0, 0.095, 0]);
  // Center button tuft
  addCyl(cushion, 0.032, 0.032, 0.02, 8, BRASS_HEX, [0, 0.128, 0], undefined, true);

  return cushion;
}

/**
 * Creates a grounded, toon-outlined procedural seating/table group matching
 * SEATING_SPECS local coordinates:
 * - Primary guest seat sits at local (0, 0, +0.82) facing -Z toward (0, 0, 0).
 * - Tabletop center (0, tabletopY, 0) stays uncluttered for decor anchors.
 */
export function createSeatingMesh(
  decorId: SeatingDecorItemId,
  finishId: TableFinishId | undefined,
  toonMap: THREE.Texture,
  thickness = 0.024
): THREE.Group {
  const preset = getTableFinishPreset(finishId);
  const { woodHex, woodDarkHex, accentHex } = preset;

  const group = new THREE.Group();
  group.name = `seating_${decorId}`;

  if (decorId === 'seating_bistro') {
    // Round tabletop (r = 0.52, top y = 0.76)
    addCyl(group, 0.52, 0.50, 0.056, 20, woodHex, [0, 0.732, 0]);
    addCyl(group, 0.48, 0.46, 0.03, 18, woodDarkHex, [0, 0.692, 0]);
    // Thin accent doily (r = 0.22, top y = 0.768)
    addCyl(group, 0.22, 0.22, 0.008, 18, accentHex, [0, 0.764, 0], undefined, true);

    // Central pedestal & brass collar + cross base flush at y = 0
    addCyl(group, 0.058, 0.082, 0.62, 10, woodDarkHex, [0, 0.37, 0]);
    addCyl(group, 0.075, 0.075, 0.03, 10, BRASS_HEX, [0, 0.66, 0]);
    addBox(group, 0.62, 0.06, 0.095, woodDarkHex, [0, 0.03, 0]);
    addBox(group, 0.095, 0.06, 0.62, woodDarkHex, [0, 0.03, 0]);

    // Primary guest stool (0, 0, +0.82) & companion stool (0, 0, -0.82)
    group.add(buildBistroStool(0, 0.82, woodHex, woodDarkHex, accentHex));
    group.add(buildBistroStool(0, -0.82, woodHex, woodDarkHex, accentHex));
  } else if (decorId === 'seating_study_desk') {
    // Rectangular desk top (1.26 x 0.72, top y = 0.78)
    addBox(group, 1.26, 0.056, 0.72, woodHex, [0, 0.752, 0]);
    addBox(group, 1.20, 0.04, 0.66, woodDarkHex, [0, 0.708, 0]);

    // Side drawer pedestal on -X with brass pull knobs
    addBox(group, 0.34, 0.72, 0.62, woodHex, [-0.42, 0.36, 0]);
    addBox(group, 0.28, 0.17, 0.025, woodDarkHex, [-0.42, 0.52, 0.31]);
    addBox(group, 0.28, 0.17, 0.025, woodDarkHex, [-0.42, 0.29, 0.31]);
    addBox(group, 0.28, 0.09, 0.025, woodDarkHex, [-0.42, 0.09, 0.31]);
    for (const py of [0.52, 0.29]) {
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 8, 6),
        makeMat(BRASS_HEX)
      );
      knob.position.set(-0.42, py, 0.335);
      group.add(knob);
    }

    // Rear modesty panel & right-side legs flush at y = 0
    addBox(group, 0.82, 0.42, 0.04, woodDarkHex, [0.14, 0.49, -0.26]);
    for (const lz of [-0.26, 0.26]) {
      addBox(group, 0.07, 0.72, 0.07, woodDarkHex, [0.54, 0.36, lz]);
      addBox(group, 0.078, 0.035, 0.078, BRASS_HEX, [0.54, 0.0175, lz]);
    }

    // Thin accent blotter mat offset slightly toward -Z so tabletop center stays clean
    addBox(group, 0.54, 0.008, 0.34, accentHex, [0, 0.784, -0.07], undefined, true);

    // Tiny pen cup on far corner (0.48, 0.78, -0.22)
    addCyl(group, 0.048, 0.04, 0.11, 10, woodDarkHex, [0.48, 0.835, -0.22]);
    addCyl(group, 0.036, 0.036, 0.012, 8, BRASS_HEX, [0.48, 0.892, -0.22], undefined, true);
    addCyl(group, 0.009, 0.009, 0.13, 6, 0xf2b84b, [0.468, 0.90, -0.22], [0.12, 0, 0.2], true);
    addCyl(group, 0.009, 0.009, 0.12, 6, 0x6ea85b, [0.494, 0.895, -0.23], [-0.15, 0, -0.18], true);

    // Wooden study chair at (0, 0, +0.82) facing -Z
    group.add(buildStudyChair(0, 0.82, woodHex, woodDarkHex, accentHex));
  } else if (decorId === 'seating_lounge_table') {
    // Low square table (1.12 x 1.12, top y = 0.62)
    addBox(group, 1.12, 0.064, 1.12, woodHex, [0, 0.588, 0]);
    addBox(group, 0.98, 0.07, 0.98, woodDarkHex, [0, 0.525, 0]);

    // 4 splayed woodDark legs flush at y = 0
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(
          group,
          0.08,
          0.56,
          0.08,
          woodDarkHex,
          [sx * 0.44, 0.27, sz * 0.44],
          [sz * 0.08, 0, -sx * 0.08]
        );
        addBox(
          group,
          0.088,
          0.03,
          0.088,
          BRASS_HEX,
          [sx * 0.46, 0.015, sz * 0.46]
        );
      }
    }

    // Accent woven runner (thin, uncluttered center)
    addBox(group, 1.135, 0.009, 0.34, accentHex, [0, 0.6245, 0], undefined, true);
    addBox(group, 0.012, 0.075, 0.34, accentHex, [-0.566, 0.585, 0], undefined, true);
    addBox(group, 0.012, 0.075, 0.34, accentHex, [0.566, 0.585, 0], undefined, true);

    // Twin plush floor zabuton cushions at (0, 0, +0.82) and (0, 0, -0.82)
    group.add(buildZabutonCushion(0, 0.82, woodDarkHex, accentHex));
    group.add(buildZabutonCushion(0, -0.82, woodDarkHex, accentHex));
  } else {
    // seating_garden_picnic: slatted timber tabletop (1.34 x 0.68, top y = 0.76)
    const plankZs = [-0.255, -0.085, 0.085, 0.255];
    for (const pz of plankZs) {
      addBox(group, 1.34, 0.056, 0.15, woodHex, [0, 0.732, pz]);
    }
    // Under-table battens
    for (const bx of [-0.46, 0.46]) {
      addBox(group, 0.07, 0.045, 0.62, woodDarkHex, [bx, 0.685, 0]);
    }

    // A-frame trestle legs at x = ±0.48
    for (const tx of [-0.48, 0.48]) {
      for (const sideSign of [-1, 1]) {
        addBox(
          group,
          0.075,
          0.77,
          0.075,
          woodDarkHex,
          [tx, 0.365, sideSign * 0.26],
          [sideSign * 0.22, 0, 0]
        );
      }
      // Low bench support crossbeam extending out to both benches
      addBox(group, 0.075, 0.07, 1.72, woodDarkHex, [tx, 0.36, 0]);
      // Subtle brass bolts on trestle joints
      for (const bz of [-0.26, 0.26]) {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.09, 6),
          makeMat(BRASS_HEX)
        );
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(tx, 0.36, bz);
        group.add(bolt);
      }
    }
    // Central stretcher connecting the two trestles
    addBox(group, 0.96, 0.065, 0.07, woodDarkHex, [0, 0.33, 0]);

    // Twin attached benches (guest bench centered at z = +0.76)
    for (const bz of [0.76, -0.76]) {
      addBox(group, 1.32, 0.05, 0.28, woodHex, [0, 0.42, bz]);
      addBox(group, 1.22, 0.048, 0.24, accentHex, [0, 0.468, bz]);
    }
  }

  applyThickToonOutline(group, toonMap, { thickness });
  return group;
}
