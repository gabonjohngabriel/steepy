import { describe, expect, it } from 'vitest';
import { canPlaceDecor, DECOR_CATALOG } from '../decorCatalog';
import type { AnchorSlotId, DecorItemId } from '../../types/wellness';

describe('DECOR_CATALOG footprints', () => {
  it('defines positive w and d footprint dimensions for every decor item', () => {
    for (const item of DECOR_CATALOG) {
      expect(item.footprint).toBeDefined();
      expect(item.footprint.w).toBeGreaterThan(0);
      expect(item.footprint.d).toBeGreaterThan(0);
    }
  });
});

describe('canPlaceDecor', () => {
  it('returns occupied when the target anchor already holds a decor item', () => {
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      path_lantern_left: 'lantern_post',
    };
    const res = canPlaceDecor('poinsettia', 'path_lantern_left', placed);
    expect(res).toEqual({ ok: false, reason: 'occupied' });
  });

  it('returns overlaps with the colliding anchor id when neighbor footprints intersect', () => {
    // garden_arch [-5.1, 0, 0.45] and garden_edge_right [-5.35, 0, -0.25] are 0.25m x 0.70m apart
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      garden_arch: 'fairy_arch',
    };
    const res = canPlaceDecor('herb_rack', 'garden_edge_right', placed);
    expect(res).toEqual({
      ok: false,
      reason: 'overlaps',
      withAnchorId: 'garden_arch',
    });
  });

  it('returns ok when placing on far non-overlapping anchors', () => {
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      path_lantern_left: 'lantern_post',
      garden_edge_left: 'flower_box',
    };
    const res = canPlaceDecor('tea_sign', 'path_lantern_right', placed);
    expect(res).toEqual({ ok: true });
  });

  it('allows ground decor beneath an elevated hanging decor on a nearby archway hook', () => {
    // porch_hook_right is at y=2.55 while cottage_sign is on the ground at y=0
    const placed: Partial<Record<AnchorSlotId, DecorItemId | null>> = {
      porch_hook_right: 'parol',
    };
    const res = canPlaceDecor('tea_sign', 'cottage_sign', placed);
    expect(res).toEqual({ ok: true });
  });
});
