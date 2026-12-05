import * as THREE from 'three';
import pbrRunwayAsphaltUrl from '../assets/images/pbr_runway_asphalt_1796426669172.jpg';
import pbrCityFacadeUrl from '../assets/images/pbr_city_facade_1796426668352.jpg';
import satAirportApronUrl from '../assets/images/sat_airport_apron_concrete_1796427743526.jpg';

function configureColorTex(tex: THREE.Texture, maxAnisotropy: number, repeat = false): THREE.Texture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function configureDataTex(tex: THREE.Texture, maxAnisotropy: number, repeat = true): THREE.Texture {
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRunwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 4096;
  const ctx = canvas.getContext('2d')!;

  const paintMarkings = () => {
    // Rich dark asphalt center wear gradient + crisp concrete shoulders
    const gradCenter = ctx.createLinearGradient(180, 0, 844, 0);
    gradCenter.addColorStop(0, 'rgba(15, 19, 25, 0)');
    gradCenter.addColorStop(0.5, 'rgba(12, 15, 20, 0.36)');
    gradCenter.addColorStop(1, 'rgba(15, 19, 25, 0)');
    ctx.fillStyle = gradCenter;
    ctx.fillRect(180, 0, 664, canvas.height);

    // Asphalt concrete shoulder borders
    ctx.fillStyle = '#38404b';
    ctx.fillRect(0, 0, 26, canvas.height);
    ctx.fillRect(canvas.width - 26, 0, 26, canvas.height);

    // Edge stripes
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(28, 24, 14, canvas.height - 48);
    ctx.fillRect(canvas.width - 42, 24, 14, canvas.height - 48);

    const drawThresholdEnd = (yStart: number, flip: boolean) => {
      const dir = flip ? -1 : 1;
      for (let i = 0; i < 12; i++) {
        const kx = 85 + i * 74;
        if (Math.abs(kx + 24 - 512) < 40) continue;
        ctx.fillStyle = '#f8fafc';
        const ky = flip ? yStart - 170 : yStart;
        ctx.fillRect(kx, ky, 42, 170);
      }

      ctx.save();
      ctx.translate(canvas.width / 2, yStart + dir * 280);
      if (flip) ctx.rotate(Math.PI);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 148px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(flip ? '36' : '18', 0, 0);
      ctx.restore();

      const aimY = yStart + dir * 560;
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(210, aimY - 95, 95, 190);
      ctx.fillRect(canvas.width - 305, aimY - 95, 95, 190);

      for (let k = 1; k <= 3; k++) {
        const ty = yStart + dir * (390 + k * 230);
        ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
        ctx.fillRect(270, ty - 45, 36, 90);
        ctx.fillRect(canvas.width - 306, ty - 45, 36, 90);
      }

      for (let s = 0; s < 95; s++) {
        const sx = 380 + (((s * 97) % 100) / 100 - 0.5) * 230;
        const sy = yStart + dir * (280 + ((s * 173) % 620));
        ctx.fillStyle = 'rgba(8, 10, 14, 0.48)';
        ctx.fillRect(sx, sy, 3 + (s % 5), 65 + (s % 160));
      }
    };

    drawThresholdEnd(55, false);
    drawThresholdEnd(canvas.height - 55, true);

    // Blast-pad yellow chevrons
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 10;
    for (let c = 0; c < 4; c++) {
      const cyTop = 10 + c * 11;
      ctx.beginPath();
      ctx.moveTo(80, cyTop + 28);
      ctx.lineTo(512, cyTop);
      ctx.lineTo(canvas.width - 80, cyTop + 28);
      ctx.stroke();
      const cyBot = canvas.height - 10 - c * 11;
      ctx.beginPath();
      ctx.moveTo(80, cyBot - 28);
      ctx.lineTo(512, cyBot);
      ctx.lineTo(canvas.width - 80, cyBot - 28);
      ctx.stroke();
    }

    // Centerline dashed markings
    ctx.fillStyle = '#f8fafc';
    for (let y = 460; y < canvas.height - 460; y += 140) {
      ctx.fillRect(canvas.width / 2 - 12, y, 24, 86);
    }
  };

  // Immediate high-detail procedural aggregate base
  ctx.fillStyle = '#242931';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 24000; i++) {
    const x = (i * 541) % canvas.width;
    const y = (i * 1997) % canvas.height;
    const v = 26 + ((i * 31) % 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 4);
  }
  paintMarkings();

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, false);

  // Seamlessly tile the photorealistic satellite runway asphalt grain (cropped cleanly away from top-left dash)
  const img = new Image();
  img.onload = () => {
    const sx = Math.floor(img.width * 0.25);
    const sy = Math.floor(img.height * 0.25);
    const sw = Math.floor(img.width * 0.72);
    const sh = Math.floor(img.height * 0.72);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let ty = 0; ty < canvas.height; ty += 512) {
      for (let tx = 0; tx < canvas.width; tx += 512) {
        ctx.drawImage(img, sx, sy, sw, sh, tx, ty, 512, 512);
      }
    }
    ctx.fillStyle = 'rgba(18, 22, 28, 0.32)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    paintMarkings();
    tex.needsUpdate = true;
  };
  img.src = pbrRunwayAsphaltUrl;

  return tex;
}

export function createRunwaySurfaceMaps(maxAnisotropy: number): {
  tarmacMap: THREE.CanvasTexture;
  asphaltBumpMap: THREE.CanvasTexture;
} {
  const tarmacCanvas = document.createElement('canvas');
  tarmacCanvas.width = 1024;
  tarmacCanvas.height = 1024;
  const tCtx = tarmacCanvas.getContext('2d')!;
  tCtx.fillStyle = '#363d47';
  tCtx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 14000; i++) {
    const v = 46 + (i % 24);
    tCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    tCtx.fillRect((i * 137) % 1024, (i * 223) % 1024, 2, 2);
  }
  const tarmacMap = new THREE.CanvasTexture(tarmacCanvas);
  configureColorTex(tarmacMap, maxAnisotropy, true);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const v = 90 + (i % 75);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect((i * 101) % 512, (i * 179) % 512, 2, 2);
  }
  const asphaltBumpMap = new THREE.CanvasTexture(bumpCanvas);
  configureDataTex(asphaltBumpMap, maxAnisotropy, true);

  const apronImg = new Image();
  apronImg.onload = () => {
    const sx = Math.floor(apronImg.width * 0.06);
    const sy = Math.floor(apronImg.height * 0.06);
    const sw = Math.floor(apronImg.width * 0.88);
    const sh = Math.floor(apronImg.height * 0.88);
    tCtx.drawImage(apronImg, sx, sy, sw, sh, 0, 0, 1024, 1024);
    tCtx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    tCtx.lineWidth = 2;
    for (let g = 0; g < 1024; g += 128) {
      tCtx.beginPath();
      tCtx.moveTo(g, 0);
      tCtx.lineTo(g, 1024);
      tCtx.moveTo(0, g);
      tCtx.lineTo(1024, g);
      tCtx.stroke();
    }
    tCtx.fillStyle = 'rgba(42, 50, 62, 0.18)';
    tCtx.fillRect(0, 0, 1024, 1024);
    tarmacMap.needsUpdate = true;
  };
  apronImg.src = satAirportApronUrl;

  const img = new Image();
  img.onload = () => {
    const sx = Math.floor(img.width * 0.25);
    const sy = Math.floor(img.height * 0.25);
    const sw = Math.floor(img.width * 0.72);
    const sh = Math.floor(img.height * 0.72);
    bCtx.drawImage(img, sx, sy, sw, sh, 0, 0, 512, 512);
    asphaltBumpMap.needsUpdate = true;
  };
  img.src = pbrRunwayAsphaltUrl;

  return { tarmacMap, asphaltBumpMap };
}

export function createGrassTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#486d39';
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 420; i++) {
    const px = (i * 733) % 1024;
    const py = (i * 919) % 1024;
    const r = 18 + (i % 34);
    const grad = ctx.createRadialGradient(px, py, 2, px, py, r);
    grad.addColorStop(0, i % 3 === 0 ? 'rgba(98, 138, 66, 0.24)' : 'rgba(42, 69, 31, 0.22)');
    grad.addColorStop(1, 'rgba(60, 97, 49, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const bladeColors = ['#2b4a22', '#3a622d', '#4b7b38', '#5e8e44', '#6b9a4d', '#335427'];
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 28000; i++) {
    const gx = (i * 389) % 1024;
    const gy = (i * 617) % 1024;
    const len = 3 + (i % 6);
    const tilt = ((i % 7) - 3) * 0.6;
    ctx.strokeStyle = bladeColors[i % bladeColors.length];
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + tilt, gy - len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, true);
  return tex;
}

export function createWaterNormalTexture(maxAnisotropy: number): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const heightAt = (u: number, v: number) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return (
      Math.sin(a * 4 + b * 2) * 0.35 +
      Math.cos(a * 7 - b * 5) * 0.25 +
      Math.sin(a * 11 + b * 9) * 0.16 +
      Math.cos(a * 17 + b * 13) * 0.08
    );
  };

  const eps = 1 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const dx = (heightAt(u + eps, v) - heightAt(u - eps, v)) * 2.4;
      const dy = (heightAt(u, v + eps) - heightAt(u, v - eps)) * 2.4;
      const len = Math.hypot(-dx, -dy, 1);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createLeafCanopyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  ctx.strokeStyle = '#3f2e21';
  ctx.lineCap = 'round';
  const branches: [number, number, number, number, number][] = [
    [256, 470, 256, 255, 10],
    [256, 360, 140, 220, 6],
    [256, 350, 370, 215, 6],
    [256, 280, 170, 125, 5],
    [256, 275, 350, 120, 5],
    [256, 255, 256, 80, 5],
  ];
  for (const [x1, y1, x2, y2, w] of branches) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const drawSingleLeaf = (lx: number, ly: number, len: number, wid: number, angle: number, shade: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);

    const g = ctx.createLinearGradient(-wid, -len, wid, len);
    if (shade === 0) {
      g.addColorStop(0, '#4ade80');
      g.addColorStop(0.55, '#22c55e');
      g.addColorStop(1, '#15803d');
    } else if (shade === 1) {
      g.addColorStop(0, '#86efac');
      g.addColorStop(0.5, '#16a34a');
      g.addColorStop(1, '#14532d');
    } else {
      g.addColorStop(0, '#22c55e');
      g.addColorStop(0.6, '#15803d');
      g.addColorStop(1, '#0f3d21');
    }

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid * 1.15, -len * 0.42, 0, -len);
    ctx.quadraticCurveTo(-wid * 1.15, -len * 0.42, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(10, 35, 18, 0.58)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(187, 247, 208, 0.52)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -len * 0.85);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < 195; i++) {
    const phi = i * 2.39996;
    const rad = Math.sqrt((i + 0.5) / 195) * 204;
    const cx = 256 + Math.cos(phi) * rad * 1.05;
    const cy = 248 + Math.sin(phi) * rad * 0.92;
    if (cy > 448) continue;
    const angle = phi + (i % 5) * 0.35 - 0.7;
    const leafLen = 26 + (i % 4) * 7;
    const leafWid = 9.5 + (i % 3) * 3;
    drawSingleLeaf(cx, cy, leafLen, leafWid, angle, i % 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, false);
  return tex;
}

export function createTreeBarkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4a3525';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 420; i++) {
    const x = (i * 29) % 256;
    const y = (i * 67) % 512;
    ctx.fillStyle = i % 2 === 0 ? '#362519' : '#634733';
    ctx.fillRect(x, y, 2 + (i % 4), 18 + (i % 32));
  }

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, true);
  return tex;
}

export function createHouseFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.08)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect((i * 83) % 512, (i * 139) % 512, 3, 3);
  }

  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 456, 512, 56);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 26, 512, 6);

  const drawWindow = (wx: number, wy: number, ww: number, wh: number) => {
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(wx - 16, wy, 14, wh);
    ctx.fillRect(wx + ww + 2, wy, 14, wh);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(wx - 4, wy - 4, ww + 8, wh + 8);

    const glass = ctx.createLinearGradient(0, wy, 0, wy + wh);
    glass.addColorStop(0, '#0f2942');
    glass.addColorStop(1, '#061322');
    ctx.fillStyle = glass;
    ctx.fillRect(wx, wy, ww, wh);

    ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.beginPath();
    ctx.moveTo(wx + 4, wy + 4);
    ctx.lineTo(wx + ww * 0.65, wy + 4);
    ctx.lineTo(wx + 4, wy + wh * 0.55);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
    ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 7);
  };

  drawWindow(56, 130, 96, 132);
  drawWindow(360, 130, 96, 132);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(204, 174, 104, 282);
  ctx.fillStyle = '#6d3b1a';
  ctx.fillRect(212, 182, 88, 274);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 3;
  ctx.strokeRect(222, 196, 68, 92);
  ctx.strokeRect(222, 304, 68, 128);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(286, 326, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, false);
  return tex;
}

export function createRoofTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5dcd5';
  ctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(0, y + 28, 512, 4);
    for (let col = 0; col < 16; col++) {
      const x = col * 32 + (row % 2 === 0 ? 0 : 16);
      const g = ctx.createLinearGradient(x, y, x + 32, y);
      g.addColorStop(0, 'rgba(255,255,255,0.16)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.02)');
      g.addColorStop(1, 'rgba(15,23,42,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 32, 30);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, true);
  return tex;
}

export function createAircraftSkinMaps(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 1024;
  bumpCanvas.height = 1024;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 1024;
  roughCanvas.height = 1024;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 1024, 1024);
  rCtx.fillStyle = '#3c3c3c';
  rCtx.fillRect(0, 0, 1024, 1024);

  // Subtle brushed aluminum grain + panel seam grid + rivet lines
  for (let y = 0; y < 1024; y += 64) {
    bCtx.fillStyle = '#686868';
    bCtx.fillRect(0, y, 1024, 1.5);
    rCtx.fillStyle = '#686868';
    rCtx.fillRect(0, y, 1024, 2);

    // Subtle per-panel albedo roughness variation (authentic riveted fuselage panels)
    for (let x = 0; x < 1024; x += 128) {
      const shade = 48 + (((x * 7 + y * 13) % 5) * 6);
      rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      rCtx.fillRect(x + 2, y + 2, 124, 60);

      bCtx.fillStyle = '#686868';
      bCtx.fillRect(x, y, 1.5, 64);

      // Tiny flush rivets along panel borders
      bCtx.fillStyle = '#a8a8a8';
      for (let rx = x + 10; rx < x + 122; rx += 14) {
        bCtx.fillRect(rx, y + 5, 1.5, 1.5);
        bCtx.fillRect(rx, y + 58, 1.5, 1.5);
      }
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  configureDataTex(bumpMap, maxAnisotropy, true);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  configureDataTex(roughnessMap, maxAnisotropy, true);

  return { bumpMap, roughnessMap };
}

export function createWingSurfaceTexture(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number,
  isMilitary = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // Metallic leading-edge slat band (s = 0..0.11)
  ctx.fillStyle = isMilitary ? '#64748b' : '#cbd5e1';
  ctx.fillRect(0, 0, 112, 1024);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.fillRect(112, 0, 3, 1024);

  // Walk-way / "NO STEP" wing box demarcation
  ctx.strokeStyle = isMilitary ? 'rgba(250, 204, 21, 0.45)' : 'rgba(100, 116, 139, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(210, 40, 440, 240);

  // Flap & spoiler actuator hinge lines along chord
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(690, 0);
  ctx.lineTo(690, 1024);
  ctx.moveTo(815, 0);
  ctx.lineTo(815, 1024);
  ctx.stroke();

  // Subtle spanwise ribs & aluminum panel shading
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.lineWidth = 1.4;
  for (let y = 0; y < 1024; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Wingtip accent flash
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 968, 1024, 56);

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, false);
  return tex;
}

export function createFuselageTexture(
  primaryHex: string,
  accentHex: string,
  windowsCount: number,
  maxAnisotropy: number,
  options?: { isDoubleDeck?: boolean; isPropeller?: boolean; isMilitary?: boolean; isAirbusMask?: boolean }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(2, 2);

  // UV convention on lofted fuselage:
  // x (0..1024): u = 0..1 around circumference (u=0/1 bottom belly, u=0.25 port side, u=0.5 top crown, u=0.75 starboard side)
  // y (0..512): t = 0..1 from tail (y=0) toward nose (y=512) -> Wait: t=0 is nose (-Z) or tail (+Z)?
  // NOTE: In our fuselage loft & LatheGeometry, Z runs from -fuseLen*0.52 (nose, y=512 or y=0):
  // Let's preserve exact existing convention where nose is at high Y (y ~ 440..512) and tail is low Y (y ~ 0..100)!
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 1024, 512);

  const wrapGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  wrapGrad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
  wrapGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.04)');
  wrapGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
  wrapGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.04)');
  wrapGrad.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const bellyColor = options?.isPropeller
    ? '#dbe3ec'
    : options?.isMilitary
    ? '#475569'
    : '#9aa7b8';
  ctx.fillStyle = bellyColor;
  ctx.fillRect(0, 0, 146, 512);
  ctx.fillRect(878, 0, 146, 512);

  // Airline Cheatline + Fine Metallic Pinstripe stopping cleanly short of the nose radome tip!
  ctx.fillStyle = accentHex;
  ctx.fillRect(252, 42, 22, 420);
  ctx.fillRect(750, 42, 22, 420);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(274, 42, 4, 420);
  ctx.fillRect(746, 42, 4, 420);

  // Subtle aluminum skin panel rings — STOP before cockpit/radome (y < 428) so ZERO ugly ring cuts across the nose!
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.lineWidth = 1.0;
  for (let y = 36; y < 428; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Brazilian Aviation Registration Markings on Rear Flanks
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.translate(222, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('PR-AER', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.translate(802, 128);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('PR-AER', 0, 0);
  ctx.restore();

  if (windowsCount > 0) {
    const startY = 102;
    const endY = options?.isDoubleDeck ? 402 : 412;

    const drawWindowRow = (xCenter: number, count: number, yFrom: number, yTo: number, winW = 24) => {
      const sY = (yTo - yFrom) / count;
      const winH = Math.min(9.5, Math.max(5.5, sY * 0.62));
      const xPos = xCenter - winW * 0.5;
      for (let i = 0; i < count; i++) {
        const wy = yFrom + i * sY;
        if (Math.abs(wy - 108) < 12 || Math.abs(wy - 255) < 10 || Math.abs(wy - 404) < 12) continue;

        ctx.fillStyle = 'rgba(100, 116, 139, 0.82)';
        ctx.beginPath();
        ctx.roundRect(xPos - 2, wy - 1.5, winW + 4, winH + 3, 4);
        ctx.fill();

        ctx.fillStyle = '#050d1a';
        ctx.beginPath();
        ctx.roundRect(xPos, wy, winW, winH, 3);
        ctx.fill();

        ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.45)' : 'rgba(125, 211, 252, 0.55)';
        ctx.fillRect(xPos + 3, wy + 1.5, winW - 6, Math.max(2, winH * 0.34));
      }
    };

    drawWindowRow(312, windowsCount, startY, endY, 24);
    drawWindowRow(712, windowsCount, startY, endY, 24);

    if (options?.isDoubleDeck) {
      drawWindowRow(305, 5, 422, 464, 20);
      drawWindowRow(719, 5, 422, 464, 20);
      drawWindowRow(392, 13, 306, 424, 20);
      drawWindowRow(632, 13, 306, 424, 20);
    }

    // Cabin Doors
    for (const dy of [98, 250, 396]) {
      for (const dx of [282, 710]) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(241, 245, 249, 0.65)';
        ctx.fillRect(dx, dy, 32, 16);
        ctx.strokeRect(dx, dy, 32, 16);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(dx + 2, dy + 2, 4, 12);
        ctx.fillStyle = '#071122';
        ctx.fillRect(dx + 11, dy + 4, 11, 7);
      }
    }

    // Precision 6-Pane Pilot Windshield Mask & Crisp Dividers (aligned seamlessly to sculpted cockpit brow!)
    const cockpitYTop = options?.isDoubleDeck ? 440 : 445;
    const cockpitYBot = options?.isDoubleDeck ? 464 : 469;
    const panes: [number, number, number, number][] = [
      [352, 404, cockpitYTop - 5, cockpitYBot - 8],
      [409, 456, cockpitYTop - 2, cockpitYBot - 4],
      [461, 509, cockpitYTop, cockpitYBot],
      [515, 563, cockpitYTop, cockpitYBot],
      [568, 615, cockpitYTop - 2, cockpitYBot - 4],
      [620, 672, cockpitYTop - 5, cockpitYBot - 8],
    ];

    if (options?.isAirbusMask) {
      ctx.fillStyle = '#0a0e16';
      ctx.beginPath();
      ctx.roundRect(334, cockpitYTop - 12, 356, cockpitYBot - cockpitYTop + 20, 14);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(346, cockpitYTop - 8, 332, cockpitYBot - cockpitYTop + 12, 8);
      ctx.fill();
    }

    for (const [x1, x2, y1, y2] of panes) {
      const g = ctx.createLinearGradient(0, y1, 0, y2);
      g.addColorStop(0, '#0c2340');
      g.addColorStop(0.45, '#071122');
      g.addColorStop(1, '#020612');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x1, y1, x2 - x1, y2 - y1, 3);
      ctx.fill();

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(186, 230, 253, 0.52)';
      ctx.fillRect(x1 + 3, y1 + 2, x2 - x1 - 6, 3.5);
    }

    // Subtle nose radome seam & red static/pitot ports (cleanly scaled, zero harsh ring!)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
    ctx.fillRect(100, 476, 824, 1.0);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(280, 444, 9, 2);
    ctx.fillRect(735, 444, 9, 2);
  } else if (options?.isPropeller) {
    ctx.fillStyle = accentHex;
    ctx.fillRect(272, 40, 20, 410);
    ctx.fillRect(732, 40, 20, 410);

    ctx.fillStyle = '#071122';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(324, 240, 86, 86, 10);
    ctx.roundRect(614, 240, 86, 86, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.38)';
    ctx.fillRect(334, 248, 66, 22);
    ctx.fillRect(624, 248, 66, 22);

    ctx.fillStyle = '#071122';
    ctx.beginPath();
    ctx.roundRect(326, 184, 68, 44, 8);
    ctx.roundRect(630, 184, 68, 44, 8);
    ctx.fill();

    // Cowling cooling vents
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(310, 458, 80, 18);
    ctx.fillRect(634, 458, 80, 18);
  } else if (options?.isMilitary) {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(278, 170, 14, 150);
    ctx.fillRect(732, 170, 14, 150);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(292, 170, 10, 150);
    ctx.fillRect(722, 170, 10, 150);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(340, 452, 60, 14);
    ctx.fillRect(624, 452, 60, 14);
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, false);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export function createTailFinTexture(
  primaryHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(2, 2);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = primaryHex;
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 128);
  ctx.lineTo(318, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(148, 322);
  ctx.quadraticCurveTo(278, 222, 430, 125);
  ctx.quadraticCurveTo(335, 255, 238, 355);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(400, 0);
  ctx.lineTo(400, 512);
  ctx.stroke();

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, false);
  return tex;
}

export function createCityFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 1024);

  for (let y = 16; y < 996; y += 36) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, y - 6, 512, 6);
    for (let x = 8; x < 496; x += 32) {
      const seed = (x * 13 + y * 29) % 11;
      if (seed < 2) ctx.fillStyle = '#fef08a';
      else if (seed < 5) ctx.fillStyle = '#38bdf8';
      else if (seed < 8) ctx.fillStyle = '#1e3a5f';
      else ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, y, 20, 24);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, true);

  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, 0, 0, 512, 1024);
    tex.needsUpdate = true;
  };
  img.src = pbrCityFacadeUrl;
  return tex;
}

export function createCitySurfaceMaps(maxAnisotropy: number): {
  facadeMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const facadeMap = createCityFacadeTexture(maxAnisotropy);
  const emissiveMap = createCityEmissiveTexture(maxAnisotropy);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 1024;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, 512, 1024);
  for (let y = 16; y < 996; y += 36) {
    for (let x = 8; x < 496; x += 32) {
      rCtx.fillStyle = '#1e1e1e'; // low roughness for specular reflective glass panes
      rCtx.fillRect(x, y, 22, 26);
    }
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  configureDataTex(roughnessMap, maxAnisotropy, true);

  return { facadeMap, roughnessMap, emissiveMap };
}

export function createCityEmissiveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 10; y < 498; y += 18) {
    for (let x = 4; x < 248; x += 16) {
      const seed = (x * 13 + y * 29) % 13;
      if (seed < 2) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x, y, 10, 12);
      } else if (seed === 3) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x, y, 10, 12);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  configureColorTex(tex, maxAnisotropy, true);
  return tex;
}

export function createCloudAlphaTexture(imageUrl: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const drawFallback = () => {
    ctx.clearRect(0, 0, 256, 256);
    const puffs = [
      [128, 130, 72],
      [90, 145, 52],
      [165, 142, 55],
      [128, 95, 58],
      [102, 115, 48],
      [155, 115, 48],
    ];
    for (const [px, py, r] of puffs) {
      const grad = ctx.createRadialGradient(px, py - r * 0.15, r * 0.1, px, py, r);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.65, 'rgba(235,242,250,0.65)');
      grad.addColorStop(1, 'rgba(220,232,245,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawFallback();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(img, 0, 0, 256, 256);
    const imgData = ctx.getImageData(0, 0, 256, 256);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
      const alpha = Math.max(0, Math.min(255, (lum - 16) * 2.2));
      const idx = i / 4;
      const x = (idx % 256) / 256 - 0.5;
      const y = Math.floor(idx / 256) / 256 - 0.5;
      const dist = Math.hypot(x, y) * 2;
      const edgeFade = Math.max(0, Math.min(1, (1 - dist) * 2.5));
      d[i + 3] = Math.round(alpha * edgeFade);
      d[i] = Math.min(255, d[i] + 20);
      d[i + 1] = Math.min(255, d[i + 1] + 20);
      d[i + 2] = Math.min(255, d[i + 2] + 24);
    }
    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = imageUrl;

  return tex;
}

export function createCockpitInstrumentCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function draw3DCockpitDisplays(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  data: {
    powered: boolean;
    iasKt: number;
    tasKt?: number;
    altFt: number;
    vsFpm: number;
    headingDeg: number;
    pitchDeg: number;
    rollDeg: number;
    n1Avg: number;
    flapsDeg: number;
    gearDown: boolean;
    ilsLoc: number;
    ilsGs: number;
    hasIls: boolean;
    apMaster: boolean;
    targetAltFt: number;
    targetHdgDeg: number;
    targetSpdKt: number;
  }
) {
  ctx.save();
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#0b1017';
  ctx.fillRect(0, 0, 2048, 512);

  if (!data.powered) {
    for (const sx of [40, 540, 1040, 1540]) {
      ctx.fillStyle = '#05080f';
      ctx.fillRect(sx, 40, 460, 432);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 6;
      ctx.strokeRect(sx, 40, 460, 432);
    }
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BATERIA / AVIÔNICOS DESLIGADOS', 1024, 265);
    ctx.restore();
    texture.needsUpdate = true;
    return;
  }

  const drawPfd = (ox: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, 40, 460, 432);
    ctx.clip();
    ctx.fillStyle = '#04080f';
    ctx.fillRect(ox, 40, 460, 432);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 92, 75, 276, 315);
    ctx.clip();
    ctx.translate(ox + 230, 232);
    ctx.rotate((-data.rollDeg * Math.PI) / 180);
    const pitchPx = data.pitchDeg * 5.8;
    ctx.fillStyle = '#1565a8';
    ctx.fillRect(-350, -450 + pitchPx, 700, 450);
    ctx.fillStyle = '#734218';
    ctx.fillRect(-350, pitchPx, 700, 450);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-300, pitchPx);
    ctx.lineTo(300, pitchPx);
    ctx.stroke();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    for (const deg of [-20, -10, 10, 20]) {
      const py = pitchPx - deg * 5.8;
      ctx.beginPath();
      ctx.moveTo(-45, py);
      ctx.lineTo(45, py);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ox + 172, 232);
    ctx.lineTo(ox + 212, 232);
    ctx.lineTo(ox + 212, 246);
    ctx.moveTo(ox + 288, 232);
    ctx.lineTo(ox + 248, 232);
    ctx.lineTo(ox + 248, 246);
    ctx.stroke();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(ox + 8, 75, 78, 315);
    ctx.fillRect(ox + 374, 75, 78, 315);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 8, 206, 78, 52);
    ctx.strokeStyle = '#4ade80';
    ctx.strokeRect(ox + 374, 206, 78, 52);

    const kmh = Math.round((data.tasKt ?? data.iasKt) * 1.852);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(kmh), ox + 47, 238);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('KM/H', ox + 47, 255);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(Math.round(data.altFt)), ox + 413, 242);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox + 8, 44, 444, 28);
    ctx.fillStyle = data.apMaster ? '#4ade80' : '#f59e0b';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(data.apMaster ? 'AP1 ENGAGED · FD ON' : 'MANUAL · FD READY', ox + 230, 65);

    if (data.hasIls) {
      ctx.fillStyle = '#e879f9';
      const lx = ox + 230 + data.ilsLoc * 85;
      const gy = 232 - data.ilsGs * 85;
      ctx.fillRect(lx - 8, 396, 16, 16);
      ctx.fillRect(ox + 350, gy - 8, 16, 16);
    }
    ctx.restore();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(ox, 40, 460, 432);
  };

  drawPfd(40);

  ctx.fillStyle = '#060c14';
  ctx.fillRect(540, 40, 460, 432);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(540, 40, 460, 432);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(770, 278, 148, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(770, 278, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(data.headingDeg)).padStart(3, '0')}°`, 770, 88);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(770, 256);
  ctx.lineTo(786, 296);
  ctx.lineTo(754, 296);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#060c14';
  ctx.fillRect(1040, 40, 460, 432);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(1040, 40, 460, 432);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('EICAS · PROPULSÃO', 1068, 86);

  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`N1 ${data.n1Avg.toFixed(1)}%`, 1068, 165);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`VS  ${Math.round(data.vsFpm)} fpm`, 1068, 240);
  ctx.fillText(`FLP ${Math.round(data.flapsDeg)}°`, 1068, 300);

  ctx.fillStyle = data.gearDown ? '#22c55e' : '#f59e0b';
  ctx.fillText(data.gearDown ? 'TREM: 3 VERDES' : 'TREM: RECOLHIDO', 1068, 365);

  ctx.fillStyle = '#060c14';
  ctx.fillRect(1540, 40, 460, 432);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(1540, 40, 460, 432);

  ctx.fillStyle = '#a855f7';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('AUTOPILOT MCP', 1568, 86);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`SPD  ${data.targetSpdKt} KT`, 1568, 155);
  ctx.fillText(`HDG  ${String(data.targetHdgDeg).padStart(3, '0')}°`, 1568, 220);
  ctx.fillText(`ALT  ${data.targetAltFt} FT`, 1568, 285);
  ctx.fillStyle = data.apMaster ? '#4ade80' : '#64748b';
  ctx.fillText(data.apMaster ? 'STATUS: ATIVO' : 'STATUS: STANDBY', 1568, 365);

  ctx.restore();
  texture.needsUpdate = true;
}
