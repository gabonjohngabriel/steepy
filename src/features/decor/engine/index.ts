export * from './gridGeometry';
export * from './seatingCatalog';
export { STATIC_BLOCKED_CELLS, getStaticBlockedCellsDynamic, getDynamicAnchorSlots, ANCHOR_SLOTS, type PlaceDecorResult } from './anchorSlots';
export { DECOR_CATALOG, getDecorById, getAnchorById, isDecorAllowedAtAnchor, getValidAnchorsForDecor } from './catalogData';
export { canPlaceGridDecorDynamic, canPlaceDecor, getOccupiedGridCells, validateGridPlacement, migrateAllLegacyDecorToGrid, migrateLegacyGroundDecor } from './placementValidation';
