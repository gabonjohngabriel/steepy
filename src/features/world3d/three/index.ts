export * from './scene';
export * from './bedSleepPlacement';
export { createFallbackModel, loadStyledGlb, clearGlbTemplateCache } from './glbLoader';
export {
  GuestIndicator,
  resolveIndicatorState,
  patienceColor,
  createInteractKeySprite,
  type PatienceHex,
  type IndicatorState,
} from './guestIndicators';
export {
  createWarmToonGradientMap,
  computeSmoothNormals,
  createInvertedHullMaterial,
  applyThickToonOutline,
  disposeObject3D,
  type ThickOutlineOptions,
} from './outlineShader';
export { findOverlaps, type AuditBoxItem } from './overlapAudit';
