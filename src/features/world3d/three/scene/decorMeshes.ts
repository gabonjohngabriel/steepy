import * as THREE from 'three';
import { isSeatingDecorId, type DecorCatalogItem } from '@/features/decor/engine';
import type { DecorItemId, TableFinishId } from '@/features/decor/types';
import { loadStyledGlb } from '../glbLoader';
import { applyThickToonOutline } from '../outlineShader';
import { NEW_PROCEDURAL_DECOR_IDS } from './constants';
import { createSeatingMesh } from './seatingMeshes';
import { getTeaSignChalkboardTexture } from './textures';

export function createNewDecorProceduralMesh(
  decorId: DecorItemId,
  toonMap: THREE.Texture,
  thickness = 0.022
): THREE.Group {
  const g = new THREE.Group();
  g.name = `procedural_${decorId}`;

  const add = (
    geo: THREE.BufferGeometry,
    color: number,
    pos: [number, number, number],
    rot?: [number, number, number],
    emissive?: number,
    emissiveIntensity = 0.65
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: emissive ?? 0x000000,
      emissiveIntensity: emissive ? emissiveIntensity : 0,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    g.add(m);
    return m;
  };

  if (decorId === 'tea_sign') {
    // Clean wooden A-frame Chalkboard Menu Sign (Y=0 grounded, zero clipping/z-fighting)
    const panelW = 0.56;
    const panelH = 0.86;
    const panelThick = 0.03;
    const tilt = 0.22; // ±0.22 rad
    const hingeY = panelH * Math.cos(tilt);
    const hingeZOffset = 0.028;
    const woodHex = 0x9c6e4b;
    const frameHex = 0x7c5439;
    const brassHex = 0xd9a84e;
    const slateHex = 0x2d3936;
    const chalkTex = getTeaSignChalkboardTexture();

    const buildEaselPanel = (facingSign: 1 | -1) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, hingeY, facingSign * hingeZOffset);
      pivot.rotation.x = -facingSign * tilt;

      // Left & right full-length warm wood legs landing flush at Y=0
      const legOffsetX = panelW * 0.5 - 0.032;
      for (const lx of [-legOffsetX, legOffsetX]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.056, panelH, panelThick),
          new THREE.MeshStandardMaterial({ color: frameHex })
        );
        leg.position.set(lx, -panelH * 0.5, 0);
        pivot.add(leg);
      }

      // Top & bottom frame rails
      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.06, 0.06, panelThick),
        new THREE.MeshStandardMaterial({ color: frameHex })
      );
      topRail.position.set(0, -0.04, 0);
      pivot.add(topRail);

      const botRail = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.06, 0.06, panelThick),
        new THREE.MeshStandardMaterial({ color: frameHex })
      );
      botRail.position.set(0, -panelH + 0.16, 0);
      pivot.add(botRail);

      // Backing board inset between frame rails
      const backingH = panelH - 0.24;
      const backingCenterY = -0.04 - 0.03 - backingH * 0.5;
      const backing = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.11, backingH, 0.022),
        new THREE.MeshStandardMaterial({ color: woodHex })
      );
      backing.position.set(0, backingCenterY, 0);
      pivot.add(backing);

      // Inset dark-slate chalkboard face offset cleanly forward (+0.025 along panel normal)
      const slateMat = new THREE.MeshBasicMaterial({
        color: slateHex,
      });
      slateMat.userData.noOutline = true;
      const chalkboard = new THREE.Mesh(
        new THREE.PlaneGeometry(panelW - 0.13, backingH - 0.03),
        new THREE.MeshBasicMaterial({ map: chalkTex })
      );
      // Dispose the shared canvas texture cleanly on only the front face (or mark sharedResource)
      chalkboard.position.set(0, backingCenterY, facingSign * 0.025);
      if (facingSign === -1) {
        chalkboard.rotation.y = Math.PI;
      }
      chalkboard.userData.noOutline = true;
      chalkboard.userData.noToonConvert = true;
      pivot.add(chalkboard);

      // Subtle slate backing lip behind chalk decal (zero z-fighting)
      const slateLip = new THREE.Mesh(
        new THREE.BoxGeometry(panelW - 0.125, backingH - 0.025, 0.008),
        slateMat
      );
      slateLip.position.set(0, backingCenterY, facingSign * 0.018);
      slateLip.userData.noOutline = true;
      slateLip.userData.noToonConvert = true;
      pivot.add(slateLip);

      g.add(pivot);
    };

    buildEaselPanel(1);
    buildEaselPanel(-1);

    // Brass top hinge bar & end caps bridging the two panels cleanly
    const hingeBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, panelW + 0.04, 10),
      new THREE.MeshStandardMaterial({
        color: brassHex,
        emissive: 0x7a5418,
        emissiveIntensity: 0.25,
      })
    );
    hingeBar.rotation.z = Math.PI / 2;
    hingeBar.position.set(0, hingeY + 0.006, 0);
    g.add(hingeBar);

    for (const hx of [-(panelW * 0.5 - 0.032), panelW * 0.5 - 0.032]) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.048, 0.092),
        new THREE.MeshStandardMaterial({ color: brassHex })
      );
      cap.position.set(hx, hingeY - 0.008, 0);
      g.add(cap);
    }

    // Bottom horizontal crossbars connecting front & back legs cleanly at y=0.22
    const braceY = 0.22;
    const braceSpanZ = 2 * (hingeZOffset + (hingeY - braceY) * Math.tan(tilt)) - 0.02;
    for (const bx of [-(panelW * 0.5 - 0.032), panelW * 0.5 - 0.032]) {
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.028, braceSpanZ),
        new THREE.MeshStandardMaterial({ color: brassHex })
      );
      brace.position.set(bx, braceY, 0);
      g.add(brace);
    }
  } else if (decorId === 'string_lights') {
    // Draped wire + 5 glowing amber café bulbs (pivot at top Y=0)
    add(new THREE.BoxGeometry(1.1, 0.03, 0.03), 0x4b3629, [0, -0.02, 0]);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.24;
      const drop = 0.12 + (1 - Math.abs(i) / 2.2) * 0.16;
      add(new THREE.CylinderGeometry(0.01, 0.01, drop, 6), 0x4b3629, [x, -drop * 0.5, 0]);
      add(new THREE.CylinderGeometry(0.032, 0.024, 0.045, 8), 0xd4a34f, [x, -drop, 0]);
      add(new THREE.SphereGeometry(0.075, 10, 8), 0xffe9a3, [x, -drop - 0.07, 0], undefined, 0xffc64f, 0.95);
    }
  } else if (decorId === 'hanging_fern') {
    // Woven basket + trailing lush emerald fern fronds (pivot at top Y=0)
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), 0x7c5a3d, [0, -0.13, 0]);
    add(new THREE.CylinderGeometry(0.18, 0.12, 0.18, 12), 0xc49563, [0, -0.35, 0]);
    add(new THREE.SphereGeometry(0.16, 10, 8), 0x4c8a56, [0, -0.28, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(
        new THREE.CapsuleGeometry(0.055, 0.28, 5, 8),
        i % 2 === 0 ? 0x5da165 : 0x74b878,
        [Math.cos(a) * 0.18, -0.44, Math.sin(a) * 0.18],
        [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]
      );
    }
  } else if (decorId === 'sky_lantern') {
    // Rounded golden paper lantern with tassel (pivot at top Y=0)
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6), 0x5c3e2c, [0, -0.11, 0]);
    add(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 10), 0x5c3e2c, [0, -0.23, 0]);
    const body = add(new THREE.SphereGeometry(0.24, 14, 12), 0xffdda1, [0, -0.48, 0], undefined, 0xffb347, 0.85);
    body.scale.set(1.0, 1.15, 1.0);
    add(new THREE.CylinderGeometry(0.12, 0.1, 0.05, 10), 0x5c3e2c, [0, -0.74, 0]);
    add(new THREE.ConeGeometry(0.05, 0.18, 8), 0xd96b52, [0, -0.86, 0], [Math.PI, 0, 0]);
  } else if (decorId === 'wisteria_garland') {
    // Cascading lilac blossom clusters along twine (pivot at top Y=0)
    add(new THREE.BoxGeometry(1.05, 0.04, 0.08), 0x5d8254, [0, -0.02, 0]);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.22;
      const len = i % 2 === 0 ? 0.55 : 0.38;
      const steps = i % 2 === 0 ? 4 : 3;
      for (let s = 0; s < steps; s++) {
        const y = -0.11 - s * (len / steps);
        const r = 0.085 - s * 0.014;
        add(
          new THREE.SphereGeometry(r, 9, 8),
          s % 2 === 0 ? 0xb591d9 : 0xd3b8ee,
          [x + Math.sin(s * 2 + i) * 0.025, y, Math.cos(s * 1.5) * 0.025]
        );
      }
    }
  } else if (decorId === 'matcha_set') {
    // Wooden tray + speckled matcha bowl + bamboo whisk (Y=0 grounded)
    add(new THREE.BoxGeometry(0.42, 0.035, 0.32), 0x9c6e4b, [0, 0.0175, 0]);
    add(new THREE.CylinderGeometry(0.11, 0.075, 0.12, 12), 0xf0e8d8, [-0.07, 0.095, 0]);
    add(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 12), 0x6ea85b, [-0.07, 0.145, 0]);
    add(new THREE.CylinderGeometry(0.038, 0.022, 0.13, 8), 0xdfb97a, [0.11, 0.1, 0.02]);
  } else if (decorId === 'candle_trio') {
    // Brass plate + 3 stepped honey beeswax candles with warm flames (Y=0 grounded)
    add(new THREE.CylinderGeometry(0.18, 0.17, 0.03, 14), 0xd4a34f, [0, 0.015, 0]);
    const candles: [number, number, number][] = [
      [-0.06, 0.22, -0.02],
      [0.07, 0.15, 0.04],
      [-0.01, 0.11, 0.08],
    ];
    for (const [cx, h, cz] of candles) {
      add(new THREE.CylinderGeometry(0.04, 0.044, h, 10), 0xf6de9f, [cx, 0.03 + h * 0.5, cz]);
      add(new THREE.SphereGeometry(0.028, 8, 6), 0xffefc0, [cx, 0.055 + h, cz], undefined, 0xffae33, 1.1);
    }
  } else if (decorId === 'koi_fountain') {
    // Octagonal stone basin, rippling aqua water, center spout, lotus petals & tiny koi (Y=0 grounded)
    add(new THREE.CylinderGeometry(0.72, 0.78, 0.28, 8), 0xcbc2b4, [0, 0.14, 0]);
    add(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 8), 0x6cb8c4, [0, 0.26, 0]);
    add(new THREE.CylinderGeometry(0.11, 0.16, 0.52, 8), 0xb8afa0, [0, 0.42, 0]);
    add(new THREE.SphereGeometry(0.12, 10, 8), 0xd9f2f7, [0, 0.72, 0], undefined, 0xa8e6f0, 0.4);
    add(new THREE.CapsuleGeometry(0.04, 0.12, 4, 8), 0xe87b48, [0.32, 0.31, 0.12], [Math.PI / 2, 0, 0.6]);
    add(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8), 0xfbf6ec, [-0.28, 0.31, -0.18], [Math.PI / 2, 0, -0.9]);
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10), 0x6fa86d, [-0.22, 0.305, 0.28]);
    add(new THREE.SphereGeometry(0.05, 8, 6), 0xf2a7ba, [-0.22, 0.33, 0.28]);
  } else if (decorId === 'cafe_bench') {
    // Slatted cedar bench with cream cushion & dark timber legs (Y=0 grounded)
    for (const lx of [-0.52, 0.52]) {
      for (const lz of [-0.22, 0.22]) {
        add(new THREE.BoxGeometry(0.08, 0.4, 0.08), 0x6b4730, [lx, 0.2, lz]);
      }
      add(new THREE.BoxGeometry(0.08, 0.45, 0.08), 0x6b4730, [lx, 0.62, -0.22]);
    }
    add(new THREE.BoxGeometry(1.24, 0.07, 0.54), 0xa8754b, [0, 0.4, 0]);
    add(new THREE.BoxGeometry(1.12, 0.08, 0.44), 0xfbf3df, [0, 0.47, 0.02]);
    add(new THREE.BoxGeometry(1.24, 0.28, 0.06), 0xa8754b, [0, 0.72, -0.22]);
  } else if (decorId === 'bonsai_pine') {
    // Glazed river-stone pot + sculpted curving trunk + 3 pine cloud pads (Y=0 grounded)
    add(new THREE.CylinderGeometry(0.28, 0.22, 0.22, 10), 0x5c7378, [0, 0.11, 0]);
    add(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10), 0x5c4332, [0, 0.21, 0]);
    add(new THREE.CylinderGeometry(0.055, 0.085, 0.42, 8), 0x7d573d, [-0.04, 0.4, 0], [0, 0, -0.22]);
    add(new THREE.CylinderGeometry(0.04, 0.055, 0.34, 8), 0x7d573d, [0.06, 0.65, 0], [0, 0, 0.38]);
    const p1 = add(new THREE.SphereGeometry(0.2, 10, 8), 0x4e8554, [-0.16, 0.62, 0.04]);
    p1.scale.set(1.25, 0.55, 1.0);
    const p2 = add(new THREE.SphereGeometry(0.22, 10, 8), 0x5e9c63, [0.16, 0.78, -0.04]);
    p2.scale.set(1.3, 0.52, 1.0);
    const p3 = add(new THREE.SphereGeometry(0.18, 10, 8), 0x467a4c, [0.02, 0.96, 0.02]);
    p3.scale.set(1.2, 0.55, 1.0);
  } else if (decorId === 'moon_pergola') {
    // Graceful latticed arbor with glowing crescent moon crest (Y=0 grounded)
    for (const px of [-0.72, 0.72]) {
      for (const pz of [-0.42, 0.42]) {
        add(new THREE.BoxGeometry(0.11, 2.05, 0.11), 0x7d5840, [px, 1.025, pz]);
      }
      add(new THREE.BoxGeometry(0.12, 0.12, 1.02), 0x6b4730, [px, 2.06, 0]);
    }
    for (let i = -2; i <= 2; i++) {
      add(new THREE.BoxGeometry(1.78, 0.08, 0.09), 0x9c6e4b, [0, 2.15, i * 0.2]);
    }
    add(new THREE.TorusGeometry(0.32, 0.06, 8, 16, Math.PI * 1.45), 0xf6d87d, [0, 2.52, 0], [0, 0, Math.PI * 0.35], 0xf2c14e, 0.7);
  }

  applyThickToonOutline(g, toonMap, { thickness });
  return g;
}

export function loadDecorAsset(
  item: DecorCatalogItem,
  toonMap: THREE.Texture,
  thickness: number,
  finishId?: TableFinishId
): Promise<THREE.Group> {
  if (isSeatingDecorId(item.id)) {
    return Promise.resolve(createSeatingMesh(item.id, finishId, toonMap, thickness));
  }
  if (NEW_PROCEDURAL_DECOR_IDS.has(item.id)) {
    return Promise.resolve(createNewDecorProceduralMesh(item.id, toonMap, thickness));
  }
  return loadStyledGlb(item.modelFile, toonMap, { thickness });
}
