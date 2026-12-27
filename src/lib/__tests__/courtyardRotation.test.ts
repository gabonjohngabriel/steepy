// @vitest-environment jsdom
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TERRACE_GRID_CONFIG } from '@/features/decor';

vi.mock('../three/glbLoader', () => ({
  loadStyledGlb: vi.fn(async () => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.4, 0.4),
      new THREE.MeshStandardMaterial()
    );
    group.add(mesh);
    return group;
  }),
}));

import { CourtyardSceneController } from '../three/courtyardScene';

function createMock2dContext(): CanvasRenderingContext2D {
  const gradient = {
    addColorStop: vi.fn(),
  };
  const noop = vi.fn();
  const ctx: Record<string, unknown> = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    fillRect: noop,
    clearRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    roundRect: noop,
    rect: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setLineDash: noop,
    fillText: noop,
    strokeText: noop,
    clip: noop,
    drawImage: noop,
    measureText: vi.fn(() => ({ width: 20 })),
    createRadialGradient: vi.fn(() => gradient),
    createLinearGradient: vi.fn(() => gradient),
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

describe('CourtyardSceneController zero-lag build rotation', () => {
  let controller: CourtyardSceneController;
  let getContextSpy: { mockRestore: () => void };

  beforeEach(() => {
    getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation((contextId: string) => {
        if (contextId === '2d') {
          return createMock2dContext();
        }
        return null;
      });
    controller = new CourtyardSceneController();
  });

  afterEach(() => {
    controller?.dispose();
    getContextSpy.mockRestore();
  });

  function hoverOpenCell(col: number, row: number): void {
    const worldX = TERRACE_GRID_CONFIG.minX + (col + 0.5) * TERRACE_GRID_CONFIG.cellSize;
    const worldZ = TERRACE_GRID_CONFIG.minZ + (row + 0.5) * TERRACE_GRID_CONFIG.cellSize;

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(worldX, 10, worldZ);
    camera.up.set(0, 0, -1);
    camera.lookAt(worldX, 0, worldZ);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();

    const mockDom = {
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    } as unknown as HTMLElement;

    controller.updateGridHover(50, 50, mockDom, camera);
  }

  it('updates ghost rotation and herb_rack footprint tiles synchronously without pointermove or cell material refresh', () => {
    controller.updateBuildMode(true, 'herb_rack', {}, 0, [], 0);
    hoverOpenCell(2, 5);

    const initial = controller.getGhostDebugState();
    expect(initial.visible).toBe(true);
    expect(initial.lastHoveredCoord).toEqual({ col: 2, row: 5 });
    expect(initial.buildRotationDeg).toBe(0);
    expect(initial.rotationY).toBeCloseTo(0, 5);
    expect(initial.visibleHoverTileCount).toBe(2);

    const refreshSpy = vi.spyOn(
      controller as unknown as { refreshGridCellMaterials: () => void },
      'refreshGridCellMaterials'
    );
    const hoverSpy = vi.spyOn(controller, 'updateGridHover');

    controller.setBuildRotationDeg(45);
    const rotated45 = controller.getGhostDebugState();
    expect(rotated45.visible).toBe(true);
    expect(rotated45.buildRotationDeg).toBe(45);
    expect(rotated45.rotationY).toBeCloseTo(Math.PI / 4, 5);
    expect(rotated45.visibleHoverTileCount).toBe(4);
    expect(hoverSpy).not.toHaveBeenCalled();
    expect(refreshSpy).not.toHaveBeenCalled();

    controller.setBuildRotationDeg(137);
    const rotated137 = controller.getGhostDebugState();
    expect(rotated137.visible).toBe(true);
    expect(rotated137.buildRotationDeg).toBe(137);
    expect(rotated137.rotationY).toBeCloseTo((137 * Math.PI) / 180, 5);
    expect(hoverSpy).not.toHaveBeenCalled();
    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it('supports clearGridHover(true) preserving lastHoveredCoord and clearGridHover(false) clearing it', () => {
    controller.updateBuildMode(true, 'herb_rack', {}, 0, [], 0);
    hoverOpenCell(2, 5);

    expect(controller.getGhostDebugState().visible).toBe(true);
    expect(controller.getGhostDebugState().lastHoveredCoord).toEqual({ col: 2, row: 5 });

    controller.clearGridHover(true);
    const preserved = controller.getGhostDebugState();
    expect(preserved.visible).toBe(false);
    expect(preserved.visibleHoverTileCount).toBe(0);
    expect(preserved.lastHoveredCoord).toEqual({ col: 2, row: 5 });

    // Rotating after clearGridHover(true) restores the ghost at the preserved cell
    controller.setBuildRotationDeg(45);
    const restored = controller.getGhostDebugState();
    expect(restored.visible).toBe(true);
    expect(restored.rotationY).toBeCloseTo(Math.PI / 4, 5);

    controller.clearGridHover(false);
    const cleared = controller.getGhostDebugState();
    expect(cleared.visible).toBe(false);
    expect(cleared.visibleHoverTileCount).toBe(0);
    expect(cleared.lastHoveredCoord).toBeNull();
  });
});
