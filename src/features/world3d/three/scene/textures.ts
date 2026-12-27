import * as THREE from 'three';
import type { HotelRoomType } from '@/features/hotel/types';

let cachedTeaSignChalkTex: THREE.CanvasTexture | null = null;

export function getTeaSignChalkboardTexture(): THREE.CanvasTexture {
  if (cachedTeaSignChalkTex) return cachedTeaSignChalkTex;
  const width = 256;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark slate board with subtle dusty border
    ctx.fillStyle = '#2d3936';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(247, 240, 224, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, width - 28, height - 28);

    // Cream chalk teacup & saucer
    ctx.strokeStyle = '#f8f1e2';
    ctx.fillStyle = '#f8f1e2';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Steam wisps
    ctx.lineWidth = 4.5;
    for (const sx of [108, 128, 148]) {
      ctx.beginPath();
      ctx.moveTo(sx, 96);
      ctx.quadraticCurveTo(sx - 9, 76, sx + 2, 58);
      ctx.stroke();
    }

    // Cup body
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(86, 114);
    ctx.lineTo(170, 114);
    ctx.lineTo(160, 162);
    ctx.quadraticCurveTo(128, 182, 96, 162);
    ctx.closePath();
    ctx.stroke();

    // Cup handle
    ctx.beginPath();
    ctx.arc(170, 136, 14, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Saucer
    ctx.beginPath();
    ctx.ellipse(128, 178, 56, 11, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Two clean chalk menu lines below the cup
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#f8f1e2';
    ctx.beginPath();
    ctx.moveTo(56, 228);
    ctx.lineTo(200, 228);
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(248, 241, 226, 0.85)';
    ctx.beginPath();
    ctx.moveTo(72, 260);
    ctx.lineTo(184, 260);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedResource = true;
  tex.needsUpdate = true;
  cachedTeaSignChalkTex = tex;
  return tex;
}

export function createMeadowGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Warm sunlit sage meadow base
    ctx.fillStyle = '#97BE7B';
    ctx.fillRect(0, 0, size, size);

    // Soft painterly sunlit clearing in center
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.52,
      size * 0.08,
      size * 0.5,
      size * 0.52,
      size * 0.48
    );
    grad.addColorStop(0, '#BDD494');
    grad.addColorStop(0.55, '#9DC280');
    grad.addColorStop(1, '#7BA364');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle meadow grass strokes & clover flecks
    const palette = ['#88B06E', '#B1CC87', '#759B5E', '#D9DF9E'];
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 5;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.globalAlpha = 0.28 + rand() * 0.25;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.4, r * 0.7, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,245,210,0.75)');
    grad.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createRoomFloorTexture(roomType: HotelRoomType): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (roomType === 'rest_room') {
      // Warm honey parquet planks
      ctx.fillStyle = '#D9B182';
      ctx.fillRect(0, 0, size, size);
      const plankH = 32;
      for (let y = 0; y < size; y += plankH) {
        const row = y / plankH;
        const offset = (row % 2) * 48;
        for (let x = -48; x < size + 48; x += 96) {
          ctx.fillStyle = (row + Math.floor((x + 48) / 96)) % 2 === 0 ? '#DFB98A' : '#CFA270';
          ctx.fillRect(x + offset, y, 94, plankH - 2);
          ctx.strokeStyle = '#9D7347';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + offset, y, 94, plankH - 2);
        }
      }
      // Subtle warm woven border rug
      ctx.fillStyle = 'rgba(230, 190, 152, 0.55)';
      ctx.fillRect(28, 36, size - 56, size - 72);
    } else if (roomType === 'study_lounge') {
      // Sage checkered wood-tile
      const tile = 32;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#DCE7D2' : '#BDD0B1';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = 'rgba(92, 118, 82, 0.3)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, tile, tile);
        }
      }
      ctx.strokeStyle = '#8AA17E';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, size - 10, size - 10);
    } else if (roomType === 'breathing_spa') {
      // Aqua-cream bath tile mosaic
      const tile = 32;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#DDF2F2' : '#B7DFE0';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = '#7FB4B8';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);
        }
      }
    } else if (roomType === 'tea_lounge') {
      // Warm tea-house terracotta & cream tile + wood border
      ctx.fillStyle = '#F2E0C4';
      ctx.fillRect(0, 0, size, size);
      const tile = 42;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#F5E6CE' : '#DFB995';
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = '#B58963';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, tile, tile);
        }
      }
      ctx.strokeStyle = '#8C5F3C';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, size - 12, size - 12);
    } else if (roomType === 'starlight_suite') {
      // Dark walnut parquet + midnight-cream starlight rug
      ctx.fillStyle = '#5F4332';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 28) {
        ctx.fillStyle = (y / 28) % 2 === 0 ? '#6A4C3A' : '#563C2C';
        ctx.fillRect(0, y, size, 26);
      }
      // Midnight rug
      ctx.fillStyle = '#2B3561';
      ctx.fillRect(28, 34, size - 56, size - 68);
      ctx.strokeStyle = '#F6C453';
      ctx.lineWidth = 5;
      ctx.strokeRect(36, 42, size - 72, size - 84);
      // Cream stars
      ctx.fillStyle = '#FFF5D2';
      for (let i = 0; i < 10; i++) {
        const sx = 54 + ((i * 53) % (size - 108));
        const sy = 58 + ((i * 37) % (size - 116));
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (roomType === 'deluxe_room') {
      ctx.fillStyle = '#D9B99B';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 24) {
        ctx.fillStyle = (y / 24) % 2 === 0 ? '#DFC1A3' : '#CFAF8F';
        ctx.fillRect(0, y, size, 22);
      }
      ctx.fillStyle = '#A8626B';
      ctx.fillRect(32, 42, size - 64, size - 84);
      ctx.strokeStyle = '#F4D58D';
      ctx.lineWidth = 6;
      ctx.strokeRect(40, 50, size - 80, size - 100);
    } else if (roomType === 'laundry_room') {
      const tile = 32;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#EEF7F8' : '#CFE6EA';
          ctx.fillRect(x, y, tile, tile);
        }
      }
    } else if (roomType === 'linen_closet') {
      ctx.fillStyle = '#E8D9C2';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 28) {
        ctx.fillStyle = (y / 28) % 2 === 0 ? '#EBDCC5' : '#DBC9AF';
        ctx.fillRect(0, y, size, 26);
      }
    } else if (roomType === 'ramen_nook') {
      ctx.fillStyle = '#C79B6E';
      ctx.fillRect(0, 0, size, size);
      const tile = 36;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const even = ((x / tile) + (y / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#D6AD80' : '#B88759';
          ctx.fillRect(x, y, tile, tile);
        }
      }
      ctx.fillStyle = '#8F3E33';
      ctx.fillRect(0, 0, size, 16);
      ctx.fillRect(0, size - 16, size, 16);
    } else if (roomType === 'herbal_sauna') {
      ctx.fillStyle = '#B87C4C';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 18) {
        ctx.fillStyle = (y / 18) % 2 === 0 ? '#C48858' : '#A86E40';
        ctx.fillRect(0, y, size, 16);
      }
    } else if (roomType === 'music_lounge') {
      ctx.fillStyle = '#6B526E';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#4B3A4E';
      ctx.fillRect(26, 26, size - 52, size - 52);
      ctx.strokeStyle = '#EAB86C';
      ctx.lineWidth = 4;
      ctx.strokeRect(32, 32, size - 64, size - 64);
    } else if (roomType === 'observatory') {
      ctx.fillStyle = '#242D4C';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#C9A24E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, size * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFF3C4';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(size * 0.5 + Math.cos(a) * 56, size * 0.5 + Math.sin(a) * 56, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#EBD9BE';
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createGridCellTexture(blocked: boolean): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    if (blocked) {
      ctx.fillStyle = 'rgba(217, 107, 82, 0.24)';
      ctx.fillRect(4, 4, size - 8, size - 8);
      ctx.strokeStyle = 'rgba(180, 96, 78, 0.55)';
      ctx.lineWidth = 6;
      for (let d = -size; d < size * 2; d += 26) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d + size, size);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(180, 96, 78, 0.65)';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, size - 8, size - 8);
    } else {
      ctx.fillStyle = 'rgba(111, 176, 123, 0.14)';
      ctx.fillRect(4, 4, size - 8, size - 8);
      ctx.strokeStyle = 'rgba(106, 156, 120, 0.68)';
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, size - 8, size - 8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
