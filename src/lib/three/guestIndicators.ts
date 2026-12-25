import * as THREE from 'three';
import { DRINK_BASES } from '../recipes';

export type PatienceHex = '#6A9C78' | '#F2B84B' | '#D96B52';

export type IndicatorState =
  | { kind: 'order' }
  | { kind: 'drink'; base: string; ratio: number | null }
  | { kind: 'deliver' }
  | { kind: 'sleep' };

export function patienceColor(ratio: number): PatienceHex {
  if (ratio > 0.5) return '#6A9C78';
  if (ratio > 0.2) return '#F2B84B';
  return '#D96B52';
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function resolveDrinkColor(base: string): string {
  const found = DRINK_BASES.find((b) => b.id === base);
  return found?.colorHex ?? '#D47452';
}

function createCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawIconCanvas(canvas: HTMLCanvasElement, state: IndicatorState): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const r = w * 0.42;

  ctx.clearRect(0, 0, w, h);

  if (state.kind === 'order') {
    // Yellow #F6C453 disc with #3B261C outline and bold "?"
    ctx.fillStyle = '#F6C453';
    ctx.strokeStyle = '#3B261C';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3B261C';
    ctx.font = '900 72px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', cx, cy + 4);
    return;
  }

  if (state.kind === 'sleep') {
    ctx.fillStyle = '#EAE4F8';
    ctx.strokeStyle = '#3B261C';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3B261C';
    ctx.font = '800 44px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Zzz', cx, cy + 3);
    return;
  }

  // 'drink' or 'deliver'
  const isDeliver = state.kind === 'deliver';
  ctx.fillStyle = isDeliver ? '#FFF3C4' : '#FFFBF0';
  ctx.strokeStyle = '#3B261C';
  ctx.lineWidth = isDeliver ? 10 : 9;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isDeliver) {
    ctx.strokeStyle = '#F6C453';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stylized teacup icon
  const liquidColor =
    state.kind === 'drink' ? resolveDrinkColor(state.base) : '#D47452';

  // Cup handle
  ctx.strokeStyle = '#3B261C';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx + 22, cy + 8, 12, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  // Cup body
  drawRoundedRect(ctx, cx - 24, cy - 8, 44, 34, 10);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#3B261C';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Liquid band inside cup
  drawRoundedRect(ctx, cx - 18, cy - 2, 32, 16, 5);
  ctx.fillStyle = liquidColor;
  ctx.fill();

  // Steam wisps above cup
  ctx.strokeStyle = '#7A5944';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const sx of [-9, 5]) {
    ctx.beginPath();
    ctx.moveTo(cx + sx, cy - 16);
    ctx.quadraticCurveTo(cx + sx - 4, cy - 24, cx + sx + 2, cy - 30);
    ctx.stroke();
  }
}

function drawBarCanvas(canvas: HTMLCanvasElement, ratio: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const clamped = clamp01(ratio);

  ctx.clearRect(0, 0, w, h);

  // Outer outline pill
  drawRoundedRect(ctx, 2, 2, w - 4, h - 4, (h - 4) * 0.5);
  ctx.fillStyle = '#3B261C';
  ctx.fill();

  // Inner track
  const pad = 6;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  drawRoundedRect(ctx, pad, pad, innerW, innerH, innerH * 0.5);
  ctx.fillStyle = '#EAE0CE';
  ctx.fill();

  // Colored patience fill
  const fillW = Math.max(0, innerW * clamped);
  if (fillW > 2) {
    drawRoundedRect(ctx, pad, pad, Math.max(fillW, innerH), innerH, innerH * 0.5);
    ctx.save();
    drawRoundedRect(ctx, pad, pad, innerW, innerH, innerH * 0.5);
    ctx.clip();
    ctx.fillStyle = patienceColor(clamped);
    ctx.fillRect(pad, pad, fillW, innerH);
    ctx.restore();
  }
}

const ICON_SCALE = 0.54;
const BAR_WIDTH = 0.9;
const BAR_HEIGHT = 0.12;
const BAR_OFFSET_Y = 0.42;

export class GuestIndicator {
  public readonly object: THREE.Group;

  private readonly iconCanvas: HTMLCanvasElement | null;
  private readonly iconTexture: THREE.CanvasTexture | null;
  private readonly iconMaterial: THREE.SpriteMaterial;
  private readonly iconSprite: THREE.Sprite;

  private readonly barCanvas: HTMLCanvasElement | null;
  private readonly barTexture: THREE.CanvasTexture | null;
  private readonly barMaterial: THREE.SpriteMaterial;
  private readonly barSprite: THREE.Sprite;

  private state: IndicatorState = { kind: 'order' };
  private lastIconKey = '';
  private lastBarKey = '';

  constructor() {
    this.object = new THREE.Group();
    this.object.userData.noOutline = true;
    this.object.userData.noToonConvert = true;

    this.iconCanvas = createCanvas(128, 128);
    this.iconTexture = this.iconCanvas
      ? new THREE.CanvasTexture(this.iconCanvas)
      : null;
    if (this.iconTexture) {
      this.iconTexture.colorSpace = THREE.SRGBColorSpace;
    }

    this.iconMaterial = new THREE.SpriteMaterial({
      map: this.iconTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.iconSprite = new THREE.Sprite(this.iconMaterial);
    this.iconSprite.scale.set(ICON_SCALE, ICON_SCALE, 1);
    this.iconSprite.renderOrder = 999;
    this.iconSprite.userData.noOutline = true;
    this.iconSprite.userData.noToonConvert = true;
    this.object.add(this.iconSprite);

    this.barCanvas = createCanvas(180, 28);
    this.barTexture = this.barCanvas
      ? new THREE.CanvasTexture(this.barCanvas)
      : null;
    if (this.barTexture) {
      this.barTexture.colorSpace = THREE.SRGBColorSpace;
    }

    this.barMaterial = new THREE.SpriteMaterial({
      map: this.barTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.barSprite = new THREE.Sprite(this.barMaterial);
    this.barSprite.scale.set(BAR_WIDTH, BAR_HEIGHT, 1);
    this.barSprite.position.set(0, BAR_OFFSET_Y, 0);
    this.barSprite.renderOrder = 999;
    this.barSprite.visible = false;
    this.barSprite.userData.noOutline = true;
    this.barSprite.userData.noToonConvert = true;
    this.object.add(this.barSprite);

    this.setState({ kind: 'order' });
  }

  public setState(s: IndicatorState): void {
    this.state = s;

    const iconKey = s.kind === 'drink' ? `drink:${s.base}` : s.kind;
    if (iconKey !== this.lastIconKey) {
      this.lastIconKey = iconKey;
      if (this.iconCanvas && this.iconTexture) {
        drawIconCanvas(this.iconCanvas, s);
        this.iconTexture.needsUpdate = true;
      }
    }

    if (s.kind === 'drink' && s.ratio !== null) {
      this.barSprite.visible = true;
      const pct = Math.round(clamp01(s.ratio) * 100);
      const barKey = `${pct}:${patienceColor(s.ratio)}`;
      if (barKey !== this.lastBarKey) {
        this.lastBarKey = barKey;
        if (this.barCanvas && this.barTexture) {
          drawBarCanvas(this.barCanvas, s.ratio);
          this.barTexture.needsUpdate = true;
        }
      }
    } else {
      this.barSprite.visible = false;
    }
  }

  public update(elapsedSec: number): void {
    const bob =
      this.state.kind === 'deliver'
        ? Math.abs(Math.sin(elapsedSec * 5)) * 0.12
        : Math.sin(elapsedSec * 3) * 0.08;
    this.iconSprite.position.y = bob;
    this.barSprite.position.y = BAR_OFFSET_Y + bob;
  }

  public dispose(): void {
    this.iconTexture?.dispose();
    this.iconMaterial.dispose();
    this.barTexture?.dispose();
    this.barMaterial.dispose();
  }
}

export function createInteractKeySprite(): {
  sprite: THREE.Sprite;
  dispose: () => void;
} {
  const canvas = createCanvas(128, 128);
  let texture: THREE.CanvasTexture | null = null;
  if (canvas) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Soft bottom shadow rim
      drawRoundedRect(ctx, 18, 22, w - 36, h - 36, 24);
      ctx.fillStyle = '#3B261C';
      ctx.fill();

      // Cream keycap body
      drawRoundedRect(ctx, 18, 14, w - 36, h - 38, 24);
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();
      ctx.strokeStyle = '#3B261C';
      ctx.lineWidth = 8;
      ctx.stroke();

      // Inner amber highlight badge
      drawRoundedRect(ctx, 28, 24, w - 56, h - 58, 16);
      ctx.fillStyle = '#F6C453';
      ctx.fill();

      // Bold "E"
      ctx.fillStyle = '#3B261C';
      ctx.font = '900 58px Fredoka, Nunito, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('E', w * 0.5, h * 0.5 - 2);
    }
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
  }

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.55, 0.55, 1);
  sprite.renderOrder = 1000;
  sprite.visible = false;
  sprite.userData.noOutline = true;
  sprite.userData.noToonConvert = true;

  return {
    sprite,
    dispose: () => {
      texture?.dispose();
      material.dispose();
    },
  };
}
